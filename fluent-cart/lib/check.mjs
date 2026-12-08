// `fluent-cart check`: the checks an agent (or a person) runs before saying a store is done.
// Each finding names the file and gives a one-line fix. Node built-ins only.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { GATEWAY_SCRIPTS, clientDir, upFrontScripts, gzipKb, htmlPages, nextBuild } from './bundle.mjs';

/**
 * Up-front own JS, KB gzip. The check always prints each page kind's size: performance first is
 * the rule, and the number keeps it honest. Above WARN_KB is a warning, a smoke alarm for something
 * clearly heavy, not a target. The store owner decides: limits they set in package.json
 * "fluentCart.budgets" (any size) are theirs, and a page above one of those fails the check.
 */
export const WARN_KB = 50;
const KINDS = ['checkout', 'account', 'product', 'page'];
export const RECOMMENDED = Object.fromEntries(KINDS.map((kind) => [kind, WARN_KB]));

/** What kind of page a built HTML file is, from what it renders. */
export function pageKind(html) {
  if (/<fct-checkout[\s>]/.test(html)) return 'checkout';
  if (/<fct-(account-[a-z-]+|sign-in)[\s>]/.test(html)) return 'account';
  if (/"@type"\s*:\s*"Product"/.test(html)) return 'product';
  return 'page';
}

const finding = (level, check, file, message, fix, line) => ({ level, check, file, line, message, fix });

/**
 * Every page's up-front JS: above WARN_KB a warning, above the owner's own limit an error;
 * a payment script loaded up front is a warning.
 * @param {{ dist: string, recommended?: Record<string, number>, limits?: Record<string, number> }} options
 */
export function checkBundle({ dist, recommended = RECOMMENDED, limits = {}, build }) {
  const findings = [];
  const notes = [];
  if (!existsSync(dist)) {
    return { findings: [finding('error', 'bundle', relative(process.cwd(), dist) || dist, 'No build to check.', `Run \`${build ? 'npx next build' : 'npx astro build'}\` first, then run the check again.`)], notes };
  }
  const client = clientDir(dist);
  const heaviest = {};
  const above = {};
  const pages = htmlPages(client).map((page) => {
    const file = join(client, page);
    return { page, html: readFileSync(file, 'utf8'), scripts: upFrontScripts(client, file, build) };
  });
  // Next.js: the scripts every page loads (Next.js, React, the root layout) are the framework's floor. The
  // total is reported; the warning looks at what a page adds on top, which the site's own code decides
  const shared = new Map();
  if (build && pages.length) {
    for (const [file, code] of pages[0].scripts) {
      if (!file.startsWith('inline:') && pages.every((item) => item.scripts.has(file))) shared.set(file, code);
    }
  }
  const sharedKb = gzipKb(shared);
  for (const { page, html, scripts } of pages) {
    const kind = pageKind(html);
    const kb = gzipKb(scripts);
    const ownKb = kb - sharedKb;
    if (!heaviest[kind] || kb > heaviest[kind].kb) heaviest[kind] = { page, kb, count: (heaviest[kind]?.count || 0) };
    heaviest[kind].count += 1;
    const own = limits[kind];
    if (own !== undefined) {
      if (kb > own) {
        findings.push(finding('error', 'bundle', page, `Loads ${kb.toFixed(1)} KB gzip of JS up front, above this store's ${kind} limit of ${own} KB (package.json fluentCart.budgets).`,
          'Make the page lighter (load behaviour with import() when it is needed), or ask the store owner to change their limit.'));
      }
    } else if (ownKb > (recommended[kind] ?? recommended.page)) {
      above[kind] = above[kind] || { count: 0, page, kb: 0 };
      above[kind].count += 1;
      if (ownKb > above[kind].kb) Object.assign(above[kind], { page, kb: ownKb });
    }
    for (const [name, host] of GATEWAY_SCRIPTS) {
      if ([...scripts.values()].some((code) => code.includes(host))) {
        findings.push(finding('warning', 'bundle', page, `${name} loads up front.`, `Load ${name} only when the shopper picks that gateway (the kit's <fct-checkout> already does), so other shoppers do not download it.`));
      }
    }
  }
  // One warning per kind, not per page: a catalog has many pages of one kind
  for (const [kind, { count, page, kb }] of Object.entries(above)) {
    const size = recommended[kind] ?? recommended.page;
    const what = sharedKb ? `of its own JS up front, on top of the ${sharedKb.toFixed(1)} KB every page shares` : 'of JS up front';
    findings.push(finding('warning', 'bundle', page, `${count} ${kind} page${count === 1 ? ' loads' : 's load'} more than ${size} KB ${what} (heaviest ${kb.toFixed(1)} KB): something here is heavy.`,
      'Find what this page loads that others do not, then load it with import() when it is needed, drop unused imports, or replace a UI framework with a few lines of plain JS. If the store owner accepts the size, they can set their own limit in package.json fluentCart.budgets.'));
  }
  for (const [kind, { page, kb, count }] of Object.entries(heaviest)) {
    const rule = limits[kind] !== undefined ? ` (store limit ${limits[kind]} KB)` : '';
    const own = sharedKb ? ` first-load (${(kb - sharedKb).toFixed(1)} KB its own)` : '';
    notes.push(`${kind}: ${count} page${count === 1 ? '' : 's'}, heaviest ${page} ${kb.toFixed(1)} KB${own}${rule}`);
  }
  if (sharedKb) notes.unshift(`every page: ${sharedKb.toFixed(1)} KB shared (Next.js, React, the root layout)`);
  return { findings, notes };
}

