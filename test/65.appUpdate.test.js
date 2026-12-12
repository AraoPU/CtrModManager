'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { checkForUpdate, compareVersions } = require('../src/main/appUpdate');

function fakeFetch(payload, status = 200) {
  return async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload
  });
}

const release = {
  tag_name: 'v1.2.0',
  name: 'v1.2.0',
  html_url: 'https://github.com/AraoPU/CtrModManager/releases/tag/v1.2.0',
  published_at: '2026-12-01T10:00:00Z',
  body: '更新说明',
  assets: [
    {
      name: 'CtrModManager-Setup-1.2.0.exe',
      size: 1024,
      browser_download_url:
        'https://github.com/AraoPU/CtrModManager/releases/download/v1.2.0/CtrModManager-Setup-1.2.0.exe',
      content_type: 'application/octet-stream'
    }
  ]
};

test('检查更新：发布版本更高时返回可用更新和安装包', async () => {
  const info = await checkForUpdate({
    currentVersion: '1.1.0',
    fetchImpl: fakeFetch(release)
  });

  assert.equal(info.available, true);
  assert.equal(info.currentVersion, '1.1.0');
  assert.equal(info.latestVersion, '1.2.0');
  assert.equal(info.notes, '更新说明');
  assert.equal(info.assets.length, 1);
  assert.match(info.assets[0].downloadUrl, /CtrModManager-Setup-1\.2\.0\.exe$/);
});

test('检查更新：版本相同或当前版本更高时不提示更新', async () => {
  const same = await checkForUpdate({
    currentVersion: '1.2.0',
    fetchImpl: fakeFetch(release)
  });
  assert.equal(same.available, false);

  const newer = await checkForUpdate({
    currentVersion: '1.3.0',
    fetchImpl: fakeFetch(release)
  });
  assert.equal(newer.available, false);
});

test('检查更新：仓库没有 Release 时返回 no-release', async () => {
  const info = await checkForUpdate({
    currentVersion: '1.1.0',
    fetchImpl: fakeFetch({}, 404)
  });

  assert.equal(info.available, false);
  assert.equal(info.reason, 'no-release');
});

test('检查更新：GitHub 请求失败时抛出可读错误', async () => {
  await assert.rejects(
    () =>
      checkForUpdate({
        currentVersion: '1.1.0',
        fetchImpl: fakeFetch({}, 500)
      }),
    /HTTP 500/
  );
});

test('版本比较：正式版本高于预发布版本', () => {
  assert.equal(compareVersions('1.2.0', '1.1.9'), 1);
  assert.equal(compareVersions('v1.2.0', '1.2.0'), 0);
  assert.equal(compareVersions('1.2.0-beta.1', '1.2.0'), -1);
  assert.equal(compareVersions('1.2.0-beta.2', '1.2.0-beta.1'), 1);
});
