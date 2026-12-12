'use strict';

// 大社区包列表的性能与主线程响应性用例。
// 实现方法：把本机真实的 Lethal Company 缓存（42 MB、5 万多个包，没有则跳过）复制到桩的 userData，
// 先用一个小缓存预热 worker（排除 worker 启动这个一次性开销），再调用 listCommunityPackages
// 触发 worker 读盘解析，期间在主线程跑一个 10ms 定时器记录最大停顿。
// 旧实现里这一步在主进程同步 JSON.parse（本机实测约 290ms），定时器会出现一次接近解析耗时的停顿；
// 新实现里主线程只收发消息，最大停顿应当与解析耗时无关。

require('./helpers/electronStub');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const thunderstore = require('../src/main/thunderstore');
const electron = globalThis.__ctrElectron;

const keepAlive = setInterval(() => {}, 1000);
const source = path.join(process.env.APPDATA || '', 'CtrModManager', 'mods-cache', 'lethal-company.json');
const options = fs.existsSync(source) ? {} : { skip: '本机没有 Lethal Company 的包缓存，跳过' };

test.after(async () => {
  clearInterval(keepAlive);
  await thunderstore.disposeWorker();
});

test('解析 42MB 包缓存期间主线程保持响应', options, async (context) => {
  const cacheDir = path.join(electron.userData, 'mods-cache');
  fs.mkdirSync(cacheDir, { recursive: true });

  // 预热：一个小缓存即可启动 worker 并走完一次完整往返，之后被测窗口里不再有启动开销
  fs.writeFileSync(
    path.join(cacheDir, 'warmup.json'),
    JSON.stringify({ version: 5, fetchedAt: Date.now(), packages: [] })
  );
  await thunderstore.listCommunityPackages('warmup');

  const slug = 'lethal-company';
  fs.copyFileSync(source, path.join(cacheDir, `${slug}.json`));

  const gaps = [];
  let last = process.hrtime.bigint();
  const timer = setInterval(() => {
    const now = process.hrtime.bigint();
    gaps.push(Number(now - last) / 1e6);
    last = now;
  }, 10);

  const startedAt = process.hrtime.bigint();
  const result = await thunderstore.listCommunityPackages(slug);
  const totalMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
  clearInterval(timer);

  assert.ok(result.data, '应当返回数据');
  assert.ok(result.data.byteLength > 20 * 1024 * 1024, 'Lethal Company 的列表应当在 20MB 以上');
  assert.ok(totalMs > 200, '这一步确实做了一次重量级解析（否则下面的停顿断言没有意义）');

  // 主线程最长的 tick 间隔：应远小于解析耗时（旧实现在这里会出现一次接近 totalMs 的停顿）
  const maxGap = Math.max(...gaps.slice(1));
  assert.ok(
    maxGap < Math.min(totalMs / 2, 80),
    `主线程最大停顿 ${maxGap.toFixed(1)}ms 过大（解析总耗时 ${totalMs.toFixed(0)}ms）`
  );

  // 相同 revision 再取一次：不传输数据，耗时接近零
  const againAt = process.hrtime.bigint();
  const again = await thunderstore.listCommunityPackages(slug, result.revision);
  const againMs = Number(process.hrtime.bigint() - againAt) / 1e6;
  assert.equal(again.data, undefined);
  assert.ok(againMs < 50, `revision 命中应接近零成本，实际 ${againMs.toFixed(1)}ms`);

  context.diagnostic(
    `worker 解析 ${(result.data.byteLength / 1048576).toFixed(1)}MB 列表共 ${totalMs.toFixed(0)}ms，` +
      `主线程最大停顿 ${maxGap.toFixed(1)}ms，revision 命中耗时 ${againMs.toFixed(1)}ms`
  );
});