/** Every <img> in the build has an alt attribute (alt="" for a decorative one). */
export function checkImages({ dist }) {
  const findings = [];
  if (!existsSync(dist)) return { findings, notes: [] };
  const client = clientDir(dist);
  let images = 0;
  for (const page of htmlPages(client)) {
    const html = readFileSync(join(client, page), 'utf8');
    for (const match of html.matchAll(/<img\b[^>]*>/g)) {
      images += 1;
      if (!/\balt\s*=/.test(match[0])) {
        const src = (/\bsrc="([^"]*)"/.exec(match[0]) || [])[1] || '';
        findings.push(finding('error', 'images', page, `An image has no alt attribute${src ? ` (${src.split('/').pop()})` : ''}.`, 'Describe the image in alt; use alt="" only for a decorative image. Kit components set alt from the product title.'));
      }
    }
  }
  return { findings, notes: [`${images} images checked`] };
}

const COLOR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/;
const GLOBAL_RESET = /^\s*(?:a|img|button|input|select|textarea|svg|label|h[1-6]|p|ul|ol|li)\s*(?:,|\{|$)/;

function styleBlocks(file, text) {
  if (extname(file) === '.css') return [{ css: text, offset: 0, global: true }];
  const blocks = [];
  for (const match of text.matchAll(/<style\b([^>]*)>([\s\S]*?)<\/style>/g)) {
    const offset = text.slice(0, match.index + match[0].indexOf('>') + 1).split('\n').length - 1;
    blocks.push({ css: match[2], offset, global: /is:global/.test(match[1]) });
  }
  return blocks;
}

/** CSS that fights the theme: raw colours instead of tokens, !important, unscoped element resets. Warnings. */
export function checkCss({ src }) {
  const findings = [];
  if (!existsSync(src)) return { findings, notes: [] };
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (name !== 'node_modules') walk(path);
      } else if (['.css', '.astro'].includes(extname(name))) {
        files.push(path);
      }
    }
  };
  walk(src);
  for (const file of files) {
    const rel = relative(process.cwd(), file);
    for (const { css, offset, global } of styleBlocks(file, readFileSync(file, 'utf8'))) {
      css.split('\n').forEach((raw, index) => {
        const line = offset + index + 1;
        const text = raw.replace(/\/\*.*?\*\//g, '');
        // A custom property may hold a colour: that is how tokens are made
        if (!/^\s*--[\w-]+\s*:/.test(text) && COLOR.test(text.replace(/var\([^)]*\)/g, ''))) {
          findings.push(finding('warning', 'css', rel, 'A colour is written as a value, not a token.', 'Use a --fct-* token (or your own token set on :root) so presets and dark mode follow.', line));
        }
        if (/!important/.test(text)) {
          findings.push(finding('warning', 'css', rel, '!important is not needed.', 'Kit styles have zero specificity (:where()); a plain selector already wins.', line));
        }
        if (global && GLOBAL_RESET.test(text)) {
          findings.push(finding('warning', 'css', rel, 'A global element rule overrides the kit components too.', 'Scope it to your own markup, for example `.my-page a`, not every `a`.', line));
        }
      });
    }
  }
  return { findings, notes: [`${files.length} style files checked`] };
}

