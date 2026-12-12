'use strict';

// 原子写文件：设置、mods.yml、installed.json、同步清单等状态文件一律不直接覆盖目标。
//
// 实现方法：先把完整内容写到同目录下的唯一临时文件 <名称>.<pid>.<序号>.tmp，再 rename 覆盖目标。
// rename 在同一个卷上是原子的，所以进程中途被杀时目标文件要么还是旧内容、要么已是完整的新内容，
// 不会出现半截 JSON / YAML。
// Windows 上 rename 可能被杀毒软件、搜索索引器的短暂占用打断（EPERM / EBUSY / EACCES），
// 这里按递增间隔重试；重试耗尽或遇到其它错误时删除临时文件再抛出，不留下垃圾文件。
// 临时文件名带 pid 和序号，并发写同一个目标时也不会互相覆盖对方的临时文件。

const fs = require('node:fs');
const path = require('node:path');

// 重试间隔逐次翻倍，总预算约 4.7 秒：Windows 上杀软 / 索引器的占用通常是几十毫秒级，
// 但并发写同一目标（测试与极端场景）时瞬时冲突会更密集，预算太短会把偶发占用变成失败。
const RETRY_DELAYS = [50, 100, 200, 400, 800, 1600, 1600];
let sequence = 0;

// 同一进程内并发写同一个目标时，多个 rename 会互相踩踏（Windows 上表现为 EPERM 重试耗尽）。
// 按目标路径排队，把并发写变成串行写：语义仍是「最后一次写赢」，但不再产生瞬时冲突。
// 跨进程的并发仍由 rename 重试兜底。
const targetQueues = new Map();

function withTargetQueue(key, task) {
  const previous = targetQueues.get(key) || Promise.resolve();
  const run = previous.then(task, task);
  // 队列里存「永不 reject」的尾节点：一次失败不能阻塞后续写入，也避免未处理的 rejection
  const tail = run.then(
    () => {},
    () => {}
  );
  targetQueues.set(key, tail);
  tail.then(() => {
    if (targetQueues.get(key) === tail) targetQueues.delete(key);
  });
  return run;
}

function isTransient(error) {
  const code = error && error.code;
  return code === 'EPERM' || code === 'EBUSY' || code === 'EACCES' || code === 'ENOTEMPTY';
}

function tempPathFor(file) {
  sequence = (sequence + 1) % 1000000;
  return path.join(path.dirname(file), `.${path.basename(file)}.${process.pid}.${sequence}.tmp`);
}

function removeTemp(temp) {
  try {
    fs.rmSync(temp, { force: true });
  } catch {
    // 临时文件清理失败不影响主流程的结果
  }
}

// 同步休眠：主线程里可用 Atomics.wait 精确等待（setTimeout 无法在同步代码里使用）
function sleepSync(ms) {
  try {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  } catch {
    // 运行环境不支持（例如 worker 线程）时不等待，直接进入下一次尝试
  }
}

function waitFor(attempt, sync) {
  const delay = RETRY_DELAYS[attempt];
  if (sync) sleepSync(delay);
  else return new Promise((resolve) => setTimeout(resolve, delay));
  return undefined;
}

async function writeFileAtomic(file, data, options) {
  const target = path.resolve(String(file));
  // 同目标的并发写排队执行，避免 rename 互相冲突
  return withTargetQueue(target, () => writeFileAtomicNow(target, data, options));
}

async function writeFileAtomicNow(target, data, options) {
  const temp = tempPathFor(target);
  try {
    await fs.promises.mkdir(path.dirname(target), { recursive: true });
    await fs.promises.writeFile(temp, data, { encoding: 'utf8', ...(options || {}) });
    for (let attempt = 0; ; attempt += 1) {
      try {
        await fs.promises.rename(temp, target);
        return;
      } catch (error) {
        if (!isTransient(error) || attempt >= RETRY_DELAYS.length) throw error;
        await waitFor(attempt, false);
      }
    }
  } catch (error) {
    removeTemp(temp);
    throw error;
  }
}

function writeFileAtomicSync(file, data, options) {
  const target = path.resolve(String(file));
  const temp = tempPathFor(target);
  try {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(temp, data, { encoding: 'utf8', ...(options || {}) });
    for (let attempt = 0; ; attempt += 1) {
      try {
        fs.renameSync(temp, target);
        return;
      } catch (error) {
        if (!isTransient(error) || attempt >= RETRY_DELAYS.length) throw error;
        waitFor(attempt, true);
      }
    }
  } catch (error) {
    removeTemp(temp);
    throw error;
  }
}

module.exports = {
  writeFileAtomic,
  writeFileAtomicSync,
  renameWithRetry: async (source, target) => {
    for (let attempt = 0; ; attempt += 1) {
      try {
        await fs.promises.rename(source, target);
        return;
      } catch (error) {
        if (!isTransient(error) || attempt >= RETRY_DELAYS.length) throw error;
        await waitFor(attempt, false);
      }
    }
  }
};
