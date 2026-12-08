// Express checkout (Stripe's Express Checkout Element) in <fct-checkout>, with a Stripe.js stand-in
import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom, json, routeFetch, settle } from './dom.mjs';
import { checkoutCart, checkoutRoutes, manifestFields } from './checkout-fixtures.mjs';

const { document } = installDom();
// linkedom computes no styles: the Stripe appearance falls back to its defaults
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' });
const store = new Map();
globalThis.localStorage = { getItem: (key) => (store.has(key) ? store.get(key) : null), setItem: (key, value) => store.set(key, String(value)), removeItem: (key) => store.delete(key) };
const { getClient } = await import('../../elements/src/client.js');
await import('../../elements/src/elements/checkout.js');

const usd = (amount) => ({ amount, currency_code: 'USD' });
const PARTS = '<fct-checkout-contact></fct-checkout-contact><fct-checkout-address></fct-checkout-address><fct-checkout-shipping></fct-checkout-shipping><fct-checkout-payment></fct-checkout-payment><fct-order-summary></fct-order-summary>';
const stripeGateway = (elements = { mode: 'payment' }) => ({ slug: 'stripe', title: 'Card', storefront_support: 'onsite', client: { publishable_key: 'pk_test', elements } });
/** A one-time cart: the fixture's subscription line left out */
const oneTimeCart = () => ({ ...checkoutCart(), lines: checkoutCart().lines.slice(0, 1) });

/** Stripe.js stand-in: the Payment Element is ready at once; the Express Checkout Element keeps its handlers */
function fakeStripe() {
  const seen = { express: null, handlers: {}, confirms: [], elements: [] };
  globalThis.Stripe = () => ({
    elements: (options) => {
      seen.elements.push(options);
      return {
        create: (type, options) => {
          const element = { mount() {}, destroy: () => (seen.destroyed = type), on: (name, handler) => {
            if (type === 'expressCheckout') {
              seen.handlers[name] = handler;
            } else if (name === 'ready') {
              handler();
            }
          } };
          if (type === 'expressCheckout') {
            seen.express = options;
          }
          return element;
        },
        submit: async () => ({}),
        update() {},
      };
    },
    confirmPayment: async (args) => (seen.confirms.push(args), { paymentIntent: { id: 'pi_7', status: 'succeeded' } }),
    confirmSetup: async () => ({ setupIntent: { id: 'seti_7', status: 'succeeded' } }),
  });
  return seen;
}

async function mount({ fields = manifestFields(), gateways = [stripeGateway()], cart = oneTimeCart(), routes = {}, inner = PARTS } = {}) {
  getClient().tokenStore.set('cart_token', 'tok');
  const base = checkoutRoutes();
  const calls = routeFetch({ ...base, 'GET cart': { cart }, 'GET checkout/manifest': { ...base['GET checkout/manifest'], fields, gateways }, ...routes });
  document.body.innerHTML = `<fct-checkout receipt-url="/receipt">${inner}</fct-checkout>`;
  const element = document.querySelector('fct-checkout');
  // Before the load ends: what the first paint has
  await settle(30);
  return { element, calls };
}

test('a one-time Stripe cart gets a reserved express row above Contact from the first paint, shown when Stripe has wallets', async () => {
  store.clear();
  const seen = fakeStripe();
  const { element } = await mount();
  const row = element.querySelector('[data-part="express"]');
  assert.ok(row, 'The row is there.');
  assert.equal(row.nextElementSibling.tagName, 'FCT-CHECKOUT-CONTACT', 'Above Contact.');
  assert.equal(row.hidden, false);
  assert.ok(row.hasAttribute('data-reserved'), 'Link can show in any browser: the row keeps its height.');
  assert.equal(row.querySelector('[data-part="express-or"]').textContent, 'or');
  assert.equal(seen.express.paymentMethods.link, 'auto');
  assert.equal(seen.express.paymentMethods.paypal, 'never', 'PayPal stays in the Payment step.');

  seen.handlers.ready({ availablePaymentMethods: { link: true } });
  await settle(5);
  assert.equal(element.querySelector('[data-part="express"]'), row);
  assert.equal(store.get('fct_express_wallets'), '1');
});

test('with no wallets the row goes away, and this browser is not reserved for next time', async () => {
  store.clear();
  let seen = fakeStripe();
  let { element } = await mount();
  seen.handlers.ready({});
  await settle(5);
  assert.equal(element.querySelector('[data-part="express"]'), null);
  assert.equal(seen.destroyed, 'expressCheckout');
  assert.equal(store.get('fct_express_wallets'), '0');

  // Next visit: no reserved height; the row shows only if Stripe has buttons after all
  seen = fakeStripe();
  ({ element } = await mount());
  const row = element.querySelector('[data-part="express"]');
  assert.equal(row.hidden, true);
  assert.equal(row.hasAttribute('data-reserved'), false);
  seen.handlers.ready({ availablePaymentMethods: { googlePay: true } });
  await settle(5);
  assert.equal(row.hidden, false);
});

