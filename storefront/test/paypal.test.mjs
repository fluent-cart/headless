// Runs against the built dist/. Node has no DOM: a stub document loads a fake PayPal SDK.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPayPalJs, mountPayPal, payPalSdkUrl } from '../dist/payments/paypal.js';

test('the PayPal SDK loads for one-time capture in the cart currency', () => {
  const url = new URL(payPalSdkUrl('client-1', 'eur'));
  assert.equal(url.origin + url.pathname, 'https://www.paypal.com/sdk/js');
  assert.equal(url.searchParams.get('client-id'), 'client-1');
  assert.equal(url.searchParams.get('currency'), 'EUR');
  assert.equal(url.searchParams.get('intent'), 'capture');
});

test('the store SDK parameters join the URL, but never replace the client id, currency or intent', () => {
  const url = new URL(payPalSdkUrl('client-1', 'usd', { 'disable-funding': 'card', 'merchant-id': 'M1', currency: 'EUR', intent: 'authorize', 'client-id': 'x' }));
  assert.equal(url.searchParams.get('disable-funding'), 'card');
  assert.equal(url.searchParams.get('merchant-id'), 'M1');
  assert.equal(url.searchParams.get('client-id'), 'client-1');
  assert.equal(url.searchParams.get('currency'), 'USD');
  assert.equal(url.searchParams.get('intent'), 'capture');
  assert.equal(url.searchParams.get('components'), 'buttons');
});

test('an SDK script that loads without window.paypal is tried again on the next mount', async () => {
  let attempts = 0;
  globalThis.document = {
    createElement: () => ({ setAttribute() {} }),
    querySelector: () => null,
    head: {
      appendChild(script) {
        attempts++;
        // A browser fires onload after appendChild returns
        queueMicrotask(() => script.onload());
      },
    },
  };

  await assert.rejects(loadPayPalJs('bad-client', 'USD'), /did not load/);
  await assert.rejects(loadPayPalJs('bad-client', 'USD'), /did not load/);

  assert.equal(attempts, 2, 'The failed load is not cached.');
  delete globalThis.document;
});

test('mountPayPal wires createOrder, onApprove and onCancel to the PayPal Buttons', async () => {
  const scripts = [];
  let buttonOptions;
  globalThis.document = {
    createElement: () => ({ setAttribute() {} }),
    querySelector: () => null,
    head: {
      appendChild(script) {
        scripts.push(script.src);
        globalThis.paypal = {
          Buttons(options) {
            buttonOptions = options;
            return { isEligible: () => true, render: async () => undefined, close: async () => undefined };
          },
        };
        script.onload();
      },
    },
  };

  const seen = [];
  const payment = await mountPayPal({ replaceChildren() {} }, {
    clientId: 'client-1',
    currency: 'USD',
    createOrder: async () => 'PP-1',
    onApprove: async (id) => {
      seen.push('approve ' + id);
    },
    onCancel: () => seen.push('cancel'),
  });

  assert.equal(scripts.length, 1);
  assert.equal(await buttonOptions.createOrder(), 'PP-1');
  await buttonOptions.onApprove({ orderID: 'PP-1' });
  buttonOptions.onCancel({});
  assert.deepEqual(seen, ['approve PP-1', 'cancel']);

  payment.destroy();
  delete globalThis.document;
  delete globalThis.paypal;
});

test('a subscription loads the SDK with vault and intent=subscription, as the WordPress checkout does', () => {
  const url = new URL(payPalSdkUrl('client-1', 'usd', { 'disable-funding': 'card', vault: 'false', intent: 'capture' }, 'subscription'));
  assert.equal(url.searchParams.get('client-id'), 'client-1');
  assert.equal(url.searchParams.get('vault'), 'true');
  assert.equal(url.searchParams.get('intent'), 'subscription');
  assert.equal(url.searchParams.get('currency'), null);
  assert.equal(url.searchParams.get('disable-funding'), 'card');
});

test('subscription mode renders createSubscription with the session plan and custom_id', async () => {
  let given;
  const scripts = [];
  globalThis.document = {
    createElement: () => ({ setAttribute() {} }),
    querySelector: () => null,
    head: {
      appendChild(script) {
        scripts.push(script.src);
        globalThis.paypal = {
          Buttons(options) {
            given = options;
            return { isEligible: () => true, render: async () => undefined, close: async () => undefined };
          },
        };
        script.onload();
      },
    },
  };
  const approved = [];
  await mountPayPal({ replaceChildren() {} }, {
    clientId: 'client-sub',
    currency: 'USD',
    mode: 'subscription',
    createSubscription: async () => ({ client_id: 'client-sub', plan_id: 'P-1', custom_id: 'sub-1', brand_name: 'Shop' }),
    onApprove: async (id) => approved.push(id),
  });

  assert.equal(new URL(scripts[0]).searchParams.get('intent'), 'subscription');
  assert.equal(given.createOrder, undefined);
  let created;
  const id = await given.createSubscription({}, { subscription: { create: async (body) => ((created = body), 'I-1') } });
  assert.equal(id, 'I-1');
  assert.deepEqual(created, { plan_id: 'P-1', custom_id: 'sub-1', application_context: { shipping_preference: 'NO_SHIPPING', brand_name: 'Shop' } });
  await given.onApprove({ orderID: 'O-1', subscriptionID: 'I-1' });
  assert.deepEqual(approved, ['I-1']);
  delete globalThis.paypal;
  delete globalThis.document;
});
