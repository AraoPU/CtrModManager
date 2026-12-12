'use strict';

const {
  app,
  BrowserWindow,
  ipcMain,
  shell,
  clipboard,
  Menu,
  dialog,
  nativeTheme,
  net
} = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const APP_NAME = 'CtrModManager';

app.setName(APP_NAME);
// Keep all user data in %APPDATA%\CtrModManager
app.setPath('userData', path.join(app.getPath('appData'), APP_NAME));
// 固定任务栏身份，避免窗口和游戏快捷方式被 Windows 合并成同一组、复用快捷方式的图标
if (process.platform === 'win32') app.setAppUserModelId('com.ctrmodmanager.app');

const store = require('./store');
const profiles = require('./profiles');
const installer = require('./installer');
const profileUpload = require('./profileUpload');
const launcher = require('./launcher');
const profileTransfer = require('./profileTransfer');
const configService = require('./configService');
const loaders = require('./loaders');
const { checkForUpdate } = require('./appUpdate');
const { createBadgedShortcutIcon } = require('./shortcutIcon');
const {
  fetchCommunities,
  listCommunityPackages,
  refreshCommunityPackages,
  fetchPackageVersions,
  decodePackageList,
  disposeWorker
} = require('./thunderstore');

let mainWindow = null;
let autoUpdater = null;
let updateDownloadInProgress = false;
let downloadedUpdateInfo = null;
const iconCache = new Map();

const ICON_CACHE_LIMIT = 400;

