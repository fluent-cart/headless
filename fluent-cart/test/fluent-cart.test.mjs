// `npx fluent-cart` runs the @fluent-cart/astro command line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { kitBin } from '../lib/kit-bin.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PKG = join(HERE, '..');
const BIN = join(PKG, 'bin', 'fluent-cart.mjs');
const tmp = () => mkdtempSync(join(tmpdir(), 'fct-short-'));

test('kitBin finds the installed kit\'s command from its main entry', () => {
  const bin = kitBin();
  assert.match(bin, /bin[\\/]fluent-cart\.mjs$/);
  assert.ok(existsSync(bin));
  assert.match(readFileSync(bin, 'utf8'), /npx @fluent-cart\/astro init/);
});

test('kitBin walks up from any entry file to the kit\'s package.json, and says when the kit is missing', () => {
  const root = join(tmp(), 'node_modules', '@fluent-cart', 'astro');
  mkdirSync(join(root, 'src', 'deep'), { recursive: true });
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: '@fluent-cart/astro', bin: { 'fluent-cart': 'bin/x.mjs' } }));
  writeFileSync(join(root, 'src', 'deep', 'index.js'), '');
  assert.equal(kitBin(() => pathToFileURL(join(root, 'src', 'deep', 'index.js')).href), join(root, 'bin', 'x.mjs'));
  const lonely = tmp();
  writeFileSync(join(lonely, 'index.js'), '');
  assert.throws(() => kitBin(() => pathToFileURL(join(lonely, 'index.js')).href), /@fluent-cart\/astro is not installed/);
});

test('the command passes its arguments and the exit code through', () => {
  const help = spawnSync(process.execPath, [BIN, '--help'], { encoding: 'utf8' });
  assert.equal(help.status, 0);
  assert.match(help.stdout, /npx @fluent-cart\/astro check/);
  const wrong = spawnSync(process.execPath, [BIN, 'check', '--only', 'nope'], { encoding: 'utf8', cwd: tmp() });
  assert.equal(wrong.status, 2);
  assert.match(wrong.stderr, /Unknown check: nope/);
});

test('installed from its packed tarball beside the kit\'s, `fluent-cart init` writes the agent guide', () => {
  const out = tmp();
  const pack = (dir) => JSON.parse(execFileSync('npm', ['pack', '--json', '--pack-destination', out], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))[0];
  const short = pack(PKG);
  assert.deepEqual(short.files.map((file) => file.path).sort(), ['LICENSE', 'README.md', 'bin/fluent-cart.mjs', 'lib/kit-bin.mjs', 'package.json']);
  const kit = pack(join(PKG, '..', 'astro'));
  const project = join(out, 'project');
  mkdirSync(project);
  writeFileSync(join(project, 'package.json'), JSON.stringify({ name: 'p', private: true, type: 'module' }));
  // The kit's own dependencies (@fluent-cart/storefront, nanostores) come from the registry or npm's cache
  execFileSync('npm', ['install', '--prefer-offline', '--no-audit', '--no-fund', join(out, kit.filename), join(out, short.filename)], { cwd: project, stdio: 'ignore' });
  const printed = execFileSync(join(project, 'node_modules', '.bin', 'fluent-cart'), ['init'], { cwd: project, encoding: 'utf8' });
  assert.match(printed, /AGENTS\.md: created/);
  assert.ok(existsSync(join(project, '.agents', 'skills', 'fluent-cart-verify', 'SKILL.md')));
});