test('a subscription cart gets no Link, and no reserved row in a browser without Apple Pay', async () => {
  store.clear();
  const seen = fakeStripe();
  const { element } = await mount({ cart: checkoutCart(), gateways: [stripeGateway({ mode: 'subscription', setup_future_usage: 'off_session' })] });
  assert.equal(seen.express.paymentMethods.link, 'never');
  assert.deepEqual(seen.elements.at(-1).paymentMethodTypes, ['card']);
  assert.equal(element.querySelector('[data-part="express"]').hasAttribute('data-reserved'), false);
});

test('no express checkout with a captcha, a required field a wallet cannot fill, or no Stripe', async () => {
  for (const [why, options] of [
    ['captcha', { fields: [...manifestFields(), { key: 'cf_turnstile_token', type: 'captcha', label: 'Check', required: true, section: 'captcha', submit_to: 'checkout', config: { site_key: 'x' }, condition: null, value: null }] }],
    ['required custom field', { fields: [...manifestFields(), { key: 'custom_po', type: 'text', label: 'PO number', required: true, section: 'custom_section', submit_to: 'checkout', config: {}, condition: null, value: null }] }],
    ['no Stripe', { gateways: [{ slug: 'offline_payment', title: 'Cash', storefront_support: 'onsite', client: {} }] }],
  ]) {
    store.clear();
    const seen = fakeStripe();
    const { element } = await mount(options);
    assert.equal(element.querySelector('[data-part="express"]'), null, why);
    assert.equal(seen.express, null, why);
  }
});

test('the wallet sheet opens only once the terms are accepted', async () => {
  store.clear();
  const seen = fakeStripe();
  const { element } = await mount();
  let focused = null;
  element.querySelector('[name="agree_terms"]').focus = () => (focused = 'agree_terms');

  const opened = [];
  seen.handlers.click({ resolve: (options) => opened.push(options) });
  assert.equal(opened.length, 0);
  assert.equal(element.querySelector('#fct-field-agree_terms-error').textContent, 'Please tick this box to continue.');
  assert.equal(focused, 'agree_terms');

  const terms = element.querySelector('[name="agree_terms"]');
  terms.checked = true;
  terms.dispatchEvent(new Event('change'));
  seen.handlers.click({ resolve: (options) => opened.push(options) });
  assert.equal(opened.length, 1);
  assert.equal(opened[0].emailRequired, true);
  assert.equal(opened[0].shippingAddressRequired, true, 'The cart ships.');
  assert.deepEqual(opened[0].shippingRates, [{ id: '3', displayName: 'Standard', amount: 500 }]);
});

test('an address from the sheet is saved to the cart and quoted; the sheet gets the store rates', async () => {
  store.clear();
  const seen = fakeStripe();
  const quoted = { cart: { ...oneTimeCart(), totals: { ...oneTimeCart().totals, shipping: usd('9.00'), total: usd('49.00') } } };
  const { calls } = await mount({ routes: {
    'PATCH cart/customer': () => json(200, quoted),
    'GET cart/shipping-rates': { rates: [{ id: '4', title: 'Express', cost: usd('9.00'), selected: true }, { id: '3', title: 'Standard', cost: usd('5.00'), selected: false }], message: null },
  } });

  const answer = {};
  await seen.handlers.shippingaddresschange({ name: 'Ada', address: { country: 'DE', postal_code: '10115', city: 'Berlin' }, resolve: (o) => (answer.resolved = o), reject: () => (answer.rejected = true) });
  await settle(10);

  const patches = calls.filter((call) => call.method === 'PATCH' && call.path === 'cart/customer').map((call) => call.body);
  assert.deepEqual(patches[0], { billing_country: 'DE' }, 'The country first: the state is matched against its options.');
  assert.ok(!patches.some((body) => 'billing_full_name' in body), 'The sheet hides the name until approval: none is saved.');
  assert.deepEqual(answer.resolved, { shippingRates: [{ id: '4', displayName: 'Express', amount: 900 }, { id: '3', displayName: 'Standard', amount: 500 }] });
});

