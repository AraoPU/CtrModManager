'use strict';

// Thunderstore 社区包列表处理器，运行在 worker 线程里（由 thunderstore.js 启动并通过 postMessage 通信）。
//
// 实现方法：大社区（例如 Lethal Company）有 5 万多个包、20 万个版本，分片解压后的 JSON 合计数百 MB，
// 解析、归一化、排序、落盘每一步都是几百毫秒级的 CPU。放在主进程里做会整体冻结窗口和下载任务，
// 所以这些步骤全部在本线程完成；主进程只做网络请求，并把压缩字节的 ArrayBuffer 以「转移」方式
// （零拷贝）传进来。
//
// 本线程维护：
// - 磁盘缓存：<userData>/mods-cache/<社区>.json（格式与旧版本完全一致，升级后无需重新下载）
// - 内存缓存：按社区 LRU，只保留最近使用的少数几个，避免常驻内存无限增长
// - 发给渲染层的轻量列表（去掉 versions 字段）的 JSON 文本：渲染层只需要在版本变化后重新拉取，
//   因此每份缓存带一个 revision；请求方带的 revision 与当前一致时不传数据。
//
// 本文件只用 Node 内置模块，不 require Electron，也不做相对路径 require ——
// thunderstore.js 会把它的源码读出来以 eval 方式启动 worker（见那边的说明）。

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { parentPort, workerData } = require('node:worker_threads');

const FRESH_MS = 5 * 60 * 1000;
const PACKAGES_CACHE_VERSION = 5;
const GAME_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/i;
// 最多常驻的社区数：超出后淘汰最久未使用的那个，再次访问时从磁盘缓存重新读取（仍在本线程，不卡主进程）
const MAX_CACHED_COMMUNITIES = 3;
// rename 在 Windows 上可能被杀毒软件短暂占用，按递增间隔重试
const RENAME_RETRY_DELAYS = [50, 100, 200, 400, 800];

const userData = String((workerData && workerData.userData) || '');
// slug → payload；Map 的迭代顺序即插入顺序，访问时先删再插即可实现 LRU
const memoryCache = new Map();

/* ---------- 与旧版 thunderstore.js 一致的包归一化规则 ---------- */

const EXCLUDED_FULL_NAMES = new Set(
  [
    'ebkr-r2modman',
    'ebkr-r2modman_dsp',
    'ebkr-BT2TS',
    'Harb-AttributeFinder',
    'ethanbrews-RiskOfRainModManager',
    'scottbot95-RoR2ModManager',
    'HoodedDeath-RiskOfDeathModManager',
    'Elaviers-GCManager',
    'MythicManiac-MythicModManager',
    'Higgs1-Lighthouse',
    'ethanbrews-Forecast_Mod_Manager',
    '3c079bcb4f34402f-BepInExPack',
    'Dasvcx-Enforcer',
    'SgtPopNFresh-BepInExPack',
    'TheLamiaLover-MobileTurretFungus',
    'Squidy-RogueWisp',
    'TheLamiaLover-ItemStatsMod',
    'Foldex-r2mod_cli',
    'gnonme-CustomItemsSDK',
    'gnonme-ModThatIsNotMod_Unity_Tools',
    'L4rs-QuickFSR',
    'MPModTeam-Boneworks_MP',
    'MADH95Mods-JSONRenameUtility',
    'GamefaceGamers-Mod_Sync',
    'codengine-SOTFEdit',
    'DevLeon-SonsOfTheForestMap',
    'Kesomannen-GaleModManager',
    'Pyoid-Hook_Line_and_Sinker',
    'GardenGals-Hatchery'
  ].map((name) => name.toLowerCase())
);

// API 有时返回空的 full_name，必须用 owner-name 兜底拼接后再匹配
function packageFullName(pkg) {
  const owner = String(pkg.owner || '').trim();
  const name = String(pkg.name || '').trim();
  const raw = String(pkg.full_name || pkg.fullName || '')
    .trim()
    .toLowerCase();
  if (raw) return raw;
  return owner && name ? `${owner}-${name}`.toLowerCase() : '';
}

function isExcludedPackage(pkg) {
  const fullName = packageFullName(pkg);
  if (fullName && EXCLUDED_FULL_NAMES.has(fullName)) return true;

  const name = String(pkg.name || '')
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
  return name === 'r2modman' || name === 'thunderstoremodmanager' || name === 'galemodmanager';
}

