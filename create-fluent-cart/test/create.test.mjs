// `npm create fluent-cart` runs create-astro with the FluentCart starter, then prints the next steps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs, npmArgs, nextSteps, run, chooseTemplate, TEMPLATE, NEXT_EXAMPLE } from '../lib/create.mjs';

const PKG = join(dirname(fileURLToPath(import.meta.url)), '..');

test('the folder is the first argument that is not an option; --template astro|next; the rest goes to the create tool', () => {
  assert.deepEqual(parseArgs(['my-store', '--install', '--git']), { dir: 'my-store', template: null, rest: ['--install', '--git'] });
  assert.deepEqual(parseArgs(['--yes', 'shop']), { dir: 'shop', template: null, rest: ['--yes'] });
  assert.deepEqual(parseArgs([]), { dir: null, template: null, rest: [] });
  assert.deepEqual(parseArgs(['shop', '--template', 'next', '--use-npm']), { dir: 'shop', template: 'next', rest: ['--use-npm'] });
  assert.deepEqual(parseArgs(['--template=astro', 'shop']), { dir: 'shop', template: 'astro', rest: [] });
  // Any other template: the FluentCart starters are the point of this tool
  assert.throws(() => parseArgs(['x', '--template', 'other']), /--template is astro or next, not "other"/);
  assert.throws(() => parseArgs(['x', '--template=other']), /--template is astro or next/);
  assert.throws(() => parseArgs(['x', '--template']), /--template is astro or next/);
});

test('astro: npm create astro@latest <dir> -- --template fluent-cart/headless/starter-astro; next: npm create next-app@latest <dir> -- --example <starter-next>', () => {
  assert.equal(TEMPLATE, 'fluent-cart/headless/starter-astro');
  assert.deepEqual(npmArgs({ dir: 'my-store', rest: ['--yes'] }), ['create', 'astro@latest', 'my-store', '--', '--template', TEMPLATE, '--yes']);
  assert.deepEqual(npmArgs({ dir: null }), ['create', 'astro@latest', '--', '--template', TEMPLATE]);
  assert.equal(NEXT_EXAMPLE, 'https://github.com/fluent-cart/headless/tree/main/starter-next');
  assert.deepEqual(npmArgs({ dir: 'shop', template: 'next', rest: ['--use-npm'] }), ['create', 'next-app@latest', 'shop', '--', '--example', NEXT_EXAMPLE, '--use-npm']);
});

test('no --template: a terminal is asked (Astro on Enter); no terminal or --yes is Astro', async () => {
  assert.equal(await chooseTemplate({ rest: [], input: { isTTY: false } }), 'astro');
  assert.equal(await chooseTemplate({ rest: ['--yes'], input: { isTTY: true } }), 'astro');
  const { PassThrough } = await import('node:stream');
  for (const [typed, expected] of [['2\n', 'next'], ['next\n', 'next'], ['\n', 'astro'], ['1\n', 'astro']]) {
    const input = new PassThrough();
    input.isTTY = true;
    const output = new PassThrough();
    const answer = chooseTemplate({ rest: [], input, output });
    input.end(typed);
    assert.equal(await answer, expected, JSON.stringify(typed));
  }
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
  assert.equal(await run(['my-store'], { spawnImpl: fakeSpawn(0, calls), log: (text) => logs.push(text), platform: 'darwin', choose: async () => 'astro' }), 0);
  assert.deepEqual(calls[0].args, npmArgs({ dir: 'my-store', rest: [] }));
  assert.equal(calls[0].command, 'npm');
  assert.equal(calls[0].options.shell, false);
  assert.match(logs.join(''), /cd my-store/);
  assert.match(logs.join(''), /FCT_STORE_URL.*FCT_STORE_KEY/);
  // Renamed on purpose in 0.2.0: the command is in the fluent-cart package
  assert.match(logs.join(''), /npx fluent-cart check --only api/);

  const failed = [];
  const astro = { choose: async () => 'astro' };
  assert.equal(await run(['x'], { ...astro, spawnImpl: fakeSpawn(3, []), log: (text) => failed.push(text) }), 3);
  assert.deepEqual(failed, []);
  assert.equal(await run(['x'], { ...astro, spawnImpl: fakeSpawn(new Error('ENOENT'), []), log: () => {} }), 1);

  const windows = [];
  await run(['x'], { ...astro, spawnImpl: fakeSpawn(0, windows), log: () => {}, platform: 'win32' });
  assert.equal(windows[0].options.shell, true, 'npm is npm.cmd on Windows');
});

test('--template next runs create-next-app with the starter and prints the Next steps', async () => {
  const calls = [];
  const logs = [];
  assert.equal(await run(['shop', '--template', 'next'], { spawnImpl: fakeSpawn(0, calls), log: (text) => logs.push(text), platform: 'darwin', choose: async () => assert.fail('not asked') }), 0);
  assert.deepEqual(calls[0].args, ['create', 'next-app@latest', 'shop', '--', '--example', NEXT_EXAMPLE]);
  assert.match(logs.join(''), /cp \.env\.example \.env\.local/);
  assert.match(logs.join(''), /NEXT_PUBLIC_FCT_STORE_URL/);
  assert.match(logs.join(''), /http:\/\/localhost:3000/);
  assert.match(logs.join(''), /api\/revalidate\?secret=/);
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
  // Changed on purpose: --template now takes astro or next, and any other value names both
  assert.match(bad.stderr, /--template is astro or next, not "other"/);
});
