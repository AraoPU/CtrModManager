'use strict';

// Profile 配置包的导入 / 导出（.r2z），以及本地 Mod 压缩包的元数据读取。
//
// 实现方法：读写都走 zipArchive 的流式实现——
// 导出时边读源文件边压缩写入输出流；导入时只读中央目录，再按条目流式解压到配置目录。
// 旧实现用 AdmZip：构造时就 readFileSync 整个压缩包，导出时也整体缓冲，体积大的配置包会卡住主进程。

const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');
const { dialog, app } = require('electron');
const profiles = require('./profiles');
const { openZip, createZip } = require('./zipArchive');

// 导出包只带上这些文本类型的配置文件。
const EXPORT_TEXT_EXTENSIONS = ['.cfg', '.txt', '.json', '.yml', '.yaml', '.ini'];
// export.r2x / manifest.json 都是小清单，超过这个体积视为异常
const MAX_META_BYTES = 4 * 1024 * 1024;

function sanitizeFileName(name) {
  return String(name || 'profile')
    .replace(/[\\/:*?"<>|]/g, '-')
    .trim() || 'profile';
}

function versionParts(entry) {
  const text = profiles.versionToString(entry.versionNumber) || '0.0.0';
  const numbers = text
    .split('.')
    .map((part) => Number.parseInt(part, 10))
    .filter((value) => Number.isFinite(value));

  return {
    major: numbers[0] || 0,
    minor: numbers[1] || 0,
    patch: numbers[2] || 0
  };
}

// export.r2x 是 YAML 清单：profileName + mods[{ name, version{major,minor,patch}, enabled }]
// exportedBy 是本工具额外写入的来源标记：r2modman 解析时会忽略未知字段，
// 这样既不破坏互通，又能让导入端区分「这份配置是谁导出的」。
function buildExportDocument(profileName, mods) {
  return {
    exportedBy: 'CtrModManager',
    profileName,
    mods: mods
      .filter((entry) => entry && entry.name)
      .map((entry) => ({
        name: String(entry.name),
        version: versionParts(entry),
        enabled: entry.enabled !== false
      }))
  };
}

function toPosixRelative(from, to) {
  return path.relative(from, to).split(path.sep).join('/');
}

// 递归列出目录下的所有文件（配置目录很小，同步遍历即可）
function listFilesRecursive(dir, result = []) {
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return result;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) listFilesRecursive(full, result);
    else if (entry.isFile()) result.push(full);
  }
  return result;
}

// 把文本类配置文件加入导出包。
// 实现方法：遍历配置目录（跳过 .ctr 与 BepInEx/config，后者单独以 config/ 前缀打包），
// 按扩展名过滤后 addFile。yazl 的 addFile 只在写入时才读文件内容，不会把整个包缓冲在内存里。
function collectTextFiles(writer, profileDir) {
  const configRoot = path.join(profileDir, 'BepInEx', 'config');

  const walk = (dir) => {
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      const relative = toPosixRelative(profileDir, full);

      if (entry.isDirectory()) {
        if (relative === '.ctr' || relative.startsWith('.ctr/')) continue;
        if (full === configRoot) continue;
        walk(full);
        continue;
      }

      if (!entry.isFile()) continue;
      if (relative === 'profile.json') continue;
      if (/(^|\/)mods\.yml$/i.test(relative)) continue;
      // 各加载器包目录里的 manifest.json 是安装时写入的元数据，不需要进导出包
      if (/^(BepInEx\/(plugins|patchers)|Mods|Plugins)\/[^/]+\/manifest\.json$/i.test(relative)) {
        continue;
      }

      const lower = relative.toLowerCase();
      if (!EXPORT_TEXT_EXTENSIONS.some((extension) => lower.endsWith(extension))) continue;

      writer.addFile(full, relative);
    }
  };

  walk(profileDir);
}

// 分享码：Thunderstore 约定请求体为「#r2modman\n + base64(.r2z)」，
// 上传成功后只返回一段短码，另一端凭短码取回原始压缩包。
const PROFILE_CODE_PREFIX = '#r2modman';
const PROFILE_CODE_CREATE_URL = 'https://thunderstore.io/api/experimental/legacyprofile/create/';
// Thunderstore 返回的 key 是 UUID（带连字符），旧版本只允许字母数字会把真实分享码判为无效。
const PROFILE_CODE_PATTERN = /^[A-Za-z0-9-]{4,128}$/;

function isValidProfileCode(value) {
  return typeof value === 'string' && PROFILE_CODE_PATTERN.test(value.trim());
}

