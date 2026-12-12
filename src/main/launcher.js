'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn, execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { app } = require('electron');
const store = require('./store');
const profiles = require('./profiles');
const installer = require('./installer');
const loaders = require('./loaders');
const { writeFileAtomicSync } = require('./fsAtomic');

const GAME_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/i;

// 以 Mod 方式启动时默认附加的 Doorstop 参数，{preloader} 会在启动时替换为预加载器路径
const DEFAULT_MOD_LAUNCH_ARGS = loaders.DEFAULT_BEPINEX_LAUNCH_ARGS;

function assertGame(game) {
  if (typeof game !== 'string' || !GAME_PATTERN.test(game)) {
    throw new Error('游戏标识无效');
  }
  return game;
}

function pathExists(target) {
  try {
    fs.lstatSync(target);
    return true;
  } catch {
    return false;
  }
}

function removeEntry(target) {
  let stat;
  try {
    stat = fs.lstatSync(target);
  } catch {
    return;
  }

  if (stat.isSymbolicLink()) {
    fs.unlinkSync(target);
  } else if (stat.isDirectory()) {
    fs.rmSync(target, { recursive: true, force: true });
  } else {
    fs.rmSync(target, { force: true });
  }
}

function findPreloader(profileDir) {
  const coreDir = path.join(profileDir, 'BepInEx', 'core');
  const candidates = [
    'BepInEx.Preloader.dll',
    'BepInEx.Unity.Mono.Preloader.dll',
    'BepInEx.Unity.IL2CPP.dll'
  ];

  for (const candidate of candidates) {
    const fullPath = path.join(coreDir, candidate);
    if (fs.existsSync(fullPath)) return fullPath;
  }

  let entries = [];
  try {
    entries = fs.readdirSync(coreDir);
  } catch {
    // Missing BepInEx.
  }

  const match = entries.find(
    (name) => /preloader.*\.dll$/i.test(name) || /^BepInEx\.Unity\..*\.dll$/i.test(name)
  );

  if (match) return path.join(coreDir, match);
  throw new Error('当前配置缺少 BepInEx 预加载器，请先安装 BepInExPack');
}

// 从游戏可执行文件路径推断 Steam App ID。
// 实现方法：先向上找到 steamapps/common 这一层，再读该库里的 appmanifest_*.acf；
// 所有文件读取都走异步 API，且清单解析结果按目录缓存 60 秒——
// 同一份清单在打开游戏、启动游戏、手动检测时会被反复读取，缓存后不再重复扫盘。
async function detectSteamAppId(exePath) {
  try {
    const exeDir = path.dirname(exePath);
    let current = exeDir;
    let commonDir = null;

    while (true) {
      if (path.basename(current).toLowerCase() === 'common') {
        commonDir = current;
        break;
      }
      const parent = path.dirname(current);
      if (parent === current) break;
      current = parent;
    }

    if (!commonDir) return null;

    const steamapps = path.dirname(commonDir);
    const gameFolder = path.relative(commonDir, exeDir).split(path.sep)[0];
    if (!gameFolder) return null;

    // 先查本库的 appmanifest（通常一两个文件），找不到再去扫全部 Steam 库，
    // 避免每次冷启动都把整台机器的清单读一遍
    const matchDir = (apps) =>
      apps.find(
        (app) =>
          app.appId && path.basename(app.dir).toLowerCase() === gameFolder.toLowerCase()
      );

    const local = matchDir(await readSteamappsManifests(steamapps));
    if (local) return local.appId;

    const installed = matchDir(await steamInstalledApps());
    if (installed) return installed.appId;
  } catch {
    // App ID 可以手动填写
  }

  return null;
}

const execFileAsync = promisify(execFile);

// 受限环境（安全策略禁止调用 reg.exe）或自动化测试里可以跳过注册表探测：
// 设置 CTR_DISABLE_REGISTRY=1 后只用环境变量里的常见安装位置继续检测。
// 正常运行时不会设置这个变量，仍然优先读注册表。
function registryDisabled() {
  return process.platform !== 'win32' || process.env.CTR_DISABLE_REGISTRY === '1';
}

// 读取注册表值。
// 实现方法：改用异步 execFile（原来的 execFileSync 每次会阻塞主进程几十毫秒，打开游戏 / 设置时可见卡顿），
// 带 5 秒超时与 windowsHide，不会弹出控制台窗口。
async function readRegistryValue(key, value) {
  if (registryDisabled()) return null;
  try {
    const { stdout } = await execFileAsync('reg', ['query', key, '/v', value], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 5000,
      maxBuffer: 1024 * 1024
    });
    const match = String(stdout).match(new RegExp(`${value}\\s+REG_(?:SZ|DWORD)\\s+(.+)`, 'i'));
    return match ? match[1].trim() : null;
  } catch {
    return null;
  }
}

