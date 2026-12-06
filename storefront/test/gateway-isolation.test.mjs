// Runs against the built dist/. The client entry loads no gateway script, and each
// gateway subpath loads only its own a shop that uses one gateway
// never downloads another's code.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const HOSTS = {
  stripe: ['js.stripe.com'],
  paypal: ['www.paypal.com/sdk/js'],
  paddle: ['cdn.paddle.com'],
  authorizenet: ['js.authorize.net', 'jstest.authorize.net'],
};

// The entry file and every file it imports statically
function closure(entry) {
  const seen = new Map();
  const queue = [join(dist, entry)];
  while (queue.length) {
    const file = resolve(queue.shift());
    if (seen.has(file)) continue;
    const code = readFileSync(file, 'utf8');
    seen.set(file, code);
    for (const match of code.matchAll(/(?:\bfrom\s*|\bimport\s*)["'](\.[^"']+\.js)["']/g)) {
      queue.push(join(dirname(file), match[1]));
    }
  }
  return [...seen.values()].join('\n');
}

test('the client entry references no gateway script', () => {
  const code = closure('index.js');
  for (const [gateway, hosts] of Object.entries(HOSTS)) {
    for (const host of hosts) {
      assert.ok(!code.includes(host), `index.js must not load ${gateway} (${host})`);
    }
  }
});

for (const file of readdirSync(join(dist, 'payments')).filter((name) => name.endsWith('.js'))) {
  const gateway = file.replace(/\.js$/, '');
  test(`@fluent-cart/storefront/${gateway} loads only its own gateway script`, () => {
    const code = closure(join('payments', file));
    assert.ok(HOSTS[gateway], `${gateway} has no expected script host in this test`);
    assert.ok(HOSTS[gateway].some((host) => code.includes(host)), `${gateway} must load its own script`);
    for (const [other, hosts] of Object.entries(HOSTS)) {
      if (other === gateway) continue;
      for (const host of hosts) {
        assert.ok(!code.includes(host), `${gateway} must not load ${other} (${host})`);
      }
    }
  });
}
