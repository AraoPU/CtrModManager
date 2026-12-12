'use strict';

const { contextBridge, ipcRenderer } = require('electron');

function subscribe(channel, callback) {
  const listener = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('ctr', {
  games: {
    cache: () => ipcRenderer.invoke('games:cache'),
    refresh: () => ipcRenderer.invoke('games:refresh')
  },
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    update: (patch) => ipcRenderer.invoke('settings:update', patch),
    detectSteamPath: () => ipcRenderer.invoke('settings:detect-steam-path'),
    chooseSteamPath: () => ipcRenderer.invoke('settings:choose-steam-path'),
    chooseLaunchProgram: () => ipcRenderer.invoke('settings:choose-launch-program')
  },
  mods: {
    // knownRevision：渲染层已持有的数据版本；一致时主进程只回版本号，不重复传输整表
    list: (game, knownRevision) => ipcRenderer.invoke('mods:list', game, knownRevision),
    refresh: (game, knownRevision) => ipcRenderer.invoke('mods:refresh', game, knownRevision),
    versions: (game, uuid) => ipcRenderer.invoke('mods:versions', game, uuid),
    onProgress: (callback) => subscribe('mods:progress', callback)
  },
  downloads: {
    list: () => ipcRenderer.invoke('downloads:list'),
    start: (request) => ipcRenderer.invoke('downloads:start', request),
    dismiss: (id) => ipcRenderer.invoke('downloads:dismiss', id),
    cancel: (id) => ipcRenderer.invoke('downloads:cancel', id),
    cancelStep: (id, stepKey) => ipcRenderer.invoke('downloads:cancel-step', id, stepKey),
    pause: (id) => ipcRenderer.invoke('downloads:pause', id),
    resume: (id) => ipcRenderer.invoke('downloads:resume', id),
    retry: (id, stepKey) => ipcRenderer.invoke('downloads:retry', id, stepKey),
    onUpdate: (callback) => subscribe('downloads:update', callback)
  },
  profiles: {
    list: (game) => ipcRenderer.invoke('profiles:list', game),
    create: (game, name) => ipcRenderer.invoke('profiles:create', game, name),
    rename: (game, id, name) => ipcRenderer.invoke('profiles:rename', game, id, name),
    remove: (game, id) => ipcRenderer.invoke('profiles:delete', game, id),
    reveal: (game, id) => ipcRenderer.invoke('profiles:reveal', game, id),
    copyPath: (game, id) => ipcRenderer.invoke('profiles:copy-path', game, id),
    toggleMod: (game, id, packageName, enabled) =>
      ipcRenderer.invoke('profiles:toggle-mod', game, id, packageName, enabled),
    exportProfile: (game, id) => ipcRenderer.invoke('profiles:export', game, id),
    startProfileCodeUpload: (game, id) =>
      ipcRenderer.invoke('profiles:start-profile-code-upload', game, id),
    cancelProfileCodeUpload: (id) =>
      ipcRenderer.invoke('profiles:cancel-profile-code-upload', id),
    profileCodeUploadState: () => ipcRenderer.invoke('profiles:profile-code-upload-state'),
    onUploadUpdate: (callback) => subscribe('profiles:upload-update', callback),
    chooseProfileArchive: (game) => ipcRenderer.invoke('profiles:choose-profile-archive', game),
    importProfileCode: (game, code) =>
      ipcRenderer.invoke('profiles:import-profile-code', game, code),
    importProfile: (game, archivePath, payload) =>
      ipcRenderer.invoke('profiles:import-profile', game, archivePath, payload),
    chooseModArchive: () => ipcRenderer.invoke('profiles:choose-mod-archive'),
    importLocalMod: (game, id, zipPath, metadata) =>
      ipcRenderer.invoke('profiles:import-local-mod', game, id, zipPath, metadata),
    uninstallPlan: (game, id, packageName) =>
      ipcRenderer.invoke('profiles:uninstall-plan', game, id, packageName),
    uninstallMods: (game, id, packageNames) =>
      ipcRenderer.invoke('profiles:uninstall-mods', game, id, packageNames),
    sharedFiles: (game, id) => ipcRenderer.invoke('profiles:shared-files', game, id),
    repair: (game, id) => ipcRenderer.invoke('profiles:repair', game, id),
    onUpdated: (callback) => subscribe('profiles:updated', callback)
  },
  app: {
    openExternal: (url) => ipcRenderer.invoke('app:open-external', url),
    copyText: (text) => ipcRenderer.invoke('app:copy-text', text),
    version: () => ipcRenderer.invoke('app:version'),
    windowMaterial: () => ipcRenderer.invoke('app:window-material'),
    createDesktopShortcut: (request) =>
      ipcRenderer.invoke('app:create-desktop-shortcut', request),
    checkUpdate: () => ipcRenderer.invoke('app:check-update'),
    downloadUpdate: () => ipcRenderer.invoke('app:download-update'),
    installUpdate: () => ipcRenderer.invoke('app:install-update'),
    onUpdateProgress: (callback) => subscribe('app:update-progress', callback),
    onUpdateDownloaded: (callback) => subscribe('app:update-downloaded', callback),
    onUpdateError: (callback) => subscribe('app:update-error', callback),
    previewTheme: (theme) => ipcRenderer.invoke('app:preview-theme', theme)
  },
  icons: {
    read: (filePath) => ipcRenderer.invoke('icons:read', filePath)
  },
  game: {
    chooseExecutable: (game) => ipcRenderer.invoke('game:choose-executable', game),
    detectPath: (game, name) => ipcRenderer.invoke('game:detect-path', game, name),
    pathExists: (filePath) => ipcRenderer.invoke('game:path-exists', filePath),
    detectSteamAppId: (game) => ipcRenderer.invoke('game:detect-steam-app-id', game),
    modLaunchArgsDefault: (game, profileId) =>
      ipcRenderer.invoke('game:mod-launch-args-default', game, profileId),
    preloaderPath: (game, profileId) => ipcRenderer.invoke('game:preloader-path', game, profileId),
    detectLoader: (game, profileId) => ipcRenderer.invoke('game:detect-loader', game, profileId),
    consoleState: (game, profileId) => ipcRenderer.invoke('game:console-state', game, profileId),
    setConsoleEnabled: (game, profileId, enabled) =>
      ipcRenderer.invoke('game:set-console-enabled', game, profileId, enabled),
    launch: (request) => ipcRenderer.invoke('game:launch', request)
  },
  configs: {
    list: (game, id) => ipcRenderer.invoke('configs:list', game, id),
    read: (game, id, relativePath) => ipcRenderer.invoke('configs:read', game, id, relativePath),
    write: (game, id, relativePath, content) =>
      ipcRenderer.invoke('configs:write', game, id, relativePath, content),
    open: (game, id, relativePath) => ipcRenderer.invoke('configs:open', game, id, relativePath),
    reveal: (game, id, relativePath) =>
      ipcRenderer.invoke('configs:reveal', game, id, relativePath)
  },
  window: {
    minimize: () => ipcRenderer.send('window:minimize'),
    toggleMaximize: () => ipcRenderer.invoke('window:toggle-maximize'),
    isMaximized: () => ipcRenderer.invoke('window:is-maximized'),
    onMaximizeChange: (callback) => subscribe('window:maximized', callback),
    close: () => ipcRenderer.send('window:close')
  }
});