// Windows 8.3 短路径（8.3 未启用时原样返回）。
// Steam 的 -applaunch 会把参数按原始命令行转发给游戏，Node 对引号的转义会以 \" 形式
// 传到游戏进程，Doorstop 无法识别。带空格的配置路径改用短路径，从根源上去掉空格。
async function getShortPath(target) {
  const text = String(target || '');
  if (process.platform !== 'win32' || !text || !/\s/.test(text)) return text;

  try {
    const windowsPath = text.replace(/\//g, '\\');
    const { stdout } = await execFileAsync(
      'cmd.exe',
      [
        '/d',
        '/s',
        '/c',
        // chcp 65001：优先按 UTF-8 输出；部分系统仍会按 OEM 代码页输出，下面再兜底解码
        `chcp 65001>nul & for %I in ("${windowsPath}") do @echo %~sI`
      ],
      {
        encoding: 'buffer',
        windowsHide: true,
        // /c 后面整段都是命令；verbatim 避免 Node 再包一层引号把命令里的引号弄坏
        windowsVerbatimArguments: true,
        timeout: 5000,
        maxBuffer: 1024 * 1024
      }
    );

    const buffer = Buffer.isBuffer(stdout) ? stdout : Buffer.from(String(stdout));
    let output = '';
    try {
      output = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    } catch {
      try {
        // 中文 Windows 的 cmd 可能仍按 GBK 输出
        output = new TextDecoder('gbk').decode(buffer);
      } catch {
        output = buffer.toString('latin1');
      }
    }

    const lines = output
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const shortPath = lines.length > 0 ? lines[lines.length - 1] : '';
    return shortPath && shortPath.length < text.length ? shortPath : text;
  } catch {
    return text;
  }
}

// Steam 安装位置 / 库目录 / 已安装游戏清单在一次会话里几乎不变。
// 实现方法：三份结果各自缓存 60 秒——既不会每次打开游戏都去查注册表和扫盘，
// 也能在用户中途安装新游戏后的一分钟内感知到变化。
const STEAM_CACHE_TTL_MS = 60 * 1000;

async function findSteamRoots() {
  const cached = findSteamRoots.cache;
  if (cached.value && Date.now() - cached.at < STEAM_CACHE_TTL_MS) return cached.value;

  const roots = [];
  const userPath = await readRegistryValue('HKCU\\Software\\Valve\\Steam', 'SteamPath');
  if (userPath) roots.push(userPath);

  const machinePath = await readRegistryValue(
    'HKLM\\SOFTWARE\\WOW6432Node\\Valve\\Steam',
    'InstallPath'
  );
  if (machinePath) roots.push(machinePath);

  roots.push(
    path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Steam'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Steam')
  );

  findSteamRoots.cache = { at: Date.now(), value: roots };
  return roots;
}
findSteamRoots.cache = { at: 0, value: null };

async function findSteamExe() {
  for (const root of await findSteamRoots()) {
    const exe = path.join(root, 'steam.exe');
    if (pathExists(exe)) return exe;
  }

  return null;
}

