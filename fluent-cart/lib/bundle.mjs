// The JavaScript a built page loads up front: its module scripts, their static imports,
// modulepreload links and inline scripts. Dynamic import() chunks are lazy and not counted.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, dirname, resolve, relative } from 'node:path';

/** Third-party payment scripts that must load only when the shopper picks that gateway. */
export const GATEWAY_SCRIPTS = [
  ['Stripe.js', 'js.stripe.com'],
  ['The PayPal SDK', 'www.paypal.com/sdk/js'],
  ['Paddle.js', 'cdn.paddle.com'],
  ['Accept.js', 'js.authorize.net'],
];

/**
 * A Next.js build: its prerendered pages (.next/server/app/**.html) and where their /_next/static/…
 * scripts are. Null when the project does not use Next.js.
 */
export function nextBuild(cwd) {
  const pkgPath = join(cwd, 'package.json');
  const pkg = existsSync(pkgPath) ? JSON.parse(readFileSync(pkgPath, 'utf8')) : {};
  if (!({ ...pkg.dependencies, ...pkg.devDependencies }).next) return null;
  const dir = join(cwd, '.next');
  return {
    pages: join(dir, 'server', 'app'),
    resolveSrc: (path) => (path.startsWith('/_next/static/') ? join(dir, 'static', path.slice('/_next/static/'.length)) : null),
    // Next writes the page's React Server Component data into inline scripts: data, not the page's code
    isData: (code) => /^\s*\(?self\.__next_[fs]/.test(code),
  };
}

/** The folder that holds the built pages: dist/client with a server adapter, else dist. */
export function clientDir(dist) {
  return existsSync(join(dist, 'client')) ? join(dist, 'client') : dist;
}

const staticImports = (code) => {
  const found = [];
  // import x from "y", import "y", export {x} from "y"; never import("y")
  for (const match of code.matchAll(/(?:\bfrom\s*|\bimport\s*)["']([^"']+\.js)["']/g)) {
    found.push(match[1]);
  }
  return found;
};

/**
 * Every script a page runs up front, as a Map of file (or inline:N) to code.
 * @param {string} client the built client folder
 * @param {string} htmlFile path of the page's HTML file, inside client
 * @param {{ resolveSrc?: (path: string) => string | null, isData?: (code: string) => boolean }} [build]
 *   a Next.js build (nextBuild): where its /_next/static scripts are, and which inline scripts are data
 */
export function upFrontScripts(client, htmlFile, build = {}) {
  const html = readFileSync(htmlFile, 'utf8');
  const pageDir = dirname(htmlFile);
  const queue = [];
  const inline = [];
  const at = (path, from) => (path.startsWith('/') ? (build.resolveSrc && build.resolveSrc(path)) || join(client, path) : join(from, path));
  for (const match of html.matchAll(/<script\b[^>]*type="module"[^>]*>([\s\S]*?)<\/script>/g)) {
    const src = /src="([^"]+)"/.exec(match[0]);
    if (src) {
      if (!/^https?:/.test(src[1])) queue.push(at(src[1], pageDir));
    } else {
      inline.push(match[1]);
      queue.push(...staticImports(match[1]).map((path) => at(path, pageDir)));
    }
  }
  // Inline classic scripts run up front too; JSON-LD and other typed data blocks are not code
  for (const match of html.matchAll(/<script\b(?![^>]*type=)(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) {
    if (match[1].trim() && !(build.isData && build.isData(match[1]))) inline.push(match[1]);
  }
  // Classic external scripts (Next.js loads its chunks this way, async): fetched and run with the page
  for (const match of html.matchAll(/<script\b(?![^>]*type=)[^>]*\bsrc="([^"]+)"[^>]*>/g)) {
    if (!/^https?:/.test(match[1])) queue.push(at(match[1], pageDir));
  }
  for (const match of html.matchAll(/<link\b[^>]*rel="modulepreload"[^>]*href="([^"]+)"/g)) {
    queue.push(at(match[1], pageDir));
  }
  const seen = new Map();
  inline.forEach((code, index) => seen.set(`inline:${index}`, code));
  while (queue.length) {
    const file = resolve(queue.shift());
    if (seen.has(file) || !existsSync(file)) continue;
    const code = readFileSync(file, 'utf8');
    seen.set(file, code);
    for (const path of staticImports(code)) queue.push(at(path, dirname(file)));
  }
  return seen;
}

const gzipCache = new Map();
/** Gzip size in KB of a page's up-front scripts, as a server sends them. */
export function gzipKb(scripts) {
  let bytes = 0;
  for (const [file, code] of scripts) {
    if (!gzipCache.has(file) || file.startsWith('inline:')) gzipCache.set(file, gzipSync(code).length);
    bytes += gzipCache.get(file);
  }
  return bytes / 1024;
}

/** Every HTML page in a build, as paths relative to client. */
export function htmlPages(client) {
  const pages = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (name !== '_astro') walk(path);
      } else if (name.endsWith('.html') && !name.startsWith('_')) {
        // _not-found.html, _global-error.html: Next.js's internal pages, not the site's
        pages.push(relative(client, path));
      }
    }
  };
  walk(client);
  return pages.sort();
}