/** Reads FCT_STORE_URL / FCT_STORE_KEY from the environment, then .env files, as Astro (Vite) does. */
export function readEnv(cwd) {
  const env = {};
  for (const name of ['.env', '.env.local', '.env.production', '.env.production.local']) {
    const path = join(cwd, name);
    if (!existsSync(path)) continue;
    for (const line of readFileSync(path, 'utf8').split('\n')) {
      // Next.js sites name them NEXT_PUBLIC_FCT_STORE_URL and _KEY (the browser reads them)
      const match = /^\s*(?:NEXT_PUBLIC_)?(FCT_[A-Z_]+)\s*=\s*(.*?)\s*$/.exec(line);
      if (match && !(match[1] in env && !line.trim().startsWith('FCT_'))) env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  }
  for (const key of ['FCT_STORE_URL', 'FCT_STORE_KEY', 'FCT_SITE_URL']) {
    const value = process.env[key] || process.env['NEXT_PUBLIC_' + key];
    if (value) env[key] = value;
  }
  return env;
}

/** Calls GET /storefront/store as the site's browser would. Prints the host and status, never the key. */
export async function checkApi({ cwd, origin, fetchImpl = globalThis.fetch }) {
  const env = readEnv(cwd);
  const findings = [];
  if (!env.FCT_STORE_URL || !env.FCT_STORE_KEY) {
    findings.push(finding('error', 'api', '.env', `${!env.FCT_STORE_URL ? 'FCT_STORE_URL' : 'FCT_STORE_KEY'} is not set.`,
      'Set FCT_STORE_URL (the WordPress site) and FCT_STORE_KEY (FluentCart → Settings → Storefront API) in .env.'));
    return { findings, notes: [] };
  }
  let host;
  try {
    host = new URL(env.FCT_STORE_URL).host;
  } catch {
    findings.push(finding('error', 'api', '.env', 'FCT_STORE_URL is not a URL.', 'Use the full address, for example https://store.example.com.'));
    return { findings, notes: [] };
  }
  let siteOrigin = origin || 'http://localhost:4321';
  if (!origin && env.FCT_SITE_URL) {
    try {
      siteOrigin = new URL(env.FCT_SITE_URL).origin;
    } catch {
      findings.push(finding('error', 'api', '.env', 'FCT_SITE_URL is not a URL.', 'Use this site\'s full public address, for example https://shop.example.com.'));
      return { findings, notes: [] };
    }
  }
  const url = env.FCT_STORE_URL.replace(/\/+$/, '') + '/wp-json/fluent-cart/v2/storefront/store';
  let response;
  try {
    response = await fetchImpl(url, { headers: { Accept: 'application/json', 'FCT-Store-Key': env.FCT_STORE_KEY, Origin: siteOrigin } });
  } catch (error) {
    const reason = error.cause?.code || error.message;
    // A local site (Valet, Herd, LocalWP, mkcert) signs with a CA that Node does not trust by default
    const certificate = /CERT|SIGNATURE|SELF_SIGNED|UNABLE_TO_GET_ISSUER/.test(reason);
    findings.push(finding('error', 'api', host, `Cannot reach ${host} (${reason}).`, certificate
      ? 'Node does not trust this certificate. For a local site, run with NODE_OPTIONS=--use-system-ca (Node 22.15 or later) after trusting its CA in the system; a public site needs a valid certificate.'
      : 'Check FCT_STORE_URL and that the WordPress site is up.'));
    return { findings, notes: [] };
  }
  let body = {};
  try { body = await response.json(); } catch { /* not JSON */ }
  const code = body?.error?.code || body?.code || '';
  const fixes = {
    rest_no_route: 'Install and activate the FluentCart Headless plugin on the WordPress site.',
    storefront_disabled: 'Turn the API on in FluentCart → Settings → Storefront API.',
    invalid_store_key: 'Copy the store key again from FluentCart → Settings → Storefront API into FCT_STORE_KEY.',
    origin_not_allowed: `Add ${siteOrigin} to the allowed origins in FluentCart → Settings → Storefront API.`,
  };
  if (!response.ok) {
    findings.push(finding('error', 'api', host, `${host} answered ${response.status}${code ? ` ${code}` : ''}.`,
      fixes[code] || 'Open FluentCart → Settings → Storefront API and check that the API is on.'));
    return { findings, notes: [] };
  }
  const store = body.store || {};
  return { findings, notes: [`${host} answered 200 for origin ${siteOrigin}: ${store.name ? `"${store.name}", ` : ''}${store.currency || ''}${Array.isArray(body.gateways) ? `, ${body.gateways.length} payment methods` : ''}`] };
}

/** Layout shift: above CLS_WARN a warning (our target is under 0.02), above CLS_FAIL an error (a page that visibly jumps). */
export const CLS_WARN = 0.02;
export const CLS_FAIL = 0.1;
const VIEWPORTS = [[390, 844, 'phone'], [1440, 900, 'desktop']];

/** Loads Playwright's chromium from the project, or null when it is not installed. */
async function projectChromium(cwd) {
  const require = createRequire(join(cwd, 'package.json'));
  for (const name of ['playwright', '@playwright/test', 'playwright-core']) {
    try {
      const module = await import(pathToFileURL(require.resolve(name)).href);
      return (module.chromium || (module.default && module.default.chromium)) || null;
    } catch { /* not installed */ }
  }
  return null;
}

/** The URL path a built HTML file is served at. */
const pathOf = (page) => '/' + page.replace(/\\/g, '/').replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '');

