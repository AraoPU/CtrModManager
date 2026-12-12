'use strict';

const RELEASES_API =
  'https://api.github.com/repos/AraoPU/CtrModManager/releases/latest';
const RELEASES_PAGE = 'https://github.com/AraoPU/CtrModManager/releases/latest';

function normalizeVersion(value) {
  return String(value || '')
    .trim()
    .replace(/^v/i, '');
}

function parseVersion(value) {
  const clean = normalizeVersion(value).split('+')[0];
  const dash = clean.indexOf('-');
  const main = dash >= 0 ? clean.slice(0, dash) : clean;
  const prerelease = dash >= 0 ? clean.slice(dash + 1) : '';
  const numbers = main.split('.').map((part) => {
    const match = /^\d+/.exec(part);
    return match ? Number(match[0]) : 0;
  });
  while (numbers.length < 3) numbers.push(0);
  return { numbers: numbers.slice(0, 3), prerelease };
}

// 返回值：a > b 为正数，a < b 为负数，相等为 0
function compareVersions(a, b) {
  const left = parseVersion(a);
  const right = parseVersion(b);

  for (let index = 0; index < 3; index += 1) {
    if (left.numbers[index] !== right.numbers[index]) {
      return left.numbers[index] > right.numbers[index] ? 1 : -1;
    }
  }

  if (!left.prerelease && !right.prerelease) return 0;
  if (!left.prerelease) return 1;
  if (!right.prerelease) return -1;
  return left.prerelease.localeCompare(right.prerelease, undefined, { numeric: true });
}

async function checkForUpdate(options = {}) {
  const currentVersion = normalizeVersion(options.currentVersion || '0.0.0');
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  if (typeof fetchImpl !== 'function') {
    throw new Error('当前环境不支持网络请求');
  }

  const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : 10000;
  let response;
  try {
    response = await fetchImpl(RELEASES_API, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': `CtrModManager/${currentVersion}`
      },
      signal: AbortSignal.timeout(timeoutMs)
    });
  } catch (error) {
    if (error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      throw new Error('检查更新超时，请稍后重试');
    }
    throw new Error(`无法连接 GitHub：${error && error.message ? error.message : '网络错误'}`);
  }

  if (response.status === 404) {
    return {
      available: false,
      reason: 'no-release',
      currentVersion,
      latestVersion: null,
      releaseUrl: RELEASES_PAGE,
      assets: []
    };
  }

  if (!response.ok) {
    throw new Error(`GitHub 返回 HTTP ${response.status}`);
  }

  let release;
  try {
    release = await response.json();
  } catch {
    throw new Error('GitHub 返回了无效数据');
  }

  const latestVersion = normalizeVersion(release.tag_name || release.name || '');
  if (!latestVersion) throw new Error('无法识别最新版本号');

  const assets = (Array.isArray(release.assets) ? release.assets : [])
    .map((asset) => ({
      name: String(asset.name || ''),
      size: Number(asset.size) || 0,
      downloadUrl: asset.browser_download_url || null,
      contentType: asset.content_type || ''
    }))
    .filter((asset) => asset.downloadUrl);

  return {
    available: compareVersions(latestVersion, currentVersion) > 0,
    currentVersion,
    latestVersion,
    releaseName: release.name || release.tag_name || '',
    releaseUrl: release.html_url || RELEASES_PAGE,
    publishedAt: release.published_at || null,
    notes: typeof release.body === 'string' ? release.body : '',
    assets
  };
}

module.exports = {
  checkForUpdate,
  compareVersions,
  normalizeVersion
};