// 解析 Steam 的 VDF 配置文本（localconfig.vdf 等）。
// 实现方法：只支持带引号的键值和嵌套花括号、忽略 // 注释，足够读出启动选项。
function parseVdf(text) {
  const source = String(text || '').replace(/^\uFEFF/, '');
  let pos = 0;

  const skipWhitespace = () => {
    while (pos < source.length) {
      const ch = source[pos];
      if (/\s/.test(ch)) {
        pos += 1;
      } else if (ch === '/' && source[pos + 1] === '/') {
        pos += 2;
        while (pos < source.length && source[pos] !== '\n') pos += 1;
      } else {
        break;
      }
    }
  };

  const readString = () => {
    pos += 1; // 跳过开头的引号
    let out = '';
    while (pos < source.length) {
      const ch = source[pos];
      if (ch === '\\' && pos + 1 < source.length) {
        out += source[pos + 1];
        pos += 2;
      } else if (ch === '"') {
        pos += 1;
        break;
      } else {
        out += ch;
        pos += 1;
      }
    }
    return out;
  };

  const readToken = () => {
    skipWhitespace();
    if (pos >= source.length) return null;
    const ch = source[pos];
    if (ch === '{' || ch === '}') {
      pos += 1;
      return ch;
    }
    if (ch === '"') return readString();
    // 未加引号的 token（如平台条件宏），整段读出来
    let out = '';
    while (pos < source.length && !/[\s{}"]/.test(source[pos])) {
      out += source[pos];
      pos += 1;
    }
    return out || null;
  };

  const readObject = () => {
    const result = {};
    for (;;) {
      const key = readToken();
      if (key === null || key === '}') return result;
      const next = readToken();
      if (next === '{') result[key] = readObject();
      else if (next !== null) result[key] = next;
    }
  };

  return readObject();
}

// 读取 Steam 客户端里为某个游戏设置的启动选项（属性 → 通用 → 启动选项）。
// 保存在 userdata/<账号>/config/localconfig.vdf 的 apps.<appId>.LaunchOptions。
async function readSteamLaunchOptions(steamExe, appId) {
  try {
    if (!/^\d+$/.test(String(appId))) return '';
    const userdataDir = path.join(path.dirname(steamExe), 'userdata');
    if (!(await fs.promises.stat(userdataDir)).isDirectory()) return '';

    // 优先用当前登录账号；读不到注册表时回退到最近更新过的账号目录
    let accountDir = null;
    const activeUser = await readRegistryValue(
      'HKCU\\Software\\Valve\\Steam\\ActiveProcess',
      'ActiveUser'
    );
    if (activeUser) {
      const accountId = parseInt(activeUser, 16);
      const dir = Number.isFinite(accountId) && accountId > 0 ? path.join(userdataDir, String(accountId)) : null;
      if (dir && fs.existsSync(dir)) accountDir = dir;
    }

    if (!accountDir) {
      const entries = await fs.promises.readdir(userdataDir, { withFileTypes: true });
      let newest = null;
      for (const entry of entries) {
        if (!entry.isDirectory() || !/^\d+$/.test(entry.name)) continue;
        const configPath = path.join(userdataDir, entry.name, 'config', 'localconfig.vdf');
        try {
          const stat = await fs.promises.stat(configPath);
          if (!newest || stat.mtimeMs > newest.mtimeMs) {
            newest = { dir: path.join(userdataDir, entry.name), mtimeMs: stat.mtimeMs };
          }
        } catch {
          // 该账号没有 localconfig.vdf，跳过
        }
      }
      accountDir = newest ? newest.dir : null;
    }

    if (!accountDir) return '';

    const text = await fs.promises.readFile(
      path.join(accountDir, 'config', 'localconfig.vdf'),
      'utf8'
    );
    const data = parseVdf(text);
    const store = data.UserLocalConfigStore;
    const steam = store && store.Software && store.Software.Valve && store.Software.Valve.Steam;
    const app = steam && steam.apps && steam.apps[String(appId)];
    return String((app && app.LaunchOptions) || '').trim();
  } catch {
    return '';
  }
}

/* ---------- 自动检测游戏安装路径 ---------- */

function normalizeMatchKey(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

function parseManifestField(content, key) {
  const match = content.match(new RegExp(`"${key}"\\s+"([^"]+)"`, 'i'));
  return match ? match[1] : '';
}

// Steam 可能装在任意磁盘，库目录记录在 libraryfolders.vdf 里。异步读取 + 60 秒缓存
async function readSteamLibraries() {
  const cached = readSteamLibraries.cache;
  if (cached.value && Date.now() - cached.at < STEAM_CACHE_TTL_MS) return cached.value;

  const libraries = [];
  const seen = new Set();

  const add = (dir) => {
    if (!dir) return;
    const key = dir.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    libraries.push(dir);
  };

  for (const root of await findSteamRoots()) {
    try {
      if (!(await fs.promises.stat(root)).isDirectory()) continue;
    } catch {
      continue;
    }

    add(root);

    let content = '';
    try {
      content = await fs.promises.readFile(path.join(root, 'steamapps', 'libraryfolders.vdf'), 'utf8');
    } catch {
      continue;
    }

    const regex = /"path"\s+"([^"]+)"/gi;
    let match;
    while ((match = regex.exec(content))) {
      add(match[1].replace(/\\\\/g, '\\'));
    }
  }

  readSteamLibraries.cache = { at: Date.now(), value: libraries };
  return libraries;
}
readSteamLibraries.cache = { at: 0, value: null };

// 解析某个 steamapps 目录里的全部 appmanifest（appId / 名称 / 安装目录）。按目录缓存
async function readSteamappsManifests(steamapps) {
  const cached = readSteamappsManifests.cache.get(steamapps);
  if (cached && Date.now() - cached.at < STEAM_CACHE_TTL_MS) return cached.apps;

  const apps = [];
  let names = [];
  try {
    names = await fs.promises.readdir(steamapps);
  } catch {
    names = [];
  }

  for (const name of names) {
    if (!/^appmanifest_\d+\.acf$/i.test(name)) continue;

    let content = '';
    try {
      content = await fs.promises.readFile(path.join(steamapps, name), 'utf8');
    } catch {
      continue;
    }

    const installDir = parseManifestField(content, 'installdir');
    if (!installDir) continue;

    apps.push({
      name: parseManifestField(content, 'name'),
      dir: path.join(steamapps, 'common', installDir),
      appId: (name.match(/(\d+)/) || [])[1] || ''
    });
  }

  readSteamappsManifests.cache.set(steamapps, { at: Date.now(), apps });
  return apps;
}
readSteamappsManifests.cache = new Map();

