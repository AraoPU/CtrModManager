'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const profiles = require('./profiles');
const loaders = require('./loaders');
const installRules = require('./installRules');
const { withProfileLock } = require('./profileLock');
const { fetchPackageVersions, resolveLatestPackage } = require('./thunderstore');
const { openZip, ZipAbortError, isAbortError } = require('./zipArchive');
const { writeFileAtomic } = require('./fsAtomic');

const tasks = new Map();
const queue = [];
let processing = false;
let taskSequence = 0;
let lastEmitAt = 0;
let notifier = {
  onDownloads: null,
  onProfileUpdated: null
};

// 任务处于这些状态时正在排队或执行，会写配置目录，不能改名 / 删除配置
const ACTIVE_TASK_STATUSES = new Set(['queued', 'downloading', 'extracting', 'paused']);

function isActiveStatus(status) {
  return ACTIVE_TASK_STATUSES.has(status);
}

// 根目录的文档文件不需要进游戏目录
const ROOT_DOCS = new Set(['readme.md', 'changelog.md', 'license', 'license.md', 'license.txt']);

// 解压上限：防止恶意 / 损坏的压缩包（zip 炸弹）把磁盘撑爆或拖死主进程
const MAX_UNPACK_ENTRIES = 30000;
const MAX_UNPACK_TOTAL_BYTES = 4 * 1024 * 1024 * 1024;
// 图标只需要读取单个小图片
const MAX_ICON_BYTES = 8 * 1024 * 1024;

const PROTECTED_ROOTS = new Set([
  'bepinex',
  'plugins',
  'patchers',
  'config',
  'core',
  'doorstop_libs',
  'mono',
  'dotnet',
  'melonloader',
  'mods',
  'userdata',
  'userlibs'
]);

function configure(callbacks) {
  notifier = { ...notifier, ...(callbacks || {}) };
}

function emit(force) {
  const now = Date.now();
  if (!force && now - lastEmitAt < 120) return;
  lastEmitAt = now;
  if (notifier.onDownloads) notifier.onDownloads(getTasks());
}

function notifyProfileUpdated(game, profileId) {
  if (notifier.onProfileUpdated) notifier.onProfileUpdated({ game, profileId });
}

function publicTask(task) {
  return {
    id: task.id,
    kind: task.type || 'install',
    game: task.game,
    profileId: task.profileId,
    title: task.title,
    version: task.version,
    status: task.status,
    progress: Math.max(0, Math.min(1, task.progress || 0)),
    currentLabel: task.currentLabel || '',
    error: task.error || null,
    steps: task.steps.map((step) => ({
      key: step.key,
      name: step.name,
      version: step.version,
      status: step.status,
      progress: Math.max(0, Math.min(1, step.progress || 0)),
      operationProgress: Math.max(0, Math.min(1, step.operationProgress || 0)),
      error: step.error || null
    }))
  };
}

function getTasks() {
  return [...tasks.values()].map(publicTask);
}

function computeProgress(task) {
  if (task.steps.length === 0) return 0;
  let total = 0;
  for (const step of task.steps) {
    if (step.status === 'done' || step.status === 'skipped' || step.status === 'error') total += 1;
    else total += step.progress || 0;
  }
  return total / task.steps.length;
}

// 新增子项时以当前总进度为起点，避免总进度条因为发现新依赖而倒退
function ensureStep(task, info) {
  let step = task.steps.find((item) => item.key === info.fullName);
  if (!step) {
    const base = Math.max(0, Math.min(1, task.progress || 0));
    step = {
      key: info.fullName,
      name: info.name || info.fullName,
      version: info.version || '',
      status: 'pending',
      progress: base,
      baseProgress: base,
      operationProgress: 0,
      error: null
    };
    task.steps.push(step);
  }
  return step;
}

function parseDependency(value) {
  if (typeof value !== 'string') return null;
  const fullName = value.trim();
  const lastDash = fullName.lastIndexOf('-');
  if (lastDash <= 0 || lastDash >= fullName.length - 1) return null;

  const beforeVersion = fullName.slice(0, lastDash);
  const version = fullName.slice(lastDash + 1);
  const firstDash = beforeVersion.indexOf('-');
  if (firstDash <= 0 || firstDash >= beforeVersion.length - 1) return null;

  const namespace = beforeVersion.slice(0, firstDash);
  const name = beforeVersion.slice(firstDash + 1);

  return {
    fullName,
    namespace,
    name,
    version,
    packageName: `${namespace}-${name}`
  };
}

function buildDownloadUrl(item) {
  return `https://thunderstore.io/package/download/${encodeURIComponent(item.namespace)}/${encodeURIComponent(
    item.name
  )}/${encodeURIComponent(item.version)}/`;
}

function parseVersionNumber(value) {
  const match = String(value || '').match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!match) return { major: 0, minor: 0, patch: 0 };
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3])
  };
}

function stateFilePath(profileDir) {
  return path.join(profileDir, '.ctr', 'installed.json');
}

// 损坏的状态文件先备份成 .bak 再按空记录处理，原始内容至少还留在磁盘上
async function backupBrokenFile(file) {
  try {
    const stat = await fs.promises.stat(file);
    if (stat.size === 0) return;
    const backup = `${file}.bak`;
    if (fs.existsSync(backup)) return;
    await fs.promises.copyFile(file, backup);
  } catch {
    // 备份失败不影响读取结果
  }
}

// 读取安装记录。
// 实现方法：只有「文件不存在」才视为空记录；JSON 损坏时先备份成 .bak 再按空记录处理；
// 其它错误（文件被杀毒软件占用、权限不足等瞬时故障）必须抛出，让当前操作失败。
// 不能把所有错误都当成空记录返回：调用方拿到空记录后会把"只剩当前这一个包"的状态写回磁盘，
// 其它 Mod 的安装记录会全部丢失，之后启停 / 卸载都找不到文件。
async function readState(profileDir) {
  let text;
  try {
    text = await fs.promises.readFile(stateFilePath(profileDir), 'utf8');
  } catch (error) {
    if (error && error.code === 'ENOENT') return { version: 1, mods: {} };
    throw new Error(`读取安装记录失败，已中止操作以免覆盖数据：${error.message}`);
  }

  try {
    const data = JSON.parse(text);
    if (data && typeof data === 'object' && data.mods && typeof data.mods === 'object' && !Array.isArray(data.mods)) {
      return data;
    }
  } catch {
    // 内容不是合法 JSON，走下面的损坏处理
  }

  await backupBrokenFile(stateFilePath(profileDir));
  return { version: 1, mods: {} };
}

function loaderInfoPath(profileDir) {
  return path.join(profileDir, '.ctr', 'loader.json');
}

async function readLoaderInfo(profileDir) {
  try {
    const data = JSON.parse(await fs.promises.readFile(loaderInfoPath(profileDir), 'utf8'));
    if (data && typeof data === 'object' && typeof data.version === 'string') return data;
  } catch {
    // 没有记录时按新版布局处理
  }
  return null;
}

async function writeLoaderInfo(profileDir, loaderId, version) {
  const file = loaderInfoPath(profileDir);
  await fs.promises.mkdir(path.dirname(file), { recursive: true });
  await fs.promises.writeFile(
    file,
    JSON.stringify({ loader: loaderId, version }, null, 2),
    'utf8'
  );
}

// MelonLoader 0.6 及更早版本不会扫描 Mods 子目录，必须平铺安装
function isLegacyMelonLoader(version) {
  const match = String(version || '').match(/^(\d+)\.(\d+)/);
  if (!match) return false;
  return Number(match[1]) === 0 && Number(match[2]) < 7;
}

// MelonLoader 0.7 起把核心 DLL 放进 MelonLoader/net6、MelonLoader/net35 等子目录，
// 0.6 及更早版本则把 MelonLoader.dll 直接放在 MelonLoader/ 根目录。
// 手动安装（没有 .ctr/loader.json）的 Profile 靠这个结构特征判断大版本。
function inferMelonLoaderVersion(profileDir) {
  const root = path.join(profileDir, 'MelonLoader');
  let entries = [];
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch {
    return null;
  }

  if (entries.some((entry) => entry.isFile() && /^melonloader\.dll$/i.test(entry.name))) {
    return '0.6.0';
  }
  if (
    entries.some(
      (entry) => entry.isDirectory() && /^(net6|net35|net472|netstandard)$/i.test(entry.name)
    )
  ) {
    return '0.7.0';
  }
  return null;
}

// 只有压缩包里确实包含该 Loader 的核心文件时才清理旧核心目录，避免误删
function loaderPackageHasCore(strippedNames, loaderId) {
  if (loaderId === 'melonloader') {
    return strippedNames.some((name) => /^melonloader\//i.test(name));
  }
  return strippedNames.some((name) => /^bepinex\/core\/bepinex\.(preloader|unity\.)/i.test(name));
}

// 升级 Loader 时先清掉旧核心目录：残留的旧版 DLL 与新版混在一起会导致注入失败。
// 但 BepInEx/core 并非 Loader 独占——汉化包之类普通 Mod 也会往里放 DLL，
// 所以只删除不属于其它包的文件，避免把它们的依赖一起清掉。
async function removeLoaderCoreDirs(profileDir, loaderId, state) {
  const targets = loaderId === 'melonloader' ? ['MelonLoader'] : ['BepInEx/core', 'doorstop_libs'];
  const keep = new Set();

  for (const record of Object.values((state && state.mods) || {})) {
    const files = Array.isArray(record.files) ? record.files : [];
    if (files.length === 0 || isLoaderPackageFiles(files)) continue;
    for (const file of files) {
      const lower = String(file).toLowerCase();
      if (targets.some((target) => lower.startsWith(`${target.toLowerCase()}/`))) {
        keep.add(lower);
      }
    }
  }

  for (const relative of targets) {
    const target = safeJoin(profileDir, relative);
    if (!target) continue;
    await removeFilesExcept(profileDir, target, keep);
  }
}

// 递归删除目录内未被其它包引用的文件，删空后的子目录一并移除
async function removeFilesExcept(profileDir, dir, keep) {
  let entries = [];
  try {
    entries = await fs.promises.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    const full = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      await removeFilesExcept(profileDir, full, keep);
      try {
        if ((await fs.promises.readdir(full)).length === 0) await fs.promises.rmdir(full);
      } catch {
        // 目录非空或被占用时保留
      }
      continue;
    }

    const relative = path.relative(profileDir, full).split(path.sep).join('/').toLowerCase();
    // 禁用中的文件以 .old 结尾，归属判断要用安装记录里的原始路径
    const normalized = relative.endsWith('.old') ? relative.slice(0, -4) : relative;
    if (keep.has(relative) || keep.has(normalized)) continue;

    try {
      await fs.promises.rm(full, { force: true });
    } catch {
      // 文件被占用时保留，本次安装仍会尽力覆盖
    }
  }
}

// 安装记录原子写：先写唯一临时文件再 rename 覆盖，进程被杀时不会留下半截 JSON；
// rename 被杀毒软件短暂占用时自动重试
async function writeState(profileDir, state) {
  await writeFileAtomic(stateFilePath(profileDir), JSON.stringify(state, null, 2));
}

function safeJoin(profileDir, relativePath) {
  const normalized = path.posix
    .normalize(String(relativePath).replace(/\\/g, '/'))
    .replace(/^\/+/, '');
  if (!normalized || normalized.startsWith('..') || normalized.includes('\u0000')) return null;
  const target = path.resolve(profileDir, ...normalized.split('/'));
  const root = path.resolve(profileDir);
  if (target !== root && !target.startsWith(root + path.sep)) return null;
  return target;
}

function removeFileSafe(file) {
  try {
    fs.rmSync(file, { force: true });
  } catch {
    // Ignore.
  }
}

// 异步删除单个文件：失败（文件被游戏占用等）时忽略，由调用方决定是否提示
async function removeQuiet(file) {
  try {
    await fs.promises.rm(file, { force: true });
  } catch {
    // Ignore.
  }
}

async function pathExists(target) {
  try {
    await fs.promises.access(target);
    return true;
  } catch {
    return false;
  }
}

// 批量删除文件。实现方法：固定并发数（16）在线程池里删除，不在主线程逐个 unlink——
// 卸载 / 更新一个几千个文件的 Mod 时，同步 rmSync 会把主进程卡住几百毫秒到几秒。
async function removeMany(files) {
  const list = files.filter(Boolean);
  const concurrency = Math.min(16, list.length);
  let cursor = 0;

  async function run() {
    for (;;) {
      const index = cursor;
      cursor += 1;
      if (index >= list.length) return;
      await removeQuiet(list[index]);
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => run()));
}

function packageFolderName(packageName) {
  return (
    String(packageName || 'package')
      .replace(/[\\/:*?"<>|]+/g, '-')
      .trim() || 'package'
  );
}

// Windows 文件系统不区分大小写，包名比较也必须保持一致
function samePackageName(left, right) {
  return String(left || '').toLowerCase() === String(right || '').toLowerCase();
}

const PACKAGE_SCAN_ROOTS = ['plugins', 'patchers', 'core', 'mods'];

function collectFilesRecursive(dir, result) {
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return result;
  }

  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectFilesRecursive(full, result);
    else if (entry.isFile()) result.push(full);
  }
  return result;
}

