// Build-time store info: a logo URL that is not an image is dropped
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const { resetStoreInfo, storeInfo } = await import('../src/components/store-info.js');

const store = (logo) => ({ store: { name: 'Bean Co', url: 'https://shop.example.com/', logo, currency: 'USD', currencies: ['USD'], countries: [], number_format: {} }, checkout_mode: 'headless', gateways: [], features: { licenses: false } });
const json = (body) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });

beforeEach(() => resetStoreInfo());

function serve(logo, logoResponse) {
  const heads = [];
  globalThis.fctFetch = async () => json(store(logo));
  const fetchImpl = async (url, init) => {
    heads.push([init.method, init.redirect, url]);
    return logoResponse;
  };
  return { heads, fetchImpl };
}

test('a logo that answers with an image is kept', async () => {
  const { heads, fetchImpl } = serve('https://shop.example.com/logo.png', new Response(null, { status: 200, headers: { 'Content-Type': 'image/png' } }));
  assert.equal((await storeInfo(fetchImpl)).store.logo, 'https://shop.example.com/logo.png');
  assert.deepEqual(heads, [['HEAD', 'manual', 'https://shop.example.com/logo.png']]);
});

test('a missing logo that redirects to the home page becomes null', async () => {
  const { fetchImpl } = serve('https://shop.example.com/gone.png', new Response(null, { status: 301, headers: { Location: 'https://shop.example.com/' } }));
  const info = await storeInfo(fetchImpl);
  assert.equal(info.store.logo, null);
  assert.equal(info.store.name, 'Bean Co');
});

test('a logo URL that answers with HTML, or not at all, becomes null', async () => {
  let { fetchImpl } = serve('https://shop.example.com/page', new Response('<html>', { status: 200, headers: { 'Content-Type': 'text/html' } }));
  assert.equal((await storeInfo(fetchImpl)).store.logo, null);

  resetStoreInfo();
  globalThis.fctFetch = async () => json(store('https://down.example.com/logo.png'));
  assert.equal((await storeInfo(async () => { throw new TypeError('fetch failed'); })).store.logo, null);
});

test('no logo means no check', async () => {
  const { heads, fetchImpl } = serve(null, null);
  assert.equal((await storeInfo(fetchImpl)).store.logo, null);
  assert.deepEqual(heads, []);
});

test('a host that refuses HEAD is asked with GET', async () => {
  const heads = [];
  globalThis.fctFetch = async () => json(store('https://shop.example.com/logo.png'));
  const fetchImpl = async (url, init) => {
    heads.push(init.method);
    return init.method === 'HEAD' ? new Response(null, { status: 405 }) : new Response('x', { status: 200, headers: { 'Content-Type': 'image/png' } });
  };
  assert.equal((await storeInfo(fetchImpl)).store.logo, 'https://shop.example.com/logo.png');
  assert.deepEqual(heads, ['HEAD', 'GET']);
});
