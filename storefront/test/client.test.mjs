// Runs against the built dist/: `npm run build -w storefront && npm test -w storefront`
import test from 'node:test';
import assert from 'node:assert/strict';
import { createClient, StorefrontError, memoryStore } from '../dist/index.js';

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

test('store.info() sends the store key to the storefront base URL', async () => {
  const calls = [];
  const client = createClient({
    storeUrl: 'https://shop.example.com/',
    storeKey: 'fct_pk_test',
    tokenStore: memoryStore(),
    fetch: async (url, init) => {
      calls.push({ url, init });
      return json(200, { store: { name: 'Shop' }, checkout_mode: 'headless', gateways: [] });
    },
  });

  const info = await client.store.info();

  assert.equal(info.store.name, 'Shop');
  assert.equal(calls[0].url, 'https://shop.example.com/wp-json/fluent-cart/v2/storefront/store');
  assert.equal(calls[0].init.headers['FCT-Store-Key'], 'fct_pk_test');
  assert.equal(calls[0].init.body, undefined);
});

test('an error envelope becomes a typed StorefrontError', async () => {
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'bad',
    tokenStore: memoryStore(),
    fetch: async () => json(401, { error: { code: 'invalid_store_key', message: 'The store key is missing or not valid.', fields: {} } }),
  });

  await assert.rejects(client.store.info(), (error) => {
    assert.ok(error instanceof StorefrontError);
    assert.equal(error.status, 401);
    assert.equal(error.code, 'invalid_store_key');
    return true;
  });
});

test('a network failure becomes network_error', async () => {
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore: memoryStore(),
    fetch: async () => {
      throw new TypeError('Failed to fetch');
    },
  });

  await assert.rejects(client.store.info(), (error) => error.code === 'network_error' && error.status === 0);
});

test('product.list() sends the filters and skips empty ones', async () => {
  const calls = [];
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore: memoryStore(),
    fetch: async (url) => {
      calls.push(url);
      return json(200, { products: [], next_cursor: null, total: 0 });
    },
  });

  await client.store.product.list({ per_page: 5, collection: 'hats', currency: 'EUR', search: '' });

  const url = new URL(calls[0]);
  assert.equal(url.pathname, '/wp-json/fluent-cart/v2/storefront/products');
  assert.equal(url.searchParams.get('per_page'), '5');
  assert.equal(url.searchParams.get('collection'), 'hats');
  assert.equal(url.searchParams.get('currency'), 'EUR');
  assert.equal(url.searchParams.has('search'), false);
});

test('product.listAll() follows next_cursor until the last page', async () => {
  const pages = {
    '': { products: [{ id: 1 }, { id: 2 }], next_cursor: 'c2', total: 3 },
    c2: { products: [{ id: 3 }], next_cursor: null, total: 3 },
  };
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore: memoryStore(),
    fetch: async (url) => json(200, pages[new URL(url).searchParams.get('cursor') ?? '']),
  });

  const ids = [];
  for await (const product of client.store.product.listAll()) {
    ids.push(product.id);
  }

  assert.deepEqual(ids, [1, 2, 3]);
});

test('product.retrieve() returns the product and encodes the slug', async () => {
  const calls = [];
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore: memoryStore(),
    fetch: async (url) => {
      calls.push(url);
      return json(200, { product: { id: 7, slug: 'red-hat' } });
    },
  });

  const product = await client.store.product.retrieve('red-hat');

  assert.equal(product.id, 7);
  assert.equal(new URL(calls[0]).pathname, '/wp-json/fluent-cart/v2/storefront/products/red-hat');
});

test('collection.list() returns the collections array', async () => {
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore: memoryStore(),
    fetch: async () => json(200, { collections: [{ id: 1, slug: 'hats' }] }),
  });

  assert.deepEqual(await client.store.collection.list(), [{ id: 1, slug: 'hats' }]);
});

test('cart.addItem() creates a cart first and sends its token in the header', async () => {
  const calls = [];
  const tokenStore = memoryStore();
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore,
    fetch: async (url, init) => {
      calls.push({ url, init });
      return url.endsWith('/cart') ? json(201, { cart_token: 'a'.repeat(64), cart: { lines: [] } }) : json(200, { cart: { lines: [{ key: '7' }] } });
    },
  });

  const cart = await client.store.cart.addItem({ variation_id: 7, quantity: 2 });

  assert.equal(cart.lines[0].key, '7');
  assert.equal(calls[0].init.method, 'POST');
  assert.ok(calls[1].url.endsWith('/storefront/cart/items'));
  assert.equal(calls[1].init.headers['FCT-Cart-Token'], 'a'.repeat(64));
  assert.deepEqual(JSON.parse(calls[1].init.body), { variation_id: 7, quantity: 2 });
  assert.equal(tokenStore.get('cart_token'), 'a'.repeat(64));
});

test('a cart_not_found write starts a new cart and runs again', async () => {
  const tokenStore = memoryStore();
  tokenStore.set('cart_token', 'old');
  const tokens = [];
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore,
    fetch: async (url, init) => {
      if (url.endsWith('/cart')) {
        return json(201, { cart_token: 'new', cart: { lines: [] } });
      }
      tokens.push(init.headers['FCT-Cart-Token']);
      return init.headers['FCT-Cart-Token'] === 'old'
        ? json(404, { error: { code: 'cart_not_found', message: 'No open cart has this token.', fields: {} } })
        : json(200, { cart: { lines: [] } });
    },
  });

  await client.store.cart.applyCoupon('TENOFF');

  assert.deepEqual(tokens, ['old', 'new']);
  assert.equal(tokenStore.get('cart_token'), 'new');
});

