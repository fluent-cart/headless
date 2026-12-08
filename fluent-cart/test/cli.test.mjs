// The fluent-cart command line: init (the agent guide in a project) and check.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { init, SKILL_FOLDERS } from '../lib/init.mjs';
import { checkBundle, checkImages, checkCss, checkApi, checkCls, pageKind, readEnv, runChecks } from '../lib/check.mjs';

const KIT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SKILLS = readdirSync(join(KIT, 'agents', 'skills')).sort();
const tmp = () => mkdtempSync(join(tmpdir(), 'fct-cli-'));
const write = (path, text) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
};

test('the skills are valid Claude Code skills: frontmatter first, a name that matches the folder, a description', () => {
  assert.equal(SKILLS.length, 6);
  for (const name of SKILLS) {
    const text = readFileSync(join(KIT, 'agents', 'skills', name, 'SKILL.md'), 'utf8');
    const front = /^---\nname: ([a-z0-9-]+)\ndescription: (.+)\n---\n/.exec(text);
    assert.ok(front, `${name}: frontmatter`);
    assert.equal(front[1], name);
    assert.ok(front[2].length > 80 && front[2].length < 1024, `${name}: description length`);
  }
  // Every skill AGENTS.md names exists, and every skill is named there
  const agents = readFileSync(join(KIT, 'agents', 'AGENTS.md'), 'utf8');
  assert.deepEqual([...agents.matchAll(/`(fluent-cart-[a-z-]+)`/g)].map((match) => match[1]).filter((name, index, all) => all.indexOf(name) === index).sort(), SKILLS);
});

