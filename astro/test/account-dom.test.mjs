// Receipt and sign-in web components in a real (linkedom) DOM
import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom, json, routeFetch, settle } from './dom.mjs';

const { document } = installDom();
const { getClient } = await import('../../elements/src/client.js');
await import('../../elements/src/elements/receipt.js');
await import('../../elements/src/elements/sign-in.js');

const usd = (amount) => ({ amount, currency_code: 'USD' });
const order = (extra = {}) => ({
  uuid: 'u1', invoice_no: 'INV-7', payment_status: 'paid', payment_method: 'stripe', payment_title: 'Card',
  lines: [{ title: 'Kettle', variation_title: 'Steel', quantity: 2, total: usd('80.00') }],
  totals: { subtotal: usd('80.00'), discount: usd('0.00'), shipping: usd('5.00'), tax: usd('0.00'), total: usd('85.00') },
  downloads: [], subscriptions: [], ...extra,
});

test('a paid receipt shows the paid mark, the order number, lines, totals and the account link', async () => {
  globalThis.location = { ...globalThis.location, search: '?order=u1&token=t' };
  routeFetch({ 'GET orders/u1': () => json(200, { order: order() }) });
  document.body.innerHTML = '<fct-receipt account-url="/account/orders"></fct-receipt>';
  await settle();
  const receipt = document.querySelector('fct-receipt');

  assert.equal(receipt.querySelector('[data-part="mark"]').getAttribute('data-status'), 'paid');
  assert.equal(receipt.querySelector('[data-part="mark"]').textContent, '✓');
  assert.match(receipt.querySelector('[data-part="meta"]').textContent, /^Order #INV-7 · Card$/);
  assert.equal(receipt.querySelector('[data-part="line-title"]').textContent, 'Kettle – Steel × 2');
  assert.equal(receipt.querySelector('[data-part="grand"] dd').textContent, '$85.00');
  assert.equal(receipt.querySelector('[data-part="account"] a').getAttribute('href'), '/account/orders');
});

test('a pending receipt has no paid mark and no account link without account-url', async () => {
  globalThis.location = { ...globalThis.location, search: '?order=u1&token=t' };
  routeFetch({ 'GET orders/u1': () => json(200, { order: order({ payment_status: 'pending', payment_method: 'offline_payment' }) }) });
  document.body.innerHTML = '<fct-receipt></fct-receipt>';
  await settle();
  const receipt = document.querySelector('fct-receipt');

  assert.notEqual(receipt.querySelector('[data-part="mark"]').textContent, '✓');
  assert.equal(receipt.querySelector('[data-part="account"]'), null);
});

test('a wrong sign-in code shows its error under the code, marked as an error', async () => {
  getClient().tokenStore.remove?.('customer_token');
  routeFetch({
    'POST auth/code': () => json(200, { message: 'We sent a code.' }),
    'POST auth/verify': () => json(422, { error: { code: 'invalid_code', message: 'This code is not valid.' } }),
  });
  document.body.innerHTML = '<fct-sign-in></fct-sign-in>';
  const signIn = document.querySelector('fct-sign-in');
  signIn.querySelector('input').value = 'ann@example.test';
  signIn.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
  await settle();

  const code = signIn.querySelector('input[data-part="code"]');
  assert.equal(code.getAttribute('autocomplete'), 'one-time-code');
  assert.equal(signIn.querySelector('label[for="fct-sign-in-code"]').textContent, 'Code from the email');
  assert.equal(signIn.querySelector('[data-part="status"]').classList.contains('fct-error'), false);

  code.value = '000000';
  signIn.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
  await settle();
  const status = signIn.querySelector('[data-part="status"]');
  assert.equal(status.textContent, 'This code is not valid.');
  assert.ok(status.classList.contains('fct-error'));
});

test('an account list with one page shows no pager and no stray text', async () => {
  await import('../../elements/src/elements/account.js');
  const client = getClient();
  client.tokenStore.set('customer_token', 'demo');
  client.tokenStore.set('customer_token_expires', '2099-01-01T00:00:00Z');
  routeFetch({
    'GET me/orders': () => json(200, {
      orders: [{ uuid: 'a', invoice_no: 'INV-1', created_at: '2026-12-04T07:00:00Z', status: 'completed', items: [{ title: 'Kettle', quantity: 1 }], total: usd('40.00') }],
      pagination: { current_page: 1, last_page: 1, per_page: 10, total: 1 },
    }),
  });
  document.body.innerHTML = '<fct-account-orders></fct-account-orders>';
  await settle();
  const orders = document.querySelector('fct-account-orders');

  assert.ok(orders.querySelector('.fct-account-table'));
  assert.equal(orders.querySelector('.fct-pager'), null);
  assert.doesNotMatch(orders.textContent, /null/);
});

test('order and subscription statuses show as pills with readable labels', async () => {
  routeFetch({
    'GET me/orders': () => json(200, {
      orders: [
        { uuid: 'a', invoice_no: 'INV-1', created_at: null, status: 'completed', items: [], total: usd('40.00') },
        { uuid: 'b', invoice_no: 'INV-2', created_at: null, status: 'awaiting_review', items: [], total: usd('9.00') },
      ],
      pagination: { current_page: 1, last_page: 1, per_page: 10, total: 2 },
    }),
    'GET me/subscriptions': () => json(200, {
      subscriptions: [{ uuid: 's', title: 'Beans', status: 'past_due', interval: 'monthly', recurring_amount: usd('10.00'), next_billing_date: null }],
      pagination: { current_page: 1, last_page: 1, per_page: 10, total: 1 },
    }),
  });
  document.body.innerHTML = '<fct-account-orders></fct-account-orders><fct-account-subscriptions></fct-account-subscriptions>';
  await settle();
  const pills = [...document.querySelectorAll('.fct-status')].map((node) => [node.textContent, node.getAttribute('data-tone')]);

  assert.deepEqual(pills, [['Completed', 'success'], ['Awaiting review', 'muted'], ['Past due', 'danger']]);
});

test('a receipt link with no order or token shows an empty state with a way to the account and the shop', async () => {
  globalThis.location = { ...globalThis.location, search: '' };
  document.body.innerHTML = '<fct-receipt account-url="/account/orders"></fct-receipt>';
  await settle();
  const empty = document.querySelector('fct-receipt [data-part="empty"]');
  assert.equal(empty.querySelector('h2').textContent, 'We could not open this receipt');
  assert.deepEqual([...empty.querySelectorAll('a')].map((link) => [link.textContent, link.getAttribute('href')]), [['Go to your account', '/account/orders'], ['Continue shopping', '/products']]);
});

test('an order and a subscription without optional parts show no stray "null" text', async () => {
  // Found on a test store: a digital order (no shipping address) and an offline subscription (no card, no cancel rule) printed "null"
  globalThis.location = { ...globalThis.location, search: '?uuid=o1' };
  routeFetch({
    'GET me/orders/o1': () => json(200, {
      order: {
        ...order({ uuid: 'o1', status: 'completed', created_at: '2026-12-04T07:00:00Z' }),
        totals: { ...order().totals, paid: usd('85.00'), refunded: usd('0.00') },
        billing_address: '1 Test Street, Testville', shipping_address: '', transactions: [],
      },
    }),
    'GET me/subscriptions/o1': () => json(200, {
      subscription: { uuid: 'o1', title: 'Beans', status: 'active', interval: 'monthly', recurring_amount: usd('9.00'), next_billing_date: null, bill_times: 0, bill_count: 1, payment_method: 'offline_payment', payment_method_title: 'Cash', can_cancel: false, can_update_payment_method: false, canceled_at: null, transactions: [] },
    }),
  });
  document.body.innerHTML = '<fct-account-order></fct-account-order><fct-account-subscription></fct-account-subscription>';
  await settle();

  // The billing address now sits under its own "Billing address" heading (was the inline "Billing: " prefix)
  assert.match(document.querySelector('fct-account-order [data-part="addresses"]').textContent, /Billing address1 Test Street/);
  assert.doesNotMatch(document.querySelector('fct-account-order').textContent, /null/);
  // The redesign: the method is a "Payment method" fact of the summary card (was the line "Paid with Cash")
  assert.match(document.querySelector('fct-account-subscription [data-part="facts"]').textContent, /Payment methodCash/);
  assert.doesNotMatch(document.querySelector('fct-account-subscription').textContent, /null/);
});

const accountOrder = (extra = {}) => ({
  ...order({ uuid: 'o1', status: 'completed', created_at: '2026-12-04T07:00:00Z' }),
  totals: { ...order().totals, paid: usd('85.00'), refunded: usd('0.00') },
  billing_address: '1 Test Street', shipping_address: '', transactions: [], receipt_token: 'rt-1', ...extra,
});
const sub = (extra = {}) => ({ uuid: 'o1', title: 'Beans', status: 'active', interval: 'monthly', recurring_amount: usd('9.00'), next_billing_date: null, bill_times: 0, bill_count: 1, payment_method: 'offline_payment', payment_method_title: 'Cash', card: null, can_cancel: true, can_update_payment_method: false, canceled_at: null, transactions: [], ...extra });

test('fileSize: bytes in B, KB, MB with one decimal; a formatted size passes through', async () => {
  const { fileSize } = await import('../../elements/src/elements/account.js');
  assert.deepEqual([fileSize(51, 'en'), fileSize('51', 'en'), fileSize(1536, 'en'), fileSize(1288490, 'en'), fileSize('51 Bytes', 'en'), fileSize('', 'en')], ['51 B', '51 B', '1.5 KB', '1.2 MB', '51 Bytes', '']);
  assert.equal(fileSize(1536, 'de'), '1,5 KB', 'In the page locale.');
});

test('the order list shows a refunded payment next to the order status', async () => {
  routeFetch({
    'GET me/orders': () => json(200, {
      orders: [
        { uuid: 'a', invoice_no: 'INV-1', created_at: null, status: 'completed', payment_status: 'paid', items: [], total: usd('40.00') },
        { uuid: 'b', invoice_no: 'INV-2', created_at: null, status: 'canceled', payment_status: 'refunded', items: [], total: usd('9.00') },
      ],
      pagination: { current_page: 1, last_page: 1, per_page: 10, total: 2 },
    }),
  });
  document.body.innerHTML = '<fct-account-orders></fct-account-orders>';
  await settle();
  const rows = [...document.querySelectorAll('tbody tr')].map((row) => [...row.querySelectorAll('.fct-status')].map((node) => node.getAttribute('data-status')));
  assert.deepEqual(rows, [['completed'], ['canceled', 'refunded']], 'A plain paid order shows one pill.');
});

test('an order shows a receipt link with its token, the subscription it started, and file sizes from bytes', async () => {
  globalThis.location = { ...globalThis.location, search: '?uuid=o1' };
  routeFetch({
    'GET me/orders/o1': () => json(200, {
      order: accountOrder({
        downloads: [{ title: 'Guide', files: [{ title: 'Guide PDF', url: 'https://x.test/d', size: '1.23 MB', size_bytes: 1288490 }] }],
        subscriptions: [{ item_name: 'Style Club - Monthly', status: 'active', interval: 'monthly', trial_days: 0, recurring_amount: usd('9.00'), next_billing_date: null }],
      }),
    }),
  });
  document.body.innerHTML = '<fct-account-order receipt-url="/receipt" subscriptions-url="/account/subscriptions"></fct-account-order>';
  await settle();
  const node = document.querySelector('fct-account-order');
  assert.equal(node.querySelector('[data-part="receipt"]').getAttribute('href'), '/receipt?order=o1&token=rt-1');
  assert.match(node.querySelector('[data-part="subscriptions"]').textContent, /Style Club - Monthly/);
  assert.equal(node.querySelector('[data-part="subscriptions"] a').getAttribute('href'), '/account/subscriptions');
  // The redesign: a file row with its name and size on separate lines (was "Guide PDF (1.2 MB)")
  assert.match(node.querySelector('[data-part="downloads"] [data-part="file"]').textContent, /^Guide PDF1\.2 MB$/);
});

test('the downloads list shows sizes from bytes', async () => {
  routeFetch({
    'GET me/downloads': () => json(200, { downloads: [{ title: 'Guide', url: 'https://x.test/d', size: '51' }], pagination: { current_page: 1, last_page: 1, per_page: 10, total: 1 } }),
  });
  document.body.innerHTML = '<fct-account-downloads></fct-account-downloads>';
  await settle();
  // The redesign: the size sits in its own line under the file name, no longer "(51 B)" after it
  const file = document.querySelector('fct-account-downloads .fct-files li');
  assert.equal(file.querySelector('[data-part="file"] strong').textContent, 'Guide');
  assert.equal(file.querySelector('[data-part="file"] small').textContent, '51 B');
  assert.equal(file.querySelector('[data-part="download"]').getAttribute('href'), 'https://x.test/d');
});

test('a subscription that no gateway can re-card says so; cancel asks first and cancels only on yes', async () => {
  globalThis.location = { ...globalThis.location, search: '?uuid=o1' };
  let current = sub();
  const calls = routeFetch({
    'GET me/subscriptions/o1': () => json(200, { subscription: current }),
    'POST me/subscriptions/o1/cancel': () => ((current = sub({ status: 'canceled', can_cancel: false, canceled_at: '2026-12-04T08:00:00Z' })), json(200, { subscription: current })),
  });
  document.body.innerHTML = '<fct-account-subscription></fct-account-subscription>';
  await settle();
  const node = document.querySelector('fct-account-subscription');
  assert.match(node.querySelector('[data-part="payment-method-note"]').textContent, /cannot be changed online/);
  const cancelButton = () => [...node.querySelectorAll('button')].find((button) => button.textContent === 'Cancel subscription');

  const asked = [];
  globalThis.confirm = (message) => (asked.push(message), false);
  cancelButton().dispatchEvent(new Event('click'));
  await settle();
  assert.equal(calls.filter((call) => call.method === 'POST').length, 0, 'No answer, no cancel.');

  globalThis.confirm = (message) => (asked.push(message), true);
  cancelButton().dispatchEvent(new Event('click'));
  await settle();
  assert.deepEqual(calls.filter((call) => call.method === 'POST').map((call) => call.path), ['me/subscriptions/o1/cancel']);
  assert.equal(asked.length, 2);
  assert.match(node.textContent, /Cancelled on/);
  assert.equal(cancelButton(), undefined, 'A cancelled subscription offers no second cancel.');
  assert.equal(node.querySelector('[data-part="payment-method-note"]'), null, 'Nothing to change on a cancelled subscription.');
  delete globalThis.confirm;
});

test('the sign-in page, for a customer already signed in, links to the account and signs out', async () => {
  const client = getClient();
  client.tokenStore.set('customer_token', '7.' + 'a'.repeat(64));
  client.tokenStore.set('customer_token_expires_at', '2099-01-01T00:00:00Z');
  client.tokenStore.set('customer', JSON.stringify({ email: 'ada@example.test', first_name: 'Ada', last_name: '' }));
  const calls = routeFetch({ 'POST auth/logout': () => json(200, { signed_out: true }) });
  document.body.innerHTML = '<fct-sign-in account-url="/account"></fct-sign-in>';
  await settle();
  const node = document.querySelector('fct-sign-in');
  if (!node.querySelector('[data-part="signed-in"]')) {
    assert.fail('Expected the signed-in state; got: ' + node.textContent);
  }
  assert.match(node.textContent, /signed in as ada@example\.test/);
  assert.equal(node.querySelector('[data-part="account"]').getAttribute('href'), '/account');
  node.querySelector('[data-part="sign-out"]').dispatchEvent(new Event('click'));
  await settle();
  assert.deepEqual(calls.map((call) => call.path), ['auth/logout']);
  assert.ok(node.querySelector('input[type="email"]'), 'Back to the email step.');
  assert.match(node.textContent, /signed out/);
});

test('the dashboard greets the customer and shows counts, recent orders and active subscriptions', async () => {
  const client = getClient();
  client.tokenStore.set('customer_token', '7.' + 'a'.repeat(64));
  client.tokenStore.set('customer_token_expires_at', '2099-01-01T00:00:00Z');
  client.tokenStore.set('customer', JSON.stringify({ email: 'ada@example.test', first_name: 'Ada', last_name: '' }));
  const row = (n, extra = {}) => ({ uuid: 'u' + n, invoice_no: 'INV-' + n, created_at: '2026-12-04T07:00:00Z', status: 'completed', payment_status: 'paid', items: [], total: usd('10.00'), ...extra });
  routeFetch({
    'GET me/orders': () => json(200, { orders: [row(1), row(2, { status: 'canceled', payment_status: 'refunded' }), row(3), row(4)], pagination: { current_page: 1, last_page: 1, per_page: 10, total: 4 } }),
    'GET me/subscriptions': () => json(200, { subscriptions: [sub({ uuid: 's1', title: 'Style Club' }), sub({ uuid: 's2', title: 'Old box', status: 'canceled' })], pagination: { current_page: 1, last_page: 1, per_page: 10, total: 2 } }),
    // A store whose downloads list fails still shows the rest
    'GET me/downloads': () => json(500, { error: { code: 'server_error', message: 'x' } }),
  });
  document.body.innerHTML = '<fct-account-dashboard order-url="/account/order"></fct-account-dashboard>';
  await settle();
  const node = document.querySelector('fct-account-dashboard');
  // The redesign: one page header ("Dashboard") with the greeting as its subtitle (was an "Hi, Ada" heading)
  assert.equal(node.querySelector('[data-part="title"]').textContent, 'Dashboard');
  assert.equal(node.querySelector('[data-part="subtitle"]').textContent, 'Welcome back, Ada.');
  assert.deepEqual([...node.querySelectorAll('[data-part="stats"] li')].map((li) => li.textContent), ['4Orders', '1Active subscription', '0Downloads']);
  const recent = [...node.querySelectorAll('[data-part="recent-orders"] li a')].map((a) => a.getAttribute('href'));
  assert.deepEqual(recent, ['/account/order?uuid=u1', '/account/order?uuid=u2', '/account/order?uuid=u3'], 'The latest three.');
  assert.ok(node.querySelector('[data-part="recent-orders"] [data-status="refunded"]'));
  assert.match(node.querySelector('[data-part="recent-orders"]').textContent, /View all orders/);
  assert.deepEqual([...node.querySelectorAll('[data-part="subscriptions"] li a')].map((a) => a.textContent), ['Style Club']);
  assert.doesNotMatch(node.textContent, /null|undefined/);
});

test('transactionInfo: payment lines in words, raw values as the fallback', async () => {
  const { transactionInfo } = await import('../../elements/src/elements/status.js');
  assert.deepEqual(
    [transactionInfo('charge', 'succeeded'), transactionInfo('refund', 'refunded'), transactionInfo('charge', 'pending'), transactionInfo('mystery', 'odd_state')],
    [{ type: 'Payment', status: 'Succeeded' }, { type: 'Refund', status: 'Completed' }, { type: 'Payment', status: 'Pending' }, { type: 'mystery', status: 'odd_state' }],
  );
});

test('an unpaid order offers Pay now (core pay link), links each subscription it started, and lists payments in words', async () => {
  globalThis.location = { ...globalThis.location, search: '?uuid=o1' };
  routeFetch({
    'GET me/orders/o1': () => json(200, {
      order: accountOrder({
        payment_status: 'pending', pay_url: 'https://shop.test/?fluent-cart=custom_checkout&order_hash=o1',
        subscriptions: [{ uuid: 's9', item_name: 'Style Club - Monthly', status: 'active', interval: 'monthly', trial_days: 0, recurring_amount: usd('9.00'), next_billing_date: null }],
        transactions: [
          { type: 'refund', status: 'refunded', total: usd('5.00'), created_at: null, card_brand: '', card_last_4: '' },
          { type: 'charge', status: 'succeeded', total: usd('85.00'), created_at: null, card_brand: '', card_last_4: '' },
        ],
      }),
    }),
  });
  document.body.innerHTML = '<fct-account-order subscription-url="/account/subscription"></fct-account-order>';
  await settle();
  const node = document.querySelector('fct-account-order');
  assert.equal(node.querySelector('[data-part="pay"]').getAttribute('href'), 'https://shop.test/?fluent-cart=custom_checkout&order_hash=o1');
  assert.equal(node.querySelector('[data-part="pay"]').textContent, 'Pay now');
  assert.deepEqual([...node.querySelectorAll('[data-part="subscriptions"] a')].map((link) => link.getAttribute('href')), ['/account/subscription?uuid=s9', '/account/subscriptions']);
  assert.match(node.textContent, /Refund · Completed/);
  assert.match(node.textContent, /Payment · Succeeded/);
});

test('a paid order has no Pay now', async () => {
  globalThis.location = { ...globalThis.location, search: '?uuid=o1' };
  routeFetch({ 'GET me/orders/o1': () => json(200, { order: accountOrder({ pay_url: null }) }) });
  document.body.innerHTML = '<fct-account-order></fct-account-order>';
  await settle();
  assert.equal(document.querySelector('fct-account-order [data-part="pay"]'), null);
  assert.ok(document.querySelector('fct-account-order [data-part="receipt"]'));
});

test('a receipt without subscriptions or downloads shows no stray "null" text', async () => {
  // Found on a test store: the receipt of a physical order printed "nullnull" above the account link
  globalThis.location = { ...globalThis.location, search: '?order=u1&token=t' };
  routeFetch({ 'GET orders/u1': () => json(200, { order: order() }) });
  document.body.innerHTML = '<fct-receipt account-url="/account/orders"></fct-receipt>';
  await settle();
  const receipt = document.querySelector('fct-receipt');
  assert.match(receipt.textContent, /your account/);
  assert.doesNotMatch(receipt.textContent, /null/);
});

test('thumb: the picture with srcset at thumbnail size, or a first-letter tile', async () => {
  const { thumb } = await import('../../elements/src/elements/account.js');
  const image = { id: 1, url: 'https://x.test/full.jpg', alt: 'Hoodie', width: 1200, height: 1200, sizes: [{ name: 'thumbnail', url: 'https://x.test/150.jpg', width: 150, height: 150 }, { name: 'medium', url: 'https://x.test/300.jpg', width: 300, height: 300 }] };
  const img = thumb(image, 'Hoodie', 64);
  assert.equal(img.tagName, 'IMG');
  assert.equal(img.getAttribute('src'), 'https://x.test/150.jpg', 'The smallest copy at least twice the shown size.');
  assert.equal(img.getAttribute('srcset'), 'https://x.test/150.jpg 150w, https://x.test/300.jpg 300w');
  assert.equal(img.getAttribute('alt'), '', 'Decorative: the name is beside it.');
  const tile = thumb(null, 'sneaker care guide');
  assert.equal(tile.textContent, 'S');
  assert.equal(tile.getAttribute('aria-hidden'), 'true');
});

test('timeline: only steps the order data supports', async () => {
  const { timeline } = await import('../../elements/src/elements/account.js');
  const steps = (order) => timeline({ created_at: null, payment_title: 'Card', ...order }).map(([text, done]) => `${text}${done ? '' : '?'}`);
  assert.deepEqual(steps({ status: 'completed', payment_status: 'paid', fulfillment_type: 'digital' }), ['Placed', 'Paid', 'Delivered'], 'Paid digital: access granted.');
  assert.deepEqual(steps({ status: 'on-hold', payment_status: 'pending', fulfillment_type: 'digital' }), ['Placed', 'Awaiting payment?'], 'Unpaid digital: no third step, never "Fulfilled · Not yet".');
  assert.deepEqual(steps({ status: 'processing', payment_status: 'paid', fulfillment_type: 'physical', shipping_status: 'unshipped' }), ['Placed', 'Paid', 'Not shipped yet?']);
  assert.deepEqual(steps({ status: 'completed', payment_status: 'paid', fulfillment_type: 'mixed', shipping_status: 'shipped' }), ['Placed', 'Paid', 'Shipped'], 'Mixed: shipping for the goods.');
  assert.deepEqual(steps({ status: 'completed', payment_status: 'paid', fulfillment_type: 'physical', shipping_status: 'delivered' }), ['Placed', 'Paid', 'Delivered']);
  assert.deepEqual(steps({ status: 'canceled', payment_status: 'refunded', fulfillment_type: 'physical' }), ['Placed', 'Paid', 'Refunded']);
  assert.deepEqual(steps({ status: 'canceled', payment_status: 'pending', fulfillment_type: 'physical' }), ['Placed', 'Cancelled']);
});

test('Buy again puts the available items in the cart, names the ones it skipped, and opens the cart', async () => {
  globalThis.location = { ...globalThis.location, search: '?uuid=o1' };
  const { $cartOpen } = await import('../../elements/src/stores/cart.js');
  $cartOpen.set(false);
  // A visitor with a cart already: each add goes straight to cart/items
  getClient().tokenStore.set('cart_token', 't');
  const cartLine = { key: 'k', variation_id: 11, product_id: 1, sku: null, title: 'Kettle', variant_title: '', quantity: 2, unit_price: usd('40.00'), subtotal: usd('80.00'), discount: usd('0.00'), total: usd('80.00'), image: null, payment_type: 'onetime', subscription: null, in_stock: true };
  const calls = routeFetch({
    'GET me/orders/o1': () => json(200, {
      order: accountOrder({
        lines: [
          { variation_id: 11, sku: null, title: 'Kettle', variation_title: 'Steel', quantity: 2, unit_price: usd('40.00'), total: usd('80.00'), image: null },
          { variation_id: 12, sku: null, title: 'Old mug', variation_title: '', quantity: 1, unit_price: usd('5.00'), total: usd('5.00'), image: null },
        ],
      }),
    }),
    'POST cart/items': (body) => (body.variation_id === 12 ? json(422, { error: { code: 'variant_unavailable', message: 'No longer sold.' } }) : json(200, { cart: { token: 't', lines: [cartLine], totals: {} } })),
  });
  document.body.innerHTML = '<fct-account-order></fct-account-order>';
  await settle();
  const node = document.querySelector('fct-account-order');
  node.querySelector('[data-part="buy-again"]').dispatchEvent(new Event('click'));
  await settle(30);
  assert.deepEqual(calls.filter((call) => call.method === 'POST').map((call) => [call.body.variation_id, call.body.quantity]), [[11, 2], [12, 1]]);
  assert.equal(node.querySelector('[data-part="buy-again-status"]').textContent, 'Added 1 item to your cart. Not available now: Old mug.');
  assert.equal($cartOpen.get(), true);
});

test('subscription page: payments link their orders; cancel is a quiet text button at the bottom', async () => {
  globalThis.location = { ...globalThis.location, search: '?uuid=o1' };
  routeFetch({
    'GET me/subscriptions/o1': () => json(200, {
      subscription: sub({ created_at: '2026-12-04T07:00:00Z', image: null, transactions: [{ uuid: 't1', order_uuid: 'ord-4', invoice_no: 'INV-4', type: 'charge', status: 'succeeded', total: usd('9.00'), payment_method_title: 'Cash', card_brand: '', card_last_4: '', created_at: '2026-12-04T07:00:00Z' }] }),
    }),
  });
  document.body.innerHTML = '<fct-account-subscription order-url="/account/order"></fct-account-subscription>';
  await settle();
  const node = document.querySelector('fct-account-subscription');
  assert.equal(node.querySelector('[data-part="title"]').textContent, 'Beans');
  assert.match(node.querySelector('[data-part="subtitle"]').textContent, /^Subscription · started /);
  assert.equal(node.querySelector('[data-part="history"] a').getAttribute('href'), '/account/order?uuid=ord-4');
  assert.match(node.querySelector('[data-part="history"] tbody').textContent, /Payment · INV-4|Payment · #INV-4/);
  const cancel = node.querySelector('[data-part="cancel"]');
  assert.equal(node.lastElementChild, cancel, 'The last thing on the page.');
  assert.match(cancel.textContent, /^Want to stop this subscription\? Cancel subscription$/);
  assert.equal(cancel.querySelector('button').getAttribute('class'), 'fct-link-button');
});

test('a license card: picture tile, status pill, the key in a read-only field, and a sites meter', async () => {
  const client = getClient();
  client.tokenStore.set('customer_token', '7.' + 'a'.repeat(64));
  routeFetch({
    'GET me/licenses': () => json(200, { licenses: [{ license_key: 'KEY-9', status: 'active', title: 'Plugin', variant_title: 'Single site', product_id: 1, variation_id: 2, activation_count: 1, activation_limit: 4, expires_at: null, created_at: null, order_uuid: null, renewal_url: null, image: null }], pagination: { current_page: 1, last_page: 1, per_page: 10, total: 1 } }),
  });
  document.body.innerHTML = '<fct-account-licenses></fct-account-licenses>';
  await settle();
  const item = document.querySelector('.fct-licenses > li');
  assert.equal(item.querySelector('[data-part="license-head"] .fct-thumb').textContent, 'P');
  assert.equal(item.querySelector('.fct-status').getAttribute('data-status'), 'active');
  const input = item.querySelector('[data-part="key"] input');
  assert.equal(input.getAttribute('value'), 'KEY-9');
  assert.ok(input.hasAttribute('readonly'));
  assert.equal(item.querySelector('[data-part="key"] label').getAttribute('for'), input.getAttribute('id'));
  assert.equal(item.querySelector('.fct-meter').getAttribute('aria-label'), '1 of 4 sites in use');
  assert.equal(item.querySelector('.fct-meter span').getAttribute('style'), 'width:25%');
});

test('addressLines: one locality line "City, State Postcode", the country on its own line', async () => {
  const { addressLines } = await import('../../elements/src/elements/account.js');
  assert.deepEqual(addressLines({ name: 'Portal Work', address_1: '3 Office Road', address_2: '', city: 'Worktown', state: 'CA', postcode: '90003' }, 'United States'), ['Portal Work', '3 Office Road', 'Worktown, CA 90003', 'United States']);
  assert.deepEqual(addressLines({ name: 'Ann', address_1: '1 Rue', city: 'Lyon', state: '', postcode: '69001' }, 'France'), ['Ann', '1 Rue', 'Lyon, 69001', 'France'], 'No state: no stray comma or space.');
  assert.deepEqual(addressLines({ name: 'Bo', address_1: '2 St', city: '', state: '', postcode: '' }), ['Bo', '2 St'], 'Nothing to show: no empty lines.');
});

test('dashboard tiles carry an icon and a chevron; a Downloads card shows the first product with its files', async () => {
  const client = getClient();
  client.tokenStore.set('customer_token', '7.' + 'a'.repeat(64));
  client.tokenStore.set('customer_token_expires_at', '2099-01-01T00:00:00Z');
  routeFetch({
    'GET me/orders': () => json(200, { orders: [], pagination: { current_page: 1, last_page: 1, per_page: 10, total: 0 } }),
    'GET me/subscriptions': () => json(200, { subscriptions: [], pagination: { current_page: 1, last_page: 1, per_page: 10, total: 0 } }),
    'GET me/downloads': () => json(200, { downloads: [{ title: 'guide.pdf', url: 'https://x.test/d', size: '2048', product_id: 7, product_title: 'Sneaker Care Guide', image: null }], pagination: { current_page: 1, last_page: 1, per_page: 10, total: 1 } }),
  });
  document.body.innerHTML = '<fct-account-dashboard></fct-account-dashboard>';
  await settle();
  const node = document.querySelector('fct-account-dashboard');
  const tile = node.querySelector('[data-part="stats"] li a');
  assert.ok(tile.querySelector('svg[data-part="icon"]'));
  assert.ok(tile.querySelector('svg[data-part="chevron"]'));
  assert.equal(tile.textContent, '0Orders', 'The icons add no text.');
  const downloads = node.querySelector('[data-part="downloads"]');
  assert.match(downloads.textContent, /Sneaker Care Guide1 file · 2\.0 KB/);
  assert.equal(downloads.querySelector('[data-part="download"]').getAttribute('href'), 'https://x.test/d');
});

test('the dashboard has no Downloads card when there are none', async () => {
  routeFetch({
    'GET me/orders': () => json(200, { orders: [], pagination: { current_page: 1, last_page: 1, per_page: 10, total: 0 } }),
    'GET me/subscriptions': () => json(200, { subscriptions: [], pagination: { current_page: 1, last_page: 1, per_page: 10, total: 0 } }),
    'GET me/downloads': () => json(200, { downloads: [], pagination: { current_page: 1, last_page: 1, per_page: 10, total: 0 } }),
  });
  document.body.innerHTML = '<fct-account-dashboard></fct-account-dashboard>';
  await settle();
  assert.equal(document.querySelector('fct-account-dashboard [data-part="downloads"]'), null);
});
