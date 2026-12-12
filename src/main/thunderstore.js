'use strict';

// Thunderstore 接口层（主进程侧）：只负责网络请求，并把重活转交给 worker 线程。
//
// 实现方法：
// - 包列表（分片接口）的解压 / 解析 / 归一化 / 排序 / 落盘全部在 packagesWorker.js 里完成。
//   主进程抓完分片后把压缩字节的 ArrayBuffer 以「转移」方式发给 worker（零拷贝），
//   worker 回传渲染层所需的轻量列表时同样转移 ArrayBuffer，主进程全程只做引用传递。
// - worker 的启动方式：打包后源码位于 asar 包内，而 worker 线程能否直接按路径加载 asar 内的脚本
//   随 Electron 版本而异。这里统一由主进程（已支持 asar）读出 worker 源码，再以 eval 方式启动；
//   worker 内部只使用内置模块，不依赖任何 asar 路径解析。
// - 同一个社区的并发刷新请求合并成一个（packagesInflight），避免打开游戏时触发多次整表下载。

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { promisify } = require('node:util');
const { Worker } = require('node:worker_threads');
const { app } = require('electron');

const gunzipAsync = promisify(zlib.gunzip);

const COMMUNITY_ENDPOINT = 'https://thunderstore.io/api/experimental/community/';
const BASE_URL = 'https://thunderstore.io';
const MAX_PAGES = 20;
const GAME_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/i;
// 分片并发抓取数：既不占满连接，也避免所有分片的压缩字节同时堆在内存里
const SHARD_CONCURRENCY = 4;
const USER_AGENT = { 'User-Agent': 'CtrModManager/0.1', Accept: 'application/json' };

async function requestJson(url) {
  const response = await fetch(url, {
    headers: USER_AGENT,
    signal: AbortSignal.timeout(20000)
  });

  if (!response.ok) {
    throw new Error(`Thunderstore 返回状态 ${response.status}`);
  }

  return response.json();
}

async function fetchCommunities() {
  let url = `${COMMUNITY_ENDPOINT}?page=1`;
  const games = new Map();

  for (let page = 0; page < MAX_PAGES && url; page += 1) {
    const data = await requestJson(url);
    const results = Array.isArray(data && data.results) ? data.results : [];

    for (const community of results) {
      if (!community || typeof community.identifier !== 'string') continue;
      const identifier = community.identifier;
      if (games.has(identifier)) continue;
      games.set(identifier, {
        identifier,
        name: String(community.name || identifier),
        wikiUrl: community.wiki_url || null,
        discordUrl: community.discord_url || null
      });
    }

    url = data && data.pagination ? data.pagination.next_link : null;
    if (results.length === 0) break;
  }

  if (games.size === 0) {
    throw new Error('Thunderstore 未返回游戏列表');
  }

  return [...games.values()];
}

function isGzip(buffer) {
  // ArrayBuffer 不能直接用下标访问，需要先转成 Uint8Array 视图
  const bytes = new Uint8Array(buffer);
  return bytes.length > 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

// 只取响应体的原始字节（ArrayBuffer），不做解压和解析——重活交给 worker
async function fetchRawBody(url) {
  const response = await fetch(url, {
    headers: USER_AGENT,
    signal: AbortSignal.timeout(60000)
  });

  if (!response.ok) {
    throw new Error(`Thunderstore 返回状态 ${response.status}`);
  }

  return response.arrayBuffer();
}

// 小体积 gzip JSON（例如分片索引）：在主进程里解压即可，耗时以毫秒计
async function fetchGzipJson(url) {
  const buffer = await fetchRawBody(url);
  const raw = isGzip(buffer) ? await gunzipAsync(Buffer.from(buffer)) : Buffer.from(buffer);
  try {
    return JSON.parse(raw.toString('utf8'));
  } catch (error) {
    throw new Error(`Thunderstore 数据解析失败：${error.message}`);
  }
}

// 限制并发数的 map：分片数量多时按 SHARD_CONCURRENCY 一批一批抓，结果保持原有顺序
async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let cursor = 0;

  async function run() {
    for (;;) {
      const index = cursor;
      cursor += 1;
      if (index >= items.length) return;
      results[index] = await worker(items[index], index);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()));
  return results;
}

function assertGame(game) {
  if (typeof game !== 'string' || !GAME_PATTERN.test(game)) {
    throw new Error('游戏标识无效');
  }
  return game;
}

/* ---------- worker 管理 ---------- */

let worker = null;
let requestSequence = 0;
const pending = new Map();