test('approval saves the wallet details, places a Stripe order and confirms it with the wallet, then opens the receipt', async () => {
  store.clear();
  const seen = fakeStripe();
  const session = { type: 'client_confirm', gateway: 'stripe', client: { client_secret: 'pi_7_secret', intent_type: 'payment', return_url: 'https://shop.example/return', billing_details: {} } };
  const { element, calls } = await mount({ routes: {
    'PATCH cart/customer': () => json(200, { cart: oneTimeCart() }),
    'POST checkout': () => json(200, { order_uuid: 'o-7', receipt_token: 'rt', payment_session: session }),
    'POST checkout/o-7/confirm': () => json(200, { order: { uuid: 'o-7', status: 'processing' } }),
  } });
  let went = null;
  element.navigate = (url) => (went = url);
  // The shopper ticked the terms and picked PayPal in the Payment step: express still pays by Stripe
  element.values.agree_terms = 'yes';
  element.method = 'paypal';

  let failed = false;
  await seen.handlers.confirm({
    billingDetails: { name: 'Ada Lovelace', email: 'ada@example.test', address: { line1: '1 Main St', city: 'New York', state: 'NY', postal_code: '10001', country: 'US' } },
    shippingAddress: { name: 'Ada Lovelace', address: { line1: '1 Main St', city: 'New York', state: 'NY', postal_code: '10001', country: 'US' } },
    paymentFailed: () => (failed = true),
  });
  await settle(10);

  const saved = Object.assign({}, ...calls.filter((call) => call.method === 'PATCH').map((call) => call.body));
  assert.equal(saved.billing_email, 'ada@example.test');
  assert.equal(saved.billing_full_name, 'Ada Lovelace');
  const place = calls.find((call) => call.method === 'POST' && call.path === 'checkout');
  assert.equal(place.body.payment_method, 'stripe');
  assert.equal(place.body.fields.agree_terms, 'yes');
  assert.equal(seen.confirms[0].clientSecret, 'pi_7_secret');
  const confirm = calls.find((call) => call.path === 'checkout/o-7/confirm');
  assert.equal(confirm.body.payment_intent, 'pi_7');
  assert.equal(failed, false);
  assert.match(went, /\/receipt\?order=o-7&token=rt$/);
});

test('a refused order shows its message on the page and fails the sheet', async () => {
  store.clear();
  const seen = fakeStripe();
  const { element } = await mount({ routes: {
    'PATCH cart/customer': () => json(200, { cart: oneTimeCart() }),
    'POST checkout': () => json(409, { error: { code: 'out_of_stock', message: 'Kettle is out of stock.' } }),
  } });
  element.values.agree_terms = 'yes';
  let failed = false;
  await seen.handlers.confirm({ billingDetails: { name: 'Ada', email: 'ada@example.test', address: { country: 'US' } }, paymentFailed: () => (failed = true) });
  await settle(10);
  assert.equal(failed, true);
  assert.equal(element.status.textContent, 'Kettle is out of stock.');
});

test('a closed sheet puts back the address and the shipping method the cart had before it opened', async () => {
  store.clear();
  const seen = fakeStripe();
  let country = 'US';
  const rates = () => (country === 'US'
    ? [{ id: '3', title: 'Standard', cost: usd('5.00'), selected: country === 'US' && !moved }, { id: '5', title: 'Next day', cost: usd('15.00'), selected: false }]
    : [{ id: '4', title: 'Europe', cost: usd('9.00'), selected: true }]);
  let moved = false;
  const { element, calls } = await mount({ routes: {
    'PATCH cart/customer': (body) => {
      if (body.billing_country) {
        country = body.billing_country;
        moved = country !== 'US';
      }
      return json(200, { cart: oneTimeCart() });
    },
    'GET cart/shipping-rates': () => json(200, { rates: rates(), message: null }),
    'PUT cart/shipping-rate': (body) => json(200, { cart: oneTimeCart(), picked: body.rate_id }),
    // The store answers with the country it saved
    'GET checkout/manifest': () => json(200, {
      fields: manifestFields().map((field) => (field.key === 'billing_country' ? { ...field, value: country } : field)),
      requires_shipping: true,
      gateways: [stripeGateway()],
    }),
  } });
  // The shopper had picked "Next day" before opening the sheet
  element.rates = [{ id: '3', title: 'Standard', cost: usd('5.00'), selected: false }, { id: '5', title: 'Next day', cost: usd('15.00'), selected: true }];
  element.values.agree_terms = 'yes';

  seen.handlers.click({ resolve() {} });
  await seen.handlers.shippingaddresschange({ address: { country: 'DE', postal_code: '10115' }, resolve() {}, reject() {} });
  await settle(10);
  assert.equal(element.values.billing_country, 'DE');
  const before = calls.length;

  seen.handlers.cancel({});
  await settle(20);
  const after = calls.slice(before);
  const patch = after.find((call) => call.method === 'PATCH' && call.path === 'cart/customer');
  assert.equal(patch.body.billing_country, 'US', 'The country the cart had.');
  assert.equal(element.values.billing_country, 'US');
  const pick = after.find((call) => call.method === 'PUT' && call.path === 'cart/shipping-rate');
  assert.deepEqual(pick && pick.body, { rate_id: '5' }, 'The method the shopper had picked.');
});

test('a sheet closed before any address change sends nothing', async () => {
  store.clear();
  const seen = fakeStripe();
  const { element, calls } = await mount();
  element.values.agree_terms = 'yes';
  seen.handlers.click({ resolve() {} });
  const before = calls.length;
  seen.handlers.cancel({});
  await settle(10);
  assert.deepEqual(calls.slice(before), []);
});