async function steamInstalledApps() {
  const cached = steamInstalledApps.cache;
  if (cached.value && Date.now() - cached.at < STEAM_CACHE_TTL_MS) return cached.value;

  const apps = [];
  const seen = new Set();
  for (const library of await readSteamLibraries()) {
    const steamapps = path.join(library, 'steamapps');
    for (const app of await readSteamappsManifests(steamapps)) {
      const key = app.dir.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      apps.push(app);
    }
  }

  steamInstalledApps.cache = { at: Date.now(), value: apps };
  return apps;
}
steamInstalledApps.cache = { at: 0, value: null };

async function epicInstalledApps() {
  const apps = [];
  const manifest = 'C:\\ProgramData\\Epic\\UnrealEngineLauncher\\LauncherInstalled.dat';

  try {
    const data = JSON.parse(await fs.promises.readFile(manifest, 'utf8'));
    for (const item of data.InstallationList || []) {
      if (!item || typeof item.InstallLocation !== 'string' || !item.InstallLocation) continue;
      apps.push({ name: String(item.AppName || ''), dir: item.InstallLocation });
    }
  } catch {
    // Epic 未安装或清单不可读时忽略
  }

  return apps;
}

const IGNORED_GAME_EXE =
  /^(unins\d*|unitycrashhandler(64)?|crashreportclient(editor)?|dxsetup|vcredist.*|ue4prereqsetup.*|notification_helper|launcherhelper)\.exe$/i;

async function findGameExecutable(gameDir, keys) {
  let entries = [];
  try {
    entries = await fs.promises.readdir(gameDir, { withFileTypes: true });
  } catch {
    return null;
  }

  const exes = entries.filter(
    (entry) => entry.isFile() && /\.exe$/i.test(entry.name) && !IGNORED_GAME_EXE.test(entry.name)
  );
  if (exes.length === 0) return null;

  let best = null;
  let bestScore = -1;

  for (const entry of exes) {
    const key = normalizeMatchKey(entry.name.replace(/\.exe$/i, ''));
    if (!key) continue;

    let score = 0;
    if (keys.includes(key)) {
      score = 100;
    } else {
      for (const candidate of keys) {
        if (!candidate) continue;
        if (key.startsWith(candidate) || candidate.startsWith(key)) {
          score = Math.max(score, 60 - Math.abs(key.length - candidate.length));
        }
      }
    }

    if (score > bestScore) {
      best = entry.name;
      bestScore = score;
    }
  }

  if (!best) return null;
  // 目录里存在多个可执行文件且名称都对不上时，不猜测
  if (bestScore <= 0 && exes.length > 1) return null;
  return path.join(gameDir, best);
}

// 根据 Thunderstore 标识/名称在 Steam、Epic 的已安装游戏里匹配可执行文件
async function detectGamePath(game, displayName) {
  const keys = [...new Set([normalizeMatchKey(game), normalizeMatchKey(displayName)])].filter(Boolean);
  if (keys.length === 0) return null;

  const apps = [...(await steamInstalledApps()), ...(await epicInstalledApps())];

  const exact = apps.filter((app) => {
    const folderKey = normalizeMatchKey(path.basename(app.dir));
    return keys.includes(folderKey) || keys.includes(normalizeMatchKey(app.name));
  });

  const candidates =
    exact.length > 0
      ? exact
      : apps.filter((app) => {
          const folderKey = normalizeMatchKey(path.basename(app.dir));
          const appKey = normalizeMatchKey(app.name);
          return keys.some(
            (key) =>
              (folderKey && (folderKey.startsWith(key) || key.startsWith(folderKey))) ||
              (appKey && (appKey.startsWith(key) || key.startsWith(appKey)))
          );
        });

  for (const app of candidates) {
    const exeKeys = [...keys, normalizeMatchKey(path.basename(app.dir))].filter(Boolean);
    const exe = await findGameExecutable(app.dir, exeKeys);
    if (exe) return exe;
  }

  return null;
}

function fileHash(file) {
  try {
    return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  } catch {
    return null;
  }
}

// ============================================================
// 启动文件同步
// 每次启动把 Profile 根目录的文件复制到游戏目录，并记录清单。
// 只负责写入当前配置需要的文件，不删除游戏目录里已有的其它文件。
// ============================================================

const LINK_IGNORED_ROOT_FILES = new Set([
  'mods.yml',
  // 管理器自己的配置清单只属于 Profile，不能同步进游戏目录
  'profile.json',
  '.ds_store',
  'readme.md',
  'changelog.md',
  'license',
  'license.md',
  'license.txt',
  'notice.txt'
]);

function linkedFilesPath(game) {
  return path.join(app.getPath('userData'), 'linked-files', `${game}.json`);
}