// 扫描磁盘上属于该包的目录（<loader 根>/<包名>/…）。
// 用于修复历史版本或外部迁移来的配置：它们只有 mods.yml，没有 .ctr/installed.json，
// 导致禁用/启用/卸载都找不到要操作的文件。
function scanPackageFiles(profileDir, packageName) {
  const folderName = packageFolderName(packageName);
  const files = [];
  const seen = new Set();
  const loaderIds = loaders.detectProfileLoaders(profileDir);

  for (const loaderId of loaderIds) {
    const loader = loaders.getLoader(loaderId);
    for (const key of PACKAGE_SCAN_ROOTS) {
      const root = loader.installPaths[key];
      if (!root) continue;
      const target = safeJoin(profileDir, `${root}/${folderName}`);
      if (!target || !fs.existsSync(target)) continue;

      for (const absolute of collectFilesRecursive(target, [])) {
        const relative = path.relative(profileDir, absolute).split(path.sep).join('/');
        // 记录里存原始路径，.old 只表示「当前被禁用」
        const normalized = relative.endsWith('.old') ? relative.slice(0, -4) : relative;
        if (!normalized || seen.has(normalized)) continue;
        seen.add(normalized);
        files.push(normalized);
      }
    }
  }

  return files;
}

// 加载器本体（BepInExPack / MelonLoader）不能参与启用/禁用，否则会把注入层改名。
// 只认加载器的标志性文件：翻译包之类自带 BepInEx/core/*.dll 的普通 Mod 不能被误判。
const LOADER_MARKERS = [
  /^bepinex\/core\/bepinex\.preloader\.dll$/i,
  /^bepinex\/core\/bepinex\.dll$/i,
  /^bepinex\/core\/bepinex\.unity\./i,
  /^melonloader\/melonloader\.dll$/i,
  /^melonloader\/net(6|35|472)\/melonloader\.dll$/i,
  /^(winhttp|version|dobby|doorstop)\.dll$/i
];

function isLoaderPackageFiles(files) {
  return files.some((file) => LOADER_MARKERS.some((pattern) => pattern.test(file)));
}

// 文件清单 = 安装记录 ∪ 磁盘扫描，两者取并集，避免记录缺失或路径漂移导致漏操作
function resolvePackageFiles(profileDir, packageName, state, scannedFiles) {
  const files = new Set();
  for (const record of Object.values((state && state.mods) || {})) {
    if (!samePackageName(record.packageName, packageName)) continue;
    for (const file of record.files || []) files.add(String(file));
  }
  const scanned = Array.isArray(scannedFiles)
    ? scannedFiles
    : scanPackageFiles(profileDir, packageName);
  for (const file of scanned) files.add(file);
  return [...files];
}

// 被其它包同时引用的路径：禁用/卸载时不能动，否则会破坏别的 Mod
function sharedFileKeys(state, packageName) {
  const keys = new Set();
  for (const record of Object.values((state && state.mods) || {})) {
    if (samePackageName(record.packageName, packageName)) continue;
    for (const file of record.files || []) keys.add(String(file).toLowerCase());
  }
  return keys;
}

// 统一的启用/禁用实现：失败时回滚已改名的文件
async function applyPackageEnabled(profileDir, packageName, enabled, state, scannedFiles) {
  const files = resolvePackageFiles(profileDir, packageName, state, scannedFiles);
  if (files.length === 0 || isLoaderPackageFiles(files)) return 0;

  const shared = sharedFileKeys(state, packageName);
  const actions = [];

  try {
    for (const relative of files) {
      const file = safeJoin(profileDir, relative);
      if (!file) continue;
      // 共享文件在禁用时保持现状，交给实际使用它的包决定
      if (!enabled && shared.has(String(relative).toLowerCase())) continue;
      const oldFile = `${file}.old`;
      const activeExists = await pathExists(file);
      const oldExists = await pathExists(oldFile);

      if (enabled) {
        if (oldExists && !activeExists) {
          await fs.promises.rename(oldFile, file);
          actions.push({ from: file, to: oldFile });
        } else if (oldExists) {
          // 两份都存在说明上次切换中断，保留正在加载的那份
          await removeQuiet(oldFile);
        }
      } else if (activeExists) {
        // 残留的 .old 会让重命名失败，结果就是「界面已禁用但文件还在加载」
        await removeQuiet(oldFile);
        await fs.promises.rename(file, oldFile);
        actions.push({ from: oldFile, to: file });
      }
    }
  } catch (error) {
    for (const action of actions.reverse()) {
      try {
        await fs.promises.rename(action.from, action.to);
      } catch {
        // Best effort rollback.
      }
    }
    throw new Error(`切换 Mod 状态失败：${error.message}`);
  }

  return actions.length;
}

/* ---------- 共享文件备份 ---------- */

const SHARED_BACKUP_DIR = '.ctr/shared';

function sharedBackupPath(profileDir, packageName, relative) {
  return safeJoin(
    profileDir,
    `${SHARED_BACKUP_DIR}/${packageFolderName(packageName)}/${relative}`
  );
}

// 新包要覆盖别人已在用的同名文件时，先把现有内容备份到该包名下，
// 这样卸载/更新该包时仍有原始文件副本可查。
// 返回可用于回滚的备份文件路径（没有备份时返回 null）。
async function backupOverwrittenFile(profileDir, relative, packageName, state) {
  const active = safeJoin(profileDir, relative);
  if (!active || !fs.existsSync(active)) return null;

  const lower = String(relative).toLowerCase();
  let owner = null;
  for (const record of Object.values(state.mods)) {
    if (samePackageName(record.packageName, packageName)) continue;
    if ((record.files || []).some((file) => String(file).toLowerCase() === lower)) {
      owner = record.packageName;
      break;
    }
  }
  if (!owner) return null;

  const backup = sharedBackupPath(profileDir, owner, relative);
  if (!backup) return null;
  if (fs.existsSync(backup)) return backup;

  try {
    await fs.promises.mkdir(path.dirname(backup), { recursive: true });
    await fs.promises.copyFile(active, backup);
    return backup;
  } catch {
    // 备份失败不影响安装
    return null;
  }
}

/* ---------- 启动扫描缓存 ---------- */

function repairCachePath(profileDir) {
  return path.join(profileDir, '.ctr', 'repair.json');
}

function fileStamp(file) {
  try {
    const stat = fs.statSync(file);
    return `${stat.size}:${stat.mtimeMs}`;
  } catch {
    return '';
  }
}

async function readRepairCache(profileDir) {
  try {
    return JSON.parse(await fs.promises.readFile(repairCachePath(profileDir), 'utf8'));
  } catch {
    return null;
  }
}

async function writeRepairCache(profileDir, data) {
  try {
    const file = repairCachePath(profileDir);
    await fs.promises.mkdir(path.dirname(file), { recursive: true });
    await fs.promises.writeFile(file, JSON.stringify(data), 'utf8');
  } catch {
    // 缓存写入失败不影响启动
  }
}

async function writePackageMeta(folderAbs, meta, iconBuffer) {
  let changed = false;

  // 更新 Mod 时要覆盖旧版本的 manifest/icon，否则 LethalConfig 仍显示旧版本号
  const iconTarget = path.join(folderAbs, 'icon.png');
  if (iconBuffer) {
    let current = null;
    try {
      current = await fs.promises.readFile(iconTarget);
    } catch {
      current = null;
    }
    if (!current || !current.equals(iconBuffer)) {
      await fs.promises.writeFile(iconTarget, iconBuffer);
      changed = true;
    }
  }

  const manifestTarget = path.join(folderAbs, 'manifest.json');
  if (meta) {
    const text = JSON.stringify(meta, null, 2);
    let current = null;
    try {
      current = await fs.promises.readFile(manifestTarget, 'utf8');
    } catch {
      current = null;
    }
    if (current !== text) {
      await fs.promises.writeFile(manifestTarget, text, 'utf8');
      changed = true;
    }
  }

  return changed;
}

function findCachedIcon(profileDir, packageName, version) {
  const dir = path.join(profileDir, '.ctr', 'icons');
  const safeName = String(packageName || '').replace(/[^a-z0-9._-]+/gi, '-');
  const target = `${safeName}-${version}`.toLowerCase();

  let entries = [];
  try {
    entries = fs.readdirSync(dir);
  } catch {
    return null;
  }

  const match = entries.find((name) => name.replace(/\.[^.]+$/, '').toLowerCase() === target);
  return match ? path.join(dir, match) : null;
}

