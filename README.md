# CtrModManager

一个简洁、配置隔离的 Windows 桌面 Mod 管理器，面向 [Thunderstore](https://thunderstore.io) 生态。

![Platform](https://img.shields.io/badge/Platform-Windows-0078D4)
![Electron](https://img.shields.io/badge/Electron-45-47848F?logo=electron\&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-2ea44f)

CtrModManager 会把每个 Mod 配置（Profile）完整保存在应用数据目录中，让游戏目录保持干净：只有「以 Mod 启动」时才注入当前配置需要的加载器文件，从 Steam 直接启动仍然是原版。支持 BepInEx 与 MelonLoader，并可与 r2modman 的 `.r2z` 配置互相导入导出。

## 功能

### Mod 浏览与安装

- 浏览 Thunderstore 上的游戏社区，支持搜索、排序（默认 / 下载量 / 最近更新 / 名称）与隐藏已弃用 Mod
- 一键安装并自动解析、补齐依赖；下载队列、分步进度、失败重试
- 支持从本地 `.zip` 导入 Mod

### 配置（Profile）

- 同一游戏可创建多个独立配置，Mod 与配置文件互不影响
- 文件级启用 / 禁用与卸载；跨 Mod 共享的文件会被保护，避免误删
- 内置 `.cfg` 配置编辑器

### 加载器与启动

- 「以 Mod 启动」与「启动原版」两种模式
- 通过 Steam 或自定义启动程序启动，支持自定义游戏参数与 Mod 启动参数

### 界面

- 浅色 / 深色 / 跟随系统主题
- 收藏、默认游戏、新游戏标记、下载任务面板

## 环境要求

- Windows 10 / 11
- 使用安装包时无需单独安装 Node.js（安装包自带运行时）
- 从源码运行或构建需要 Node.js 18+（建议 20 LTS 或更高）与 npm

## 快速开始

1. 从 [Releases](../../releases) 下载 `CtrModManager-Setup-<version>.exe` 并安装，或按下方「本地开发」自行构建。
2. 打开后选择游戏；如果未自动识别游戏路径，请在设置中手动选择游戏可执行文件。
3. 新建或选择一个 Mod 配置。
4. 在「获取模组」中搜索并安装 Mod，依赖会自动补齐；也可以「导入配置 (.r2z)」。
5. 点击「以 Mod 启动」开始游戏，或点击「启动原版」干净启动。
6. 在「设置 → 配置」中可将当前配置导出为 `.r2z`，用于备份或分享。

## 本地开发

```bash
git clone https://github.com/AraoPU/CtrModManager.git
cd CtrModManager
npm install
npm start
```

构建：

```bash
npm run pack          # 生成未打包目录 release/win-unpacked
npm run dist          # 生成 NSIS 安装包 release/CtrModManager-Setup-<version>.exe
npm run dist:portable # 生成便携版 release/CtrModManager-Portable-<version>.exe
```

`package.json` 中配置了 Electron / electron-builder 的国内镜像（npmmirror）。如果在其他网络环境下构建缓慢或失败，可删除 `config.electron_builder_binaries_mirror` 或替换为合适的镜像。

测试：

```bash
npm test              # 纯 Node 跑全部用例，不启动任何窗口
```

## 目录结构

```text
src/
├─ main/                 主进程
│  ├─ main.js            应用入口、窗口与 IPC 路由
│  ├─ installer.js       下载、解压、依赖、启停、冲突、修复
│  ├─ launcher.js        加载器注入、路径检测、游戏启动
│  ├─ thunderstore.js    Thunderstore API 与缓存
│  ├─ packagesWorker.js  社区列表的解析 / 排序（worker 线程）
│  ├─ profiles.js        配置元数据与 mods.yml
│  ├─ profileTransfer.js .r2z 导入 / 导出
│  ├─ configService.js   .cfg 配置读写
│  ├─ loaders.js         BepInEx / MelonLoader 定义
│  ├─ installRules.js    安装路径规则
│  ├─ profileLock.js     配置级异步互斥锁
│  ├─ zipArchive.js      流式 ZIP 读写（yauzl / yazl）
│  ├─ fsAtomic.js        状态文件原子写
│  ├─ shortcutIcon.js    桌面快捷方式图标
│  ├─ appUpdate.js       应用自身更新
│  └─ store.js           设置与本地缓存
├─ preload/preload.js    contextBridge IPC 白名单
└─ renderer/             原生 HTML / CSS / JS 界面
   ├─ index.html         窗口骨架、CSP、标题栏
   ├─ app.js             视图渲染与交互（单文件，按功能分区注释）
   └─ styles.css         主题变量与全部样式

test/                    纯 Node 测试（node --test，不启动窗口）
```

## 数据存放

所有配置与缓存都保存在 `%APPDATA%\CtrModManager`，卸载应用不会删除这些数据：

```text
%APPDATA%\CtrModManager\
├─ settings.json
├─ games-cache.json
├─ seen-games.json
└─ profiles\
   └─ <game-slug>\
      └─ <profile>\
         ├─ profile.json
         ├─ mods.yml
         ├─ .ctr\installed.json
         ├─ .ctr\loader.json
         └─ BepInEx\ 或 MelonLoader\ ...
```

## 技术栈

- [Electron](https://www.electronjs.org/) 45 + 原生 HTML / CSS / JavaScript，无前端框架
- [yauzl](https://www.npmjs.com/package/yauzl) / [yazl](https://www.npmjs.com/package/yazl) 流式读写 ZIP，[js-yaml](https://www.npmjs.com/package/js-yaml) 读写 `mods.yml` 与 `export.r2x`
- 主进程负责所有文件与网络操作；渲染进程开启 `contextIsolation` 与 `sandbox`，仅通过 preload 暴露的白名单 IPC 通信
- 页面启用 CSP，外部链接统一交给系统浏览器打开

## 兼容性说明

- 仅支持 Windows
- 依赖 Thunderstore 公开 API，网络不可用时只能管理已安装的 Mod
- `.r2z` 与 r2modman、Thunderstore Mod Manager 兼容
- 本项目与 Thunderstore、r2modman、BepInEx、MelonLoader 均无隶属关系

## 贡献

欢迎提交 Issue 与 Pull Request。

- 保持原生 JS，不引入前端框架；新增依赖前请先讨论
- 主进程新增 IPC 时请在 [preload.js](src/preload/preload.js) 中显式暴露，并校验参数与路径
- 涉及配置文件读写时注意配置级并发，参考 [profileLock.js](src/main/profileLock.js)
- 提交前运行 `npm start`，手动验证受影响的流程

## 许可证

本项目基于 [MIT License](LICENSE) 开源。
