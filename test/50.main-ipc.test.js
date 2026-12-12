'use strict';

// main.js 的 IPC 层用例：包列表 revision 协议、.r2z 导入匹配、配置改名 / 删除的任务联动、
// 取消任务、关窗确认。
// 全程只调用 ipcMain 注册的处理器，不创建真实窗口、不启动游戏。

require('./helpers/electronStub');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const AdmZip = require('adm-zip');

const electron = globalThis.__ctrElectron;
const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ctr-main-'));
const realFetch = globalThis.fetch;
const keepAlive = setInterval(() => {}, 1000);

require('../src/main/main');
const profiles = require('../src/main/profiles');
const installer = require('../src/main/installer');
const thunderstore = require('../src/main/thunderstore');

const game = 'ipc-game';

async function ready() {
  for (let index = 0; index < 5; index += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
}

async function invoke(channel, ...args) {
  const result = await electron.ipcMain.invoke(channel, ...args);
  if (!result.ok) throw result.error;
  return result.value;
}

async function waitForTask(id, timeout = 30000) {
  const startedAt = Date.now();
  for (;;) {
    const task = installer.getTasks().find((item) => item.id === id);
    if (task && ['done', 'error', 'cancelled'].includes(task.status)) return task;
    if (Date.now() - startedAt > timeout) throw new Error('等待任务结束超时');
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

function buildZip(files) {
  const target = path.join(tempRoot, `z-${Math.random().toString(36).slice(2, 8)}.zip`);
  const zip = new AdmZip();
  for (const [name, content] of Object.entries(files)) zip.addFile(name, Buffer.from(content));
  zip.writeZip(target);
  return target;
}

// 在指定社区写入一条包缓存，供 worker 读取
function writePackageCache(slug, pkg) {
  const file = path.join(electron.userData, 'mods-cache', `${slug}.json`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(
    file,
    JSON.stringify({
      version: 5,
      fetchedAt: Date.now(),
      packages: [
        {
          description: '',
          icon: null,
          downloads: 1,
          updated: null,
          deprecated: false,
          pinned: false,
          categories: [],
          versions: [
            { versionNumber: pkg.version, downloads: 1, dateCreated: '2026-01-01T00:00:00.000Z' }
          ],
          ...pkg
        }
      ]
    })
  );
}

// 用慢速下载制造一个「进行中」的任务（3MB / 64KB 每块 / 50ms ≈ 2.4 秒）
function slowFetch() {
  const payload = Buffer.alloc(3 * 1024 * 1024, 7);
  globalThis.fetch = async (url) => {
    if (!String(url).includes('/package/download/')) {
      return { ok: false, status: 404, headers: { get: () => null }, body: null, json: async () => ({}) };
    }
    let offset = 0;
    const body = new ReadableStream({
      pull(controller) {
        return new Promise((resolve) => {
          setTimeout(() => {
            try {
              if (offset >= payload.length) controller.close();
              else {
                controller.enqueue(new Uint8Array(payload.subarray(offset, offset + 64 * 1024)));
                offset += 64 * 1024;
              }
            } catch {
              // 取消后流已销毁
            }
            resolve();
          }, 50);
        });
      }
    });
    return {
      ok: true,
      status: 200,
      headers: { get: (key) => (key === 'content-length' ? String(payload.length) : null) },
      body
    };
  };
}

test.after(async () => {
  clearInterval(keepAlive);
  globalThis.fetch = realFetch;
  await thunderstore.disposeWorker();
  fs.rmSync(tempRoot, { recursive: true, force: true });
});

test('mods:list 的 revision 协议：首次返回 ArrayBuffer，已知 revision 时不再传输数据', async () => {
  await ready();
  const slug = 'ipc-listing';
  writePackageCache(slug, {
    uuid: 'eeeeeeee-5555-4555-8555-555555555555',
    name: 'ListMod',
    fullName: 'ListAuthor-ListMod',
    owner: 'ListAuthor',
    version: '1.0.0'
  });

  const first = await invoke('mods:list', slug);
  assert.ok(first.revision);
  assert.ok(first.data instanceof ArrayBuffer);
  const list = JSON.parse(new TextDecoder().decode(new Uint8Array(first.data)));
  assert.equal(list.packages.length, 1);
  assert.equal(list.packages[0].fullName, 'ListAuthor-ListMod');

  const second = await invoke('mods:list', slug, first.revision);
  assert.equal(second.data, undefined, '相同 revision 不重复传输');
  assert.equal(second.revision, first.revision);
});

test('profiles:choose-profile-archive：导出清单里的包名能匹配到社区列表', async () => {
  await ready();
  const slug = 'ipc-listing';
  const archive = path.join(tempRoot, 'import.r2z');
  const zip = new AdmZip();
  zip.addFile(
    'export.r2x',
    Buffer.from('profileName: 导入\nmods:\n  - name: ListAuthor-ListMod\n    version: 1.0.0\n    enabled: true\n')
  );
  zip.addFile('config/Game.cfg', Buffer.from('a = 1\n'));
  zip.writeZip(archive);

  electron.state.openPaths = [archive];
  electron.state.openCanceled = false;

  const parsed = await invoke('profiles:choose-profile-archive', slug);
  assert.equal(parsed.profileName, '导入');
  assert.equal(parsed.mods.length, 1);
  assert.equal(parsed.mods[0].matched, true);
  assert.equal(parsed.mods[0].packageName, 'ListAuthor-ListMod');
  assert.equal(parsed.mods[0].uuid, 'eeeeeeee-5555-4555-8555-555555555555');
});

test('profiles:choose-profile-archive：同名配置会带上已安装版本，导入时复用该配置', async () => {
  await ready();
  const slug = 'ipc-listing';
  const existing = await profiles.createProfile(slug, '导入');
  await profiles.writeModsYml(existing.dir, [
    {
      name: 'ListAuthor-ListMod',
      displayName: 'ListMod',
      authorName: 'ListAuthor',
      versionNumber: { major: 1, minor: 0, patch: 0 },
      enabled: true,
      dependencies: []
    }
  ]);

  const archive = path.join(tempRoot, 'import-update.r2z');
  const zip = new AdmZip();
  zip.addFile(
    'export.r2x',
    Buffer.from('profileName: 导入\nmods:\n  - name: ListAuthor-ListMod\n    version: 2.0.0\n    enabled: true\n')
  );
  zip.addFile('config/Game.cfg', Buffer.from('b = 2\n'));
  zip.writeZip(archive);

  electron.state.openPaths = [archive];
  electron.state.openCanceled = false;

  const parsed = await invoke('profiles:choose-profile-archive', slug);
  assert.equal(parsed.targetProfile.id, existing.id);
  assert.equal(parsed.mods[0].installed, true);
  assert.equal(parsed.mods[0].installedVersion, '1.0.0');

  // 只导入配置文件（不装 Mod）时也应复用已有配置，而不是新建「导入 (2)」
  const result = await invoke('profiles:import-profile', slug, archive, {
    profileName: parsed.profileName,
    targetProfileId: parsed.targetProfile.id,
    mods: []
  });
  assert.equal(result.reused, true);
  assert.equal(result.profile.id, existing.id);
  assert.equal(result.task, null);
});

test('profiles:delete：丢弃该配置的历史任务，之后再点重试也不会重建目录', async () => {
  await ready();
  const profile = await profiles.createProfile(game, '待删除');
  const brokenZip = path.join(tempRoot, 'broken.zip');
  fs.writeFileSync(brokenZip, Buffer.from('broken'));

  const task = await installer.startLocalImport(game, profile.id, brokenZip, {
    name: 'Broken',
    author: 'Tester',
    version: '1.0.0'
  });
  await waitForTask(task.id);
  assert.ok(installer.getTasks().some((item) => item.id === task.id));

  await invoke('profiles:delete', game, profile.id);

  assert.equal(fs.existsSync(profile.dir), false);
  assert.equal(
    installer.getTasks().some((item) => item.id === task.id),
    false,
    '删除配置时应丢弃它的历史任务'
  );
});

test('profiles:rename：同步任务里的配置引用', async () => {
  await ready();
  const profile = await profiles.createProfile(game, '待改名');
  const brokenZip = path.join(tempRoot, 'broken-rename.zip');
  fs.writeFileSync(brokenZip, Buffer.from('broken'));

  const task = await installer.startLocalImport(game, profile.id, brokenZip, {
    name: 'RenameMe',
    author: 'Tester',
    version: '1.0.0'
  });
  await waitForTask(task.id);

  const renamed = await invoke('profiles:rename', game, profile.id, '改名结果');
  assert.notEqual(renamed.id, profile.id, '名称变化时目录 id 也会变化');
  const snapshot = installer.getTasks().find((item) => item.id === task.id);
  assert.equal(snapshot.profileId, renamed.id, '任务里的 profileId 应同步到新 id');
});

test('downloads:cancel：取消排队任务后该任务从列表消失', async () => {
  await ready();
  const slug = 'ipc-cancel';
  const profile = await profiles.createProfile(slug, '取消');
  slowFetch();
  writePackageCache(slug, {
    uuid: 'ffffffff-6666-4666-8666-666666666666',
    name: 'Blocker',
    fullName: 'IpcAuthor-Blocker',
    owner: 'IpcAuthor',
    version: '1.0.0'
  });

  const blocker = await invoke('downloads:start', {
    game: slug,
    profileId: profile.id,
    uuid: 'ffffffff-6666-4666-8666-666666666666',
    versionNumber: '1.0.0',
    name: 'Blocker'
  });

  const queued = await invoke(
    'profiles:import-local-mod',
    slug,
    profile.id,
    buildZip({ 'a.dll': 'x' }),
    { name: 'Queued', author: 'Tester', version: '1.0.0' }
  );
  assert.equal(queued.status, 'queued');

  const cancelled = await invoke('downloads:cancel', queued.id);
  assert.equal(cancelled.status, 'cancelled');
  assert.equal(installer.getTasks().some((item) => item.id === queued.id), false);

  await invoke('downloads:cancel', blocker.id);
  await waitForTask(blocker.id);
});

// 关窗用例放在最后：确认关闭后窗口会被销毁，之后的用例不再依赖它
test('关窗确认：有任务时先弹确认、连点只弹一次；选择「仍要关闭」后才真正关闭', async () => {
  await ready();
  const win = electron.BrowserWindow.instances[0];
  assert.ok(win && !win.isDestroyed());

  const slug = 'ipc-close';
  const profile = await profiles.createProfile(slug, '关窗');
  slowFetch();
  writePackageCache(slug, {
    uuid: '99999999-7777-4777-8777-777777777777',
    name: 'CloseBlocker',
    fullName: 'IpcAuthor-CloseBlocker',
    owner: 'IpcAuthor',
    version: '1.0.0'
  });
  const task = await invoke('downloads:start', {
    game: slug,
    profileId: profile.id,
    uuid: '99999999-7777-4777-8777-777777777777',
    versionNumber: '1.0.0',
    name: 'CloseBlocker'
  });

  const event = { sender: win.webContents };
  electron.state.messageBoxes.length = 0;
  electron.state.messageBoxResponse = 0; // 继续安装

  electron.ipcMain.emitTo('window:close', event);
  electron.ipcMain.emitTo('window:close', event); // 连点
  await new Promise((resolve) => setTimeout(resolve, 80));

  assert.equal(electron.state.messageBoxes.length, 1, '连点只应弹一个确认框');
  assert.equal(win.isDestroyed(), false, '选择继续安装时窗口保留');

  electron.state.messageBoxResponse = 1; // 仍要关闭
  electron.ipcMain.emitTo('window:close', event);
  for (let index = 0; index < 50 && !win.isDestroyed(); index += 1) {
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  assert.equal(win.isDestroyed(), true, '确认后窗口应被关闭');

  await invoke('downloads:cancel', task.id);
  await waitForTask(task.id);
});

test('app:create-desktop-shortcut：快捷方式带上游戏、配置和启动方式', async () => {
  await ready();
  const slug = 'ipc-shortcut';
  const profile = await invoke('profiles:create', slug, '桌面配置');
  const gameExe = path.join(tempRoot, 'GameShortcut.exe');
  fs.writeFileSync(gameExe, '');
  await invoke('settings:update', {
    gamePaths: { [slug]: gameExe },
    gameRemarks: { [slug]: '备注游戏' }
  });

  const shortcutPath = await invoke('app:create-desktop-shortcut', {
    game: slug,
    profileId: profile.id,
    launchMode: 'custom'
  });

  assert.equal(path.basename(shortcutPath), '备注游戏 - 桌面配置.lnk');
  assert.match(shortcutPath, /\.lnk$/);
  const shortcut = electron.state.shortcuts[electron.state.shortcuts.length - 1];
  assert.ok(shortcut, '应调用 shell.writeShortcutLink');
  assert.equal(shortcut.operation, 'create');
  assert.equal(shortcut.options.target, process.execPath);
  assert.ok(shortcut.options.args.includes(`--launch-profile=${slug}`));
  assert.ok(shortcut.options.args.includes(`--launch-profile-id=${profile.id}`));
  assert.ok(shortcut.options.args.includes('--launch-mode=custom'));
  assert.equal(shortcut.options.icon.toLowerCase(), gameExe.toLowerCase());
  assert.equal(shortcut.options.appUserModelId, `com.ctrmodmanager.launch.${slug}`);

  // 清除备注后回退为游戏原名
  await invoke('settings:update', { gameRemarks: { [slug]: null } });
  const fallbackPath = await invoke('app:create-desktop-shortcut', {
    game: slug,
    profileId: profile.id,
    launchMode: 'custom'
  });
  assert.equal(path.basename(fallbackPath), `${slug} - 桌面配置.lnk`);
});
