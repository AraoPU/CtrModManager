'use strict';

// installer.js 的集成用例（纯 Node + Electron 桩，不启动任何窗口）。
// 实现方法：用 AdmZip 造真实的压缩包，通过 installer 的公开 API 走完整的
// 「建配置 → 导入 / 安装 → 启停 → 更新 → 卸载 → 扫描」链路，然后直接检查磁盘、
// mods.yml、.ctr/installed.json 三方的实际状态。

require('./helpers/electronStub');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const AdmZip = require('adm-zip');

const profiles = require('../src/main/profiles');
const installer = require('../src/main/installer');
const electron = globalThis.__ctrElectron;

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ctr-installer-'));
const game = 'test-game';
const keepAlive = setInterval(() => {}, 1000);
const realFetch = globalThis.fetch;

installer.configure({ onDownloads: () => {}, onProfileUpdated: () => {} });

test.after(async () => {
  clearInterval(keepAlive);
  globalThis.fetch = realFetch;
  await require('../src/main/thunderstore').disposeWorker();
  fs.rmSync(tempRoot, { recursive: true, force: true });
});

/* ---------- 辅助函数 ---------- */

let zipSequence = 0;
function buildZip(files) {
  zipSequence += 1;
  const target = path.join(tempRoot, `pkg-${zipSequence}.zip`);
  const zip = new AdmZip();
  for (const [name, content] of Object.entries(files)) {
    zip.addFile(name, Buffer.isBuffer(content) ? content : Buffer.from(content));
  }
  zip.writeZip(target);
  return target;
}

// 解压失败用例专用：把某个条目的「解压后尺寸」改大，让 yauzl 在流式解压时发现尺寸不符
function lieAboutSize(zipPath, suffix) {
  const buffer = fs.readFileSync(zipPath);
  const signature = Buffer.from([0x50, 0x4b, 0x01, 0x02]);
  let patched = 0;
  for (let offset = 0; offset <= buffer.length - 46; offset += 1) {
    if (!buffer.subarray(offset, offset + 4).equals(signature)) continue;
    const nameLength = buffer.readUInt16LE(offset + 28);
    const name = buffer.subarray(offset + 46, offset + 46 + nameLength).toString('utf8');
    if (name.endsWith(suffix)) {
      buffer.writeUInt32LE(9999, offset + 24);
      patched += 1;
    }
  }
  if (patched !== 1) throw new Error(`没有找到唯一的 ${suffix} 条目`);
  fs.writeFileSync(zipPath, buffer);
}