test('cart.retrieve() never creates a cart and forgets an unknown token', async () => {
  const tokenStore = memoryStore();
  let calls = 0;
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore,
    fetch: async () => {
      calls++;
      return json(404, { error: { code: 'cart_not_found', message: 'gone', fields: {} } });
    },
  });

  assert.equal(await client.store.cart.retrieve(), null);
  assert.equal(calls, 0, 'No token, no request.');

  tokenStore.set('cart_token', 'old');
  assert.equal(await client.store.cart.retrieve(), null);
  assert.equal(tokenStore.get('cart_token'), undefined);
});

const notFound = () => json(404, { error: { code: 'cart_not_found', message: 'No open cart has this token.', fields: {} } });

test('a line or coupon write on a gone cart forgets the token and starts no cart', async () => {
  const tokenStore = memoryStore();
  const calls = [];
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore,
    fetch: async (url, init) => {
      calls.push(init.method + ' ' + new URL(url).pathname);
      return notFound();
    },
  });

  for (const write of [() => client.store.cart.updateItem('7', 2), () => client.store.cart.removeItem('7'), () => client.store.cart.removeCoupon('X')]) {
    tokenStore.set('cart_token', 'old');
    await assert.rejects(write(), (error) => error instanceof StorefrontError && error.code === 'cart_not_found');
    assert.equal(tokenStore.get('cart_token'), undefined);
  }
  assert.equal(calls.filter((call) => call.startsWith('POST') && call.endsWith('/cart')).length, 0, 'No new cart.');

  calls.length = 0;
  await assert.rejects(client.store.cart.removeItem('7'), (error) => error.code === 'cart_not_found');
  assert.deepEqual(calls, [], 'No token: no request at all.');
});

test('parallel first adds share one new cart', async () => {
  const tokenStore = memoryStore();
  let created = 0;
  const tokens = [];
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore,
    fetch: async (url, init) => {
      if (url.endsWith('/cart')) {
        created++;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return json(201, { cart_token: 'cart' + created, cart: { lines: [] } });
      }
      tokens.push(init.headers['FCT-Cart-Token']);
      return json(200, { cart: { lines: [] } });
    },
  });

  await Promise.all([client.store.cart.addItem({ variation_id: 1 }), client.store.cart.addItem({ variation_id: 2 })]);

  assert.equal(created, 1);
  assert.deepEqual(tokens, ['cart1', 'cart1']);
});

test('checkout calls send the cart token and the right verbs', async () => {
  const calls = [];
  const tokenStore = memoryStore();
  tokenStore.set('cart_token', 'a'.repeat(64));
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore,
    fetch: async (url, init) => {
      calls.push({ url, init });
      if (url.endsWith('/checkout/manifest')) {
        return json(200, { fields: [], requires_shipping: false });
      }
      if (url.endsWith('/cart/shipping-rates')) {
        return json(200, { rates: [], message: null });
      }
      return json(200, { cart: { item_count: 1 } });
    },
  });

  await client.store.checkout.manifest();
  const cart = await client.store.checkout.updateCustomer({ billing_country: 'US' });
  await client.store.checkout.shippingRates();
  await client.store.checkout.selectShippingRate('7');

  assert.equal(cart.item_count, 1, 'Writes resolve to the cart.');
  assert.deepEqual(calls.map((call) => [call.init.method, call.url.split('/storefront/')[1]]), [
    ['GET', 'checkout/manifest'],
    ['PATCH', 'cart/customer'],
    ['GET', 'cart/shipping-rates'],
    ['PUT', 'cart/shipping-rate'],
  ]);
  assert.ok(calls.every((call) => call.init.headers['FCT-Cart-Token'] === 'a'.repeat(64)));
  assert.equal(calls[1].init.body, JSON.stringify({ billing_country: 'US' }));
  assert.equal(calls[3].init.body, JSON.stringify({ rate_id: '7' }));
});

test('checkout without a cart throws cart_not_found and sends nothing', async () => {
  let called = false;
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore: memoryStore(),
    fetch: async () => {
      called = true;
      return json(200, {});
    },
  });

  await assert.rejects(client.store.checkout.manifest(), (error) => error.code === 'cart_not_found');
  assert.equal(called, false);
});

test('a refused field comes back under its key', async () => {
  const tokenStore = memoryStore();
  tokenStore.set('cart_token', 'b'.repeat(64));
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore,
    fetch: async () => json(400, { error: { code: 'invalid_param', message: 'These parameters are not valid: billing_state', fields: { billing_state: 'Invalid state code.' } } }),
  });

  await assert.rejects(client.store.checkout.updateCustomer({ billing_state: 'ZZ' }), (error) => {
    assert.deepEqual(error.fields, { billing_state: 'Invalid state code.' });
    return true;
  });
});

test('fieldApplies() follows the field condition', async () => {
  const { fieldApplies } = await import('../dist/index.js');
  const field = { key: 'shipping_city', condition: { key: 'ship_to_different', value: 'yes' } };

  assert.equal(fieldApplies(field, { ship_to_different: 'yes' }), true);
  assert.equal(fieldApplies(field, {}), false);
  assert.equal(fieldApplies({ key: 'billing_city', condition: null }, {}), true);
});

test('checkout.place() sends one Idempotency-Key per attempt and reuses it on a retry', async () => {
  const calls = [];
  let answers = 0;
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore: memoryStore(),
    fetch: async (url, init) => {
      calls.push(init);
      // The first answer is lost on the way back
      if (answers++ === 0) {
        throw new TypeError('Failed to fetch');
      }
      return json(200, { order_uuid: 'o1', receipt_token: 'r1', payment_session: { type: 'complete', gateway: 'offline_payment' } });
    },
  });
  client.tokenStore.set('cart_token', 'tok');
  const input = { payment_method: 'offline_payment', expected_total: { amount: '10.00', currency_code: 'USD' } };

  const placed = await client.store.checkout.place(input, { retries: 1 });
  await client.store.checkout.place(input, { retries: 0 });

  assert.equal(placed.payment_session.type, 'complete');
  assert.equal(calls.length, 3);
  const keys = calls.map((init) => init.headers['Idempotency-Key']);
  assert.match(keys[0], /^[0-9a-f-]{36}$/);
  assert.equal(keys[1], keys[0], 'The retry of the same attempt sends the same key.');
  assert.notEqual(keys[2], keys[0], 'A new attempt gets a new key.');
  assert.equal(calls[0].headers['FCT-Cart-Token'], 'tok');
  assert.deepEqual(JSON.parse(calls[0].body), input);
});