function sendAppUpdateEvent(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

// electron-updater 只在打包后可用：开发模式没有 app-update.yml，调用会直接报错
function getAutoUpdater() {
  if (!app.isPackaged) throw new Error('开发模式不支持应用内更新，请使用打包后的版本测试');
  if (autoUpdater) return autoUpdater;

  try {
    ({ autoUpdater } = require('electron-updater'));
  } catch (error) {
    throw new Error(`更新组件加载失败：${error.message || '未知错误'}`);
  }

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.autoRunAppAfterInstall = true;
  autoUpdater.logger = console;

  autoUpdater.on('download-progress', (progress) => {
    sendAppUpdateEvent('app:update-progress', {
      percent: Number(progress.percent) || 0,
      transferred: Number(progress.transferred) || 0,
      total: Number(progress.total) || 0,
      bytesPerSecond: Number(progress.bytesPerSecond) || 0
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    updateDownloadInProgress = false;
    downloadedUpdateInfo = info || {};
    sendAppUpdateEvent('app:update-downloaded', {
      version: String((info && info.version) || '')
    });
  });

  autoUpdater.on('error', (error) => {
    updateDownloadInProgress = false;
    sendAppUpdateEvent('app:update-error', {
      message: (error && error.message) || '更新失败'
    });
  });

  return autoUpdater;
}

function rememberIcon(key, value) {
  // 简单 FIFO 淘汰：Map 的迭代顺序就是插入顺序，超限时删最旧的一条，
  // 避免长时间使用后 base64 图标把内存越吃越多
  if (iconCache.size >= ICON_CACHE_LIMIT) {
    const oldest = iconCache.keys().next().value;
    if (oldest !== undefined) iconCache.delete(oldest);
  }
  iconCache.set(key, value);
}

/* ---------- 桌面快捷方式 ---------- */
// 快捷方式不保存 Mod 快照，只记录「游戏 + 配置 + 启动方式」；
// 双击时重新读取当前配置和启动设置，因此启用/禁用 Mod、修改启动参数都会自动生效。
const SHORTCUT_LAUNCH_FLAG = '--launch-profile';
const SHORTCUT_LAUNCH_MODES = new Set(['steam', 'direct', 'custom']);
let shortcutLaunchRunning = false;

function parseShortcutLaunch(argv) {
  const args = Array.isArray(argv) ? argv : [];
  const readValue = (prefix) => {
    const token = args.find((arg) => arg.startsWith(prefix));
    return token ? token.slice(prefix.length) : '';
  };

  // 新格式：--flag=value。Chromium 会重排启动参数，但不会拆开等号形式，因此能稳定解析
  const game = readValue('--launch-profile=');
  if (game) {
    const profileId = readValue('--launch-profile-id=');
    if (!profileId) return null;
    const mode = readValue('--launch-mode=');
    return {
      game,
      profileId,
      launchMode: SHORTCUT_LAUNCH_MODES.has(mode) ? mode : null
    };
  }

  // 兼容旧版快捷方式：位置参数可能被 Chromium 插入开关和应用路径，
  // 取最后三个非开关参数（游戏、配置、启动方式）仍然可靠。
  const index = args.indexOf(SHORTCUT_LAUNCH_FLAG);
  if (index === -1) return null;
  const values = args.slice(index + 1).filter((arg) => !arg.startsWith('--'));
  if (values.length < 3) return null;

  const [legacyGame, legacyProfileId, legacyMode] = values.slice(-3);
  return {
    game: legacyGame,
    profileId: legacyProfileId,
    launchMode: SHORTCUT_LAUNCH_MODES.has(legacyMode) ? legacyMode : null
  };
}

function quoteShortcutArg(value) {
  const text = String(value);
  return /[\s"]/g.test(text) ? `"${text.replace(/"/g, '\\"')}"` : text;
}

function sanitizeShortcutName(value) {
  return String(value || '')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

async function createDesktopShortcut(game, profileId, launchMode) {
  if (process.platform !== 'win32') throw new Error('仅 Windows 支持创建桌面快捷方式');
  if (typeof shell.writeShortcutLink !== 'function') throw new Error('当前环境不支持创建快捷方式');

  const profile = profiles.listProfiles(game).find((item) => item.id === profileId);
  if (!profile) throw new Error('配置不存在');

  const cache = store.readGamesCache();
  const gameInfo = cache && Array.isArray(cache.games)
    ? cache.games.find((item) => item.identifier === game)
    : null;
  const gameName = gameInfo ? gameInfo.name : game;
  const settings = store.readSettings();
  // 设置了备注名时，快捷方式名称优先使用备注名
  const displayName = (settings.gameRemarks && settings.gameRemarks[game]) || gameName;
  const mode = SHORTCUT_LAUNCH_MODES.has(launchMode) ? launchMode : 'steam';

  // 开发模式下 electron.exe 需要先接应用目录；打包后直接指向安装目录里的 exe
  const args = [
    ...(app.isPackaged ? [] : [app.getAppPath()]),
    `--launch-profile=${game}`,
    `--launch-profile-id=${profileId}`,
    `--launch-mode=${mode}`
  ]
    .map(quoteShortcutArg)
    .join(' ');

  // 快捷方式使用游戏本体的图标；开启角标时在左下角叠加管理器标志
  const gameExePath = settings.gamePaths[game];
  // 未配置游戏路径时也不要退回 electron.exe（开发环境会显示成 Electron 图标）
  const fallbackIcon = app.isPackaged
    ? process.execPath
    : path.join(app.getAppPath(), 'build', 'icon.ico');
  let iconPath = gameExePath && fs.existsSync(gameExePath) ? gameExePath : fallbackIcon;
  if (settings.shortcutBadge !== false && gameExePath && fs.existsSync(gameExePath)) {
    const badgedIcon = await createBadgedShortcutIcon(gameExePath);
    if (badgedIcon) iconPath = badgedIcon;
  }

  const fileName = sanitizeShortcutName(`${displayName} - ${profile.name}`) || APP_NAME;
  const shortcutPath = path.join(app.getPath('desktop'), `${fileName}.lnk`);
  const ok = shell.writeShortcutLink(shortcutPath, 'create', {
    target: process.execPath,
    args,
    cwd: app.isPackaged ? path.dirname(process.execPath) : app.getAppPath(),
    description: `启动 ${displayName}（配置：${profile.name}）`,
    icon: iconPath,
    iconIndex: 0,
    // 和主程序使用不同的 AppUserModelID，避免游戏快捷方式和管理器窗口在任务栏合并
    appUserModelId: `com.ctrmodmanager.launch.${String(game).replace(/[^a-zA-Z0-9._-]/g, '-')}`
  });
  if (!ok) throw new Error('创建桌面快捷方式失败');
  return shortcutPath;
}

async function runShortcutLaunch(request) {
  if (!request || shortcutLaunchRunning) return;
  shortcutLaunchRunning = true;

  try {
    if (!store.readSettings().gamePaths[request.game]) {
      dialog.showErrorBox('无法启动游戏', '尚未配置游戏路径，请先打开 CtrModManager 完成设置。');
      return;
    }

    const result = await launcher.launchGame(request.game, request.profileId, true, {
      launchMode: request.launchMode
    });
    const messages = [...new Set([...(result.warnings || []), ...(result.notices || [])])];
    if (messages.length > 0) {
      await dialog.showMessageBox({
        type: 'warning',
        title: '游戏已启动',
        message: '游戏已启动，但有以下提示：',
        detail: messages.join('\n')
      });
    }
  } catch (error) {
    dialog.showErrorBox('启动游戏失败', (error && error.message) || '未知错误');
  } finally {
    shortcutLaunchRunning = false;
  }
}

const shortcutLaunch = parseShortcutLaunch(process.argv);
const hasLock = app.requestSingleInstanceLock();

if (!hasLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, commandLine) => {
    const request = parseShortcutLaunch(commandLine);
    if (request) {
      app.whenReady().then(() => runShortcutLaunch(request));
      return;
    }

    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);

    // 桌面快捷方式：不显示主窗口，直接用当前配置启动游戏，然后退出。
    // 迁移里的旧注入清理由 launchGame 的注入同步流程覆盖，这里不再多扫一遍游戏目录。
    if (shortcutLaunch) {
      await runShortcutLaunch(shortcutLaunch);
      app.quit();
      return;
    }

    registerIpc();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  // Windows 关机 / 注销：直接放行关闭，不要弹「还有任务进行中」的确认框阻塞关机
  app.on('session-end', () => {
    forceClose = true;
  });

  // 退出时结束包列表处理线程（异步终止，不阻塞退出流程）
  app.on('will-quit', () => {
    disposeWorker().catch(() => {});
  });
}

// 关窗确认状态：forceClose 为 true 时 close 事件直接放行
let forceClose = false;
let closePrompt = null;
let crashReloadAt = [];

function hasActiveDownloads() {
  return installer.getTasks().some((task) => installer.isActiveStatus(task.status));
}

// 统一的关闭入口：自绘标题栏按钮、Alt+F4、任务栏关闭、系统关机都走这里。
// 实现方法：
// - BrowserWindow 的 close 事件里 preventDefault，改为异步询问，用户确认后再真正关闭（forceClose 放行）；
// - closing 期间复用同一个 Promise，双击关闭按钮 / Alt+F4 连按都不会弹出第二个对话框；
// - 没有任何进行中的任务时直接关闭，不打扰用户。
async function requestClose(win) {
  if (!win || win.isDestroyed()) return;
  if (forceClose) {
    win.close();
    return;
  }
  if (closePrompt) return closePrompt;

  if (!hasActiveDownloads()) {
    forceClose = true;
    win.close();
    return;
  }

  closePrompt = (async () => {
    const { response } = await dialog.showMessageBox(win, {
      type: 'warning',
      buttons: ['继续安装', '仍要关闭'],
      defaultId: 0,
      cancelId: 0,
      noLink: true,
      title: '安装任务进行中',
      message: '还有 Mod 正在下载或安装，关闭后这些任务会中断。',
      detail:
        '已完成的 Mod 不受影响；正在安装的 Mod 可能残留部分文件，重新打开后可在「未跟踪文件」里扫描清理，或重试安装。'
    });
    if (response !== 1) return;
    forceClose = true;
    win.close();
  })()
    .catch(() => {
      // 对话框异常时保持窗口打开，让用户再试一次
    })
    .finally(() => {
      closePrompt = null;
    });

  return closePrompt;
}

// Windows 11 22H2（build 22621）起 DWM 才支持 Mica 系统材质
function supportsMica() {
  if (process.platform !== 'win32') return false;
  const build = Number(String(os.release() || '').split('.')[2] || 0);
  return build >= 22621;
}

// 开着 Mica 时窗口底色必须透明，系统材质才能透过页面；否则保持与主题一致的纯色
function windowBackgroundColor(dark) {
  return supportsMica() ? '#00000000' : dark ? '#1a1a18' : '#f4f4ef';
}

// 主题变化后同步窗口底色：Mica 下重新挂一次材质，让 DWM 按新的深浅色重绘
function syncWindowBackground() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (supportsMica()) {
    mainWindow.setBackgroundMaterial('mica');
    mainWindow.setBackgroundColor('#00000000');
    return;
  }
  mainWindow.setBackgroundColor(nativeTheme.shouldUseDarkColors ? '#1a1a18' : '#f4f4ef');
}

function createWindow() {
  // 上一轮关闭流程留下的放行标记不能带到新窗口（macOS 上关窗后还会重新创建）
  forceClose = false;
  crashReloadAt = [];

  const theme = store.readSettings().theme || 'system';
  nativeTheme.themeSource = theme === 'light' || theme === 'dark' ? theme : 'system';
  const dark = theme === 'dark' || (theme === 'system' && nativeTheme.shouldUseDarkColors);

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 820,
    minWidth: 960,
    minHeight: 620,
    show: false,
    frame: false,
    // Windows 上使用 ico，任务栏和 Alt+Tab 才能取到正确尺寸的原生图标
    icon: path.join(
      __dirname,
      '..',
      '..',
      'build',
      process.platform === 'win32' ? 'icon.ico' : 'icon.png'
    ),
    backgroundColor: windowBackgroundColor(dark),
    ...(supportsMica() ? { backgroundMaterial: 'mica' } : {}),
    title: APP_NAME,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  mainWindow.once('ready-to-show', () => mainWindow.show());

  // 最大化状态变化时通知渲染层切换标题栏按钮图标
  mainWindow.on('maximize', () => {
    if (mainWindow) mainWindow.webContents.send('window:maximized', true);
  });
  mainWindow.on('unmaximize', () => {
    if (mainWindow) mainWindow.webContents.send('window:maximized', false);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // 所有关闭方式（Alt+F4 / 任务栏 / 自绘按钮）都先经过确认流程
  mainWindow.on('close', (event) => {
    if (forceClose) return;
    event.preventDefault();
    requestClose(mainWindow);
  });

  // 渲染进程崩溃时自动重载一次，避免用户对着白屏；60 秒内最多重载 2 次，防止崩溃循环
  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    if (forceClose || !mainWindow) return;
    if (details && details.reason === 'clean-exit') return;
    const now = Date.now();
    crashReloadAt = crashReloadAt.filter((at) => now - at < 60000);
    if (crashReloadAt.length >= 2) return;
    crashReloadAt.push(now);
    try {
      mainWindow.webContents.reload();
    } catch {
      // 重载失败时保持现状，用户可以手动重启
    }
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event) => event.preventDefault());
}

function windowFrom(event) {
  return BrowserWindow.fromWebContents(event.sender);
}

function assertString(value, label) {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`${label}无效`);
  }
  return value;
}

async function createUniqueProfile(game, rawName) {
  const base = String(rawName || '导入配置').trim().slice(0, 32) || '导入配置';

  try {
    return await profiles.createProfile(game, base);
  } catch (error) {
    for (let index = 2; index <= 30; index += 1) {
      try {
        return await profiles.createProfile(game, `${base} (${index})`);
      } catch {
        // Try the next available name.
      }
    }
    throw error;
  }
}

// 把解析好的 .r2z 元数据补上社区包信息与「同名配置已安装」状态，供界面预览
async function buildProfileArchivePreview(slug, parsed) {
  // worker 返回的是列表的 JSON 字节，这里解析成对象用于按包名匹配
  const listing = decodePackageList(await listCommunityPackages(slug)) || { packages: [] };
  const byName = new Map();
  for (const pkg of Array.isArray(listing.packages) ? listing.packages : []) {
    byName.set(String(pkg.fullName || '').toLowerCase(), pkg);
  }

  // 同名配置已存在时，导入会直接更新这份配置；同时带上其中已安装的 Mod 供界面勾选
  const existingProfiles = profiles.listProfiles(slug);
  const targetName = parsed.profileName.trim().toLowerCase();
  const targetProfile =
    existingProfiles.find((profile) => String(profile.name || '').trim().toLowerCase() === targetName) ||
    null;
  const installedByName = new Map();
  if (targetProfile) {
    for (const mod of targetProfile.mods) {
      installedByName.set(String(mod.key || '').toLowerCase(), mod);
    }
  }

  return {
    path: parsed.path,
    profileName: parsed.profileName,
    exportedBy: parsed.exportedBy || '',
    targetProfile: targetProfile ? { id: targetProfile.id, name: targetProfile.name } : null,
    mods: parsed.mods.map((mod) => {
      const pkg = byName.get(mod.name.toLowerCase()) || null;
      const installed = targetProfile ? installedByName.get(mod.name.toLowerCase()) || null : null;
      return {
        name: pkg ? pkg.name : mod.name,
        version: mod.version,
        enabled: mod.enabled,
        matched: Boolean(pkg),
        uuid: pkg ? pkg.uuid : null,
        packageName: pkg ? pkg.fullName : mod.name,
        namespace: pkg ? pkg.owner : '',
        owner: pkg ? pkg.owner : '',
        icon: pkg ? pkg.icon : null,
        installed: Boolean(installed),
        installedVersion: installed ? String(installed.version || '') : '',
        installedEnabled: installed ? installed.enabled !== false : true
      };
    })
  };
}

// 配置代码（r2modman「Export profile as a code」）：
// 数据由 Thunderstore legacy profile 接口提供，响应体是「#r2modman + base64(.r2z)」
async function downloadProfileCode(rawCode) {
  const code = String(rawCode || '').trim();
  if (!profileTransfer.isValidProfileCode(code)) throw new Error('配置代码格式不正确');

  const url = `https://thunderstore.io/api/experimental/legacyprofile/get/${encodeURIComponent(code)}/`;
  const response = await net.fetch(url);
  if (response.status === 404) throw new Error('找不到该配置代码，可能已过期或输入有误');
  if (!response.ok) throw new Error(`下载配置失败（HTTP ${response.status}）`);

  const text = await response.text();
  if (!text.startsWith(profileTransfer.PROFILE_CODE_PREFIX)) {
    throw new Error('服务器返回的配置数据无效');
  }
  const data = Buffer.from(
    text.slice(profileTransfer.PROFILE_CODE_PREFIX.length).trim(),
    'base64'
  );
  if (data.length === 0) throw new Error('配置代码内容为空');

  const cacheDir = path.join(app.getPath('userData'), '_import_cache');
  await fs.promises.mkdir(cacheDir, { recursive: true });
  const archivePath = path.join(cacheDir, `code-${Date.now()}.r2z`);
  await fs.promises.writeFile(archivePath, data);
  return archivePath;
}

function registerIpc() {
  installer.configure({
    onDownloads: (tasks) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('downloads:update', tasks);
      }
    },
    onProfileUpdated: (info) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('profiles:updated', info);
      }
    }
  });

  // 分享码上传独立于下载队列，进度单独推到标题栏和分享码弹窗
  profileUpload.configure({
    onUpdate: (task) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('profiles:upload-update', task);
      }
    }
  });

  ipcMain.on('window:minimize', (event) => {
    const win = windowFrom(event);
    if (win) win.minimize();
  });

  ipcMain.handle('window:toggle-maximize', (event) => {
    const win = windowFrom(event);
    if (!win) return false;
    if (win.isMaximized()) {
      win.unmaximize();
      return false;
    }
    win.maximize();
    return true;
  });

  ipcMain.handle('window:is-maximized', (event) => {
    const win = windowFrom(event);
    return Boolean(win && win.isMaximized());
  });

  ipcMain.on('window:close', (event) => {
    // 与 Alt+F4 / 任务栏关闭走同一个确认流程（见 requestClose）
    requestClose(windowFrom(event));
  });

  ipcMain.handle('games:cache', () => {
    const cache = store.readGamesCache();
    if (!cache) return null;
    const slugs = cache.games.map((game) => game.identifier);
    // 已有缓存作为基线：第一次启用「新游戏」功能时不把整页都标成新
    store.seedSeenGames(slugs);
    return { ...cache, newGames: store.getNewGames(slugs) };
  });

  ipcMain.handle('games:refresh', async () => {
    const games = await fetchCommunities();
    const cache = store.writeGamesCache(games);
    const newGames = store.registerGames(games.map((game) => game.identifier));
    return { ...cache, newGames };
  });

  ipcMain.handle('mods:list', (_event, game, knownRevision) => {
    return listCommunityPackages(assertString(game, '游戏标识'), knownRevision);
  });

  ipcMain.handle('mods:refresh', (event, game, knownRevision) => {
    const slug = assertString(game, '游戏标识');
    const sender = event.sender;
    const report = (progress) => {
      if (!progress || sender.isDestroyed()) return;
      try {
        sender.send('mods:progress', { game: slug, ...progress });
      } catch {
        // 窗口关闭等情况下发送失败不影响刷新
      }
    };
    report({ percent: 0, label: '正在获取模组列表' });
    return refreshCommunityPackages(slug, true, knownRevision, report);
  });

  ipcMain.handle('mods:versions', (_event, game, uuid) => {
    return fetchPackageVersions(assertString(game, '游戏标识'), assertString(uuid, 'Mod 标识'));
  });

  ipcMain.handle('downloads:list', () => installer.getTasks());

  ipcMain.handle('downloads:start', (_event, request) => installer.startInstall(request));

  ipcMain.handle('downloads:dismiss', (_event, id) => installer.dismiss(assertString(id, '下载标识')));

  ipcMain.handle('downloads:cancel', (_event, id) => installer.cancelTask(assertString(id, '下载标识')));

  ipcMain.handle('downloads:cancel-step', (_event, id, stepKey) => {
    return installer.cancelStep(
      assertString(id, '下载标识'),
      assertString(stepKey, 'Mod 标识')
    );
  });

  ipcMain.handle('downloads:pause', (_event, id) => installer.pauseTask(assertString(id, '下载标识')));

  ipcMain.handle('downloads:resume', (_event, id) =>
    installer.resumeTask(assertString(id, '下载标识'))
  );

  ipcMain.handle('downloads:retry', (_event, id, stepKey) => {
    const taskId = assertString(id, '下载标识');
    if (stepKey === undefined || stepKey === null || stepKey === '') {
      return installer.retryTask(taskId);
    }
    return installer.retryStep(taskId, assertString(stepKey, 'Mod 标识'));
  });

  ipcMain.handle('profiles:toggle-mod', (_event, game, id, packageName, enabled) => {
    const settings = store.readSettings();
    return installer.setModEnabled(
      assertString(game, '游戏标识'),
      assertString(id, '配置标识'),
      assertString(packageName, 'Mod 标识'),
      Boolean(enabled),
      { cascade: settings.autoToggleDependencies !== false }
    );
  });

  ipcMain.handle('profiles:uninstall-plan', (_event, game, id, packageName) => {
    return installer.getUninstallPlan(
      assertString(game, '游戏标识'),
      assertString(id, '配置标识'),
      assertString(packageName, 'Mod 标识')
    );
  });

  ipcMain.handle('profiles:uninstall-mods', (_event, game, id, packageNames) => {
    if (!Array.isArray(packageNames) || packageNames.length === 0) {
      throw new Error('请选择要卸载的 Mod');
    }
    return installer.removeMods(
      assertString(game, '游戏标识'),
      assertString(id, '配置标识'),
      packageNames.map((name) => assertString(name, 'Mod 标识'))
    );
  });

  ipcMain.handle('profiles:shared-files', (_event, game, id) => {
    return installer.getSharedFiles(
      assertString(game, '游戏标识'),
      assertString(id, '配置标识')
    );
  });

  ipcMain.handle('profiles:repair', (_event, game, id) => {
    return installer.repairProfile(
      assertString(game, '游戏标识'),
      assertString(id, '配置标识'),
      { force: true }
    );
  });

  ipcMain.handle('app:open-external', async (_event, url) => {
    const target = assertString(url, '链接');
    if (!/^https?:\/\//i.test(target)) throw new Error('链接无效');
    await shell.openExternal(target);
    return true;
  });

  ipcMain.handle('app:copy-text', (_event, text) => {
    if (typeof text !== 'string') throw new Error('复制内容无效');
    clipboard.writeText(text);
    return true;
  });

  ipcMain.handle('app:version', () => app.getVersion());

  // 渲染层据此决定用系统材质还是本地替代样式
  ipcMain.handle('app:window-material', () => (supportsMica() ? 'mica' : 'solid'));

  ipcMain.handle('app:create-desktop-shortcut', (_event, request) => {
    if (!request || typeof request !== 'object') throw new Error('快捷方式参数无效');
    return createDesktopShortcut(
      assertString(request.game, '游戏标识'),
      assertString(request.profileId, '配置标识'),
      SHORTCUT_LAUNCH_MODES.has(request.launchMode) ? request.launchMode : 'steam'
    );
  });

  ipcMain.handle('app:check-update', () => {
    return checkForUpdate({
      currentVersion: app.getVersion(),
      // Electron net.fetch 会走系统代理，比 Node 自带 fetch 更适合桌面端
      fetchImpl: (url, options) => net.fetch(url, options)
    });
  });

  // 下载交给 electron-updater：它会读取 Release 里的 latest.yml 校验哈希并做差量下载。
  // 这里立即返回，进度通过 app:update-progress 事件推送。
  ipcMain.handle('app:download-update', async () => {
    const updater = getAutoUpdater();
    if (downloadedUpdateInfo) {
      return { started: false, ready: true, version: String(downloadedUpdateInfo.version || '') };
    }
    if (updateDownloadInProgress) return { started: true, version: '' };

    updateDownloadInProgress = true;
    try {
      const result = await updater.checkForUpdates();
      const version = String((result && result.updateInfo && result.updateInfo.version) || '');
      if (!version) throw new Error('没有可用的更新信息');
      if (version === app.getVersion()) {
        updateDownloadInProgress = false;
        return { started: false, ready: false, upToDate: true, version };
      }

      updater.downloadUpdate().catch((error) => {
        updateDownloadInProgress = false;
        sendAppUpdateEvent('app:update-error', {
          message: (error && error.message) || '下载更新失败'
        });
      });
      return { started: true, version };
    } catch (error) {
      updateDownloadInProgress = false;
      throw new Error((error && error.message) || '下载更新失败');
    }
  });

  ipcMain.handle('app:install-update', () => {
    const updater = getAutoUpdater();
    if (!downloadedUpdateInfo) throw new Error('更新尚未下载完成');
    setImmediate(() => {
      try {
        // 静默覆盖安装，安装完成后自动重启到新版本
        updater.quitAndInstall(true, true);
      } catch (error) {
        sendAppUpdateEvent('app:update-error', {
          message: (error && error.message) || '启动安装程序失败'
        });
      }
    });
    return true;
  });

  // 主题预览：立即同步 nativeTheme，让「跟随系统」在保存前也能生效
  ipcMain.handle('app:preview-theme', (_event, theme) => {
    const value = theme === 'light' || theme === 'dark' ? theme : 'system';
    nativeTheme.themeSource = value;
    syncWindowBackground();
    return nativeTheme.shouldUseDarkColors ? 'dark' : 'light';
  });

  ipcMain.handle('icons:read', (_event, filePath) => {
    const target = assertString(filePath, '图标路径');
    if (iconCache.has(target)) return iconCache.get(target);

    const resolved = path.resolve(target);
    const profilesRoot = path.join(app.getPath('userData'), 'profiles');
    // 只允许读 Profile 目录内 .ctr/icons 下的图片，避免渲染层借这个通道读任意文件
    if (!resolved.toLowerCase().startsWith(`${profilesRoot.toLowerCase()}${path.sep}`)) {
      return null;
    }
    if (!/[\\/]\.ctr[\\/]icons[\\/]/i.test(resolved) || !/\.(png|jpe?g)$/i.test(resolved)) {
      return null;
    }

    try {
      const buffer = fs.readFileSync(resolved);
      const mime = /\.jpe?g$/i.test(resolved) ? 'image/jpeg' : 'image/png';
      const dataUrl = `data:${mime};base64,${buffer.toString('base64')}`;
      rememberIcon(target, dataUrl);
      return dataUrl;
    } catch {
      return null;
    }
  });

  ipcMain.handle('profiles:export', (event, game, id) => {
    return profileTransfer.exportProfile(
      assertString(game, '游戏标识'),
      assertString(id, '配置标识'),
      windowFrom(event)
    );
  });

  // 导出分享码：后台上传，进度通过 profiles:upload-update 推送
  ipcMain.handle('profiles:start-profile-code-upload', (_event, game, id) => {
    const slug = assertString(game, '游戏标识');
    const profileId = assertString(id, '配置标识');

    // 上传任务可能在别的游戏页面继续，带上名称方便标题栏和弹窗标明目标
    const cache = store.readGamesCache();
    const gameInfo =
      cache && Array.isArray(cache.games)
        ? cache.games.find((item) => item.identifier === slug)
        : null;
    const settings = store.readSettings();
    const gameName =
      (settings.gameRemarks && settings.gameRemarks[slug]) ||
      (gameInfo ? gameInfo.name : slug);
    const profile = profiles.listProfiles(slug).find((item) => item.id === profileId);

    return profileUpload.start(slug, profileId, {
      gameName,
      profileName: profile ? profile.name : profileId
    });
  });

  ipcMain.handle('profiles:cancel-profile-code-upload', (_event, id) => {
    return profileUpload.cancel(assertString(id, '上传标识'));
  });

  ipcMain.handle('profiles:profile-code-upload-state', () => profileUpload.getActive());

  ipcMain.handle('profiles:choose-profile-archive', async (event, game) => {
    const slug = assertString(game, '游戏标识');
    const parsed = await profileTransfer.chooseProfileArchive(windowFrom(event));
    if (!parsed) return null;
    return buildProfileArchivePreview(slug, parsed);
  });

  // 配置代码：r2modman 把 .r2z 传到 Thunderstore 后只返回一段短码，
  // 拿短码去 legacy profile 接口取回原始压缩包内容
  ipcMain.handle('profiles:import-profile-code', async (_event, game, code) => {
    const slug = assertString(game, '游戏标识');
    const archivePath = await downloadProfileCode(code);
    const parsed = await profileTransfer.parseProfileArchive(archivePath);
    return buildProfileArchivePreview(slug, parsed);
  });

  ipcMain.handle('profiles:import-profile', async (_event, game, archivePath, payload) => {
    const slug = assertString(game, '游戏标识');
    const file = assertString(archivePath, '配置压缩包');
    if (!fs.existsSync(file)) throw new Error('配置压缩包不存在');
    if (!payload || typeof payload !== 'object') throw new Error('导入参数无效');

    // 渲染层检测到同名配置时传入 targetProfileId：直接更新该配置，不再新建一份「xxx (2)」
    const targetProfileId =
      typeof payload.targetProfileId === 'string' ? payload.targetProfileId : '';
    let profile = null;
    let createdProfile = false;

    if (targetProfileId) {
      profile = profiles.listProfiles(slug).find((item) => item.id === targetProfileId) || null;
      if (!profile) throw new Error('同名配置已不存在，请重新选择导入文件');
    } else {
      profile = await createUniqueProfile(slug, payload.profileName);
      createdProfile = true;
    }

    const mods = (Array.isArray(payload.mods) ? payload.mods : []).filter(
      (mod) => mod && mod.matched && typeof mod.uuid === 'string' && mod.uuid
    );

    // 没有 Mod 要装时直接还原配置；有 Mod 时等装完再还原，
    // 否则 Mod 包里的默认 cfg 会把导入的用户配置覆盖掉
    if (mods.length === 0) {
      try {
        await profileTransfer.extractProfileFiles(slug, profile.id, file);
      } catch (error) {
        if (createdProfile) {
          try {
            // deleteProfile 是异步的：这里必须 await，否则删除失败会变成未处理的 Promise 拒绝
            await profiles.deleteProfile(slug, profile.id);
          } catch {
            // Ignore cleanup failures.
          }
        }
        throw error;
      }
      return { profile, task: null, reused: !createdProfile };
    }

    const task = installer.startProfileImport(slug, profile.id, mods, {
      afterInstall: () => profileTransfer.extractProfileFiles(slug, profile.id, file)
    });
    return { profile, task, reused: !createdProfile };
  });

  ipcMain.handle('profiles:choose-mod-archive', (event) => {
    return profileTransfer.chooseModArchive(windowFrom(event));
  });

  ipcMain.handle('profiles:import-local-mod', (event, game, id, zipPath, metadata) => {
    return installer.startLocalImport(
      assertString(game, '游戏标识'),
      assertString(id, '配置标识'),
      assertString(zipPath, '压缩包路径'),
      metadata
    );
  });

  ipcMain.handle('configs:list', (_event, game, id) => {
    return configService.listConfigs(
      assertString(game, '游戏标识'),
      assertString(id, '配置标识')
    );
  });

  ipcMain.handle('configs:read', (_event, game, id, relativePath) => {
    return configService.readConfig(
      assertString(game, '游戏标识'),
      assertString(id, '配置标识'),
      assertString(relativePath, '配置文件路径')
    );
  });

  ipcMain.handle('configs:write', (_event, game, id, relativePath, content) => {
    return configService.writeConfig(
      assertString(game, '游戏标识'),
      assertString(id, '配置标识'),
      assertString(relativePath, '配置文件路径'),
      content
    );
  });

  ipcMain.handle('configs:open', (_event, game, id, relativePath) => {
    return configService.openConfig(
      assertString(game, '游戏标识'),
      assertString(id, '配置标识'),
      assertString(relativePath, '配置文件路径')
    );
  });

  ipcMain.handle('configs:reveal', (_event, game, id, relativePath) => {
    return configService.revealConfig(
      assertString(game, '游戏标识'),
      assertString(id, '配置标识'),
      assertString(relativePath, '配置文件路径')
    );
  });

  ipcMain.handle('settings:detect-steam-path', () => launcher.findSteamExe());

  ipcMain.handle('settings:choose-steam-path', async (event) => {
    const options = {
      title: '选择 Steam 可执行文件',
      properties: ['openFile'],
      filters: [{ name: 'Steam', extensions: ['exe'] }]
    };
    const win = windowFrom(event);
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options);
    return result.canceled || result.filePaths.length === 0 ? null : result.filePaths[0];
  });

  ipcMain.handle('settings:choose-launch-program', async (event) => {
    const options = {
      title: '选择启动程序',
      properties: ['openFile'],
      filters: [{ name: '可执行文件', extensions: ['exe'] }]
    };
    const win = windowFrom(event);
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options);
    return result.canceled || result.filePaths.length === 0 ? null : result.filePaths[0];
  });

  ipcMain.handle('game:choose-executable', async (event, game) => {
    const slug = assertString(game, '游戏标识');
    const win = windowFrom(event);
    const options = {
      title: '选择游戏可执行文件',
      properties: ['openFile'],
      filters: [{ name: '可执行文件', extensions: ['exe'] }]
    };
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options);

    if (result.canceled || result.filePaths.length === 0) return null;

    const exePath = result.filePaths[0];
    store.updateSettings({ gamePaths: { [slug]: exePath } });
    return { path: exePath };
  });

  ipcMain.handle('game:mod-launch-args-default', (_event, game, profileId) => {
    if (!profileId) return launcher.DEFAULT_MOD_LAUNCH_ARGS;
    try {
      const slug = assertString(game, '游戏标识');
      const id = assertString(profileId, '配置标识');
      const loader = loaders.getLoader(loaders.detectProfileLoader(profiles.getProfileDir(slug, id)));
      return loader.defaultLaunchArgs;
    } catch {
      return launcher.DEFAULT_MOD_LAUNCH_ARGS;
    }
  });

  ipcMain.handle('game:preloader-path', (_event, game, profileId) => {
    const slug = assertString(game, '游戏标识');
    const id = assertString(profileId, '配置标识');
    try {
      return launcher.findPreloader(profiles.getProfileDir(slug, id));
    } catch {
      return null;
    }
  });

  ipcMain.handle('game:detect-loader', (_event, game, profileId) => {
    const slug = assertString(game, '游戏标识');
    const id = assertString(profileId, '配置标识');
    return loaders.detectProfileLoader(profiles.getProfileDir(slug, id));
  });

  ipcMain.handle('game:console-state', (_event, game, profileId) => {
    const slug = assertString(game, '游戏标识');
    const id = assertString(profileId, '配置标识');
    return loaders.getConsoleSetting(profiles.getProfileDir(slug, id));
  });

  ipcMain.handle('game:set-console-enabled', (_event, game, profileId, enabled) => {
    const slug = assertString(game, '游戏标识');
    const id = assertString(profileId, '配置标识');
    return loaders.setConsoleEnabled(profiles.getProfileDir(slug, id), Boolean(enabled));
  });

  ipcMain.handle('game:detect-path', (_event, game, name) => {
    const slug = assertString(game, '游戏标识');
    const exePath = launcher.detectGamePath(slug, typeof name === 'string' ? name : '');
    return exePath ? { path: exePath } : null;
  });

  ipcMain.handle('game:path-exists', (_event, filePath) => {
    const target = assertString(filePath, '游戏路径');
    try {
      return fs.statSync(target).isFile();
    } catch {
      return false;
    }
  });

  ipcMain.handle('game:detect-steam-app-id', async (_event, game) => {
    const slug = assertString(game, '游戏标识');
    const settings = store.readSettings();
    const exePath = settings.gamePaths[slug];
    if (!exePath) return null;
    // 已经存过 App ID 就直接用，避免每次点启动都重新扫一遍 Steam 清单
    const configured = String(settings.steamAppIds[slug] || '');
    if (/^\d+$/.test(configured)) return configured;
    // detectSteamAppId 现在是异步的（读清单不再阻塞主进程）
    return (await launcher.detectSteamAppId(exePath)) || null;
  });

  ipcMain.handle('game:launch', async (_event, request) => {
    if (!request || typeof request !== 'object') throw new Error('启动参数无效');
    return launcher.launchGame(
      assertString(request.game, '游戏标识'),
      assertString(request.profileId, '配置标识'),
      Boolean(request.modded)
    );
  });

  ipcMain.handle('settings:get', () => store.readSettings());

  ipcMain.handle('settings:update', (_event, patch) => {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      throw new Error('设置数据无效');
    }
    const settings = store.updateSettings(patch);
    // 让原生对话框/菜单跟随主题
    nativeTheme.themeSource =
      settings.theme === 'light' || settings.theme === 'dark' ? settings.theme : 'system';
    syncWindowBackground();
    return settings;
  });

  ipcMain.handle('profiles:list', (_event, game) => {
    return profiles.listProfiles(assertString(game, '游戏标识'));
  });

  ipcMain.handle('profiles:create', (_event, game, name) => {
    return profiles.createProfile(assertString(game, '游戏标识'), assertString(name, '配置名称'));
  });

  ipcMain.handle('profiles:rename', async (_event, game, id, name) => {
    const slug = assertString(game, '游戏标识');
    const profileId = assertString(id, '配置标识');

    const busy = installer
      .getTasks()
      .some(
        (task) =>
          task.game === slug &&
          task.profileId === profileId &&
          installer.isActiveStatus(task.status)
      );
    if (busy) throw new Error('该配置还有下载任务，完成后再重命名');

    const updated = await profiles.renameProfile(
      slug,
      profileId,
      assertString(name, '配置名称')
    );

    // 任务里保存的是配置目录快照：目录名变了就把同一配置的任务一起改到新目录，
    // 否则残留的失败任务重试时会在旧路径上重建目录
    installer.remapProfileTasks(slug, profileId, updated.id);

    const settings = store.readSettings();
    if (settings.activeProfiles && settings.activeProfiles[slug] === profileId) {
      store.updateSettings({ activeProfiles: { [slug]: updated.id } });
    }

    return updated;
  });

  ipcMain.handle('profiles:delete', async (_event, game, id) => {
    const slug = assertString(game, '游戏标识');
    const profileId = assertString(id, '配置标识');

    // 还有任务在写这个目录时不能删，
    // 否则任务会继续往已删除的路径写文件，留下孤儿目录
    const busy = installer
      .getTasks()
      .some(
        (task) =>
          task.game === slug &&
          task.profileId === profileId &&
          installer.isActiveStatus(task.status)
      );
    if (busy) throw new Error('该配置还有下载任务，完成后再删除');

    // 先丢弃该配置的历史任务（失败 / 已完成的），避免用户之后点「重试」把目录又建出来
    installer.dropProfileTasks(slug, profileId);

    await profiles.deleteProfile(slug, profileId);

    return true;
  });

  ipcMain.handle('profiles:reveal', async (_event, game, id) => {
    const dir = profiles.getProfileDir(assertString(game, '游戏标识'), assertString(id, '配置标识'));
    const result = await shell.openPath(dir);
    if (result) throw new Error(result);
    return true;
  });

  ipcMain.handle('profiles:copy-path', (_event, game, id) => {
    const dir = profiles.getProfileDir(assertString(game, '游戏标识'), assertString(id, '配置标识'));
    clipboard.writeText(dir);
    return true;
  });
}
