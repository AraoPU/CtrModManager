'use strict';

// profileTransfer.js 的用例：.r2z 导出 / 导入、危险内容过滤、本地 Mod 元数据识别。

require('./helpers/electronStub');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const AdmZip = require('adm-zip');

const profiles = require('../src/main/profiles');
const profileTransfer = require('../src/main/profileTransfer');
const { openZip } = require('../src/main/zipArchive');
const electron = globalThis.__ctrElectron;

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ctr-transfer-'));
const game = 'transfer-game';

test.after(() => {
  fs.rmSync(tempRoot, { recursive: true, force: true });
});

test('导出 .r2z：包含 export.r2x 与配置文件，排除 mods.yml / profile.json / .ctr / 插件 DLL', async () => {
  const profile = await profiles.createProfile(game, '导出配置');
  const dir = profile.dir;
  fs.mkdirSync(path.join(dir, 'BepInEx/config'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'BepInEx/plugins/SomeMod'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'BepInEx/config/Game.cfg'), 'enabled = true\n');
  fs.writeFileSync(path.join(dir, 'BepInEx/plugins/SomeMod/SomeMod.dll'), 'MZ');
  fs.writeFileSync(path.join(dir, 'BepInEx/plugins/SomeMod/manifest.json'), '{}');
  fs.writeFileSync(path.join(dir, 'Custom.ini'), 'x=1\n');
  fs.writeFileSync(path.join(dir, 'binary.bin'), Buffer.from([1, 2, 3]));

  const target = path.join(tempRoot, 'export.r2z');
  electron.state.savePath = target;
  electron.state.saveCanceled = false;

  const result = await profileTransfer.exportProfile(game, profile.id, null);
  assert.equal(result.path.toLowerCase().endsWith('.r2z'), true);

  const reader = await openZip(target);
  try {
    const names = reader.entries.map((entry) => entry.name).sort();
    assert.ok(names.includes('export.r2x'));
    assert.ok(names.includes('config/Game.cfg'), '配置文件应以 config/ 前缀打包');
    assert.ok(names.includes('Custom.ini'));
    assert.equal(names.includes('mods.yml'), false);
    assert.equal(names.includes('profile.json'), false);
    assert.equal(names.some((name) => name.startsWith('.ctr/')), false);
    assert.equal(names.some((name) => name.endsWith('.dll')), false);
    assert.equal(names.some((name) => name.endsWith('manifest.json')), false);
    assert.equal(names.includes('binary.bin'), false, '只导出文本类配置');

    const manifest = require('js-yaml').load(await reader.readText(reader.find('export.r2x')));
    assert.equal(manifest.profileName, '导出配置');
    assert.equal(manifest.exportedBy, 'CtrModManager', '导出包应带来源标记');
    assert.deepEqual(manifest.mods, []);
  } finally {
    await reader.close();
  }

  // 同一个包可以被导入端解析
  electron.state.openPaths = [target];
  electron.state.openCanceled = false;
  const parsed = await profileTransfer.chooseProfileArchive(null);
  assert.equal(parsed.profileName, '导出配置');
  assert.equal(parsed.exportedBy, 'CtrModManager');
  assert.deepEqual(parsed.mods, []);
});

test('导入 .r2z：config/ 还原到 BepInEx/config，危险扩展名 / profile.json / .ctr 一律跳过', async () => {
  const profile = await profiles.createProfile(game, '导入配置');
  const archive = path.join(tempRoot, 'malicious.r2z');
  const zip = new AdmZip();
  zip.addFile('export.r2x', Buffer.from('profileName: 恶意\nmods: []\n'));
  zip.addFile('config/Safe.cfg', Buffer.from('ok = 1\n'));
  zip.addFile('README.txt', Buffer.from('readme'));
  zip.addFile('profile.json', Buffer.from('{"name":"伪造"}'));
  zip.addFile('.ctr/installed.json', Buffer.from('{"mods":{}}'));
  zip.addFile('mods.yml', Buffer.from('- name: Fake\n'));
  zip.addFile('BepInEx/plugins/Evil.dll', Buffer.from('MZ'));
  zip.addFile('evil.bat', Buffer.from('echo x'));
  zip.addFile('../outside.txt', Buffer.from('escape'));
  zip.addFile('BepInEx/config/中文配置.cfg', Buffer.from('中文 = 1\n'));
  zip.writeZip(archive);

  const count = await profileTransfer.extractProfileFiles(game, profile.id, archive);
  // Safe.cfg / README.txt / 中文配置.cfg 之外，AdmZip 会把 `../outside.txt` 规范化成 `outside.txt`
  // （落在配置目录内部，仍然被包含在 safe 边界里）；危险扩展名 / profile.json / .ctr / mods.yml 都被跳过
  assert.equal(count, 4);

  const dir = profile.dir;
  assert.equal(fs.readFileSync(path.join(dir, 'BepInEx/config/Safe.cfg'), 'utf8'), 'ok = 1\n');
  assert.equal(fs.readFileSync(path.join(dir, 'BepInEx/config/中文配置.cfg'), 'utf8'), '中文 = 1\n');
  assert.equal(fs.readFileSync(path.join(dir, 'README.txt'), 'utf8'), 'readme');

  assert.equal(fs.readFileSync(path.join(dir, 'profile.json'), 'utf8').includes('伪造'), false);
  assert.equal(fs.existsSync(path.join(dir, '.ctr/installed.json')), false);
  assert.equal(fs.existsSync(path.join(dir, 'BepInEx/plugins/Evil.dll')), false);
  assert.equal(fs.existsSync(path.join(dir, 'evil.bat')), false);
  assert.equal(fs.existsSync(path.join(tempRoot, 'outside.txt')), false, '不允许写到配置目录之外');
  assert.equal(fs.existsSync(path.join(dir, 'outside.txt')), true, '规范化后的相对路径落在配置目录内部');
  assert.equal(
    fs.readFileSync(path.join(dir, 'mods.yml'), 'utf8').includes('Fake'),
    false,
    '配置包不能覆盖 mods.yml'
  );
});