test('checkout.place() does not retry a refusal and keeps the new cart of total_changed', async () => {
  let count = 0;
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore: memoryStore(),
    fetch: async () => {
      count++;
      return json(409, { error: { code: 'total_changed', message: 'Your total changed.', fields: {} }, cart: { totals: { total: { amount: '12.00', currency_code: 'USD' } } } });
    },
  });
  client.tokenStore.set('cart_token', 'tok');

  await assert.rejects(client.store.checkout.place({ expected_total: { amount: '10.00', currency_code: 'USD' } }), (error) => {
    assert.equal(error.code, 'total_changed');
    assert.equal(error.data.cart.totals.total.amount, '12.00');
    return true;
  });
  assert.equal(count, 1);
});

test('checkout.confirm() and receipt() use the receipt token, not the cart token', async () => {
  const calls = [];
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore: memoryStore(),
    fetch: async (url, init) => {
      calls.push({ url, init });
      return json(200, {});
    },
  });

  await client.store.checkout.confirm('o-1', 'rt', { payment_intent: 'pi_1' });
  await client.store.checkout.receipt('o-1', 'rt');

  assert.equal(calls[0].url, 'https://shop.example.com/wp-json/fluent-cart/v2/storefront/checkout/o-1/confirm');
  assert.deepEqual(JSON.parse(calls[0].init.body), { payment_intent: 'pi_1', receipt_token: 'rt' });
  assert.equal(calls[1].url, 'https://shop.example.com/wp-json/fluent-cart/v2/storefront/orders/o-1?receipt_token=rt');
  assert.equal(calls[1].init.headers['FCT-Cart-Token'], undefined);
});

test('the Stripe adapter counts minor units the way Stripe does', async () => {
  const { toMinorUnits } = await import('../dist/payments/stripe.js');
  assert.equal(toMinorUnits({ amount: '49.00', currency_code: 'USD' }), 4900);
  assert.equal(toMinorUnits({ amount: '0.10', currency_code: 'USD' }), 10);
  assert.equal(toMinorUnits({ amount: '500', currency_code: 'JPY' }), 500);
  // Shown with no decimals, but Stripe counts them in hundredths, as the PHP processor sends them
  assert.equal(toMinorUnits({ amount: '500', currency_code: 'TWD' }), 50000);
  assert.equal(toMinorUnits({ amount: '500', currency_code: 'UGX' }), 50000);
  assert.equal(toMinorUnits({ amount: '500', currency_code: 'ISK' }), 50000);
});

/** A Stripe.js stand-in that records what the adapter asks of it. */
function fakeStripe(answers = {}) {
  const seen = { keys: [], elements: null, updates: [], confirms: [] };
  globalThis.Stripe = (key) => {
    seen.keys.push(key);
    const elements = {
      create: (type, options) => ({ mount: (target) => (seen.mounted = { type, options, target }), destroy: () => (seen.destroyed = true) }),
      submit: async () => answers.submit || {},
      update: (options) => seen.updates.push(options),
    };
    return {
      elements: (options) => {
        seen.elements = options;
        return elements;
      },
      confirmPayment: async (args) => {
        seen.confirms.push(['payment', args]);
        return answers.payment || {};
      },
      confirmSetup: async (args) => {
        seen.confirms.push(['setup', args]);
        return answers.setup || {};
      },
    };
  };
  return seen;
}

test('mountStripe sets up Elements in the amount Stripe charges, and confirms with the session secret', async () => {
  const seen = fakeStripe({ payment: { paymentIntent: { id: 'pi_1', status: 'succeeded' } } });
  const { mountStripe } = await import('../dist/payments/stripe.js');
  const container = {};

  const payment = await mountStripe(container, { publishableKey: 'pk_test_1', total: { amount: '500', currency_code: 'TWD' } });

  assert.deepEqual(seen.keys, ['pk_test_1']);
  assert.equal(seen.elements.mode, 'payment');
  assert.equal(seen.elements.amount, 50000);
  assert.equal(seen.elements.currency, 'twd');
  assert.equal(seen.mounted.target, container);

  payment.update({ amount: '25.50', currency_code: 'USD' });
  assert.deepEqual(seen.updates, [{ amount: 2550, currency: 'usd' }]);

  const result = await payment.confirm({
    client_secret: 'pi_1_secret',
    intent_type: 'payment',
    return_url: 'https://shop.example/return',
    billing_details: { name: 'Ann', email: 'ann@example.test', address: { line1: '1 Main', line2: '', country: 'US', state: '' } },
  });

  assert.deepEqual(result, { ok: true, intentId: 'pi_1', status: 'succeeded' });
  const [kind, args] = seen.confirms[0];
  assert.equal(kind, 'payment');
  assert.equal(args.clientSecret, 'pi_1_secret');
  assert.equal(args.redirect, 'if_required');
  assert.equal(args.confirmParams.return_url, 'https://shop.example/return');
  assert.deepEqual(args.confirmParams.payment_method_data.billing_details, { name: 'Ann', email: 'ann@example.test', address: { line1: '1 Main', country: 'US' } }, 'Empty values are dropped.');
  delete globalThis.Stripe;
});

