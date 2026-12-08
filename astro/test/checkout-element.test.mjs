// <fct-checkout> save logic. Node has no DOM: the element class runs with stub rendering.
import test from 'node:test';
import assert from 'node:assert/strict';

let FctCheckout;
globalThis.HTMLElement = class {
  setAttribute() {}
  removeAttribute() {}
};
// The module defines its part elements too; keep the checkout
globalThis.customElements = { get: () => undefined, define: (name, element) => name === 'fct-checkout' && (FctCheckout = element) };

const { getClient } = await import('../../elements/src/client.js');
const { $cart } = await import('../../elements/src/stores/cart.js');
await import('../../elements/src/elements/checkout.js');

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const tick = () => new Promise((resolve) => setTimeout(resolve, 5));
const cart = (tax) => ({ lines: [{ key: '7', quantity: 1 }], totals: { tax: { amount: tax, currency_code: 'EUR' } } });
const field = (key, extra = {}) => ({ key, type: 'text', label: key, required: false, section: 'billing_address', value: null, condition: null, submit_to: 'customer', config: {}, ...extra });

/** An element with its manifest loaded and its rendering stubbed. Returns it with the calls it made. */
function checkout(fields, routes) {
  getClient().tokenStore.set('cart_token', 'tok');
  const calls = [];
  globalThis.fctFetch = async (url, init) => {
    const path = new URL(url).pathname.replace(/^.*\/storefront\//, '');
    calls.push({ method: init.method, path, body: init.body ? JSON.parse(init.body) : null });
    return routes[init.method + ' ' + path](calls[calls.length - 1].body);
  };

  const element = new FctCheckout();
  Object.assign(element, {
    values: {},
    controls: {},
    errors: {},
    status: { textContent: '' },
    form: { contains: () => true },
    manifest: { fields, requires_shipping: true },
    renderForm() {},
    applyConditions() {},
    renderRates(list) {
      element.rates = list;
    },
    setError(key, message) {
      element.errors[key] = message;
      return true;
    },
  });

  return { element, calls };
}

test('saves run one at a time, so a later save never drops an earlier field', async () => {
  let active = 0;
  let most = 0;
  const { element, calls } = checkout([field('billing_full_name'), field('billing_email')], {
    'PATCH cart/customer': async () => {
      most = Math.max(most, ++active);
      await tick();
      active--;
      return json(200, { cart: cart('0.00') });
    },
    'GET cart/shipping-rates': () => json(200, { rates: [], message: null }),
  });

  await Promise.all([element.save(field('billing_full_name'), 'Ann'), element.save(field('billing_email'), 'ann@example.test')]);

  assert.equal(most, 1, 'The second PATCH waits for the first.');
  assert.deepEqual(
    calls.filter((call) => call.method === 'PATCH').map((call) => call.body),
    [{ billing_full_name: 'Ann' }, { billing_email: 'ann@example.test' }],
  );
});

test('any customer field reloads the shipping rates, since a carrier quote reads name, street and phone', async () => {
  const { element, calls } = checkout([field('billing_address_1')], {
    'PATCH cart/customer': () => json(200, { cart: cart('0.00') }),
    'GET cart/shipping-rates': () => json(200, { rates: [{ id: '9', selected: true }], message: null }),
  });

  await element.save(field('billing_address_1'), '1 Main St');

  assert.ok(calls.some((call) => call.path === 'cart/shipping-rates'));
  assert.equal(element.rates.rates[0].id, '9');
});

test('a refused VAT number reloads the cart and the manifest, since the old number is gone on the server', async () => {
  const taxId = field('tax_id', { type: 'tax_id', section: 'business' });
  const { element, calls } = checkout([taxId], {
    'PATCH cart/customer': () => json(400, { error: { code: 'invalid_param', message: 'no', fields: { tax_id: 'Invalid VAT number.' } } }),
    'GET cart': () => json(200, { cart: cart('19.00') }),
    'GET checkout/manifest': () => json(200, { fields: [{ ...taxId, value: 'DE000', config: { valid: false } }], requires_shipping: true }),
    'GET cart/shipping-rates': () => json(200, { rates: [], message: null }),
  });
  $cart.set(cart('0.00'));

  await element.save(taxId, 'DE000');

  assert.equal($cart.get().totals.tax.amount, '19.00', 'The totals show the tax the server now charges.');
  assert.ok(calls.some((call) => call.path === 'checkout/manifest'));
  assert.equal(element.errors.tax_id, 'Invalid VAT number.', 'The error still shows under the field.');
});

test('a manifest reload keeps text the shopper is typing and values still being saved', async () => {
  const { element } = checkout([field('billing_country', { type: 'select' }), field('billing_address_1'), field('billing_city')], {
    'GET checkout/manifest': () =>
      json(200, {
        fields: [field('billing_country', { type: 'select', value: 'US' }), field('billing_address_1'), field('billing_city'), field('billing_phone', { value: '555' })],
        requires_shipping: true,
      }),
  });
  const typing = { name: 'billing_address_1', type: 'text', tagName: 'INPUT', value: '20 Main' };
  globalThis.document = { activeElement: typing };
  element.values = { billing_country: 'US', billing_address_1: '', billing_city: 'Albany' };
  element.pending = { billing_city: 1 };

  await element.loadManifest();
  delete globalThis.document;

  assert.equal(element.values.billing_address_1, '20 Main', 'The focused field keeps what was typed.');
  assert.equal(element.values.billing_city, 'Albany', 'A queued save is not undone by the older server value.');
  assert.equal(element.values.billing_phone, '555', 'Other fields take the saved value.');
});

/** An element ready to pay, with the navigation captured. */
function payable(routes, extra = {}) {
  const { element, calls } = checkout([field('agree_terms', { type: 'checkbox', submit_to: 'checkout' })], routes);
  globalThis.location = { href: 'https://shop.example/checkout', assign() {} };
  Object.assign(element, {
    payButton: {},
    getAttribute: () => '/receipt',
    navigate(url) {
      element.navigatedTo = url;
    },
    method: 'offline_payment',
    ...extra,
  });
  element.values = { agree_terms: 'yes' };
  $cart.set({ lines: [{ key: '7', quantity: 1 }], totals: { total: { amount: '25.00', currency_code: 'USD' }, tax: { amount: '0.00', currency_code: 'USD' } } });
  return { element, calls };
}

test('Pay places the order with the shown total and goes to the receipt of a complete session', async () => {
  const { element, calls } = payable({
    'POST checkout': () => json(200, { order_uuid: 'o-1', receipt_token: 'rt-1', payment_session: { type: 'complete', gateway: 'offline_payment' } }),
  });

  await element.pay();

  const placed = calls.find((call) => call.path === 'checkout');
  assert.deepEqual(placed.body, { payment_method: 'offline_payment', fields: { agree_terms: 'yes' }, expected_total: { amount: '25.00', currency_code: 'USD' } });
  assert.equal(element.navigatedTo, 'https://shop.example/receipt?order=o-1&token=rt-1');
  assert.equal(getClient().tokenStore.get('cart_token'), undefined, 'The completed cart is forgotten.');
});

test('a changed total shows the new cart and asks to pay again', async () => {
  const { element } = payable({
    'POST checkout': () =>
      json(409, {
        error: { code: 'total_changed', message: 'Your total changed.', fields: {} },
        cart: { lines: [{ key: '7', quantity: 1 }], totals: { total: { amount: '20.00', currency_code: 'USD' }, tax: { amount: '0.00', currency_code: 'USD' } } },
      }),
  });

  await element.pay();

  assert.equal($cart.get().totals.total.amount, '20.00');
  assert.match(element.status.textContent, /total changed/);
  assert.equal(element.navigatedTo, undefined);
  assert.equal(element.paying, false, 'Pay works again.');
});

test('a declined card is reported to the server and Pay works again', async () => {
  const payment = {
    submit: async () => null,
    confirm: async () => ({ ok: false, intentId: 'pi_9', message: 'Your card was declined.' }),
  };
  const { element, calls } = payable(
    {
      'POST checkout': () =>
        json(200, { order_uuid: 'o-2', receipt_token: 'rt-2', payment_session: { type: 'client_confirm', gateway: 'stripe', client: { intent_type: 'payment' } } }),
      'POST checkout/o-2/confirm': () => json(422, { error: { code: 'payment_failed', message: 'Your card was declined.', fields: {} } }),
    },
    { method: 'stripe', payment },
  );

  await element.pay();

  assert.deepEqual(calls.find((call) => call.path === 'checkout/o-2/confirm').body, { payment_intent: 'pi_9', receipt_token: 'rt-2' });
  assert.equal(element.status.textContent, 'Your card was declined.');
  assert.equal(element.navigatedTo, undefined);
  assert.equal(element.paying, false);
});

test('a failed attempt resets Turnstile, since the server accepts a token once', async () => {
  const resets = [];
  globalThis.window = { turnstile: { reset: (id) => resets.push(id) } };
  const { element } = payable({
    'POST checkout': () => json(422, { error: { code: 'turnstile_invalid', message: 'Check failed.', fields: {} } }),
  });
  element.turnstileIds = { cf_turnstile_token: 'widget-1' };
  element.values.cf_turnstile_token = 'used-token';

  await element.pay();
  delete globalThis.window;

  assert.deepEqual(resets, ['widget-1']);
  assert.equal(element.values.cf_turnstile_token, '', 'The used token is not sent again.');
});

test('a paid card goes to the receipt even when the confirm request fails', async () => {
  const payment = {
    submit: async () => null,
    confirm: async () => ({ ok: true, intentId: 'pi_7', status: 'succeeded' }),
  };
  const { element } = payable(
    {
      'POST checkout': () =>
        json(200, { order_uuid: 'o-3', receipt_token: 'rt-3', payment_session: { type: 'client_confirm', gateway: 'stripe', client: { intent_type: 'payment' } } }),
      'POST checkout/o-3/confirm': () => json(503, { error: { code: 'server_error', message: 'Try again.', fields: {} } }),
    },
    { method: 'stripe', payment },
  );

  await element.pay();

  assert.equal(element.navigatedTo, 'https://shop.example/receipt?order=o-3&token=rt-3', 'The webhook completes the order; the receipt waits for it.');
});

/** PayPal Buttons stand-in: returns the options <fct-checkout> gave it. */
async function payPalButtons(element) {
  let options;
  const adapter = {
    mountPayPal: async (container, given) => {
      options = given;
      return { destroy() {} };
    },
  };
  const payment = await element.mountPayPal(adapter, {}, { slug: 'paypal', client: { client_id: 'paypal-client' } });
  return { options, payment };
}

const payPalPlaced = () =>
  json(200, {
    order_uuid: 'o-4',
    receipt_token: 'rt-4',
    payment_session: { type: 'client_confirm', gateway: 'paypal', client: { client_id: 'paypal-client', paypal_order_id: 'PP-ORDER-4', currency: 'USD' } },
  });

test('the PayPal button places the order, and the approval is confirmed with the PayPal order id', async () => {
  const { element, calls } = payable(
    {
      'POST checkout': payPalPlaced,
      'POST checkout/o-4/confirm': () => json(200, { order_uuid: 'o-4', status: 'paid', order_status: 'processing', payment_status: 'paid', message: null }),
    },
    { method: 'paypal' },
  );
  const { options } = await payPalButtons(element);

  assert.equal(options.clientId, 'paypal-client');
  assert.equal(options.currency, 'USD', 'The SDK loads in the cart currency.');
  assert.equal(await options.createOrder(), 'PP-ORDER-4');
  assert.equal(calls.find((call) => call.path === 'checkout').body.payment_method, 'paypal');

  await options.onApprove('PP-ORDER-4');

  assert.deepEqual(calls.find((call) => call.path === 'checkout/o-4/confirm').body, { paypal_order_id: 'PP-ORDER-4', receipt_token: 'rt-4' });
  assert.equal(element.navigatedTo, 'https://shop.example/receipt?order=o-4&token=rt-4');
  assert.equal(getClient().tokenStore.get('cart_token'), undefined, 'The paid cart is forgotten.');
});

test('a closed PayPal popup confirms nothing, shows no error and keeps the cart', async () => {
  const { element, calls } = payable({ 'POST checkout': payPalPlaced }, { method: 'paypal' });
  const { options } = await payPalButtons(element);

  await options.createOrder();
  options.onCancel();

  assert.equal(calls.filter((call) => call.path.endsWith('/confirm')).length, 0);
  assert.equal(element.status.textContent, '');
  assert.equal(element.navigatedTo, undefined);
  assert.equal(getClient().tokenStore.get('cart_token'), 'tok', 'The cart stays open for the next attempt.');
});

test('a refused PayPal capture shows the server message and stays on the checkout', async () => {
  const { element } = payable(
    {
      'POST checkout': payPalPlaced,
      'POST checkout/o-4/confirm': () => json(422, { error: { code: 'payment_failed', message: 'Payment not completed!', fields: {} } }),
    },
    { method: 'paypal' },
  );
  const { options } = await payPalButtons(element);

  await options.createOrder();
  await options.onApprove('PP-ORDER-4');

  assert.equal(element.status.textContent, 'Payment not completed!');
  assert.equal(element.navigatedTo, undefined);
  assert.equal(getClient().tokenStore.get('cart_token'), 'tok');
});

test('a changed total refuses the PayPal order and shows the new cart', async () => {
  const { element } = payable(
    {
      'POST checkout': () =>
        json(409, {
          error: { code: 'total_changed', message: 'Your total changed.', fields: {} },
          cart: { lines: [{ key: '7', quantity: 1 }], totals: { total: { amount: '20.00', currency_code: 'USD' }, tax: { amount: '0.00', currency_code: 'USD' } } },
        }),
    },
    { method: 'paypal' },
  );
  const { options } = await payPalButtons(element);

  await assert.rejects(options.createOrder(), /total changed/i, 'PayPal closes the popup.');
  options.onError(new Error('createOrder failed'));

  assert.equal($cart.get().totals.total.amount, '20.00');
  assert.match(element.status.textContent, /total changed/, 'The PayPal error does not hide the reason.');
  assert.doesNotMatch(element.status.textContent, /press Pay/, 'The Pay button is hidden while PayPal is selected.');
});

test('an approved PayPal payment goes to the receipt when the confirm answer is lost', async () => {
  const answers = {
    503: () => json(503, { error: { code: 'server_error', message: 'Try again.', fields: {} } }),
    0: () => {
      throw new TypeError('Failed to fetch');
    },
  };
  for (const [status, answer] of Object.entries(answers)) {
    const { element } = payable({ 'POST checkout': payPalPlaced, 'POST checkout/o-4/confirm': answer }, { method: 'paypal' });
    const { options } = await payPalButtons(element);

    await options.createOrder();
    await options.onApprove('PP-ORDER-4');

    assert.equal(element.navigatedTo, 'https://shop.example/receipt?order=o-4&token=rt-4', 'Status ' + status + ': the server may have captured; the receipt waits for the webhook.');
    assert.equal(element.status.textContent, '');
  }
});

test('a PayPal place error shown at its field is not shown again by onError', async () => {
  const { element } = payable(
    { 'POST checkout': () => json(422, { error: { code: 'invalid_param', message: 'Check the form.', fields: { agree_terms: 'Agree to the terms.' } } }) },
    { method: 'paypal' },
  );
  const { options } = await payPalButtons(element);

  await assert.rejects(options.createOrder());
  options.onError(new Error('Expected an order id to be passed'));

  assert.equal(element.errors.agree_terms, 'Agree to the terms.');
  assert.equal(element.status.textContent, '', 'One message, at the field.');
});

test('a PayPal attempt that ends after the order was placed resets Turnstile', async () => {
  const resets = [];
  globalThis.window = { turnstile: { reset: (id) => resets.push(id) } };
  const { element } = payable({ 'POST checkout': payPalPlaced }, { method: 'paypal' });
  element.turnstileIds = { cf_turnstile_token: 'widget-1' };
  const { options } = await payPalButtons(element);

  element.values.cf_turnstile_token = 'used-token';
  await options.createOrder();
  options.onError(new Error('Popup blocked'));
  delete globalThis.window;

  assert.deepEqual(resets, ['widget-1']);
  assert.equal(element.values.cf_turnstile_token, '', 'The spent token is not sent again.');
  assert.equal(element.status.textContent, 'Popup blocked');
});

test('the PayPal Buttons load with the store SDK parameters', async () => {
  const { element } = payable({}, { method: 'paypal' });
  let options;
  await element.mountPayPal(
    { mountPayPal: async (container, given) => ((options = given), { destroy() {} }) },
    {},
    { slug: 'paypal', client: { client_id: 'paypal-client', sdk_params: { 'disable-funding': 'card' } } },
  );

  assert.deepEqual(options.sdkParams, { 'disable-funding': 'card' });
});

const subscriptionPlaced = () =>
  json(200, {
    order_uuid: 'o-5',
    receipt_token: 'rt-5',
    payment_session: { type: 'client_confirm', gateway: 'paypal', client: { client_id: 'paypal-client', plan_id: 'P-PLAN-5', custom_id: 'sub-uuid-5', brand_name: 'Shop' } },
  });

test('a PayPal subscription cart creates the subscription and confirms it with the subscription id', async () => {
  const { element, calls } = payable(
    {
      'POST checkout': subscriptionPlaced,
      'POST checkout/o-5/confirm': () => json(200, { order_uuid: 'o-5', status: 'paid', order_status: 'processing', payment_status: 'paid', message: null }),
    },
    { method: 'paypal' },
  );
  let options;
  await element.mountPayPal({ mountPayPal: async (container, given) => ((options = given), { destroy() {} }) }, {}, { slug: 'paypal', client: { client_id: 'paypal-client', mode: 'subscription' } });

  assert.equal(options.mode, 'subscription', 'The SDK loads for a PayPal subscription.');
  assert.deepEqual(await options.createSubscription(), { client_id: 'paypal-client', plan_id: 'P-PLAN-5', custom_id: 'sub-uuid-5', brand_name: 'Shop' });

  await options.onApprove('I-SUB5');

  assert.deepEqual(calls.find((call) => call.path === 'checkout/o-5/confirm').body, { paypal_subscription_id: 'I-SUB5', receipt_token: 'rt-5' });
  assert.equal(element.navigatedTo, 'https://shop.example/receipt?order=o-5&token=rt-5');
});

test('a PayPal subscription session without a plan is refused before the popup opens', async () => {
  const { element } = payable({ 'POST checkout': payPalPlaced }, { method: 'paypal' });
  let options;
  await element.mountPayPal({ mountPayPal: async (container, given) => ((options = given), { destroy() {} }) }, {}, { slug: 'paypal', client: { client_id: 'paypal-client', mode: 'subscription' } });

  await assert.rejects(options.createSubscription(), /cannot be completed here/);
  assert.equal(element.status.textContent, 'This payment method cannot be completed here.');
});

test('a free trial still asks for a payment method; a free order does not', async () => {
  const { element } = payable({});
  const trial = { lines: [{ key: '7', quantity: 1, subscription: { recurring_amount: { amount: '10.00', currency_code: 'USD' } } }], totals: { total: { amount: '0.00', currency_code: 'USD' } } };
  const free = { lines: [{ key: '8', quantity: 1, subscription: null }], totals: { total: { amount: '0.00', currency_code: 'USD' } } };
  const shown = [];
  Object.assign(element, {
    gateways: [],
    paymentBox: { replaceChildren: (...children) => shown.push(children.length) },
    payButton: {},
  });
  globalThis.document = { createElement: () => ({ setAttribute() {}, append() {}, addEventListener() {} }) };

  $cart.set(trial);
  element.renderPayment();
  assert.equal(element.shownFree, false, 'The trial lists the gateways, so the card is saved for the renewals.');

  $cart.set(free);
  element.renderPayment();
  assert.equal(element.shownFree, true);
  delete globalThis.document;
});

test('a gateway with no adapter goes to the WordPress checkout and keeps the cart', async () => {
  const { element } = payable(
    {
      'POST checkout': () =>
        json(200, { order_uuid: null, receipt_token: null, payment_session: { type: 'hosted_checkout', gateway: 'mollie', url: 'https://wp.example/?fluent-cart=storefront_handoff&code=c1' } }),
    },
    { method: 'mollie' },
  );

  await element.pay();

  assert.equal(element.navigatedTo, 'https://wp.example/?fluent-cart=storefront_handoff&code=c1');
  assert.equal(getClient().tokenStore.get('cart_token'), 'tok', 'The cart stays: the WordPress checkout pays it.');
});

test('in hosted checkout mode, Continue to payment hands the cart over and places no order', async () => {
  const { element, calls } = payable(
    {
      'POST cart/handoff': () => json(200, { url: 'https://wp.example/?fluent-cart=storefront_handoff&code=c2', expires_at: '2026-12-01T10:15:00Z' }),
    },
    { method: '', hostedMode: true },
  );

  await element.pay();

  assert.deepEqual(calls.map((call) => call.method + ' ' + call.path), ['POST cart/handoff']);
  assert.equal(element.navigatedTo, 'https://wp.example/?fluent-cart=storefront_handoff&code=c2');
});

test('a gateway that pays on WordPress mounts no local payment form, even when a local adapter exists', async () => {
  const { element } = payable({});
  const mounted = [];
  element.paymentForm = { replaceChildren() {}, appendChild: (node) => mounted.push(node) };
  element.payButton = { disabled: false };

  await element.selectGateway({ slug: 'stripe', title: 'Card', storefront_support: 'hosted', client: {} });

  assert.equal(element.method, 'stripe');
  assert.equal(mounted.length, 0, 'Stripe.js is not loaded for a hand-off gateway.');
  assert.equal(element.status.textContent, '');
  assert.equal(element.payButton.disabled, false);
});

test('picking PayPal mounts its buttons through mountPayPal and hides Pay', async () => {
  const { element } = payable({});
  globalThis.document = { createElement: () => ({ setAttribute() {}, append() {} }) };
  element.paymentForm = { replaceChildren() {}, appendChild: (node) => node };
  element.payButton = { disabled: false, hidden: false };
  const mounted = [];
  element.mountPayPal = async (adapter, container, gateway) => {
    mounted.push([typeof adapter.mountPayPal, gateway.slug]);
    return { destroy() {} };
  };

  await element.selectGateway({ slug: 'paypal', title: 'PayPal', storefront_support: 'onsite', client: { client_id: 'paypal-client' } });
  delete globalThis.document;

  assert.deepEqual(mounted, [['function', 'paypal']]);
  assert.equal(element.status.textContent, '', 'The PayPal module mounts without an error.');
  assert.equal(element.payButton.hidden, true);
});

test('a completed Paddle overlay confirms its transaction id and goes to the receipt', async () => {
  const opened = [];
  const payment = {
    submit: async () => null,
    confirm: async (client) => {
      opened.push(client.transaction_id);
      return { ok: true, transactionId: client.transaction_id };
    },
  };
  const { element, calls } = payable(
    {
      'POST checkout': () =>
        json(200, { order_uuid: 'o-4', receipt_token: 'rt-4', payment_session: { type: 'client_confirm', gateway: 'paddle', client: { transaction_id: 'txn_01' } } }),
      'POST checkout/o-4/confirm': () => json(200, { order_uuid: 'o-4', status: 'paid', order_status: 'completed', payment_status: 'paid', message: null }),
    },
    { method: 'paddle', payment },
  );

  await element.pay();

  assert.deepEqual(opened, ['txn_01']);
  assert.deepEqual(calls.find((call) => call.path === 'checkout/o-4/confirm').body, { transaction_id: 'txn_01', receipt_token: 'rt-4' });
  assert.equal(element.navigatedTo, 'https://shop.example/receipt?order=o-4&token=rt-4');
});

test('a closed Paddle overlay sends no confirm and Pay works again', async () => {
  const payment = { submit: async () => null, confirm: async () => ({ ok: false, message: 'The payment was canceled.' }) };
  const { element, calls } = payable(
    {
      'POST checkout': () =>
        json(200, { order_uuid: 'o-5', receipt_token: 'rt-5', payment_session: { type: 'client_confirm', gateway: 'paddle', client: { transaction_id: 'txn_02' } } }),
    },
    { method: 'paddle', payment },
  );

  await element.pay();

  assert.equal(calls.some((call) => call.path === 'checkout/o-5/confirm'), false);
  assert.equal(element.status.textContent, 'The payment was canceled.');
  assert.equal(element.navigatedTo, undefined);
  assert.equal(element.paying, false);
});

test('an Authorize.Net token is charged on confirm and the paid order goes to the receipt', async () => {
  const payment = { submit: async () => null, confirm: async () => ({ ok: true, dataDescriptor: 'COMMON.ACCEPT.INAPP.PAYMENT', dataValue: 'token-1' }) };
  const { element, calls } = payable(
    {
      'POST checkout': () =>
        json(200, { order_uuid: 'o-8', receipt_token: 'rt-8', payment_session: { type: 'client_confirm', gateway: 'authorize_dot_net', client: { api_login_id: 'l', client_key: 'k', environment: 'sandbox' } } }),
      'POST checkout/o-8/confirm': () => json(200, { order_uuid: 'o-8', status: 'paid', order_status: 'processing', payment_status: 'paid', message: null }),
    },
    { method: 'authorize_dot_net', payment },
  );

  await element.pay();

  assert.deepEqual(calls.find((call) => call.path === 'checkout/o-8/confirm').body, {
    data_descriptor: 'COMMON.ACCEPT.INAPP.PAYMENT',
    data_value: 'token-1',
    receipt_token: 'rt-8',
  });
  assert.equal(element.navigatedTo, 'https://shop.example/receipt?order=o-8&token=rt-8');
});

test('a declined Authorize.Net card shows the decline and Pay works again', async () => {
  const payment = { submit: async () => null, confirm: async () => ({ ok: true, dataDescriptor: 'COMMON.ACCEPT.INAPP.PAYMENT', dataValue: 'token-2' }) };
  const { element } = payable(
    {
      'POST checkout': () =>
        json(200, { order_uuid: 'o-9', receipt_token: 'rt-9', payment_session: { type: 'client_confirm', gateway: 'authorize_dot_net', client: { api_login_id: 'l', client_key: 'k', environment: 'sandbox' } } }),
      'POST checkout/o-9/confirm': () => json(422, { error: { code: 'payment_failed', message: 'This transaction has been declined.', fields: {} } }),
    },
    { method: 'authorize_dot_net', payment },
  );

  await element.pay();

  assert.equal(element.status.textContent, 'This transaction has been declined.');
  assert.equal(element.navigatedTo, undefined, 'The token was refused: no receipt.');
  assert.equal(getClient().tokenStore.get('cart_token'), 'tok', 'The cart stays for the next attempt.');
  assert.equal(element.paying, false);
});

const authNetPlaced = () =>
  json(200, { order_uuid: 'o-10', receipt_token: 'rt-10', payment_session: { type: 'client_confirm', gateway: 'authorize_dot_net', client: { api_login_id: 'l', client_key: 'k', environment: 'sandbox' } } });

const lostAnswers = {
  503: () => json(503, { error: { code: 'server_error', message: 'Try again.', fields: {} } }),
  0: () => {
    throw new TypeError('Failed to fetch');
  },
};

test('a lost Authorize.Net confirm is sent once more with the same token, since the server charges only in confirm', async () => {
  for (const [status, lost] of Object.entries(lostAnswers)) {
    let sent = 0;
    const payment = { submit: async () => null, confirm: async () => ({ ok: true, dataDescriptor: 'COMMON.ACCEPT.INAPP.PAYMENT', dataValue: 'token-10' }) };
    const { element, calls } = payable(
      {
        'POST checkout': authNetPlaced,
        'POST checkout/o-10/confirm': () => (++sent === 1 ? lost() : json(200, { order_uuid: 'o-10', status: 'paid', order_status: 'processing', payment_status: 'paid', message: null })),
      },
      { method: 'authorize_dot_net', payment },
    );

    await element.pay();

    const confirms = calls.filter((call) => call.path === 'checkout/o-10/confirm');
    assert.equal(confirms.length, 2, 'Status ' + status + ': confirm is retried once.');
    assert.deepEqual(confirms[1].body, confirms[0].body);
    assert.equal(element.navigatedTo, 'https://shop.example/receipt?order=o-10&token=rt-10');
  }
});

test('an Authorize.Net confirm lost twice keeps the cart and stays on the checkout', async () => {
  for (const [status, lost] of Object.entries(lostAnswers)) {
    const payment = { submit: async () => null, confirm: async () => ({ ok: true, dataDescriptor: 'COMMON.ACCEPT.INAPP.PAYMENT', dataValue: 'token-11' }) };
    const { element } = payable({ 'POST checkout': authNetPlaced, 'POST checkout/o-10/confirm': lost }, { method: 'authorize_dot_net', payment });

    await element.pay();

    assert.equal(element.navigatedTo, undefined, 'Status ' + status + ': nothing proves a charge, so no receipt.');
    assert.equal(getClient().tokenStore.get('cart_token'), 'tok', 'The cart stays for the next attempt.');
    assert.notEqual(element.status.textContent, '');
    assert.equal(element.paying, false);
  }
});

test('a Mollie redirect session sends the browser to the Mollie page', async () => {
  const { element } = payable(
    {
      'POST checkout': () =>
        json(200, { order_uuid: 'o-6', receipt_token: 'rt-6', payment_session: { type: 'redirect', gateway: 'mollie', url: 'https://www.mollie.com/checkout/select-method/abc' } }),
    },
    { method: 'mollie' },
  );

  await element.pay();

  assert.equal(element.navigatedTo, 'https://www.mollie.com/checkout/select-method/abc');
});

const subscriptionCart = (total) => ({
  lines: [{ key: '9', quantity: 1, subscription: { recurring_amount: { amount: '10.00', currency_code: 'USD' } } }],
  totals: { total: { amount: total, currency_code: 'USD' }, tax: { amount: '0.00', currency_code: 'USD' } },
});
const stripeIn = (mode) => ({ slug: 'stripe', title: 'Card', storefront_support: 'onsite', client: { publishable_key: 'pk', elements: { mode, setup_future_usage: 'off_session' } } });

/** A payable element showing Stripe in `mode`, with the payment form stubbed. */
function showingStripe(mode, manifestGateways) {
  const { element, calls } = payable({ 'GET checkout/manifest': () => json(200, { fields: [], requires_shipping: false, gateways: manifestGateways }) });
  const shown = [];
  const updates = [];
  Object.assign(element, {
    renderTotals() {},
    renderPayment() {
      shown.push(element.gateways[0].client.elements.mode);
    },
    gateways: [stripeIn(mode)],
    gatewaysDue: mode !== 'setup',
    shownFree: false,
    payment: { update: (total) => updates.push(total.amount), destroy() {} },
  });
  return { element, calls, shown, updates };
}

test('a subscription total that drops to zero reloads the gateways and mounts Stripe in setup mode', async () => {
  const { element, calls, shown, updates } = showingStripe('payment', [stripeIn('setup')]);

  await element.onCart(subscriptionCart('0.00'));

  assert.ok(calls.some((call) => call.path === 'checkout/manifest'));
  assert.deepEqual(shown, ['setup'], 'The server now makes a setup intent; a payment Element would fail its confirm.');
  assert.deepEqual(updates, [], 'The payment Element gets no zero amount.');
});

test('a subscription total that rises above zero mounts Stripe in payment mode again', async () => {
  const { element, shown } = showingStripe('setup', [stripeIn('payment')]);

  await element.onCart(subscriptionCart('5.00'));

  assert.deepEqual(shown, ['payment']);
});

test('a cart change that keeps the gateways only updates the amount', async () => {
  const { element, calls, shown, updates } = showingStripe('payment', [stripeIn('payment')]);

  await element.onCart(subscriptionCart('7.00'));

  assert.equal(calls.some((call) => call.path === 'checkout/manifest'), false, 'No reload while the total stays above zero.');
  assert.deepEqual(shown, []);
  assert.deepEqual(updates, ['7.00']);
});

test('a manifest reload after an address change takes its new gateway list', async () => {
  const { element, shown } = showingStripe('payment', [stripeIn('setup')]);
  globalThis.document = { activeElement: null };

  await element.loadManifest();
  delete globalThis.document;

  assert.deepEqual(shown, ['setup']);
});

const offer = (value) =>
  field('offer_12', {
    type: 'offer',
    label: 'Gift wrap',
    section: 'offers',
    value,
    submit_to: 'checkout',
    config: { offer_id: 12, price: { amount: '5.00', currency_code: 'USD' }, original_price: null, description: '', added: value === 'yes' },
  });

test('ticking an offer adds it through the offer route, then the totals, offers and rates follow', async () => {
  const { element, calls } = checkout([offer(null)], {
    'POST cart/offers/12': () => json(200, { cart: cart('1.00') }),
    'GET checkout/manifest': () => json(200, { fields: [offer('yes')], requires_shipping: true }),
    'GET cart/shipping-rates': () => json(200, { rates: [], message: null }),
  });

  await element.toggleOffer(offer(null), true);

  assert.deepEqual(calls.map((call) => call.method + ' ' + call.path), ['POST cart/offers/12', 'GET checkout/manifest', 'GET cart/shipping-rates']);
  assert.equal($cart.get().totals.tax.amount, '1.00', 'The cart of the offer call is shown.');
  assert.equal(element.values.offer_12, 'yes', 'The offer state comes from the server.');
});

test('an offer the store refuses shows the reason at the offer and unticks it', async () => {
  const input = { checked: true };
  const { element } = checkout([offer(null)], {
    'POST cart/offers/12': () => json(400, { error: { code: 'invalid_param', message: 'These parameters are not valid: id', fields: { id: 'Sorry, you can not buy this item now.' } } }),
  });
  element.controls = { offer_12: { input } };

  await element.toggleOffer(offer(null), true);

  assert.equal(element.errors.offer_12, 'Sorry, you can not buy this item now.');
  assert.equal(input.checked, false);
});

test('offers and saved cards never go with the order as checkout fields', () => {
  const { element } = checkout(
    [
      offer('yes'),
      field('saved_payment_method_id', { type: 'saved_payment_method', section: 'payment', value: 'abc', submit_to: 'checkout' }),
      field('agree_terms', { type: 'checkbox', submit_to: 'checkout' }),
    ],
    {},
  );
  element.values = { offer_12: 'yes', saved_payment_method_id: 'abc', agree_terms: 'yes' };

  assert.deepEqual(element.checkoutValues(), { agree_terms: 'yes' });
});

test('a saved card pays with its id in payment_data and needs no card form', async () => {
  const { element, calls } = payable({
    'POST checkout': () => json(200, { order_uuid: 'o-7', receipt_token: 'rt-7', payment_session: { type: 'complete', gateway: 'fct_saved_card' } }),
  });
  element.paymentForm = { replaceChildren() {}, appendChild: (node) => node };
  globalThis.document = { createElement: () => ({ setAttribute() {}, addEventListener() {}, append() {} }) };
  await element.selectGateway({ slug: 'fct_saved_card', title: 'Saved', storefront_support: 'onsite', client: {} }, 'a1b2c3d4e5f6a7b8c9d0');
  delete globalThis.document;

  await element.pay();

  const placed = calls.find((call) => call.path === 'checkout').body;
  assert.equal(placed.payment_method, 'fct_saved_card');
  assert.deepEqual(placed.payment_data, { saved_payment_method_id: 'a1b2c3d4e5f6a7b8c9d0' });
  assert.equal(element.navigatedTo, 'https://shop.example/receipt?order=o-7&token=rt-7');
});

test('a saved card that needs 3DS runs the bank step and confirms its payment intent', async () => {
  const opened = [];
  const payment = {
    submit: async () => null,
    confirm: async (client) => {
      opened.push(client.client_secret);
      return { ok: true, intentId: 'pi_3ds', status: 'succeeded' };
    },
  };
  const { element, calls } = payable(
    {
      'POST checkout': () =>
        json(200, { order_uuid: 'o-8', receipt_token: 'rt-8', payment_session: { type: 'client_confirm', gateway: 'fct_saved_card', client: { publishable_key: 'pk', client_secret: 'pi_3ds_secret' } } }),
      'POST checkout/o-8/confirm': () => json(200, { order_uuid: 'o-8', status: 'paid', order_status: 'processing', payment_status: 'paid', message: null }),
    },
    { method: 'fct_saved_card', savedMethodId: 'a1b2c3d4e5f6a7b8c9d0', payment },
  );

  await element.pay();

  assert.deepEqual(opened, ['pi_3ds_secret']);
  assert.deepEqual(calls.find((call) => call.path === 'checkout/o-8/confirm').body, { payment_intent: 'pi_3ds', receipt_token: 'rt-8' });
  assert.equal(element.navigatedTo, 'https://shop.example/receipt?order=o-8&token=rt-8');
});

test('a paid offer on a free cart shows the saved cards the reloaded manifest brings', async () => {
  const saved = field('saved_payment_method_id', {
    type: 'saved_payment_method',
    section: 'payment',
    value: 'a1',
    submit_to: 'checkout',
    config: { payment_method: 'fct_saved_card', methods: [{ id: 'a1', gateway: 'stripe', last4: '4242' }] },
  });
  const { element } = checkout([offer(null)], {
    'POST cart/offers/12': () => json(200, { cart: cart('0.00') }),
    'GET checkout/manifest': () => json(200, { fields: [offer('yes'), saved], requires_shipping: false }),
  });
  let rendered = 0;
  Object.assign(element, { gateways: [], shownSaved: '', ratesBox: {}, renderPayment: () => rendered++ });

  await element.toggleOffer(offer(null), true);

  assert.equal(rendered, 1, 'The payment options are drawn again with the saved card.');
});