test('本地 Mod 压缩包：从 manifest 读元数据，没有 manifest 时按文件名推断', async () => {
  const withManifest = path.join(tempRoot, 'with-manifest.zip');
  const zip = new AdmZip();
  zip.addFile(
    'manifest.json',
    Buffer.from(JSON.stringify({ name: 'CoolMod', version_number: '2.1.0', author: 'Someone' }))
  );
  zip.addFile('CoolMod.dll', Buffer.from('MZ'));
  zip.writeZip(withManifest);

  electron.state.openPaths = [withManifest];
  electron.state.openCanceled = false;
  const parsed = await profileTransfer.chooseModArchive(null);
  assert.equal(parsed.name, 'CoolMod');
  assert.equal(parsed.author, 'Someone');
  assert.equal(parsed.version, '2.1.0');

  const nested = path.join(tempRoot, 'nested.zip');
  const zip2 = new AdmZip();
  zip2.addFile(
    'Wrapper/manifest.json',
    Buffer.from(JSON.stringify({ name: 'NestedMod', version_number: '0.9.0', namespace: 'Ns' }))
  );
  zip2.addFile('Wrapper/NestedMod.dll', Buffer.from('MZ'));
  zip2.writeZip(nested);

  electron.state.openPaths = [nested];
  const parsedNested = await profileTransfer.chooseModArchive(null);
  assert.equal(parsedNested.name, 'NestedMod');
  assert.equal(parsedNested.author, 'Ns');

  // 没有 manifest：退化成从文件名解析 Author-Mod-1.2.3.zip
  const plain = path.join(tempRoot, 'Author-ModName-1.2.3.zip');
  const zip3 = new AdmZip();
  zip3.addFile('a.dll', Buffer.from('MZ'));
  zip3.writeZip(plain);
  electron.state.openPaths = [plain];
  const parsedPlain = await profileTransfer.chooseModArchive(null);
  assert.equal(parsedPlain.author, 'Author');
  assert.equal(parsedPlain.name, 'ModName');
  assert.equal(parsedPlain.version, '1.2.3');
});

test('分享码载荷：生成 #r2modman + base64(.r2z)，可还原出配置包', async () => {
  const profile = await profiles.createProfile(game, '分享配置');
  const configDir = path.join(profile.dir, 'BepInEx/config');
  fs.mkdirSync(configDir, { recursive: true });
  fs.writeFileSync(path.join(configDir, 'Share.cfg'), 'token = secret\n');

  const payload = await profileTransfer.buildProfileCodePayload(game, profile.id);
  assert.ok(payload.startsWith('#r2modman\n'), '载荷必须以 #r2modman 开头');

  // 去掉前缀后应能还原成可解析的 .r2z
  const archive = path.join(tempRoot, 'share-code.r2z');
  fs.writeFileSync(archive, Buffer.from(payload.slice('#r2modman\n'.length), 'base64'));

  const reader = await openZip(archive);
  try {
    const names = reader.entries.map((entry) => entry.name);
    assert.ok(names.includes('export.r2x'));
    assert.ok(names.includes('config/Share.cfg'));
    const manifest = require('js-yaml').load(await reader.readText(reader.find('export.r2x')));
    assert.equal(manifest.profileName, '分享配置');
    assert.equal(manifest.exportedBy, 'CtrModManager');
  } finally {
    await reader.close();
  }
});

test('分享码格式：接受 UUID 与纯字母数字，拒绝明显非法的内容', () => {
  assert.equal(profileTransfer.isValidProfileCode('11111111-2222-4333-8444-555555555555'), true);
  assert.equal(profileTransfer.isValidProfileCode('AbCd1234'), true);
  assert.equal(profileTransfer.isValidProfileCode('not a code!'), false);
  assert.equal(profileTransfer.isValidProfileCode(''), false);
});

test('导入来源：r2modman / TSM 精简格式保持未标记，Gale 的额外字段可识别来源', async () => {
  const minimal = path.join(tempRoot, 'minimal.r2z');
  const minimalZip = new AdmZip();
  minimalZip.addFile('export.r2x', Buffer.from('profileName: 精简配置\nmods: []\n'));
  minimalZip.writeZip(minimal);

  const parsedMinimal = await profileTransfer.parseProfileArchive(minimal);
  assert.equal(parsedMinimal.exportedBy, '');

  const gale = path.join(tempRoot, 'gale.r2z');
  const galeZip = new AdmZip();
  galeZip.addFile(
    'export.r2x',
    Buffer.from(
      'profileName: Gale 配置\nmods: []\ncommunity: lethal-company\nignoredUpdates: []\nexcludedFiles: []\n'
    )
  );
  galeZip.writeZip(gale);

  const parsedGale = await profileTransfer.parseProfileArchive(gale);
  assert.equal(parsedGale.exportedBy, 'Gale');
});
