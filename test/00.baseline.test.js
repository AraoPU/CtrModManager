'use strict';

// 基线用例：确认全部主进程模块都能在 Electron 桩环境下加载，并且导出表完整。
// 任何重构只要漏了导出，这里会最先失败。

require('./helpers/electronStub');
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const root = path.join(__dirname, '..', 'src', 'main');

function load(name) {
  return require(path.join(root, `${name}.js`));
}

test('主进程模块全部可加载且导出完整', () => {
  // 导出值为函数的成员
  const functions = {
    store: ['readSettings', 'updateSettings', 'readGamesCache', 'writeGamesCache', 'registerGames', 'getNewGames'],
    profiles: ['listProfiles', 'createProfile', 'renameProfile', 'deleteProfile', 'getProfileDir', 'readModsYml', 'writeModsYml'],
    installer: ['configure', 'getTasks', 'startInstall', 'dismiss', 'retryTask', 'retryStep', 'setModEnabled', 'startLocalImport', 'startProfileImport', 'removeMods', 'getUninstallPlan', 'repairProfile', 'getSharedFiles'],
    launcher: ['detectGamePath', 'detectSteamAppId', 'findPreloader', 'findSteamExe', 'launchGame', 'readSteamLaunchOptions', 'ensureDoorstopProxy', 'linkProfileFiles'],
    profileTransfer: ['exportProfile', 'chooseProfileArchive', 'extractProfileFiles', 'chooseModArchive'],
    configService: ['listConfigs', 'readConfig', 'writeConfig', 'openConfig', 'revealConfig'],
    loaders: ['getLoader', 'detectProfileLoader', 'detectProfileLoaders', 'detectPackageLoader', 'getConsoleSetting', 'setConsoleEnabled'],
    installRules: ['resolveTarget', 'resolveBepInExTarget', 'resolveMelonLoaderTarget', 'matchCustomRule'],
    thunderstore: ['fetchCommunities', 'listCommunityPackages', 'refreshCommunityPackages', 'fetchPackageVersions', 'resolveLatestPackage'],
    profileLock: ['withProfileLock'],
    main: []
  };

  for (const [name, exported] of Object.entries(functions)) {
    const mod = load(name);
    for (const key of exported) {
      assert.equal(typeof mod[key], 'function', `${name}.${key} 应该是函数`);
    }
  }
  assert.equal(typeof load('installRules').STRATEGIES, 'object');
});

test('main.js 在桩环境里完成 ready 流程并注册全部 IPC 频道', async () => {
  const electron = globalThis.__ctrElectron;
  load('main');
  // main.js 的 whenReady 回调里有两个 await，等到它跑完再断言
  for (let index = 0; index < 5; index += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }

  const channels = [...electron.ipcMain.handlers.keys()];

  for (const channel of [
    'window:toggle-maximize', 'window:is-maximized', 'settings:get', 'settings:update',
    'profiles:list', 'profiles:create', 'profiles:rename', 'profiles:delete',
    'downloads:start', 'downloads:list', 'mods:list', 'mods:refresh', 'game:launch'
  ]) {
    assert.ok(channels.includes(channel), `缺少 IPC 频道 ${channel}`);
  }

  assert.equal(electron.BrowserWindow.instances.length, 1, '应当创建一个（桩）窗口');
  const win = electron.BrowserWindow.instances[0];
  assert.ok(win.loaded.some((file) => String(file).endsWith('index.html')));

  // settings:get 可被调用且返回带默认值的设置
  const result = await electron.ipcMain.invoke('settings:get');
  assert.equal(result.ok, true);
  assert.equal(result.value.launchMode, 'steam');
});
