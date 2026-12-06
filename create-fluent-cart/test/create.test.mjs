// `npm create fluent-cart` runs create-astro with the FluentCart starter, then prints the next steps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs, npmArgs, nextSteps, run, TEMPLATE } from '../lib/create.mjs';

const PKG = join(dirname(fileURLToPath(import.meta.url)), '..');

test('the folder is the first argument that is not an option; the rest goes to create-astro', () => {
  assert.deepEqual(parseArgs(['my-store', '--install', '--git']), { dir: 'my-store', rest: ['--install', '--git'] });
  assert.deepEqual(parseArgs(['--yes', 'shop']), { dir: 'shop', rest: ['--yes'] });
  assert.deepEqual(parseArgs([]), { dir: null, rest: [] });
});

test('npm create astro@latest <dir> -- --template fluent-cart/headless/starter-astro <options>', () => {
  assert.equal(TEMPLATE, 'fluent-cart/headless/starter-astro');
  assert.deepEqual(npmArgs(['my-store', '--yes']), ['create', 'astro@latest', 'my-store', '--', '--template', TEMPLATE, '--yes']);
  assert.deepEqual(npmArgs([]), ['create', 'astro@latest', '--', '--template', TEMPLATE]);
  assert.throws(() => npmArgs(['x', '--template', 'other']), /sets the template itself/);
  assert.throws(() => npmArgs(['x', '--template=other']), /sets the template itself/);
});

function fakeSpawn(code, calls) {
  return (command, args, options) => {
    calls.push({ command, args, options });
    const child = new EventEmitter();
    setImmediate(() => (code instanceof Error ? child.emit('error', code) : child.emit('exit', code)));
    return child;
  };
}

test('after create-astro succeeds it prints the steps that connect the store; on failure it passes the code', async () => {
  const calls = [];
  const logs = [];
  assert.equal(await run(['my-store'], { spawnImpl: fakeSpawn(0, calls), log: (text) => logs.push(text), platform: 'darwin' }), 0);
  assert.deepEqual(calls[0].args, npmArgs(['my-store']));
  assert.equal(calls[0].command, 'npm');
  assert.equal(calls[0].options.shell, false);
  assert.match(logs.join(''), /cd my-store/);
  assert.match(logs.join(''), /FCT_STORE_URL.*FCT_STORE_KEY/);
  assert.match(logs.join(''), /npx @fluent-cart\/astro check --only api/);

  const failed = [];
  assert.equal(await run(['x'], { spawnImpl: fakeSpawn(3, []), log: (text) => failed.push(text) }), 3);
  assert.deepEqual(failed, []);
  assert.equal(await run(['x'], { spawnImpl: fakeSpawn(new Error('ENOENT'), []), log: () => {} }), 1);

  const windows = [];
  await run(['x'], { spawnImpl: fakeSpawn(0, windows), log: () => {}, platform: 'win32' });
  assert.equal(windows[0].options.shell, true, 'npm is npm.cmd on Windows');
});

test('without a folder the steps still read well', () => {
  assert.match(nextSteps(null), /cd <your project folder>/);
});

test('the packed package holds the command and its library, no dependencies; a bad option exits 2 before npm runs', () => {
  const out = mkdtempSync(join(tmpdir(), 'fct-create-'));
  const packed = JSON.parse(execFileSync('npm', ['pack', '--json', '--pack-destination', out], { cwd: PKG, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))[0];
  assert.deepEqual(packed.files.map((file) => file.path).sort(), ['LICENSE', 'README.md', 'bin/create-fluent-cart.mjs', 'lib/create.mjs', 'package.json']);
  execFileSync('tar', ['-xzf', join(out, packed.filename), '-C', out]);
  const manifest = JSON.parse(execFileSync('cat', [join(out, 'package', 'package.json')], { encoding: 'utf8' }));
  assert.equal(manifest.dependencies, undefined);
  assert.deepEqual(manifest.bin, { 'create-fluent-cart': 'bin/create-fluent-cart.mjs' });
  const bad = spawnSync(process.execPath, [join(out, 'package', 'bin', 'create-fluent-cart.mjs'), 'x', '--template', 'other'], { encoding: 'utf8' });
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /sets the template itself/);
});
