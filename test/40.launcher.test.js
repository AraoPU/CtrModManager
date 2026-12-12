'use strict';

// launcher.js 的用例：游戏目录文件同步、备份、Steam 检测（异步 + 缓存）。
// 全部直接调用函数，不启动游戏、不调用 Steam —— 不会弹出任何窗口。

require('./helpers/electronStub');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const profiles = require('../src/main/profiles');
const launcher = require('../src/main/launcher');
const electron = globalThis.__ctrElectron;

// 测试不调用 reg.exe（部分环境的安全策略会拦截），只用环境变量里的假 Steam 目录
process.env.CTR_DISABLE_REGISTRY = '1';

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ctr-launcher-'));
const game = 'launcher-game';

test.after(() => {
  fs.rmSync(tempRoot, { recursive: true, force: true });
});

async function makeProfileWithLoader() {
  const profile = await profiles.createProfile(game, `配置-${Math.random().toString(36).slice(2, 6)}`);
  // BepInEx 注入文件放在 Profile 根目录
  fs.writeFileSync(path.join(profile.dir, 'winhttp.dll'), Buffer.from('unitydoorstop-shim'));
  fs.writeFileSync(path.join(profile.dir, 'doorstop_config.ini'), '[General]\nenabled=false\n');
  return profile;
}

function makeGameDir(name) {
  const dir = path.join(tempRoot, name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'Game.exe'), 'MZ');
  return dir;
}

test('同步 Profile 根目录文件：注入 DLL 会复制进游戏目录，profile.json 不会', async () => {
  const profile = await makeProfileWithLoader();
  const gameDir = makeGameDir('game-a');

  const result = launcher.linkProfileFiles(game, gameDir, profile.dir);
  assert.equal(result.failed.length, 0);
  assert.equal(fs.readFileSync(path.join(gameDir, 'winhttp.dll'), 'utf8'), 'unitydoorstop-shim');
  assert.ok(fs.existsSync(path.join(gameDir, 'doorstop_config.ini')));
  assert.equal(fs.existsSync(path.join(gameDir, 'profile.json')), false, '配置清单不能进游戏目录');
  assert.equal(fs.existsSync(path.join(gameDir, 'mods.yml')), false);

  // 原版启动：不再清理游戏目录里的注入文件
  const vanilla = launcher.linkProfileFiles(game, gameDir, null);
  assert.equal(vanilla.failed.length, 0);
  assert.equal(fs.existsSync(path.join(gameDir, 'winhttp.dll')), true);
  assert.equal(fs.existsSync(path.join(gameDir, 'Game.exe')), true, '游戏自己的文件不能删');
});

test('覆盖游戏目录同名文件前备份用户原件，之后不再自动还原', async () => {
  const profile = await makeProfileWithLoader();
  const gameDir = makeGameDir('game-backup');
  const manifestPath = path.join(electron.userData, 'linked-files', `${game}.json`);
  fs.rmSync(manifestPath, { force: true });

  // 用户自己在游戏目录里放了一份 winhttp.dll，内容与本工具的注入文件不同
  fs.writeFileSync(path.join(gameDir, 'winhttp.dll'), Buffer.from('user-own-winhttp'));

  launcher.linkProfileFiles(game, gameDir, profile.dir);
  assert.equal(
    fs.readFileSync(path.join(gameDir, 'winhttp.dll'), 'utf8'),
    'unitydoorstop-shim',
    '以 Mod 启动时注入文件应覆盖同名文件'
  );
  assert.equal(
    fs.readFileSync(path.join(gameDir, 'winhttp.dll.ctr-backup'), 'utf8'),
    'user-own-winhttp',
    '用户原件应被备份下来'
  );

  // 再次同步时不能用自己的旧文件把备份冲掉
  launcher.linkProfileFiles(game, gameDir, profile.dir);
  assert.equal(
    fs.readFileSync(path.join(gameDir, 'winhttp.dll.ctr-backup'), 'utf8'),
    'user-own-winhttp'
  );

  // 原版启动：不删注入文件，也不自动还原备份
  launcher.linkProfileFiles(game, gameDir, null);
  assert.equal(
    fs.readFileSync(path.join(gameDir, 'winhttp.dll.ctr-backup'), 'utf8'),
    'user-own-winhttp',
    '备份文件应保留'
  );
  assert.equal(
    fs.readFileSync(path.join(gameDir, 'winhttp.dll'), 'utf8'),
    'unitydoorstop-shim',
    '原版启动不再自动还原用户原件'
  );
});

test('同步清单损坏：读取时按空清单处理，下次同步会重写为有效内容', async () => {
  const profile = await makeProfileWithLoader();
  const gameDir = makeGameDir('game-c');
  const manifestPath = path.join(electron.userData, 'linked-files', `${game}.json`);
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  fs.writeFileSync(manifestPath, '{ broken json');

  // 读取时按空清单处理，同时删掉损坏的文件；同步后写入新清单
  assert.deepEqual(launcher.linkProfileFiles(game, gameDir, profile.dir).failed, []);
  assert.equal(fs.existsSync(manifestPath), true, '写入新清单');
  const content = fs.readFileSync(manifestPath, 'utf8');
  assert.equal(content.includes('broken'), false, '损坏的清单应被新内容替换');
});

