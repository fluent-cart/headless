// @fluent-cart/elements: framework-free, every export points at a file that exists, nothing from Astro
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

test('every export and the config import point at a file in the package', () => {
  for (const [name, target] of Object.entries(pkg.exports)) {
    assert.ok(existsSync(join(root, target)), `${name} → ${target}`);
  }
  for (const target of Object.values(pkg.imports['#fluent-cart/config'])) {
    assert.ok(existsSync(join(root, target)), target);
  }
});

test('framework-free: no dependency on Astro or a UI framework, and no source imports one', () => {
  const deps = Object.keys({ ...pkg.dependencies, ...pkg.peerDependencies });
  assert.deepEqual(deps.sort(), ['@fluent-cart/storefront', 'nanostores']);
  const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)]));
  for (const file of files(join(root, 'src')).filter((name) => name.endsWith('.js'))) {
    const source = readFileSync(file, 'utf8');
    assert.doesNotMatch(source, /from ['"](astro|react|vue|svelte|preact)['"/]/, file);
    // The only Astro touch: the integration's virtual module, used only under the astro condition
    if (!file.endsWith('config-astro.js')) assert.doesNotMatch(source, /virtual:/, file);
  }
});