function getWorker() {
  if (worker) return worker;

  const source = fs.readFileSync(path.join(__dirname, 'packagesWorker.js'), 'utf8');
  const instance = new Worker(source, {
    eval: true,
    workerData: { userData: app.getPath('userData') }
  });

  instance.on('message', (message) => {
    if (!message || typeof message.id !== 'number') return;
    const entry = pending.get(message.id);
    if (!entry || entry.worker !== instance) return;
    // worker 在长时间任务里上报的中间进度：不结束当前请求
    if (typeof message.progress === 'number') {
      if (entry.onProgress) {
        try {
          entry.onProgress(message.progress);
        } catch {
          // 进度回调异常不能影响真正的请求结果
        }
      }
      return;
    }
    pending.delete(message.id);
    if (message.ok) entry.resolve(message.result);
    else entry.reject(new Error((message.error && message.error.message) || '包列表处理失败'));
  });

  // worker 崩溃（例如内存不足）时：拒绝所有等待中的请求，下一次调用会重新启动 worker
  instance.on('error', (error) => {
    failAll(instance, error);
    if (worker === instance) worker = null;
  });
  instance.on('exit', () => {
    failAll(instance, new Error('包列表处理线程已退出'));
    if (worker === instance) worker = null;
  });
  // 不阻止进程退出；应用退出时由 disposeWorker() 主动结束
  instance.unref();

  worker = instance;
  return instance;
}

function failAll(instance, error) {
  for (const [id, entry] of pending) {
    if (entry.worker !== instance) continue;
    pending.delete(id);
    entry.reject(error instanceof Error ? error : new Error(String(error)));
  }
}

function callWorker(type, fields, transfer, onProgress) {
  const instance = getWorker();
  return new Promise((resolve, reject) => {
    const id = (requestSequence = (requestSequence + 1) % 2147483647);
    pending.set(id, { resolve, reject, worker: instance, onProgress });
    try {
      instance.postMessage({ id, type, ...fields }, transfer || []);
    } catch (error) {
      pending.delete(id);
      reject(error);
    }
  });
}

async function disposeWorker() {
  const instance = worker;
  worker = null;
  failAll(instance, new Error('应用正在退出'));
  if (instance) await instance.terminate();
}

/* ---------- 包列表 ---------- */

function revisionArg(value) {
  return typeof value === 'string' && value ? value : null;
}

// slug → { promise, listeners:Set, lastProgress }
const packagesInflight = new Map();

function progressPayload(percent, label) {
  return { percent: Math.max(0, Math.min(1, percent)), label };
}

// 把进度同时发给所有关注同一次刷新请求的窗口；后加入的监听者先收到最后一次进度
function emitRefreshProgress(entry, payload) {
  if (!entry) return;
  entry.lastProgress = payload;
  for (const listener of entry.listeners) {
    try {
      listener(payload);
    } catch {
      // 单个监听者异常不能影响刷新本身
    }
  }
}

// 刷新包列表：force 为 true 时强制走网络；为 false 时缓存仍然新鲜就直接返回缓存。
// 返回 { revision, stale, fetchedAt, data }：data 是渲染层列表的 JSON 文本字节（ArrayBuffer），
// 调用方传入的 knownRevision 与当前一致时 data 为空（不需要重新传输）。
// onProgress({ percent, label })：主进程/渲染层状态栏用的下载与整理进度。
async function refreshCommunityPackages(game, force, knownRevision, onProgress) {
  const slug = assertGame(game);

  if (!force) {
    const status = await callWorker('status', { slug });
    if (!status.stale) {
      if (onProgress) onProgress(progressPayload(1, '模组列表已是最新'));
      return callWorker('list', { slug, knownRevision: revisionArg(knownRevision) });
    }
  }

  let entry = packagesInflight.get(slug);
  if (entry) {
    if (onProgress) {
      entry.listeners.add(onProgress);
      if (entry.lastProgress) onProgress(entry.lastProgress);
    }
    try {
      return await entry.promise;
    } finally {
      if (onProgress) entry.listeners.delete(onProgress);
    }
  }

  entry = { listeners: new Set(), lastProgress: null, promise: null };
  if (onProgress) entry.listeners.add(onProgress);

  entry.promise = (async () => {
    emitRefreshProgress(entry, progressPayload(0.02, '正在获取模组列表'));

    const index = await fetchGzipJson(
      `${BASE_URL}/c/${encodeURIComponent(slug)}/api/v1/package-listing-index/`
    );

    if (!Array.isArray(index) || index.length === 0) {
      throw new Error('Thunderstore 未返回 Mod 列表');
    }

    let completed = 0;
    emitRefreshProgress(entry, progressPayload(0.06, `正在下载模组列表（0/${index.length}）`));
    const shards = await mapLimit(index, SHARD_CONCURRENCY, async (url) => {
      const body = await fetchRawBody(url);
      completed += 1;
      emitRefreshProgress(
        entry,
        progressPayload(
          0.06 + 0.54 * (completed / index.length),
          `正在下载模组列表（${completed}/${index.length}）`
        )
      );
      return body;
    });

    emitRefreshProgress(entry, progressPayload(0.62, '正在整理模组列表'));
    await callWorker(
      'ingest',
      { slug, shards, fetchedAt: Date.now(), knownRevision: revisionArg(knownRevision) },
      shards,
      (ratio) => {
        const safeRatio = Math.max(0, Math.min(1, Number(ratio) || 0));
        emitRefreshProgress(
          entry,
          progressPayload(0.62 + 0.35 * safeRatio, '正在整理模组列表')
        );
      }
    );

    const list = await callWorker('list', { slug, knownRevision: revisionArg(knownRevision) });
    emitRefreshProgress(entry, progressPayload(1, '模组列表已更新'));
    return list;
  })().finally(() => {
    packagesInflight.delete(slug);
  });

  packagesInflight.set(slug, entry);
  try {
    return await entry.promise;
  } finally {
    if (onProgress) entry.listeners.delete(onProgress);
  }
}