function readLinkedFiles(game) {
  const file = linkedFilesPath(game);
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (Array.isArray(data.files)) return data.files.filter((name) => typeof name === 'string');
  } catch (error) {
    // 文件不存在 = 还没同步过；内容损坏则删掉它，避免一直按空清单处理
    if (error && error.code !== 'ENOENT') {
      try {
        fs.rmSync(file, { force: true });
      } catch {
        // 删除失败时仍按空清单处理
      }
    }
  }
  return [];
}

// 同步清单原子写：进程被杀时不会留下半截 JSON（损坏的清单会导致旧注入文件永远清不掉）
function writeLinkedFiles(game, files) {
  try {
    writeFileAtomicSync(linkedFilesPath(game), JSON.stringify({ files }, null, 2));
  } catch {
    // 清单写入失败不影响启动
  }
}

// Profile 根目录的文件（目录由各自的加载器逻辑处理，不参与同步）
function profileRootFiles(profileDir) {
  if (!profileDir) return [];
  try {
    return fs
      .readdirSync(profileDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && !LINK_IGNORED_ROOT_FILES.has(entry.name.toLowerCase()))
      .map((entry) => entry.name);
  } catch {
    return [];
  }
}

// 覆盖游戏目录里的同名文件前，先把用户原件改名成 <文件>.ctr-backup。
// 只在「第一次碰这个文件」时备份：之后备份里是用户原件，不能再用我们自己的旧版本覆盖它。
function backupGameFile(target) {
  const backup = `${target}.ctr-backup`;
  if (pathExists(backup)) return;
  try {
    if (pathExists(target)) fs.renameSync(target, backup);
  } catch {
    // 备份失败（文件被占用）时继续同步，保持原有行为
  }
}

// profileDir 传 null 表示原版启动：不写文件，也不清理游戏目录
// 返回失败的条目，调用方据此提示「文件被占用、本次可能加载不到 Mod」
function linkProfileFiles(game, gameDir, profileDir) {
  if (!profileDir) return { changed: false, failed: [] };

  const desired = profileRootFiles(profileDir);
  const previous = readLinkedFiles(game);
  let changed = false;
  const failed = [];

  for (const name of desired) {
    const source = path.join(profileDir, name);
    const target = path.join(gameDir, name);
    try {
      if (pathExists(target) && fileHash(target) === fileHash(source)) continue;
      // 第一次接管这个文件名时，先把游戏目录里原有的文件备份走
      if (!previous.some((item) => item.toLowerCase() === name.toLowerCase())) {
        backupGameFile(target);
      }
      fs.copyFileSync(source, target);
      changed = true;
    } catch {
      // 单个文件失败不阻塞启动，但要记录下来提示用户
      failed.push(name);
    }
  }

  writeLinkedFiles(game, desired);
  return { changed, failed };
}

function ensureDoorstopProxy(gameDir, profileDir) {
  const proxy = path.join(gameDir, 'winhttp.dll');
  if (!pathExists(proxy)) {
    throw new Error('当前配置缺少 Doorstop 注入文件，请先安装 BepInExPack');
  }

  // doorstop_config.ini / .doorstop_version 属于根目录文件，linkProfileFiles 已同步；
  // 这里补 doorstop_libs 目录（目录不参与根文件同步）。
  // 每次启动都整体刷新：只补缺失会让游戏目录永远停留在旧版 Doorstop，与新版 core 混用会注入失败。
  const sourceLibs = path.join(profileDir, 'doorstop_libs');
  let libsSynced = true;
  if (pathExists(sourceLibs)) {
    const targetLibs = path.join(gameDir, 'doorstop_libs');
    const backupLibs = `${targetLibs}.ctr-backup`;
    const staging = `${targetLibs}.ctr-new`;
    try {
      removeEntry(staging);
      fs.cpSync(sourceLibs, staging, { recursive: true });
      // 第一次整体替换前把游戏目录里原有的 doorstop_libs 挪到 .ctr-backup，避免直接清掉用户文件
      if (pathExists(targetLibs) && !pathExists(backupLibs)) {
        try {
          fs.renameSync(targetLibs, backupLibs);
        } catch {
          // 备份失败时继续按原逻辑替换，注入优先
        }
      }
      removeEntry(targetLibs);
      fs.renameSync(staging, targetLibs);
    } catch {
      // 文件被占用时保留旧目录，注入仍有机会成功
      libsSynced = false;
      try {
        removeEntry(staging);
      } catch {
        // Ignore.
      }
    }
  }

  return { proxyPath: proxy, replacedProxy: false, libsSynced };
}

// ============================================================
// MelonLoader：用 version.dll 注入，核心和 Mods 留在 Profile
// ============================================================

// --melonloader.basedir 指向 Profile，MelonLoader / Mods / UserData
// 全部直接从 Profile 读取，不需要拷贝进游戏目录
const MELON_BASEDIR_ARG = '--melonloader.basedir';
// 原版启动用官方参数禁用 Mod 加载，避免去改动游戏目录里的注入 DLL
const MELON_NO_MODS_ARG = '--no-mods';


