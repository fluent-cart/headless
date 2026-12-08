// Account web components. Node has no DOM: a small node stub stands in for the elements they build.
import test from 'node:test';
import assert from 'node:assert/strict';

const elements = {};
class FakeNode {
  constructor(tag = 'custom') {
    this.tagName = tag;
    this.attributes = {};
    this.children = [];
    this.listeners = {};
    this.textContent = '';
    this.value = '';
  }
  setAttribute(name, value) {
    this.attributes[name] = value;
    if (['value', 'disabled', 'required', 'hidden'].includes(name)) {
      this[name] = name === 'value' ? value : true;
    }
  }
  removeAttribute(name) {
    delete this.attributes[name];
  }
  getAttribute(name) {
    return this.attributes[name] ?? null;
  }
  addEventListener(type, listener) {
    this.listeners[type] = listener;
  }
  append(...children) {
    this.children.push(...children);
    // A select shows its first option, as in a browser
    const option = children.find((child) => child instanceof FakeNode && child.tagName === 'option');
    if (this.tagName === 'select' && !this.value && option) {
      this.value = option.value;
    }
  }
  replaceChildren(...children) {
    this.children = children;
  }
  focus() {}
}
globalThis.HTMLElement = FakeNode;
globalThis.customElements = { get: () => undefined, define: (name, element) => (elements[name] = element) };

const { getClient } = await import('../../elements/src/client.js');
const { $customer } = await import('../../elements/src/stores/customer.js');
getClient();
globalThis.document = { createElement: (tag) => new FakeNode(tag) };
globalThis.location = { search: '?uuid=sub-1' };
await import('../../elements/src/elements/account.js');

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const tick = () => new Promise((resolve) => setTimeout(resolve, 5));
const customer = { email: 'ada@example.test', first_name: 'Ada', last_name: '' };

/** Every node under `node`, depth first. */
const all = (node) => [node, ...(node.children || []).flatMap((child) => (child instanceof FakeNode ? all(child) : []))];
const named = (node, name) => all(node).find((child) => child.attributes.name === name);
const text = (node) => node.textContent + (node.children || []).map((child) => (child instanceof FakeNode ? text(child) : String(child))).join('');

function signIn(routes) {
  const calls = [];
  getClient().tokenStore.set('customer_token', '7.' + 'a'.repeat(64));
  getClient().tokenStore.set('customer_token_expires_at', '2099-01-01T00:00:00Z');
  globalThis.fctFetch = async (url, init) => {
    const path = new URL(url).pathname.replace(/^.*\/storefront\//, '');
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ method: init.method, path, body });
    return routes[init.method + ' ' + path](body);
  };
  return calls;
}

const billing = { id: 4, type: 'billing', is_primary: true, label: '', name: 'Ada', email: '', phone: '', address_1: '', address_2: '', city: '', state: '', postcode: '1000', country: 'BD', company_name: 'Acme', vat_number: 'DE123', legal_registration_id: '' };
const addressRoutes = {
  'GET store': () => json(200, { store: { countries: [{ code: 'BD', name: 'Bangladesh' }] }, gateways: [] }),
  'GET me/addresses': () => json(200, { addresses: [billing], business_fields: [{ key: 'company_name', label: 'Company Name', required: false }, { key: 'vat_number', label: 'VAT', required: true }] }),
  'PUT me/addresses/4': () => json(200, { address: billing }),
  'POST me/addresses': () => json(201, { address: billing }),
};

test('a billing address form asks for the store business fields and sends them back on edit', async () => {
  const calls = signIn(addressRoutes);
  const element = new elements['fct-account-addresses']();
  element.connectedCallback();
  await tick();

  // edit() loads the form's code on first use
  await element.edit(billing);
  const form = element.formSlot.children[0];
  assert.equal(named(form, 'vat_number').value, 'DE123');
  assert.equal(named(form, 'vat_number').required, true);
  assert.equal(named(form, 'vat_number').disabled, false);

  form.listeners.submit({ preventDefault() {} });
  await tick();
  const put = calls.find((call) => call.method === 'PUT');
  assert.equal(put.body.vat_number, 'DE123', 'An edit never drops the stored VAT number.');
  assert.equal(put.body.company_name, 'Acme');
  element.disconnectedCallback();
});

test('a new shipping address sends no business fields', async () => {
  const calls = signIn(addressRoutes);
  const element = new elements['fct-account-addresses']();
  element.connectedCallback();
  await tick();

  await element.edit(null);
  const form = element.formSlot.children[0];
  assert.equal(named(form, 'vat_number').disabled, false, 'Billing is the default type.');
  named(form, 'type').value = 'shipping';
  named(form, 'type').listeners.change();
  assert.equal(named(form, 'vat_number').disabled, true, 'A hidden required field does not block the form.');

  named(form, 'name').value = 'Ada';
  form.listeners.submit({ preventDefault() {} });
  await tick();
  const post = calls.find((call) => call.method === 'POST');
  assert.equal(post.body.type, 'shipping');
  assert.equal('vat_number' in post.body, false);
  element.disconnectedCallback();
});