test('mountStripe with collectAddress: false shows no address fields and confirms with the whole address', async () => {
  const seen = fakeStripe({ payment: { paymentIntent: { id: 'pi_2', status: 'succeeded' } } });
  const { mountStripe } = await import('../dist/payments/stripe.js');
  const payment = await mountStripe({}, { publishableKey: 'pk', total: { amount: '10.00', currency_code: 'USD' }, collectAddress: false });

  assert.deepEqual(seen.mounted.options.fields.billingDetails, { name: 'never', email: 'never', address: 'never' });
  assert.deepEqual(seen.mounted.options.wallets, { link: 'never' }, 'No Link sign-up box asking for the email again.');
  await payment.confirm({
    client_secret: 's',
    intent_type: 'payment',
    return_url: 'https://x',
    billing_details: { name: 'Ann', email: '', address: { line1: '1 Main', line2: '', city: 'NYC', state: '', postal_code: '10001', country: 'US' } },
  });
  assert.deepEqual(seen.confirms[0][1].confirmParams.payment_method_data.billing_details, {
    name: 'Ann',
    address: { line1: '1 Main', line2: null, city: 'NYC', state: null, postal_code: '10001', country: 'US' },
  });
  delete globalThis.Stripe;
});

test('mountStripe reports a decline with its intent, and a setup intent confirms with confirmSetup', async () => {
  fakeStripe({ payment: { error: { message: 'Your card was declined.', payment_intent: { id: 'pi_2' } } } });
  const { mountStripe } = await import('../dist/payments/stripe.js');
  let payment = await mountStripe({}, { publishableKey: 'pk', total: { amount: '10.00', currency_code: 'USD' } });

  assert.deepEqual(await payment.submit(), null);
  assert.deepEqual(await payment.confirm({ client_secret: 's', intent_type: 'payment', return_url: 'https://x', billing_details: {} }), {
    ok: false,
    intentId: 'pi_2',
    message: 'Your card was declined.',
  });

  const seen = fakeStripe({ setup: { setupIntent: { id: 'seti_1', status: 'succeeded' } }, submit: { error: { message: 'Card number is incomplete.' } } });
  payment = await mountStripe({}, { publishableKey: 'pk', total: { amount: '10.00', currency_code: 'USD' } });
  assert.equal(await payment.submit(), 'Card number is incomplete.');
  assert.deepEqual(await payment.confirm({ client_secret: 's', intent_type: 'setup', return_url: 'https://x', billing_details: {} }), { ok: true, intentId: 'seti_1', status: 'succeeded' });
  assert.equal(seen.confirms[0][0], 'setup');
  delete globalThis.Stripe;
});

test('a subscription cart mounts the Payment Element in the mode of its intent; a setup intent has no amount', async () => {
  const { elementsOptions } = await import('../dist/payments/stripe.js');
  const total = { amount: '0.00', currency_code: 'USD' };

  assert.deepEqual(elementsOptions({ amount: '12.00', currency_code: 'USD' }), { mode: 'payment', currency: 'usd', amount: 1200 });
  assert.deepEqual(elementsOptions(total, { mode: 'subscription', setup_future_usage: 'off_session' }), { mode: 'subscription', currency: 'usd', amount: 0, setupFutureUsage: 'off_session' });
  assert.deepEqual(elementsOptions(total, { mode: 'setup', setup_future_usage: 'off_session' }), { mode: 'setup', currency: 'usd', setupFutureUsage: 'off_session' });

  const seen = fakeStripe();
  const { mountStripe } = await import('../dist/payments/stripe.js');
  const payment = await mountStripe({}, { publishableKey: 'pk', total, elements: { mode: 'setup', setup_future_usage: 'off_session' } });
  assert.equal(seen.elements.mode, 'setup');
  assert.equal(seen.elements.amount, undefined);
  payment.update({ amount: '0.00', currency_code: 'USD' });
  assert.deepEqual(seen.updates, [{ currency: 'usd' }], 'A setup Element gets no amount on update either.');
  delete globalThis.Stripe;
});

test('authenticateStripe runs the 3DS step of a saved card with the session secret and needs no card form', async () => {
  const handled = [];
  globalThis.Stripe = (key) => ({
    handleNextAction: async (args) => {
      handled.push([key, args.clientSecret]);
      return args.clientSecret === 'pi_ok_secret' ? { paymentIntent: { id: 'pi_ok', status: 'succeeded' } } : { error: { message: 'Authentication failed.', payment_intent: { id: 'pi_no' } } };
    },
  });
  const { authenticateStripe } = await import('../dist/payments/stripe.js');

  assert.deepEqual(await authenticateStripe({ publishable_key: 'pk_1', client_secret: 'pi_ok_secret' }), { ok: true, intentId: 'pi_ok', status: 'succeeded' });
  assert.deepEqual(await authenticateStripe({ publishable_key: 'pk_1', client_secret: 'pi_no_secret' }), { ok: false, intentId: 'pi_no', message: 'Authentication failed.' });
  assert.deepEqual(handled, [['pk_1', 'pi_ok_secret'], ['pk_1', 'pi_no_secret']]);
  delete globalThis.Stripe;
});

test('cart.addOffer() and removeOffer() send the offer id with the cart token, and start no cart', async () => {
  const calls = [];
  const tokenStore = memoryStore();
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore,
    fetch: async (url, init) => {
      calls.push([init.method, new URL(url).pathname, init.headers['FCT-Cart-Token']]);
      return json(200, { cart: { lines: [{ key: '9' }] } });
    },
  });

  await assert.rejects(client.store.cart.addOffer(12), (error) => error.code === 'cart_not_found');
  assert.deepEqual(calls, [], 'No cart: no request, and no new cart for an offer alone.');

  tokenStore.set('cart_token', 'tok');
  assert.deepEqual(await client.store.cart.addOffer(12), { lines: [{ key: '9' }] });
  await client.store.cart.removeOffer(12);
  assert.deepEqual(calls, [
    ['POST', '/wp-json/fluent-cart/v2/storefront/cart/offers/12', 'tok'],
    ['DELETE', '/wp-json/fluent-cart/v2/storefront/cart/offers/12', 'tok'],
  ]);
});