// 把旧安装记录里的路径迁移到 <BepInEx>/plugins/<PackageFullName>/ 布局，
// 这样 BepInEx 能扫到 DLL，LethalConfig 也能在 DLL 所在目录找到 icon.png / manifest.json。
function relocateToPackage(relative, folderName) {
  const name = String(relative || '').replace(/\\/g, '/');
  const pluginPrefix = 'BepInEx/plugins/';
  const patcherPrefix = 'BepInEx/patchers/';

  if (/^bepinex\/plugins\//i.test(name)) {
    const rest = name.slice(pluginPrefix.length);
    if (!rest || rest.toLowerCase().startsWith(`${folderName.toLowerCase()}/`)) return null;
    return `${pluginPrefix}${folderName}/${rest}`;
  }

  if (/^bepinex\/patchers\//i.test(name)) {
    const rest = name.slice(patcherPrefix.length);
    if (!rest || rest.toLowerCase().startsWith(`${folderName.toLowerCase()}/`)) return null;
    return `${patcherPrefix}${folderName}/${rest}`;
  }

  if (/^bepinex\//i.test(name)) return null;
  // 注入 DLL / Doorstop 配置属于加载器本体，不能被挪进插件目录
  if (
    /^(winhttp\.dll|version\.dll|dobby\.dll|doorstop\.dll|doorstop_config\.ini|\.doorstop_version)$/i.test(
      name
    )
  ) {
    return null;
  }
  if (/^doorstop_libs\//i.test(name)) return null;

  return `${pluginPrefix}${folderName}/${name}`;
}

// 旧版扁平安装路径迁移（只对 BepInEx）：把文件挪进 <BepInEx/plugins>/<包名>/ 布局
async function relocateLegacyLayout(profileDir, state, modsByKey) {
  let changed = false;

  for (const record of Object.values(state.mods)) {
    const folderName = packageFolderName(record.packageName);
    const nextFiles = [];

    for (const relative of record.files || []) {
      const relocated = relocateToPackage(relative, folderName);
      if (!relocated) {
        nextFiles.push(relative);
        continue;
      }

      const from = safeJoin(profileDir, relative);
      const to = safeJoin(profileDir, relocated);
      if (!from || !to) {
        nextFiles.push(relative);
        continue;
      }

      const oldFrom = `${from}.old`;
      const oldTo = `${to}.old`;
      const hasActive = fs.existsSync(from);
      const hasDisabled = fs.existsSync(oldFrom);
      if (!hasActive && !hasDisabled) {
        nextFiles.push(relative);
        continue;
      }

      await fs.promises.mkdir(path.dirname(to), { recursive: true });

      if (hasActive) {
        if (fs.existsSync(to)) removeFileSafe(from);
        else fs.renameSync(from, to);
      }
      if (hasDisabled) {
        if (fs.existsSync(oldTo)) removeFileSafe(oldFrom);
        else fs.renameSync(oldFrom, oldTo);
      }

      nextFiles.push(relocated);
      changed = true;
    }

    record.files = nextFiles;
  }

  for (const record of Object.values(state.mods)) {
    const folderAbs = safeJoin(
      profileDir,
      `BepInEx/plugins/${packageFolderName(record.packageName)}`
    );
    if (!folderAbs || !fs.existsSync(folderAbs)) continue;

    const entry = modsByKey.get(String(record.packageName || '').toLowerCase()) || null;
    // 禁用中的包不要重写 icon/manifest：写完又会被启停逻辑改回 .old，造成每次启动都写盘
    if (entry && entry.enabled === false) continue;

    const iconPath = findCachedIcon(profileDir, record.packageName, record.version);
    let iconBuffer = null;
    if (iconPath) {
      try {
        iconBuffer = await fs.promises.readFile(iconPath);
      } catch {
        iconBuffer = null;
      }
    }

    const meta = entry
      ? {
          name: String(entry.displayName || entry.name || record.packageName),
          version_number: String(record.version || profiles.versionToString(entry.versionNumber)),
          website_url: String(entry.websiteUrl || ''),
          description: String(entry.description || ''),
          dependencies: Array.isArray(entry.dependencies) ? entry.dependencies : []
        }
      : null;

    if (await writePackageMeta(folderAbs, meta, iconBuffer)) changed = true;
  }

  return changed;
}

// 启动时修复 Profile：补齐文件清单，并让 mods.yml 的 enabled 与磁盘 .old 状态一致。
// 用 mods.yml / installed.json 的「大小+mtime」做缓存键，没变就跳过整轮扫描。
async function repairProfile(game, profileId, options) {
  const profileDir = profiles.getProfileDir(game, profileId);
  // 修复会扫描磁盘、重命名 .old 并重写状态文件，必须与安装/启停串行
  return withProfileLock(profileDir, () => repairProfileLocked(profileDir, options));
}

async function repairProfileLocked(profileDir, options) {
  const force = Boolean(options && options.force);
  const modsFile = path.join(profileDir, 'mods.yml');
  const modsStamp = fileStamp(modsFile);
  const stateStamp = fileStamp(stateFilePath(profileDir));

  if (!force) {
    const cache = await readRepairCache(profileDir);
    if (cache && cache.mods === modsStamp && cache.state === stateStamp) {
      return { skipped: true, changed: false, recordsRepaired: 0, toggled: 0 };
    }
  }

  const profileLoader = loaders.detectProfileLoader(profileDir);
  const state = await readState(profileDir);
  const modEntries = profiles.readModsYml(profileDir);
  const modsByKey = new Map(
    modEntries.map((entry) => [String(entry.name || '').toLowerCase(), entry])
  );

  let changed = false;
  if (profileLoader === 'bepinex') {
    if (await relocateLegacyLayout(profileDir, state, modsByKey)) changed = true;
  }

  // 每个包只扫一次盘，两轮循环（补记录 + 对齐启停）共用结果
  const scans = new Map();
  for (const entry of modEntries) {
    const name = String(entry.name || '');
    if (!name) continue;
    scans.set(name, scanPackageFiles(profileDir, name));
  }

  // 用磁盘扫描补全缺失的文件清单：历史版本或外部迁移的配置只有 mods.yml，
  // 没有 .ctr/installed.json，导致禁用/启用/卸载都找不到要操作的文件。
  let recordsRepaired = 0;
  for (const entry of modEntries) {
    const name = String(entry.name || '');
    if (!name) continue;

    const scanned = scans.get(name) || [];
    if (scanned.length === 0) continue;

    const records = Object.values(state.mods).filter((record) =>
      samePackageName(record.packageName, name)
    );
    const known = new Set();
    for (const record of records) {
      for (const file of record.files || []) known.add(String(file));
    }
    const missing = scanned.filter((file) => !known.has(file));
    if (records.length > 0 && missing.length === 0) continue;

    const version = profiles.versionToString(entry.versionNumber) || '0.0.0';
    if (records.length === 0) {
      state.mods[`${name}-${version}`] = {
        packageName: name,
        version,
        loader: profileLoader,
        files: scanned,
        installedAt: Number(entry.installedAtTime) || Date.now()
      };
    } else {
      records[0].files = [...new Set([...(records[0].files || []), ...missing])];
    }
    recordsRepaired += 1;
    changed = true;
  }

  // enabled 与磁盘 .old 对齐，修复「界面显示已禁用但文件仍在加载」
  let toggled = 0;
  for (const entry of modEntries) {
    const name = String(entry.name || '');
    if (!name) continue;
    try {
      const count = await applyPackageEnabled(
        profileDir,
        name,
        entry.enabled !== false,
        state,
        scans.get(name) || []
      );
      if (count > 0) toggled += 1;
    } catch {
      // 单个包失败不影响其它包
    }
  }

  if (changed) await writeState(profileDir, state);

  // 写入后再取 state 的戳，避免缓存一写就失效
  await writeRepairCache(profileDir, {
    mods: fileStamp(modsFile),
    state: fileStamp(stateFilePath(profileDir)),
    at: Date.now()
  });

  return { skipped: false, changed: changed || toggled > 0, recordsRepaired, toggled };
}

async function removeInstalledPackage(profileDir, packageName) {
  const mods = profiles.readModsYml(profileDir);
  const state = await readState(profileDir);
  const loaderIds = new Set();
  let stateChanged = false;

  // 被其它包同时引用的文件不能删，否则会把别人的 Mod 弄坏
  const shared = sharedFileKeys(state, packageName);
  const files = resolvePackageFiles(profileDir, packageName, state);

  const removals = [];
  for (const relative of files) {
    if (shared.has(String(relative).toLowerCase())) continue;
    const file = safeJoin(profileDir, relative);
    if (!file) continue;
    removals.push(file, `${file}.old`);
  }
  await removeMany(removals);

  for (const [key, value] of Object.entries(state.mods)) {
    if (!samePackageName(value.packageName, packageName)) continue;
    if (value.loader) loaderIds.add(value.loader);
    delete state.mods[key];
    stateChanged = true;
  }

  const filtered = mods.filter((entry) => !samePackageName(entry.name, packageName));
  if (filtered.length !== mods.length) await profiles.writeModsYml(profileDir, filtered);
  if (stateChanged) await writeState(profileDir, state);

  // 每个包独占 Mod 目录下的一个子目录，连同 icon.png / manifest.json 一起清掉。
  if (loaderIds.size === 0) loaderIds.add(loaders.detectProfileLoader(profileDir));
  const folderName = packageFolderName(packageName);
  for (const loaderId of loaderIds) {
    const loader = loaders.getLoader(loaderId);
    const roots = new Set(
      [
        loader.installPaths.plugins,
        loader.installPaths.patchers,
        loader.installPaths.mods,
        // BepInEx 的 core 目录也可能被包占用（例如翻译包自带的 core DLL），一并清理
        loaderId === 'bepinex' ? loader.installPaths.core : null
      ].filter(Boolean)
    );
    for (const root of roots) {
      const dir = safeJoin(profileDir, `${root}/${folderName}`);
      if (!dir) continue;
      // 目录里有被其它包共享的文件时，保留目录，交给上面的逐文件逻辑
      const prefix = `${root}/${folderName}/`.toLowerCase();
      if ([...shared].some((file) => file.startsWith(prefix))) continue;
      try {
        await fs.promises.rm(dir, { recursive: true, force: true });
      } catch {
        // Ignore.
      }
    }
  }

  // 更新与卸载共用这个函数：旧版本的图标缓存、该包留下的「共享文件备份」都已失效，一并清掉。
  // 不清理的话每更新一次就多一个 <包>-<旧版本>.png，.ctr/shared 里也会一直留着已卸载包的旧文件。
  removeModIcons(profileDir, packageName);
  const sharedDir = safeJoin(profileDir, `${SHARED_BACKUP_DIR}/${folderName}`);
  if (sharedDir) {
    try {
      await fs.promises.rm(sharedDir, { recursive: true, force: true });
    } catch {
      // 目录被占用时下次再清
    }
  }
}

/* ---------- 更新回滚快照 ---------- */

// 更新流程是「先删旧版本 → 再解压新版本」，解压失败时旧版本已被删除。
// 这里在删除前把旧版本的文件与安装记录各留一份快照，解压失败时整体还原，
// 避免用户更新失败后连旧版本都不见了。
const UPDATE_BACKUP_DIR = '.ctr/update-backup';

// 快照存放到 .ctr 下（不参与安装记录、导出与游戏目录同步）
function updateBackupRelativeDir(packageName) {
  return `${UPDATE_BACKUP_DIR}/${packageFolderName(packageName)}`;
}

async function snapshotInstalledPackage(profileDir, packageName) {
  const state = await readState(profileDir);
  const mods = profiles.readModsYml(profileDir);
  const shared = sharedFileKeys(state, packageName);

  const records = Object.entries(state.mods || {}).filter(([, value]) =>
    samePackageName(value && value.packageName, packageName)
  );
  const modEntries = mods.filter((entry) => samePackageName(entry && entry.name, packageName));

  // 与 removeInstalledPackage 保持一致：被其它包共享的文件不会被删除，也就不需要备份
  const files = [];
  for (const relative of resolvePackageFiles(profileDir, packageName, state)) {
    if (shared.has(String(relative).toLowerCase())) continue;
    if (!safeJoin(profileDir, relative)) continue;
    files.push(relative);
  }

  if (files.length === 0 && records.length === 0 && modEntries.length === 0) return null;

  const relativeDir = updateBackupRelativeDir(packageName);
  const snapshot = { profileDir, relativeDir, files, records, modEntries };

  // 同一个包的旧快照（上次崩溃留下的）先清掉，目录保持固定，不会无限堆积
  const existing = safeJoin(profileDir, relativeDir);
  if (existing) await fs.promises.rm(existing, { recursive: true, force: true });

  let copied = 0;
  for (const relative of files) {
    const source = safeJoin(profileDir, relative);
    const target = safeJoin(profileDir, `${relativeDir}/files/${relative}`);
    if (!source || !target) continue;
    try {
      await fs.promises.mkdir(path.dirname(target), { recursive: true });
      await fs.promises.copyFile(source, target);
      copied += 1;
    } catch {
      // 备份失败时跳过该文件：能救回多少算多少，不阻塞更新流程
    }
  }

  // 一个文件都没备份成功、记录也为空时，快照没有意义
  if (copied === 0 && records.length === 0 && modEntries.length === 0) return null;
  return snapshot;
}

async function restoreInstalledPackage(snapshot) {
  if (!snapshot) return;
  const { profileDir, relativeDir } = snapshot;

  // 先还原文件：解压失败时这些文件已被删除，解压中途写入的同名文件也一并被旧版本覆盖回去
  for (const relative of snapshot.files) {
    const source = safeJoin(profileDir, `${relativeDir}/files/${relative}`);
    const target = safeJoin(profileDir, relative);
    if (!source || !target || !(await pathExists(source))) continue;
    try {
      await fs.promises.mkdir(path.dirname(target), { recursive: true });
      await fs.promises.copyFile(source, target);
    } catch {
      // 单个文件还原失败不中断，尽量多救回一些
    }
  }

  // 再补回安装记录：只填补缺失的键，不覆盖期间新写入的记录
  try {
    const state = await readState(profileDir);
    let changed = false;
    for (const [key, value] of snapshot.records) {
      if (!state.mods[key]) {
        state.mods[key] = value;
        changed = true;
      }
    }
    if (changed) await writeState(profileDir, state);

    const mods = profiles.readModsYml(profileDir);
    const missing = snapshot.modEntries.filter(
      (entry) => !mods.some((item) => samePackageName(item && item.name, entry.name))
    );
    if (missing.length > 0) await profiles.writeModsYml(profileDir, [...mods, ...missing]);
  } catch {
    // 记录还原失败不影响已救回的文件，用户可以重新安装或靠启动修复补齐
  }

  await discardInstalledPackageSnapshot(snapshot);
}

async function discardInstalledPackageSnapshot(snapshot) {
  if (!snapshot) return;
  const dir = safeJoin(snapshot.profileDir, snapshot.relativeDir);
  if (!dir) return;
  try {
    await fs.promises.rm(dir, { recursive: true, force: true });
  } catch {
    // 目录被占用时留到下次更新再清
  }
}

function normalizeConfigKey(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

function pruneEmptyDirs(dir, root) {
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (entry.isDirectory()) pruneEmptyDirs(path.join(dir, entry.name), root);
  }

  if (dir === root) return;
  try {
    if (fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
  } catch {
    // Ignore.
  }
}

function removeModConfigs(root, candidates) {
  const keys = new Set();
  for (const value of candidates) {
    const key = normalizeConfigKey(value);
    if (key.length < 3) continue;
    keys.add(key);
  }
  if (keys.size === 0) return 0;

  // 只做归一化后的完全相等匹配：后缀匹配会把 MyLethalLib.cfg 这类其它 Mod 的配置误删
  const matches = (name, segments) =>
    keys.has(name) || segments.some((segment) => keys.has(normalizeConfigKey(segment)));

  let removed = 0;

  const walk = (dir) => {
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }

    const relativeDir = path.relative(root, dir);
    const segments = relativeDir ? relativeDir.split(path.sep).filter(Boolean) : [];

    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (!/\.cfg$/i.test(entry.name)) continue;

      const base = normalizeConfigKey(path.basename(entry.name, path.extname(entry.name)));
      if (!matches(base, segments)) continue;

      removeFileSafe(full);
      if (!fs.existsSync(full)) removed += 1;
    }
  };

  walk(root);
  pruneEmptyDirs(root, root);
  return removed;
}

// 图标文件名是 <包名>-<版本>.<扩展名>，包名本身可以带连字符，
// 所以不能只按前缀判断：Foo-Bar 与 Foo-Bar-2 是两个不同的包，后者的图标后缀是「2-1.0.0」。
// 实现方法：后缀必须以数字开头（像版本号），并且里面不能再出现「-<纯版本号>」结构（那是更长的包名）。
function isIconOfPackage(base, prefix) {
  if (base === prefix) return true;
  if (!base.startsWith(`${prefix}-`)) return false;
  const suffix = base.slice(prefix.length + 1);
  if (!/^\d/.test(suffix)) return false;
  return !/-\d+(?:\.\d+){0,3}$/.test(suffix);
}

function removeModIcons(profileDir, packageName) {
  const dir = path.join(profileDir, '.ctr', 'icons');
  const prefix = String(packageName || '')
    .replace(/[^a-z0-9._-]+/gi, '-')
    .toLowerCase();
  if (!prefix) return;

  let entries = [];
  try {
    entries = fs.readdirSync(dir);
  } catch {
    return;
  }

  for (const name of entries) {
    const base = name.replace(/\.[^.]+$/, '').toLowerCase();
    if (!isIconOfPackage(base, prefix)) continue;
    removeFileSafe(path.join(dir, name));
  }
}

function findInstalledEntry(profileDir, packageName) {
  const target = String(packageName || '').toLowerCase();
  return (
    profiles
      .readModsYml(profileDir)
      .find((entry) => String(entry.name || '').toLowerCase() === target) || null
  );
}

function normalizeEntryName(name) {
  return String(name || '')
    .replace(/\\/g, '/')
    .replace(/^\/+/, '');
}

function findArchiveEntry(entries, predicate) {
  return entries.find((entry) => predicate(normalizeEntryName(entry.name))) || null;
}

async function readZipManifest(zip) {
  const entries = zip.fileEntries;
  const manifestEntry =
    findArchiveEntry(entries, (name) => name.toLowerCase() === 'manifest.json') ||
    findArchiveEntry(entries, (name) => /^[^/]+\/manifest\.json$/i.test(name));
  if (!manifestEntry) return {};

  try {
    return JSON.parse(await zip.readText(manifestEntry));
  } catch {
    return {};
  }
}

// 解压失败时回滚本次写入：被覆盖的文件从备份恢复，新建的文件删除。
// 这样磁盘不会留下「有文件、无记录」的孤儿，重试时可以干净重装。
// 写到一半失败的那个文件不用处理：zipArchive 先写 <目标>.ctr-part 再 rename，
// 失败时目标位置仍是原来的内容（或原本就不存在），不会出现半截文件。
async function rollbackWrittenFiles(written) {
  for (const item of [...written].reverse()) {
    try {
      if (item.backup) {
        await fs.promises.mkdir(path.dirname(item.target), { recursive: true });
        await fs.promises.copyFile(item.backup, item.target);
      } else if (!item.existed) {
        await fs.promises.rm(item.target, { force: true });
      }
    } catch {
      // 回滚尽力而为，失败的文件留给「未跟踪文件」扫描兜底
    }
  }
}

// 解压一个压缩包到配置目录。
// 实现方法（三段式，取代原来「读一个条目 → 立即写盘」的同步循环）：
// 1) 纯计算阶段：遍历中央目录，按 installRules 算出每个条目的目标路径，并做数量 / 体积上限检查；
// 2) 准备阶段：对会被覆盖的共享文件做备份、记录目标是否已存在（回滚依据）；
// 3) 流式写入：zipArchive 用「文件只读流 → zlib 解压流 → 写入流」逐条解压，
//    内存占用只与单个分块有关；每写完一个文件登记到 written 并上报进度；
//    任一条失败就逆序回滚，取消信号（hooks.signal）在每个条目开始前检查。
// 落盘完成后才在 Profile 锁内合并安装记录与 mods.yml，保证记录与磁盘一致。
async function unpackZip(zip, profileDir, item, game, overrides = null, hooks = {}) {
  const { signal, onProgress } = hooks;
  const packageName = overrides && overrides.packageName ? overrides.packageName : item.packageName;
  const authorName =
    overrides && overrides.authorName ? overrides.authorName : item.namespace;
  // 目录条目在写入时按需创建，这里只处理文件
  const entries = zip.fileEntries;
  if (entries.length === 0) throw new Error('压缩包为空');

  const manifest = await readZipManifest(zip);

  const isRootMeta = (name) => {
    if (name.includes('/')) return false;
    const lower = name.toLowerCase();
    return ROOT_DOCS.has(lower) || lower === 'manifest.json' || /^icon\.(png|jpe?g)$/i.test(lower);
  };

  // 用于识别单层包装目录，根目录的文档/元数据不参与判断
  const structureNames = entries
    .map((entry) => normalizeEntryName(entry.name))
    .filter((name) => !isRootMeta(name));

  const roots = new Set(structureNames.map((name) => name.split('/')[0]));
  let wrapper = null;
  if (roots.size === 1) {
    const root = [...roots][0];
    const isDirectory = structureNames.some((name) => name.startsWith(`${root}/`));
    if (root && isDirectory && !PROTECTED_ROOTS.has(root.toLowerCase())) wrapper = root;
  }

  const stripWrapper = (name) =>
    wrapper && name.startsWith(`${wrapper}/`) ? name.slice(wrapper.length + 1) : name;

  // 先按 Profile 当前 Loader 兜底，再看压缩包本身是不是某个 Loader 本体：
  // 往空配置里装 MelonLoader 时 Profile 还没装任何 Loader，必须以包内容为准。
  const strippedNames = structureNames.map(stripWrapper);
  const profileLoaderId = loaders.detectProfileLoader(profileDir);
  const loaderId = loaders.detectPackageLoader(strippedNames, profileLoaderId);
  const loader = loaders.getLoader(loaderId);
  // 加载器包必须保持原结构（BepInEx/core、MelonLoader/、version.dll 等），
  // 其余包裹进对应 Loader 的 Mod 目录。
  const isLoaderPackage = loader.isLoaderPackage(strippedNames);

  const pluginPrefix = `${loader.installPaths.plugins}/`;
  const modsPrefix = loader.installPaths.mods ? `${loader.installPaths.mods}/` : pluginPrefix;
  const folderName = packageFolderName(packageName);

  // MelonLoader 0.6 不扫描 Mods 子目录，只有 0.7+ 才支持按包名建子目录
  let loaderInfo = loaderId === 'melonloader' ? await readLoaderInfo(profileDir) : null;
  // 手动安装的 MelonLoader 没有 loader.json，按目录结构推断，避免把 0.6 当成 0.7 装错布局
  if (loaderId === 'melonloader' && !loaderInfo && !isLoaderPackage) {
    const inferred = inferMelonLoaderVersion(profileDir);
    if (inferred) {
      loaderInfo = { loader: 'melonloader', version: inferred };
      try {
        await writeLoaderInfo(profileDir, 'melonloader', inferred);
      } catch {
        // 写入失败不影响本次安装布局
      }
    }
  }
  const legacyMelonLayout = Boolean(
    loaderId === 'melonloader' &&
      loaderInfo &&
      loaderInfo.loader === 'melonloader' &&
      isLegacyMelonLoader(loaderInfo.version)
  );

  // 只用于备份归属判断和核心目录清理的快照；真正的安装记录在锁内重新读取后合并写入
  const stateSnapshot = await readState(profileDir);

  // 安装 Loader 本体前清掉旧核心目录，避免新旧版本文件混杂导致注入失败
  if (isLoaderPackage && loaderPackageHasCore(strippedNames, loaderId)) {
    await removeLoaderCoreDirs(profileDir, loaderId, stateSnapshot);
  }

  // 解压前先做体量检查，避免 zip 炸弹把磁盘撑爆或拖死进程。
  // 尺寸来自中央目录；解压时 zipArchive 还会校验实际输出字节数与声明一致，声明造假会直接报错
  if (entries.length > MAX_UNPACK_ENTRIES) {
    throw new Error('压缩包文件数量异常，已中止安装');
  }

  if (signal && signal.aborted) throw new ZipAbortError();

  // 第一阶段（纯计算）：算出每个条目的目标路径，不触碰磁盘
  const plan = [];
  let unpackedBytes = 0;

  for (const entry of entries) {
    let relative = normalizeEntryName(entry.name);
    if (wrapper) {
      if (!relative.startsWith(`${wrapper}/`)) continue;
      relative = relative.slice(wrapper.length + 1);
    }
    if (!relative) continue;

    const parts = relative.split('/');
    if (parts.some((part) => part === '..' || part === '')) continue;

    // 根目录的 README/LICENSE 之类不需要进游戏目录
    if (!relative.includes('/') && ROOT_DOCS.has(relative.toLowerCase())) continue;

    // 加载器包不往 Profile 根目录塞 manifest/icon，避免覆盖
    if (
      isLoaderPackage &&
      !relative.includes('/') &&
      (relative.toLowerCase() === 'manifest.json' || /^icon\.(png|jpe?g)$/i.test(relative))
    ) {
      continue;
    }

    // 压缩包里的符号链接不解压（Windows 上创建链接需要特权，Mod 也不应该依赖它）
    if (entry.symlink) continue;

    // 路径路由交给 installRules：每种加载器一个策略，便于后续扩展
    const target = isLoaderPackage
      ? relative
      : installRules.resolveTarget({
          game,
          loaderId,
          relative,
          folderName,
          legacyMelonLayout,
          paths: loader.installPaths
        });

    const absolute = safeJoin(profileDir, target);
    if (!absolute) continue;

    unpackedBytes += entry.size;
    if (unpackedBytes > MAX_UNPACK_TOTAL_BYTES) {
      throw new Error('压缩包解压后体积异常，已中止安装');
    }

    // target 存绝对路径（写盘用），relative 存配置内的相对路径（安装记录用，必须与平台无关）
    plan.push({ entry, target: absolute, relative: target });
  }

  if (plan.length === 0) throw new Error('压缩包中没有可安装的文件');

  // 第二阶段（写盘前）：备份会被覆盖的共享文件，记录目标是否已存在
  for (const planned of plan) {
    // 覆盖别人也在用的同名文件时先备份，冲突解决时可以「以某包为准」恢复
    planned.backup = await backupOverwrittenFile(
      profileDir,
      planned.relative,
      packageName,
      stateSnapshot
    );
    planned.existed = await pathExists(planned.target);
  }

  // 第三阶段（流式写入）：每写完一个文件登记到 written，失败时逆序回滚
  const written = [];
  const files = [];

  try {
    await zip.extract(plan, {
      signal,
      beforeEntry: hooks.beforeEntry,
      onWritten: async (done) => {
        written.push(done);
        files.push(done.relative);
        if (onProgress) onProgress(files.length / plan.length);
      }
    });
  } catch (error) {
    await rollbackWrittenFiles(written);
    throw error;
  }

  const iconEntry =
    findArchiveEntry(entries, (name) => /^icon\.(png|jpe?g)$/i.test(name)) ||
    findArchiveEntry(entries, (name) => /^[^/]+\/icon\.(png|jpe?g)$/i.test(name));

  let iconBuffer = null;
  let iconPath = null;
  if (iconEntry) {
    // 图标只是展示用：读取 / 写入失败不应让整个安装失败
    try {
      iconBuffer = await zip.readBuffer(iconEntry, MAX_ICON_BYTES);
      const safeName = packageName.replace(/[^a-z0-9._-]+/gi, '-');
      const extension = path.extname(normalizeEntryName(iconEntry.name)) || '.png';
      const iconsDir = path.join(profileDir, '.ctr', 'icons');
      const resolvedVersion = String(
        (overrides && overrides.version) || manifest.version_number || item.version
      );
      const target = path.join(iconsDir, `${safeName}-${resolvedVersion}${extension}`);
      await writeFileAtomic(target, iconBuffer);
      iconPath = target.replace(/\\/g, '/');
    } catch {
      iconBuffer = null;
      iconPath = null;
    }
  }

  const displayName = String(
    (overrides && overrides.displayName) || manifest.name || item.name || packageName
  );
  const version = String(
    (overrides && overrides.version) || manifest.version_number || item.version
  );

  // 记录 Loader 版本，后续安装 Mod 时据此选择 0.6（平铺）/ 0.7+（子目录）布局
  if (isLoaderPackage) {
    await writeLoaderInfo(profileDir, loaderId, version);
  }
  const dependencies =
    Array.isArray(manifest.dependencies) && manifest.dependencies.length > 0
      ? manifest.dependencies.filter((dep) => typeof dep === 'string')
      : [];

  let websiteUrl = null;
  if (overrides && 'websiteUrl' in overrides) {
    websiteUrl = overrides.websiteUrl;
  } else if (typeof manifest.website_url === 'string' && manifest.website_url) {
    websiteUrl = manifest.website_url;
  } else {
    websiteUrl = `https://thunderstore.io/c/${game}/p/${authorName}/${item.name}/`;
  }

  const entry = {
    manifestVersion: 1,
    name: packageName,
    authorName,
    websiteUrl,
    displayName,
    description: String(manifest.description || ''),
    gameVersion: '0',
    networkMode: 'both',
    packageType: 'other',
    installMode: 'managed',
    installedAtTime: Date.now(),
    loaders: [loaderId],
    dependencies,
    incompatibilities: [],
    optionalDependencies: [],
    versionNumber: parseVersionNumber(version),
    enabled: true,
    icon: iconPath
  };

  // 记录写入放在 Profile 锁内：解压期间用户可能启停或卸载了别的 Mod，
  // 这里重新读取最新状态再合并，避免用旧快照覆盖对方的变更
  await withProfileLock(profileDir, async () => {
    const fresh = await readState(profileDir);
    for (const [stateKey, record] of Object.entries(fresh.mods || {})) {
      if (samePackageName(record.packageName, packageName)) delete fresh.mods[stateKey];
    }
    fresh.mods[`${packageName}-${version}`] = {
      packageName,
      version,
      loader: loaderId,
      files,
      installedAt: Date.now()
    };
    await writeState(profileDir, fresh);

    const mods = profiles
      .readModsYml(profileDir)
      .filter((existing) => !samePackageName(existing.name, packageName));
    mods.push(entry);
    await profiles.writeModsYml(profileDir, mods);
  });

  // 把 icon.png / manifest.json 放进 Mod 目录，LethalConfig 会从 DLL 所在目录向上找这两个文件。
  const modFolder =
    loaderId === 'melonloader' ? `${modsPrefix}${folderName}` : `${pluginPrefix}${folderName}`;
  const hasPluginFiles = files.some((file) => file.startsWith(`${modFolder}/`));
  if (!isLoaderPackage && hasPluginFiles) {
    const folderAbs = safeJoin(profileDir, modFolder);
    if (folderAbs) {
      await fs.promises.mkdir(folderAbs, { recursive: true });
      await writePackageMeta(
        folderAbs,
        {
          name: displayName,
          version_number: version,
          website_url: websiteUrl || '',
          description: entry.description,
          dependencies
        },
        iconBuffer
      );
    }
  }

  return { manifest, entry, files, dependencies };
}

const DOWNLOAD_TIMEOUT_MS = 600000;
const DOWNLOAD_ATTEMPTS = 5;
// 单个子项里「下载」占总进度的 90%，解压/落盘占最后 10%
const STEP_DOWNLOAD_SHARE = 0.9;

function isRetryableDownloadError(error) {
  const message = String((error && error.message) || '');
  const match = message.match(/下载失败（(\d{3})）/);
  if (match) {
    const status = Number(match[1]);
    return status >= 500 || status === 408 || status === 429;
  }
  // 超时、连接中断之类都可以重试
  return true;
}

async function downloadTempDir() {
  const dir = path.join(os.tmpdir(), 'ctr-mod-downloads');
  await fs.promises.mkdir(dir, { recursive: true });
  return dir;
}

async function removeFileQuietly(filePath) {
  if (!filePath) return;
  try {
    await fs.promises.rm(filePath, { force: true });
  } catch {
    // 清理失败不影响安装流程
  }
}

function contentRangeTotal(header) {
  const match = String(header || '').match(/\/(\d+)\s*$/);
  return match ? Number(match[1]) : 0;
}

// 取消操作使用的错误：name/code 与 AbortError 一致，统一由 isAbortError() 识别
function cancelledError() {
  const error = new Error('已取消');
  error.name = 'AbortError';
  error.code = 'ABORT_ERR';
  return error;
}

// 只取消某个子项（.r2z 导入里的单个 Mod）时使用，标记后调用方跳过该项而不是中止整个任务
function stepCancelledError() {
  const error = cancelledError();
  error.stepCancelled = true;
  return error;
}

// 暂停门：下载按数据块、解压按文件条目检查。恢复时唤醒所有等待者；
// 取消（signal abort）会打断等待，让上层按取消流程清理临时文件。
function createPauseGate() {
  let paused = false;
  let waiters = [];
  const listeners = new Set();

  return {
    pause() {
      if (paused) return;
      paused = true;
      for (const listener of listeners) listener(true);
    },
    resume() {
      if (!paused) return;
      paused = false;
      for (const listener of listeners) listener(false);
      for (const resolve of waiters.splice(0)) resolve();
    },
    isPaused() {
      return paused;
    },
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async wait(signal) {
      if (!paused) return;
      if (signal && signal.aborted) throw cancelledError();

      await new Promise((resolve, reject) => {
        const done = () => {
          cleanup();
          resolve();
        };
        const onAbort = () => {
          cleanup();
          reject(cancelledError());
        };
        const cleanup = () => {
          const index = waiters.indexOf(done);
          if (index >= 0) waiters.splice(index, 1);
          if (signal) signal.removeEventListener('abort', onAbort);
        };

        waiters.push(done);
        if (signal) signal.addEventListener('abort', onAbort, { once: true });
      });

      if (signal && signal.aborted) throw cancelledError();
    }
  };
}

// 任务是否已被用户取消（主动取消标记，或中断类错误）
function isCancelled(task, error) {
  if (task && task.cancelRequested) return true;
  return isAbortError(error);
}

// 把「用户取消」和「下载超时」两个中断源合成一个信号。
// 实现方法：优先用 AbortSignal.any（Node 20.3+）；运行环境不支持时手动把两个信号桥接到一个控制器上。
function combineSignals(signals) {
  const list = (signals || []).filter(Boolean);
  if (list.length === 0) return undefined;
  if (list.length === 1) return list[0];
  if (typeof AbortSignal.any === 'function') return AbortSignal.any(list);

  const controller = new AbortController();
  for (const signal of list) {
    if (signal.aborted) {
      controller.abort(signal.reason);
      break;
    }
    signal.addEventListener('abort', () => controller.abort(signal.reason), { once: true });
  }
  return controller.signal;
}

// 下载到系统临时目录，直接流式写盘；失败重试时用 Range 断点续传。
// 返回临时文件路径，调用方解压完必须自行删除。
// signal 是用户取消信号：触发后不再重试，直接抛出取消错误。
// gate 是暂停门：暂停时暂停读取响应流，恢复后继续写同一个临时文件。
async function downloadZip(url, onProgress, signal, gate) {
  const tempFile = path.join(await downloadTempDir(), `${crypto.randomUUID()}.zip`);
  const timeoutSignal = AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS);
  let lastError = null;
  let downloadedBytes = 0;
  let totalBytes = 0;

  try {
    for (let attempt = 1; attempt <= DOWNLOAD_ATTEMPTS; attempt += 1) {
      try {
        if (signal && signal.aborted) throw cancelledError();
        if (gate) await gate.wait(signal);

        try {
          downloadedBytes = (await fs.promises.stat(tempFile)).size;
        } catch {
          downloadedBytes = 0;
        }

        const headers = { 'User-Agent': 'CtrModManager/0.1' };
        if (downloadedBytes > 0) headers.Range = `bytes=${downloadedBytes}-`;

        const response = await fetch(url, {
          redirect: 'follow',
          headers,
          signal: combineSignals([signal, timeoutSignal])
        });

        // 416 说明本地文件已经不小于服务器文件：下完了就直接用，否则清空重下
        if (response.status === 416) {
          const remoteTotal = contentRangeTotal(response.headers.get('content-range'));
          if (remoteTotal > 0 && downloadedBytes >= remoteTotal) {
            onProgress(downloadedBytes, remoteTotal);
            return tempFile;
          }

          await removeFileQuietly(tempFile);
          downloadedBytes = 0;
          totalBytes = 0;
          lastError = new Error('下载失败（416）');
          if (attempt >= DOWNLOAD_ATTEMPTS) break;
          await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
          continue;
        }

        if (!response.ok && response.status !== 206) {
          throw new Error(`下载失败（${response.status}）`);
        }

        if (response.status === 206) {
          const remoteTotal = contentRangeTotal(response.headers.get('content-range'));
          if (remoteTotal > 0) totalBytes = remoteTotal;
        } else {
          totalBytes = Number(response.headers.get('content-length')) || 0;
        }

        if (!response.body) throw new Error('响应体为空');

        // 服务器不支持 Range 时会返回 200，此时必须从头写，否则 ZIP 会损坏
        const append = response.status === 206 && downloadedBytes > 0;
        if (!append) {
          downloadedBytes = 0;
          await removeFileQuietly(tempFile);
        }

        const source = Readable.fromWeb(response.body);
        let lastUpdate = 0;
        source.on('data', (chunk) => {
          downloadedBytes += chunk.length;
          const now = Date.now();
          if (now - lastUpdate > 100) {
            lastUpdate = now;
            onProgress(downloadedBytes, totalBytes);
          }
        });

        // 暂停时直接暂停响应流，pipeline 会自然背压；恢复后从同一位置继续写盘
        const detachPause = gate
          ? gate.onChange((paused) => {
              if (paused) source.pause();
              else source.resume();
            })
          : null;
        if (gate && gate.isPaused()) source.pause();

        try {
          await pipeline(source, fs.createWriteStream(tempFile, { flags: append ? 'a' : 'w' }), {
            signal
          });
        } finally {
          if (detachPause) detachPause();
        }

        onProgress(downloadedBytes, totalBytes || downloadedBytes);
        return tempFile;
      } catch (error) {
        lastError = error;
        // 用户取消：不重试、不换错误类型，直接传出去
        if (signal && signal.aborted) throw cancelledError();
        if (attempt >= DOWNLOAD_ATTEMPTS || !isRetryableDownloadError(error)) break;
        // 保留当前进度，等下一次尝试续传；暂停期间不开始新的重试
        onProgress(downloadedBytes, totalBytes);
        await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
        if (gate) await gate.wait(signal);
      }
    }
  } catch (error) {
    await removeFileQuietly(tempFile);
    throw error;
  }

  await removeFileQuietly(tempFile);
  throw lastError || new Error('下载失败');
}