test('带空格的配置路径：{preloader} 替换后仍是单个启动参数', () => {
  const preloader =
    'C:/Users/Test User/AppData/Roaming/CtrModManager/profiles/game/My Profile/BepInEx/core/BepInEx.Preloader.dll';

  assert.deepEqual(
    launcher.expandLaunchArgs(
      '--doorstop-enabled true --doorstop-target-assembly {preloader} --doorstop-target "{preloader}"',
      preloader
    ),
    [
      '--doorstop-enabled',
      'true',
      '--doorstop-target-assembly',
      preloader,
      '--doorstop-target',
      preloader
    ]
  );

  // --name={preloader} 这种连写形式也不能被空格拆开
  assert.deepEqual(launcher.expandLaunchArgs('--target={preloader}', preloader), [
    `--target=${preloader}`
  ]);
});

test('Steam 带空格路径：优先换成 8.3 短路径（系统未启用时保持原路径）', async () => {
  const profile = await profiles.createProfile(game, '带 空格 配置');
  const shortPath = await launcher.getShortPath(profile.dir);

  assert.ok(shortPath);
  if (shortPath !== profile.dir) {
    assert.equal(/\s/.test(shortPath), false, '短路径不能包含空格');
    assert.equal(fs.existsSync(shortPath), true, '短路径必须指向真实存在的目录');
  }

  // 本来就没有空格的路径不做任何转换
  const plain = path.join(tempRoot, 'plain-profile');
  assert.equal(await launcher.getShortPath(plain), plain);
});

test('Steam 检测：异步读取 appmanifest，按目录缓存，能识别 App ID 与游戏路径', async () => {
  const fakeProgramFiles = path.join(tempRoot, 'ProgramFiles');
  const steamapps = path.join(fakeProgramFiles, 'Steam', 'steamapps');
  const gameDir = path.join(steamapps, 'common', 'FakeGame');
  fs.mkdirSync(gameDir, { recursive: true });
  fs.writeFileSync(path.join(gameDir, 'FakeGame.exe'), 'MZ');
  fs.writeFileSync(
    path.join(steamapps, 'appmanifest_998877.acf'),
    '"AppState"\n{\n\t"appid"\t\t"998877"\n\t"name"\t\t"Fake Game"\n\t"installdir"\t\t"FakeGame"\n}\n'
  );
  fs.writeFileSync(path.join(fakeProgramFiles, 'Steam', 'steam.exe'), 'MZ');

  const previous = process.env.ProgramFiles;
  process.env.ProgramFiles = fakeProgramFiles;
  try {
    const appId = await launcher.detectSteamAppId(path.join(gameDir, 'FakeGame.exe'));
    assert.equal(appId, '998877');

    const detected = await launcher.detectGamePath('fakegame', 'Fake Game');
    assert.equal(detected, path.join(gameDir, 'FakeGame.exe'));

    // 找不到的游戏返回 null，而不是乱猜
    assert.equal(await launcher.detectGamePath('no-such-game-xyz', ''), null);

    const steamExe = await launcher.findSteamExe();
    assert.equal(steamExe, path.join(fakeProgramFiles, 'Steam', 'steam.exe'));
  } finally {
    if (previous === undefined) delete process.env.ProgramFiles;
    else process.env.ProgramFiles = previous;
  }
});

test('Steam 启动选项：从 localconfig.vdf 读取指定 App ID 的 LaunchOptions', async () => {
  const steamDir = path.join(tempRoot, 'LaunchOptionsSteam');
  const configDir = path.join(steamDir, 'userdata', '12345678', 'config');
  fs.mkdirSync(configDir, { recursive: true });
  fs.writeFileSync(
    path.join(configDir, 'localconfig.vdf'),
    [
      '"UserLocalConfigStore"',
      '{',
      '\t"Software"',
      '\t{',
      '\t\t"Valve"',
      '\t\t{',
      '\t\t\t"Steam"',
      '\t\t\t{',
      '\t\t\t\t// apps 记录每个游戏的本地设置',
      '\t\t\t\t"apps"',
      '\t\t\t\t{',
      '\t\t\t\t\t"1966720"',
      '\t\t\t\t\t{',
      '\t\t\t\t\t\t"LaunchOptions"\t\t"-novid -screen-width 1920"',
      '\t\t\t\t\t}',
      '\t\t\t\t\t"620"',
      '\t\t\t\t\t{',
      '\t\t\t\t\t\t"LaunchOptions"\t\t"echo \\"hi\\""',
      '\t\t\t\t\t}',
      '\t\t\t\t\t"440"',
      '\t\t\t\t\t{',
      '\t\t\t\t\t\t"LastPlayed"\t\t"1700000000"',
      '\t\t\t\t\t}',
      '\t\t\t\t}',
      '\t\t\t}',
      '\t\t}',
      '\t}',
      '}'
    ].join('\n')
  );

  // 注册表被禁用（CTR_DISABLE_REGISTRY=1），回退到最近更新的账号目录
  const steamExe = path.join(steamDir, 'steam.exe');
  assert.equal(
    await launcher.readSteamLaunchOptions(steamExe, '1966720'),
    '-novid -screen-width 1920'
  );
  // 值里的转义引号要还原成普通引号
  assert.equal(await launcher.readSteamLaunchOptions(steamExe, '620'), 'echo "hi"');
  // 没设置过启动选项 / App ID 不合法时返回空字符串
  assert.equal(await launcher.readSteamLaunchOptions(steamExe, '440'), '');
  assert.equal(await launcher.readSteamLaunchOptions(steamExe, 'not-a-number'), '');
  assert.equal(await launcher.readSteamLaunchOptions(path.join(tempRoot, 'no-steam', 'steam.exe'), '440'), '');
});