test('cart.handoff() posts with the cart token in a header, never in the URL', async () => {
  const calls = [];
  const tokenStore = memoryStore();
  tokenStore.set('cart_token', 'a'.repeat(64));
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore,
    fetch: async (url, init) => {
      calls.push({ url, init });
      return json(200, { url: 'https://shop.example.com/?fluent-cart=storefront_handoff&code=' + 'b'.repeat(48), expires_at: '2026-12-01T10:15:00Z' });
    },
  });

  const handoff = await client.store.cart.handoff();

  assert.equal(handoff.expires_at, '2026-12-01T10:15:00Z');
  assert.equal(calls[0].url, 'https://shop.example.com/wp-json/fluent-cart/v2/storefront/cart/handoff');
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.headers['FCT-Cart-Token'], 'a'.repeat(64));
  assert.ok(!handoff.url.includes('a'.repeat(64)));
});

test('cart.handoff() with no cart throws cart_not_found without a request', async () => {
  let called = false;
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore: memoryStore(),
    fetch: async () => {
      called = true;
      return json(200, {});
    },
  });

  await assert.rejects(client.store.cart.handoff(), (error) => error.code === 'cart_not_found');
  assert.equal(called, false);
});

test('auth.verify() keeps the customer token, links the cart, and later calls send the token', async () => {
  const calls = [];
  const tokenStore = memoryStore();
  tokenStore.set('cart_token', 'cart-tok');
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore,
    fetch: async (url, init) => {
      calls.push({ path: new URL(url).pathname.replace(/^.*\/storefront\//, ''), init });
      if (calls.length === 1) {
        return json(200, { customer_token: '7.' + 'a'.repeat(64), expires_at: '2027-01-01T00:00:00Z', created: true, customer: { email: 'ann@example.test', first_name: 'Ann', last_name: '' }, cart: { lines: [] } });
      }
      return json(200, { cart: { lines: [] } });
    },
  });

  const { customer, cart, created } = await client.auth.verify('ann@example.test', '012345');

  assert.equal(customer.first_name, 'Ann');
  assert.equal(created, true, 'This sign-in created the account.');
  assert.deepEqual(cart, { lines: [] });
  assert.equal(calls[0].path, 'auth/verify');
  assert.deepEqual(JSON.parse(calls[0].init.body), { email: 'ann@example.test', code: '012345' });
  assert.equal(calls[0].init.headers['FCT-Cart-Token'], 'cart-tok', 'The cart goes along, so it links to the customer.');
  assert.equal(calls[0].init.headers['FCT-Customer-Token'], undefined);
  assert.equal(client.auth.isSignedIn(), true);
  assert.deepEqual(client.auth.customer(), { email: 'ann@example.test', first_name: 'Ann', last_name: '' });

  await client.store.cart.retrieve();
  assert.equal(calls[1].init.headers['FCT-Customer-Token'], '7.' + 'a'.repeat(64));
});

test('auth.logout() forgets the token even when the store call fails', async () => {
  const tokenStore = memoryStore();
  tokenStore.set('customer_token', 't');
  tokenStore.set('customer', '{"email":"a@b.c","first_name":"A","last_name":""}');
  const paths = [];
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore,
    fetch: async (url, init) => {
      paths.push([new URL(url).pathname.replace(/^.*\/storefront\//, ''), init.headers['FCT-Customer-Token']]);
      throw new TypeError('Failed to fetch');
    },
  });

  await assert.rejects(client.auth.logout(), (error) => error.code === 'network_error');

  assert.deepEqual(paths, [['auth/logout', 't']]);
  assert.equal(client.auth.isSignedIn(), false);
  assert.equal(client.auth.customer(), null);
});

test('auth.logout() also drops the cart that sign-in filled with the customer details', async () => {
  const tokenStore = memoryStore();
  tokenStore.set('customer_token', 't');
  tokenStore.set('cart_token', 'cart-tok');
  const client = createClient({ storeUrl: 'https://shop.example.com', storeKey: 'k', tokenStore, fetch: async () => json(200, { signed_out: true }) });

  await client.auth.logout();

  assert.equal(tokenStore.get('cart_token'), undefined, 'The next visitor on this device does not get the cart with the name and email.');
});

test('an expired customer token counts as signed out', async () => {
  const tokenStore = memoryStore();
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore,
    fetch: async () => json(200, { customer_token: '7.' + 'a'.repeat(64), expires_at: '2000-01-01T00:00:00Z', customer: { email: 'ann@example.test', first_name: 'Ann', last_name: '' } }),
  });

  await client.auth.verify('ann@example.test', '012345');

  assert.equal(client.auth.isSignedIn(), false);
  assert.equal(client.auth.customer(), null, 'The header no longer greets a customer the store treats as a guest.');
  assert.equal(tokenStore.get('customer_token'), undefined);
});

/**
 * A Paddle.js stand-in that records what the adapter asks of it and plays back overlay events.
 * Like Paddle.js v2, it takes one Initialize per page; Update replaces the event callback.
 */
function fakePaddle(events, { initializedBySite = false } = {}) {
  const seen = { environment: null, inits: [], updates: 0, opened: [], closed: 0 };
  let callback = () => {};
  globalThis.Paddle = {
    Initialized: initializedBySite,
    Environment: { set: (environment) => (seen.environment = environment) },
    Initialize: (options) => {
      if (globalThis.Paddle.Initialized) {
        return;
      }
      globalThis.Paddle.Initialized = true;
      seen.inits.push(options.token);
      callback = options.eventCallback;
    },
    Update: (options) => {
      seen.updates++;
      if (options.eventCallback) {
        callback = options.eventCallback;
      }
    },
    Checkout: {
      open: (options) => {
        seen.opened.push(options);
        for (const event of events) {
          queueMicrotask(() => callback(event));
        }
      },
      close: () => seen.closed++,
    },
  };
  return seen;
}

const paddleClient = { client_token: 'test_abc', environment: 'sandbox', theme: 'light', locale: 'en', transaction_id: 'txn_01' };

