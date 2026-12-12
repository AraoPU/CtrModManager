'use strict';

// zipArchive.js 的读写用例。
// 实现方法：压缩包样本来自三个互相独立的来源——AdmZip（dev 依赖）、本模块的 yazl 写入器、
// Python zipfile（store / 数据描述符 / zip64 / GBK 文件名 / 符号链接），
// 这样读取逻辑不只是在「自己写的包」上自洽，而是对多种工具产出的包都兼容。

require('./helpers/electronStub');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const AdmZip = require('adm-zip');

const { openZip, createZip, renameWithRetry, ZipAbortError, isAbortError } = require('../src/main/zipArchive');

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ctr-zip-'));

function fixture(name) {
  return path.join(tempRoot, name);
}

// 可复现的伪随机内容：同一个 seed 生成同样的字节，方便比对
function seededBytes(size, seed) {
  const buffer = Buffer.allocUnsafe(size);
  crypto.createHash('sha256').update(String(seed)).digest().copy(buffer, 0, 0, Math.min(32, size));
  for (let index = 32; index < size; index += 1) {
    buffer[index] = (buffer[index - 32] + index * 31 + seed) & 0xff;
  }
  return buffer;
}

// 0..255 循环的字节序列（与 makeFixtures.py 里 bytes(range(256)) * n 对应）
function repeatingBytes(length) {
  return Buffer.from(Uint8Array.from({ length }, (_, index) => index & 255));
}

function listFiles(dir) {
  const result = [];
  (function walk(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else result.push(full);
    }
  })(dir);
  return result;
}

function extractAll(zip, outDir, hooks) {
  return zip.extract(
    zip.fileEntries.map((entry) => ({ entry, target: path.join(outDir, ...entry.name.split('/')) })),
    hooks
  );
}

test.after(() => {
  fs.rmSync(tempRoot, { recursive: true, force: true });
});

test('rename 遇到 EPERM / EBUSY 会重试成功，非瞬时错误立即抛出', async () => {
  const source = fixture('retry-source.bin');
  const target = fixture('retry-target.bin');
  const originalRename = fs.promises.rename;

  fs.writeFileSync(source, 'payload');
  let attempts = 0;
  fs.promises.rename = async (from, to) => {
    attempts += 1;
    // 前两次模拟 Windows 上杀软 / 索引器的短暂占用，第三次真正落盘
    if (attempts <= 2) {
      const error = new Error('文件被占用');
      error.code = attempts === 1 ? 'EPERM' : 'EBUSY';
      throw error;
    }
    return originalRename.call(fs.promises, from, to);
  };

  try {
    await renameWithRetry(source, target);
    assert.equal(attempts, 3, '瞬时错误应重试到成功');
    assert.equal(fs.readFileSync(target, 'utf8'), 'payload');
    assert.equal(fs.existsSync(source), false, '源文件应已被 rename 移走');
  } finally {
    fs.promises.rename = originalRename;
  }

  // 非瞬时错误（例如路径不存在）不重试，直接抛给调用方
  fs.writeFileSync(source, 'payload-2');
  let calls = 0;
  fs.promises.rename = async () => {
    calls += 1;
    const error = new Error('路径不存在');
    error.code = 'ENOENT';
    throw error;
  };
  try {
    await assert.rejects(() => renameWithRetry(source, target));
    assert.equal(calls, 1, '非瞬时错误不应重试');
  } finally {
    fs.promises.rename = originalRename;
    fs.rmSync(source, { force: true });
  }
});