// 版本列表只缓存 UI 实际用到的字段：
// 完整缓存 dependencies 会让 Lethal Company 这类社区膨胀到 300MB+，
// 而下载地址可以在安装时用 owner/name/version 直接拼出来。
function normalizeVersion(version) {
  return {
    versionNumber: String(version.version_number || ''),
    downloads: Number(version.downloads) || 0,
    dateCreated: version.date_created || null
  };
}

function buildVersionList(versions) {
  return (Array.isArray(versions) ? versions : [])
    .filter((version) => version && version.is_active !== false)
    .map(normalizeVersion)
    .sort((a, b) => String(b.dateCreated || '').localeCompare(String(a.dateCreated || '')));
}

function buildVersionUrl(owner, name, versionNumber) {
  return `https://thunderstore.io/package/download/${encodeURIComponent(owner)}/${encodeURIComponent(
    name
  )}/${encodeURIComponent(versionNumber)}/`;
}

// 缓存里只存轻量字段，返回给调用方时再补上安装需要的 fullName / downloadUrl
function enrichVersionList(pkg, versions) {
  const baseFullName = String(pkg.fullName || `${pkg.owner || ''}-${pkg.name || ''}`);
  return versions.map((version) => ({
    ...version,
    fullName: `${baseFullName}-${version.versionNumber}`,
    downloadUrl: buildVersionUrl(pkg.owner || '', pkg.name || '', version.versionNumber)
  }));
}

// 图标只接受 Thunderstore 自己的 CDN：渲染层的 CSP 也只放行了这些域名
function safeIconUrl(value) {
  if (typeof value !== 'string' || !value.startsWith('https://')) return null;
  try {
    const host = new URL(value).hostname.toLowerCase();
    if (host === 'thunderstore.io' || host.endsWith('.thunderstore.io')) return value;
  } catch {
    // 非法 URL 直接丢弃
  }
  return null;
}

function normalizePackage(pkg) {
  if (!pkg || !Array.isArray(pkg.versions) || pkg.versions.length === 0) return null;
  if (isExcludedPackage(pkg)) return null;

  const latest = pkg.versions.find((version) => version.is_active) || pkg.versions[0];
  let downloads = 0;
  for (const version of pkg.versions) {
    downloads += Number(version.downloads) || 0;
  }

  const versions = buildVersionList(pkg.versions);
  if (versions.length === 0) return null;

  const owner = String(pkg.owner || '');
  const name = String(pkg.name || '');

  return {
    uuid: String(pkg.uuid4 || ''),
    name,
    fullName: String(pkg.full_name || (owner && name ? `${owner}-${name}` : '')),
    owner,
    description: String(latest.description || ''),
    icon: safeIconUrl(latest.icon),
    version: String(latest.version_number || ''),
    downloads,
    updated: pkg.date_updated || latest.date_created || null,
    deprecated: Boolean(pkg.is_deprecated),
    pinned: Boolean(pkg.is_pinned),
    categories: Array.isArray(pkg.categories) ? pkg.categories : [],
    versions
  };
}

function comparePackages(a, b) {
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
  if (a.deprecated !== b.deprecated) return a.deprecated ? 1 : -1;
  if (a.downloads !== b.downloads) return b.downloads - a.downloads;
  return a.fullName.localeCompare(b.fullName);
}

/* ---------- 缓存读写 ---------- */

function assertGame(slug) {
  if (typeof slug !== 'string' || !GAME_PATTERN.test(slug)) throw new Error('游戏标识无效');
  return slug;
}

function cacheFile(slug) {
  return path.join(userData, 'mods-cache', `${slug}.json`);
}

function touch(payload) {
  // LRU：内存缓存只保留最近使用的 MAX_CACHED_COMMUNITIES 个社区
  memoryCache.delete(payload.slug);
  memoryCache.set(payload.slug, payload);
  while (memoryCache.size > MAX_CACHED_COMMUNITIES) {
    const oldest = memoryCache.keys().next().value;
    if (oldest === undefined) break;
    memoryCache.delete(oldest);
  }
  return payload;
}

// 给 payload 建索引（按 uuid / 包名查询都是 O(1)），并准备渲染层用的轻量列表文本
function finalizePayload(slug, packages, fetchedAt) {
  const payload = {
    slug,
    version: PACKAGES_CACHE_VERSION,
    packages,
    fetchedAt,
    revision: `${fetchedAt}`,
    byUuid: new Map(),
    byFullName: new Map(),
    uiText: null
  };
  for (const pkg of packages) {
    if (pkg.uuid) payload.byUuid.set(pkg.uuid, pkg);
    const lower = String(pkg.fullName || '').toLowerCase();
    if (lower) payload.byFullName.set(lower, pkg);
  }
  return payload;
}