test('mountPaddle opens the server transaction by id and returns the completed transaction', async () => {
  const seen = fakePaddle([{ name: 'checkout.completed', data: { transaction_id: 'txn_01' } }]);
  globalThis.document = { createElement: () => ({ remove() {} }) };
  const { mountPaddle } = await import('../dist/payments/paddle.js');
  const payment = await mountPaddle({ appendChild: (node) => node });

  assert.equal(await payment.submit(), null);
  assert.deepEqual(await payment.confirm(paddleClient), { ok: true, transactionId: 'txn_01' });
  assert.equal(seen.environment, 'sandbox');
  assert.deepEqual(seen.inits, ['test_abc']);
  assert.equal(seen.opened[0].transactionId, 'txn_01');
  assert.equal(seen.opened[0].items, undefined, 'Items come from the server transaction, never from the client.');
  assert.equal(seen.opened[0].settings.displayMode, 'overlay');
  assert.equal(seen.closed, 1);
  delete globalThis.Paddle;
  delete globalThis.document;
});

test('mountPaddle reports a closed overlay as canceled, and a missing client token without opening it', async () => {
  // Paddle.Initialize runs once per token; a new token initializes the new stand-in
  const seen = fakePaddle([{ name: 'checkout.payment.failed', data: {} }, { name: 'checkout.closed', data: { status: 'draft' } }]);
  globalThis.document = { createElement: () => ({ remove() {} }) };
  const { mountPaddle } = await import('../dist/payments/paddle.js');
  const payment = await mountPaddle({ appendChild: (node) => node });

  assert.deepEqual(await payment.confirm({ ...paddleClient, client_token: 'test_def' }), { ok: false, message: 'The payment was canceled.' });
  assert.deepEqual(await payment.confirm({ ...paddleClient, client_token: '' }), { ok: false, message: 'Paddle is not set up on this store.' });
  assert.equal(seen.opened.length, 1);
  delete globalThis.Paddle;
  delete globalThis.document;
});

test('mountPaddle closes the overlay on checkout.error, so no payment can finish after Pay is enabled again', async () => {
  const seen = fakePaddle([{ name: 'checkout.error', data: { error: { detail: 'Card frame failed.' } } }]);
  globalThis.document = { createElement: () => ({ remove() {} }) };
  const { mountPaddle } = await import('../dist/payments/paddle.js');
  const payment = await mountPaddle({ appendChild: (node) => node });

  assert.deepEqual(await payment.confirm(paddleClient), { ok: false, message: 'Card frame failed.' });
  assert.equal(seen.closed, 1);
  delete globalThis.Paddle;
  delete globalThis.document;
});

test('mountPaddle hears the overlay events when the site already initialized Paddle.js', async () => {
  const seen = fakePaddle([{ name: 'checkout.completed', data: { transaction_id: 'txn_01' } }], { initializedBySite: true });
  globalThis.document = { createElement: () => ({ remove() {} }) };
  const { mountPaddle } = await import('../dist/payments/paddle.js');
  const payment = await mountPaddle({ appendChild: (node) => node });

  const result = await Promise.race([payment.confirm(paddleClient), new Promise((resolve) => setTimeout(() => resolve('no event reached the adapter'), 50))]);

  assert.deepEqual(result, { ok: true, transactionId: 'txn_01' });
  assert.deepEqual(seen.inits, [], 'A second Initialize is ignored by Paddle.js.');
  delete globalThis.Paddle;
  delete globalThis.document;
});

test('account calls send the customer token and use the me/* paths, methods and paging', async () => {
  const calls = [];
  const tokenStore = memoryStore();
  tokenStore.set('customer_token', '7.' + 'a'.repeat(64));
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore,
    fetch: async (url, init) => {
      calls.push({ url, method: init.method, body: init.body, token: init.headers['FCT-Customer-Token'] });
      return json(200, {});
    },
  });

  await client.account.update({ first_name: 'Ada' });
  await client.account.addresses.update(12, { name: 'Ada', postcode: '1000', country: 'BD' });
  await client.account.addresses.makePrimary(12);
  await client.account.addresses.delete(12);
  await client.account.orders.list({ page: 2, per_page: 5 });
  await client.account.orders.get('abc-1');
  await client.account.subscriptions.cancel('sub-1');
  await client.account.subscriptions.updatePaymentMethod('sub-1', { id: 'pm_1' }, 'verified');

  const base = 'https://shop.example.com/wp-json/fluent-cart/v2/storefront/';
  assert.deepEqual(calls.map((call) => call.method + ' ' + call.url.replace(base, '')), [
    'PATCH me',
    'PUT me/addresses/12',
    'POST me/addresses/12/primary',
    'DELETE me/addresses/12',
    'GET me/orders?page=2&per_page=5',
    'GET me/orders/abc-1',
    'POST me/subscriptions/sub-1/cancel',
    'POST me/subscriptions/sub-1/payment-method',
  ]);
  assert.ok(calls.every((call) => call.token === '7.' + 'a'.repeat(64)));
  assert.deepEqual(JSON.parse(calls[7].body), { payment_method: { id: 'pm_1' }, verification_status: 'verified' });
});

test('account.licenses() lists, gets and deactivates a site with the customer token', async () => {
  const calls = [];
  const tokenStore = memoryStore();
  tokenStore.set('customer_token', '7.' + 'b'.repeat(64));
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore,
    fetch: async (url, init) => {
      calls.push({ url, method: init.method, body: init.body, token: init.headers['FCT-Customer-Token'] });
      return json(200, {});
    },
  });

  await client.account.licenses({ page: 2 });
  await client.account.licenses.get('KEY-1');
  await client.account.licenses.deactivateSite('KEY-1', 'site.example.com');

  const base = 'https://shop.example.com/wp-json/fluent-cart/v2/storefront/';
  assert.deepEqual(calls.map((call) => call.method + ' ' + call.url.replace(base, '')), [
    'GET me/licenses?page=2',
    'GET me/licenses/KEY-1',
    'POST me/licenses/KEY-1/deactivate-site',
  ]);
  assert.ok(calls.every((call) => call.token === '7.' + 'b'.repeat(64)));
  assert.deepEqual(JSON.parse(calls[2].body), { site_url: 'site.example.com' });
});

