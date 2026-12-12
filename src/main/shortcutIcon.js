'use strict';

// 为桌面快捷方式生成带管理器角标的图标。
// 实现方法：用 Electron 的 app.getFileIcon 拿到游戏 exe 的图标（Windows 最大 32x32），
// 放大到 64x64 后在左下角画一个白色圆底 + 管理器 logo，再编码成包含 16/32/48 三种尺寸的 ico。
// 纯像素合成，不引入额外图片依赖；任何一步失败都返回 null，由调用方回退到游戏原始图标。

const { app, nativeImage } = require('electron');
const crypto = require('node:crypto');
const { execFile } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const CACHE_VERSION = 'v5';
const CANVAS_SIZE = 64;
const ICON_SIZES = [16, 32, 48];
const BADGE_MARGIN = 5;
const MANAGER_SIZE = 24;

function blendPixel(buffer, size, x, y, r, g, b, a) {
  if (a <= 0) return;
  const index = (y * size + x) * 4;
  const sourceAlpha = a / 255;
  const targetAlpha = buffer[index + 3] / 255;
  const outAlpha = sourceAlpha + targetAlpha * (1 - sourceAlpha);
  if (outAlpha <= 0) return;

  buffer[index] = Math.round(
    (b * sourceAlpha + buffer[index] * targetAlpha * (1 - sourceAlpha)) / outAlpha
  );
  buffer[index + 1] = Math.round(
    (g * sourceAlpha + buffer[index + 1] * targetAlpha * (1 - sourceAlpha)) / outAlpha
  );
  buffer[index + 2] = Math.round(
    (r * sourceAlpha + buffer[index + 2] * targetAlpha * (1 - sourceAlpha)) / outAlpha
  );
  buffer[index + 3] = Math.round(outAlpha * 255);
}

// 按原图（BGRA）直接绘制，不改颜色、不反白、不加深
function drawImage(target, targetSize, source, sourceSize, offsetX, offsetY) {
  for (let y = 0; y < sourceSize; y += 1) {
    for (let x = 0; x < sourceSize; x += 1) {
      const index = (y * sourceSize + x) * 4;
      const alpha = source[index + 3];
      if (alpha <= 0) continue;

      const targetX = offsetX + x;
      const targetY = offsetY + y;
      if (targetX < 0 || targetY < 0 || targetX >= targetSize || targetY >= targetSize) continue;

      blendPixel(
        target,
        targetSize,
        targetX,
        targetY,
        source[index + 2],
        source[index + 1],
        source[index],
        alpha
      );
    }
  }
}

// 生成标准 32 位 DIB 帧（而不是 PNG 帧）：小尺寸图标在资源管理器里兼容性更好
function encodeFrame(image, size) {
  const bitmap = image.resize({ width: size, height: size, quality: 'best' }).toBitmap();

  // DIB 的像素行是自下而上
  const pixels = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    const sourceRow = (size - 1 - y) * size * 4;
    bitmap.copy(pixels, y * size * 4, sourceRow, sourceRow + size * 4);
  }

  // 32 位图标用 alpha 通道，AND 掩码全 0 即可；每行必须补齐到 4 字节
  const maskRowSize = Math.ceil(size / 32) * 4;
  const mask = Buffer.alloc(maskRowSize * size);

  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0);
  header.writeInt32LE(size, 4);
  header.writeInt32LE(size * 2, 8);
  header.writeUInt16LE(1, 12);
  header.writeUInt16LE(32, 14);
  header.writeUInt32LE(0, 16);
  // biSizeImage 要包含 XOR 像素 + AND 掩码，部分 Shell 版本会严格校验
  header.writeUInt32LE(pixels.length + mask.length, 20);

  return Buffer.concat([header, pixels, mask]);
}

