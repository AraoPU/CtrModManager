'use strict';

// 配置分享码上传：独立于 installer 的下载队列。
// 上传可能达到几十 MB，塞进下载队列会堵住后面的 Mod 安装，
// 所以这里单独维护任务、进度和取消，再通过 IPC 推给标题栏与分享码弹窗。

const { net } = require('electron');
const profileTransfer = require('./profileTransfer');

const CHUNK_BYTES = 256 * 1024;
const PROGRESS_POLL_MS = 120;
const UPLOAD_TIMEOUT_MS = 10 * 60 * 1000;
const MAX_FINISHED_TASKS = 20;

const tasks = new Map();
let sequence = 0;
let activeId = null;
let notify = () => {};
let transport = uploadWithNetRequest;

function configure(options) {
  if (!options) return;
  if (typeof options.onUpdate === 'function') notify = options.onUpdate;
  if (typeof options.transport === 'function') transport = options.transport;
}

function isActiveStatus(status) {
  return status === 'preparing' || status === 'uploading';
}

function publicTask(task) {
  return {
    id: task.id,
    game: task.game,
    profileId: task.profileId,
    gameName: task.gameName || task.game,
    profileName: task.profileName || task.profileId,
    status: task.status,
    progress: Math.max(0, Math.min(1, task.progress || 0)),
    code: task.code || '',
    error: task.error || ''
  };
}

function emit(task) {
  try {
    notify(publicTask(task));
  } catch {
    // 通知渲染层失败不影响上传本身
  }
}

function setTask(task, patch) {
  Object.assign(task, patch);
  emit(task);
}

function pruneFinished() {
  const finished = [...tasks.values()].filter((task) => !isActiveStatus(task.status));
  while (finished.length > MAX_FINISHED_TASKS) {
    tasks.delete(finished.shift().id);
  }
}

function start(game, profileId, meta) {
  if (activeId) {
    const existing = tasks.get(activeId);
    if (existing && isActiveStatus(existing.status)) {
      if (existing.game === game && existing.profileId === profileId) return publicTask(existing);
      throw new Error('已有配置正在上传，请等它完成');
    }
  }
  activeId = null;

  const info = meta || {};
  const task = {
    id: `upload-${Date.now()}-${++sequence}`,
    game,
    profileId,
    gameName: String(info.gameName || game),
    profileName: String(info.profileName || profileId),
    status: 'preparing',
    progress: 0,
    code: '',
    error: '',
    cancelled: false,
    controller: null
  };
  tasks.set(task.id, task);
  activeId = task.id;
  emit(task);
  run(task).catch(() => {});
  return publicTask(task);
}

async function run(task) {
  const controller = new AbortController();
  task.controller = controller;

  try {
    const payload = await profileTransfer.buildProfileCodePayload(task.game, task.profileId);
    if (task.cancelled) return finishCancelled(task);

    setTask(task, { status: 'uploading', progress: 0.08 });
    const code = await transport(payload, {
      signal: controller.signal,
      onProgress: (ratio) => {
        if (task.cancelled) return;
        const value = 0.08 + 0.9 * Math.max(0, Math.min(1, Number(ratio) || 0));
        if (value > task.progress) setTask(task, { progress: value });
      }
    });

    if (task.cancelled) return finishCancelled(task);
    if (!profileTransfer.isValidProfileCode(code)) throw new Error('服务器未返回有效的分享码');
    setTask(task, { status: 'done', progress: 1, code });
  } catch (error) {
    if (task.cancelled || controller.signal.aborted) return finishCancelled(task);
    setTask(task, { status: 'error', error: (error && error.message) || '上传配置失败' });
  } finally {
    task.controller = null;
    if (activeId === task.id) activeId = null;
    pruneFinished();
  }
}

function finishCancelled(task) {
  if (task.cancelled && task.status === 'cancelled') return;
  task.cancelled = true;
  setTask(task, { status: 'cancelled', progress: 0, error: '' });
}

function cancel(id) {
  const task = tasks.get(id);
  if (!task || !isActiveStatus(task.status)) return false;

  task.cancelled = true;
  try {
    if (task.controller) task.controller.abort();
  } catch {
    // 取消失败也把任务标成已取消，避免界面一直停在“上传中”
  }
  finishCancelled(task);
  if (activeId === id) activeId = null;
  return true;
}

