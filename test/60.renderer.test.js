'use strict';

// 渲染层无头集成用例（linkedom 提供 DOM，不启动 Electron、不创建任何窗口）。
//
// 实现方法：用 linkedom 解析真实的 index.html，把 window / document / localStorage 挂到全局，
// 再用 vm.runInThisContext 执行未改动的 app.js；window.ctr 换成记录调用参数的假 API。
// 这样可以直接驱动「打开游戏 → 进配置 → 下载面板」的真实交互，并断言：
// - 打开一个游戏只请求一次包列表（旧实现是 list → prefetch → list 三次整表传输）；
// - 二次请求带上 revision，主进程不回数据时列表仍可复用；
// - 下载进度更新是原地修改同一个卡片节点（不是每秒重建 DOM）；
// - 进行中的任务有「取消」按钮，点击会调用 downloads.cancel。

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { parseHTML } = require('linkedom');

const rendererDir = path.join(__dirname, '..', 'src', 'renderer');
const html = fs.readFileSync(path.join(rendererDir, 'index.html'), 'utf8');
const { window, document } = parseHTML(html);

/* ---------- 补齐 linkedom 缺失的浏览器 API ---------- */
window.matchMedia = () => ({
  matches: false,
  addEventListener() {},
  removeEventListener() {},
  addListener() {},
  removeListener() {}
});
const storage = new Map();
const localStorageStub = {
  getItem: (key) => (storage.has(key) ? storage.get(key) : null),
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: (key) => storage.delete(key)
};

globalThis.window = window;
globalThis.document = document;
globalThis.Node = window.Node;
globalThis.Element = window.Element;
globalThis.HTMLElement = window.HTMLElement;
globalThis.localStorage = localStorageStub;
window.localStorage = localStorageStub;

// linkedom 的 <select>.value 只有 getter，而真实 Chromium 允许赋值（界面里用它恢复排序选择）。
// 这里用一个 WeakMap 存值，保持被测代码不用为测试环境做任何妥协。
(function patchSelectValue() {
  const proto = Object.getPrototypeOf(document.createElement('select'));
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  if (!descriptor || descriptor.set) return;
  const store = new WeakMap();
  Object.defineProperty(proto, 'value', {
    configurable: true,
    get() {
      if (store.has(this)) return store.get(this);
      return descriptor.get ? descriptor.get.call(this) : '';
    },
    set(next) {
      store.set(this, String(next));
      this.setAttribute('value', String(next));
    }
  });
})();

// linkedom 的 input 没有 select()；真实 Chromium 有，弹窗打开时会全选输入内容。
// 同样只在测试环境补齐，避免被测代码为测试做妥协。
(function patchInputSelect() {
  const proto = Object.getPrototypeOf(document.createElement('input'));
  if (typeof proto.select !== 'function') proto.select = function () {};
})();

/* ---------- 假 API ---------- */
const calls = [];
function record(name, args) {
  calls.push({ name, args: Array.from(args) });
}
function countCalls(name) {
  return calls.filter((item) => item.name === name).length;
}
function lastCall(name) {
  const list = calls.filter((item) => item.name === name);
  return list[list.length - 1] || null;
}

const games = [
  { identifier: 'game-a', name: 'Game A', wikiUrl: null, discordUrl: null },
  { identifier: 'game-b', name: 'Game B', wikiUrl: null, discordUrl: null }
];

let revision = 'rev-1';
const remotePackages = [
  {
    uuid: '11111111-1111-4111-8111-111111111111',
    name: 'PkgOne',
    fullName: 'Auth-PkgOne',
    owner: 'Auth',
    description: '第一个包',
    icon: null,
    version: '1.0.0',
    downloads: 1234,
    updated: '2026-01-01T00:00:00.000Z',
    deprecated: false,
    pinned: false,
    categories: []
  },
  {
    uuid: '22222222-2222-4222-8222-222222222222',
    name: 'PkgTwo',
    fullName: 'Auth-PkgTwo',
    owner: 'Auth',
    description: '第二个包',
    icon: null,
    version: '2.0.0',
    downloads: 99,
    updated: '2026-01-02T00:00:00.000Z',
    deprecated: true,
    pinned: false,
    categories: []
  }
];

function encodeList(packages, fetchedAt) {
  const text = JSON.stringify({ version: 5, packages, fetchedAt });
  return new TextEncoder().encode(text).buffer;
}

const profile = {
  id: 'profile-1',
  name: '默认配置',
  game: 'game-a',
  createdAt: new Date(0).toISOString(),
  updatedAt: new Date(0).toISOString(),
  dir: 'D:/fake/profile-1',
  loader: 'bepinex',
  loaderConflicts: [],
  mods: [
    {
      key: 'Auth-PkgOne',
      name: 'Pkg One',
      author: 'Auth',
      version: '1.0.0',
      enabled: true,
      description: '',
      websiteUrl: '',
      icon: null,
      dependencies: [],
      installedAtTime: 0,
      loaders: ['bepinex']
    }
  ]
};

let downloadsUpdateCallback = null;
let uploadUpdateCallback = null;
let downloadTask = null;
let updateProgressCallback = null;
let updateDownloadedCallback = null;
let updateErrorCallback = null;

const settings = {
  favorites: [],
  defaultGame: null,
  activeProfiles: { 'game-a': 'profile-1' },
  gamePaths: { 'game-a': 'D:/fake/GameA.exe' },
  steamAppIds: {},
  launchArgs: {},
  modLaunchArgs: {},
  ignoredUpdates: {},
  launchMode: 'direct',
  steamPath: 'D:/Steam/steam.exe',
  customLaunchPath: '',
  customLaunchArgs: '',
  gameView: 'icon',
  theme: 'dark',
  showDownloadDialog: true,
  autoToggleDependencies: true,
  collapsedSections: []
};

