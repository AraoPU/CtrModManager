'use strict';

// thunderstore.js + packagesWorker.js 的用例。
// 实现方法：用桩替换全局 fetch（提供分片索引与 gzip 分片），这样整条链路
// （主进程抓取 → ArrayBuffer 转移 → eval 方式启动的 worker 里解压/解析/归一化/落盘 → 回传）都在纯 Node 里真实执行。

require('./helpers/electronStub');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');

const thunderstore = require('../src/main/thunderstore');
const electron = globalThis.__ctrElectron;

// worker 是 unref 的（不阻止应用退出），测试进程里没有窗口 / IPC 等其它句柄，
// 需要一个保活句柄让事件循环在 worker 回包前不退出
const keepAlive = setInterval(() => {}, 1000);

const slug = 'test-community';
const realFetch = globalThis.fetch;
let routes = new Map();
let fetchCalls = [];

globalThis.fetch = async (url) => {
  fetchCalls.push(String(url));
  const handler = routes.get(String(url));
  if (!handler) {
    return { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0), json: async () => ({}) };
  }
  return handler();
};

function gzipBuffer(object) {
  const buffer = zlib.gzipSync(Buffer.from(JSON.stringify(object)));
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
}

// 由 owner/name 生成稳定的合法 UUID（v4 格式），供 fetchPackageVersions 的格式校验使用
function uuidFor(owner, name) {
  const hex = crypto.createHash('md5').update(`${owner}-${name}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

function packageFixture(owner, name, versions, extra) {
  return {
    uuid4: uuidFor(owner, name),
    owner,
    name,
    full_name: `${owner}-${name}`,
    is_deprecated: Boolean(extra && extra.deprecated),
    is_pinned: Boolean(extra && extra.pinned),
    categories: ['items'],
    date_updated: '2026-01-01T00:00:00Z',
    versions: versions.map(([version, downloads], index) => ({
      version_number: version,
      downloads,
      is_active: !(extra && extra.firstInactive && index === 0),
      // 越靠前的版本发布日期越新（与 Thunderstore 接口的返回顺序一致）
      date_created: new Date(Date.UTC(2026, 0, 20 - index)).toISOString(),
      description: `description of ${name}`,
      icon: index === 0 ? (extra && extra.icon) || `https://gcdn.thunderstore.io/live/static/icons/${owner}/${name}.png` : undefined
    }))
  };
}

const packages = [
  packageFixture('AuthorA', 'ModOne', [['1.2.3', 300], ['1.0.0', 900]]),
  packageFixture('AuthorB', 'ModTwo', [['0.1.0', 50]], { deprecated: true, icon: 'https://example.com/other.png' }),
  packageFixture('ebkr', 'r2modman', [['1.0.0', 1]]), // 排除列表里的包
  // 最新版本已下架：应跳过它，取仍然可用的旧版本
  packageFixture('AuthorC', 'ModThree', [['2.1.0', 10], ['2.0.0', 5]], { firstInactive: true })
];

function decode(result) {
  return JSON.parse(new TextDecoder().decode(new Uint8Array(result.data)));
}

test.after(() => {
  globalThis.fetch = realFetch;
  clearInterval(keepAlive);
});

