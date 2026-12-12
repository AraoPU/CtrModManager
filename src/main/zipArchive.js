'use strict';

// 流式 ZIP 读写，替代会把整个压缩包读进内存的 AdmZip。
//
// 实现方法：
// - 读：yauzl 只把「中央目录」（每个条目的名字 / 大小 / 偏移）读进内存，压缩数据始终留在磁盘上。
//   解压时对每个条目依次建立「文件只读流 → zlib 解压流 → 写入流」三段管道，管道之间有背压，
//   内存占用只和一个分块（64KB）有关，与压缩包大小、单文件大小都无关；解压过程全是异步 IO，不阻塞主进程。
// - 写：yazl 边读源文件边压缩写入输出流，同样不整体缓冲。
// - 落盘：每个文件先写到 <目标>.ctr-part，再 rename 覆盖目标。进程中途被杀时最终文件要么是旧内容、
//   要么是完整的新内容，不会留下写了一半的文件；rename 遇到杀毒软件扫描占用（Windows 上偶发 EPERM/EBUSY）会自动重试。
// - 文件名：声明了 UTF-8 标志或带 Info-ZIP Unicode Path 扩展字段时按规范解码；都没声明时先按严格 UTF-8 解码
//   （现代工具常直接写 UTF-8 却不置标志位），失败再按 GBK 解码（中文 Windows 的压缩软件常见），最后才退回 CP437。

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { pipeline } = require('node:stream/promises');
const yauzl = require('yauzl');
const yazl = require('yazl');

const UTF8_FLAG = 0x800;
const UNICODE_PATH_FIELD = 0x7075;
// manifest / icon 之类只需要读取单个小文件；超过这个体积说明压缩包结构异常
const MAX_SMALL_FILE_BYTES = 16 * 1024 * 1024;
// 文件写入流分块大小：限制单个条目解压时的内存占用
const WRITE_STREAM_HIGH_WATER_MARK = 64 * 1024;
// rename 被占用时的重试间隔（毫秒），逐次翻倍
const RENAME_RETRY_DELAYS = [50, 100, 200, 400, 800];

class ZipAbortError extends Error {
  constructor(message = '已取消') {
    super(message);
    this.name = 'ZipAbortError';
  }
}

function isAbortError(error) {
  return Boolean(
    error &&
      (error instanceof ZipAbortError ||
        error.name === 'ZipAbortError' ||
        error.name === 'AbortError' ||
        error.code === 'ABORT_ERR')
  );
}

function normalizeSlashes(name) {
  return String(name).replace(/\\/g, '/');
}

let gbkDecoder = null;
function decodeGbk(buffer) {
  try {
    if (!gbkDecoder) gbkDecoder = new TextDecoder('gbk');
    return gbkDecoder.decode(buffer);
  } catch {
    // 运行时缺少 GBK 编码表：交回调用方按规范里的 CP437 解码
    return null;
  }
}

function decodeEntryName(raw) {
  const hasUnicodeExtra = (raw.extraFields || []).some((field) => field.id === UNICODE_PATH_FIELD);
  if ((raw.generalPurposeBitFlag & UTF8_FLAG) !== 0 || hasUnicodeExtra) {
    // 规范路径：处理 Unicode Path 扩展字段、UTF-8 / CP437 解码，并把反斜杠统一成正斜杠
    return yauzl.getFileNameLowLevel(raw.generalPurposeBitFlag, raw.fileNameRaw, raw.extraFields, false);
  }

  try {
    return normalizeSlashes(new TextDecoder('utf-8', { fatal: true }).decode(raw.fileNameRaw));
  } catch {
    // 字节不是合法 UTF-8，继续尝试 GBK
  }

  const gbk = decodeGbk(raw.fileNameRaw);
  if (gbk !== null) return normalizeSlashes(gbk);
  return yauzl.getFileNameLowLevel(raw.generalPurposeBitFlag, raw.fileNameRaw, raw.extraFields, false);
}

// 外部属性的高 16 位只在「创建方平台 = Unix」时才存 Unix 权限位，否则是 DOS 属性
function unixMode(entry) {
  if (((entry.versionMadeBy >>> 8) & 0xff) !== 3) return 0;
  return (entry.externalFileAttributes >>> 16) & 0xffff;
}