const api = {
  games: {
    cache: async () => {
      record('games.cache', []);
      return { games, fetchedAt: Date.now(), newGames: [], recentSlugs: ['game-a'] };
    },
    refresh: async () => {
      record('games.refresh', []);
      return { games, fetchedAt: Date.now(), newGames: [], recentSlugs: ['game-a'] };
    }
  },
  settings: {
    get: async () => {
      record('settings.get', []);
      return settings;
    },
    update: async (patch) => {
      record('settings.update', [patch]);
      Object.assign(settings, patch);
      return settings;
    },
    detectSteamPath: async () => {
      record('settings.detectSteamPath', []);
      return settings.steamPath;
    },
    chooseSteamPath: async () => null,
    chooseLaunchProgram: async () => null
  },
  mods: {
    list: async (slug, knownRevision) => {
      record('mods.list', [slug, knownRevision]);
      if (knownRevision === revision) return { revision, stale: false, fetchedAt: Date.now() };
      // 首次返回「已过期的缓存」：界面应当先画出来，再后台刷新一次
      return { revision, stale: true, fetchedAt: Date.now(), data: encodeList(remotePackages, Date.now()) };
    },
    refresh: async (slug, knownRevision) => {
      record('mods.refresh', [slug, knownRevision]);
      revision = 'rev-2';
      return { revision, stale: false, fetchedAt: Date.now(), data: encodeList(remotePackages, Date.now()) };
    },
    versions: async () => {
      record('mods.versions', []);
      return { versions: [] };
    },
    onProgress: () => () => {}
  },
  downloads: {
    list: async () => {
      record('downloads.list', []);
      return [];
    },
    start: async (request) => {
      record('downloads.start', [request]);
      downloadTask = {
        id: 'task-1',
        kind: 'install',
        game: request.game,
        profileId: request.profileId,
        title: request.name,
        version: request.versionNumber,
        status: 'downloading',
        progress: 0,
        currentLabel: '准备中…',
        error: null,
        steps: [
          {
            key: `${request.name}-${request.versionNumber}`,
            name: request.name,
            version: request.versionNumber,
            status: 'downloading',
            progress: 0,
            operationProgress: 0,
            error: null
          }
        ]
      };
      return downloadTask;
    },
    dismiss: async (id) => {
      record('downloads.dismiss', [id]);
      return true;
    },
    cancel: async (id) => {
      record('downloads.cancel', [id]);
      return { id, status: 'cancelled' };
    },
    cancelStep: async (id, stepKey) => {
      record('downloads.cancelStep', [id, stepKey]);
      return { id, status: 'downloading' };
    },
    pause: async (id) => {
      record('downloads.pause', [id]);
      return { id, status: 'paused' };
    },
    resume: async (id) => {
      record('downloads.resume', [id]);
      return { id, status: 'downloading' };
    },
    retry: async (id, stepKey) => {
      record('downloads.retry', [id, stepKey]);
      return true;
    },
    onUpdate: (callback) => {
      downloadsUpdateCallback = callback;
      return () => {};
    }
  },
  profiles: {
    list: async (slug) => {
      record('profiles.list', [slug]);
      return [{ ...profile, game: slug }];
    },
    create: async () => profile,
    rename: async () => profile,
    remove: async () => true,
    reveal: async () => true,
    copyPath: async () => true,
    toggleMod: async () => ({ enabled: true, files: 1, affected: [] }),
    exportProfile: async () => null,
    startProfileCodeUpload: async (game, id) => {
      record('profiles.startProfileCodeUpload', [game, id]);
      return {
        id: 'upload-1',
        game,
        profileId: id,
        gameName: 'Game A',
        profileName: '默认配置',
        status: 'preparing',
        progress: 0,
        code: '',
        error: ''
      };
    },
    cancelProfileCodeUpload: async (id) => {
      record('profiles.cancelProfileCodeUpload', [id]);
      return true;
    },
    profileCodeUploadState: async () => null,
    onUploadUpdate: (callback) => {
      uploadUpdateCallback = callback;
      return () => {};
    },
    chooseProfileArchive: async () => null,
    importProfileCode: async () => null,
    importProfile: async () => null,
    chooseModArchive: async () => null,
    importLocalMod: async () => null,
    uninstallPlan: async () => ({ dependencies: [], dependents: [] }),
    uninstallMods: async () => ({ removed: [], configs: 0 }),
    sharedFiles: async () => ({}),
    repair: async () => true,
    onUpdated: () => () => {}
  },
  app: {
    openExternal: async (url) => {
      record('app.openExternal', [url]);
      return true;
    },
    copyText: async (text) => {
      record('app.copyText', [text]);
      return true;
    },
    version: async () => '0.0.0-test',
    windowMaterial: async () => 'solid',
    createDesktopShortcut: async (request) => {
      record('app.createDesktopShortcut', [request]);
      return 'C:/Users/test/Desktop/Game A - 默认配置.lnk';
    },
    checkUpdate: async () => ({
      available: false,
      currentVersion: '0.0.0-test',
      latestVersion: '0.0.0-test',
      releaseUrl: '',
      notes: '',
      assets: []
    }),
    downloadUpdate: async () => {
      record('app.downloadUpdate', []);
      return { started: true, version: '1.2.0' };
    },
    installUpdate: async () => {
      record('app.installUpdate', []);
      return true;
    },
    onUpdateProgress: (callback) => {
      updateProgressCallback = callback;
      return () => {};
    },
    onUpdateDownloaded: (callback) => {
      updateDownloadedCallback = callback;
      return () => {};
    },
    onUpdateError: (callback) => {
      updateErrorCallback = callback;
      return () => {};
    },
    previewTheme: async () => 'dark'
  },
  icons: { read: async () => null },
  game: {
    chooseExecutable: async () => null,
    detectPath: async () => null,
    pathExists: async () => true,
    detectSteamAppId: async () => null,
    modLaunchArgsDefault: async () => '',
    preloaderPath: async () => null,
    detectLoader: async () => 'bepinex',
    consoleState: async () => ({ supported: false, enabled: true }),
    setConsoleEnabled: async () => ({}),
    launch: async () => ({ ok: true, warnings: [], notices: [] })
  },
  configs: {
    list: async () => [],
    read: async () => ({ content: '' }),
    write: async () => true,
    open: async () => true
  },
  window: {
    minimize: () => {},
    toggleMaximize: async () => false,
    isMaximized: async () => false,
    onMaximizeChange: () => () => {},
    close: () => {}
  }
};

window.ctr = api;

/* ---------- 加载 app.js ---------- */
const source = fs.readFileSync(path.join(rendererDir, 'app.js'), 'utf8');
vm.runInThisContext(source, { filename: 'app.js' });

