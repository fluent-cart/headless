// `npm test -w astro`; the SDK must be built first (`npm run build -w storefront`)
import test from 'node:test';
import assert from 'node:assert/strict';
import { getClient } from '../../elements/src/client.js';

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const cartOf = (quantity) => ({ cart: { item_count: quantity, lines: quantity ? [{ key: '7', variation_id: 7, quantity }] : [] } });
const deferred = () => {
  let resolve;
  const promise = new Promise((done) => (resolve = done));
  return { promise, resolve };
};

let run = 0;
/** A fresh copy of the store module; the client and its token store are shared. */
async function freshStore(token = 'tok') {
  getClient().store.cart.forget();
  if (token) {
    getClient().tokenStore.set('cart_token', token);
  }
  return import('../../elements/src/stores/cart.js?run=' + ++run);
}

test('a slow first read does not overwrite a newer write', async () => {
  const store = await freshStore();
  const slowGet = deferred();
  globalThis.fctFetch = async (url, init) => {
    if (init.method === 'GET') {
      await slowGet.promise;
      return json(200, cartOf(1));
    }
    if (url.endsWith('/cart')) {
      return json(201, { cart_token: 't', ...cartOf(0) });
    }
    return json(200, cartOf(2));
  };

  const loading = store.loadCart();
  const adding = store.addToCart(7, 1);
  slowGet.resolve();
  await Promise.all([loading, adding]);

  assert.equal(store.$cart.get().item_count, 2, 'The cart after the add wins.');
});

test('a line change on a gone cart empties the cart instead of restoring stale lines', async () => {
  const store = await freshStore();
  store.$cart.set(cartOf(1).cart);
  globalThis.fctFetch = async (url) =>
    url.endsWith('/cart')
      ? json(201, { cart_token: 'new', ...cartOf(0) })
      : json(404, { error: { code: 'cart_not_found', message: 'gone', fields: {} } });

  await assert.rejects(store.removeLine('7'), (error) => error.code === 'cart_not_found');

  assert.equal(store.$cart.get(), null);
});

test('a change shows at once and rolls back when the server refuses it', async () => {
  const store = await freshStore();
  store.$cart.set(cartOf(1).cart);
  const answer = deferred();
  globalThis.fctFetch = async () => {
    await answer.promise;
    return json(400, { error: { code: 'invalid_param', message: 'no', fields: { quantity: 'Too many.' } } });
  };

  const changing = store.updateLine('7', 5);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(store.$cart.get().lines[0].quantity, 5, 'Optimistic quantity.');
  assert.equal(store.$cartBusy.get(), true);

  answer.resolve();
  await assert.rejects(changing);
  assert.equal(store.$cart.get().lines[0].quantity, 1, 'Rolled back.');
  assert.equal(store.$cartBusy.get(), false);
});
