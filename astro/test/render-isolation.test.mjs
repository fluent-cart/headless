// Test files run in parallel processes, and each starts a Vite server through render.mjs. On a cold
// cache they raced to write node_modules/.vite/deps (ENOTEMPTY on rename): 7 failures in a fresh clone.
// Each renderer now has its own cache folder, removed on close.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { astroRenderer } from './render.mjs';

test('two renderers at once use separate cache folders outside node_modules/.vite, removed on close', async () => {
  const [a, b] = await Promise.all([astroRenderer(), astroRenderer()]);
  try {
    assert.notEqual(a.cacheDir, b.cacheDir);
    for (const dir of [a.cacheDir, b.cacheDir]) {
      assert.doesNotMatch(dir, /node_modules[\\/]\.vite/);
      assert.ok(existsSync(dir));
    }
    assert.match(await a.render('Banner', { title: 'Hello' }), /Hello/);
  } finally {
    await a.close();
    await b.close();
  }
  assert.equal(existsSync(a.cacheDir), false);
  assert.equal(existsSync(b.cacheDir), false);
});