/**
 * Measures layout shift in a real browser on a running site: one built page of each kind, plus `pages`,
 * at a phone and a desktop width. Needs Playwright in the project and a URL; neither is a dependency of the kit.
 */
export async function checkCls({ cwd, dist, url, pages = [], chromium }) {
  const findings = [];
  if (!url) {
    return { findings: [finding('error', 'cls', 'cls', 'No site to measure.', 'Serve the build (npx astro preview, or node dist/server/entry.mjs) and pass its address: --url http://localhost:4321.')], notes: [] };
  }
  const browserType = chromium || (await projectChromium(cwd));
  if (!browserType) {
    return { findings: [finding('warning', 'cls', 'package.json', 'Layout shift was not measured: Playwright is not installed in this project.', 'npm install -D @playwright/test && npx playwright install chromium, then run the cls check again. Or measure in a browser and report it.')], notes: [] };
  }
  const targets = new Set(pages);
  if (existsSync(dist)) {
    const client = clientDir(dist);
    const seen = new Set();
    for (const page of htmlPages(client)) {
      if (/^404|\/404/.test(page)) continue;
      const kind = pageKind(readFileSync(join(client, page), 'utf8'));
      // The home page and one page of each kind
      if (page === 'index.html' || !seen.has(kind)) targets.add(pathOf(page));
      seen.add(kind);
    }
  }
  const notes = [];
  const browser = await browserType.launch();
  try {
    for (const path of targets) {
      for (const [width, height, label] of VIEWPORTS) {
        const context = await browser.newContext({ viewport: { width, height } });
        const page = await context.newPage();
        await page.addInitScript(() => {
          window.__fctShifts = [];
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              if (entry.hadRecentInput) continue;
              const node = entry.sources && entry.sources[0] && entry.sources[0].node;
              const name = node && node.tagName ? node.tagName.toLowerCase() + (node.id ? '#' + node.id : '') + (typeof node.className === 'string' && node.className ? '.' + node.className.trim().split(/\s+/)[0] : '') : 'unknown';
              window.__fctShifts.push({ value: entry.value, node: name });
            }
          }).observe({ type: 'layout-shift', buffered: true });
        });
        await page.goto(new URL(path, url).href, { waitUntil: 'networkidle' });
        await page.waitForTimeout(1500);
        const shifts = await page.evaluate(() => window.__fctShifts);
        await context.close();
        const cls = shifts.reduce((sum, shift) => sum + shift.value, 0);
        const worst = shifts.slice().sort((a, b) => b.value - a.value)[0];
        notes.push(`${path} ${label} ${cls.toFixed(3)}`);
        if (cls > CLS_WARN) {
          findings.push(finding(cls > CLS_FAIL ? 'error' : 'warning', 'cls', path, `The page moves while it loads at ${label} width: CLS ${cls.toFixed(3)}${worst ? ` (most from ${worst.node})` : ''}.`,
            'Give late content its final size from the first paint: reserve its height, render it on the server, or apply URL-dependent state with an inline script before first paint. See the fluent-cart-performance skill.'));
        }
      }
    }
  } finally {
    await browser.close();
  }
  return { findings, notes: [notes.join('; ')] };
}