// 把当前配置写成一个 .r2z 文件；导出到磁盘和生成分享码共用这一份打包逻辑。
async function writeProfileArchive(game, profileId, target) {
  const profileDir = profiles.getProfileDir(game, profileId);
  const profile = profiles.listProfiles(game).find((item) => item.id === profileId);
  const profileName = profile ? profile.name : path.basename(profileDir);

  const writer = createZip(target);

  const document = buildExportDocument(profileName, profiles.readModsYml(profileDir));
  writer.addBuffer(Buffer.from(yaml.dump(document, { noRefs: true, lineWidth: -1 }), 'utf8'), 'export.r2x');

  // 配置文件以 config/ 前缀打包，导入时会还原到 BepInEx/config/
  const configDir = path.join(profileDir, 'BepInEx', 'config');
  for (const file of listFilesRecursive(configDir)) {
    writer.addFile(file, `config/${toPosixRelative(configDir, file)}`);
  }

  collectTextFiles(writer, profileDir);
  await writer.end();

  return { profileName };
}

async function exportProfile(game, profileId, win) {
  const profileDir = profiles.getProfileDir(game, profileId);
  const profile = profiles.listProfiles(game).find((item) => item.id === profileId);
  const profileName = profile ? profile.name : path.basename(profileDir);
  const defaultName = `${sanitizeFileName(profileName)}.r2z`;

  const options = {
    title: '导出 Mod 配置',
    defaultPath: path.join(app.getPath('documents'), defaultName),
    filters: [{ name: 'r2modman Profile', extensions: ['r2z'] }]
  };

  const result = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options);
  if (result.canceled || !result.filePath) return null;

  const target = result.filePath.toLowerCase().endsWith('.r2z')
    ? result.filePath
    : `${result.filePath}.r2z`;

  await writeProfileArchive(game, profileId, target);
  return { path: target };
}

// 生成分享码用的上传载荷：把当前配置打成临时 .r2z，再拼成「#r2modman\n + base64」。
// 网络上传由 profileUpload 负责，这里只准备数据，方便单独测试。
async function buildProfileCodePayload(game, profileId) {
  const tempDir = path.join(app.getPath('temp'), 'CtrModManager');
  await fs.promises.mkdir(tempDir, { recursive: true });
  const archivePath = path.join(
    tempDir,
    `profile-code-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.r2z`
  );

  try {
    await writeProfileArchive(game, profileId, archivePath);
    return `${PROFILE_CODE_PREFIX}\n${(await fs.promises.readFile(archivePath)).toString('base64')}`;
  } finally {
    await fs.promises.rm(archivePath, { force: true }).catch(() => {});
  }
}

const BLOCKED_EXTENSIONS = [
  '.dll', '.exe', '.scr', '.com', '.pif',
  '.bat', '.cmd', '.ps1', '.vbs', '.vbe',
  '.js', '.jse', '.wsf', '.wsh', '.hta',
  '.msi', '.msix', '.sys', '.drv', '.cpl',
  '.ocx', '.lnk', '.reg', '.inf', '.jar', '.sh'
];

// .r2z 只应包含配置文件，正常体积远小于这个上限；超过说明压缩包异常
const MAX_PROFILE_IMPORT_ENTRIES = 5000;
const MAX_PROFILE_IMPORT_BYTES = 512 * 1024 * 1024;

function resolveInside(root, relative) {
  const normalized = String(relative || '')
    .replace(/\\/g, '/')
    .replace(/^\/+/, '');
  if (!normalized) return null;

  const parts = normalized.split('/');
  if (parts.some((part) => part === '..' || part === '')) return null;

  const target = path.resolve(root, ...parts);
  const rootResolved = path.resolve(root);
  if (target !== rootResolved && !target.startsWith(rootResolved + path.sep)) return null;
  return target;
}

function normalizeExportVersion(version) {
  if (typeof version === 'string') return version.trim();
  if (!version || typeof version !== 'object') return '';

  const parts = [version.major, version.minor, version.patch].filter(
    (part) => part !== undefined && part !== null
  );
  return parts.join('.');
}

async function chooseProfileArchive(win) {
  const options = {
    title: '选择要导入的 .r2z 配置',
    properties: ['openFile'],
    filters: [{ name: 'r2modman Profile', extensions: ['r2z'] }]
  };

  const result = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options);
  if (result.canceled || result.filePaths.length === 0) return null;

  return parseProfileArchive(result.filePaths[0]);
}

