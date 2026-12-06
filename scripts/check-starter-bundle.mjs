// After `astro build`: the scripts a page loads up front must not contain a gateway script,
// and must stay within the gzip budget.
// Each adapter is a separate chunk, imported only when the shopper picks that gateway.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// The repo's own gate for the starter build (npm run verify); merchants use npx fluent-cart check
const client = resolve(dirname(fileURLToPath(import.meta.url)), '../starter-astro/dist/client');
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
  const html = readFileSync(join(client, page, 'index.html'), 'utf8');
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

const chunks = readdirSync(join(client, '_astro')).filter((name) => name.endsWith('.js'));
let failed = false;
// Budget: a checkout page's own JS before any gateway script, gzip-compressed as a server sends it
const BUDGET_KB = 20;
const summary = [];

// Both layout presets of the starter
for (const page of ['checkout', 'checkout/split']) {
  const loaded = closure(page);
  for (const [name, host] of GATEWAY_SCRIPTS) {
    const offenders = [...loaded].filter(([, code]) => code.includes(host)).map(([file]) => file);
    if (offenders.length) {
      console.error(`${name} is in the up-front scripts of /${page}: ` + offenders.join(', '));
      failed = true;
    }
  }
  const gzipKb = [...loaded.values()].reduce((sum, code) => sum + gzipSync(code).length, 0) / 1024;
  console.log(`/${page}: ${loaded.size} scripts up front, ${gzipKb.toFixed(1)} KB gzip (budget ${BUDGET_KB} KB)`);
  if (gzipKb > BUDGET_KB) {
    console.error(`Over budget: /${page} loads ${gzipKb.toFixed(1)} KB gzip of its own JS, more than ${BUDGET_KB} KB.`);
    failed = true;
  }
  summary.push(`/${page} ${gzipKb.toFixed(1)} KB`);
}

for (const [name, host] of GATEWAY_SCRIPTS) {
  const lazy = chunks.filter((chunk) => readFileSync(join(client, '_astro', chunk), 'utf8').includes(host));
  console.log(`${name}: referenced by ${lazy.join(', ') || 'none'}`);
  if (!lazy.length) {
    console.error(`No chunk references ${name}: its adapter is missing from the build.`);
    failed = true;
  }
}

if (failed) {
  process.exit(1);
}
console.log(`OK: ${summary.join(', ')} of own JS gzip up front, and each gateway script loads only when the shopper picks that gateway.`);
