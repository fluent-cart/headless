// `npm test -w astro`; the SDK must be built first (`npm run build -w storefront`)
import test from 'node:test';
import assert from 'node:assert/strict';
import { getClient } from '../../elements/src/client.js';
import { $cart } from '../../elements/src/stores/cart.js';
import { $customer, loadCustomer, signIn, signOut } from '../../elements/src/stores/customer.js';

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const customer = { email: 'ann@example.test', first_name: 'Ann', last_name: '' };

test('signIn sets the customer and the linked cart; signOut clears the customer even when the store fails', async () => {
  getClient().tokenStore.set('cart_token', 'tok');
  const calls = [];
  globalThis.fctFetch = async (url, init) => {
    const path = new URL(url).pathname.replace(/^.*\/storefront\//, '');
    calls.push([path, init.headers['FCT-Customer-Token'] || null]);
    if (path === 'auth/verify') {
      return json(200, { customer_token: '7.' + 'b'.repeat(64), expires_at: '2027-01-01T00:00:00Z', customer, cart: { item_count: 1, lines: [] } });
    }
    return json(500, { error: { code: 'server_error', message: 'Down', fields: {} } });
  };

  await signIn('ann@example.test', '123456');

  assert.deepEqual($customer.get(), customer);
  assert.deepEqual($cart.get(), { item_count: 1, lines: [] }, 'The cart comes back repriced for the customer.');
  $customer.set(null);
  assert.deepEqual(loadCustomer(), customer, 'A new page reads the customer from the token store.');

  await assert.rejects(signOut());

  assert.deepEqual(calls[1], ['auth/logout', '7.' + 'b'.repeat(64)]);
  assert.equal($customer.get(), null);
  assert.equal(loadCustomer(), null, 'The token is gone too.');
  assert.equal($cart.get(), null, 'The cart with the customer details goes too.');
});
