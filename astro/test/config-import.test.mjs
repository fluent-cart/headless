// The elements' store settings: the Astro integration's in an Astro site, else public environment variables
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import fluentCart from '../src/index.js';

// The elements (and their config import) live in @fluent-cart/elements
const pkg = JSON.parse(readFileSync(new URL('../../elements/package.json', import.meta.url), 'utf8'));

test('package imports: #fluent-cart/config is the integration\'s module under the astro condition, else the env file', () => {
  assert.deepEqual(pkg.imports['#fluent-cart/config'], { astro: './src/config-astro.js', default: './src/config-env.js' });
  assert.match(readFileSync(new URL('../../elements/src/client.js', import.meta.url), 'utf8'), /from '#fluent-cart\/config'/);
});

test('the integration maps #fluent-cart/config to its virtual module, before Vite\'s resolver, with the settings it was given', () => {
  let vite;
  fluentCart({ storeUrl: 'https://s.example', storeKey: 'k1' }).hooks['astro:config:setup']({ updateConfig: (config) => (vite = config.vite) });
  assert.deepEqual(vite.ssr.noExternal, ['@fluent-cart/elements'], 'astro dev renders the elements through Vite too.');
  const [forward, plugin] = vite.plugins;
  assert.equal(forward.enforce, 'pre');
  // The import goes on through the chain as the virtual module, so a test or another plugin can still answer it
  let asked;
  const context = { resolve: (id, importer, options) => ((asked = { id, options }), Promise.resolve({ id: 'resolved' })) };
  forward.resolveId.call(context, '#fluent-cart/config', '/x.js', {});
  assert.deepEqual(asked, { id: 'virtual:fluent-cart/config', options: { skipSelf: true } });
  assert.equal(forward.resolveId.call(context, 'other'), undefined);
  const id = plugin.resolveId('virtual:fluent-cart/config');
  assert.equal(plugin.load(id), 'export default {"storeUrl":"https://s.example","storeKey":"k1"};');
});

test('outside Astro: NEXT_PUBLIC_FCT_STORE_URL and NEXT_PUBLIC_FCT_STORE_KEY', async () => {
  process.env.NEXT_PUBLIC_FCT_STORE_URL = 'https://env.example';
  process.env.NEXT_PUBLIC_FCT_STORE_KEY = 'k2';
  const { default: config } = await import('../../elements/src/config-env.js?env');
  assert.deepEqual(config, { storeUrl: 'https://env.example', storeKey: 'k2' });
});
