'use strict';

const fs = require('node:fs');
const path = require('node:path');

// BepInEx 以 Mod 方式启动时默认附加的 Doorstop 参数，{preloader} 会在启动时替换
const DEFAULT_BEPINEX_LAUNCH_ARGS =
  '--doorstop-enabled true --doorstop-target-assembly {preloader} --doorstop-enable true --doorstop-target {preloader}';

// 判断 BepInEx 本体必须看预加载器 / 注入层文件：
// 汉化包之类普通 Mod 也会自带 BepInEx/core/*.dll，只凭目录名判断会让它们被当成加载器，
// 安装时清空 BepInEx/core，导致预加载器丢失。
const BEPINEX_LOADER_MARKERS = [
  /^bepinex\/core\/bepinex\.preloader[^/]*\.dll$/i,
  /^bepinex\/core\/bepinex\.unity\.[^/]+\.dll$/i,
  /^(winhttp\.dll|doorstop_config\.ini)$/i
];

/**
 * 每种 Loader 的完整定义：
 * - installPaths：安装文件相对 Profile 根目录的目标路径
 * - proxyDlls：启动时需要复制到游戏目录的注入 DLL
 * - defaultLaunchArgs：用户没有自定义时的启动参数模板
 * - isLoaderPackage：判断一个压缩包是不是该 Loader 本体
 * - detectInProfile：判断 Profile 目录里是否装了该 Loader
 */
const LOADER_DEFINITIONS = {
  bepinex: {
    id: 'bepinex',
    displayName: 'BepInEx',
    installPaths: {
      plugins: 'BepInEx/plugins',
      patchers: 'BepInEx/patchers',
      config: 'BepInEx/config',
      core: 'BepInEx/core'
    },
    proxyDlls: ['winhttp.dll'],
    usesDoorstop: true,
    defaultLaunchArgs: DEFAULT_BEPINEX_LAUNCH_ARGS,
    preloaderCandidates: [
      'BepInEx.Preloader.dll',
      'BepInEx.Unity.Mono.Preloader.dll',
      'BepInEx.Unity.IL2CPP.dll'
    ],
    isLoaderPackage: (entryNames) =>
      entryNames.some((name) => BEPINEX_LOADER_MARKERS.some((pattern) => pattern.test(name))),
    detectInProfile: (profileDir) =>
      fs.existsSync(path.join(profileDir, 'BepInEx', 'core')) ||
      fs.existsSync(path.join(profileDir, 'winhttp.dll'))
  },

  melonloader: {
    id: 'melonloader',
    displayName: 'MelonLoader',
    installPaths: {
      mods: 'Mods',
      plugins: 'Plugins',
      config: 'UserData',
      core: 'MelonLoader'
    },
    proxyDlls: ['version.dll', 'dobby.dll', 'Doorstop.dll'],
    usesDoorstop: false,
    defaultLaunchArgs: '',
    preloaderCandidates: [],
    isLoaderPackage: (entryNames) =>
      entryNames.some(
        (name) => /^melonloader\//i.test(name) || /^(version\.dll|dobby\.dll)$/i.test(name)
      ),
    detectInProfile: (profileDir) =>
      fs.existsSync(path.join(profileDir, 'MelonLoader')) ||
      fs.existsSync(path.join(profileDir, 'version.dll'))
  }
};

// 检测优先级：先 MelonLoader（version.dll 很常见，避免被 BepInEx 的默认值吞掉）
const DETECT_PRIORITY = ['melonloader', 'bepinex'];

function getLoader(id) {
  return LOADER_DEFINITIONS[id] || LOADER_DEFINITIONS.bepinex;
}

// 检测 Profile 里存在的所有 Loader，用于提示「两个加载器同时存在」这类冲突
function detectProfileLoaders(profileDir) {
  return DETECT_PRIORITY.filter((id) => LOADER_DEFINITIONS[id].detectInProfile(profileDir));
}

// 检测 Profile 当前使用的 Loader，默认 BepInEx
function detectProfileLoader(profileDir) {
  return detectProfileLoaders(profileDir)[0] || 'bepinex';
}

// 安装时优先按压缩包本身判断（例如往空配置里装 MelonLoader 本体），
// 不是 Loader 本体则沿用 Profile 当前使用的 Loader。
function detectPackageLoader(entryNames, fallbackId) {
  for (const id of DETECT_PRIORITY) {
    if (LOADER_DEFINITIONS[id].isLoaderPackage(entryNames)) return id;
  }
  return fallbackId || 'bepinex';
}

/* ---------- 加载器控制台日志开关 ---------- */

// BepInEx：BepInEx/config/BepInEx.cfg 的 [Logging.Console] Enabled
// MelonLoader：UserData/Loader.cfg 的 [console] hide_console（含义相反，需要取反）
const CONSOLE_CONFIG = {
  bepinex: {
    relativePath: 'BepInEx/config/BepInEx.cfg',
    section: 'Logging.Console',
    key: 'Enabled',
    inverted: false
  },
  melonloader: {
    relativePath: 'UserData/Loader.cfg',
    section: 'console',
    key: 'hide_console',
    inverted: true
  }
};