test('AdmZip 生成的 deflate 包：目录读取、小文件读取、流式解压内容逐字节一致', async () => {
  const target = fixture('adm.zip');
  const zip = new AdmZip();
  const big = seededBytes(5 * 1024 * 1024 + 17, 7);
  zip.addFile('manifest.json', Buffer.from('{"name":"Adm","version_number":"2.3.4"}'));
  zip.addFile('BepInEx/plugins/Adm/adm.dll', Buffer.from('MZ-adm-content'));
  zip.addFile('BepInEx/plugins/Adm/big.bundle', big);
  zip.addFile('BepInEx/plugins/Adm/empty', Buffer.alloc(0));
  zip.addFile('BepInEx/patchers/Adm/汉化/配置.cfg', Buffer.from('enabled = true\r\n'));
  zip.addFile('icon.png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]));
  zip.addFile('wrapper/readme.md', Buffer.from('docs'));
  zip.writeZip(target);

  const reader = await openZip(target);
  try {
    const names = reader.fileEntries.map((entry) => entry.name).sort();
    assert.deepEqual(names, [
      'BepInEx/patchers/Adm/汉化/配置.cfg',
      'BepInEx/plugins/Adm/adm.dll',
      'BepInEx/plugins/Adm/big.bundle',
      'BepInEx/plugins/Adm/empty',
      'icon.png',
      'manifest.json',
      'wrapper/readme.md'
    ]);

    const manifest = reader.find('manifest.json');
    assert.equal(await reader.readText(manifest), '{"name":"Adm","version_number":"2.3.4"}');
    assert.equal(reader.findIgnoreCase('MANIFEST.JSON'), manifest);
    assert.equal(reader.find('missing.txt'), null);
    assert.equal(await reader.readBuffer(null), null);

    const outDir = path.join(tempRoot, 'adm-out');
    const written = [];
    const count = await extractAll(reader, outDir, {
      onWritten: (item, index) => written.push([item.entry.name, index])
    });
    assert.equal(count, 7);
    assert.equal(written.length, 7);
    assert.equal(written[written.length - 1][1], 7);

    assert.ok(fs.readFileSync(path.join(outDir, 'BepInEx/plugins/Adm/big.bundle')).equals(big));
    assert.ok(
      fs.readFileSync(path.join(outDir, 'BepInEx/plugins/Adm/adm.dll')).equals(Buffer.from('MZ-adm-content'))
    );
    assert.equal(fs.statSync(path.join(outDir, 'BepInEx/plugins/Adm/empty')).size, 0);
    assert.equal(
      fs.readFileSync(path.join(outDir, 'BepInEx/patchers/Adm/汉化/配置.cfg'), 'utf8'),
      'enabled = true\r\n'
    );
    // 落盘后不应残留 .ctr-part 临时文件
    assert.equal(listFiles(outDir).filter((file) => file.endsWith('.ctr-part')).length, 0);
  } finally {
    await reader.close();
  }
  // 关闭之后文件句柄已释放：Windows 上此时才能删除压缩包
  fs.rmSync(target);
  assert.equal(fs.existsSync(target), false);
});

test('createZip（yazl）写出的包能被本模块和 AdmZip 同时正确读回', async () => {
  const sourceDir = path.join(tempRoot, 'src');
  fs.mkdirSync(path.join(sourceDir, 'config', 'sub'), { recursive: true });
  fs.writeFileSync(path.join(sourceDir, 'config', 'sub', 'a.cfg'), 'a = 1\n');
  fs.writeFileSync(path.join(sourceDir, 'config', '中文名.cfg'), '中文内容\n');
  const big = seededBytes(1024 * 1024, 11);
  fs.writeFileSync(path.join(sourceDir, 'big.bin'), big);

  const target = fixture('out.r2z');
  const writer = createZip(target);
  writer.addBuffer(Buffer.from('profileName: 测试\nmods: []\n'), 'export.r2x');
  writer.addFile(path.join(sourceDir, 'config', 'sub', 'a.cfg'), 'config/sub/a.cfg');
  writer.addFile(path.join(sourceDir, 'config', '中文名.cfg'), 'config/中文名.cfg');
  writer.addFile(path.join(sourceDir, 'big.bin'), 'config/sub/big.bin');
  writer.addEmptyDirectory('config/emptydir');
  await writer.end();
  assert.throws(() => writer.addBuffer(Buffer.from('x'), 'late.txt'), /已结束写入/);

  // 第三方实现 AdmZip 读回
  const adm = new AdmZip(target);
  assert.equal(adm.readAsText('export.r2x'), 'profileName: 测试\nmods: []\n');
  assert.equal(adm.readAsText('config/sub/a.cfg'), 'a = 1\n');
  assert.equal(adm.readAsText('config/中文名.cfg'), '中文内容\n');

  // 本模块读回
  const reader = await openZip(target);
  try {
    assert.equal(reader.entries.filter((entry) => entry.directory).length, 1);
    assert.ok((await reader.readBuffer(reader.find('config/sub/big.bin'))).equals(big));
    assert.equal(await reader.readText(reader.find('config/中文名.cfg')), '中文内容\n');
  } finally {
    await reader.close();
  }
});

test('写入目标已存在时：新内容覆盖旧内容，其它文件不受影响', async () => {
  const target = fixture('overwrite.zip');
  const zip = new AdmZip();
  zip.addFile('a.txt', Buffer.from('NEW-A'));
  zip.addFile('b.txt', Buffer.from('NEW-B'));
  zip.writeZip(target);

  const outDir = path.join(tempRoot, 'overwrite-out');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'a.txt'), 'OLD-A');
  fs.writeFileSync(path.join(outDir, 'untouched.txt'), 'KEEP');

  const reader = await openZip(target);
  try {
    await extractAll(reader, outDir);
  } finally {
    await reader.close();
  }
  assert.equal(fs.readFileSync(path.join(outDir, 'a.txt'), 'utf8'), 'NEW-A');
  assert.equal(fs.readFileSync(path.join(outDir, 'b.txt'), 'utf8'), 'NEW-B');
  assert.equal(fs.readFileSync(path.join(outDir, 'untouched.txt'), 'utf8'), 'KEEP');
});