test('首次刷新：抓取索引与分片，worker 归一化后返回轻量列表并写入磁盘缓存', async () => {
  routes = new Map([
    [
      `https://thunderstore.io/c/${slug}/api/v1/package-listing-index/`,
      async () => ({ ok: true, status: 200, arrayBuffer: async () => gzipBuffer(['https://ts.test/shard-0', 'https://ts.test/shard-1']) })
    ],
    [
      'https://ts.test/shard-0',
      async () => ({ ok: true, status: 200, arrayBuffer: async () => gzipBuffer(packages.slice(0, 2)) })
    ],
    [
      'https://ts.test/shard-1',
      async () => ({ ok: true, status: 200, arrayBuffer: async () => gzipBuffer(packages.slice(2)) })
    ]
  ]);
  fetchCalls = [];

  const result = await thunderstore.refreshCommunityPackages(slug, false);
  assert.ok(result.data instanceof ArrayBuffer, 'data 应当是 ArrayBuffer');
  assert.equal(result.stale, false);
  assert.ok(result.revision);

  const list = decode(result);
  assert.equal(list.packages.length, 3, '排除列表里的 r2modman 应被过滤');
  // 排序规则：置顶优先 → 未弃用优先 → 下载量高优先
  assert.deepEqual(
    list.packages.map((pkg) => pkg.fullName),
    ['AuthorA-ModOne', 'AuthorC-ModThree', 'AuthorB-ModTwo']
  );
  for (const pkg of list.packages) {
    assert.equal('versions' in pkg, false, '渲染层列表不应包含 versions');
  }
  const byName = new Map(list.packages.map((pkg) => [pkg.fullName, pkg]));
  assert.equal(byName.get('AuthorA-ModOne').downloads, 1200);
  assert.equal(byName.get('AuthorA-ModOne').version, '1.2.3');
  assert.equal(byName.get('AuthorB-ModTwo').deprecated, true);
  assert.equal(byName.get('AuthorB-ModTwo').icon, null, '非 Thunderstore CDN 的图标应被丢弃');
  // 最新版本按发布时间取：2.1.0 已下架时应取仍然可用的 2.0.0
  assert.equal(byName.get('AuthorC-ModThree').version, '2.0.0');

  assert.deepEqual(fetchCalls.sort(), [
    `https://thunderstore.io/c/${slug}/api/v1/package-listing-index/`,
    'https://ts.test/shard-0',
    'https://ts.test/shard-1'
  ]);

  const cacheFile = path.join(electron.userData, 'mods-cache', `${slug}.json`);
  assert.ok(fs.existsSync(cacheFile));
  const disk = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
  assert.equal(disk.version, 5);
  assert.equal(disk.packages.length, 3);
  assert.equal(disk.packages[0].versions.length, 2, '磁盘缓存保留完整版本列表');
  assert.equal(
    fs.readdirSync(path.dirname(cacheFile)).filter((name) => name.includes('.tmp')).length,
    0,
    '不残留临时文件'
  );
});

test('revision 协议：已知 revision 时不再传输数据；未变化时磁盘缓存可直接命中', async () => {
  const first = await thunderstore.listCommunityPackages(slug);
  assert.ok(first.data, '没有传 knownRevision 时应当带数据');
  const revision = first.revision;

  fetchCalls = [];
  const second = await thunderstore.listCommunityPackages(slug, revision);
  assert.equal(second.data, undefined);
  assert.equal(second.revision, revision);
  assert.equal(second.stale, false);
  assert.deepEqual(fetchCalls, [], '读缓存不应有任何网络请求');

  const third = await thunderstore.listCommunityPackages(slug, 'outdated-revision');
  assert.ok(third.data, 'revision 不一致时重新带数据');
  assert.equal(decode(third).packages.length, 3);
});

test('缓存过期：list 返回 stale，prefetch 走网络刷新后 revision 变化', async () => {
  // worker 内存里已有 slug 的缓存，改磁盘文件不会生效；这里用一个只有磁盘缓存的社区验证过期路径
  const staleSlug = 'stale-community';
  const disk = JSON.parse(fs.readFileSync(path.join(electron.userData, 'mods-cache', `${slug}.json`), 'utf8'));
  fs.writeFileSync(
    path.join(electron.userData, 'mods-cache', `${staleSlug}.json`),
    JSON.stringify({ version: 5, packages: disk.packages, fetchedAt: Date.now() - 60 * 60 * 1000 })
  );

  const stale = await thunderstore.listCommunityPackages(staleSlug);
  assert.equal(stale.stale, true);
  assert.equal(decode(stale).packages.length, 3);

  routes = new Map([
    [
      `https://thunderstore.io/c/${staleSlug}/api/v1/package-listing-index/`,
      async () => ({ ok: true, status: 200, arrayBuffer: async () => gzipBuffer(['https://ts.test/shard-x']) })
    ],
    [
      'https://ts.test/shard-x',
      async () => ({ ok: true, status: 200, arrayBuffer: async () => gzipBuffer([packages[0]]) })
    ]
  ]);
  const refreshed = await thunderstore.refreshCommunityPackages(staleSlug, false);
  assert.equal(refreshed.stale, false);
  assert.equal(decode(refreshed).packages.length, 1);
  assert.notEqual(refreshed.revision, stale.revision);

  // 缓存新鲜时 prefetch 不走网络；调用方已持有相同 revision 时不重复传输数据
  fetchCalls = [];
  const cached = await thunderstore.refreshCommunityPackages(staleSlug, false, refreshed.revision);
  assert.equal(cached.stale, false);
  assert.equal(cached.data, undefined);
  assert.deepEqual(fetchCalls, []);
});