test('signing out takes the account off the page', async () => {
  signIn({ 'GET me': () => json(200, { customer }) });
  $customer.set(customer);
  const element = new elements['fct-account-profile']();
  element.connectedCallback();
  await tick();
  assert.match(text(element), /ada@example\.test/);

  $customer.set(null);

  assert.doesNotMatch(text(element), /ada@example\.test/);
  assert.equal(all(element).find((node) => node.tagName === 'a').attributes.href, '/account/sign-in');
  element.disconnectedCallback();
});

test('a card form whose Stripe fields fail to load goes away and the button works again', async () => {
  const subscription = { uuid: 'sub-1', title: 'Pro', status: 'active', interval: 'monthly', recurring_amount: { amount: '10.00', currency_code: 'USD' }, next_billing_date: null, bill_times: 0, bill_count: 0, payment_method: 'stripe', payment_method_title: 'Card', card: null, can_cancel: false, can_update_payment_method: true, canceled_at: null, transactions: [] };
  signIn({
    'GET me/subscriptions/sub-1': () => json(200, { subscription }),
    'GET store': () => json(200, { store: {}, gateways: [{ slug: 'stripe', client: { publishable_key: 'pk_test' } }] }),
  });
  globalThis.Stripe = () => {
    throw new Error('Stripe.js was blocked.');
  };
  const element = new elements['fct-account-subscription']();
  element.connectedCallback();
  await tick();

  const button = all(element).find((node) => node.tagName === 'button' && node.children.includes('Update card'));
  const status = all(element).find((node) => node.attributes.role === 'status');
  await element.updateCard(subscription, button, status);

  assert.deepEqual(element.cardSlot.children, [], 'No dead Save button is left.');
  assert.equal(status.textContent, 'Stripe.js was blocked.');
  assert.equal(button.disabled, false);
  delete globalThis.Stripe;
  element.disconnectedCallback();
});

test('licenses list their sites, and deactivating a site updates the count', async () => {
  const license = { license_key: 'KEY-1', status: 'active', title: 'Plugin', variant_title: 'Single site', product_id: 1, variation_id: 2, activation_count: 1, activation_limit: 2, expires_at: null, created_at: null, order_uuid: null, renewal_url: null };
  const calls = signIn({
    'GET me/licenses': () => json(200, { licenses: [license], pagination: { total: 1, per_page: 10, current_page: 1, last_page: 1 } }),
    'GET me/licenses/KEY-1': () => json(200, { license: { ...license, activations: [{ site_url: 'site.example.com', is_local: false, status: 'active', activated_at: null }] } }),
    'POST me/licenses/KEY-1/deactivate-site': () => json(200, { license: { ...license, activation_count: 0, activations: [] } }),
  });
  globalThis.confirm = () => true;
  const element = new elements['fct-account-licenses']();
  element.connectedCallback();
  await tick();
  assert.match(text(element), /KEY-1/);
  assert.match(text(element), /never expires · 1 \/ 2 sites/);

  all(element).find((node) => node.tagName === 'button' && node.children.includes('Show sites')).listeners.click();
  await tick();
  const deactivate = all(element).find((node) => node.attributes['aria-label'] === 'Deactivate site.example.com');
  deactivate.listeners.click({ currentTarget: deactivate });
  await tick();

  assert.deepEqual(calls.find((call) => call.method === 'POST').body, { site_url: 'site.example.com' });
  assert.match(text(element), /0 \/ 2 sites/);
  assert.match(text(element), /No site uses this license\./);
  delete globalThis.confirm;
  element.disconnectedCallback();
});

test('a license key has a copy button that puts the key on the clipboard', async () => {
  const license = { license_key: 'KEY-2', status: 'active', title: 'Plugin', variant_title: '', product_id: 1, variation_id: 2, activation_count: 0, activation_limit: null, expires_at: null, created_at: null, order_uuid: null, renewal_url: null };
  signIn({ 'GET me/licenses': () => json(200, { licenses: [license], pagination: { total: 1, per_page: 10, current_page: 1, last_page: 1 } }) });
  const copied = [];
  Object.defineProperty(globalThis, 'navigator', { value: { clipboard: { writeText: async (value) => copied.push(value) } }, configurable: true });
  const element = new elements['fct-account-licenses']();
  element.connectedCallback();
  await tick();
  const copy = all(element).find((node) => node.attributes['data-part'] === 'copy');
  assert.equal(copy.attributes['aria-label'], 'Copy key');
  await copy.listeners.click();
  assert.deepEqual(copied, ['KEY-2']);
  assert.equal(copy.textContent, 'Copied');
  element.disconnectedCallback();
});

test('a store without the license routes (no Pro, or an older Pro) says so', async () => {
  signIn({ 'GET me/licenses': () => json(404, { code: 'rest_no_route', message: 'No route was found matching the URL and request method.', data: { status: 404 } }) });
  const element = new elements['fct-account-licenses']();
  element.connectedCallback();
  await tick();
  assert.match(text(element), /This store does not sell licenses\./);
  element.disconnectedCallback();
});

test('a store without licenses says so', async () => {
  signIn({ 'GET me/licenses': () => json(404, { error: { code: 'licenses_unavailable', message: 'This store does not sell licenses.', fields: {} } }) });
  const element = new elements['fct-account-licenses']();
  element.connectedCallback();
  await tick();
  assert.match(text(element), /This store does not sell licenses\./);
  element.disconnectedCallback();
});
