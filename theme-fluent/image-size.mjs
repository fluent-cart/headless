// Width and height of a PNG, JPEG or WebP from its header, so Markdown images get their size
// (no layout shift) without a dependency. Returns null for anything else.
import { openSync, readSync, closeSync } from 'node:fs';

export function imageSize(file) {
  let fd;
  try {
    fd = openSync(file, 'r');
    const head = Buffer.alloc(64 * 1024);
    const length = readSync(fd, head, 0, head.length, 0);
    return sizeOf(head.subarray(0, length));
  } catch {
    return null;
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

export function sizeOf(buffer) {
  // PNG: the IHDR chunk
  if (buffer.length >= 24 && buffer.readUInt32BE(0) === 0x89504e47) {
    return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
  }
  // WebP: VP8 (lossy), VP8L (lossless), VP8X (extended)
  if (buffer.length >= 30 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = buffer.toString('ascii', 12, 16);
    if (chunk === 'VP8 ') return { width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff };
    if (chunk === 'VP8L') {
      const bits = buffer.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (chunk === 'VP8X') return { width: 1 + buffer.readUIntLE(24, 3), height: 1 + buffer.readUIntLE(27, 3) };
  }
  // JPEG: the first start-of-frame marker
  if (buffer.length >= 4 && buffer[0] === 0xff && buffer[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < buffer.length) {
      if (buffer[offset] !== 0xff) return null;
      const marker = buffer[offset + 1];
      const size = buffer.readUInt16BE(offset + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7) };
      }
      offset += 2 + size;
    }
  }
  return null;
}

/**
 * Content HTML (rendered Markdown): an <img> whose src is in the public folder gets its width and height
 * from the file, and lazy loading, unless the HTML already says so. No layout shift, no Markdown plugin.
 */
export function sizeImages(html, publicDir) {
  return String(html || '').replace(/<img\b([^>]*)>/gi, (tag, attributes) => {
    let extra = '';
    const src = (/\ssrc="([^"]*)"/i.exec(attributes) || [])[1] || '';
    if (publicDir && src.startsWith('/') && !src.startsWith('//') && !/\s(width|height)=/i.test(attributes)) {
      const size = imageSize(publicDir + decodeURI(src.split(/[?#]/)[0]));
      if (size) extra += ` width="${size.width}" height="${size.height}"`;
    }
    if (!/\sloading=/i.test(attributes)) extra += ' loading="lazy"';
    if (!/\sdecoding=/i.test(attributes)) extra += ' decoding="async"';
    return `<img${attributes.replace(/\s*\/$/, '')}${extra}>`;
  });
}