async function settle(ticks = 6, delay = 10) {
  for (let index = 0; index < ticks; index += 1) {
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
}

function click(element) {
  assert.ok(element, '待点击的元素不存在');
  element.dispatchEvent(new window.Event('click', { bubbles: true }));
}

test.before(async () => {
  await settle(8);
});

test('首屏渲染游戏列表，打开游戏只请求一次包列表', async () => {
  const cards = document.querySelectorAll('.game-card');
  assert.equal(cards.length, 2, '应当渲染两个游戏卡片');
  assert.equal(countCalls('games.cache'), 1);

  const before = countCalls('mods.list');
  click(cards[0]);
  await settle(8);

  // 打开游戏：mods.list 只应调用一次（旧实现是 list → prefetch → list）
  assert.equal(countCalls('mods.list'), before + 1, '打开游戏不应重复请求包列表');
  const call = lastCall('mods.list');
  assert.equal(call.args[0], 'game-a');
  assert.equal(call.args[1], undefined, '首次请求没有 revision');

  // 进入配置后加载已安装列表
  await settle(4);
  const profileCards = document.querySelectorAll('.profile-card');
  assert.ok(profileCards.length >= 1, '应当渲染配置卡片');
});

test('重命名配置：提示需要重新创建桌面快捷方式', async () => {
  const renameButton = document.querySelector('.card-rename');
  assert.ok(renameButton, '配置卡片应有重命名按钮');
  click(renameButton);
  await settle(2);

  const modal = document.querySelector('.modal');
  assert.ok(modal, '应打开重命名弹窗');
  assert.ok(modal.textContent.includes('桌面快捷方式'), '应提示快捷方式的连带影响');
  assert.ok(modal.textContent.includes('找不到配置'), '应说明旧快捷方式会找不到配置');

  const cancel = [...modal.querySelectorAll('button')].find(
    (button) => button.textContent.trim() === '取消'
  );
  assert.ok(cancel, '重命名弹窗应有取消按钮');
  click(cancel);
  await settle(2);
  assert.equal(document.querySelector('.modal'), null);
});

test('打开游戏：1 次 list + 1 次 refresh（带 revision），进入配置后不再请求', async () => {
  assert.equal(countCalls('mods.list'), 1, '打开游戏只应请求一次列表');
  assert.equal(countCalls('mods.refresh'), 1, '过期缓存只应后台刷新一次');
  assert.equal(lastCall('mods.refresh').args[0], 'game-a');
  assert.equal(lastCall('mods.refresh').args[1], 'rev-1', '刷新时应带上已知 revision');

  // 进入配置：按要求每次进入都获取一次最新模组列表（带上已知 revision）
  const refreshBeforeProfile = countCalls('mods.refresh');
  const profileCard = document.querySelector('.profile-card');
  click(profileCard);
  await settle(8);

  assert.ok(document.querySelector('.installed-mod'), '应当渲染已安装模组');
  assert.ok(document.querySelector('.workspace-statusbar'), '工作区应显示底部状态栏');
  assert.equal(
    countCalls('mods.refresh'),
    refreshBeforeProfile + 1,
    '进入配置应获取一次最新模组列表'
  );
  assert.equal(lastCall('mods.refresh').args[1], 'rev-2', '进入配置的刷新应带上已知 revision');
  const totalAfterProfile = countCalls('mods.list') + countCalls('mods.refresh');

  // 切到「获取模组」：直接用缓存渲染，同样不发请求
  const nav = document.querySelector('.nav-item[data-nav="download"]');
  click(nav);
  await settle(6);

  // 默认隐藏已弃用的包（PkgTwo 标了 deprecated），关掉过滤后应显示两个
  assert.equal(document.querySelectorAll('.mod-card').length, 1, '默认隐藏已弃用的包');
  click(document.querySelector('.browser-filters .chip'));
  await settle(2);
  assert.equal(document.querySelectorAll('.mod-card').length, 2, '浏览器列表应显示两个包');
  assert.equal(countCalls('mods.list') + countCalls('mods.refresh'), totalAfterProfile, '切页不应重复请求');

  // 手动刷新：带上当前 revision
  const refreshButton = document.querySelector('.browser-tools .btn');
  click(refreshButton);
  await settle(6);
  assert.equal(lastCall('mods.refresh').args[1], 'rev-2', '手动刷新应带上当前 revision');
});

test('下载面板：进度更新原地修改同一个卡片节点，进行中的任务可以取消', async () => {
  // 打开下载面板（此时已经在配置工作区）
  const nav = document.querySelector('.nav-item[data-nav="downloads"]');
  click(nav);
  await settle(4);

  // 模拟主进程推送第一个下载任务
  downloadTask = {
    id: 'task-1',
    kind: 'install',
    game: 'game-a',
    profileId: 'profile-1',
    title: 'PkgOne',
    version: '1.0.0',
    status: 'downloading',
    progress: 0.1,
    currentLabel: '下载中',
    error: null,
    steps: [
      {
        key: 'Auth-PkgOne-1.0.0',
        name: 'PkgOne',
        version: '1.0.0',
        status: 'downloading',
        progress: 0.1,
        operationProgress: 0.1,
        error: null
      }
    ]
  };
  assert.ok(downloadsUpdateCallback, '应当注册了下载状态回调');
  downloadsUpdateCallback([downloadTask]);
  await settle(2);

  const card = document.querySelector('.download-card');
  assert.ok(card, '下载面板应渲染任务卡片');
  assert.equal(card.querySelector('.download-percent').textContent, '10%');
  assert.equal(card.querySelector('.download-step-percent').textContent, '10%', '子项应显示百分比');
  assert.ok(
    document.querySelector('.workspace-statusbar').textContent.includes('下载中'),
    '状态栏应显示下载进度'
  );

  // 进度更新：同一个节点被原地修改（不是重建）
  downloadTask = { ...downloadTask, progress: 0.6 };
  downloadTask.steps = [{ ...downloadTask.steps[0], progress: 0.6, operationProgress: 0.6 }];
  downloadsUpdateCallback([downloadTask]);
  await settle(2);

  const sameCard = document.querySelector('.download-card');
  assert.equal(sameCard, card, '进度更新不应重建卡片节点');
  assert.equal(card.querySelector('.download-percent').textContent, '60%');

  // 进行中的任务应同时有「暂停」和「取消」
  const actionButtons = [...card.querySelectorAll('.download-actions .btn')];
  const pauseButton = actionButtons.find((button) => button.textContent === '暂停');
  assert.ok(pauseButton, '进行中的任务应有暂停按钮');
  click(pauseButton);
  await settle(3);
  assert.equal(countCalls('downloads.pause'), 1);
  assert.equal(lastCall('downloads.pause').args[0], 'task-1');

  const cancelButton = actionButtons.find((button) => button.textContent === '取消');
  assert.ok(cancelButton, '进行中的任务应有取消按钮');
  click(cancelButton);
  await settle(3);
  assert.equal(countCalls('downloads.cancel'), 1);
  assert.equal(lastCall('downloads.cancel').args[0], 'task-1');
});

test('下载总览：进度推送也原地更新同一个卡片节点', async () => {
  const openButton = document.getElementById('btn-downloads');
  click(openButton);
  await settle(3);

  const overviewCard = document.querySelector('.downloads-overview-body .download-card');
  assert.ok(overviewCard, '总览里应显示任务卡片');

  downloadTask = { ...downloadTask, progress: 0.75 };
  downloadTask.steps = [{ ...downloadTask.steps[0], progress: 0.75, operationProgress: 0.75 }];
  downloadsUpdateCallback([downloadTask]);
  await settle(2);

  const sameCard = document.querySelector('.downloads-overview-body .download-card');
  assert.equal(sameCard, overviewCard, '总览的进度更新不应重建卡片节点');
  assert.equal(overviewCard.querySelector('.download-percent').textContent, '75%');
});

test('.r2z 导入：同名配置显示已安装 / 可更新，支持全选、全不选与按勾选导入', async () => {
  // 关闭下载总览，回到游戏页并切到配置选择
  const closeButton = [...document.querySelectorAll('.downloads-overview .modal-actions .btn')].find(
    (button) => button.textContent === '关闭'
  );
  click(closeButton);
  click(document.getElementById('home-tab'));
  await settle(4);
  click(document.querySelector('.game-card'));
  await settle(6);
  const switchButton = document.querySelector('.workspace-sidebar .back-btn');
  if (switchButton) click(switchButton);
  await settle(4);

  api.profiles.chooseProfileArchive = async () => ({
    path: 'D:/fake/import.r2z',
    profileName: '默认配置',
    targetProfile: { id: 'profile-1', name: '默认配置' },
    mods: [
      {
        name: 'PkgOne',
        packageName: 'Auth-PkgOne',
        owner: 'Auth',
        version: '1.2.0',
        enabled: true,
        matched: true,
        uuid: '11111111-1111-4111-8111-111111111111',
        icon: null,
        installed: true,
        installedVersion: '1.0.0',
        installedEnabled: true
      },
      {
        name: 'PkgTwo',
        packageName: 'Auth-PkgTwo',
        owner: 'Auth',
        version: '2.0.0',
        enabled: true,
        matched: true,
        uuid: '22222222-2222-4222-8222-222222222222',
        icon: null,
        installed: false,
        installedVersion: '',
        installedEnabled: true
      },
      {
        name: 'PkgSame',
        packageName: 'Auth-PkgSame',
        owner: 'Auth',
        version: '2.0.0',
        enabled: true,
        matched: true,
        uuid: '33333333-3333-4333-8333-333333333333',
        icon: null,
        installed: true,
        installedVersion: '2.0.0',
        installedEnabled: true
      },
      {
        name: 'Gone',
        packageName: 'Gone-Mod',
        owner: '',
        version: '1.0.0',
        enabled: true,
        matched: false,
        uuid: null,
        icon: null,
        installed: false,
        installedVersion: '',
        installedEnabled: true
      }
    ]
  });
  let importPayload = null;
  api.profiles.importProfile = async (game, archivePath, payload) => {
    importPayload = { game, archivePath, payload };
    return { profile: { ...profile, game }, task: null, reused: true };
  };

  const importEntry = [...document.querySelectorAll('.gate-actions .btn')].find((button) =>
    button.textContent.includes('导入配置')
  );
  assert.ok(importEntry, '配置选择页应有导入配置入口');
  click(importEntry);
  await settle(3);

  const fileEntry = [...document.querySelectorAll('.import-source-modal .btn')].find((button) =>
    button.textContent.includes('.r2z')
  );
  assert.ok(fileEntry, '导入入口应提供 .r2z 文件选项');
  click(fileEntry);
  await settle(4);

  const updateState = document.querySelector('.r2z-state.is-update');
  assert.ok(updateState, '已安装且可更新的 Mod 应显示可更新标记');
  assert.ok(updateState.textContent.includes('已安装 v1.0.0'));
  assert.ok(
    document.querySelector('.r2z-modal').textContent.includes('来源未标记'),
    '没有来源标识时应显示「来源未标记」'
  );

  // 只有「已安装且可更新」的行有勾选框；新 Mod 与同版本 Mod 都不显示
  assert.equal(document.querySelectorAll('.r2z-check').length, 1);
  const sameRow = [...document.querySelectorAll('.r2z-row')].find(
    (row) => row.querySelector('.r2z-name')?.textContent === 'PkgSame'
  );
  assert.ok(sameRow, '应当渲染同版本已安装的 Mod');
  assert.equal(sameRow.querySelector('.r2z-check'), null, '已安装同版本不应显示勾选框');

  const allButton = [...document.querySelectorAll('.r2z-toolbar .ghost-inline')].find(
    (button) => button.textContent === '全选'
  );
  const noneButton = [...document.querySelectorAll('.r2z-toolbar .ghost-inline')].find(
    (button) => button.textContent === '全不选'
  );
  assert.ok(allButton && noneButton, '有更新项时应显示全选 / 全不选按钮');

  const checkedCount = () =>
    [...document.querySelectorAll('.r2z-check')].filter((input) => input.checked).length;
  assert.equal(checkedCount(), 1, '可更新的 Mod 默认勾选');

  click(noneButton);
  await settle(2);
  assert.equal(checkedCount(), 0);
  assert.ok(
    document.querySelector('.r2z-modal .modal-actions .btn.primary').textContent.includes(
      '导入（1 个 Mod）'
    ),
    '取消更新后仍然会导入新增 Mod'
  );

  click(allButton);
  await settle(2);
  assert.equal(checkedCount(), 1);

  const primaryButton = document.querySelector('.r2z-modal .modal-actions .btn.primary');
  assert.ok(primaryButton.textContent.includes('2 个 Mod'));
  click(primaryButton);
  await settle(4);

  assert.ok(importPayload, '应当提交导入');
  assert.equal(importPayload.payload.targetProfileId, 'profile-1');
  assert.equal(importPayload.payload.mods.length, 2);
  assert.equal(importPayload.payload.mods[0].version, '1.2.0');
  assert.equal(
    importPayload.payload.mods.some((mod) => mod.packageName === 'Auth-PkgSame'),
    false,
    '已安装同版本的 Mod 不应被重新导入'
  );
});

test('配置代码导入：粘贴代码后调用 importProfileCode，并复用 .r2z 预览弹窗', async () => {
  // 上一步导入后已进入工作区，先回到配置选择页
  const backButton = document.querySelector('.workspace-sidebar .back-btn');
  if (backButton) click(backButton);
  await settle(4);

  const importEntry = [...document.querySelectorAll('.gate-actions .btn')].find((button) =>
    button.textContent.includes('导入配置')
  );
  assert.ok(importEntry, '配置选择页应有导入配置入口');
  click(importEntry);
  await settle(3);

  const modal = document.querySelector('.import-source-modal');
  assert.ok(modal, '点击导入配置应弹出导入来源选择');
  assert.ok(modal.textContent.includes('.r2z'), '弹窗应提供 .r2z 文件选项');
  assert.ok(modal.textContent.includes('或使用配置代码'), '弹窗应提供配置代码输入');

  let codeArgs = null;
  api.profiles.importProfileCode = async (game, code) => {
    codeArgs = { game, code };
    return { path: 'D:/fake/code.r2z', profileName: '代码配置', exportedBy: 'CtrModManager', targetProfile: null, mods: [] };
  };

  modal.querySelector('input').value = '  AbCd1234  ';
  modal.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await settle(4);

  assert.ok(codeArgs, '应调用 importProfileCode');
  assert.equal(codeArgs.game, 'game-a');
  assert.equal(codeArgs.code, 'AbCd1234', '提交前应去掉首尾空白');
  assert.equal(document.querySelector('.import-source-modal'), null, '成功后应关闭来源选择弹窗');
  assert.ok(document.querySelector('.r2z-modal'), '应打开 .r2z 预览弹窗');
  assert.ok(
    document.querySelector('.r2z-modal').textContent.includes('来自 CtrModManager'),
    '预览弹窗应显示配置来源'
  );

  // 关掉预览弹窗并进入配置，保持后续用例的初始状态（工作区内）
  const cancelButton = [...document.querySelectorAll('.r2z-modal .modal-actions .btn')].find(
    (button) => button.textContent === '取消'
  );
  click(cancelButton);
  await settle(2);
  assert.equal(document.querySelector('.r2z-modal'), null);

  click(document.querySelector('.profile-card'));
  await settle(6);
});

test('.cfg 编辑器：Acceptable values 渲染为下拉框，保存所选值', async () => {
  const configContent = [
    '[Textures]',
    '# All textures with height over this number will be resized down to this number.',
    '# Setting type: Int32',
    '# Default value: 2048',
    '# Acceptable values: 64, 128, 256, 512, 1024, 2048',
    'maxResizeTextureSize = 2048',
    '',
    '# Setting type: String',
    'plain = abc'
  ].join('\n');

  api.configs.list = async () => [
    {
      name: 'Test.cfg',
      path: 'BepInEx/config/Test.cfg',
      size: configContent.length,
      modifiedAt: new Date().toISOString()
    }
  ];
  api.configs.read = async () => ({ content: configContent });
  let written = null;
  api.configs.write = async (game, profileId, relativePath, content) => {
    written = { game, profileId, relativePath, content };
    return true;
  };

  const configNav = document.querySelector('.nav-item[data-nav="config"]');
  assert.ok(configNav, '应有配置文件导航');
  click(configNav);
  await settle(6);

  const editButton = document.querySelector('.config-row .btn');
  assert.ok(editButton, '配置文件列表应有编辑按钮');
  click(editButton);
  await settle(6);

  const select = document.querySelector('.config-editor-panel .config-entry-control select');
  assert.ok(select, 'Acceptable values 应渲染为下拉框');
  assert.deepEqual(
    [...select.options].map((option) => option.value),
    ['64', '128', '256', '512', '1024', '2048']
  );
  assert.equal(select.value, '2048');

  select.value = '512';
  select.dispatchEvent(new window.Event('change', { bubbles: true }));
  await settle(2);

  const saveButton = [...document.querySelectorAll('.config-editor-footer .btn')].find(
    (button) => button.textContent === '保存'
  );
  assert.ok(saveButton, '应有保存按钮');
  click(saveButton);
  await settle(6);

  assert.ok(written, '保存应调用 configs.write');
  assert.equal(written.relativePath, 'BepInEx/config/Test.cfg');
  assert.ok(written.content.includes('maxResizeTextureSize = 512'));
});

test('下载弹窗：保留暂停 / 继续 / 重试与取消下载，取消后切换为已取消窗口并点空白关闭', async () => {
  click(document.getElementById('home-tab'));
  await settle(4);
  click(document.querySelector('.game-card'));
  await settle(6);
  const switchButton = document.querySelector('.workspace-sidebar .back-btn');
  if (switchButton) click(switchButton);
  await settle(4);

  api.profiles.chooseProfileArchive = async () => ({
    path: 'D:/fake/popup.r2z',
    profileName: '默认配置',
    targetProfile: null,
    mods: []
  });
  const popupTask = {
    id: 'popup-1',
    kind: 'install',
    game: 'game-a',
    profileId: 'profile-1',
    title: 'TestMod',
    version: '1.0.0',
    status: 'downloading',
    progress: 0.1,
    currentLabel: '下载中',
    error: null,
    steps: [
      {
        key: 'Auth-TestMod-1.0.0',
        name: 'TestMod',
        version: '1.0.0',
        status: 'downloading',
        progress: 0.1,
        operationProgress: 0.1,
        error: null
      }
    ]
  };
  api.profiles.importProfile = async (game) => ({
    profile: { ...profile, game },
    task: popupTask,
    reused: true
  });

  const importEntry = [...document.querySelectorAll('.gate-actions .btn')].find((button) =>
    button.textContent.includes('导入配置')
  );
  click(importEntry);
  await settle(3);
  const fileEntry = [...document.querySelectorAll('.import-source-modal .btn')].find((button) =>
    button.textContent.includes('.r2z')
  );
  click(fileEntry);
  await settle(4);
  click(document.querySelector('.r2z-modal .modal-actions .btn.primary'));
  await settle(6);

  const modal = document.querySelector('.download-modal');
  assert.ok(modal, '应打开下载弹窗');
  const actionTexts = () =>
    [...modal.querySelectorAll('.modal-actions .btn')].map((button) => button.textContent);
  assert.deepEqual(actionTexts(), ['暂停', '取消下载'], '下载中应保留暂停和取消下载');
  assert.equal(modal.querySelector('.download-cancelled-note'), null);

  downloadsUpdateCallback([{ ...popupTask, status: 'paused' }]);
  await settle(3);
  assert.deepEqual(actionTexts(), ['继续', '取消下载'], '暂停后应保留继续和取消下载');
  assert.equal(
    modal.querySelector('.download-card .download-actions'),
    null,
    '弹窗卡片不应重复显示暂停 / 取消按钮'
  );

  downloadsUpdateCallback([{ ...popupTask, status: 'error', error: '下载失败' }]);
  await settle(3);
  assert.deepEqual(actionTexts(), ['重试'], '失败后应保留重试');

  downloadsUpdateCallback([{ ...popupTask, status: 'cancelled' }]);
  await settle(3);

  const cancelledModal = document.querySelector('.download-modal');
  assert.ok(cancelledModal, '取消后应显示已取消窗口');
  assert.equal(cancelledModal.querySelector('h2').textContent, '已取消下载');
  assert.ok(cancelledModal.querySelector('.download-cancelled-note'), '应显示已取消说明');
  assert.equal(cancelledModal.querySelector('.modal-actions'), null, '已取消窗口不应有按钮');
  assert.equal(cancelledModal.querySelector('.download-card'), null, '已取消窗口不显示进度卡片');

  const overlay = cancelledModal.closest('.modal-overlay');
  overlay.dispatchEvent(new window.Event('mousedown', { bubbles: true }));
  await settle(2);
  assert.equal(document.querySelector('.download-modal'), null, '点击空白处应关闭窗口');
});

test('缺失依赖：右侧显示下载按钮，确认后按声明版本下载', async () => {
  const dependentProfile = {
    ...profile,
    mods: [
      {
        ...profile.mods[0],
        dependencies: ['Auth-PkgTwo-2.0.0']
      }
    ]
  };
  api.profiles.list = async (slug) => [{ ...dependentProfile, game: slug }];
  api.mods.versions = async (slug, uuid) => {
    record('mods.versions', [slug, uuid]);
    return {
      versions: [
        { versionNumber: '2.0.0', downloads: 1, dateCreated: '2026-01-01T00:00:00.000Z' }
      ]
    };
  };
  let depRequest = null;
  api.downloads.start = async (request) => {
    depRequest = request;
    return {
      id: 'dep-task-1',
      kind: 'install',
      game: request.game,
      profileId: request.profileId,
      title: request.name,
      version: request.versionNumber,
      status: 'downloading',
      progress: 0.1,
      currentLabel: '下载中',
      error: null,
      steps: [
        {
          key: `${request.name}-${request.versionNumber}`,
          name: request.name,
          version: request.versionNumber,
          status: 'downloading',
          progress: 0.1,
          operationProgress: 0.1,
          error: null
        }
      ]
    };
  };

  click(document.getElementById('home-tab'));
  await settle(4);
  click(document.querySelector('.game-card'));
  await settle(8);
  if (!document.querySelector('.mod-deps-btn')) {
    const profileCard = document.querySelector('.profile-card');
    if (profileCard) click(profileCard);
    await settle(8);
  }

  const depsButton = document.querySelector('.mod-deps-btn');
  assert.ok(depsButton, '缺少依赖的 Mod 应显示下载依赖按钮');
  assert.ok(depsButton.textContent.includes('下载依赖'));
  click(depsButton);
  await settle(3);

  const modal = document.querySelector('.missing-deps-modal');
  assert.ok(modal, '应弹出缺失依赖确认窗口');
  assert.ok(modal.textContent.includes('Auth-PkgTwo'));
  assert.ok(modal.textContent.includes('需要 v2.0.0'));

  const confirmButton = [...modal.querySelectorAll('.modal-actions .btn')].find(
    (button) => button.textContent === '下载依赖'
  );
  assert.ok(confirmButton, '确认窗口应有下载依赖按钮');
  click(confirmButton);
  await settle(8);

  assert.ok(depRequest, '确认后应启动依赖下载');
  assert.equal(depRequest.uuid, '22222222-2222-4222-8222-222222222222');
  assert.equal(depRequest.versionNumber, '2.0.0');
});

test('已安装 Mod 详情：点击列表项显示描述、依赖图标与依赖描述', async () => {
  const downloadOverlay = document.querySelector('.download-modal')?.closest('.modal-overlay');
  if (downloadOverlay) {
    downloadOverlay.dispatchEvent(new window.Event('mousedown', { bubbles: true }));
    await settle(2);
  }

  click(document.querySelector('.installed-mod'));
  await settle(6);

  const modal = document.querySelector('.installed-detail-modal');
  assert.ok(modal, '点击已安装 Mod 应打开详情');
  assert.ok(modal.querySelector('h2').textContent.includes('Pkg One'));
  assert.ok(modal.querySelector('.installed-detail-desc').textContent.includes('第一个包'));

  const dependencyRows = [...modal.querySelectorAll('.installed-dep-row')];
  assert.equal(dependencyRows.length, 1);
  assert.ok(dependencyRows[0].querySelector('.installed-dep-icon'));
  assert.ok(dependencyRows[0].textContent.includes('PkgTwo'));
  assert.ok(dependencyRows[0].textContent.includes('需要 v2.0.0'));
  assert.ok(dependencyRows[0].textContent.includes('缺失'));
  assert.ok(
    dependencyRows[0].querySelector('.installed-dep-desc').textContent.includes('第二个包'),
    '依赖应显示社区包描述'
  );

  // 依赖行右侧的图标按钮：直接打开该依赖的 Thunderstore 页面
  const openButton = dependencyRows[0].querySelector('.installed-dep-open');
  assert.ok(openButton, '每个依赖都应有打开 Thunderstore 的按钮');
  assert.equal(openButton.getAttribute('title'), '在 Thunderstore 中打开');
  assert.ok(openButton.getAttribute('aria-label').includes('Auth-PkgTwo'));
  click(openButton);
  await settle(1);
  const openCall = lastCall('app.openExternal');
  assert.ok(openCall, '点击应调用系统浏览器打开链接');
  assert.equal(
    openCall.args[0],
    'https://thunderstore.io/c/game-a/p/Auth/PkgTwo/',
    '应打开该依赖的 Thunderstore 页面'
  );

  const closeButton = [...modal.querySelectorAll('.modal-actions .btn')].find(
    (button) => button.textContent === '关闭'
  );
  click(closeButton);
  await settle(2);
  assert.equal(document.querySelector('.installed-detail-modal'), null);
});

test('添加到桌面：选择启动方式后创建快捷方式', async () => {
  const addButton = [...document.querySelectorAll('.sidebar-footer .ghost-inline')].find(
    (button) => button.textContent.includes('添加到桌面')
  );
  assert.ok(addButton, '工作台应有添加到桌面按钮');
  click(addButton);
  await settle(2);

  const modal = document.querySelector('.desktop-shortcut-modal');
  assert.ok(modal, '点击后应打开添加桌面快捷方式窗口');
  assert.ok(modal.textContent.includes('Game A'));
  assert.ok(modal.textContent.includes('默认配置'));

  const directRadio = [...modal.querySelectorAll('input[type="radio"]')].find(
    (radio) => radio.value === 'direct'
  );
  assert.ok(directRadio, '应可以选择直接启动');
  directRadio.checked = true;
  directRadio.dispatchEvent(new window.Event('change', { bubbles: true }));
  await settle(1);

  const confirm = [...modal.querySelectorAll('.modal-actions .btn')].find(
    (button) => button.textContent === '添加'
  );
  assert.ok(confirm, '窗口应有添加按钮');
  click(confirm);
  await settle(3);

  const call = lastCall('app.createDesktopShortcut');
  assert.ok(call, '应调用主进程创建快捷方式');
  assert.deepEqual(call.args[0], {
    game: 'game-a',
    profileId: 'profile-1',
    launchMode: 'direct'
  });
  assert.equal(document.querySelector('.desktop-shortcut-modal'), null, '创建后应关闭窗口');
});

test('设置：快捷方式小图标开关可以关闭并保存', async () => {
  click(document.getElementById('btn-settings'));
  await settle(4);

  const modal = document.querySelector('.global-settings-modal');
  assert.ok(modal, '应打开全局设置');
  const toggle = [...modal.querySelectorAll('input[type="checkbox"]')].find(
    (input) => input.getAttribute('aria-label') === '快捷方式显示管理器角标'
  );
  assert.ok(toggle, '设置里应有快捷方式小图标开关');
  assert.equal(toggle.checked, true, '默认应开启');

  toggle.checked = false;
  toggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  modal.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await settle(4);

  const call = lastCall('settings.update');
  assert.ok(call, '保存设置应调用 settings.update');
  assert.equal(call.args[0].shortcutBadge, false);
  assert.equal(document.querySelector('.global-settings-modal'), null, '保存后应关闭设置');
});

test('设置：Steam 启动参数开关仅 Steam 启动方式显示，默认关闭并随设置保存', async () => {
  click(document.getElementById('btn-settings'));
  await settle(4);

  const modal = document.querySelector('.global-settings-modal');
  assert.ok(modal, '应打开全局设置');

  const row = modal.querySelector('.settings-launch-toggle');
  assert.ok(row, '应有「启动时包括 Steam 启动参数」开关');
  assert.ok(row.classList.contains('is-hidden'), '当前为直接启动时应隐藏');

  const steamRadio = [...modal.querySelectorAll('input[type="radio"]')].find(
    (radio) => radio.value === 'steam'
  );
  assert.ok(steamRadio, '应可以选择 Steam 启动');
  steamRadio.checked = true;
  steamRadio.dispatchEvent(new window.Event('change', { bubbles: true }));
  await settle(1);
  assert.ok(!row.classList.contains('is-hidden'), '切换到 Steam 启动后应显示');

  const toggle = row.querySelector('input[type="checkbox"]');
  assert.ok(toggle, '开关行应有复选框');
  assert.equal(toggle.checked, false, '默认应关闭');
  toggle.checked = true;
  toggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  modal.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await settle(4);

  const call = lastCall('settings.update');
  assert.ok(call, '保存设置应调用 settings.update');
  assert.equal(call.args[0].includeSteamLaunchArgs, true);
  assert.equal(call.args[0].launchMode, 'steam');
  assert.equal(document.querySelector('.global-settings-modal'), null, '保存后应关闭设置');

  // 还原共享的设置夹具，避免影响后续用例
  settings.launchMode = 'direct';
  settings.includeSteamLaunchArgs = false;
  settings.steamLaunchArgsScope = 'global';
});

test('设置：Steam 启动参数支持按配置独立，配置设置里出现独立开关', async () => {
  click(document.getElementById('btn-settings'));
  await settle(4);

  const modal = document.querySelector('.global-settings-modal');
  assert.ok(modal, '应打开全局设置');

  const steamRadio = [...modal.querySelectorAll('input[type="radio"]')].find(
    (radio) => radio.value === 'steam'
  );
  assert.ok(steamRadio, '应可以选择 Steam 启动');
  steamRadio.checked = true;
  steamRadio.dispatchEvent(new window.Event('change', { bubbles: true }));
  await settle(1);

  const globalRow = modal.querySelector('.settings-launch-toggle');
  assert.ok(globalRow, '应有统一开关行');
  assert.ok(!globalRow.classList.contains('is-hidden'), '全局范围时应显示统一开关');

  const profileRadio = [...modal.querySelectorAll('input[name="steam-args-scope"]')].find(
    (radio) => radio.value === 'profile'
  );
  assert.ok(profileRadio, '应有「按配置独立」范围选项');
  profileRadio.checked = true;
  profileRadio.dispatchEvent(new window.Event('change', { bubbles: true }));
  await settle(1);
  assert.ok(globalRow.classList.contains('is-hidden'), '按配置独立时应隐藏统一开关');

  modal.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await settle(4);
  const scopeCall = lastCall('settings.update');
  assert.equal(scopeCall.args[0].steamLaunchArgsScope, 'profile');

  // 进入游戏工作台的设置页，按配置独立时应有当前配置自己的开关
  click(document.getElementById('home-tab'));
  await settle(4);
  click(document.querySelector('.game-card'));
  await settle(8);
  const profileCard = document.querySelector('.profile-card');
  if (profileCard) {
    click(profileCard);
    await settle(8);
  }
  click(document.querySelector('.nav-item[data-nav="settings"]'));
  await settle(4);

  const row = [...document.querySelectorAll('.settings-panel .settings-row')].find((item) =>
    item.textContent.includes('启动时包括 Steam 启动参数')
  );
  assert.ok(row, '按配置独立时配置设置里应有该开关');
  const toggle = row.querySelector('input[type="checkbox"]');
  assert.equal(toggle.checked, false, '默认应关闭');
  toggle.checked = true;
  toggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  await settle(3);

  const toggleCall = lastCall('settings.update');
  assert.deepEqual(toggleCall.args[0], {
    profileSteamLaunchArgs: { 'game-a::profile-1': true }
  });

  // 还原共享的设置夹具，避免影响后续用例
  settings.launchMode = 'direct';
  settings.steamLaunchArgsScope = 'global';
  settings.profileSteamLaunchArgs = {};
});

test('设置：导出分享码后台上传，进度同步到弹窗与标题栏', async () => {
  click(document.getElementById('home-tab'));
  await settle(4);
  click(document.querySelector('.game-card'));
  await settle(8);
  const profileCard = document.querySelector('.profile-card');
  if (profileCard) {
    click(profileCard);
    await settle(8);
  }
  click(document.querySelector('.nav-item[data-nav="settings"]'));
  await settle(4);

  const exportButton = [...document.querySelectorAll('.settings-panel button')].find((button) =>
    button.textContent.includes('导出分享码')
  );
  assert.ok(exportButton, '配置设置里应有「导出分享码」按钮');
  click(exportButton);
  await settle(2);

  let modal = document.querySelector('.modal.import-source-modal');
  assert.ok(modal, '应打开导出分享码弹窗');
  assert.ok(
    ![...modal.querySelectorAll('button')].some(
      (button) => button.textContent.trim() === '打开配置'
    ),
    '准备上传阶段不应显示「打开配置」'
  );
  const generate = [...modal.querySelectorAll('button')].find((button) =>
    button.textContent.includes('生成分享码')
  );
  assert.ok(generate, '弹窗里应有「生成分享码」按钮');
  click(generate);
  await settle(4);

  const call = lastCall('profiles.startProfileCodeUpload');
  assert.ok(call, '应启动后台上传');
  assert.deepEqual(call.args, ['game-a', 'profile-1']);
  assert.ok(modal.textContent.includes('Game A · 默认配置'), '弹窗应标明游戏和配置');
  assert.ok(
    [...modal.querySelectorAll('button')].some((button) => button.textContent.trim() === '打开配置'),
    '上传弹窗应能直接打开对应配置'
  );

  // 上传进度应同时更新弹窗
  uploadUpdateCallback({
    id: 'upload-1',
    game: 'game-a',
    profileId: 'profile-1',
    gameName: 'Game A',
    profileName: '默认配置',
    status: 'uploading',
    progress: 0.5,
    code: '',
    error: ''
  });
  await settle(2);
  assert.ok(modal.textContent.includes('50%'), '弹窗应显示上传进度');

  // 后台运行：弹窗关闭，标题栏保留上传提示
  const background = [...modal.querySelectorAll('button')].find(
    (button) => button.textContent.trim() === '后台运行'
  );
  assert.ok(background, '上传中应有「后台运行」按钮');
  click(background);
  await settle(2);
  assert.equal(document.querySelector('.modal.import-source-modal'), null);
  const indicator = document.getElementById('btn-upload');
  assert.ok(!indicator.classList.contains('is-hidden'), '标题栏应显示上传提示');
  assert.equal(document.getElementById('upload-label').textContent, '50%');
  assert.ok(indicator.title.includes('Game A · 默认配置'), '标题栏提示应带上游戏和配置名');

  // 点击标题栏提示重新打开弹窗
  click(indicator);
  await settle(2);
  modal = document.querySelector('.modal.import-source-modal');
  assert.ok(modal, '点击标题栏提示应重新打开弹窗');

  // 完成后展示并复制分享码
  uploadUpdateCallback({
    id: 'upload-1',
    game: 'game-a',
    profileId: 'profile-1',
    gameName: 'Game A',
    profileName: '默认配置',
    status: 'done',
    progress: 1,
    code: '11111111-2222-4333-8444-555555555555',
    error: ''
  });
  await settle(4);

  const codeInput = modal.querySelector('input[readonly]');
  assert.ok(codeInput, '生成成功后应展示分享码');
  assert.equal(codeInput.value, '11111111-2222-4333-8444-555555555555');

  const copy = lastCall('app.copyText');
  assert.ok(copy, '生成成功后应自动复制分享码');
  assert.equal(copy.args[0], '11111111-2222-4333-8444-555555555555');

  // 已生成分享码时点空白不应关闭弹窗
  const overlay = document.querySelector('.modal-overlay');
  overlay.dispatchEvent(new window.Event('mousedown', { bubbles: true }));
  await settle(2);
  assert.ok(document.querySelector('.modal.import-source-modal'), '点空白不应关闭已出结果的弹窗');

  const done = [...modal.querySelectorAll('button')].find(
    (button) => button.textContent.trim() === '完成'
  );
  assert.ok(done, '完成后应有「完成」按钮');
  click(done);
  await settle(2);
  assert.ok(indicator.classList.contains('is-hidden'), '关闭结果后标题栏提示应消失');
});

test('检查更新：关于页显示按钮，发现新版本后可应用内下载并安装', async () => {
  // 清掉前面用例留下的下载任务，单独验证应用更新在标题栏里的表现
  downloadsUpdateCallback([]);
  await settle(1);
  assert.ok(document.getElementById('downloads-badge').classList.contains('is-hidden'));

  api.app.checkUpdate = async () => ({
    available: true,
    currentVersion: '0.0.0-test',
    latestVersion: '1.2.0',
    releaseUrl: 'https://github.com/AraoPU/CtrModManager/releases/tag/v1.2.0',
    publishedAt: '2026-12-01T10:00:00Z',
    notes:
      '## 更新内容\n\n- 修复 **闪退**\n- 查看 [说明](https://example.com/notes)\n\n```js\nconsole.log(1)\n```',
    assets: [
      {
        name: 'CtrModManager-Setup-1.2.0.exe',
        size: 1024,
        downloadUrl:
          'https://github.com/AraoPU/CtrModManager/releases/download/v1.2.0/CtrModManager-Setup-1.2.0.exe'
      }
    ]
  });

  click(document.getElementById('btn-settings'));
  await settle(4);
  const aboutNav = [...document.querySelectorAll('.settings-nav-item')].find((button) =>
    button.textContent.includes('关于')
  );
  assert.ok(aboutNav, '设置中应有关于页入口');
  click(aboutNav);
  await settle(2);

  const checkButton = document.querySelector('.about-update .btn');
  assert.ok(checkButton, '关于页应显示检查更新按钮');
  click(checkButton);
  await settle(6);

  const modal = document.querySelector('.app-update-modal');
  assert.ok(modal, '发现新版本时应弹出更新窗口');
  assert.ok(modal.textContent.includes('v1.2.0'));

  const githubButton = [...modal.querySelectorAll('.modal-actions .btn')].find(
    (button) => button.textContent === '打开 GitHub'
  );
  assert.ok(githubButton, '更新窗口应有打开 GitHub Release 的按钮');

  const notes = modal.querySelector('.app-update-notes');
  assert.ok(notes, '应显示 Release 说明');
  assert.equal(notes.querySelector('h2').textContent, '更新内容');
  assert.ok(notes.querySelector('strong').textContent.includes('闪退'));
  assert.ok(notes.querySelector('ul li'));
  assert.equal(
    notes.querySelector('a').getAttribute('href'),
    'https://example.com/notes'
  );
  assert.ok(notes.querySelector('pre code').textContent.includes('console.log(1)'));

  const downloadButton = [...modal.querySelectorAll('.modal-actions .btn')].find(
    (button) => button.textContent === '下载更新'
  );
  assert.ok(downloadButton, '更新窗口应有下载按钮');
  click(downloadButton);
  await settle(3);

  assert.equal(countCalls('app.downloadUpdate'), 1, '应调用应用内下载');
  assert.ok(document.querySelector('.app-update-modal'), '下载中不应关闭窗口');
  const progress = modal.querySelector('.app-update-progress');
  assert.ok(progress, '下载中应显示进度条');
  assert.ok(!progress.classList.contains('is-hidden'));

  const laterButton = [...modal.querySelectorAll('.modal-actions .btn')].find(
    (button) => button.textContent === '稍后'
  );
  assert.ok(laterButton, '更新窗口应有稍后按钮');
  assert.ok(laterButton.classList.contains('is-hidden'), '下载中不应显示后台下载按钮');

  const titleBadge = document.getElementById('downloads-badge');
  const titleProgress = document.getElementById('downloads-progress');
  assert.ok(!titleBadge.classList.contains('is-hidden'), '应用更新应出现在标题栏下载角标');
  assert.ok(!titleProgress.classList.contains('is-hidden'), '标题栏应显示更新下载进度条');

  assert.equal(typeof updateProgressCallback, 'function', '应订阅下载进度事件');
  updateProgressCallback({
    percent: 42.6,
    transferred: 512,
    total: 1200,
    bytesPerSecond: 2048
  });
  await settle(1);
  const progressSpans = modal.querySelectorAll('.app-update-progress-meta span');
  assert.equal(progressSpans[progressSpans.length - 1].textContent, '42%');
  assert.ok(modal.querySelector('.app-update-hint').textContent.includes('正在下载'));
  assert.equal(document.getElementById('downloads-progress-fill').style.width, '43%');

  assert.equal(typeof updateDownloadedCallback, 'function', '应订阅下载完成事件');
  updateDownloadedCallback({ version: '1.2.0' });
  await settle(2);
  assert.ok(modal.querySelector('h2').textContent.includes('更新已就绪'));
  const installButton = [...modal.querySelectorAll('.modal-actions .btn')].find(
    (button) => button.textContent === '立即安装并重启'
  );
  assert.ok(installButton, '下载完成后应显示安装按钮');

  // 点击空白处关闭弹窗后，仍然可以从标题栏「下载」里安装
  modal.closest('.modal-overlay').dispatchEvent(new window.Event('mousedown', { bubbles: true }));
  await settle(2);
  assert.equal(document.querySelector('.app-update-modal'), null, '点击空白处应关闭更新窗口');

  click(document.getElementById('btn-downloads'));
  await settle(2);
  const overview = document.querySelector('.downloads-overview');
  assert.ok(overview, '应打开标题栏下载总览');
  const appCard = overview.querySelector('.download-app-update');
  assert.ok(appCard, '下载总览应显示应用更新任务');
  assert.ok(appCard.textContent.includes('v1.2.0'));
  assert.ok(appCard.textContent.includes('下载完成'));
  const overviewInstall = [...appCard.querySelectorAll('.download-actions .btn')].find(
    (button) => button.textContent === '安装并重启'
  );
  assert.ok(overviewInstall, '下载完成后应能直接从标题栏安装更新');

  click(overviewInstall);
  await settle(2);
  assert.equal(countCalls('app.installUpdate'), 1, '点击后应调用应用内安装');
});