async function readDiskCache(slug) {
  let raw;
  try {
    raw = await fs.promises.readFile(cacheFile(slug), 'utf8');
  } catch {
    return null;
  }

  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    // 缓存损坏：删除后按没有缓存处理，下次刷新会重新生成
    await removeQuietly(cacheFile(slug));
    return null;
  }

  if (
    !data ||
    data.version !== PACKAGES_CACHE_VERSION ||
    !Array.isArray(data.packages) ||
    typeof data.fetchedAt !== 'number'
  ) {
    return null;
  }

  // 缓存可能在排除规则更新前写入，读取时再过滤一遍，
  // 让这类包不必等下次网络刷新才从列表里消失
  const packages = data.packages.filter((pkg) => !isExcludedPackage(pkg));
  const payload = finalizePayload(slug, packages, data.fetchedAt);
  // 磁盘缓存与本次过滤结果不一致时回写，避免每次读盘都重复过滤
  if (packages.length !== data.packages.length) await writeDiskCache(payload);
  return payload;
}

function removeQuietly(target) {
  return fs.promises.rm(target, { force: true }).catch(() => {});
}

async function renameWithRetry(source, target) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      await fs.promises.rename(source, target);
      return;
    } catch (error) {
      const code = error && error.code;
      const transient = code === 'EPERM' || code === 'EBUSY' || code === 'EACCES' || code === 'ENOTEMPTY';
      if (!transient || attempt >= RENAME_RETRY_DELAYS.length) throw error;
      await new Promise((resolve) => setTimeout(resolve, RENAME_RETRY_DELAYS[attempt]));
    }
  }
}

// 先写临时文件再 rename：进程被杀时磁盘缓存要么完整、要么保持旧版本
async function writeDiskCache(payload) {
  const file = cacheFile(payload.slug);
  const temp = `${file}.${process.pid}.${Date.now()}.tmp`;
  try {
    await fs.promises.mkdir(path.dirname(file), { recursive: true });
    await fs.promises.writeFile(temp, JSON.stringify({ version: payload.version, packages: payload.packages, fetchedAt: payload.fetchedAt }));
    await renameWithRetry(temp, file);
  } catch (error) {
    await removeQuietly(temp);
    throw error;
  }
}

async function getPayload(slug) {
  const cached = memoryCache.get(slug);
  if (cached) return touch(cached);
  const disk = await readDiskCache(slug);
  if (disk) return touch(disk);
  return null;
}

/* ---------- 业务操作 ---------- */

function isStale(payload) {
  return !payload || Date.now() - payload.fetchedAt > FRESH_MS;
}

// 渲染层用的轻量列表：去掉 versions 字段，几万包时 IPC 数据量从几十 MB 降到二十多 MB 的 JSON 文本
function getUiText(payload) {
  if (payload.uiText === null) {
    const packages = payload.packages.map(({ versions, ...ui }) => ui);
    payload.uiText = JSON.stringify({ version: payload.version, packages, fetchedAt: payload.fetchedAt });
  }
  return payload.uiText;
}

function listResult(payload, knownRevision, extra) {
  const stale = isStale(payload);
  const result = {
    revision: payload ? payload.revision : null,
    stale,
    fetchedAt: payload ? payload.fetchedAt : null,
    ...extra
  };
  if (!payload || knownRevision === payload.revision) return result;

  // TextEncoder 生成的 Uint8Array 独占自己的 ArrayBuffer，可以安全转移（零拷贝）给主进程；
  // Buffer.from(string) 可能来自共享内存池，不能直接转移
  const bytes = new TextEncoder().encode(getUiText(payload));
  result.data = bytes.buffer;
  result.transfer = [bytes.buffer];
  return result;
}

