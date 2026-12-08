// Markdown images get their width and height from the file, so content pages do not shift.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sizeOf, sizeImages } from '../image-size.mjs';

const png = (w, h) => { const b = Buffer.alloc(24); b.writeUInt32BE(0x89504e47, 0); b.writeUInt32BE(0x0d0a1a0a, 4); b.writeUInt32BE(13, 8); b.write('IHDR', 12); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return b; };
const jpeg = (w, h) => Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, h >> 8, h & 255, w >> 8, w & 255, 0x03, 0, 0, 0, 0, 0, 0, 0, 0]);
const webpX = (w, h) => { const b = Buffer.alloc(30); b.write('RIFF', 0); b.write('WEBP', 8); b.write('VP8X', 12); b.writeUIntLE(w - 1, 24, 3); b.writeUIntLE(h - 1, 27, 3); return b; };

test('reads PNG, JPEG and WebP sizes from the header; anything else is null', () => {
  assert.deepEqual(sizeOf(png(1600, 1000)), { width: 1600, height: 1000 });
  assert.deepEqual(sizeOf(jpeg(1200, 800)), { width: 1200, height: 800 });
  assert.deepEqual(sizeOf(webpX(640, 480)), { width: 640, height: 480 });
  assert.equal(sizeOf(Buffer.from('GIF89a')), null);
});

test('content HTML: public images get their size and lazy loading; sizes the HTML set are kept', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tf-img-'));
  mkdirSync(join(dir, 'stories'));
  writeFileSync(join(dir, 'stories', 'a b.png'), png(800, 500));
  const html = sizeImages('<p><img src="/stories/a%20b.png" alt="A"></p><img src="/stories/a%20b.png" width="10" height="10" loading="eager"><img src="https://elsewhere.example/x.jpg" alt="">', dir);
  assert.match(html, /<img src="\/stories\/a%20b\.png" alt="A" width="800" height="500" loading="lazy" decoding="async">/);
  assert.match(html, /<img src="\/stories\/a%20b\.png" width="10" height="10" loading="eager" decoding="async">/);
  assert.match(html, /<img src="https:\/\/elsewhere\.example\/x\.jpg" alt="" loading="lazy" decoding="async">/);
});