function buildEntry(raw) {
  const name = decodeEntryName(raw);
  const mode = unixMode(raw);
  const fileType = mode & 0o170000;
  return {
    // 统一成正斜杠的相对路径（压缩包内的原始大小写）
    name,
    // 解压后的字节数（来自中央目录，yauzl 会校验实际输出与它一致）
    size: Number(raw.uncompressedSize) || 0,
    compressedSize: Number(raw.compressedSize) || 0,
    directory: name.endsWith('/') || fileType === 0o040000,
    // 压缩包里的符号链接不解压（Windows 上创建链接需要特权，Mod 也不应该依赖它）
    symlink: fileType === 0o120000,
    encrypted: raw.isEncrypted(),
    // 能否用标准方式解出内容：未加密且压缩方式为 store(0) 或 deflate(8)
    readable: raw.canDecodeFileData(),
    raw
  };
}

async function removeQuietly(target) {
  try {
    await fs.promises.rm(target, { force: true });
  } catch {
    // 清理失败不影响主流程
  }
}

async function renameWithRetry(source, target) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      await fs.promises.rename(source, target);
      return;
    } catch (error) {
      const code = error && error.code;
      const transient = code === 'EPERM' || code === 'EBUSY' || code === 'EACCES' || code === 'ENOTEMPTY';
      if (!transient || attempt >= RENAME_RETRY_DELAYS.length) throw error;
      await new Promise((resolve) => setTimeout(resolve, RENAME_RETRY_DELAYS[attempt]));
    }
  }
}

class ZipReader {
  constructor(zipfile, entries, closedPromise) {
    this.zipfile = zipfile;
    this.closedPromise = closedPromise;
    this.entries = entries;
    this.fileEntries = entries.filter((entry) => !entry.directory);
    this.byName = new Map();
    this.byLowerName = new Map();
    for (const entry of this.fileEntries) {
      if (!this.byName.has(entry.name)) this.byName.set(entry.name, entry);
      const lower = entry.name.toLowerCase();
      if (!this.byLowerName.has(lower)) this.byLowerName.set(lower, entry);
    }
  }

  find(name) {
    const normalized = normalizeSlashes(String(name || '')).replace(/^\/+/, '');
    return this.byName.get(normalized) || null;
  }

  findIgnoreCase(name) {
    const normalized = normalizeSlashes(String(name || '')).replace(/^\/+/, '');
    return this.byLowerName.get(normalized.toLowerCase()) || null;
  }

  assertReadable(entry) {
    if (entry.encrypted) throw new Error(`压缩包包含加密文件，无法解压：${entry.name}`);
    if (!entry.readable) throw new Error(`不支持的压缩方式（仅支持 store / deflate）：${entry.name}`);
  }

  // 把一个小条目完整读进内存（manifest、icon 等），超过 maxBytes 视为异常并中止
  async readBuffer(entry, maxBytes = MAX_SMALL_FILE_BYTES) {
    if (!entry) return null;
    this.assertReadable(entry);

    const limit = Number(maxBytes) > 0 ? Number(maxBytes) : MAX_SMALL_FILE_BYTES;
    if (entry.size > limit) throw new Error(`文件体积异常：${entry.name}`);

    const source = await this.zipfile.openReadStreamPromise(entry.raw);
    const chunks = [];
    let total = 0;
    try {
      for await (const chunk of source) {
        total += chunk.length;
        if (total > limit) throw new Error(`文件体积异常：${entry.name}`);
        chunks.push(chunk);
      }
    } finally {
      source.destroy();
    }
    return Buffer.concat(chunks, total);
  }

  async readText(entry, maxBytes) {
    const buffer = await this.readBuffer(entry, maxBytes);
    return buffer ? buffer.toString('utf8') : null;
  }