test('缓存过期且调用方已持有相同 revision：只返回 stale 标记，不得同步触发网络刷新', async () => {
  const knownSlug = 'stale-known';
  const packagesOnDisk = JSON.parse(
    fs.readFileSync(path.join(electron.userData, 'mods-cache', `${slug}.json`), 'utf8')
  );
  fs.writeFileSync(
    path.join(electron.userData, 'mods-cache', `${knownSlug}.json`),
    JSON.stringify({ version: 5, packages: packagesOnDisk.packages, fetchedAt: Date.now() - 60 * 60 * 1000 })
  );

  // 第一次不带 revision：拿到数据与 revision
  const first = await thunderstore.listCommunityPackages(knownSlug);
  assert.equal(first.stale, true);
  assert.ok(first.data);

  // 第二次带相同 revision：缓存已过期但调用方已有数据，必须立即返回 stale，而不是当场整表下载
  fetchCalls = [];
  routes = new Map();
  const second = await thunderstore.listCommunityPackages(knownSlug, first.revision);
  assert.equal(second.data, undefined);
  assert.equal(second.stale, true);
  assert.equal(second.revision, first.revision);
  assert.deepEqual(fetchCalls, []);
});

test('版本列表与最新版本查询直接来自缓存，不产生网络请求', async () => {
  fetchCalls = [];
  const uuid = packages[0].uuid4;
  const versions = await thunderstore.fetchPackageVersions(slug, uuid);
  assert.equal(versions.namespace, 'AuthorA');
  assert.equal(versions.versions.length, 2);
  assert.equal(versions.versions[0].versionNumber, '1.2.3');
  assert.equal(versions.versions[0].fullName, 'AuthorA-ModOne-1.2.3');
  assert.equal(
    versions.versions[0].downloadUrl,
    'https://thunderstore.io/package/download/AuthorA/ModOne/1.2.3/'
  );

  const latest = await thunderstore.resolveLatestPackage(slug, 'authora-modone');
  assert.equal(latest.version, '1.2.3');
  assert.equal(latest.packageName, 'AuthorA-ModOne');
  assert.equal(await thunderstore.resolveLatestPackage(slug, 'missing-package'), null);
  assert.deepEqual(fetchCalls, []);
});

test('没有缓存且网络失败：错误原样抛给调用方，随后可重试', async () => {
  routes = new Map();
  fetchCalls = [];
  await assert.rejects(thunderstore.listCommunityPackages('brand-new-game'), /Thunderstore/);
  assert.ok(fetchCalls.length >= 1);
});

test('非法参数与 worker 内部错误都以可读的 Error 返回', async () => {
  await assert.rejects(thunderstore.listCommunityPackages('../bad'), /游戏标识无效/);
  await assert.rejects(thunderstore.fetchPackageVersions(slug, 'not-a-uuid'), /Mod 标识无效/);
});

test('disposeWorker 结束 worker，之后再次调用会重新启动', async () => {
  await thunderstore.disposeWorker();
  const result = await thunderstore.listCommunityPackages(slug);
  assert.ok(result.data);
  assert.equal(decode(result).packages.length, 3);
  await thunderstore.disposeWorker();
});
