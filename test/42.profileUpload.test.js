'use strict';

// profileUpload.js 的用例：任务状态、进度推送、取消与响应错误处理。
// 不发起真实网络请求，transport 在测试里替换成可控实现。

require('./helpers/electronStub');
const test = require('node:test');
const assert = require('node:assert/strict');
const profiles = require('../src/main/profiles');
const profileUpload = require('../src/main/profileUpload');

const game = 'upload-game';
const CODE = '11111111-2222-4333-8444-555555555555';

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(predicate, timeout = 3000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeout) {
    if (predicate()) return;
    await wait(20);
  }
  throw new Error('等待上传状态超时');
}

test('上传任务：推送进度并在完成后返回分享码', async () => {
  const profile = await profiles.createProfile(game, '上传配置');
  const events = [];

  profileUpload.configure({
    onUpdate: (task) => events.push(task),
    transport: async (payload, { onProgress }) => {
      assert.ok(payload.startsWith('#r2modman\n'), '上传载荷应带 #r2modman 前缀');
      onProgress(0.5);
      await wait(20);
      return CODE;
    }
  });

  const task = profileUpload.start(game, profile.id, {
    gameName: '测试游戏',
    profileName: '上传配置'
  });
  assert.equal(task.status, 'preparing');
  assert.equal(task.gameName, '测试游戏');
  assert.equal(task.profileName, '上传配置');
  assert.equal(profileUpload.hasActive(), true);

  await waitFor(() => events.some((event) => event.status === 'done'));
  const done = events.find((event) => event.status === 'done');
  assert.equal(done.code, CODE);
  assert.equal(done.progress, 1);
  assert.equal(done.gameName, '测试游戏');
  assert.equal(done.profileName, '上传配置');
  assert.equal(profileUpload.hasActive(), false);
  assert.ok(
    events.some((event) => event.progress > 0 && event.progress < 1),
    '应有中间进度'
  );
});

test('上传任务：取消后状态为 cancelled，且不会继续完成', async () => {
  const profile = await profiles.createProfile(game, '取消配置');
  const events = [];
  let aborted = false;

  profileUpload.configure({
    onUpdate: (task) => events.push(task),
    transport: (_payload, { signal }) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => {
          aborted = true;
          reject(new Error('aborted'));
        });
      })
  });

  const task = profileUpload.start(game, profile.id);
  await waitFor(() => events.some((event) => event.status === 'uploading'));

  assert.equal(profileUpload.cancel(task.id), true);
  assert.equal(profileUpload.hasActive(), false);
  await wait(30);

  assert.equal(aborted, true);
  assert.equal(events.some((event) => event.status === 'done'), false);
  assert.equal(events[events.length - 1].status, 'cancelled');
});

test('上传任务：同一配置重复开始复用，其它配置会被拒绝', async () => {
  const profileA = await profiles.createProfile(game, '复用 A');
  const profileB = await profiles.createProfile(game, '复用 B');
  let release = null;
  const gate = new Promise((resolve) => {
    release = resolve;
  });

  profileUpload.configure({
    onUpdate: () => {},
    transport: async () => {
      await gate;
      return CODE;
    }
  });

  const first = profileUpload.start(game, profileA.id);
  const again = profileUpload.start(game, profileA.id);
  assert.equal(again.id, first.id, '同一配置重复开始应复用任务');
  assert.throws(() => profileUpload.start(game, profileB.id), /已有配置正在上传/);

  release();
  await waitFor(() => !profileUpload.hasActive());
});

test('上传响应：限流、网关错误、错误详情与无效 key 都有可读提示', () => {
  assert.throws(() => profileUpload.parseUploadResponse(429, ''), /操作太频繁/);
  assert.throws(() => profileUpload.parseUploadResponse(504, '<html>'), /服务暂时不可用/);
  assert.throws(
    () => profileUpload.parseUploadResponse(500, '{"detail":"boom"}'),
    /HTTP 500.*boom/
  );
  assert.throws(() => profileUpload.parseUploadResponse(200, '{}'), /未返回有效的分享码/);
  assert.equal(profileUpload.parseUploadResponse(200, JSON.stringify({ key: CODE })), CODE);
});
