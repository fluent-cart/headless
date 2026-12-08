// A brand overlay (FCT_THEME_DIR) brands the theme without forking it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { overlayDir, themeOverlay, overlayPublicDir } from '../theme-overlay.mjs';
import { merge } from '../src/lib/merge.js';

test('no FCT_THEME_DIR: no overlay; a missing folder is an error', () => {
  assert.equal(overlayDir({}), null);
  assert.throws(() => overlayDir({ FCT_THEME_DIR: 'nope-not-here' }, tmpdir()), /FCT_THEME_DIR does not exist/);
});

test('the plugin points the virtual modules at the overlay\'s files, or at empty modules', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tf-overlay-'));
  writeFileSync(join(dir, 'theme.ts'), 'export const theme = {};');
  writeFileSync(join(dir, 'brand.css'), ':root { --fct-accent: #2f5d62; }');
  const plugin = themeOverlay(overlayDir({ FCT_THEME_DIR: dir }));
  assert.equal(plugin.resolveId('virtual:theme-overlay/theme'), join(dir, 'theme.ts'));
  assert.equal(plugin.resolveId('virtual:theme-overlay/brand.css'), join(dir, 'brand.css'));
  const home = plugin.resolveId('virtual:theme-overlay/home');
  assert.match(home, /theme-overlay-empty\.js$/, 'no home.ts: the theme\'s own home');
  assert.equal(plugin.load(home), 'export const theme = undefined; export const home = undefined;');
  assert.equal(plugin.resolveId('virtual:theme-overlay/other'), undefined);
  assert.equal(plugin.resolveId('./x.js'), undefined);

  const none = themeOverlay(null);
  assert.match(none.resolveId('virtual:theme-overlay/brand.css'), /theme-overlay-empty\.css$/);
  assert.equal(none.load(none.resolveId('virtual:theme-overlay/brand.css')), '');
});

test('the overlay\'s public folder serves the site\'s files when it exists', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tf-overlay-'));
  assert.equal(overlayPublicDir(dir), undefined);
  assert.equal(overlayPublicDir(null), undefined);
  mkdirSync(join(dir, 'public'));
  assert.equal(overlayPublicDir(dir), join(dir, 'public'));
});

test('merge: objects merge deeply, arrays and values replace, undefined keeps the default', () => {
  const base = { preset: 'plain', demoBar: undefined, product: { bundle: 2, trust: [{ text: 'a' }], gallery: undefined }, menu: { columns: 4 } };
  const merged = merge(base, { preset: 'luxe', demoBar: { text: 'Demo' }, product: { trust: [{ text: 'b' }], gallery: 'slider' } });
  assert.deepEqual(merged, { preset: 'luxe', demoBar: { text: 'Demo' }, product: { bundle: 2, trust: [{ text: 'b' }], gallery: 'slider' }, menu: { columns: 4 } });
  assert.equal(merge(base, undefined), base);
  assert.deepEqual(base.product.trust, [{ text: 'a' }], 'the default is not changed');
});