// 普通 Mod 的依赖默认装最新版：压缩包里写死的依赖版本经常已被作者下架。
// 只有拿不到社区清单时才退回清单声明的版本；任一侧下载 404 时再换另一个版本重试。
async function installDependency(task, parsed, seen, parentSignal) {
  const key = String(parsed.packageName || '').toLowerCase();
  if (!key || seen.has(key)) return;

  const latest = await resolveLatestPackage(task.game, parsed.packageName).catch(() => null);
  const primary = latest || parsed;

  try {
    await installPackage(task, primary, seen, false, parentSignal);
  } catch (error) {
    // 用户取消（整任务或父级子项）时不能换版本继续装
    if (error && (error.stepCancelled || isAbortError(error))) throw error;
    const message = String((error && error.message) || '');
    if (!message.includes('404')) throw error;
    const fallback = String(primary.version) === String(parsed.version) ? latest : parsed;
    if (!fallback || String(fallback.version) === String(primary.version)) throw error;
    await installPackage(task, fallback, seen, false, parentSignal);
  }
}

async function installPackage(task, item, seen, isRoot, parentSignal) {
  const key = String(item.packageName || '').toLowerCase();
  if (!key || seen.has(key)) return;
  seen.add(key);

  const step = ensureStep(task, item);
  // 排队时就已取消的子项：直接跳过，不产生任何下载或文件
  if (step.cancelRequested || step.status === 'cancelled') {
    step.cancelRequested = true;
    step.status = 'cancelled';
    step.error = null;
    step.operationProgress = 0;
    task.progress = computeProgress(task);
    emit(true);
    throw stepCancelledError();
  }

  const installedEntry = findInstalledEntry(task.profileDir, item.packageName);
  const installedVersion = installedEntry
    ? profiles.versionToString(installedEntry.versionNumber)
    : null;
  // 更新已禁用的 Mod 时保持禁用状态，不要因为重新解压而把它重新启用
  const wasDisabled = Boolean(installedEntry && installedEntry.enabled === false);

  // 已安装的依赖无需再次下载，避免把用户已更新的版本退回旧版。
  // 只有用户明确选择安装的根 Mod 才允许切换版本。
  if (installedEntry && (!isRoot || installedVersion === item.version)) {
    step.status = 'skipped';
    step.progress = 1;
    step.operationProgress = 1;
    task.currentLabel = `${item.name} ${installedVersion || item.version}`;
    emit(true);
    return;
  }

  step.status = 'downloading';
  step.progress = step.baseProgress || 0;
  step.operationProgress = 0;
  task.currentLabel = `${item.name} ${item.version}`;
  step.abort = new AbortController();
  // 子项自己的取消信号 + 任务取消 + 父级子项取消：取消父项时它依赖的下载也会一起停下
  const signal = combineSignals([
    task.abort ? task.abort.signal : null,
    step.abort.signal,
    parentSignal
  ]);
  emit(true);

  let tempFilePath = null;

  try {
    const url = item.downloadUrl || buildDownloadUrl(item);
    tempFilePath = await downloadZip(
      url,
      (downloaded, total) => {
        const ratio = total > 0 ? Math.min(1, downloaded / total) : step.operationProgress || 0;
        step.operationProgress = ratio;
        // 大进度条看的是总进度：下载只占该子项的 90%，剩余留给解压落盘
        const base = step.baseProgress || 0;
        step.progress = base + (1 - base) * ratio * STEP_DOWNLOAD_SHARE;
        task.progress = computeProgress(task);
        emit(false);
      },
      signal,
      task.pauseGate || null
    );

    // 只读中央目录（几十 KB 元数据），压缩数据留在磁盘上；
    // 解压时按条目建立管道流式读取，不再把整个压缩包读进内存
    const zip = await openZip(tempFilePath);
    try {
      const manifest = await readZipManifest(zip);
      const dependencies = Array.isArray(manifest.dependencies)
        ? manifest.dependencies.filter((dependency) => typeof dependency === 'string')
        : [];

      // 先装依赖再落盘：这样中途关闭管理器时，列表里不会出现「已安装但缺少依赖」的 Mod。
      for (const dependency of dependencies) {
        const parsed = parseDependency(dependency);
        if (!parsed) continue;
        if (step.cancelRequested) throw stepCancelledError();
        if (isCancelled(task)) throw cancelledError();
        if (task.pauseGate) await task.pauseGate.wait(signal);
        await installDependency(task, parsed, seen, signal);
      }

      if (step.cancelRequested) throw stepCancelledError();
      if (task.pauseGate) await task.pauseGate.wait(signal);

      // 删除旧版本前先留快照：解压失败时用它把旧版本整体还原，
      // 否则「先删后装」中途失败会让这个 Mod 直接消失
      const snapshot = await withProfileLock(task.profileDir, () =>
        snapshotInstalledPackage(task.profileDir, item.packageName)
      );

      // 删旧版本同样要在 Profile 锁内：此时可能有一个启停/卸载操作正在改同一份状态
      await withProfileLock(task.profileDir, () =>
        removeInstalledPackage(task.profileDir, item.packageName)
      );

      step.status = 'extracting';
      step.operationProgress = 0;
      const stepBase = step.baseProgress || 0;
      step.progress = stepBase + (1 - stepBase) * STEP_DOWNLOAD_SHARE;
      task.progress = computeProgress(task);
      emit(true);

      try {
        await unpackZip(zip, task.profileDir, item, task.game, null, {
          signal,
          beforeEntry: () => (task.pauseGate ? task.pauseGate.wait(signal) : Promise.resolve()),
          // 解压进度占该子项剩余的 10%，每写完一个文件刷新一次
          onProgress: (ratio) => {
            step.operationProgress = ratio;
            step.progress =
              stepBase + (1 - stepBase) * (STEP_DOWNLOAD_SHARE + (1 - STEP_DOWNLOAD_SHARE) * ratio);
            task.progress = computeProgress(task);
            emit(false);
          }
        });
      } catch (error) {
        // 解压 / 取消失败：把旧版本的文件与记录还原回去，保持更新前的可用状态
        await withProfileLock(task.profileDir, () => restoreInstalledPackage(snapshot));
        throw error;
      }

      // 新版本已完整落盘，旧版本的备份不再需要
      await discardInstalledPackageSnapshot(snapshot);
    } finally {
      // 关闭句柄后才能删除临时压缩包（Windows 上删除仍被打开的文件会失败）
      await zip.close();
    }

    if (wasDisabled) await disablePackage(task.profileDir, item.packageName);

    step.status = 'done';
    step.progress = 1;
    step.operationProgress = 1;
    task.progress = computeProgress(task);
    emit(true);
  } catch (error) {
    // 失败后要放开 seen，否则重试时这个包（以及它的依赖）会被直接跳过，装出缺依赖的残缺结果
    seen.delete(key);
    if (step.cancelRequested) {
      // 只取消当前子项：标记为已取消，由调用方跳过该 Mod，不影响任务里的其它 Mod
      step.status = 'cancelled';
      step.error = null;
      task.progress = computeProgress(task);
      emit(true);
      throw stepCancelledError();
    }
    if (isCancelled(task, error)) {
      // 任务被取消：不算错误，界面上显示「已取消」
      step.status = 'cancelled';
      step.error = null;
    } else if (isAbortError(error) && parentSignal && parentSignal.aborted) {
      // 父级子项被取消导致依赖中断：同样按已取消处理
      step.status = 'cancelled';
      step.error = null;
    } else {
      step.status = 'error';
      step.error = error.message || '安装失败';
      if (!task.error) task.error = step.error;
    }
    task.progress = computeProgress(task);
    emit(true);
    throw error;
  } finally {
    step.abort = null;
    await removeFileQuietly(tempFilePath);
  }
}