test('init in an empty project writes AGENTS.md, CLAUDE.md (@AGENTS.md) and every skill with the frontmatter still first', () => {
  const cwd = tmp();
  init({ cwd });
  assert.match(readFileSync(join(cwd, 'AGENTS.md'), 'utf8'), /<!-- fluent-cart:start -->[\s\S]*## FluentCart storefront[\s\S]*<!-- fluent-cart:end -->/);
  assert.equal(readFileSync(join(cwd, 'CLAUDE.md'), 'utf8'), '@AGENTS.md\n');
  // Codex and Antigravity scan .agents/skills; Claude Code scans .claude/skills
  assert.deepEqual(SKILL_FOLDERS, ['.agents', '.claude']);
  for (const folder of SKILL_FOLDERS) {
    for (const name of SKILLS) {
      const text = readFileSync(join(cwd, folder, 'skills', name, 'SKILL.md'), 'utf8');
      assert.match(text, new RegExp(`^---\\nname: ${name}\\n`));
      // Renamed on purpose in 0.2.0: the stamp names the fluent-cart package and command
      assert.match(text, /\n---\n<!-- Written by fluent-cart .* \(npx fluent-cart init\)/);
    }
  }
});

test('init again changes nothing', () => {
  const cwd = tmp();
  init({ cwd });
  const second = init({ cwd });
  assert.ok(second.every(({ action }) => action === 'unchanged'), JSON.stringify(second));
});

test('init keeps what a person wrote: AGENTS.md text around the section, CLAUDE.md lines, hand-edited skills', () => {
  const cwd = tmp();
  write(join(cwd, 'AGENTS.md'), '# My shop\n\nUse pnpm.\n');
  write(join(cwd, 'CLAUDE.md'), '# Notes\nBe brief.\n');
  const edited = '---\nname: fluent-cart-design\ndescription: mine\n---\nMy own design rules.\n';
  write(join(cwd, '.claude', 'skills', 'fluent-cart-design', 'SKILL.md'), edited);

  const done = Object.fromEntries(init({ cwd }).map(({ path, action }) => [path, action]));
  const agents = readFileSync(join(cwd, 'AGENTS.md'), 'utf8');
  assert.ok(agents.startsWith('# My shop\n\nUse pnpm.\n\n<!-- fluent-cart:start -->'));
  assert.equal(readFileSync(join(cwd, 'CLAUDE.md'), 'utf8'), '# Notes\nBe brief.\n\n@AGENTS.md\n');
  assert.equal(readFileSync(join(cwd, '.claude', 'skills', 'fluent-cart-design', 'SKILL.md'), 'utf8'), edited);
  assert.match(done['.claude/skills/fluent-cart-design/SKILL.md'], /^skipped/);

  // The section is replaced in place on the next init; text after it stays too
  writeFileSync(join(cwd, 'AGENTS.md'), agents.replace('## FluentCart storefront', '## Old section') + '\n## After\n');
  init({ cwd });
  const again = readFileSync(join(cwd, 'AGENTS.md'), 'utf8');
  assert.ok(again.startsWith('# My shop') && again.endsWith('\n## After\n') && again.includes('## FluentCart storefront') && !again.includes('## Old section'));
  assert.equal((again.match(/fluent-cart:start/g) || []).length, 1);

  init({ cwd, force: true });
  assert.notEqual(readFileSync(join(cwd, '.claude', 'skills', 'fluent-cart-design', 'SKILL.md'), 'utf8'), edited, '--force replaces a hand-edited skill');
});

test('pageKind tells checkout, account, product and other pages apart', () => {
  assert.equal(pageKind('<fct-checkout receipt-url="/r">'), 'checkout');
  assert.equal(pageKind('<fct-account-orders></fct-account-orders>'), 'account');
  assert.equal(pageKind('<fct-sign-in redirect="/account">'), 'account');
  assert.equal(pageKind('<script type="application/ld+json">{"@type":"Product"}</script>'), 'product');
  assert.equal(pageKind('<fct-cart></fct-cart><fct-customer-menu>'), 'page');
});

function site(pages) {
  const dist = join(tmp(), 'dist');
  for (const [path, text] of Object.entries(pages)) write(join(dist, path), text);
  return dist;
}

test('bundle: counts a page\'s module scripts, their static imports and inline scripts; not dynamic imports or JSON-LD', () => {
  const big = 'x'.repeat(10);
  const dist = site({
    'index.html': '<script type="module" src="/_astro/a.js"></script><script type="application/ld+json">{"@type":"Thing"}</script>',
    '_astro/a.js': `import "./b.js"; const later = () => import("./lazy.js"); ${big}`,
    '_astro/b.js': 'export const b = 1;',
    '_astro/lazy.js': 'js.stripe.com '.repeat(5000),
  });
  const { findings, notes } = checkBundle({ dist });
  assert.deepEqual(findings, [], 'the lazy Stripe chunk is not up front');
  // The note always shows the size (changed on purpose: performance first, with one 50 KB warning line)
  assert.match(notes[0], /^page: 1 page, heaviest index.html 0\.\d KB$/);
});

// Performance first, not hard limits: it is the merchant's store, and they decide what it loads.
// Above 50 KB and a payment script up front are warnings; only the owner's own limit fails.
test('bundle: more than 50 KB up front and a payment script up front are warnings with a fix', () => {
  const dist = site({
    'checkout/index.html': '<fct-checkout></fct-checkout><script type="module" src="/_astro/c.js"></script>',
    '_astro/c.js': `${heavyPage(51)}\nconst s = "https://js.stripe.com/v3";`,
  });
  const { findings } = checkBundle({ dist });
  assert.deepEqual(findings.map((item) => item.level), ['warning', 'warning']);
  assert.match(findings[0].message, /Stripe\.js loads up front/);
  assert.match(findings[1].message, /^1 checkout page loads more than 50 KB of JS up front \(heaviest 5\d\.\d KB\): something here is heavy\.$/);
  assert.match(findings[1].fix, /^Find what this page loads/);
  assert.ok(findings.every((item) => item.file === join('checkout', 'index.html')));
});

/** A built page whose one script gzips to about `kb` KB. */
function heavyPage(kb) {
  let code = '';
  let index = 0;
  // Random-looking text barely compresses: grow it until the gzip size passes kb
  while (gzipSync(code).length < kb * 1024) code += `const v${index++} = "${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}";\n`;
  return code;
}

test('bundle: pages above 50 KB are one warning per kind, not one per page; 49 KB is fine', () => {
  const code = heavyPage(51);
  const dist = site({
    'products/a/index.html': '<script type="application/ld+json">{"@type":"Product"}</script><script type="module" src="/_astro/p.js"></script>',
    'products/b/index.html': '<script type="application/ld+json">{"@type":"Product"}</script><script type="module" src="/_astro/p.js"></script>',
    '_astro/p.js': code,
  });
  const { findings } = checkBundle({ dist });
  assert.equal(findings.length, 1);
  assert.equal(findings[0].level, 'warning');
  assert.match(findings[0].message, /^2 product pages load more than 50 KB/);
  const light = site({ 'index.html': '<script type="module" src="/_astro/a.js"></script>', '_astro/a.js': heavyPage(45) });
  assert.deepEqual(checkBundle({ dist: light }).findings, []);
});

test('bundle: the store owner sets their own limits in package.json, higher or lower; only those fail', async () => {
  const cwd = tmp();
  write(join(cwd, 'dist', 'index.html'), '<script type="module" src="/_astro/a.js"></script>');
  write(join(cwd, 'dist', '_astro', 'a.js'), heavyPage(53));

  let { results } = await runChecks({ cwd, only: ['bundle'] });
  assert.deepEqual(results.bundle.findings.map((item) => item.level), ['warning'], 'no limit set: above 50 KB is a warning');

  write(join(cwd, 'package.json'), JSON.stringify({ fluentCart: { budgets: { page: 80 } } }));
  ({ results } = await runChecks({ cwd, only: ['bundle'] }));
  assert.deepEqual(results.bundle.findings, [], 'the owner allowed 80 KB');
  assert.match(results.bundle.notes[0], /\(store limit 80 KB\)$/);

  write(join(cwd, 'package.json'), JSON.stringify({ fluentCart: { budgets: { page: 18 } } }));
  ({ results } = await runChecks({ cwd, only: ['bundle'] }));
  assert.equal(results.bundle.findings.length, 1);
  assert.equal(results.bundle.findings[0].level, 'error');
  assert.match(results.bundle.findings[0].message, /above this store's page limit of 18 KB/);

  write(join(cwd, 'package.json'), JSON.stringify({ fluentCart: { budgets: { home: 18, page: 'small' } } }));
  ({ results } = await runChecks({ cwd, only: ['bundle'] }));
  assert.equal(results.bundle.findings.filter((item) => item.file === 'package.json').length, 2);
});

test('bundle: no build is an error that says to build first; a server build is read from dist/client', () => {
  assert.match(checkBundle({ dist: join(tmp(), 'dist') }).findings[0].fix, /astro build/);
  const dist = site({ 'client/index.html': '<p>hi</p>' });
  assert.match(checkBundle({ dist }).notes[0], /^page: 1 page/);
});

test('images: an <img> without alt is an error; alt="" is fine', () => {
  const dist = site({ 'index.html': '<img src="/a.jpg" alt=""><img src="/b/shoe.jpg"><img alt="Shoe" src="/c.jpg">' });
  const { findings } = checkImages({ dist });
  assert.equal(findings.length, 1);
  assert.match(findings[0].message, /shoe\.jpg/);
});

test('css: raw colours outside tokens, !important and global element resets are warnings with the line', () => {
  const src = join(tmp(), 'src');
  write(join(src, 'styles', 'site.css'), ':root {\n  --brand: #123456;\n}\na { color: inherit; }\n.card { color: var(--fct-text, #111); }\n.bad { color: #ff0000 !important; }\n');
  write(join(src, 'components', 'X.astro'), '---\n---\n<p>x</p>\n<style>\n  p { color: rgb(1 2 3); }\n</style>\n');
  const { findings } = checkCss({ src });
  const lines = findings.map((item) => `${item.file.split('/').pop()}:${item.line} ${item.message.split(' ')[0]}`);
  assert.deepEqual(lines.sort(), [
    'X.astro:5 A',            // raw colour in a component (a scoped style: no reset warning)
    'site.css:4 A',           // global `a` reset
    'site.css:6 !important',
    'site.css:6 A',           // raw colour
  ].sort());
  assert.ok(findings.every((item) => item.level === 'warning'));
});

const response = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function project(env) {
  const cwd = tmp();
  write(join(cwd, '.env'), Object.entries(env).map(([key, value]) => `${key}=${value}`).join('\n'));
  return cwd;
}

test('api: sends the key and this site\'s origin; reports the host and status, never the key', async () => {
  const cwd = project({ FCT_STORE_URL: 'https://store.example.test/', FCT_STORE_KEY: 'fct_pk_secretish', FCT_SITE_URL: 'https://shop.example.test' });
  let seen;
  const result = await checkApi({ cwd, fetchImpl: async (url, init) => {
    seen = { url, init };
    return response(200, { store: { name: 'Demo', currency: 'USD' }, gateways: [{}, {}] });
  } });
  assert.equal(seen.url, 'https://store.example.test/wp-json/fluent-cart/v2/storefront/store');
  assert.equal(seen.init.headers['FCT-Store-Key'], 'fct_pk_secretish');
  assert.equal(seen.init.headers.Origin, 'https://shop.example.test');
  assert.deepEqual(result.findings, []);
  assert.match(result.notes[0], /^store\.example\.test answered 200 for origin https:\/\/shop\.example\.test: "Demo", USD, 2 payment methods$/);
  assert.doesNotMatch(JSON.stringify(result), /fct_pk_secretish/);
});

test('api: each refusal names its fix; the key never appears', async () => {
  const cases = [
    [404, { code: 'rest_no_route', message: 'No route' }, /Install and activate the FluentCart Headless plugin/],
    [404, { error: { code: 'storefront_disabled', message: 'off' } }, /Turn the API on/],
    [401, { error: { code: 'invalid_store_key', message: 'bad' } }, /Copy the store key again/],
    [403, { error: { code: 'origin_not_allowed', message: 'no' } }, /Add http:\/\/localhost:4321 to the allowed origins/],
  ];
  for (const [status, body, fix] of cases) {
    const cwd = project({ FCT_STORE_URL: 'https://store.example.test', FCT_STORE_KEY: 'fct_pk_secretish' });
    const { findings } = await checkApi({ cwd, fetchImpl: async () => response(status, body) });
    assert.equal(findings.length, 1);
    assert.match(findings[0].message, new RegExp(`answered ${status}`));
    assert.match(findings[0].fix, fix);
    assert.doesNotMatch(JSON.stringify(findings), /fct_pk_secretish/);
  }
  const unreachable = await checkApi({ cwd: project({ FCT_STORE_URL: 'https://store.example.test', FCT_STORE_KEY: 'k' }), fetchImpl: async () => { throw new TypeError('fetch failed', { cause: { code: 'ENOTFOUND' } }); } });
  assert.match(unreachable.findings[0].message, /Cannot reach store\.example\.test \(ENOTFOUND\)/);
  const local = await checkApi({ cwd: project({ FCT_STORE_URL: 'https://store.test', FCT_STORE_KEY: 'k' }), fetchImpl: async () => { throw new TypeError('fetch failed', { cause: { code: 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' } }); } });
  assert.match(local.findings[0].fix, /NODE_OPTIONS=--use-system-ca/);
  const missing = await checkApi({ cwd: tmp(), fetchImpl: async () => assert.fail('no call without settings') });
  assert.match(missing.findings[0].message, /FCT_STORE_URL is not set/);
});

test('readEnv: quotes are stripped and the environment wins over .env', () => {
  const cwd = project({ FCT_STORE_URL: '"https://a.test"', FCT_STORE_KEY: "'k1'" });
  process.env.FCT_STORE_KEY = 'k2';
  try {
    assert.deepEqual(readEnv(cwd), { FCT_STORE_URL: 'https://a.test', FCT_STORE_KEY: 'k2' });
  } finally {
    delete process.env.FCT_STORE_KEY;
  }
});

test('the packed package ships the command, the guide and the skills, and `fluent-cart init` runs from it', () => {
  const out = tmp();
  const packed = JSON.parse(execFileSync('npm', ['pack', '--json', '--pack-destination', out], { cwd: KIT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))[0];
  const files = packed.files.map((file) => file.path);
  // The command, its library and the guide (Astro and Next.js); the catalog generator stays in the kit's repo
  for (const path of ['bin/fluent-cart.mjs', 'lib/init.mjs', 'lib/check.mjs', 'lib/bundle.mjs', 'agents/AGENTS.md', 'agents/next/AGENTS.md', 'agents/skills/fluent-cart-build-store/components.md', 'agents/skills/fluent-cart-build-store/components.json', ...SKILLS.map((name) => `agents/skills/${name}/SKILL.md`)]) {
    assert.ok(files.includes(path), `${path} is in the tarball`);
  }
  assert.ok(!files.some((path) => path.startsWith('test/')), 'tests stay out');

  // npm publish drops a bin whose path starts with './' ("script name … was invalid and removed")
  const manifest = JSON.parse(readFileSync(join(KIT, 'package.json'), 'utf8'));
  assert.deepEqual(manifest.bin, { 'fluent-cart': 'bin/fluent-cart.mjs' });
  const unpacked = join(out, 'unpacked');
  mkdirSync(unpacked);
  execFileSync('tar', ['-xzf', join(out, packed.filename), '-C', unpacked]);
  assert.deepEqual(JSON.parse(readFileSync(join(unpacked, 'package', 'package.json'), 'utf8')).bin, { 'fluent-cart': 'bin/fluent-cart.mjs' }, 'the command is in the packed manifest');
  const cwd = tmp();
  const printed = execFileSync(process.execPath, [join(unpacked, 'package', 'bin', 'fluent-cart.mjs'), 'init'], { cwd, encoding: 'utf8' });
  assert.match(printed, /AGENTS\.md: created/);
  assert.ok(existsSync(join(cwd, '.claude', 'skills', 'fluent-cart-verify', 'SKILL.md')));
  assert.ok(existsSync(join(cwd, '.agents', 'skills', 'fluent-cart-verify', 'SKILL.md')));
  const help = execFileSync(process.execPath, [join(unpacked, 'package', 'bin', 'fluent-cart.mjs'), '--help'], { cwd, encoding: 'utf8' });
  // Renamed on purpose in 0.2.0: the command is npx fluent-cart
  assert.match(help, /npx fluent-cart check/);
});

test('the starter and the theme hold what `fluent-cart init` writes today (run it there after changing agents/)', () => {
  const fresh = tmp();
  init({ cwd: fresh });
  for (const project of ['starter-astro', 'theme-fluent']) {
    const root = join(KIT, '..', project);
    const section = (text) => text.slice(text.indexOf('<!-- fluent-cart:start -->'), text.indexOf('<!-- fluent-cart:end -->'));
    assert.equal(section(readFileSync(join(root, 'AGENTS.md'), 'utf8')), section(readFileSync(join(fresh, 'AGENTS.md'), 'utf8')), `${project}/AGENTS.md`);
    assert.match(readFileSync(join(root, 'CLAUDE.md'), 'utf8'), /^@AGENTS\.md$/m);
    for (const folder of SKILL_FOLDERS) {
      for (const name of SKILLS) {
        // Every file init writes: SKILL.md and generated files such as the catalog
        for (const file of readdirSync(join(fresh, folder, 'skills', name))) {
          assert.equal(readFileSync(join(root, folder, 'skills', name, file), 'utf8'), readFileSync(join(fresh, folder, 'skills', name, file), 'utf8'), `${project}: ${folder}/${name}/${file}`);
        }
      }
    }
  }
});

test('api: a bad FCT_SITE_URL is a finding with a fix, not a crash', async () => {
  const cwd = project({ FCT_STORE_URL: 'https://store.example.test', FCT_STORE_KEY: 'k', FCT_SITE_URL: 'shop.example.test' });
  const { findings } = await checkApi({ cwd, fetchImpl: async () => assert.fail('no call with a bad site URL') });
  assert.equal(findings.length, 1);
  assert.match(findings[0].message, /FCT_SITE_URL is not a URL/);
  assert.match(findings[0].fix, /https:\/\/shop\.example\.com/);
});

test('init: a start marker without its end marker is reported and left alone (no second section)', () => {
  for (const broken of ['# Mine\n<!-- fluent-cart:start -->\nold guide\n## My notes\n', '# Mine\n<!-- fluent-cart:end -->\nx\n<!-- fluent-cart:start -->\nold\n', '# Mine\nold\n<!-- fluent-cart:end -->\n']) {
    const cwd = tmp();
    write(join(cwd, 'AGENTS.md'), broken);
    const first = Object.fromEntries(init({ cwd }).map(({ path, action }) => [path, action]));
    init({ cwd });
    assert.equal(readFileSync(join(cwd, 'AGENTS.md'), 'utf8'), broken, 'the file is untouched');
    assert.match(first['AGENTS.md'], /^skipped: the FluentCart section markers are broken/);
  }
});

test('init still recognises a skill stamped by @fluent-cart/astro before 0.2.0 (npx @fluent-cart/astro init) as its own', () => {
  const cwd = tmp();
  init({ cwd });
  const path = join(cwd, '.agents', 'skills', 'fluent-cart-verify', 'SKILL.md');
  // Swapped on purpose in 0.2.0: the command moved to the fluent-cart package, so the earlier stamp is the kit's name
  writeFileSync(path, readFileSync(path, 'utf8').replace('Written by fluent-cart', 'Written by @fluent-cart/astro').replace('(npx fluent-cart init)', '(npx @fluent-cart/astro init)'));
  assert.match(readFileSync(path, 'utf8'), /\(npx @fluent-cart\/astro init\)/);
  const done = Object.fromEntries(init({ cwd }).map(({ path: file, action }) => [file, action]));
  assert.equal(done['.agents/skills/fluent-cart-verify/SKILL.md'], 'updated');
});

test('init reports a new skill as created and a replaced one as updated', () => {
  const cwd = tmp();
  const first = Object.fromEntries(init({ cwd }).map(({ path, action }) => [path, action]));
  assert.equal(first['.claude/skills/fluent-cart-verify/SKILL.md'], 'created');
  const path = join(cwd, '.claude', 'skills', 'fluent-cart-verify', 'SKILL.md');
  writeFileSync(path, readFileSync(path, 'utf8') + '\nold text\n');
  const second = Object.fromEntries(init({ cwd }).map(({ path: file, action }) => [file, action]));
  assert.equal(second['.claude/skills/fluent-cart-verify/SKILL.md'], 'updated');
});

/** A stand-in for Playwright's chromium: each page reports the shifts given for its path. */
function fakeChromium(shiftsByPath, visited) {
  return {
    launch: async () => ({
      newContext: async ({ viewport }) => ({
        newPage: async () => {
          let path = '';
          return {
            addInitScript: async () => {},
            goto: async (href) => { path = new URL(href).pathname + new URL(href).search; visited.push(`${path}@${viewport.width}`); },
            waitForTimeout: async () => {},
            evaluate: async () => shiftsByPath[path] || [],
          };
        },
        close: async () => {},
      }),
      close: async () => {},
    }),
  };
}

test('cls: one built page of each kind plus named pages, at phone and desktop width; above 0.02 warns, above 0.1 fails', async () => {
  const dist = site({
    'index.html': '<p>home</p>',
    'products/a/index.html': '<script type="application/ld+json">{"@type":"Product"}</script>',
    'products/b/index.html': '<script type="application/ld+json">{"@type":"Product"}</script>',
    'checkout/index.html': '<fct-checkout></fct-checkout>',
    'account/sign-in/index.html': '<fct-sign-in></fct-sign-in>',
    '404.html': '<p>gone</p>',
  });
  const visited = [];
  const chromium = fakeChromium({
    '/account/sign-in/': [{ value: 0.106, node: 'footer.fct-store-footer' }],
    '/search?q=hoodie': [{ value: 0.016, node: 'div#search-browse' }, { value: 0.012, node: 'div#search-browse' }],
  }, visited);
  const { findings, notes } = await checkCls({ cwd: tmp(), dist, url: 'http://localhost:4321', pages: ['/search?q=hoodie'], chromium });
  assert.deepEqual([...new Set(visited.map((item) => item.split('@')[0]))].sort(), ['/', '/account/sign-in/', '/checkout/', '/products/a/', '/search?q=hoodie'].sort(), 'one page per kind, the named page, no 404');
  assert.ok(visited.includes('/@390') && visited.includes('/@1440'));
  const byPath = Object.groupBy(findings, (item) => item.file);
  assert.deepEqual(byPath['/account/sign-in/'].map((item) => item.level), ['error', 'error']);
  assert.match(byPath['/account/sign-in/'][0].message, /CLS 0\.106 \(most from footer\.fct-store-footer\)/);
  assert.deepEqual(byPath['/search?q=hoodie'].map((item) => item.level), ['warning', 'warning']);
  assert.match(notes[0], /\/ phone 0\.000/);
});

test('cls: without a URL it says how to serve the build; without Playwright it warns and says how to install it', async () => {
  assert.match((await checkCls({ cwd: tmp(), dist: '/nope' })).findings[0].fix, /--url http:\/\/localhost:4321/);
  const missing = await checkCls({ cwd: tmp(), dist: '/nope', url: 'http://localhost:4321' });
  assert.equal(missing.findings[0].level, 'warning');
  assert.match(missing.findings[0].fix, /npm install -D @playwright\/test/);
});

// A random-looking script of about `kb` KB gzip (random text does not compress)
const noise = (kb, seed = 1) => { let x = seed; let out = ''; while (out.length < kb * 1024 * 1.4) { x = (x * 48271) % 2147483647; out += x.toString(36); } return `var n${seed}="${out}";`; };

test('a Next.js build: its prerendered pages and /_next/static chunks; the shared framework JS reported apart; RSC data not counted', async () => {
  const cwd = tmp();
  write(join(cwd, 'package.json'), JSON.stringify({ dependencies: { next: '16.5.1' } }));
  write(join(cwd, '.next/static/chunks/framework.js'), noise(60, 1));
  write(join(cwd, '.next/static/chunks/product.js'), noise(3, 2));
  write(join(cwd, '.next/static/chunks/heavy.js'), noise(65, 3));
  const page = (scripts, body = '') => `<html><head>${scripts.map((name) => `<script src="/_next/static/chunks/${name}.js" async=""></script>`).join('')}</head><body>${body}<script>self.__next_f.push([1,"${noise(20, 9)}"])</script></body></html>`;
  write(join(cwd, '.next/server/app/index.html'), page(['framework']));
  // Next's internal pages are not the site's: not measured (this one lacks the framework chunk)
  write(join(cwd, '.next/server/app/_global-error.html'), '<html><body>Error</body></html>');
  write(join(cwd, '.next/server/app/products/a.html'), page(['framework', 'product'], '<script type="application/ld+json">{"@type":"Product"}</script>'));
  write(join(cwd, '.next/server/app/checkout.html'), page(['framework', 'heavy'], '<fct-checkout></fct-checkout>'));
  const { results } = await runChecks({ cwd, only: ['bundle'] });
  const notes = results.bundle.notes.join('; ');
  const shared = Number(/every page: ([\d.]+) KB shared \(Next\.js, React, the root layout\)/.exec(notes)[1]);
  assert.ok(shared > 50, 'The framework chunk is shared by every page (above the 50 KB warning on its own).');
  const [, total, own] = /product: 1 page, heaviest products\/a\.html ([\d.]+) KB first-load \(([\d.]+) KB its own\)/.exec(notes).map(Number);
  assert.ok(own > 1 && own < 5 && Math.abs(total - shared - own) < 0.2, 'The product page: the shared part plus its own chunk; the RSC data is not counted.');
  // The framework alone warns nothing, though above 50 KB; the page that adds more than 50 KB of its own does
  assert.equal(results.bundle.findings.length, 1);
  assert.match(results.bundle.findings[0].message, /1 checkout page loads more than 50 KB of its own JS up front, on top of the [\d.]+ KB every page shares/);
  assert.equal(results.bundle.findings[0].file, 'checkout.html');
});

test('a Next.js project with no build says to run next build; readEnv takes NEXT_PUBLIC_FCT_*', async () => {
  const cwd = tmp();
  write(join(cwd, 'package.json'), JSON.stringify({ dependencies: { next: '16.5.1' } }));
  const { results } = await runChecks({ cwd, only: ['bundle'] });
  assert.match(results.bundle.findings[0].fix, /npx next build/);
  write(join(cwd, '.env.local'), 'NEXT_PUBLIC_FCT_STORE_URL=https://n.test\nNEXT_PUBLIC_FCT_STORE_KEY="k3"\n');
  const saved = { ...process.env };
  delete process.env.FCT_STORE_URL; delete process.env.FCT_STORE_KEY;
  try {
    assert.deepEqual(readEnv(cwd), { FCT_STORE_URL: 'https://n.test', FCT_STORE_KEY: 'k3' });
  } finally {
    Object.assign(process.env, saved);
  }
});

test('init in a Next.js project writes the Next guide and its skills; starter-next holds what it writes today', () => {
  const fresh = tmp();
  write(join(fresh, 'package.json'), JSON.stringify({ dependencies: { next: '16.5.1', react: '19.3.1' } }));
  init({ cwd: fresh });
  const agents = readFileSync(join(fresh, 'AGENTS.md'), 'utf8');
  assert.match(agents, /## FluentCart storefront \(Next\.js\)/);
  assert.doesNotMatch(agents, /astro build|Astro components/);
  const nextSkills = readdirSync(join(KIT, 'agents', 'next', 'skills')).sort();
  assert.deepEqual(nextSkills, ['fluent-cart-build-store', 'fluent-cart-checkout', 'fluent-cart-connect', 'fluent-cart-verify']);
  for (const folder of SKILL_FOLDERS) {
    assert.deepEqual(readdirSync(join(fresh, folder, 'skills')).sort(), nextSkills, `${folder}: only the Next skills`);
  }
  // Every skill named in the guide's table is one it writes
  for (const [, name] of agents.matchAll(/\| `(fluent-cart-[a-z-]+)` \|/g)) assert.ok(nextSkills.includes(name), name);
  const root = join(KIT, '..', 'starter-next');
  const section = (text) => text.slice(text.indexOf('<!-- fluent-cart:start -->'), text.indexOf('<!-- fluent-cart:end -->'));
  assert.equal(section(readFileSync(join(root, 'AGENTS.md'), 'utf8')), section(agents), 'starter-next/AGENTS.md');
  for (const folder of SKILL_FOLDERS) {
    for (const name of nextSkills) {
      assert.equal(readFileSync(join(root, folder, 'skills', name, 'SKILL.md'), 'utf8'), readFileSync(join(fresh, folder, 'skills', name, 'SKILL.md'), 'utf8'), `starter-next: ${folder}/${name}`);
    }
  }
});