export const CHECKS = ['api', 'bundle', 'images', 'css'];
/** Checks that run only when asked for with --only */
export const OPTIONAL_CHECKS = ['cls'];

/** Runs the checks and returns { results: { [check]: { findings, notes } }, errors, warnings }. */
export async function runChecks({ cwd, only = CHECKS, dist, src, origin, budgets, fetchImpl, url, pages, chromium }) {
  const pkgPath = join(cwd, 'package.json');
  const pkg = existsSync(pkgPath) ? JSON.parse(readFileSync(pkgPath, 'utf8')) : {};
  // The store owner's own limits, any size: they decide what their store loads
  const limits = {};
  const configFindings = [];
  for (const [kind, value] of Object.entries({ ...(pkg.fluentCart?.budgets || {}), ...(budgets || {}) })) {
    if (!(kind in RECOMMENDED) || typeof value !== 'number' || !(value > 0)) {
      configFindings.push(finding('error', 'bundle', 'package.json', `fluentCart.budgets.${kind} is not a page kind with a size.`, `Use ${Object.keys(RECOMMENDED).join(', ')} with a size in KB.`));
    } else {
      limits[kind] = value;
    }
  }
  // A Next.js project: its prerendered pages in .next/server/app, its scripts in .next/static
  const next = dist ? null : nextBuild(cwd);
  const distDir = dist || (next ? next.pages : join(cwd, 'dist'));
  const results = {};
  for (const check of only) {
    if (check === 'api') results.api = await checkApi({ cwd, origin, fetchImpl });
    if (check === 'bundle') {
      results.bundle = checkBundle({ dist: distDir, limits, build: next || undefined });
      results.bundle.findings.unshift(...configFindings);
    }
    if (check === 'images') results.images = checkImages({ dist: distDir });
    if (check === 'css') results.css = checkCss({ src: src || join(cwd, next && !existsSync(join(cwd, 'src')) ? 'app' : 'src') });
    if (check === 'cls') results.cls = await checkCls({ cwd, dist: distDir, url, pages, chromium });
  }
  const all = Object.values(results).flatMap((result) => result.findings);
  return { results, errors: all.filter((item) => item.level === 'error').length, warnings: all.filter((item) => item.level === 'warning').length };
}