// 读取 .r2z（或同格式的配置代码下载文件）：只解析 export.r2x 元数据，不解压配置
async function parseProfileArchive(archivePath) {
  let zip;
  try {
    zip = await openZip(archivePath);
  } catch (error) {
    throw new Error(`无法读取压缩包：${error.message}`);
  }

  try {
    const entry = zip.findIgnoreCase('export.r2x');
    if (!entry) throw new Error('压缩包中缺少 export.r2x，不是有效的 .r2z 配置');

    let parsed;
    try {
      parsed = yaml.load(await zip.readText(entry, MAX_META_BYTES));
    } catch (error) {
      throw new Error(`export.r2x 解析失败：${error.message}`);
    }

    if (!parsed || typeof parsed !== 'object') throw new Error('export.r2x 内容无效');
    if (typeof parsed.profileName !== 'string' || !parsed.profileName.trim()) {
      throw new Error('export.r2x 缺少 profileName 字段');
    }
    if (!Array.isArray(parsed.mods)) throw new Error('export.r2x 的 Mod 列表无效');

    const mods = parsed.mods
      .filter((item) => item && typeof item.name === 'string' && item.name.trim())
      .map((item) => ({
        name: item.name.trim(),
        version: normalizeExportVersion(item.version),
        enabled: item.enabled !== false
      }));

    // 来源标记由导出方写入，只是自我声明；老配置 / 其它管理器没有这个字段。
    // r2modman 与 Thunderstore Mod Manager 只写 profileName + mods，二者无法区分；
    // Gale 会额外写 community / excludedFiles 等字段，可以按格式推断出来。
    let exportedBy =
      typeof parsed.exportedBy === 'string' ? parsed.exportedBy.trim().slice(0, 60) : '';

    if (!exportedBy) {
      const galeFields = ['community', 'excludedFiles', 'ignoredUpdates', 'ignoredPackageUpdates'];
      if (galeFields.some((key) => Object.prototype.hasOwnProperty.call(parsed, key))) {
        exportedBy = 'Gale';
      }
    }

    return {
      path: archivePath,
      profileName: parsed.profileName.trim(),
      exportedBy,
      mods
    };
  } finally {
    await zip.close();
  }
}

// 还原配置里的文本文件：config/ 前缀落到 BepInEx/config，其它保持相对路径。
// 实现方法：先整体校验（条目数 / 解压后体积 / 危险扩展名 / 路径越界）再落盘，
// 校验不通过时配置目录里不会留下任何文件；落盘走流式解压。
async function extractProfileFiles(game, profileId, archivePath) {
  const profileDir = profiles.getProfileDir(game, profileId);
  const zip = await openZip(archivePath);

  try {
    const entries = zip.fileEntries;
    if (entries.length > MAX_PROFILE_IMPORT_ENTRIES) {
      throw new Error('配置包文件数量异常，已中止导入');
    }
    const totalBytes = entries.reduce((sum, entry) => sum + (Number(entry.size) || 0), 0);
    if (totalBytes > MAX_PROFILE_IMPORT_BYTES) {
      throw new Error('配置包解压后体积异常，已中止导入');
    }

    const plan = [];
    for (const entry of entries) {
      const name = entry.name.replace(/\\/g, '/');
      const lower = name.toLowerCase();
      if (lower === 'export.r2x' || lower.endsWith('/mods.yml') || lower === 'mods.yml') continue;
      // 配置包不能提供管理器自身的清单与状态文件：否则可以伪造安装记录或覆盖配置清单
      if (lower === 'profile.json') continue;
      if (lower === '.ctr' || lower.startsWith('.ctr/')) continue;
      if (BLOCKED_EXTENSIONS.some((extension) => lower.endsWith(extension))) continue;
      // 符号链接不解压（见 zipArchive）
      if (entry.symlink) continue;

      const target = lower.startsWith('config/') ? `BepInEx/${name}` : name;
      const absolute = resolveInside(profileDir, target);
      if (!absolute) continue;
      plan.push({ entry, target: absolute, relative: target });
    }

    await zip.extract(plan);
    return plan.length;
  } finally {
    await zip.close();
  }
}

async function chooseModArchive(win) {
  const options = {
    title: '选择本地 Mod 压缩包',
    properties: ['openFile'],
    filters: [{ name: 'Mod 压缩包', extensions: ['zip'] }]
  };

  const result = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options);
  if (result.canceled || result.filePaths.length === 0) return null;

  const zipPath = result.filePaths[0];
  let name = '';
  let author = '';
  let version = '';

  try {
    // 只读中央目录 + 单个 manifest，不再把整个压缩包读进内存
    const zip = await openZip(zipPath);
    try {
      const manifestEntry =
        zip.findIgnoreCase('manifest.json') ||
        zip.fileEntries.find((entry) => /^[^/]+\/manifest\.json$/i.test(entry.name));

      if (manifestEntry) {
        const manifest = JSON.parse(await zip.readText(manifestEntry, MAX_META_BYTES));
        name = String(manifest.name || '');
        version = String(manifest.version_number || '');
        author = String(manifest.author || manifest.namespace || '');
      }
    } finally {
      await zip.close();
    }
  } catch {
    // Fall back to the file name.
  }

  if (!name || !author || !version) {
    const base = path.basename(zipPath, path.extname(zipPath));
    const match = base.match(/^([^-]+)-(.+)-(\d+(?:\.\d+){0,3}(?:[+-].+)?)$/);
    if (match) {
      author = author || match[1];
      name = name || match[2];
      version = version || match[3];
    } else if (!name) {
      name = base;
    }
  }

  return {
    path: zipPath,
    name,
    author,
    version
  };
}

module.exports = {
  PROFILE_CODE_PREFIX,
  PROFILE_CODE_CREATE_URL,
  isValidProfileCode,
  buildProfileCodePayload,
  exportProfile,
  chooseProfileArchive,
  parseProfileArchive,
  extractProfileFiles,
  chooseModArchive
};