test('mountStripeCardUpdate makes the card with the Payment Element, checks it when asked, and sends it again as verified', async () => {
  const seen = { elements: null, confirms: [] };
  globalThis.Stripe = () => {
    const elements = { create: () => ({ mount() {}, destroy() {} }), submit: async () => ({}) };
    return {
      elements: (options) => ((seen.elements = options), elements),
      // Stripe.js throws an IntegrationError for a Payment Element made without manual creation
      createPaymentMethod: async (args) => {
        if (args.elements !== elements || seen.elements.paymentMethodCreation !== 'manual') {
          throw new Error('IntegrationError: paymentMethodCreation: manual is required');
        }
        return { paymentMethod: { id: 'pm_1', card: { brand: 'visa', last4: '4242' } } };
      },
      confirmCardSetup: async (secret, data) => (seen.confirms.push([secret, data]), { setupIntent: { status: 'succeeded' } }),
    };
  };
  const sent = [];
  const subscription = { uuid: 'sub-1', recurring_amount: { amount: '10.00', currency_code: 'EUR' } };
  const account = {
    subscriptions: {
      updatePaymentMethod: async (uuid, paymentMethod, status = 'verify') => {
        sent.push([uuid, paymentMethod.id, status]);
        return status === 'verify' ? { status: 'requires_action', client_secret: 'seti_1_secret' } : { status: 'updated', subscription };
      },
    },
  };
  const { mountStripeCardUpdate } = await import('../dist/payments/stripe.js');

  const update = await mountStripeCardUpdate({}, { publishableKey: 'pk', account, subscription });
  const result = await update.save();

  assert.equal(seen.elements.mode, 'setup');
  assert.equal(seen.elements.currency, 'eur');
  assert.deepEqual(result, { ok: true, subscription });
  assert.deepEqual(sent, [['sub-1', 'pm_1', 'verify'], ['sub-1', 'pm_1', 'verified']]);
  assert.deepEqual(seen.confirms, [['seti_1_secret', { payment_method: 'pm_1' }]]);
  delete globalThis.Stripe;
});

/** A Stripe.js stand-in for the Express Checkout Element: records options, keeps the event handlers */
function fakeExpressStripe(answers = {}) {
  const seen = { elements: null, created: null, handlers: {}, updates: [], confirms: [] };
  globalThis.Stripe = () => ({
    elements: (options) => {
      seen.elements = options;
      return {
        create: (type, options) => {
          seen.created = { type, options };
          return { mount: (target) => (seen.target = target), destroy: () => (seen.destroyed = true), on: (name, handler) => (seen.handlers[name] = handler) };
        },
        submit: async () => answers.submit || {},
        update: (options) => seen.updates.push(options),
      };
    },
    confirmPayment: async (args) => {
      seen.confirms.push(['payment', args]);
      return answers.payment || { paymentIntent: { id: 'pi_9', status: 'succeeded' } };
    },
    confirmSetup: async (args) => {
      seen.confirms.push(['setup', args]);
      return answers.setup || { setupIntent: { id: 'seti_9', status: 'succeeded' } };
    },
  });
  return seen;
}

const USD = (amount) => ({ amount, currency_code: 'USD' });
const expressBase = (extra = {}) => ({ publishableKey: 'pk_test', total: USD('49.00'), onConfirm: async () => {}, ...extra });

test('mountExpressCheckout offers Apple Pay, Google Pay and Link in the amount Stripe charges, and reports the wallets shown', async () => {
  const { mountExpressCheckout } = await import('../dist/payments/stripe.js');
  const seen = fakeExpressStripe();
  const express = await mountExpressCheckout({}, expressBase());

  assert.equal(seen.created.type, 'expressCheckout');
  assert.deepEqual(seen.elements.mode, 'payment');
  assert.equal(seen.elements.amount, 4900);
  assert.equal(seen.elements.paymentMethodTypes, undefined);
  const methods = seen.created.options.paymentMethods;
  assert.deepEqual([methods.applePay, methods.googlePay, methods.link, methods.paypal], ['auto', 'auto', 'auto', 'never'], 'PayPal stays in the Payment step.');

  seen.handlers.ready({ availablePaymentMethods: { applePay: true, googlePay: false, link: true } });
  assert.deepEqual(await express.available, ['applePay', 'link']);
});

test('a subscription cart gets no Link: card-only Elements, as its intent', async () => {
  const { mountExpressCheckout } = await import('../dist/payments/stripe.js');
  const seen = fakeExpressStripe();
  await mountExpressCheckout({}, expressBase({ link: false, elements: { mode: 'subscription', setup_future_usage: 'off_session' } }));

  assert.equal(seen.created.options.paymentMethods.link, 'never');
  assert.deepEqual(seen.elements.paymentMethodTypes, ['card']);
  assert.equal(seen.elements.mode, 'subscription');
  assert.equal(seen.elements.setupFutureUsage, 'off_session');
});

test('the wallet sheet stays closed while onClick says no, and asks for email, billing and shipping when it opens', async () => {
  const { mountExpressCheckout } = await import('../dist/payments/stripe.js');
  const seen = fakeExpressStripe();
  let allow = false;
  await mountExpressCheckout({}, expressBase({ shipping: true, onClick: () => allow, initialRates: [{ id: '3', displayName: 'Standard', amount: USD('5.00') }] }));

  const resolved = [];
  seen.handlers.click({ resolve: (options) => resolved.push(options) });
  assert.equal(resolved.length, 0, 'Terms not accepted: no sheet.');

  allow = true;
  seen.handlers.click({ resolve: (options) => resolved.push(options) });
  assert.deepEqual(resolved[0], {
    emailRequired: true,
    billingAddressRequired: true,
    shippingAddressRequired: true,
    shippingRates: [{ id: '3', displayName: 'Standard', amount: 500 }],
  });
});