function setIniValue(text, section, key, value) {
  const targetSection = section.toLowerCase();
  const lines = text.split(/\r?\n/);
  let currentSection = '';
  let sectionIndex = -1;
  let keyIndex = -1;

  for (let index = 0; index < lines.length; index += 1) {
    const trimmed = lines[index].trim();
    const sectionMatch = trimmed.match(/^\[(.+)\]$/);
    if (sectionMatch) {
      currentSection = sectionMatch[1].trim().toLowerCase();
      if (currentSection === targetSection && sectionIndex < 0) sectionIndex = index;
      continue;
    }

    if (
      currentSection === targetSection &&
      new RegExp(`^\\s*${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*=`, 'i').test(lines[index])
    ) {
      keyIndex = index;
      break;
    }
  }

  if (sectionIndex < 0) {
    lines.push('', `[${section}]`, `${key}=${value}`);
    return lines.join('\n');
  }

  if (keyIndex >= 0) {
    lines[keyIndex] = `${key}=${value}`;
    return lines.join('\n');
  }

  lines.splice(sectionIndex + 1, 0, `${key}=${value}`);
  return lines.join('\n');
}

// 游戏目录里的 doorstop_config.ini 必须保持「关闭 + 相对路径」。
// 绝对预加载器路径只通过启动参数传入，否则从 Steam 直接启动也会加载 Mod。
function writeDoorstopConfig(gameDir, enabled) {
  const file = path.join(gameDir, 'doorstop_config.ini');
  let text = '';

  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    text = '';
  }

  // Doorstop 4
  text = setIniValue(text, 'General', 'enabled', enabled);

  // Doorstop 3
  text = setIniValue(text, 'UnityDoorstop', 'enabled', enabled);

  fs.writeFileSync(file, text, 'utf8');
  return file;
}

function writeLaunchLog(data) {
  try {
    fs.writeFileSync(
      path.join(app.getPath('userData'), 'last-launch.log'),
      JSON.stringify(data, null, 2),
      'utf8'
    );
  } catch {
    // Logging is best effort.
  }
}

function launchSteam(steamExe, appId, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(steamExe, ['-applaunch', appId, ...args], {
      cwd: path.dirname(steamExe),
      detached: true,
      stdio: 'ignore',
      windowsHide: false
    });

    child.once('spawn', () => {
      child.unref();
      resolve();
    });
    child.once('error', reject);
  });
}

function splitArgs(text) {
  const args = [];
  const pattern = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let match;
  while ((match = pattern.exec(String(text || ''))) !== null) {
    args.push(match[1] !== undefined ? match[1] : match[2] !== undefined ? match[2] : match[3]);
  }
  return args;
}

// 先按模板拆好参数，再在单个参数内替换 {preloader}。
// 这样预加载器路径带空格时不会被当成多个参数（配置目录名允许空格）。
function expandLaunchArgs(template, preloader) {
  return splitArgs(template).map((arg) => arg.replace(/\{preloader\}/gi, preloader));
}

function launchViaCmd(program, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn('cmd.exe', ['/c', 'start', '""', program, ...args], {
      cwd,
      detached: true,
      stdio: 'ignore',
      windowsHide: false
    });

    child.once('spawn', () => {
      child.unref();
      resolve();
    });
    child.once('error', reject);
  });
}

// .exe 直接启动，避免 cmd 转发时把带空格的参数截断；
// .bat / .lnk 之类仍然需要 shell 处理。
function launchProgram(program, args, cwd) {
  if (!/\.exe$/i.test(program)) return launchViaCmd(program, args, cwd);

  return new Promise((resolve, reject) => {
    const child = spawn(program, args, {
      cwd,
      detached: true,
      stdio: 'ignore',
      windowsHide: false
    });

    child.once('spawn', () => {
      child.unref();
      resolve();
    });
    child.once('error', reject);
  });
}