  // 按顺序把 items（[{ entry, target }]）解压到各自的绝对路径。
  // target 必须是绝对路径（调用方用 safeJoin 算好后传入），避免相对路径被按进程工作目录解析。
  // 每成功一个就调用 onWritten(item, written)：调用方用它记录回滚清单和上报进度。
  // signal 被触发时立即中断当前条目并抛出 ZipAbortError；失败时 error 上附带
  // failedItem（写到一半的条目）与 extractedCount（此前已成功的数量），供调用方回滚。
  async extract(items, hooks = {}) {
    const { onWritten, signal, beforeEntry } = hooks;
    let written = 0;

    for (const item of items) {
      if (signal && signal.aborted) {
        const aborted = new ZipAbortError();
        aborted.failedItem = item;
        aborted.extractedCount = written;
        throw aborted;
      }
      // 暂停门在每个条目开始前检查：当前文件写完后暂停，恢复后从下一个文件继续
      if (beforeEntry) await beforeEntry(item);
      if (!path.isAbsolute(item.target)) throw new Error(`解压目标必须是绝对路径：${item.target}`);
      this.assertReadable(item.entry);

      const target = path.resolve(item.target);
      const temp = `${target}.ctr-part`;
      try {
        await fs.promises.mkdir(path.dirname(target), { recursive: true });
        const source = await this.zipfile.openReadStreamPromise(item.entry.raw);
        await pipeline(source, fs.createWriteStream(temp, { highWaterMark: WRITE_STREAM_HIGH_WATER_MARK }), {
          signal
        });
        if (signal && signal.aborted) throw new ZipAbortError();
        await renameWithRetry(temp, target);
      } catch (error) {
        await removeQuietly(temp);
        error.failedItem = item;
        error.extractedCount = written;
        throw error;
      }

      written += 1;
      if (onWritten) await onWritten(item, written);
    }

    return written;
  }

  // 关闭底层文件句柄，等它真正关闭后再返回：Windows 上删除仍被打开的文件会失败，
  // 调用方必须在删除临时压缩包之前 await 这里。
  close() {
    if (this.zipfile.isOpen) this.zipfile.close();
    return this.closedPromise;
  }
}

async function openZip(filePath) {
  const zipfile = await yauzl.openPromise(String(filePath), {
    // 条目用 eachEntry() 逐个遍历；autoClose 关掉，解压期间句柄保持打开
    autoClose: false,
    lazyEntries: true,
    // 文件名拿原始字节自己解码（见 decodeEntryName）
    decodeStrings: false,
    // 校验实际解压字节数与中央目录声明一致，防止声明尺寸造假
    validateEntrySizes: true
  });

  // yauzl 的读取错误通过 error 事件抛出；先挂一个常驻监听，避免没有消费者时变成未捕获异常
  zipfile.on('error', () => {});
  // 句柄真正关闭时触发；close() 只是把 isOpen 置为 false 并 unref，fd 要等所有读取流结束才关闭
  const closedPromise = new Promise((resolve) => zipfile.once('close', resolve));

  const entries = [];
  try {
    for await (const raw of zipfile.eachEntry()) {
      entries.push(buildEntry(raw));
    }
  } catch (error) {
    zipfile.close();
    await closedPromise;
    throw error;
  }

  return new ZipReader(zipfile, entries, closedPromise);
}

class ZipWriter {
  constructor(zipfile, done, target) {
    this.zipfile = zipfile;
    this.done = done;
    this.target = target;
    this.ended = false;
  }

  addFile(realPath, metadataPath) {
    if (this.ended) throw new Error('压缩包已结束写入');
    this.zipfile.addFile(realPath, normalizeSlashes(metadataPath));
  }

  addBuffer(buffer, metadataPath) {
    if (this.ended) throw new Error('压缩包已结束写入');
    this.zipfile.addBuffer(buffer, normalizeSlashes(metadataPath));
  }

  addEmptyDirectory(metadataPath) {
    if (this.ended) throw new Error('压缩包已结束写入');
    this.zipfile.addEmptyDirectory(normalizeSlashes(metadataPath));
  }

  // 结束写入并等待数据全部落盘；中途任何错误都会删掉写了一半的目标文件
  async end() {
    if (this.ended) return this.done;
    this.ended = true;
    try {
      this.zipfile.end();
      await this.done;
    } catch (error) {
      await removeQuietly(this.target);
      throw error;
    }
  }
}

function createZip(target) {
  const zipfile = new yazl.ZipFile();
  const output = fs.createWriteStream(target);
  zipfile.outputStream.pipe(output);

  // yazl 的错误通过 zipfile 的 error 事件抛出；输出流以 close 事件表示数据全部落盘。
  // 用常驻监听 + settled 标记收敛成一次结果，避免 once 之后再有 error 事件变成未捕获异常
  const done = new Promise((resolve, reject) => {
    let settled = false;
    const fail = (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    };
    zipfile.on('error', fail);
    output.on('error', fail);
    output.once('close', () => {
      if (settled) return;
      settled = true;
      resolve();
    });
  });

  return new ZipWriter(zipfile, done, target);
}

module.exports = {
  openZip,
  createZip,
  ZipAbortError,
  isAbortError,
  renameWithRetry,
  MAX_SMALL_FILE_BYTES
};
