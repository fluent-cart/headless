// After `astro build`: the own JavaScript each page type loads up front, gzip, against its budget in DESIGN.md.
// Lazy chunks (quick view, the lightbox, gateway scripts) are not counted.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// A static build writes dist/; a build with a server adapter writes dist/client/
// The repo's own gate for the theme build (npm run verify); merchants use npx fluent-cart check
const dist = resolve(dirname(fileURLToPath(import.meta.url)), '../theme-fluent/dist');
const client = existsSync(join(dist, 'client')) ? join(dist, 'client') : dist;
const GATEWAY_SCRIPTS = [
  ['Stripe.js', 'js.stripe.com'],
  ['The PayPal SDK', 'www.paypal.com/sdk/js'],
  ['Paddle.js', 'cdn.paddle.com'],
  ['Accept.js', 'js.authorize.net'],
];

const staticImports = (code) => {
  const found = [];
  // import x from "y", import "y", export {x} from "y"; never import("y")
  for (const match of code.matchAll(/(?:\bfrom\s*|\bimport\s*)["']([^"']+\.js)["']/g)) {
    found.push(match[1]);
  }
  return found;
};

function closure(page) {
  const html = readFileSync(page.endsWith('.html') ? join(client, page) : join(client, page, 'index.html'), 'utf8');
  const queue = [];
  const inline = [];
  for (const match of html.matchAll(/<script\b[^>]*type="module"[^>]*>([\s\S]*?)<\/script>/g)) {
    const src = /src="([^"]+)"/.exec(match[0]);
    if (src) {
      queue.push(join(client, src[1]));
    } else {
      inline.push(match[1]);
      queue.push(...staticImports(match[1]).map((path) => (path.startsWith('/') ? join(client, path) : join(client, page, path))));
    }
  }
  // Inline classic scripts run up front too (the collection page's filter core); JSON-LD is data, not code
  for (const match of html.matchAll(/<script\b(?![^>]*type=)[^>]*>([\s\S]*?)<\/script>/g)) {
    if (match[1].trim()) {
      inline.push(match[1]);
    }
  }
  for (const match of html.matchAll(/<link\b[^>]*rel="modulepreload"[^>]*href="([^"]+)"/g)) {
    queue.push(join(client, match[1]));
  }

  const seen = new Map();
  inline.forEach((code, index) => seen.set(`inline:${index}`, code));
  while (queue.length) {
    const file = resolve(queue.shift());
    if (seen.has(file) || !existsSync(file)) {
      continue;
    }
    const code = readFileSync(file, 'utf8');
    seen.set(file, code);
    for (const path of staticImports(code)) {
      queue.push(path.startsWith('/') ? join(client, path) : join(dirname(file), path));
    }
  }
  return seen;
}


/**
 * Up-front own JS per page type, gzip (DESIGN.md). Lazy chunks are not counted.
 * A page type missing from the build (not built yet) is skipped.
 */
const BUDGETS = [
  ['home', '', 20],
  ['collection', 'collections/all', 22],
  ['product', null, 24],
  ['search', 'search', 20],
  ['checkout', 'checkout', 20],
  ['404', '404.html', 18],
  // Proposed in the portal project (the kit's account elements and the account frame)
  ['account', 'account', 22],
];
const productPage = existsSync(join(client, 'products')) ? readdirSync(join(client, 'products')).find((name) => existsSync(join(client, 'products', name, 'index.html'))) : null;
let over = false;
for (const [type, path, budget] of BUDGETS) {
  const page = type === 'product' ? (productPage ? join('products', productPage) : null) : path;
  if (page === null || !existsSync(page.endsWith('.html') ? join(client, page) : join(client, page, 'index.html'))) {
    console.log(`${type.padEnd(11)} not built yet`);
    continue;
  }
  const total = [...closure(page).values()].reduce((sum, code) => sum + gzipSync(code).length, 0) / 1024;
  const ok = total <= budget;
  over ||= !ok;
  console.log(`${type.padEnd(11)} ${total.toFixed(1).padStart(5)} KB of ${budget} KB ${ok ? 'OK' : 'OVER'}`);
}
process.exit(over ? 1 : 0);