function getActive() {
  if (!activeId) return null;
  const task = tasks.get(activeId);
  return task && isActiveStatus(task.status) ? publicTask(task) : null;
}

function hasActive() {
  return Boolean(getActive());
}

function abortError() {
  const error = new Error('上传已取消');
  error.name = 'AbortError';
  return error;
}

function parseUploadResponse(status, text) {
  const body = String(text || '');

  if (status === 429) throw new Error('操作太频繁，请稍后再试');
  if ([502, 503, 504, 524].includes(status)) {
    throw new Error(
      `Thunderstore 服务暂时不可用（HTTP ${status}），请稍后重试，或先用「导出配置」保存为 .r2z 文件`
    );
  }
  if (status < 200 || status >= 300) {
    let detail = '';
    try {
      const data = JSON.parse(body);
      detail = (data && (data.detail || data.message)) || '';
    } catch {
      // Cloudflare / 网关返回 HTML 时只保留状态码
    }
    throw new Error(`上传配置失败（HTTP ${status}）${detail ? `：${detail}` : ''}`);
  }

  let data = null;
  try {
    data = JSON.parse(body);
  } catch {
    throw new Error('服务器返回的内容无法解析');
  }

  const code = data && typeof data.key === 'string' ? data.key.trim() : '';
  if (!profileTransfer.isValidProfileCode(code)) throw new Error('服务器未返回有效的分享码');
  return code;
}

function uploadWithNetRequest(payload, { signal, onProgress }) {
  return new Promise((resolve, reject) => {
    const body = Buffer.from(payload, 'utf8');
    const request = net.request({
      method: 'POST',
      url: profileTransfer.PROFILE_CODE_CREATE_URL
    });

    let settled = false;
    let timeout = null;
    let progressTimer = null;

    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      if (timeout) clearTimeout(timeout);
      if (progressTimer) clearInterval(progressTimer);
      signal.removeEventListener('abort', onAbort);
      fn(value);
    };

    const onAbort = () => {
      try {
        request.abort();
      } catch {
        // 已经结束的请求再 abort 会抛错，忽略即可
      }
      finish(reject, abortError());
    };

    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener('abort', onAbort, { once: true });

    timeout = setTimeout(() => {
      try {
        request.abort();
      } catch {
        // 忽略重复 abort
      }
      finish(reject, new Error('上传超时，请稍后重试'));
    }, UPLOAD_TIMEOUT_MS);

    // net.fetch 拿不到上传进度，net.request 可以轮询 getUploadProgress()
    progressTimer = setInterval(() => {
      try {
        const progress = request.getUploadProgress();
        if (progress && progress.total > 0) {
          onProgress(Math.min(1, progress.current / progress.total));
        }
      } catch {
        // 请求结束后 getUploadProgress 可能不可用
      }
    }, PROGRESS_POLL_MS);

    request.setHeader('Content-Type', 'application/octet-stream');
    // 不要手动设置 Content-Length：Electron 的 net.request 会直接报
    // net::ERR_INVALID_ARGUMENT。交给 Chromium 自己计算，请求开始后
    // getUploadProgress() 仍然能拿到 total/current。

    request.on('error', (error) => {
      finish(reject, new Error(`上传配置失败：${(error && error.message) || '网络异常'}`));
    });
    request.on('abort', () => finish(reject, abortError()));
    request.on('response', (response) => {
      let text = '';
      response.on('data', (chunk) => {
        text += chunk.toString('utf8');
      });
      response.on('error', (error) => finish(reject, error));
      response.on('end', () => {
        let code = '';
        try {
          code = parseUploadResponse(response.statusCode, text);
        } catch (error) {
          finish(reject, error);
          return;
        }
        finish(resolve, code);
      });
    });

    // 分块写入，避免一次性把几十 MB 交给底层时长时间占用主进程
    for (let offset = 0; offset < body.length; offset += CHUNK_BYTES) {
      if (signal.aborted) return;
      request.write(body.subarray(offset, offset + CHUNK_BYTES));
    }
    request.end();
  });
}

module.exports = {
  configure,
  start,
  cancel,
  getActive,
  hasActive,
  isActiveStatus,
  parseUploadResponse
};
