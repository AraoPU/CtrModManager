'use strict';

// fsAtomic.js：原子写的正确性与并发安全性。

require('./helpers/electronStub');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { writeFileAtomic, writeFileAtomicSync } = require('../src/main/fsAtomic');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ctr-atomic-'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

function tempLeftovers(target) {
  return fs.readdirSync(path.dirname(target)).filter((name) => name.includes('.tmp'));
}

test('异步 / 同步原子写：内容完整，目录里不残留临时文件', async () => {
  const asyncTarget = path.join(dir, 'a', 'state.json');
  await writeFileAtomic(asyncTarget, '{"a":1}');
  assert.equal(fs.readFileSync(asyncTarget, 'utf8'), '{"a":1}');

  const syncTarget = path.join(dir, 'b', 'settings.json');
  writeFileAtomicSync(syncTarget, '{"b":2}');
  writeFileAtomicSync(syncTarget, '{"b":3}');
  assert.equal(fs.readFileSync(syncTarget, 'utf8'), '{"b":3}');

  assert.deepEqual(tempLeftovers(asyncTarget), []);
  assert.deepEqual(tempLeftovers(syncTarget), []);
});

test('写入失败时不留下临时文件，原文件保持旧内容', async () => {
  const target = path.join(dir, 'c', 'state.json');
  await writeFileAtomic(target, 'OLD');
  // 目标是一个已存在的目录：rename 必然失败且不可重试
  const blocked = path.join(dir, 'c', 'blocked');
  fs.mkdirSync(blocked);
  await assert.rejects(writeFileAtomic(blocked, 'x'));
  assert.equal(fs.statSync(blocked).isDirectory(), true);
  assert.deepEqual(tempLeftovers(target), []);
  assert.equal(fs.readFileSync(target, 'utf8'), 'OLD');
});

test('并发写同一个目标：结果一定是其中一次写入的完整内容', async () => {
  const target = path.join(dir, 'd', 'shared.json');
  const contents = Array.from({ length: 30 }, (_, index) => JSON.stringify({ index, pad: 'x'.repeat(200) }));
  await Promise.all(contents.map((content) => writeFileAtomic(target, content)));
  const final = fs.readFileSync(target, 'utf8');
  assert.ok(contents.includes(final), '最终内容必须是某一次写入的完整内容');
  assert.deepEqual(tempLeftovers(target), []);
});