// 任务开始执行前重新解析配置目录。
// 实现方法：task.profileDir 是创建任务时的快照，配置之后可能被重命名或删除
// （改名 / 删除只拦截"进行中"的任务，残留的失败任务仍可重试）。继续用旧路径解压时，
// mkdir 会在旧路径上重建出一个没有 profile.json 的幽灵配置。所以每次真正开始执行前
// 都用 getProfileDir 重新校验并刷新目录；配置已不存在时任务直接失败，不触碰磁盘。
function refreshTaskProfile(task) {
  try {
    task.profileDir = profiles.getProfileDir(task.game, task.profileId);
    return true;
  } catch {
    return false;
  }
}

function failTaskWithoutProfile(task) {
  const message = '配置已不存在，任务已取消';
  task.status = 'error';
  task.error = message;
  task.currentLabel = '';
  for (const step of task.steps) {
    if (step.status !== 'pending' && step.status !== 'downloading' && step.status !== 'extracting') {
      continue;
    }
    step.status = 'error';
    step.error = message;
  }
  task.progress = computeProgress(task);
  emit(true);
  notifyProfileUpdated(task.game, task.profileId);
}

function markTaskCancelled(task) {
  task.status = 'cancelled';
  task.error = null;
  task.currentLabel = '';
  for (const step of task.steps) {
    if (step.status !== 'pending' && step.status !== 'downloading' && step.status !== 'extracting') {
      continue;
    }
    step.status = 'cancelled';
    step.error = null;
  }
  task.progress = computeProgress(task);
  emit(true);
  notifyProfileUpdated(task.game, task.profileId);
}