async function launchGame(game, profileId, modded, options) {
  assertGame(game);

  const settings = store.readSettings();
  const exePath = settings.gamePaths[game];
  if (!exePath) throw new Error('请先设置游戏路径');
  if (!fs.existsSync(exePath)) throw new Error('游戏路径不存在，请重新设置');

  const exeDir = path.dirname(exePath);
  let args = [];
  let preloader = null;
  let configFile = null;
  let proxyInfo = null;
  let loaderId = null;
  // 启动本身可能成功，但同步/清理失败会让 Mod 静默不加载，必须回传给界面提示
  const warnings = [];
  // 非错误类提示（例如自动修复了历史配置）
  const notices = [];
  // 桌面快捷方式可以指定本次启动方式；其它启动参数仍然读取全局设置
  const requestedMode = options && options.launchMode;
  const launchMode =
    requestedMode === 'steam' || requestedMode === 'direct' || requestedMode === 'custom'
      ? requestedMode
      : settings.launchMode || 'steam';

  if (modded) {
    const profileDir = profiles.getProfileDir(game, profileId);

    // 修复旧版本安装时被放到 Profile 根目录的扁平包文件，避免 BepInEx 扫不到。
    // 同时补齐缺失的文件清单，并让 enabled 与磁盘 .old 状态一致。
    try {
      const repair = await installer.repairProfile(game, profileId);
      if (repair && repair.recordsRepaired > 0) {
        notices.push(`已补全 ${repair.recordsRepaired} 个 Mod 的文件记录`);
      }
      if (repair && repair.toggled > 0) {
        notices.push(`已修正 ${repair.toggled} 个 Mod 的启用状态`);
      }
    } catch {
      // Repair is best effort; never block launching.
    }

    // 按 Profile 实际安装的 Loader 选择注入方式
    loaderId = loaders.detectProfileLoader(profileDir);
    const loader = loaders.getLoader(loaderId);

    const installedLoaders = loaders.detectProfileLoaders(profileDir);
    if (installedLoaders.length > 1) {
      const labels = installedLoaders.map((id) => loaders.getLoader(id).displayName).join(' 与 ');
      warnings.push(`当前配置同时存在 ${labels}，只有 ${loader.displayName} 会生效`);
    }

    // 先同步 Profile 根目录文件：会写入本配置需要的注入 DLL，
    // 同时删掉上一份清单里其它加载器残留的文件
    const linkResult = linkProfileFiles(game, exeDir, profileDir);
    for (const name of linkResult.failed) {
      warnings.push(`游戏目录中的 ${name} 未能同步（可能被游戏占用），请关闭游戏后重试`);
    }

    if (loaderId === 'melonloader') {
      if (!pathExists(path.join(exeDir, 'version.dll'))) {
        throw new Error('当前配置缺少 MelonLoader 注入文件（version.dll），请重新安装 MelonLoader');
      }
      proxyInfo = { proxyPath: path.join(exeDir, 'version.dll'), replacedProxy: false };

      // winhttp 一般已被清理；极端情况下删不掉时关掉 Doorstop，避免双加载器
      if (pathExists(path.join(exeDir, 'winhttp.dll'))) {
        configFile = writeDoorstopConfig(exeDir, false);
        warnings.push('游戏目录仍残留 winhttp.dll（BepInEx 注入文件），已尽量关闭 Doorstop 以免冲突');
      }

      // 让 MelonLoader 直接从 Profile 读核心、Mods 和 UserData。
      // Steam 转发参数时带空格的路径会失效，改用 8.3 短路径。
      const modArgsTemplate =
        (settings.modLaunchArgs || {})[game] || loader.defaultLaunchArgs || '';
      const basedir = launchMode === 'steam' ? await getShortPath(profileDir) : profileDir;
      if (launchMode === 'steam' && /\s/.test(basedir)) {
        warnings.push(
          '配置路径包含空格，且系统未启用 8.3 短路径；请把配置改名为不含空格的名称，否则 Steam 可能无法加载 MelonLoader'
        );
      }
      args = [
        MELON_BASEDIR_ARG,
        basedir,
        ...splitArgs(modArgsTemplate.replace(/\{preloader\}/gi, ''))
      ];
    } else {
      proxyInfo = ensureDoorstopProxy(exeDir, profileDir);
      if (proxyInfo.libsSynced === false) {
        warnings.push('doorstop_libs 未能更新（可能被游戏占用），Doorstop 可能仍是旧版本');
      }
      preloader = findPreloader(profileDir).replace(/\\/g, '/');
      if (launchMode === 'steam') {
        preloader = (await getShortPath(preloader)).replace(/\\/g, '/');
        if (/\s/.test(preloader)) {
          warnings.push(
            '配置路径包含空格，且系统未启用 8.3 短路径；请把配置改名为不含空格的名称，否则 Steam 可能无法加载 BepInEx'
          );
        }
      }

      // ini 保持关闭，绝对路径只走启动参数：这样从 Steam 直接启动仍然是原版
      configFile = writeDoorstopConfig(exeDir, false);

      // MelonLoader 的 version.dll 若没能清掉，会和 BepInEx 同时注入
      if (pathExists(path.join(exeDir, 'version.dll'))) {
        warnings.push('游戏目录仍残留 version.dll（MelonLoader 注入文件），可能与 BepInEx 冲突');
      }

      // 用户可以在游戏设置里自定义 Mod 启动参数，{preloader} 会替换为当前配置的预加载器路径
      const modArgsTemplate =
        (settings.modLaunchArgs || {})[game] || loader.defaultLaunchArgs || DEFAULT_MOD_LAUNCH_ARGS;
      args = expandLaunchArgs(modArgsTemplate, preloader);
    }
  } else {
    // 原版启动：不删除游戏目录里的文件，改用 Doorstop / MelonLoader 的关闭参数
    // 文件删不掉（比如被占用）时仍用开关参数兜底
    if (pathExists(path.join(exeDir, 'winhttp.dll'))) {
      configFile = writeDoorstopConfig(exeDir, false);
      args = [
        '--doorstop-enabled',
        'false',
        '--doorstop-enable',
        'false'
      ];
    }
    if (pathExists(path.join(exeDir, 'version.dll'))) args.push(MELON_NO_MODS_ARG);
  }

  // 用户在游戏设置里填写的启动参数，Steam / 直接 / 自定义启动都会附加
  const userArgs = splitArgs((settings.launchArgs || {})[game]);
  let appId = null;
  let steamExe = null;
  let targetProgram = exePath;
  let launchArgs = args;
  let customArgs = [];
  let steamOptionArgs = [];

  if (launchMode === 'steam') {
    // 优先用上次检测后存下的 App ID：冷启动（尤其是桌面快捷方式）不必再扫 Steam 清单
    const storedAppId = String((settings.steamAppIds || {})[game] || '');
    appId = /^\d+$/.test(storedAppId)
      ? storedAppId
      : String((await detectSteamAppId(exePath)) || '');
    if (!/^\d+$/.test(appId)) {
      throw new Error('未识别到 Steam App ID，请重新启动并按提示输入');
    }

    steamExe =
      settings.steamPath && fs.existsSync(settings.steamPath)
        ? settings.steamPath
        : await findSteamExe();
    if (!steamExe) throw new Error('未找到 Steam，请确认 Steam 已安装');

    // 开关开启时读取 Steam 客户端里为该游戏设置的启动选项并一并附加。
    // 范围为「按配置独立」时用当前配置自己的开关，否则用全局开关。
    // 含 %command% 的选项是完整命令行模板，无法拆成参数附加，跳过并提示。
    const includeSteamArgs =
      settings.steamLaunchArgsScope === 'profile'
        ? Boolean(profileId) &&
          (settings.profileSteamLaunchArgs || {})[`${game}::${profileId}`] === true
        : settings.includeSteamLaunchArgs === true;
    if (includeSteamArgs) {
      const optionsText = await readSteamLaunchOptions(steamExe, appId);
      if (optionsText) {
        if (/%command%/i.test(optionsText)) {
          warnings.push('Steam 启动选项包含 %command%，无法附加，已跳过');
        } else {
          steamOptionArgs = splitArgs(optionsText);
        }
      }
    }
  } else if (launchMode === 'custom') {
    targetProgram = settings.customLaunchPath;
    if (!targetProgram || !fs.existsSync(targetProgram)) {
      throw new Error('未设置自定义启动程序，请在全局设置中配置');
    }
    customArgs = splitArgs(settings.customLaunchArgs);
    // 自定义程序可能是转发型启动器：把注入 / 关闭注入的参数一并交给它，
    // 否则 Mod 模式不会注入、原版模式也失去「文件被占用时」的兜底
    launchArgs = [...customArgs, ...args];
  }

  let configPreview = null;
  try {
    if (configFile) configPreview = fs.readFileSync(configFile, 'utf8');
  } catch {
    // Ignore.
  }

  // Steam 会按原始命令行转发参数，手动加引号会被 Node 转义成 \" 传给游戏；
  // 配置路径在上面已换成不含空格的 8.3 短路径，这里不再做引号处理。
  const steamArgs = launchMode === 'steam' ? [...args, ...userArgs, ...steamOptionArgs] : [];

  writeLaunchLog({
    time: new Date().toISOString(),
    game,
    profileId,
    modded: Boolean(modded),
    loaderId,
    launchMode,
    exePath,
    exeDir,
    preloader,
    configFile,
    configPreview,
    proxyInfo,
    args,
    targetProgram,
    launchArgs,
    customArgs,
    userArgs,
    steamArgs,
    steamOptionArgs,
    steamExe,
    appId,
    warnings,
    notices
  });

  if (launchMode === 'steam') {
    await launchSteam(steamExe, appId, steamArgs);
  } else {
    await launchProgram(targetProgram, [...launchArgs, ...userArgs], path.dirname(targetProgram));
  }

  return {
    ok: true,
    modded: Boolean(modded),
    launchMode,
    warnings: [...new Set(warnings)],
    notices: [...new Set(notices)]
  };
}

module.exports = {
  DEFAULT_MOD_LAUNCH_ARGS,
  detectGamePath,
  detectSteamAppId,
  findPreloader,
  findSteamExe,
  launchGame,
  expandLaunchArgs,
  getShortPath,
  readSteamLaunchOptions,
  ensureDoorstopProxy,
  linkProfileFiles
};
