'use strict';

// 纯 Node 的 Electron 桩（测试专用，不随应用打包）。
//
// 实现方法：用 Module._load 钩子拦截所有 require('electron')，返回本文件构造的桩对象。
// 桩里的 app.getPath('userData') 指向每个进程独立的临时目录，
// 因此主进程模块（profiles / installer / launcher / store …）可以在不启动 Electron 进程、
// 不创建窗口的前提下被直接 require 并调用——测试不会弹窗，也不会抢焦点。
//
// 用法：测试文件第一行 require('./helpers/electronStub')（或 '../helpers/electronStub'），
// 之后通过 globalThis.__ctrElectron 读取窗口列表、IPC 处理器、对话框返回值等状态。

const Module = require('node:module');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { EventEmitter } = require('node:events');

const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'ctr-stub-'));

// 测试环境不调用 reg.exe：部分机器的安全策略会拦截它（拦截会中断测试进程）。
// Steam 检测的其它路径（环境变量里的安装目录、appmanifest 解析）仍然完整参与测试，见 40.launcher.test.js。
process.env.CTR_DISABLE_REGISTRY = '1';

// 所有测试可观察的状态集中在这里：窗口间消息、对话框、剪贴板等
const state = {
  sent: [],            // 主进程 → 渲染层的 IPC 消息（{ win, channel, args }）
  messageBoxes: [],    // dialog.showMessageBox 的调用参数
  messageBoxResponse: 0,
  savePath: '',
  saveCanceled: false,
  openPaths: [],
  openCanceled: false,
  openPathError: '',
  clipboard: [],
  openExternal: [],
  shortcuts: [],
  revealedPaths: [],
  quitCalls: 0,
  themePreview: []
};

function makeEvent() {
  return {
    defaultPrevented: false,
    preventDefault() {
      this.defaultPrevented = true;
    }
  };
}

/* ---------- app ---------- */
const app = new EventEmitter();
app.getPath = (name) => {
  if (name === 'userData' || name === 'appData') return userData;
  if (name === 'documents') return userData;
  if (name === 'temp') return os.tmpdir();
  return userData;
};
app.setName = () => {};
app.setPath = () => {};
app.setAppUserModelId = () => {};
app.requestSingleInstanceLock = () => true;
app.whenReady = () => Promise.resolve();
app.getVersion = () => '0.0.0-test';
app.getAppPath = () => path.join(__dirname, '..', '..');
app.quit = () => {
  state.quitCalls += 1;
};
app.emitReady = () => app.emit('ready');

/* ---------- BrowserWindow ---------- */
class WebContents extends EventEmitter {
  constructor(win) {
    super();
    this.win = win;
    this.reloads = 0;
  }

  send(channel, ...args) {
    state.sent.push({ win: this.win, channel, args });
  }

  setWindowOpenHandler(handler) {
    this.windowOpenHandler = handler;
  }

  isLoading() {
    return false;
  }

  reload() {
    this.reloads += 1;
  }

  isDestroyed() {
    return this.win.isDestroyed();
  }
}

class BrowserWindow extends EventEmitter {
  constructor(options) {
    super();
    this.options = options;
    this.webContents = new WebContents(this);
    this.destroyed = false;
    this.loaded = [];
    BrowserWindow.instances.push(this);
  }

  loadFile(file) {
    this.loaded.push(file);
  }

  isMinimized() {
    return false;
  }

  restore() {}

  show() {}

  focus() {}

  isMaximized() {
    return false;
  }

  maximize() {}

  unmaximize() {}

  setBackgroundColor(color) {
    this.backgroundColors = this.backgroundColors || [];
    this.backgroundColors.push(color);
  }

  setBackgroundMaterial(material) {
    this.backgroundMaterials = this.backgroundMaterials || [];
    this.backgroundMaterials.push(material);
  }

  isDestroyed() {
    return this.destroyed;
  }

  // 与 Electron 一致：close 事件被 preventDefault 时窗口保留，否则真正销毁并触发 closed
  close() {
    const event = makeEvent();
    this.emit('close', event);
    if (!event.defaultPrevented) this.destroy();
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.emit('closed');
  }
}
BrowserWindow.instances = [];
BrowserWindow.fromWebContents = (webContents) =>
  BrowserWindow.instances.find((item) => item.webContents === webContents) || null;
BrowserWindow.getAllWindows = () => BrowserWindow.instances.filter((item) => !item.destroyed);

/* ---------- ipcMain ---------- */
const ipcMain = new EventEmitter();
ipcMain.handlers = new Map();
ipcMain.handle = (channel, handler) => {
  ipcMain.handlers.set(channel, handler);
};
// 测试辅助：像渲染层 invoke 那样调用 handle 注册的处理器，返回 { ok, value | error }
ipcMain.invoke = async (channel, ...args) => {
  const handler = ipcMain.handlers.get(channel);
  if (!handler) throw new Error(`未注册的 IPC 频道: ${channel}`);
  try {
    return { ok: true, value: await handler({ sender: {} }, ...args) };
  } catch (error) {
    return { ok: false, error };
  }
};
// 测试辅助：触发 on 注册的同步监听器
ipcMain.emitTo = (channel, event, ...args) => ipcMain.emit(channel, event, ...args);

/* ---------- dialog ---------- */
function normalizeDialogArgs(win, options) {
  if (options === undefined) return { win: null, options: win || {} };
  return { win, options };
}

const dialog = {
  showMessageBox: async (win, options) => {
    const normalized = normalizeDialogArgs(win, options);
    state.messageBoxes.push({ win: normalized.win, options: normalized.options });
    return { response: state.messageBoxResponse, checkboxChecked: false };
  },
  showMessageBoxSync: () => ({ response: state.messageBoxResponse, checkboxChecked: false }),
  showSaveDialog: async (win, options) => {
    const normalized = normalizeDialogArgs(win, options);
    return { canceled: state.saveCanceled, filePath: state.savePath || normalized.options.defaultPath };
  },
  showOpenDialog: async (win, options) => {
    const normalized = normalizeDialogArgs(win, options);
    return { canceled: state.openCanceled, filePaths: state.openPaths };
  }
};

/* ---------- 其余小桩 ---------- */
const shell = {
  openPath: async (target) => {
    state.openPathError = state.openPathError || '';
    return state.openPathError;
  },
  openExternal: async (url) => {
    state.openExternal.push(url);
  },
  writeShortcutLink: (shortcutPath, operation, options) => {
    state.shortcuts.push({ shortcutPath, operation, options });
    return true;
  },
  showItemInFolder: (target) => {
    state.revealedPaths.push(target);
  }
};

const clipboard = {
  writeText: (text) => {
    state.clipboard.push(text);
  }
};

const Menu = {
  setApplicationMenu: () => {}
};

const nativeTheme = new EventEmitter();
nativeTheme.themeSource = 'system';
nativeTheme.shouldUseDarkColors = false;

const stub = {
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  shell,
  clipboard,
  Menu,
  nativeTheme,
  makeEvent,
  userData,
  state
};

const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === 'electron') return stub;
  return originalLoad.call(this, request, parent, isMain);
};

globalThis.__ctrElectron = stub;
module.exports = stub;

process.on('exit', () => {
  try {
    fs.rmSync(userData, { recursive: true, force: true });
  } catch {
    // 临时目录清理失败不影响测试结果
  }
});