// 暂停等待的包装：取消打断等待时返回 false，调用方按取消流程收尾
async function waitWhilePaused(task) {
  if (!task.pauseGate) return true;
  try {
    await task.pauseGate.wait(task.abort ? task.abort.signal : null);
    return true;
  } catch {
    return false;
  }
}

// 每个任务执行前都创建独立的取消控制器与暂停门：
// queued → 直接出队；进行中 → abort 中断下载 / 解压；暂停 → 数据块 / 文件条目边界等待
function beginTask(task) {
  task.abort = new AbortController();
  task.cancelRequested = false;
  task.pauseGate = createPauseGate();
  task.pausedInQueue = false;
  task.running = true;
}

async function processTask(task) {
  if (!refreshTaskProfile(task)) {
    failTaskWithoutProfile(task);
    return;
  }
  beginTask(task);
  task.status = 'downloading';
  task.error = null;
  emit(true);

  try {
    const meta = await fetchPackageVersions(task.game, task.uuid);
    const rootVersion = meta.versions.find((version) => version.versionNumber === task.version);

    if (!rootVersion) throw new Error('所选版本已不可用，请重新选择');

    task.title = meta.name || task.title;
    task.version = rootVersion.versionNumber;

    const rootParsed = parseDependency(rootVersion.fullName) || {
      namespace: meta.namespace,
      name: meta.name,
      packageName: `${meta.namespace}-${meta.name}`
    };

    const rootItem = {
      fullName: rootVersion.fullName,
      namespace: rootParsed.namespace,
      name: rootParsed.name,
      version: rootVersion.versionNumber,
      packageName: rootParsed.packageName,
      downloadUrl: rootVersion.downloadUrl,
      isRoot: true
    };

    const seen = new Set();
    ensureStep(task, rootItem);
    task.progress = computeProgress(task);
    emit(true);

    await installPackage(task, rootItem, seen, true);

    task.status = 'done';
    task.progress = 1;
    task.currentLabel = '';
  } catch (error) {
    // 单步取消（或依赖被父项取消）也视为整个安装任务取消
    if (error && error.stepCancelled) {
      markTaskCancelled(task);
      return;
    }
    if (isCancelled(task, error)) {
      markTaskCancelled(task);
      return;
    }
    task.status = 'error';
    task.error = error.message || '下载失败';
    task.currentLabel = '';
  }

  emit(true);

  if (task.status === 'done') {
    notifyProfileUpdated(task.game, task.profileId);
    setTimeout(() => {
      const current = tasks.get(task.id);
      if (current && current.status === 'done') {
        tasks.delete(task.id);
        emit(true);
      }
    }, 2200);
  } else if (task.status === 'error') {
    notifyProfileUpdated(task.game, task.profileId);
  }
}

// 只重试失败任务里的某一个 Mod（含它的依赖），不影响其它已完成/失败的项目
async function processStepRetry(task) {
  const stepKey = task.retryStepKey;
  const step = task.steps.find((item) => item.key === stepKey);
  task.retryStepKey = null;

  if (!step) {
    task.status = 'error';
    emit(true);
    return;
  }

  if (!refreshTaskProfile(task)) {
    failTaskWithoutProfile(task);
    return;
  }
  beginTask(task);

  task.status = 'downloading';
  task.error = null;
  step.status = 'downloading';
  step.progress = step.baseProgress || 0;
  step.operationProgress = 0;
  step.error = null;
  task.currentLabel = step.name || step.key;
  emit(true);

  try {
    const parsed = parseDependency(step.key);
    if (!parsed) throw new Error('无法识别该 Mod 的版本信息');

    await installPackage(
      task,
      {
        fullName: step.key,
        namespace: parsed.namespace,
        name: parsed.name,
        version: parsed.version,
        packageName: parsed.packageName,
        downloadUrl: buildDownloadUrl(parsed)
      },
      new Set(),
      true
    );
  } catch (error) {
    // installPackage 已把失败 / 取消信息写进 step
    if (!isCancelled(task, error) && step.status !== 'error') {
      step.status = 'error';
      step.error = error.message || '安装失败';
    }
  }

  if (task.cancelRequested || (step.cancelRequested && task.type !== 'import')) {
    markTaskCancelled(task);
    return;
  }

  const failedStep = task.steps.find((item) => item.status === 'error');
  task.status = failedStep ? 'error' : 'done';
  task.error = failedStep ? failedStep.error || '安装失败' : null;
  task.currentLabel = '';
  task.progress = failedStep ? computeProgress(task) : 1;
  emit(true);

  notifyProfileUpdated(task.game, task.profileId);

  if (task.status === 'done') {
    setTimeout(() => {
      const current = tasks.get(task.id);
      if (current && current.status === 'done') {
        tasks.delete(task.id);
        emit(true);
      }
    }, 2200);
  }
}

async function processQueue() {
  if (processing) return;
  processing = true;

  try {
    while (queue.length > 0) {
      const task = queue.shift();
      if (!task || !tasks.has(task.id)) continue;
      try {
        if (task.retryStepKey) await processStepRetry(task);
        else if (task.type === 'local') await processLocalTask(task);
        else if (task.type === 'import') await processImportTask(task);
        else await processTask(task);
      } finally {
        // 任务执行体结束后才允许「继续」走重新入队；否则 paused 状态会被误判为仍在运行
        task.running = false;
      }
    }
  } finally {
    processing = false;
  }
}

async function installImportItem(task, item, seen) {
  const step = ensureStep(task, {
    fullName: `${item.packageName}-${item.version}`,
    name: item.name,
    version: item.version
  });

  // 用户已经取消这个子项：直接跳过，不再联网查询版本
  if (step.cancelRequested || step.status === 'cancelled') {
    step.status = 'cancelled';
    step.error = null;
    task.progress = computeProgress(task);
    emit(true);
    return 'cancelled';
  }

  try {
    const meta = await fetchPackageVersions(task.game, item.uuid);
    const versionInfo =
      meta.versions.find((version) => version.versionNumber === item.version) ||
      (item.version ? null : meta.versions[0]);

    if (!versionInfo) throw new Error(`版本 ${item.version} 不可用`);

    if (versionInfo.versionNumber !== item.version) {
      step.version = versionInfo.versionNumber;
      emit(true);
    }

    await installPackage(
      task,
      {
        fullName: step.key,
        namespace: item.namespace || meta.namespace,
        name: item.name || meta.name,
        version: versionInfo.versionNumber,
        packageName: item.packageName,
        downloadUrl: versionInfo.downloadUrl,
        isRoot: true
      },
      seen,
      true
    );

    return 'ok';
  } catch (error) {
    if (step.cancelRequested || error.stepCancelled || isCancelled(task, error)) {
      // 只取消这项时保留「已取消」，不加入失败重试列表
      step.status = 'cancelled';
      step.error = null;
      emit(true);
      return 'cancelled';
    }
    step.status = 'error';
    step.error = error.message || '安装失败';
    if (!task.error) task.error = step.error;
    emit(true);
    return 'failed';
  }
}

// 按 .r2z 清单逐个安装指定版本；缺依赖会被顺带补齐，已安装的包不会重复下载。
async function processImportTask(task) {
  if (!refreshTaskProfile(task)) {
    failTaskWithoutProfile(task);
    return;
  }
  beginTask(task);
  task.status = 'downloading';
  task.error = null;
  emit(true);

  const seen = new Set();
  const disabled = [];
  const allItems = task.importMods || [];
  // 重试时只处理上次失败的项目，避免把已装好的再跑一遍
  const items = task.retryKeys
    ? allItems.filter((item) => task.retryKeys.has(`${item.packageName}-${item.version}`))
    : allItems;
  task.retryKeys = null;
  const failed = [];

  for (const item of items) {
    if (isCancelled(task)) break;
    if (!(await waitWhilePaused(task))) break;
    const result = await installImportItem(task, item, seen);
    if (result === 'failed') failed.push(item);
    else if (result === 'ok' && item.enabled === false) disabled.push(item.packageName);
  }

  // 用户取消：不再重试、不再还原配置（取消就是中止整次导入）
  if (task.cancelRequested) {
    markTaskCancelled(task);
    return;
  }

  // 网络抖动导致失败的 Mod 再整体重试一轮
  if (failed.length > 0) {
    for (const item of failed) {
      seen.delete(String(item.packageName).toLowerCase());
      const step = ensureStep(task, {
        fullName: `${item.packageName}-${item.version}`,
        name: item.name,
        version: item.version
      });
      step.status = 'pending';
      step.error = null;
    }
    emit(true);

    for (const item of failed) {
      if (isCancelled(task)) break;
      if (!(await waitWhilePaused(task))) break;
      const result = await installImportItem(task, item, seen);
      if (result === 'ok') {
        if (item.enabled === false) disabled.push(item.packageName);
      } else if (result === 'failed' && !task.error) {
        task.error = `部分 Mod 安装失败：${item.name}`;
      }
    }
  }

  if (task.cancelRequested) {
    markTaskCancelled(task);
    return;
  }
  if (!(await waitWhilePaused(task)) || task.cancelRequested) {
    markTaskCancelled(task);
    return;
  }

  for (const packageName of disabled) {
    try {
      await disablePackage(task.profileDir, packageName);
    } catch {
      // Ignore single mod disable failures; the profile is still usable.
    }
  }

  let restoreError = null;
  if (task.afterInstall) {
    try {
      await task.afterInstall();
    } catch (error) {
      restoreError = error.message || '配置还原失败';
    }
  }

  const hasError = Boolean(restoreError) || task.steps.some((step) => step.status === 'error');
  task.status = hasError ? 'error' : 'done';
  task.currentLabel = '';
  if (hasError) {
    const firstError = task.steps.find((step) => step.status === 'error');
    task.error = restoreError || (firstError ? firstError.error : task.error);
  } else {
    task.error = null;
    task.progress = 1;
  }
  emit(true);

  notifyProfileUpdated(task.game, task.profileId);

  if (task.status === 'done') {
    setTimeout(() => {
      const current = tasks.get(task.id);
      if (current && current.status === 'done') {
        tasks.delete(task.id);
        emit(true);
      }
    }, 2200);
  }
}