// 两种加载器默认都显示控制台
const CONSOLE_DEFAULT_ENABLED = true;

function readCfgValue(text, section, key) {
  const targetSection = String(section || '').toLowerCase();
  const targetKey = String(key || '').toLowerCase();
  let currentSection = '';

  for (const line of String(text || '').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith(';')) continue;

    const sectionMatch = trimmed.match(/^\[(.+)\]$/);
    if (sectionMatch) {
      currentSection = sectionMatch[1].trim().toLowerCase();
      continue;
    }
    if (currentSection !== targetSection) continue;

    const separator = trimmed.indexOf('=');
    if (separator <= 0) continue;
    if (trimmed.slice(0, separator).trim().toLowerCase() !== targetKey) continue;

    return trimmed.slice(separator + 1).trim();
  }

  return null;
}

// 修改已有键；段落或键不存在时补写，保留文件里的其它内容和注释
function writeCfgValue(text, section, key, value) {
  const lines = String(text || '').split(/\r?\n/);
  const targetSection = String(section || '').toLowerCase();
  const targetKey = String(key || '').toLowerCase();

  let currentSection = '';
  let sectionIndex = -1;
  let sectionEnd = -1;
  let keyIndex = -1;

  for (let index = 0; index < lines.length; index += 1) {
    const trimmed = lines[index].trim();
    const sectionMatch = trimmed.match(/^\[(.+)\]$/);

    if (sectionMatch) {
      if (sectionIndex >= 0 && sectionEnd < 0) sectionEnd = index;
      currentSection = sectionMatch[1].trim().toLowerCase();
      if (currentSection === targetSection && sectionIndex < 0) sectionIndex = index;
      continue;
    }

    if (currentSection !== targetSection || keyIndex >= 0) continue;
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith(';')) continue;

    const separator = trimmed.indexOf('=');
    if (separator > 0 && trimmed.slice(0, separator).trim().toLowerCase() === targetKey) {
      keyIndex = index;
    }
  }

  if (keyIndex >= 0) {
    lines[keyIndex] = `${key} = ${value}`;
    return lines.join('\n');
  }

  if (sectionIndex >= 0) {
    lines.splice(sectionEnd >= 0 ? sectionEnd : lines.length, 0, `${key} = ${value}`);
    return lines.join('\n');
  }

  if (lines.length === 0 || (lines.length === 1 && lines[0] === '')) {
    return `[${section}]\n${key} = ${value}\n`;
  }

  return `${lines.join('\n').replace(/\s*$/, '')}\n\n[${section}]\n${key} = ${value}\n`;
}

function consoleConfigFor(profileDir) {
  const loaderId = detectProfileLoaders(profileDir)[0] || null;
  const spec = loaderId ? CONSOLE_CONFIG[loaderId] : null;
  const loader = loaderId ? getLoader(loaderId) : null;
  return {
    loaderId,
    spec,
    loaderName: loader ? loader.displayName : ''
  };
}

// 自动识别 Profile 的加载器并读取控制台开关（文件/段落/键缺失时按加载器默认值）
function getConsoleSetting(profileDir) {
  const { loaderId, spec, loaderName } = consoleConfigFor(profileDir);
  const result = {
    loader: loaderId,
    loaderName,
    supported: Boolean(spec),
    enabled: CONSOLE_DEFAULT_ENABLED,
    relativePath: spec ? spec.relativePath : '',
    path: '',
    fileExists: false
  };
  if (!spec) return result;

  const file = path.join(profileDir, ...spec.relativePath.split('/'));
  result.path = file;

  let text = null;
  try {
    text = fs.readFileSync(file, 'utf8');
    result.fileExists = true;
  } catch {
    // 首次启动前没有 cfg，按默认值处理
  }

  const raw = text === null ? null : readCfgValue(text, spec.section, spec.key);
  if (raw !== null) {
    const value = /^true$/i.test(raw);
    result.enabled = spec.inverted ? !value : value;
  }

  return result;
}

async function setConsoleEnabled(profileDir, enabled) {
  const { spec } = consoleConfigFor(profileDir);
  if (!spec) throw new Error('当前配置未检测到 BepInEx / MelonLoader，无法设置控制台日志');

  const file = path.join(profileDir, ...spec.relativePath.split('/'));
  let text = '';
  try {
    text = await fs.promises.readFile(file, 'utf8');
  } catch {
    text = '';
  }

  const value = spec.inverted ? !enabled : enabled;
  const next = writeCfgValue(text, spec.section, spec.key, value ? 'true' : 'false');

  await fs.promises.mkdir(path.dirname(file), { recursive: true });
  await fs.promises.writeFile(file, next, 'utf8');

  return getConsoleSetting(profileDir);
}

module.exports = {
  DEFAULT_BEPINEX_LAUNCH_ARGS,
  LOADER_DEFINITIONS,
  getLoader,
  detectProfileLoader,
  detectProfileLoaders,
  detectPackageLoader,
  getConsoleSetting,
  setConsoleEnabled
};