test('声明尺寸造假：解压报错并带上失败条目与已成功数量，已存在的目标文件保持原样', async () => {
  const target = fixture('liar.zip');
  const zip = new AdmZip();
  zip.addFile('first.txt', Buffer.from('first'));
  zip.addFile('second.txt', Buffer.from('second-content'));
  zip.writeZip(target);

  // 把中央目录里 second.txt 的解压后尺寸改大，模拟声明尺寸造假的压缩包
  const buffer = fs.readFileSync(target);
  const centralSignature = Buffer.from([0x50, 0x4b, 0x01, 0x02]);
  let patched = 0;
  for (let offset = 0; offset <= buffer.length - 46; offset += 1) {
    if (!buffer.subarray(offset, offset + 4).equals(centralSignature)) continue;
    const nameLength = buffer.readUInt16LE(offset + 28);
    const name = buffer.subarray(offset + 46, offset + 46 + nameLength).toString('utf8');
    if (name === 'second.txt') {
      buffer.writeUInt32LE(4096, offset + 24);
      patched += 1;
    }
  }
  assert.equal(patched, 1, '应当恰好找到一条 second.txt 的中央目录项');
  fs.writeFileSync(target, buffer);

  const outDir = path.join(tempRoot, 'liar-out');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'second.txt'), 'OLD-SECOND');

  const reader = await openZip(target);
  let failure = null;
  try {
    await extractAll(reader, outDir);
  } catch (error) {
    failure = error;
  } finally {
    await reader.close();
  }

  assert.ok(failure, '解压应当失败');
  assert.equal(failure.failedItem.entry.name, 'second.txt');
  assert.equal(failure.extractedCount, 1);
  assert.equal(fs.readFileSync(path.join(outDir, 'first.txt'), 'utf8'), 'first');
  assert.equal(fs.readFileSync(path.join(outDir, 'second.txt'), 'utf8'), 'OLD-SECOND');
  assert.equal(fs.existsSync(path.join(outDir, 'second.txt.ctr-part')), false);
});

test('取消：onWritten 里触发 AbortSignal，之后的文件不再写入并抛 ZipAbortError', async () => {
  const target = fixture('cancel.zip');
  const zip = new AdmZip();
  for (let index = 0; index < 4; index += 1) zip.addFile(`f${index}.bin`, seededBytes(64 * 1024, index));
  zip.writeZip(target);

  const outDir = path.join(tempRoot, 'cancel-out');
  const controller = new AbortController();
  const reader = await openZip(target);
  let failure = null;
  try {
    await extractAll(reader, outDir, {
      signal: controller.signal,
      onWritten: (item, writtenCount) => {
        if (writtenCount === 1) controller.abort();
      }
    });
  } catch (error) {
    failure = error;
  } finally {
    await reader.close();
  }

  assert.ok(failure instanceof ZipAbortError, `应当是 ZipAbortError，实际为 ${failure && failure.name}`);
  assert.equal(isAbortError(failure), true);
  assert.equal(failure.extractedCount, 1);
  assert.equal(fs.existsSync(path.join(outDir, 'f0.bin')), true);
  assert.equal(fs.existsSync(path.join(outDir, 'f1.bin')), false);
  assert.equal(fs.existsSync(path.join(outDir, 'f2.bin')), false);
});