async function disablePackage(profileDir, packageName) {
  return withProfileLock(profileDir, async () => {
    const mods = profiles.readModsYml(profileDir);
    const target = mods.find((entry) => samePackageName(entry.name, packageName));
    if (!target) return;

    const state = await readState(profileDir);
    await applyPackageEnabled(profileDir, packageName, false, state);

    target.enabled = false;
    await profiles.writeModsYml(profileDir, mods);
  });
}

function startProfileImport(game, profileId, mods, options) {
  const profileDir = profiles.getProfileDir(game, profileId);
  const items = (Array.isArray(mods) ? mods : [])
    .filter((mod) => mod && mod.uuid && mod.packageName)
    .map((mod) => ({
      uuid: String(mod.uuid),
      packageName: String(mod.packageName),
      namespace: String(mod.namespace || ''),
      name: String(mod.name || mod.packageName),
      version: String(mod.version || ''),
      enabled: mod.enabled !== false
    }));

  taskSequence += 1;
  const task = {
    id: `${Date.now().toString(36)}-${taskSequence}`,
    type: 'import',
    game,
    profileId,
    profileDir,
    title: '导入配置',
    version: '',
    status: 'queued',
    progress: 0,
    currentLabel: '',
    error: null,
    steps: [],
    importMods: items,
    // Mod 装完后再还原用户配置，避免被压缩包里的默认 cfg 覆盖
    afterInstall:
      options && typeof options.afterInstall === 'function' ? options.afterInstall : null
  };

  for (const item of items) {
    ensureStep(task, {
      fullName: `${item.packageName}-${item.version}`,
      name: item.name,
      version: item.version
    });
  }

  tasks.set(task.id, task);
  queue.push(task);
  emit(true);
  processQueue().catch(() => {});

  return publicTask(task);
}

function startInstall(request) {
  if (!request || typeof request !== 'object') throw new Error('安装参数无效');

  const game = String(request.game || '');
  const profileId = String(request.profileId || '');
  const uuid = String(request.uuid || '');
  const version = String(request.versionNumber || '');
  const name = String(request.name || 'Mod');

  const profileDir = profiles.getProfileDir(game, profileId);
  if (!version) throw new Error('请选择要安装的版本');

  taskSequence += 1;
  const task = {
    id: `${Date.now().toString(36)}-${taskSequence}`,
    type: 'install',
    game,
    profileId,
    profileDir,
    uuid,
    title: name,
    version,
    status: 'queued',
    progress: 0,
    currentLabel: '',
    error: null,
    steps: []
  };

  tasks.set(task.id, task);
  queue.push(task);
  emit(true);
  processQueue().catch(() => {});

  return publicTask(task);
}

function resetStep(step) {
  step.status = 'pending';
  step.progress = 0;
  step.baseProgress = 0;
  step.operationProgress = 0;
  step.error = null;
  step.cancelRequested = false;
  step.abort = null;
}

// 重试整个失败任务
function retryTask(id) {
  const task = tasks.get(String(id));
  if (!task) throw new Error('下载任务不存在');
  if (task.status !== 'error') throw new Error('任务没有失败，无需重试');

  task.error = null;
  task.currentLabel = '';
  task.retryStepKey = null;

  if (task.type === 'install') {
    // 重新走一遍完整安装流程，已装好的依赖会自动跳过
    task.steps = [];
    task.progress = 0;
  } else if (task.type === 'import') {
    const failedKeys = new Set(
      task.steps.filter((step) => step.status === 'error').map((step) => step.key)
    );
    // 允许「Mod 都装好了、只是配置还原失败」的任务重试：此时只需要再跑一次还原
    for (const step of task.steps) {
      if (failedKeys.has(step.key)) resetStep(step);
    }
    task.retryKeys = failedKeys;
    task.progress = computeProgress(task);
  } else {
    for (const step of task.steps) {
      if (step.status === 'error') resetStep(step);
    }
    task.progress = computeProgress(task);
  }

  task.status = 'queued';
  task.pauseGate = createPauseGate();
  task.pausedInQueue = false;
  task.pausedStatus = null;
  task.cancelRequested = false;
  emit(true);
  queue.push(task);
  processQueue().catch(() => {});

  return publicTask(task);
}

// 只重试失败任务中的某个 Mod（子 Mod）
function retryStep(id, stepKey) {
  const task = tasks.get(String(id));
  if (!task) throw new Error('下载任务不存在');
  if (task.status !== 'error') throw new Error('任务正在重试中');
  if (task.type === 'local') throw new Error('该任务不支持单独重试');

  const step = task.steps.find((item) => item.key === String(stepKey));
  if (!step || step.status !== 'error') throw new Error('该 Mod 没有失败记录');
  if (!parseDependency(step.key)) throw new Error('该任务不支持单独重试');

  task.retryStepKey = step.key;
  task.error = null;
  task.status = 'queued';
  emit(true);
  queue.push(task);
  processQueue().catch(() => {});

  return publicTask(task);
}

function dismiss(id) {
  const task = tasks.get(String(id));
  if (!task) return false;
  if (task.status !== 'done' && task.status !== 'error' && task.status !== 'cancelled') {
    throw new Error('下载进行中，暂时不能移除');
  }
  tasks.delete(task.id);
  emit(true);
  return true;
}

// 暂停任务：排队中的直接从队列摘下；正在下载 / 解压的置暂停标记，
// 下载流在下一个数据块处暂停，解压会在当前文件写完后停下。
function pauseTask(id) {
  const task = tasks.get(String(id));
  if (!task) throw new Error('下载任务不存在');
  if (task.status === 'queued') {
    const index = queue.indexOf(task);
    if (index >= 0) queue.splice(index, 1);
    task.pausedInQueue = true;
    task.status = 'paused';
    emit(true);
    return publicTask(task);
  }
  if (task.status !== 'downloading' && task.status !== 'extracting') {
    throw new Error('当前任务无法暂停');
  }

  if (!task.pauseGate) task.pauseGate = createPauseGate();
  task.pausedInQueue = false;
  task.pausedStatus = task.status;
  task.status = 'paused';
  task.pauseGate.pause();
  emit(true);
  return publicTask(task);
}

// 继续任务：仍在执行体内的直接恢复数据流；已在排队阶段暂停的重新入队
function resumeTask(id) {
  const task = tasks.get(String(id));
  if (!task) throw new Error('下载任务不存在');
  if (task.status !== 'paused') throw new Error('任务没有暂停');

  // 还没开始执行（排队中暂停）：重新入队即可
  if (!task.running) {
    task.pausedInQueue = false;
    task.status = 'queued';
    emit(true);
    queue.push(task);
    processQueue().catch(() => {});
    return publicTask(task);
  }

  task.status = task.pausedStatus === 'extracting' ? 'extracting' : 'downloading';
  task.pausedStatus = null;
  if (task.pauseGate) task.pauseGate.resume();
  emit(true);
  return publicTask(task);
}

// 取消任务里的单个子项（.r2z 导入的某一行）：待处理的直接标记为已取消，
// 正在下载 / 解压的中断该项自己的信号，其它 Mod 继续。
function cancelStep(id, stepKey) {
  const task = tasks.get(String(id));
  if (!task) throw new Error('下载任务不存在');
  if (!isActiveStatus(task.status)) throw new Error('任务已结束，无需取消');

  const step = task.steps.find((item) => item.key === String(stepKey));
  if (!step) throw new Error('下载任务中未找到该 Mod');
  if (step.status !== 'pending' && step.status !== 'downloading' && step.status !== 'extracting') {
    throw new Error('该 Mod 已结束，无需取消');
  }

  step.cancelRequested = true;
  if (step.status === 'pending') {
    step.status = 'cancelled';
    step.error = null;
    task.progress = computeProgress(task);
  } else if (step.abort) {
    step.abort.abort();
  }
  emit(true);
  return publicTask(task);
}

// 取消任务。
// 实现方法：还在排队（queued）或排队中暂停（未开始执行）的直接从队列和任务表里摘掉；
// 正在下载 / 解压的置取消标记并 abort：下载的 fetch 会立刻中断、解压会在写下一个文件前停下，
// 临时压缩包与已写入的文件按统一回滚逻辑清理，任务状态记为 cancelled（界面显示「已取消」）。
function cancelTask(id) {
  const task = tasks.get(String(id));
  if (!task) throw new Error('下载任务不存在');
  if (!isActiveStatus(task.status)) throw new Error('任务已结束，无需取消');

  if (task.status === 'queued' || (task.status === 'paused' && !task.running)) {
    const index = queue.indexOf(task);
    if (index >= 0) queue.splice(index, 1);
    tasks.delete(task.id);
    emit(true);
    return { ...publicTask(task), status: 'cancelled', currentLabel: '' };
  }

  task.cancelRequested = true;
  if (task.abort) task.abort.abort();
  if (task.pauseGate) task.pauseGate.resume();
  emit(true);
  return publicTask(task);
}

// 配置改名后同步任务里的 profileId / profileDir。
// 实现方法：任务持有创建时的目录快照，改名会换掉目录名；这里把同一配置的任务一起改到新目录，
// 任务开始执行前还会再校验一次目录是否存在。
function remapProfileTasks(game, oldId, newId) {
  let changed = false;
  for (const task of tasks.values()) {
    if (task.game !== game || task.profileId !== oldId) continue;
    task.profileId = newId;
    try {
      task.profileDir = profiles.getProfileDir(game, newId);
    } catch {
      // 解析失败时保留旧值，processTask 开始前会再校验并给出明确错误
    }
    changed = true;
  }
  if (changed) emit(true);
}

// 配置删除后丢弃它的历史任务（已完成 / 失败），并取消仍在进行中的任务。
// 实现方法：不清理的话，用户之后对残留的失败任务点「重试」会继续用旧路径解压，
// mkdir 会把已删除的配置目录重新建出来。
function dropProfileTasks(game, profileId) {
  let changed = false;
  for (const [key, task] of [...tasks]) {
    if (task.game !== game || task.profileId !== profileId) continue;
    if (isActiveStatus(task.status)) {
      try {
        cancelTask(task.id);
      } catch {
        // 取消失败时保留任务，由 processQueue 收尾
      }
      continue;
    }
    tasks.delete(key);
    const index = queue.indexOf(task);
    if (index >= 0) queue.splice(index, 1);
    changed = true;
  }
  if (changed) emit(true);
}

function modEntryKey(entry) {
  return String((entry && entry.name) || '').toLowerCase();
}

// 把 mods.yml 条目声明的依赖解析成已安装的条目
function installedDependencyEntries(entry, byKey) {
  const result = [];
  for (const dependency of entry.dependencies || []) {
    const parsed = parseDependency(dependency);
    if (!parsed) continue;
    const installed = byKey.get(parsed.packageName.toLowerCase());
    if (installed) result.push(installed);
  }
  return result;
}

// 目标 Mod 的依赖闭包（不含自身），按依赖层级展开
function collectDependencyClosure(entry, byKey) {
  const result = [];
  const seen = new Set();
  const queue = installedDependencyEntries(entry, byKey);

  while (queue.length > 0) {
    const current = queue.shift();
    const key = modEntryKey(current);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(current);
    queue.push(...installedDependencyEntries(current, byKey));
  }

  return result;
}

// 依赖目标 Mod 的闭包（不含自身）
function collectDependentClosure(entry, byKey) {
  const targetKey = modEntryKey(entry);
  const result = [];
  const seen = new Set([targetKey]);
  const queue = [targetKey];

  while (queue.length > 0) {
    const currentKey = queue.shift();
    for (const candidate of byKey.values()) {
      const key = modEntryKey(candidate);
      if (!key || seen.has(key)) continue;
      const depends = installedDependencyEntries(candidate, byKey).some(
        (dependency) => modEntryKey(dependency) === currentKey
      );
      if (!depends) continue;
      seen.add(key);
      result.push(candidate);
      queue.push(key);
    }
  }

  return result;
}

// 加载器本体不参与级联启停
function isLoaderModEntry(entry, state) {
  if (/(^|[^a-z])(bepinexpack|melonloader)([^a-z]|$)/i.test(String(entry.name || ''))) return true;
  for (const record of Object.values((state && state.mods) || {})) {
    if (!samePackageName(record.packageName, entry.name)) continue;
    if (isLoaderPackageFiles(record.files || [])) return true;
  }
  return false;
}