function buildIco(frames) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(frames.length, 4);

  const entries = Buffer.alloc(16 * frames.length);
  let offset = 6 + entries.length;
  frames.forEach((frame, index) => {
    const entry = index * 16;
    entries.writeUInt8(frame.size >= 256 ? 0 : frame.size, entry);
    entries.writeUInt8(frame.size >= 256 ? 0 : frame.size, entry + 1);
    entries.writeUInt8(0, entry + 2);
    entries.writeUInt8(0, entry + 3);
    entries.writeUInt16LE(1, entry + 4);
    entries.writeUInt16LE(32, entry + 6);
    entries.writeUInt32LE(frame.data.length, entry + 8);
    entries.writeUInt32LE(offset, entry + 12);
    offset += frame.data.length;
  });

  return Buffer.concat([header, entries, ...frames.map((frame) => frame.data)]);
}

function managerIconPath() {
  return path.join(__dirname, '..', '..', 'build', 'icon.png');
}

// Electron 的 userData 可能继承 Low 完整性标签，资源管理器会拒绝加载其中的快捷方式图标。
// 图标放到 userData 之外的固定目录，并尽量把完整性提升到 Medium。
function shortcutIconDir() {
  return path.join(app.getPath('appData'), 'CtrModManagerShortcuts');
}

function raiseIntegrity(target) {
  if (process.platform !== 'win32') return Promise.resolve();
  return new Promise((resolve) => {
    try {
      execFile('icacls', [target, '/setintegritylevel', 'Medium'], { windowsHide: true }, () =>
        resolve()
      );
    } catch {
      resolve();
    }
  });
}

function loadManagerImage() {
  try {
    if (!nativeImage || typeof nativeImage.createFromPath !== 'function') return null;
    const image = nativeImage.createFromPath(managerIconPath());
    return image && !image.isEmpty() ? image : null;
  } catch {
    return null;
  }
}

async function loadGameImage(gameExePath) {
  try {
    if (!app || typeof app.getFileIcon !== 'function') return null;
    const image = await Promise.race([
      app.getFileIcon(gameExePath, { size: 'large' }),
      new Promise((resolve) => setTimeout(() => resolve(null), 2000))
    ]);
    return image && !image.isEmpty() ? image : null;
  } catch {
    return null;
  }
}

async function createBadgedShortcutIcon(gameExePath) {
  try {
    const gameImage = await loadGameImage(gameExePath);
    const managerImage = loadManagerImage();
    if (!gameImage || !managerImage) return null;

    const base = gameImage.resize({
      width: CANVAS_SIZE,
      height: CANVAS_SIZE,
      quality: 'best'
    });
    const buffer = Buffer.from(base.toBitmap());

    // 左下角直接使用现有 icon.png 原图，不做任何改色或增强
    const manager = managerImage.resize({
      width: MANAGER_SIZE,
      height: MANAGER_SIZE,
      quality: 'best'
    });
    drawImage(
      buffer,
      CANVAS_SIZE,
      Buffer.from(manager.toBitmap()),
      MANAGER_SIZE,
      BADGE_MARGIN,
      CANVAS_SIZE - BADGE_MARGIN - MANAGER_SIZE
    );

    const composed = nativeImage.createFromBitmap(buffer, {
      width: CANVAS_SIZE,
      height: CANVAS_SIZE
    });
    const frames = ICON_SIZES.map((size) => ({
      size,
      data: encodeFrame(composed, size)
    }));

    const key = crypto
      .createHash('sha1')
      .update(`${CACHE_VERSION}|${app.getVersion()}|${gameExePath}`)
      .digest('hex')
      .slice(0, 16);
    const dir = shortcutIconDir();
    await fs.promises.mkdir(dir, { recursive: true });
    await raiseIntegrity(dir);
    const target = path.join(dir, `${key}.ico`);
    // 原子写：避免资源管理器在文件写到一半时读取并缓存失败结果
    const temp = `${target}.tmp`;
    await fs.promises.writeFile(temp, buildIco(frames));
    await fs.promises.rename(temp, target);
    await raiseIntegrity(target);
    return target;
  } catch {
    return null;
  }
}

module.exports = {
  createBadgedShortcutIcon
};