async function waitForTask(id, timeout = 30000) {
  const startedAt = Date.now();
  for (;;) {
    const task = installer.getTasks().find((item) => item.id === id);
    if (!task) throw new Error('任务已从列表中消失');
    if (['done', 'error', 'cancelled'].includes(task.status)) return task;
    if (Date.now() - startedAt > timeout) throw new Error(`等待任务结束超时（当前 ${task.status}）`);
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

async function waitForStatus(id, status, timeout = 30000) {
  const startedAt = Date.now();
  for (;;) {
    const task = installer.getTasks().find((item) => item.id === id);
    if (!task) return null;
    if (task.status === status) return task;
    if (['done', 'error', 'cancelled'].includes(task.status)) return null;
    if (Date.now() - startedAt > timeout) return null;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

const created = [];
async function createProfile(name, slug = game) {
  const profile = await profiles.createProfile(slug, name);
  created.push(profile);
  return profile;
}

// 网络安装用例各自用一个独立社区：worker 会按社区缓存解析结果，新社区必然从磁盘缓存文件读取
async function freshGameProfile(prefix) {
  const slug = `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const profile = await createProfile('网络', slug);
  return { slug, profileId: profile.id, dir: profile.dir };
}

function readMods(dir) {
  return profiles.readModsYml(dir);
}

function readInstalled(dir) {
  return JSON.parse(fs.readFileSync(path.join(dir, '.ctr', 'installed.json'), 'utf8'));
}

const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

/* ---------- 本地导入 / 更新 / 启停 / 回滚 ---------- */

test('本地导入：文件按 installRules 路由、manifest/icon 写入包目录、两侧记录一致', async () => {
  const profile = await createProfile('本地导入');
  const zipPath = buildZip({
    'BepInEx/plugins/LocalMod/LocalMod.dll': 'MZ-local-mod',
    'config/LocalMod.cfg': 'enabled = true\n',
    'icon.png': pngBytes,
    'manifest.json': JSON.stringify({ name: 'Local Mod', version_number: '1.0.0' }),
    'README.md': 'docs'
  });

  const task = await installer.startLocalImport(game, profile.id, zipPath, {
    name: 'LocalMod',
    author: 'Tester',
    version: '1.0.0'
  });
  const finished = await waitForTask(task.id);
  assert.equal(finished.status, 'done', `导入失败：${finished.error}`);

  const dir = profile.dir;
  assert.equal(
    fs.readFileSync(path.join(dir, 'BepInEx/plugins/Tester-LocalMod/LocalMod/LocalMod.dll'), 'utf8'),
    'MZ-local-mod'
  );
  // 配置平铺到 BepInEx/config，而不是留在包目录里
  assert.equal(fs.readFileSync(path.join(dir, 'BepInEx/config/LocalMod.cfg'), 'utf8'), 'enabled = true\n');
  // 根目录的 README 不需要进游戏目录
  assert.equal(fs.existsSync(path.join(dir, 'README.md')), false);
  // 包目录里同时写入 manifest.json / icon.png，供 LethalConfig 之类的工具识别
  const meta = JSON.parse(fs.readFileSync(path.join(dir, 'BepInEx/plugins/Tester-LocalMod/manifest.json'), 'utf8'));
  assert.equal(meta.version_number, '1.0.0');
  assert.equal(meta.website_url, '');
  assert.ok(fs.readFileSync(path.join(dir, 'BepInEx/plugins/Tester-LocalMod/icon.png')).equals(pngBytes));

  const mods = readMods(dir);
  assert.equal(mods.length, 1);
  assert.equal(mods[0].name, 'Tester-LocalMod');
  assert.equal(mods[0].enabled, true);

  const installed = readInstalled(dir);
  const record = installed.mods['Tester-LocalMod-1.0.0'];
  assert.ok(record, '安装记录应存在');
  // 根目录的 manifest.json / icon.png 按既有路由落到包目录，并被 writePackageMeta 改写成标准清单
  assert.deepEqual(record.files.sort(), [
    'BepInEx/config/LocalMod.cfg',
    'BepInEx/plugins/Tester-LocalMod/LocalMod/LocalMod.dll',
    'BepInEx/plugins/Tester-LocalMod/icon.png',
    'BepInEx/plugins/Tester-LocalMod/manifest.json'
  ]);
  assert.ok(
    fs
      .readdirSync(path.join(dir, '.ctr/icons'))
      .some((name) => name.toLowerCase().startsWith('tester-localmod-1.0.0'))
  );
});

test('更新：移除旧版本独有文件、替换内容、清掉旧版本图标、只保留一条记录', async () => {
  const profile = await createProfile('更新');
  const v1 = buildZip({
    'BepInEx/plugins/UpMod/keep.dll': 'v1-keep',
    'BepInEx/plugins/UpMod/old.dll': 'v1-old',
    'icon.png': pngBytes
  });
  const first = await waitForTask(
    (await installer.startLocalImport(game, profile.id, v1, { name: 'UpMod', author: 'Tester', version: '1.0.0' })).id
  );
  assert.equal(first.status, 'done', first.error);

  const dir = profile.dir;
  assert.ok(fs.readdirSync(path.join(dir, '.ctr/icons')).some((name) => name.includes('1.0.0')));

  const v2 = buildZip({
    'BepInEx/plugins/UpMod/keep.dll': 'v2-keep',
    'BepInEx/plugins/UpMod/new.dll': 'v2-new',
    'icon.png': pngBytes
  });
  const second = await waitForTask(
    (await installer.startLocalImport(game, profile.id, v2, { name: 'UpMod', author: 'Tester', version: '2.0.0' })).id
  );
  assert.equal(second.status, 'done', second.error);

  assert.equal(fs.readFileSync(path.join(dir, 'BepInEx/plugins/Tester-UpMod/UpMod/keep.dll'), 'utf8'), 'v2-keep');
  assert.equal(fs.existsSync(path.join(dir, 'BepInEx/plugins/Tester-UpMod/UpMod/new.dll')), true);
  assert.equal(fs.existsSync(path.join(dir, 'BepInEx/plugins/Tester-UpMod/UpMod/old.dll')), false, '旧版本独有的文件应被删除');

  const mods = readMods(dir);
  assert.equal(mods.length, 1, 'mods.yml 只应有一条记录');
  assert.equal(mods[0].versionNumber.major, 2);

  assert.deepEqual(Object.keys(readInstalled(dir).mods), ['Tester-UpMod-2.0.0']);

  const icons = fs.readdirSync(path.join(dir, '.ctr/icons'));
  assert.equal(icons.filter((name) => name.includes('1.0.0')).length, 0, '旧版本图标应被清理');
  assert.equal(icons.filter((name) => name.includes('2.0.0')).length, 1);
});

test('更新解压失败：旧版本的文件与安装记录被还原，不会因为「先删后装」把 Mod 弄丢', async () => {
  const profile = await createProfile('更新失败');
  const dir = profile.dir;

  const v1 = buildZip({ 'BepInEx/plugins/UpFail/keep.dll': 'v1-keep' });
  const first = await waitForTask(
    (await installer.startLocalImport(game, profile.id, v1, { name: 'UpFail', author: 'Tester', version: '1.0.0' })).id
  );
  assert.equal(first.status, 'done', first.error);

  // 第二版：先写一个新文件，再让下一个条目声明错误尺寸，解压中途报错
  const v2 = buildZip({
    'BepInEx/plugins/UpFail/keep.dll': 'v2-keep',
    'BepInEx/plugins/UpFail/broken.dll': 'broken'
  });
  lieAboutSize(v2, 'broken.dll');
  const second = await waitForTask(
    (await installer.startLocalImport(game, profile.id, v2, { name: 'UpFail', author: 'Tester', version: '2.0.0' })).id
  );
  assert.equal(second.status, 'error', '解压失败时任务应报错');

  // 旧版本文件被还原，新版本写了一半的文件不残留
  assert.equal(
    fs.readFileSync(path.join(dir, 'BepInEx/plugins/Tester-UpFail/UpFail/keep.dll'), 'utf8'),
    'v1-keep',
    '旧版本内容应被还原'
  );
  assert.equal(
    fs.existsSync(path.join(dir, 'BepInEx/plugins/Tester-UpFail/UpFail/broken.dll')),
    false,
    '失败时写入的新文件应被清理'
  );

  // 记录也要还原，否则界面上这个 Mod 会「凭空消失」
  const mods = readMods(dir);
  assert.equal(mods.length, 1, 'mods.yml 应恢复旧版本记录');
  assert.equal(mods[0].versionNumber.major, 1);
  assert.deepEqual(Object.keys(readInstalled(dir).mods), ['Tester-UpFail-1.0.0']);

  // 还原后快照目录应被清理，不留在配置里
  assert.equal(fs.existsSync(path.join(dir, '.ctr/update-backup/Tester-UpFail')), false);
});

test('启用 / 禁用：文件改 .old，mods.yml 同步；再启用能恢复', async () => {
  const profile = await createProfile('启停');
  const zipPath = buildZip({
    'BepInEx/plugins/ToggleMod/ToggleMod.dll': 'toggle',
    'BepInEx/plugins/ToggleMod/extra.dll': 'extra'
  });
  await waitForTask(
    (await installer.startLocalImport(game, profile.id, zipPath, { name: 'ToggleMod', author: 'Tester', version: '1.0.0' })).id
  );

  const dir = profile.dir;
  const target = path.join(dir, 'BepInEx/plugins/Tester-ToggleMod/ToggleMod/ToggleMod.dll');

  const off = await installer.setModEnabled(game, profile.id, 'Tester-ToggleMod', false);
  assert.equal(off.enabled, false);
  assert.equal(fs.existsSync(target), false);
  assert.equal(fs.existsSync(`${target}.old`), true);
  assert.equal(readMods(dir).find((entry) => entry.name === 'Tester-ToggleMod').enabled, false);

  const on = await installer.setModEnabled(game, profile.id, 'Tester-ToggleMod', true);
  assert.equal(on.enabled, true);
  assert.equal(fs.readFileSync(target, 'utf8'), 'toggle');
  assert.equal(fs.existsSync(`${target}.old`), false);
});

test('解压中途失败：已写入的文件回滚，不留下「有文件、无记录」的孤儿，任务报错', async () => {
  const profile = await createProfile('回滚');
  const zipPath = buildZip({
    'BepInEx/plugins/BadMod/first.dll': 'first',
    'BepInEx/plugins/BadMod/second.dll': 'second'
  });
  lieAboutSize(zipPath, 'second.dll');

  const task = await installer.startLocalImport(game, profile.id, zipPath, {
    name: 'BadMod',
    author: 'Tester',
    version: '1.0.0'
  });
  const finished = await waitForTask(task.id);
  assert.equal(finished.status, 'error');
  assert.ok(finished.steps[0].error);

  const dir = profile.dir;
  assert.equal(fs.existsSync(path.join(dir, 'BepInEx/plugins/Tester-BadMod/BadMod/first.dll')), false, '已写入的文件应回滚');
  assert.equal(fs.existsSync(path.join(dir, 'BepInEx/plugins/Tester-BadMod/BadMod/second.dll')), false);
  assert.equal(readMods(dir).length, 0, 'mods.yml 不应留下记录');
  assert.equal(fs.existsSync(path.join(dir, '.ctr/installed.json')), false, '安装记录不应写入');
});

test('readState：JSON 损坏时先备份再按空记录处理；瞬时读取错误必须抛出而不是当成空记录', async () => {
  const profile = await createProfile('记录保护');
  const zipPath = buildZip({ 'BepInEx/plugins/RecMod/RecMod.dll': 'x' });
  await waitForTask(
    (await installer.startLocalImport(game, profile.id, zipPath, { name: 'RecMod', author: 'Tester', version: '1.0.0' })).id
  );

  const dir = profile.dir;
  const stateFile = path.join(dir, '.ctr/installed.json');
  assert.ok(fs.existsSync(stateFile));

  // 1) 内容损坏：备份 + 空记录
  fs.writeFileSync(stateFile, '{ this is not json');
  const shared = await installer.getSharedFiles(game, profile.id);
  assert.deepEqual(shared, {});
  assert.ok(fs.existsSync(`${stateFile}.bak`), '损坏的文件应备份为 .bak');

  // 2) 瞬时错误（installed.json 变成目录 → EISDIR）：必须抛出，不能返回空记录。
  //    注意不能用「.ctr 变成文件」来模拟：Windows 下这种路径会把 ENOENT 报出来，与「文件不存在」无法区分。
  const ctrDir = path.join(dir, '.ctr');
  const movedDir = path.join(dir, '.ctr-moved');
  fs.renameSync(ctrDir, movedDir);
  fs.mkdirSync(ctrDir);
  fs.mkdirSync(path.join(ctrDir, 'installed.json'));
  await assert.rejects(installer.getSharedFiles(game, profile.id), /读取安装记录失败/);
  fs.rmSync(ctrDir, { recursive: true, force: true });
  fs.renameSync(movedDir, ctrDir);
});

test('配置被删除后重试残留的失败任务：不重建目录，任务以「配置已不存在」结束', async () => {
  const profile = await createProfile('删除后重试');
  const brokenZip = path.join(tempRoot, 'broken.zip');
  fs.writeFileSync(brokenZip, Buffer.from('not a zip at all, just plain bytes to make it fail'));

  const task = await installer.startLocalImport(game, profile.id, brokenZip, {
    name: 'Ghost',
    author: 'Tester',
    version: '1.0.0'
  });
  const failed = await waitForTask(task.id);
  assert.equal(failed.status, 'error');

  // 模拟「删除配置但任务还留在列表里」：直接删目录，不清理任务
  const dir = profile.dir;
  await profiles.deleteProfile(game, profile.id);
  assert.equal(fs.existsSync(dir), false);

  installer.retryTask(task.id);
  const retried = await waitForTask(task.id);
  assert.equal(retried.status, 'error');
  assert.match(retried.error, /配置已不存在/);
  assert.equal(fs.existsSync(dir), false, '不能在已删除的路径上重建目录');
});

test('remapProfileTasks / dropProfileTasks：改名同步引用，删除时丢弃历史任务', async () => {
  const profile = await createProfile('任务重映射');
  const brokenZip = path.join(tempRoot, 'broken2.zip');
  fs.writeFileSync(brokenZip, Buffer.from('broken'));
  const task = await installer.startLocalImport(game, profile.id, brokenZip, {
    name: 'Remap',
    author: 'Tester',
    version: '1.0.0'
  });
  await waitForTask(task.id);

  const renamed = await profiles.renameProfile(game, profile.id, '任务重映射-改名');
  installer.remapProfileTasks(game, profile.id, renamed.id);
  const snapshot = installer.getTasks().find((item) => item.id === task.id);
  assert.equal(snapshot.profileId, renamed.id);

  installer.dropProfileTasks(game, renamed.id);
  assert.equal(installer.getTasks().some((item) => item.id === task.id), false, '历史任务应被丢弃');
});

/* ---------- 取消 ---------- */

test('取消排队中的任务：直接出队，不产生任何文件', async () => {
  const { slug, profileId, dir } = await freshGameProfile('cancel-queue');
  // 任务 A 占住队列：下载一个 3MB 的慢速流（约 2.4 秒）
  const blocker = installNetwork({
    slug,
    profileId,
    uuid: 'aaaaaaaa-1111-4111-8111-111111111111',
    version: '1.0.0',
    name: 'Blocker',
    slow: 50,
    totalBytes: 3 * 1024 * 1024
  });
  // processQueue 会同步进入 processTask，返回时状态可能已经是 downloading
  assert.ok(['queued', 'downloading'].includes(blocker.status), `阻塞任务状态异常：${blocker.status}`);

  const queuedZip = buildZip({ 'BepInEx/plugins/Queued/Queued.dll': 'q' });
  const queued = await installer.startLocalImport(slug, profileId, queuedZip, {
    name: 'Queued',
    author: 'Tester',
    version: '1.0.0'
  });
  assert.equal(queued.status, 'queued');

  const result = installer.cancelTask(queued.id);
  assert.equal(result.status, 'cancelled');
  assert.equal(installer.getTasks().some((item) => item.id === queued.id), false);

  await waitForTask(blocker.id);
  assert.equal(fs.existsSync(path.join(dir, 'BepInEx/plugins/Tester-Queued')), false);
});

test('取消下载中的任务：状态变为 cancelled、不写入安装记录', async () => {
  const { slug, profileId, dir } = await freshGameProfile('cancel-active');
  const task = installNetwork({
    slug,
    profileId,
    uuid: 'bbbbbbbb-2222-4222-8222-222222222222',
    version: '1.0.0',
    name: 'SlowMod',
    slow: 60,
    totalBytes: 4 * 1024 * 1024
  });

  const downloading = await waitForStatus(task.id, 'downloading');
  assert.ok(downloading, '任务应进入下载状态');
  await new Promise((resolve) => setTimeout(resolve, 150));

  installer.cancelTask(task.id);
  const finished = await waitForTask(task.id);
  assert.equal(finished.status, 'cancelled');
  assert.equal(readMods(dir).length, 0);
  assert.equal(fs.existsSync(path.join(dir, '.ctr/installed.json')), false);
  assert.equal(fs.existsSync(path.join(dir, 'BepInEx/plugins/NetAuthor-SlowMod')), false);
});

test('暂停 / 继续下载：暂停期间进度基本不动，继续后正常完成', async () => {
  const { slug, profileId, dir } = await freshGameProfile('pause');
  const uuid = 'eeeeeeee-8888-4888-8888-888888888888';
  writePackageCache(slug, { uuid, name: 'PauseMod', owner: 'NetAuthor', version: '1.0.0' });
  // 用随机数据造一个接近 2MB、压缩率很低的真实压缩包，保证下载阶段有足够时间暂停
  const zipBytes = fs.readFileSync(
    buildZip({
      'BepInEx/plugins/PauseMod/blob.bin': crypto.randomBytes(2 * 1024 * 1024)
    })
  );
  globalThis.fetch = async (url) => {
    if (String(url).includes('/package/download/')) {
      return {
        ok: true,
        status: 200,
        headers: { get: (key) => (key === 'content-length' ? String(zipBytes.length) : null) },
        body: slowStream(zipBytes, 40)
      };
    }
    return { ok: false, status: 404, headers: { get: () => null }, body: null, json: async () => ({}) };
  };

  const task = installer.startInstall({
    game: slug,
    profileId,
    uuid,
    versionNumber: '1.0.0',
    name: 'PauseMod'
  });

  assert.ok(await waitForStatus(task.id, 'downloading'), '任务应进入下载状态');
  await new Promise((resolve) => setTimeout(resolve, 250));

  const paused = installer.pauseTask(task.id);
  assert.equal(paused.status, 'paused');
  const progressAtPause = installer.getTasks().find((item) => item.id === task.id).progress;

  await new Promise((resolve) => setTimeout(resolve, 400));
  const stillPaused = installer.getTasks().find((item) => item.id === task.id);
  assert.equal(stillPaused.status, 'paused', '暂停后不应自行继续');
  assert.ok(
    stillPaused.progress - progressAtPause < 0.1,
    `暂停期间进度不应继续增长（${progressAtPause} → ${stillPaused.progress}）`
  );

  installer.resumeTask(task.id);
  const finished = await waitForTask(task.id);
  assert.equal(finished.status, 'done', finished.error);
  assert.equal(
    fs.existsSync(path.join(dir, 'BepInEx/plugins/NetAuthor-PauseMod/PauseMod/blob.bin')),
    true
  );
});

test('暂停后取消：删除未下载完的临时压缩包，不写入安装记录', async () => {
  const { slug, profileId, dir } = await freshGameProfile('pause-cancel');
  const tempDir = path.join(os.tmpdir(), 'ctr-mod-downloads');
  const countTempZips = () => {
    try {
      return fs.readdirSync(tempDir).filter((name) => name.endsWith('.zip')).length;
    } catch {
      return 0;
    }
  };

  const task = installNetwork({
    slug,
    profileId,
    uuid: 'ffffffff-9999-4999-8999-999999999999',
    version: '1.0.0',
    name: 'PauseCancel',
    slow: 50,
    totalBytes: 3 * 1024 * 1024
  });

  assert.ok(await waitForStatus(task.id, 'downloading'), '任务应进入下载状态');
  await new Promise((resolve) => setTimeout(resolve, 150));
  installer.pauseTask(task.id);
  const pausedTempCount = countTempZips();
  assert.ok(pausedTempCount > 0, '暂停时应保留临时文件以便续传');

  installer.cancelTask(task.id);
  const finished = await waitForTask(task.id);
  assert.equal(finished.status, 'cancelled');
  assert.ok(countTempZips() < pausedTempCount, '取消后应删除未下载完的临时文件');
  assert.equal(readMods(dir).length, 0);
  assert.equal(fs.existsSync(path.join(dir, 'BepInEx/plugins/NetAuthor-PauseCancel')), false);
});

test('导入任务可单独取消子项：取消后跳过该 Mod，任务正常结束', async () => {
  const { slug, profileId, dir } = await freshGameProfile('step-cancel');
  const stepModUuid = 'aaaaaaaa-7777-4777-8777-777777777777';
  writePackageCache(slug, {
    uuid: stepModUuid,
    name: 'StepMod',
    owner: 'NetAuthor',
    version: '1.0.0'
  });

  // 用一个慢速任务占住队列，让导入任务先处于等待状态
  const blocker = installNetwork({
    slug,
    profileId,
    uuid: 'bbbbbbbb-7777-4777-8777-777777777777',
    version: '1.0.0',
    name: 'Blocker',
    slow: 50,
    totalBytes: 2 * 1024 * 1024
  });
  assert.ok(await waitForStatus(blocker.id, 'downloading'));

  const importTask = installer.startProfileImport(slug, profileId, [
    {
      uuid: stepModUuid,
      packageName: 'NetAuthor-StepMod',
      namespace: 'NetAuthor',
      name: 'StepMod',
      version: '1.0.0'
    }
  ]);
  assert.equal(importTask.status, 'queued');
  const cancelledStep = installer.cancelStep(importTask.id, 'NetAuthor-StepMod-1.0.0');
  assert.equal(cancelledStep.steps[0].status, 'cancelled');

  installer.cancelTask(blocker.id);
  await waitForTask(blocker.id);

  const finished = await waitForTask(importTask.id);
  assert.equal(finished.status, 'done', finished.error);
  assert.equal(finished.steps[0].status, 'cancelled');
  assert.equal(readMods(dir).length, 0);
  assert.equal(fs.existsSync(path.join(dir, 'BepInEx/plugins/NetAuthor-StepMod')), false);
});

test('导入任务下载中取消子项：中断该项下载、清理临时文件，任务正常结束', async () => {
  const { slug, profileId, dir } = await freshGameProfile('step-cancel-active');
  const uuid = 'cccccccc-7777-4777-8777-777777777777';
  writePackageCache(slug, { uuid, name: 'ActiveStep', owner: 'NetAuthor', version: '1.0.0' });

  const zipBytes = fs.readFileSync(
    buildZip({
      'BepInEx/plugins/ActiveStep/blob.bin': crypto.randomBytes(2 * 1024 * 1024)
    })
  );
  globalThis.fetch = async (url) => {
    if (String(url).includes('/package/download/')) {
      return {
        ok: true,
        status: 200,
        headers: { get: (key) => (key === 'content-length' ? String(zipBytes.length) : null) },
        body: slowStream(zipBytes, 40)
      };
    }
    return { ok: false, status: 404, headers: { get: () => null }, body: null, json: async () => ({}) };
  };

  const task = installer.startProfileImport(slug, profileId, [
    {
      uuid,
      packageName: 'NetAuthor-ActiveStep',
      namespace: 'NetAuthor',
      name: 'ActiveStep',
      version: '1.0.0'
    }
  ]);

  const startedAt = Date.now();
  for (;;) {
    const current = installer.getTasks().find((item) => item.id === task.id);
    if (current && current.steps[0] && current.steps[0].status === 'downloading') break;
    if (Date.now() - startedAt > 30000) throw new Error('等待子项进入下载状态超时');
    await new Promise((resolve) => setTimeout(resolve, 20));
  }

  await new Promise((resolve) => setTimeout(resolve, 150));
  installer.cancelStep(task.id, 'NetAuthor-ActiveStep-1.0.0');

  const finished = await waitForTask(task.id);
  assert.equal(finished.status, 'done', finished.error);
  assert.equal(finished.steps[0].status, 'cancelled');
  assert.equal(readMods(dir).length, 0);
  assert.equal(fs.existsSync(path.join(dir, 'BepInEx/plugins/NetAuthor-ActiveStep')), false);
});

/* ---------- 卸载 ---------- */

test('卸载：删除文件、记录与配置，并清掉该包的共享备份目录', async () => {
  const profile = await createProfile('卸载');
  const zipPath = buildZip({
    'BepInEx/plugins/RemMod/RemMod.dll': 'rem',
    'config/RemMod.cfg': 'x = 1\n'
  });
  await waitForTask(
    (await installer.startLocalImport(game, profile.id, zipPath, { name: 'RemMod', author: 'Tester', version: '1.0.0' })).id
  );

  const dir = profile.dir;
  // 造一个该包的共享备份目录，卸载后应当消失
  const sharedDir = path.join(dir, '.ctr/shared/Tester-RemMod/BepInEx/plugins');
  fs.mkdirSync(sharedDir, { recursive: true });
  fs.writeFileSync(path.join(sharedDir, 'old.dll'), 'old');

  const result = await installer.removeMods(game, profile.id, ['Tester-RemMod']);
  assert.deepEqual(result.removed, ['Tester-RemMod']);
  // 配置文件作为「已跟踪文件」在第一步就被删掉了，removeModConfigs 只兜底清理未跟踪的 cfg
  assert.equal(result.configs, 0);

  assert.equal(fs.existsSync(path.join(dir, 'BepInEx/plugins/Tester-RemMod')), false);
  assert.equal(fs.existsSync(path.join(dir, 'BepInEx/config/RemMod.cfg')), false);
  assert.equal(fs.existsSync(path.join(dir, '.ctr/shared/Tester-RemMod')), false);
  assert.equal(readMods(dir).length, 0);
  assert.deepEqual(Object.keys(readInstalled(dir).mods), []);
});

/* ---------- 网络安装（fetch 桩） ---------- */

// 慢速流：按块发送真实的压缩包字节，用间隔制造「下载中」的窗口
function slowStream(data, chunkDelayMs) {
  const chunkSize = 64 * 1024;
  let offset = 0;
  return new ReadableStream({
    pull(controller) {
      return new Promise((resolve) => {
        setTimeout(() => {
          try {
            if (offset >= data.length) {
              controller.close();
            } else {
              controller.enqueue(new Uint8Array(data.subarray(offset, offset + chunkSize)));
              offset += chunkSize;
            }
          } catch {
            // 任务取消后流已被销毁，再 enqueue 会抛 InvalidState，忽略即可
          }
          resolve();
        }, chunkDelayMs);
      });
    }
  });
}

// 在指定社区写入一条包缓存，供 worker 的 versions / latest 查询使用
function writePackageCache(slug, entry) {
  const owner = entry.owner || 'NetAuthor';
  const fullName = `${owner}-${entry.name}`;
  const cacheDir = path.join(electron.userData, 'mods-cache');
  fs.mkdirSync(cacheDir, { recursive: true });
  const cacheFile = path.join(cacheDir, `${slug}.json`);
  fs.writeFileSync(
    cacheFile,
    JSON.stringify({
      version: 5,
      fetchedAt: Date.now(),
      packages: [
        {
          uuid: entry.uuid,
          name: entry.name,
          fullName,
          owner,
          description: 'net',
          icon: null,
          version: entry.version,
          downloads: 1,
          updated: null,
          deprecated: false,
          pinned: false,
          categories: [],
          versions: [
            {
              versionNumber: entry.version,
              downloads: 1,
              dateCreated: '2026-01-01T00:00:00.000Z'
            }
          ]
        }
      ]
    })
  );
}

function installNetwork(options) {
  const owner = 'NetAuthor';
  const fullName = `${owner}-${options.name}`;
  const cacheDir = path.join(electron.userData, 'mods-cache');
  fs.mkdirSync(cacheDir, { recursive: true });
  const cacheFile = path.join(cacheDir, `${options.slug}.json`);
  const cache = { version: 5, fetchedAt: Date.now(), packages: [] };
  cache.packages.push({
    uuid: options.uuid,
    name: options.name,
    fullName,
    owner,
    description: 'net',
    icon: null,
    version: options.version,
    downloads: 1,
    updated: null,
    deprecated: false,
    pinned: false,
    categories: [],
    versions: [
      { versionNumber: options.version, downloads: 1, dateCreated: '2026-01-01T00:00:00.000Z' }
    ]
  });
  fs.writeFileSync(cacheFile, JSON.stringify(cache));

  // 下载内容是一个真实的压缩包
  const zipBytes = fs.readFileSync(
    buildZip({ [`BepInEx/plugins/${options.name}/${options.name}.dll`]: 'net-content' })
  );
  const payload = options.totalBytes ? Buffer.alloc(options.totalBytes, 1) : zipBytes;

  globalThis.fetch = async (url) => {
    if (String(url).includes('/package/download/')) {
      const body = options.slow
        ? slowStream(payload, options.slow)
        : new Blob([payload]).stream();
      return {
        ok: true,
        status: 200,
        headers: { get: (key) => (key === 'content-length' ? String(payload.length) : null) },
        body
      };
    }
    return { ok: false, status: 404, headers: { get: () => null }, body: null, json: async () => ({}) };
  };

  return installer.startInstall({
    game: options.slug,
    profileId: options.profileId,
    uuid: options.uuid,
    versionNumber: options.version,
    name: options.name
  });
}

test('网络安装（含依赖）：依赖先安装，全部写入记录，图标/清单就位', async () => {
  const { slug, profileId, dir } = await freshGameProfile('net-install');
  const depUuid = 'cccccccc-3333-4333-8333-333333333333';
  const rootUuid = 'dddddddd-4444-4444-8444-444444444444';

  const cacheFile = path.join(electron.userData, 'mods-cache', `${slug}.json`);
  fs.writeFileSync(
    cacheFile,
    JSON.stringify({
      version: 5,
      fetchedAt: Date.now(),
      packages: [
        {
          uuid: depUuid,
          name: 'DepMod',
          fullName: 'NetAuthor-DepMod',
          owner: 'NetAuthor',
          description: 'dep',
          icon: null,
          version: '1.0.0',
          downloads: 1,
          updated: null,
          deprecated: false,
          pinned: false,
          categories: [],
          versions: [{ versionNumber: '1.0.0', downloads: 1, dateCreated: '2026-01-01T00:00:00.000Z' }]
        },
        {
          uuid: rootUuid,
          name: 'RootMod',
          fullName: 'NetAuthor-RootMod',
          owner: 'NetAuthor',
          description: 'root',
          icon: null,
          version: '1.0.0',
          downloads: 1,
          updated: null,
          deprecated: false,
          pinned: false,
          categories: [],
          versions: [{ versionNumber: '1.0.0', downloads: 1, dateCreated: '2026-01-01T00:00:00.000Z' }]
        }
      ]
    })
  );

  const depZip = fs.readFileSync(
    buildZip({
      'manifest.json': JSON.stringify({ name: 'DepMod', version_number: '1.0.0' }),
      'BepInEx/plugins/DepMod/DepMod.dll': 'dep'
    })
  );
  const rootZip = fs.readFileSync(
    buildZip({
      'manifest.json': JSON.stringify({
        name: 'RootMod',
        version_number: '1.0.0',
        dependencies: ['NetAuthor-DepMod-1.0.0']
      }),
      'BepInEx/plugins/RootMod/RootMod.dll': 'root'
    })
  );

  globalThis.fetch = async (url) => {
    const text = String(url);
    const payload = text.includes('DepMod') ? depZip : rootZip;
    if (text.includes('/package/download/')) {
      return {
        ok: true,
        status: 200,
        headers: { get: (key) => (key === 'content-length' ? String(payload.length) : null) },
        body: new Blob([payload]).stream()
      };
    }
    return { ok: false, status: 404, headers: { get: () => null }, body: null, json: async () => ({}) };
  };

  const task = installer.startInstall({
    game: slug,
    profileId,
    uuid: rootUuid,
    versionNumber: '1.0.0',
    name: 'RootMod'
  });
  const finished = await waitForTask(task.id);
  assert.equal(finished.status, 'done', finished.error);

  const names = readMods(dir).map((entry) => entry.name).sort();
  assert.deepEqual(names, ['NetAuthor-DepMod', 'NetAuthor-RootMod']);
  const dep = fs.statSync(path.join(dir, 'BepInEx/plugins/NetAuthor-DepMod/DepMod/DepMod.dll'));
  const root = fs.statSync(path.join(dir, 'BepInEx/plugins/NetAuthor-RootMod/RootMod/RootMod.dll'));
  assert.equal(dep.isFile(), true);
  assert.equal(root.isFile(), true);
  // 依赖先于根 Mod 安装：依赖文件的 mtime 不晚于根 Mod
  assert.ok(dep.mtimeMs <= root.mtimeMs + 5);

  const installed = readInstalled(dir);
  assert.deepEqual(Object.keys(installed.mods).sort(), [
    'NetAuthor-DepMod-1.0.0',
    'NetAuthor-RootMod-1.0.0'
  ]);
  // 根 Mod 的依赖声明写入 mods.yml
  const rootEntry = readMods(dir).find((entry) => entry.name === 'NetAuthor-RootMod');
  assert.deepEqual(rootEntry.dependencies, ['NetAuthor-DepMod-1.0.0']);
});