async function setModEnabled(game, profileId, packageName, enabled, options) {
  const profileDir = profiles.getProfileDir(game, profileId);
  const cascade = !options || options.cascade !== false;

  // 启停会同时改 mods.yml、installed.json 和磁盘上的 .old 文件名，
  // 必须与安装任务、卸载操作串行，否则会读到中间状态或丢失写回
  return withProfileLock(profileDir, async () => {
    const mods = profiles.readModsYml(profileDir);
    const byKey = new Map();
    for (const entry of mods) {
      const key = modEntryKey(entry);
      if (key) byKey.set(key, entry);
    }

    const targetKey = String(packageName || '').toLowerCase();
    const target = byKey.get(targetKey);
    if (!target) throw new Error('未找到该 Mod 记录');

    const state = await readState(profileDir);
    const trackedFiles = resolvePackageFiles(profileDir, target.name, state);
    // 没有可切换文件时不能只改标志位，否则又会出现「显示已禁用/启用但磁盘没变」
    if (trackedFiles.length === 0) {
      throw new Error('未找到该 Mod 的可切换文件，可能是加载器本体或安装已损坏');
    }
    if (isLoaderPackageFiles(trackedFiles)) {
      throw new Error('加载器本体不能启用/禁用，请重装对应的 BepInEx / MelonLoader 包');
    }

    // 启用时先启用依赖；禁用时先禁用依赖它的 Mod，保持依赖关系一致
    const related = cascade
      ? (enabled ? collectDependencyClosure(target, byKey) : collectDependentClosure(target, byKey)).filter(
          (entry) => modEntryKey(entry) !== targetKey && !isLoaderModEntry(entry, state)
        )
      : [];

    const plan = enabled
      ? [...related.map((entry) => ({ entry, enabled: true })), { entry: target, enabled: Boolean(enabled) }]
      : [{ entry: target, enabled: Boolean(enabled) }, ...related.map((entry) => ({ entry, enabled: false }))];

    let files = 0;
    const affected = [];
    const applied = [];

    try {
      for (const step of plan) {
        const currentEnabled = step.entry.enabled !== false;
        if (currentEnabled === step.enabled) continue;

        let stepFiles = trackedFiles;
        if (modEntryKey(step.entry) !== targetKey) {
          stepFiles = resolvePackageFiles(profileDir, step.entry.name, state);
          if (stepFiles.length === 0 || isLoaderPackageFiles(stepFiles)) continue;
        }

        // 没有安装记录的历史 Mod 也能通过磁盘扫描找到文件，不会再出现「点了禁用但没生效」
        const count = await applyPackageEnabled(
          profileDir,
          step.entry.name,
          step.enabled,
          state,
          stepFiles
        );
        step.entry.enabled = step.enabled;
        applied.push({ entry: step.entry, previous: currentEnabled, files: stepFiles });
        files += count;

        if (step.entry !== target) {
          affected.push({
            key: String(step.entry.name || ''),
            name: String(step.entry.displayName || step.entry.name || ''),
            enabled: step.enabled
          });
        }
      }
    } catch (error) {
      // 级联到一半失败时恢复已切换的条目，避免界面与磁盘状态不一致
      for (const item of applied.reverse()) {
        try {
          await applyPackageEnabled(profileDir, item.entry.name, item.previous, state, item.files);
          item.entry.enabled = item.previous;
        } catch {
          // 回滚尽力而为
        }
      }
      throw error;
    }

    await profiles.writeModsYml(profileDir, mods);
    notifyProfileUpdated(game, profileId);

    return { enabled: target.enabled, files, affected };
  });
}

function validateLocalMetadata(metadata) {
  const name = String((metadata && metadata.name) || '').trim();
  const author = String((metadata && metadata.author) || '').trim();
  const version = String((metadata && metadata.version) || '').trim();

  if (!name || name.length > 60 || /[\\/:*?"<>|\u0000-\u001f]/.test(name)) {
    throw new Error('Mod 名称无效');
  }
  if (!author || author.length > 60 || /[\\/:*?"<>|\u0000-\u001f]/.test(author)) {
    throw new Error('作者名称无效');
  }
  if (!/^\d+(\.\d+){0,3}([+-][0-9A-Za-z.-]+)?$/.test(version)) {
    throw new Error('版本号格式无效，例如 1.0.0');
  }

  return {
    name,
    author,
    version,
    packageName: `${author}-${name}`
  };
}

async function processLocalTask(task) {
  const step = task.steps[0];

  if (!refreshTaskProfile(task)) {
    failTaskWithoutProfile(task);
    return;
  }
  beginTask(task);

  try {
    task.status = 'downloading';
    task.currentLabel = '读取本地压缩包…';
    step.status = 'downloading';
    step.progress = 0.2;
    step.operationProgress = 0.2;
    task.progress = 0.2;
    emit(true);

    if (!fs.existsSync(task.zipPath)) throw new Error('压缩包不存在');
    if (!(await waitWhilePaused(task))) throw cancelledError();
    // 只读中央目录；压缩包本体留在磁盘上，解压时按条目流式读取
    const zip = await openZip(task.zipPath);
    try {
      step.progress = 0.5;
      step.operationProgress = 0.5;
      task.progress = 0.5;
      emit(true);

      task.status = 'extracting';
      task.currentLabel = '解压文件…';
      step.status = 'extracting';
      step.progress = 0.6;
      step.operationProgress = 0.6;
      task.progress = 0.6;
      emit(true);

      // 旧版本被删除前先留快照：解压失败时用它还原，避免本地更新把 Mod 弄丢
      const snapshot = await withProfileLock(task.profileDir, () =>
        snapshotInstalledPackage(task.profileDir, task.metadata.packageName)
      );

      await withProfileLock(task.profileDir, () =>
        removeInstalledPackage(task.profileDir, task.metadata.packageName)
      );

      const item = {
        fullName: `${task.metadata.packageName}-${task.metadata.version}`,
        namespace: task.metadata.author,
        name: task.metadata.name,
        version: task.metadata.version,
        packageName: task.metadata.packageName
      };

      try {
        await unpackZip(
          zip,
          task.profileDir,
          item,
          task.game,
          {
            packageName: task.metadata.packageName,
            authorName: task.metadata.author,
            displayName: task.metadata.name,
            version: task.metadata.version,
            websiteUrl: null
          },
          {
            signal: task.abort ? task.abort.signal : null,
            beforeEntry: () => (task.pauseGate ? task.pauseGate.wait(task.abort ? task.abort.signal : null) : Promise.resolve()),
            // 本地导入没有下载阶段，进度条直接反映解压进度：60% → 100%
            onProgress: (ratio) => {
              step.operationProgress = ratio;
              step.progress = 0.6 + 0.4 * ratio;
              task.progress = step.progress;
              emit(false);
            }
          }
        );
      } catch (error) {
        // 解压 / 取消失败：用快照把旧版本还原，保持更新前的可用状态
        await withProfileLock(task.profileDir, () => restoreInstalledPackage(snapshot));
        throw error;
      }

      await discardInstalledPackageSnapshot(snapshot);
    } finally {
      await zip.close();
    }

    step.status = 'done';
    step.progress = 1;
    step.operationProgress = 1;
    task.status = 'done';
    task.progress = 1;
    task.currentLabel = '';
    emit(true);
    notifyProfileUpdated(task.game, task.profileId);

    setTimeout(() => {
      const current = tasks.get(task.id);
      if (current && current.status === 'done') {
        tasks.delete(task.id);
        emit(true);
      }
    }, 2200);
  } catch (error) {
    if (isCancelled(task, error)) {
      markTaskCancelled(task);
      return;
    }
    step.status = 'error';
    step.error = error.message || '导入失败';
    task.status = 'error';
    task.error = step.error;
    task.currentLabel = '';
    emit(true);
    notifyProfileUpdated(task.game, task.profileId);
  }
}

function startLocalImport(game, profileId, zipPath, metadata) {
  const profileDir = profiles.getProfileDir(game, profileId);
  if (typeof zipPath !== 'string' || !fs.existsSync(zipPath)) {
    throw new Error('压缩包不存在');
  }

  const info = validateLocalMetadata(metadata);
  taskSequence += 1;

  const task = {
    id: `${Date.now().toString(36)}-${taskSequence}`,
    type: 'local',
    game,
    profileId,
    profileDir,
    zipPath,
    metadata: info,
    title: info.name,
    version: info.version,
    status: 'queued',
    progress: 0,
    currentLabel: '',
    error: null,
    steps: [
      {
        key: info.packageName,
        name: info.name,
        version: info.version,
        status: 'pending',
        progress: 0,
        error: null
      }
    ]
  };

  tasks.set(task.id, task);
  queue.push(task);
  emit(true);
  processQueue().catch(() => {});

  return publicTask(task);
}

// 卸载前预览：列出可一并删除的依赖，以及仍被其它 Mod 使用的依赖
async function getUninstallPlan(game, profileId, packageName) {
  const profileDir = profiles.getProfileDir(game, profileId);
  const mods = profiles.readModsYml(profileDir);
  const byKey = new Map();
  for (const entry of mods) {
    const key = modEntryKey(entry);
    if (key) byKey.set(key, entry);
  }

  const targetKey = String(packageName || '').toLowerCase();
  const target = byKey.get(targetKey);
  if (!target) throw new Error('未找到该 Mod 记录');

  const state = await readState(profileDir);
  const candidates = collectDependencyClosure(target, byKey).filter(
    (entry) => !isLoaderModEntry(entry, state)
  );
  const candidateKeys = new Set(candidates.map(modEntryKey));

  // 其余 Mod 的完整依赖闭包与候选依赖有交集时，候选依赖仍需保留
  const requiredBy = new Map();
  for (const entry of mods) {
    const key = modEntryKey(entry);
    if (!key || key === targetKey || candidateKeys.has(key)) continue;

    const touched = new Set();
    for (const dependency of collectDependencyClosure(entry, byKey)) {
      const dependencyKey = modEntryKey(dependency);
      if (!candidateKeys.has(dependencyKey) || touched.has(dependencyKey)) continue;
      touched.add(dependencyKey);
      if (!requiredBy.has(dependencyKey)) requiredBy.set(dependencyKey, []);
      requiredBy.get(dependencyKey).push(String(entry.displayName || entry.name || ''));
    }
  }

  const dependencies = candidates.map((entry) => {
    const key = modEntryKey(entry);
    const users = requiredBy.get(key) || [];
    return {
      key: String(entry.name || ''),
      name: String(entry.displayName || entry.name || ''),
      version: profiles.versionToString(entry.versionNumber),
      removable: users.length === 0,
      requiredBy: users
    };
  });

  const dependents = mods
    .filter((entry) => {
      const key = modEntryKey(entry);
      if (!key || key === targetKey) return false;
      return (entry.dependencies || []).some((dependency) => {
        const parsed = parseDependency(dependency);
        return parsed ? parsed.packageName.toLowerCase() === targetKey : false;
      });
    })
    .map((entry) => ({
      key: String(entry.name || ''),
      name: String(entry.displayName || entry.name || '')
    }));

  return {
    target: {
      key: String(target.name || ''),
      name: String(target.displayName || target.name || '')
    },
    dependencies,
    dependents
  };
}

// 卸载单个 Mod：删除文件、安装记录和对应配置
async function removeModEntryLocked(profileDir, packageName) {
  const target = findInstalledEntry(profileDir, packageName);
  if (!target) return null;

  const packageKey = String(target.name || packageName);
  const dash = packageKey.indexOf('-');
  const namePart = dash > 0 ? packageKey.slice(dash + 1) : '';

  await removeInstalledPackage(profileDir, packageKey);
  removeModIcons(profileDir, packageKey);

  // 按 Mod 记录的 Loader 清理对应配置目录（BepInEx/config 或 UserData）
  const entryLoaders =
    Array.isArray(target.loaders) && target.loaders.length > 0
      ? target.loaders
      : [loaders.detectProfileLoader(profileDir)];
  const configRoots = [
    ...new Set(entryLoaders.map((id) => loaders.getLoader(id).installPaths.config))
  ];
  const configCandidates = [packageKey, namePart, target.displayName];
  let configs = 0;
  for (const configRoot of configRoots) {
    configs += removeModConfigs(path.join(profileDir, configRoot), configCandidates);
  }

  return { key: packageKey, configs };
}

// 批量卸载：主 Mod 和用户勾选的依赖在同一把锁内完成
async function removeMods(game, profileId, packageNames) {
  const profileDir = profiles.getProfileDir(game, profileId);
  const requested = [
    ...new Set((Array.isArray(packageNames) ? packageNames : []).map((name) => String(name || '')).filter(Boolean))
  ];
  if (requested.length === 0) throw new Error('未选择要卸载的 Mod');

  // 卸载要删文件、改 mods.yml 和 installed.json，必须与安装/启停串行
  return withProfileLock(profileDir, async () => {
    const removed = [];
    let configs = 0;

    for (const name of requested) {
      const info = await removeModEntryLocked(profileDir, name);
      if (!info) continue;
      removed.push(info.key);
      configs += info.configs;
    }

    if (removed.length === 0) throw new Error('未找到该 Mod 记录');

    notifyProfileUpdated(game, profileId);
    return { removed, configs };
  });
}

// 汇总 Profile 内跨包共享的文件，供界面提示「卸载不会删除这些文件」
async function getSharedFiles(game, profileId) {
  const profileDir = profiles.getProfileDir(game, profileId);
  const state = await readState(profileDir);
  const owners = new Map();

  for (const record of Object.values(state.mods)) {
    const name = String(record.packageName || '');
    if (!name) continue;
    for (const file of record.files || []) {
      const key = String(file).toLowerCase();
      if (!owners.has(key)) owners.set(key, new Set());
      owners.get(key).add(name);
    }
  }

  const result = new Map();
  for (const names of owners.values()) {
    if (names.size < 2) continue;
    for (const name of names) {
      if (!result.has(name)) result.set(name, { count: 0, packages: new Set() });
      const info = result.get(name);
      info.count += 1;
      for (const other of names) {
        if (other !== name) info.packages.add(other);
      }
    }
  }

  return Object.fromEntries(
    [...result.entries()].map(([name, info]) => [
      name,
      { count: info.count, packages: [...info.packages] }
    ])
  );
}

module.exports = {
  configure,
  getTasks,
  startInstall,
  dismiss,
  cancelTask,
  cancelStep,
  pauseTask,
  resumeTask,
  retryTask,
  retryStep,
  setModEnabled,
  startLocalImport,
  startProfileImport,
  removeMods,
  getUninstallPlan,
  repairProfile,
  getSharedFiles,
  remapProfileTasks,
  dropProfileTasks,
  isActiveStatus
};