// ---------- Python zipfile 生成的边界样本 ----------

let pythonFixtures = null;
try {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ctr-zip-py-'));
  const output = execFileSync('python', [path.join(__dirname, 'helpers', 'makeFixtures.py'), dir], {
    encoding: 'utf8',
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe']
  });
  pythonFixtures = { dir, names: output.split(/\r?\n/).filter(Boolean) };
} catch {
  pythonFixtures = null;
}

const pythonOnly = pythonFixtures ? {} : { skip: '当前环境没有可用的 python' };

test('Python：store 条目与 UTF-8 中文文件名', pythonOnly, async () => {
  const reader = await openZip(path.join(pythonFixtures.dir, 'stored.zip'));
  try {
    const names = reader.fileEntries.map((entry) => entry.name).sort();
    assert.deepEqual(names, ['BepInEx/plugins/Stored/Stored.dll', 'empty.txt', 'manifest.json', '中文目录/配置.cfg']);
    assert.equal(await reader.readText(reader.find('manifest.json')), '{"name":"Stored","version_number":"1.0.0"}');

    const dll = reader.find('BepInEx/plugins/Stored/Stored.dll');
    assert.equal(dll.size, 2 + 256 * 64);
    assert.ok(
      (await reader.readBuffer(dll)).equals(Buffer.concat([Buffer.from('MZ'), repeatingBytes(256 * 64)]))
    );
    assert.equal(await reader.readText(reader.find('中文目录/配置.cfg')), 'enabled = true\n');
  } finally {
    await reader.close();
  }
});

test('Python：流式写入（数据描述符）与 zip64 条目都能读出正确尺寸和内容', pythonOnly, async () => {
  const descriptor = await openZip(path.join(pythonFixtures.dir, 'descriptor.zip'));
  try {
    const bundle = descriptor.find('plugins/Big/Big.bundle');
    assert.equal(bundle.size, 256 * 4096);
    assert.ok((await descriptor.readBuffer(bundle)).equals(repeatingBytes(256 * 4096)));
    assert.equal(await descriptor.readText(descriptor.find('README.md')), 'hello\n');
  } finally {
    await descriptor.close();
  }

  const zip64 = await openZip(path.join(pythonFixtures.dir, 'zip64.zip'));
  try {
    assert.equal(await zip64.readText(zip64.find('plugins/Z64/Z64.dll')), 'zip64-entry');
  } finally {
    await zip64.close();
  }
});

test('Python：GBK 文件名按 GBK 解码，不是乱码', pythonOnly, async () => {
  const reader = await openZip(path.join(pythonFixtures.dir, 'gbk-names.zip'));
  try {
    assert.deepEqual(
      reader.fileEntries.map((entry) => entry.name).sort(),
      ['BepInEx/plugins/中文插件/中文插件.dll', '插件/配置文件.cfg']
    );
    assert.equal(await reader.readText(reader.find('插件/配置文件.cfg')), 'enabled = true\n');
  } finally {
    await reader.close();
  }
});

test('Python：Unix 符号链接与显式目录条目被正确识别', pythonOnly, async () => {
  const reader = await openZip(path.join(pythonFixtures.dir, 'unix.zip'));
  try {
    assert.equal(reader.find('link.dll').symlink, true);
    assert.equal(reader.find('real.txt').symlink, false);
    assert.equal(reader.entries.filter((entry) => entry.directory).length, 1);
    assert.equal(reader.fileEntries.length, 2);
  } finally {
    await reader.close();
  }
});

test('非 zip 文件与损坏文件给出明确错误', async () => {
  const notZip = fixture('not-a-zip.bin');
  fs.writeFileSync(notZip, Buffer.from('this is not a zip file at all, just plain text..............'));
  await assert.rejects(openZip(notZip));

  const truncated = fixture('truncated.zip');
  const zip = new AdmZip();
  zip.addFile('a.txt', Buffer.from('a'));
  zip.writeZip(truncated);
  fs.writeFileSync(truncated, fs.readFileSync(truncated).subarray(0, 12));
  await assert.rejects(openZip(truncated));
});

test.after(() => {
  if (pythonFixtures) fs.rmSync(pythonFixtures.dir, { recursive: true, force: true });
});