test('a new address in the sheet gets the store rates and total; an address the store cannot ship to is refused', async () => {
  const { mountExpressCheckout } = await import('../dist/payments/stripe.js');
  const seen = fakeExpressStripe();
  const asked = [];
  let answer = { rates: [{ id: '7', displayName: 'Express', amount: USD('12.50') }], total: USD('61.50') };
  await mountExpressCheckout({}, expressBase({ shipping: true, onShippingAddress: async (address) => (asked.push(address), answer) }));

  const outcome = {};
  await seen.handlers.shippingaddresschange({ name: 'Ada', address: { country: 'US', postal_code: '10001' }, resolve: (o) => (outcome.resolved = o), reject: () => (outcome.rejected = true) });
  assert.deepEqual(asked[0], { name: 'Ada', country: 'US', postal_code: '10001' });
  assert.deepEqual(outcome.resolved, { shippingRates: [{ id: '7', displayName: 'Express', amount: 1250 }] });
  assert.deepEqual(seen.updates.at(-1), { amount: 6150 });

  answer = null;
  const refused = {};
  await seen.handlers.shippingaddresschange({ address: { country: 'AQ' }, resolve: () => (refused.resolved = true), reject: () => (refused.rejected = true) });
  assert.deepEqual(refused, { rejected: true });
});

test('a rate picked in the sheet is selected in the store, and the amount follows', async () => {
  const { mountExpressCheckout } = await import('../dist/payments/stripe.js');
  const seen = fakeExpressStripe();
  const picked = [];
  await mountExpressCheckout({}, expressBase({ shipping: true, onShippingRate: async (id) => (picked.push(id), { total: USD('54.00') }) }));

  let resolved = false;
  await seen.handlers.shippingratechange({ shippingRate: { id: '3' }, resolve: () => (resolved = true), reject: () => {} });
  assert.deepEqual(picked, ['3']);
  assert.ok(resolved);
  assert.deepEqual(seen.updates.at(-1), { amount: 5400 });
});

test('on approval the page gets the wallet details and a payment that confirms the session intent with the wallet', async () => {
  const { mountExpressCheckout } = await import('../dist/payments/stripe.js');
  const seen = fakeExpressStripe();
  const got = {};
  await mountExpressCheckout({}, expressBase({
    onConfirm: async (details, payment) => {
      got.details = details;
      got.result = await payment.confirm({ client_secret: 'pi_9_secret', intent_type: 'payment', return_url: 'https://shop.example.com/return' });
    },
  }));

  await seen.handlers.confirm({
    expressPaymentType: 'apple_pay',
    billingDetails: { name: 'Ada Lovelace', email: 'ada@example.com', phone: '+1 555', address: { line1: '1 Main St', city: 'New York', state: 'NY', postal_code: '10001', country: 'US' } },
    shippingAddress: { name: 'Ada Lovelace', address: { line1: '1 Main St', city: 'New York', state: 'NY', postal_code: '10001', country: 'US' } },
  });

  assert.deepEqual(got.details, {
    walletType: 'apple_pay',
    email: 'ada@example.com',
    phone: '+1 555',
    billing: { name: 'Ada Lovelace', line1: '1 Main St', city: 'New York', state: 'NY', postal_code: '10001', country: 'US' },
    shipping: { name: 'Ada Lovelace', line1: '1 Main St', city: 'New York', state: 'NY', postal_code: '10001', country: 'US' },
  });
  const [kind, args] = seen.confirms[0];
  assert.equal(kind, 'payment');
  assert.equal(args.clientSecret, 'pi_9_secret');
  assert.equal(args.redirect, 'if_required');
  assert.deepEqual(args.confirmParams, { return_url: 'https://shop.example.com/return' }, 'The wallet supplied the billing details.');
  assert.deepEqual(got.result, { ok: true, intentId: 'pi_9', status: 'succeeded' });
});

test('a failed order tells the sheet the payment failed; a refused sheet places nothing', async () => {
  const { mountExpressCheckout } = await import('../dist/payments/stripe.js');
  let seen = fakeExpressStripe();
  await mountExpressCheckout({}, expressBase({ onConfirm: async () => { throw new Error('Out of stock'); } }));
  const failed = [];
  await seen.handlers.confirm({ billingDetails: { email: 'a@b.co' }, paymentFailed: (o) => failed.push(o) });
  assert.deepEqual(failed, [{ reason: 'fail' }]);

  seen = fakeExpressStripe({ submit: { error: { message: 'Incomplete' } } });
  const placed = [];
  const errors = [];
  await mountExpressCheckout({}, expressBase({ onConfirm: async () => placed.push(1), onError: (m) => errors.push(m) }));
  await seen.handlers.confirm({ billingDetails: {} });
  assert.deepEqual(placed, []);
  assert.deepEqual(errors, ['Incomplete']);
});

test('a closed sheet calls onCancel', async () => {
  const { mountExpressCheckout } = await import('../dist/payments/stripe.js');
  const seen = fakeExpressStripe();
  let cancelled = 0;
  await mountExpressCheckout({}, expressBase({ onCancel: () => cancelled++ }));
  seen.handlers.cancel({});
  assert.equal(cancelled, 1);
});

test('product.list() passes an abort signal; a cancelled call throws code "aborted"', async () => {
  const seen = [];
  const client = createClient({
    storeUrl: 'https://shop.example.com',
    storeKey: 'k',
    tokenStore: memoryStore(),
    fetch: (url, init) => {
      seen.push({ url, signal: init.signal });
      return new Promise((resolve, reject) => {
        init.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
      });
    },
  });
  const controller = new AbortController();
  const call = client.store.product.list({ search: 'mug', per_page: 6 }, { signal: controller.signal });
  controller.abort();
  await assert.rejects(call, (error) => error.code === 'aborted' && error.status === 0);
  assert.equal(seen[0].signal, controller.signal);
  assert.match(seen[0].url, /products\?search=mug&per_page=6$/);
});