// 主进程抓取完所有分片后把压缩字节转移进来；这里解压、解析、归一化、排序、落盘。
// onProgress(ratio) 用于状态栏显示整理进度，ratio 为 0~1。
async function ingest(slug, shards, fetchedAt, onProgress) {
  const packages = [];
  for (let shardIndex = 0; shardIndex < shards.length; shardIndex += 1) {
    const shard = shards[shardIndex];
    const buffer = Buffer.from(shard);
    // 分片接口返回 gzip；个别情况下（例如中间缓存已解压）直接就是 JSON
    const raw =
      buffer.length > 2 && buffer[0] === 0x1f && buffer[1] === 0x8b
        ? await new Promise((resolve, reject) =>
            zlib.gunzip(buffer, (error, result) => (error ? reject(error) : resolve(result)))
          )
        : buffer;

    let parsed;
    try {
      parsed = JSON.parse(raw.toString('utf8'));
    } catch (error) {
      throw new Error(`Thunderstore 分片数据解析失败：${error.message}`);
    }

    if (Array.isArray(parsed)) {
      // 每处理若干个包让出一次事件循环，让本线程仍然能响应取消等消息
      for (let index = 0; index < parsed.length; index += 1) {
        const normalized = normalizePackage(parsed[index]);
        if (normalized) packages.push(normalized);
        if (index % 5000 === 4999) {
          if (onProgress) {
            onProgress(
              (shardIndex / shards.length + index / parsed.length / shards.length) * 0.85
            );
          }
          await new Promise((resolve) => setImmediate(resolve));
        }
      }
    }

    if (onProgress) onProgress(((shardIndex + 1) / shards.length) * 0.85);
  }

  if (packages.length === 0) throw new Error('Thunderstore 未返回 Mod 列表');

  if (onProgress) onProgress(0.9);
  packages.sort(comparePackages);
  const payload = finalizePayload(slug, packages, fetchedAt);
  touch(payload);
  await writeDiskCache(payload);
  if (onProgress) onProgress(1);
  return payload;
}

async function versionsOf(payload, uuid) {
  const pkg = payload ? payload.byUuid.get(uuid) : null;
  if (!pkg || pkg.versions.length === 0) return null;
  return {
    uuid,
    namespace: String(pkg.owner || ''),
    name: String(pkg.name || ''),
    fullName: String(pkg.fullName || ''),
    owner: String(pkg.owner || ''),
    versions: enrichVersionList(pkg, pkg.versions)
  };
}

async function latestOf(payload, packageName) {
  const target = String(packageName || '')
    .trim()
    .toLowerCase();
  if (!target) return null;
  const pkg = payload ? payload.byFullName.get(target) : null;
  if (!pkg || pkg.versions.length === 0) return null;

  const latest = pkg.versions[0];
  return {
    uuid: pkg.uuid,
    namespace: pkg.owner || '',
    name: pkg.name || '',
    version: String(latest.versionNumber),
    fullName: `${pkg.fullName}-${latest.versionNumber}`,
    downloadUrl: buildVersionUrl(pkg.owner || '', pkg.name || '', latest.versionNumber),
    packageName: String(pkg.fullName || '')
  };
}

async function handle(message) {
  const slug = message.slug === undefined ? undefined : assertGame(message.slug);

  switch (message.type) {
    case 'status': {
      const payload = await getPayload(slug);
      return { have: Boolean(payload), stale: isStale(payload), revision: payload ? payload.revision : null };
    }
    case 'list': {
      const payload = await getPayload(slug);
      return listResult(payload, message.knownRevision, { cached: Boolean(payload) });
    }
    case 'ingest': {
      await ingest(slug, message.shards || [], Number(message.fetchedAt) || Date.now(), (ratio) => {
        // 同一个请求 id 的 progress 消息只更新进度，不会被主进程当作最终结果
        parentPort.postMessage({ id: message.id, progress: ratio });
      });
      const payload = await getPayload(slug);
      return listResult(payload, message.knownRevision, { cached: false });
    }
    case 'versions': {
      const payload = await getPayload(slug);
      return versionsOf(payload, String(message.uuid || ''));
    }
    case 'latest': {
      const payload = await getPayload(slug);
      return latestOf(payload, String(message.packageName || ''));
    }
    default:
      throw new Error(`未知的包列表操作：${message.type}`);
  }
}

// 请求 / 响应协议：{ id, type, ...参数 } → { id, ok, result | error }；
// 大体积结果把 ArrayBuffer 放进转移列表，主进程拿到的数据不需要再拷贝一次
parentPort.on('message', async (message) => {
  const id = message && message.id;
  try {
    const result = await handle(message || {});
    if (result && result.transfer) {
      const { transfer, ...rest } = result;
      parentPort.postMessage({ id, ok: true, result: rest }, transfer);
    } else {
      parentPort.postMessage({ id, ok: true, result });
    }
  } catch (error) {
    parentPort.postMessage({ id, ok: false, error: { message: String((error && error.message) || error) } });
  }
});

parentPort.postMessage({ type: 'ready' });