async function listCommunityPackages(game, knownRevision, onProgress) {
  const slug = assertGame(game);
  const result = await callWorker('list', { slug, knownRevision: revisionArg(knownRevision) });

  // 只有「完全没有缓存」（首次使用 / 缓存被清理）才当场抓取。
  // 缓存只是过期时不能在这里同步刷新：调用方可能已持有同一 revision 的数据（data 为空属正常），
  // 由它根据 stale 标记决定是否后台刷新，否则打开游戏会被整表下载阻塞几十秒。
  if (!result.cached) return refreshCommunityPackages(slug, true, knownRevision, onProgress);
  return result;
}

// 主进程内部需要包对象时用：把 worker 返回的 JSON 字节解析成对象
function decodePackageList(result) {
  if (!result || !result.data) return null;
  return JSON.parse(new TextDecoder().decode(new Uint8Array(result.data)));
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VERSIONS_TTL = 10 * 60 * 1000;
const VERSIONS_CACHE_LIMIT = 200;
// 单个包的版本列表兜底缓存：正常情况下列表缓存已经覆盖，这里只在列表缓存没有该包时起作用
const versionsCache = new Map();

function rememberVersions(key, entry) {
  if (versionsCache.size >= VERSIONS_CACHE_LIMIT) {
    const oldest = versionsCache.keys().next().value;
    if (oldest !== undefined) versionsCache.delete(oldest);
  }
  versionsCache.set(key, entry);
}

function buildVersionUrl(owner, name, versionNumber) {
  return `https://thunderstore.io/package/download/${encodeURIComponent(owner)}/${encodeURIComponent(
    name
  )}/${encodeURIComponent(versionNumber)}/`;
}

async function fetchPackageVersions(community, uuid) {
  const slug = assertGame(community);
  if (typeof uuid !== 'string' || !UUID_PATTERN.test(uuid)) {
    throw new Error('Mod 标识无效');
  }

  // 列表缓存里已经带轻量版本列表，命中就直接返回，不发网络请求
  const fromList = await callWorker('versions', { slug, uuid });
  if (fromList) return fromList;

  const cacheKey = `${slug}:${uuid}`;
  const cached = versionsCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < VERSIONS_TTL) {
    return cached.data;
  }

  const url = `${BASE_URL}/c/${encodeURIComponent(slug)}/api/v1/package/${uuid}/`;
  let response = null;
  let lastError = null;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      response = await fetch(url, {
        headers: USER_AGENT,
        signal: AbortSignal.timeout(45000)
      });

      // 只有网络错误、超时和 5xx/429 才值得重试
      if (response.ok || (response.status < 500 && response.status !== 429)) break;
    } catch (error) {
      lastError = error;
      response = null;
      if (attempt === 3) throw error;
    }

    if (attempt < 3) {
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }

  if (!response) throw lastError || new Error('Thunderstore 请求失败');
  if (!response.ok) {
    throw new Error(`Thunderstore 返回状态 ${response.status}`);
  }

  const pkg = await response.json();
  const versions = [];
  if (Array.isArray(pkg.versions)) {
    const list = pkg.versions
      .filter((version) => version && version.is_active !== false)
      .map((version) => ({
        versionNumber: String(version.version_number || ''),
        downloads: Number(version.downloads) || 0,
        dateCreated: version.date_created || null
      }))
      .sort((a, b) => String(b.dateCreated || '').localeCompare(String(a.date_created || '')));

    const owner = String(pkg.owner || '');
    const name = String(pkg.name || '');
    const baseFullName = String(pkg.full_name || `${owner}-${name}`);
    for (const version of list) {
      versions.push({
        ...version,
        fullName: `${baseFullName}-${version.versionNumber}`,
        downloadUrl: buildVersionUrl(owner, name, version.versionNumber)
      });
    }
  }

  if (versions.length === 0) {
    throw new Error('该 Mod 没有可用版本');
  }

  const data = {
    uuid,
    namespace: String(pkg.namespace || ''),
    name: String(pkg.name || ''),
    fullName: String(pkg.full_name || ''),
    owner: String(pkg.owner || ''),
    versions
  };

  rememberVersions(cacheKey, { data, fetchedAt: Date.now() });
  return data;
}

// 安装依赖时用：按包名（Author-ModName）在社区清单里查最新版本。
// 只读缓存，避免安装途中触发几十 MB 的列表下载；没有缓存时返回 null，调用方退回声明版本。
async function resolveLatestPackage(community, packageName) {
  if (typeof community !== 'string' || !GAME_PATTERN.test(community)) return null;
  return callWorker('latest', { slug: community, packageName: String(packageName || '') });
}

module.exports = {
  fetchCommunities,
  listCommunityPackages,
  refreshCommunityPackages,
  fetchPackageVersions,
  resolveLatestPackage,
  decodePackageList,
  disposeWorker
};
