import { getClient } from '../client.js';
import { statusInfo, transactionInfo, words } from './status.js';

export { words };
import { $customer } from '../stores/customer.js';
import { addToCart, $cartOpen } from '../stores/cart.js';

/**
 * The signed-in customer's account, as framework-free web components. Each
 * one loads its own data; a visitor who is not signed in gets a sign-in link.
 *
 *   <fct-account-dashboard></fct-account-dashboard>
 *   <fct-account-profile></fct-account-profile>
 *   <fct-account-addresses></fct-account-addresses>
 *   <fct-account-orders order-url="/account/order"></fct-account-orders>
 *   <fct-account-order></fct-account-order>                 reads ?uuid=
 *   <fct-account-downloads></fct-account-downloads>
 *   <fct-account-subscriptions subscription-url="/account/subscription"></fct-account-subscriptions>
 *   <fct-account-subscription></fct-account-subscription>   reads ?uuid=
 *   <fct-account-licenses></fct-account-licenses>           FluentCart Pro licenses
 *
 * Every element takes `sign-in-url` (default /account/sign-in) and
 * `heading-level` (default 2): each renders its own page header (title,
 * subtitle, actions), so a page needs no heading of its own above it.
 */

const money = (value) =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency: value.currency_code }).format(Number(value.amount));

export const date = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '');

/** createElement with text and attributes. Text goes in as textContent, never as HTML. */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (name.startsWith('on')) {
      node.addEventListener(name.slice(2), value);
    } else if (value !== false && value !== null && value !== undefined) {
      node.setAttribute(name, value === true ? '' : String(value));
    }
  }
  node.append(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

export const errorText = (error) => {
  const fields = Object.values((error && error.fields) || {});
  return fields.length ? fields.join(' ') : (error && error.message) || 'Something went wrong.';
};

/** A status as a pill: <span class="fct-status" data-tone="success">Completed</span> */
const pill = (status) => {
  const { label: text, tone } = statusInfo(status);
  return el('span', { class: 'fct-status', 'data-tone': tone, 'data-status': status }, text);
};

/** The order's status, and its payment's when that says more than "paid". */
const orderPills = (order) => [pill(order.status), order.payment_status && order.payment_status !== 'paid' ? [' ', pill(order.payment_status)] : null];

/**
 * A file size for display: B, KB, MB or GB, with one decimal above bytes, in the
 * page's locale ("51 B", "1.2 MB"). Takes bytes as a number or a digit string;
 * anything else (an already formatted size) passes through unchanged.
 */
export const fileSize = (bytes, locale) => {
  if (bytes === null || bytes === undefined || bytes === '') {
    return '';
  }
  if (!/^\d+$/.test(String(bytes))) {
    return String(bytes);
  }
  let value = Number(bytes);
  const units = ['B', 'KB', 'MB', 'GB'];
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  const digits = unit === 0 ? 0 : 1;
  const number = new Intl.NumberFormat(locale || (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) || undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
  return `${number} ${units[unit]}`;
};

/**
 * A product picture (the API's Image) at thumbnail size, or a tile with the
 * name's first letter when there is none. Decorative: the name is next to it.
 */
export function thumb(image, name, size = 64) {
  if (image && image.url) {
    const sizes = (image.sizes || []).filter((item) => item.width);
    const small = sizes.find((item) => item.width >= size * 2) || sizes[sizes.length - 1];
    return el('img', {
      class: 'fct-thumb',
      src: small ? small.url : image.url,
      srcset: sizes.length ? sizes.map((item) => `${item.url} ${item.width}w`).join(', ') : null,
      sizes: sizes.length ? `${size}px` : null,
      alt: '',
      width: size,
      height: size,
      loading: 'lazy',
      decoding: 'async',
    });
  }
  return el('span', { class: 'fct-thumb', 'data-fallback': '', 'aria-hidden': 'true' }, String(name || '?').trim().charAt(0).toUpperCase() || '?');
}

/** Up to three item pictures of an order, then "+N". */
const thumbs = (items) =>
  el('span', { class: 'fct-thumbs', 'data-part': 'thumbs', 'aria-hidden': 'true' }, ...items.slice(0, 3).map((item) => thumb(item.image, item.title, 44)), items.length > 3 ? el('span', { class: 'fct-thumb', 'data-more': '' }, `+${items.length - 3}`) : null);

/** A button that copies `text`; it says "Copied" for a moment. Hidden where the page has no clipboard access. */
const copyButton = (text, title) => {
  if (typeof navigator === 'undefined' || !navigator.clipboard) {
    return null;
  }
  const button = el('button', { type: 'button', class: 'fct-link-button', 'data-part': 'copy', 'aria-label': title, 'aria-live': 'polite' }, 'Copy');
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = 'Copied';
    } catch {
      button.textContent = 'Copy failed';
    }
    setTimeout(() => (button.textContent = 'Copy'), 2000);
  });
  return button;
};

const card = (attrs, title, ...children) => el('section', { class: 'fct-account-card', ...attrs }, title ? el('h3', { 'data-part': 'card-title' }, title) : null, ...children);

const linkButton = (href, text, attrs = {}) => el('a', { href, class: 'fct-button', 'data-variant': 'secondary', ...attrs }, text);

/**
 * An address as lines: name, street, unit, one locality line in US style
 * ("City, State Postcode"), then the country on its own line. One format for
 * every country for now.
 */
export function addressLines(address, country = '') {
  const region = [address.state, address.postcode].filter(Boolean).join(' ');
  const locality = [address.city, region].filter(Boolean).join(', ');
  return [address.name, address.address_1, address.address_2, locality, country].filter(Boolean);
}

/** A small line icon (24 grid) for the dashboard tiles. */
const ICONS = {
  orders: 'M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0',
  subscriptions: 'M4 12a7 7 0 0 1 12-5l2 2M18 4v5h-5M20 12a7 7 0 0 1-12 5l-2-2M6 20v-5h5',
  downloads: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  chevron: 'M9 6l6 6-6 6',
};
function icon(name, part) {
  if (typeof document === 'undefined' || !document.createElementNS) {
    return null;
  }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'fct-icon');
  svg.setAttribute('data-part', part);
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}

const uuidParam = () => new URLSearchParams(location.search).get('uuid') || '';

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

class AccountElement extends HTMLElement {
  /** The page header's title before the data arrives (it stays when the data does not). */
  static title = '';

  /** Replace the content; optional parts given as null, undefined or false are left out (append() would print "null") */
  show(...children) {
    this.replaceChildren(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false));
  }

  /** The page header: one title, an optional subtitle and actions. */
  head(title, subtitle, ...actions) {
    const level = Math.min(6, Math.max(1, Number(this.getAttribute('heading-level')) || 2));
    const present = actions.flat().filter(Boolean);
    return el(
      'header',
      { class: 'fct-account-head', 'data-part': 'head' },
      el('div', {}, el('h' + level, { 'data-part': 'title' }, title), subtitle ? el('p', { 'data-part': 'subtitle' }, subtitle) : null),
      present.length ? el('div', { 'data-part': 'actions' }, ...present) : null,
    );
  }

  connectedCallback() {
    // A sign-out on this page takes the account off the screen at once
    this.unlisten = $customer.listen((customer) => {
      if (!customer) {
        this.signedOut();
      }
    });
    if (this.started) {
      return;
    }
    this.started = true;
    this.load();
  }

  disconnectedCallback() {
    if (this.unlisten) {
      this.unlisten();
      this.unlisten = null;
    }
  }

  get account() {
    return getClient().account;
  }

  async load() {
    if (!getClient().auth.isSignedIn()) {
      this.signedOut();
      return;
    }
    this.setAttribute('aria-busy', 'true');
    try {
      await this.fetch();
    } catch (error) {
      if (error && error.code === 'customer_token_required') {
        this.signedOut();
      } else {
        this.show(this.constructor.title ? this.head(this.constructor.title) : null, el('p', { role: 'alert', class: 'fct-error' }, errorText(error)));
      }
    } finally {
      this.removeAttribute('aria-busy');
    }
  }

  signedOut() {
    this.show(
      this.constructor.title ? this.head(this.constructor.title) : null,
      el('p', { 'data-part': 'signed-out' }, el('a', { href: this.getAttribute('sign-in-url') || '/account/sign-in' }, 'Sign in'), ' to see your account.'),
    );
  }

  /** Run a change; show its error in `status`, then reload. */
  async change(status, call) {
    status.textContent = '';
    try {
      await call();
      await this.load();
    } catch (error) {
      status.textContent = errorText(error);
    }
  }

  /** An empty list: a line and a way on. */
  empty(text, action) {
    return el('div', { class: 'fct-account-empty', 'data-part': 'empty' }, el('p', {}, text), action || null);
  }

  url(name, fallback) {
    return this.getAttribute(name) || fallback;
  }
}

class FctAccountProfile extends AccountElement {
  static title = 'Profile';

  async fetch() {
    const { customer } = await this.account.get();
    const first = el('input', { id: 'fct-first-name', name: 'first_name', autocomplete: 'given-name', value: customer.first_name });
    const last = el('input', { id: 'fct-last-name', name: 'last_name', autocomplete: 'family-name', value: customer.last_name });
    const status = el('p', { role: 'status', 'aria-live': 'polite' });
    const form = el(
      'form',
      {
        class: 'fct-account-form',
        onsubmit: async (event) => {
          event.preventDefault();
          status.textContent = '';
          try {
            await this.account.update({ first_name: first.value.trim(), last_name: last.value.trim() });
            status.textContent = 'Saved.';
          } catch (error) {
            status.textContent = errorText(error);
          }
        },
      },
      el('p', { 'data-part': 'email' }, el('span', {}, 'Email'), el('strong', {}, customer.email)),
      el('label', { for: 'fct-first-name' }, 'First name'),
      first,
      el('label', { for: 'fct-last-name' }, 'Last name'),
      last,
      el('button', { type: 'submit' }, 'Save changes'),
      status,
    );
    this.show(this.head('Profile', 'Your name on orders and emails.'), card({ 'data-part': 'profile' }, null, form));
  }
}


class FctAccountAddresses extends AccountElement {
  static title = 'Addresses';

  async fetch() {
    if (!this.countries) {
      this.countries = (await getClient().store.info()).store.countries;
    }
    const { addresses, business_fields: businessFields } = await this.account.addresses.list();
    this.businessFields = businessFields || [];
    this.status = el('p', { role: 'status', 'aria-live': 'polite', class: 'fct-error' });
    const countryName = (code) => (this.countries.find((country) => country.code === code) || {}).name || code;

    const list = el(
      'ul',
      { class: 'fct-addresses' },
      ...addresses.map((address) => {
        const lines = addressLines(address, countryName(address.country));
        return el(
          'li',
          { 'data-primary': address.is_primary ? '' : null },
          el('p', { 'data-part': 'type' }, el('strong', {}, words(address.type)), address.label ? ` · ${address.label}` : null, address.is_primary ? el('span', { class: 'fct-badge', 'data-part': 'primary' }, 'Primary') : null),
          el('address', {}, ...lines.flatMap((line, index) => (index ? [el('br'), line] : [line]))),
          el(
            'p',
            { 'data-part': 'address-actions' },
            el('button', { type: 'button', class: 'fct-link-button', onclick: () => this.edit(address) }, 'Edit'),
            address.is_primary ? null : el('button', { type: 'button', class: 'fct-link-button', onclick: () => this.change(this.status, () => this.account.addresses.makePrimary(address.id)) }, 'Set as primary'),
            address.is_primary ? null : el('button', { type: 'button', class: 'fct-link-button', onclick: () => this.change(this.status, () => this.account.addresses.delete(address.id)) }, 'Delete'),
          ),
        );
      }),
      el('li', { 'data-part': 'add' }, el('button', { type: 'button', onclick: () => this.edit(null) }, '+ Add address')),
    );

    this.formSlot = el('div', { 'data-part': 'form' });
    this.show(this.head('Addresses', addresses.length ? plural(addresses.length, 'saved address', 'saved addresses') : 'No saved addresses yet.'), list, this.status, this.formSlot);
  }

  /** The address form (its code loads on first use) */
  async edit(address) {
    (await import('./account-actions.js')).editAddress(this, address);
  }
}

/** Page through a list: Previous / Next under it. */
function pager(pagination, go) {
  // One page: an empty text. replaceChildren() would print a null as the text "null"
  if (pagination.last_page <= 1) {
    return '';
  }
  return el(
    'nav',
    { class: 'fct-pager', 'aria-label': 'Pages' },
    el('button', { type: 'button', disabled: pagination.current_page <= 1, onclick: () => go(pagination.current_page - 1) }, 'Previous'),
    el('span', {}, ` Page ${pagination.current_page} of ${pagination.last_page} `),
    el('button', { type: 'button', disabled: pagination.current_page >= pagination.last_page, onclick: () => go(pagination.current_page + 1) }, 'Next'),
  );
}

const orderLink = (base, order) => `${base}?uuid=${encodeURIComponent(order.uuid)}`;
const orderName = (order) => '#' + (order.invoice_no || order.uuid);

class FctAccountOrders extends AccountElement {
  static title = 'Orders';

  async fetch() {
    const { orders, pagination } = await this.account.orders.list({ page: this.page || 1 });
    const url = this.url('order-url', '/account/order');
    if (!orders.length) {
      this.show(this.head('Orders'), this.empty('No orders yet.', linkButton(this.url('shop-url', '/collections/all'), 'Start shopping')));
      return;
    }
    this.show(
      this.head('Orders', plural(pagination.total, 'order', 'orders')),
      el(
        'table',
        { class: 'fct-account-table fct-account-orders' },
        el('thead', {}, el('tr', {}, ...['Items', 'Order', 'Status', 'Total', ''].map((text) => el('th', { scope: 'col' }, text)))),
        el(
          'tbody',
          {},
          ...orders.map((order) =>
            el(
              'tr',
              {},
              el('td', { 'data-part': 'items' }, thumbs(order.items)),
              el('td', { 'data-part': 'order' }, el('strong', {}, orderName(order)), el('small', {}, `${date(order.created_at)} · ${plural(order.items.reduce((sum, item) => sum + item.quantity, 0), 'item', 'items')}`)),
              el('td', { 'data-part': 'status' }, orderPills(order)),
              el('td', { 'data-part': 'total' }, money(order.total)),
              el('td', { 'data-part': 'view' }, el('a', { href: orderLink(url, order), class: 'fct-button', 'data-variant': 'secondary', 'aria-label': `View order ${orderName(order)}` }, 'View')),
            ),
          ),
        ),
      ),
      pager(pagination, (page) => ((this.page = page), this.load())),
    );
  }
}

const PAID = ['paid', 'partially_refunded', 'refunded'];

/**
 * The order's steps, from what the order says and nothing more: Placed, then
 * Paid (or Cancelled), then for goods Shipped / Delivered from shipping_status,
 * and for a paid digital order Delivered (access granted).
 */
export function timeline(order) {
  if (order.status === 'canceled' && !PAID.includes(order.payment_status)) {
    return [['Placed', true, date(order.created_at)], ['Cancelled', true, '']];
  }
  const paid = PAID.includes(order.payment_status);
  const steps = [
    ['Placed', true, date(order.created_at)],
    [paid ? 'Paid' : 'Awaiting payment', paid, paid ? order.payment_title || '' : ''],
  ];
  if (order.payment_status === 'refunded') {
    steps.push(['Refunded', true, '']);
    return steps;
  }
  if (order.fulfillment_type === 'digital') {
    if (paid) {
      steps.push(['Delivered', true, 'Access granted']);
    }
    return steps;
  }
  const shipping = order.shipping_status;
  const delivered = shipping === 'delivered';
  const shipped = delivered || shipping === 'shipped';
  steps.push([delivered ? 'Delivered' : shipped ? 'Shipped' : shipping === 'partially_shipped' ? 'Partly shipped' : 'Not shipped yet', shipped, '']);
  return steps;
}

class FctAccountOrder extends AccountElement {
  static title = 'Order';

  async fetch() {
    let order;
    try {
      ({ order } = await this.account.orders.get(uuidParam()));
    } catch (error) {
      if (error && error.code === 'order_not_found') {
        this.show(this.head('Order'), el('p', { role: 'alert' }, 'No order of yours has this number.'));
        return;
      }
      throw error;
    }

    const totals = [
      ['Subtotal', order.totals.subtotal],
      Number(order.totals.discount.amount) > 0 ? ['Discount', { ...order.totals.discount, amount: '-' + order.totals.discount.amount }] : null,
      Number(order.totals.shipping.amount) > 0 ? ['Shipping', order.totals.shipping] : null,
      ['Tax', order.totals.tax],
      ['Total', order.totals.total],
      ['Paid', order.totals.paid],
      Number(order.totals.refunded.amount) > 0 ? ['Refunded', order.totals.refunded] : null,
    ].filter(Boolean);
    const count = order.lines.reduce((sum, line) => sum + line.quantity, 0);
    const status = el('p', { role: 'status', 'aria-live': 'polite', 'data-part': 'buy-again-status' });
    const buyable = order.lines.filter((line) => line.variation_id);

    this.show(
      this.head(
        `Order ${orderName(order)}`,
        `Placed ${date(order.created_at)} · ${plural(count, 'item', 'items')}`,
        // Core's pay page for an order that still waits for its money
        order.pay_url ? el('a', { href: order.pay_url, class: 'fct-button', 'data-part': 'pay' }, 'Pay now') : null,
        order.receipt_token ? linkButton(`${this.url('receipt-url', '/receipt')}?order=${encodeURIComponent(order.uuid)}&token=${encodeURIComponent(order.receipt_token)}`, 'View receipt', { 'data-part': 'receipt' }) : null,
        buyable.length ? el('button', { type: 'button', class: 'fct-button', 'data-variant': order.pay_url ? 'secondary' : null, 'data-part': 'buy-again', onclick: (event) => this.buyAgain(buyable, event.currentTarget, status) }, 'Buy again') : null,
      ),
      status,
      el(
        'ol',
        { class: 'fct-timeline', 'data-part': 'timeline', 'aria-label': 'Order progress' },
        ...timeline(order).map(([text, done, note]) => el('li', { 'data-done': done ? '' : null }, el('span', { 'data-part': 'dot', 'aria-hidden': 'true' }), el('span', {}, text), note ? el('small', {}, note) : null)),
      ),
      el(
        'div',
        { class: 'fct-account-columns' },
        el(
          'div',
          {},
          card(
            {},
            'Items',
            el(
              'ul',
              { class: 'fct-account-lines', 'data-part': 'lines' },
              ...order.lines.map((line) =>
                el(
                  'li',
                  {},
                  thumb(line.image, line.title),
                  el('span', { 'data-part': 'name' }, el('strong', {}, line.title), el('small', {}, [line.variation_title && line.variation_title !== line.title ? line.variation_title : null, line.unit_price ? `Qty ${line.quantity} × ${money(line.unit_price)}` : `Qty ${line.quantity}`].filter(Boolean).join(' · '))),
                  el('span', { 'data-part': 'price' }, money(line.total)),
                ),
              ),
            ),
          ),
          order.downloads.length
            ? card(
                { 'data-part': 'downloads' },
                'Downloads',
                ...order.downloads.map((group) =>
                  el('ul', { class: 'fct-files' }, ...group.files.map((file) => fileRow(file.title, file.url, file.size_bytes !== null && file.size_bytes !== undefined ? fileSize(file.size_bytes) : file.size))),
                ),
              )
            : null,
        ),
        el(
          'div',
          {},
          card({ 'data-part': 'summary' }, 'Summary', el('dl', { class: 'fct-totals' }, ...totals.map(([text, value]) => el('div', { 'data-part': text === 'Total' ? 'grand' : 'row' }, el('dt', {}, text), el('dd', {}, money(value)))))),
          card(
            { 'data-part': 'payment' },
            'Payment',
            el('p', { 'data-part': 'method' }, el('span', {}, order.payment_title || words(order.payment_method)), pill(order.payment_status)),
            order.transactions.length
              ? el(
                  'ul',
                  { class: 'fct-payment-lines' },
                  ...order.transactions.map((txn) => {
                    const info = transactionInfo(txn.type, txn.status);
                    return el('li', {}, el('span', {}, `${date(txn.created_at)} · ${info.type} · ${info.status}${txn.card_last_4 ? ` · ${txn.card_brand} ****${txn.card_last_4}` : ''}`), el('span', {}, money(txn.total)));
                  }),
                )
              : null,
          ),
          order.billing_address || order.shipping_address
            ? card(
                { 'data-part': 'addresses' },
                'Addresses',
                order.billing_address ? el('div', {}, el('h4', {}, 'Billing address'), el('p', {}, order.billing_address)) : null,
                order.shipping_address ? el('div', {}, el('h4', {}, 'Shipping address'), el('p', {}, order.shipping_address)) : null,
              )
            : null,
          order.subscriptions.length
            ? card(
                { 'data-part': 'subscriptions' },
                'Subscriptions',
                el('ul', {}, ...order.subscriptions.map((sub) => el('li', {}, sub.uuid ? el('a', { href: `${this.url('subscription-url', '/account/subscription')}?uuid=${encodeURIComponent(sub.uuid)}` }, sub.item_name) : sub.item_name, ' ', pill(sub.status)))),
                el('p', {}, el('a', { href: this.url('subscriptions-url', '/account/subscriptions') }, 'Manage subscriptions')),
              )
            : null,
        ),
      ),
    );
  }

  /**
   * Put the order's items back in the cart, one by one. An item the store no
   * longer sells (or has run out of) is skipped and named; the cart opens
   * when anything went in.
   */
  async buyAgain(lines, button, status) {
    button.disabled = true;
    status.textContent = 'Adding to your cart…';
    const skipped = [];
    let added = 0;
    for (const line of lines) {
      try {
        await addToCart(line.variation_id, line.quantity);
        added++;
      } catch {
        skipped.push(line.title);
      }
    }
    button.disabled = false;
    status.textContent = [added ? `Added ${plural(added, 'item', 'items')} to your cart.` : 'Nothing could be added to your cart.', skipped.length ? `Not available now: ${skipped.join(', ')}.` : ''].filter(Boolean).join(' ');
    if (added) {
      $cartOpen.set(true);
    }
  }
}

/** A file: its type, name, size and a Download button. */
function fileRow(title, url, size) {
  const type = (/\.([a-z0-9]{2,5})$/i.exec(title || '') || [])[1];
  return el(
    'li',
    {},
    el('span', { class: 'fct-file-type', 'aria-hidden': 'true' }, type ? type.toUpperCase() : 'FILE'),
    el('span', { 'data-part': 'file' }, el('strong', {}, title), size ? el('small', {}, size) : null),
    el('a', { href: url, class: 'fct-button', 'data-variant': 'secondary', 'data-part': 'download', 'aria-label': `Download ${title}` }, 'Download'),
  );
}

class FctAccountDownloads extends AccountElement {
  static title = 'Downloads';

  async fetch() {
    const { downloads, pagination } = await this.account.downloads({ page: this.page || 1 });
    if (!downloads.length) {
      this.show(this.head('Downloads'), this.empty('No downloads yet. Files you buy show here.'));
      return;
    }
    // One card per product, in the order the files came
    const groups = new Map();
    for (const file of downloads) {
      const key = file.product_id || 'file:' + file.title;
      if (!groups.has(key)) {
        groups.set(key, { title: file.product_title || file.title, image: file.image, files: [] });
      }
      groups.get(key).files.push(file);
    }
    this.show(
      this.head('Downloads', plural(pagination.total, 'file', 'files')),
      el(
        'div',
        { class: 'fct-download-groups' },
        ...[...groups.values()].map((group) =>
          card(
            { 'data-part': 'product' },
            null,
            el('div', { 'data-part': 'product-head' }, thumb(group.image, group.title, 56), el('h3', { 'data-part': 'card-title' }, group.title)),
            el('ul', { class: 'fct-files' }, ...group.files.map((file) => fileRow(file.title, file.url, fileSize(file.size)))),
          ),
        ),
      ),
      pager(pagination, (page) => ((this.page = page), this.load())),
      el('p', { class: 'fct-account-note' }, 'Download links work for one hour. Reload the page for fresh links.'),
    );
  }
}

const PLANS = { daily: 'Daily plan', weekly: 'Weekly plan', monthly: 'Monthly plan', quarterly: 'Quarterly plan', half_yearly: 'Half-yearly plan', yearly: 'Yearly plan' };

const price = (sub) => el('span', { class: 'fct-account-price', 'data-part': 'price' }, money(sub.recurring_amount), el('small', {}, ` / ${words(sub.interval)}`));

const subscriptionLine = (sub) => [pill(sub.status), ' ', price(sub), sub.next_billing_date ? el('small', { 'data-part': 'next' }, `Next payment ${date(sub.next_billing_date)}`) : null];

class FctAccountSubscriptions extends AccountElement {
  static title = 'Subscriptions';

  async fetch() {
    const { subscriptions, pagination } = await this.account.subscriptions.list({ page: this.page || 1 });
    const url = this.url('subscription-url', '/account/subscription');
    if (!subscriptions.length) {
      this.show(this.head('Subscriptions'), this.empty('No subscriptions yet.', linkButton(this.url('shop-url', '/collections/all'), 'Browse the shop')));
      return;
    }
    this.show(
      this.head('Subscriptions', plural(pagination.total, 'subscription', 'subscriptions')),
      el(
        'ul',
        { class: 'fct-subscriptions' },
        ...subscriptions.map((sub) =>
          el(
            'li',
            { 'data-status': sub.status },
            thumb(sub.image, sub.title),
            el('div', { 'data-part': 'info' }, el('a', { href: `${url}?uuid=${encodeURIComponent(sub.uuid)}` }, sub.title), el('p', {}, ...subscriptionLine(sub))),
            el('a', { href: `${url}?uuid=${encodeURIComponent(sub.uuid)}`, class: 'fct-button', 'data-variant': 'secondary', 'aria-hidden': 'true', tabindex: '-1' }, 'Manage'),
          ),
        ),
      ),
      pager(pagination, (page) => ((this.page = page), this.load())),
    );
  }
}

class FctAccountSubscription extends AccountElement {
  static title = 'Subscription';

  async fetch() {
    let subscription;
    try {
      ({ subscription } = await this.account.subscriptions.get(uuidParam()));
    } catch (error) {
      if (error && error.code === 'subscription_not_found') {
        this.show(this.head('Subscription'), el('p', { role: 'alert' }, 'No subscription of yours has this ID.'));
        return;
      }
      throw error;
    }
    this.render(subscription);
  }

  render(subscription) {
    const status = el('p', { role: 'status', 'aria-live': 'polite', class: 'fct-error' });
    const card_ = subscription.can_update_payment_method && subscription.payment_method === 'stripe'
      ? el('button', { type: 'button', class: 'fct-link-button', onclick: (event) => this.updateCard(subscription, event.currentTarget, status) }, 'Update card')
      : null;
    const live = subscription.status !== 'canceled' && subscription.status !== 'expired';
    const orderUrl = this.url('order-url', '/account/order');
    const facts = [
      subscription.canceled_at ? ['Cancelled on', date(subscription.canceled_at)] : subscription.next_billing_date ? ['Next payment', date(subscription.next_billing_date)] : null,
      ['Payment method', subscription.card ? `${subscription.card.brand} ****${subscription.card.last_4}` : subscription.payment_method_title || words(subscription.payment_method)],
      ['Payments', subscription.bill_times > 0 ? `${subscription.bill_count} of ${subscription.bill_times}` : String(subscription.bill_count)],
    ].filter(Boolean);

    this.cardSlot = el('div', { class: 'fct-card-update' });
    this.show(
      this.head(subscription.title, `Subscription${subscription.created_at ? ` · started ${date(subscription.created_at)}` : ''}`),
      card(
        { 'data-part': 'summary', 'data-status': subscription.status },
        null,
        el('div', { 'data-part': 'plan' }, thumb(subscription.image, subscription.title, 88), el('div', {}, el('p', { 'data-part': 'interval' }, PLANS[subscription.interval] || 'Plan'), price(subscription)), pill(subscription.status)),
        el('dl', { 'data-part': 'facts' }, ...facts.map(([term, value]) => el('div', {}, el('dt', {}, term), el('dd', {}, value)))),
        live && !card_ ? el('p', { 'data-part': 'payment-method-note' }, 'The payment method of this subscription cannot be changed online. Contact us to change it.') : null,
        card_ ? el('p', {}, card_) : null,
        this.cardSlot,
        status,
      ),
      subscription.transactions.length
        ? card(
            { 'data-part': 'history' },
            'Payment history',
            el(
              'table',
              { class: 'fct-account-table' },
              el('thead', {}, el('tr', {}, ...['Date', 'Description', 'Status', 'Amount'].map((text) => el('th', { scope: 'col' }, text)))),
              el(
                'tbody',
                {},
                ...subscription.transactions.map((txn) => {
                  const info = transactionInfo(txn.type, txn.status);
                  return el(
                    'tr',
                    {},
                    el('td', {}, date(txn.created_at)),
                    el('td', {}, info.type, txn.order_uuid && txn.invoice_no ? [' · ', el('a', { href: `${orderUrl}?uuid=${encodeURIComponent(txn.order_uuid)}` }, '#' + txn.invoice_no)] : null),
                    el('td', {}, el('span', { class: 'fct-status', 'data-tone': statusInfo(txn.status === 'succeeded' ? 'paid' : txn.status).tone, 'data-status': txn.status }, info.status)),
                    el('td', { 'data-part': 'amount' }, money(txn.total)),
                  );
                }),
              ),
            ),
          )
        : null,
      subscription.can_cancel
        ? el(
            'p',
            { class: 'fct-account-quiet', 'data-part': 'cancel' },
            'Want to stop this subscription? ',
            el(
              'button',
              {
                type: 'button',
                class: 'fct-link-button',
                onclick: () => {
                  if (confirm("Cancel subscription?\n\nYour subscription will stop and won't renew. You can't undo this online.")) {
                    this.change(status, () => this.account.subscriptions.cancel(subscription.uuid));
                  }
                },
              },
              'Cancel subscription',
            ),
          )
        : null,
    );
  }

  /** Stripe card fields in place; this code and Stripe.js load only now. */
  async updateCard(subscription, button, status) {
    return (await import('./account-actions.js')).updateCard(this, subscription, button, status);
  }
}

class FctAccountLicenses extends AccountElement {
  static title = 'Licenses';

  async fetch() {
    let result;
    try {
      result = await this.account.licenses({ page: this.page || 1 });
    } catch (error) {
      // http_404: WordPress has no such route, so Pro is missing or older than the license routes
      if (error && (error.code === 'licenses_unavailable' || error.code === 'http_404')) {
        this.show(this.head('Licenses'), el('p', {}, 'This store does not sell licenses.'));
        return;
      }
      throw error;
    }
    const { licenses, pagination } = result;
    if (!licenses.length) {
      this.show(this.head('Licenses'), this.empty('No licenses yet.'));
      return;
    }
    this.show(
      this.head('Licenses', plural(pagination.total, 'license', 'licenses')),
      el('ul', { class: 'fct-licenses' }, ...licenses.map((license) => this.item(license))),
      pager(pagination, (page) => ((this.page = page), this.load())),
    );
  }

  item(license) {
    const sites = el('div', { class: 'fct-license-sites' });
    const status = el('p', { role: 'status', 'aria-live': 'polite', class: 'fct-error' });
    const line = el('p', { 'data-part': 'line' }, licenseLine(license));
    const meter = el('div', { 'data-part': 'meter' });
    this.renderMeter(meter, license);
    const toggle = el('button', { type: 'button', class: 'fct-link-button', 'aria-expanded': 'false', onclick: () => this.toggleSites(license.license_key, toggle, sites, status, line, meter) }, 'Show sites');
    const keyId = `fct-key-${license.license_key}`;
    return el(
      'li',
      { 'data-status': license.status, class: 'fct-account-card' },
      el('div', { 'data-part': 'license-head' }, thumb(license.image, license.title, 56), el('div', {}, el('h3', { 'data-part': 'card-title' }, license.title), license.variant_title ? el('small', {}, license.variant_title) : null), pill(license.status)),
      el('p', { 'data-part': 'key' }, el('label', { for: keyId }, 'License key'), el('span', {}, el('input', { id: keyId, value: license.license_key, readonly: true, spellcheck: 'false' }), el('code', { hidden: true }, license.license_key), copyButton(license.license_key, 'Copy key'))),
      line,
      meter,
      license.renewal_url ? el('p', {}, el('a', { href: license.renewal_url, class: 'fct-button', 'data-variant': 'secondary' }, license.status === 'expired' ? 'Renew license' : 'Reactivate subscription')) : null,
      el('p', {}, toggle),
      sites,
      status,
    );
  }

  renderMeter(meter, license) {
    const limit = license.activation_limit;
    meter.replaceChildren(
      limit ? el('span', { class: 'fct-meter', role: 'img', 'aria-label': `${license.activation_count} of ${limit} sites in use` }, el('span', { style: `width:${Math.min(100, Math.round((license.activation_count / limit) * 100))}%` })) : null,
    );
  }


  /** The license's sites, with Deactivate (this code loads on first use) */
  async toggleSites(key, toggle, sites, status, line, meter) {
    return (await import('./account-actions.js')).toggleSites(this, key, toggle, sites, status, line, meter);
  }
}

export const licenseLine = (license) =>
  `${statusInfo(license.status).label} · ${license.expires_at ? 'expires ' + date(license.expires_at) : 'never expires'} · ${license.activation_count} / ${license.activation_limit === null ? 'unlimited' : license.activation_limit} sites`;

/**
 * The account's front page: counts of orders, active subscriptions and
 * downloads, the latest orders with their pictures, and the active
 * subscriptions. One request per list, in parallel; a list the store cannot
 * answer (no subscriptions module, say) shows as empty rather than failing the page.
 */
class FctAccountDashboard extends AccountElement {
  static title = 'Dashboard';

  async fetch() {
    const empty = { pagination: { total: 0 } };
    const [orders, subscriptions, downloads] = await Promise.all([
      this.account.orders.list({ page: 1 }),
      this.account.subscriptions.list({ page: 1 }).catch(() => ({ ...empty, subscriptions: [] })),
      this.account.downloads({ page: 1 }).catch(() => ({ ...empty, downloads: [] })),
    ]);
    const customer = $customer.get() || getClient().auth.customer() || {};
    const active = subscriptions.subscriptions.filter((sub) => ['active', 'trialing'].includes(sub.status));
    const stat = (count, text, href, name) => el('li', {}, el('a', { href }, icon(name, 'icon'), el('strong', { 'data-part': 'count' }, String(count)), el('span', {}, text), icon('chevron', 'chevron')));
    const recent = orders.orders.slice(0, 3);
    const orderUrl = this.url('order-url', '/account/order');
    const subscriptionUrl = this.url('subscription-url', '/account/subscription');

    this.show(
      this.head('Dashboard', customer.first_name ? `Welcome back, ${customer.first_name}.` : 'Welcome back.'),
      el(
        'ul',
        { 'data-part': 'stats' },
        stat(orders.pagination.total, orders.pagination.total === 1 ? 'Order' : 'Orders', this.url('orders-url', '/account/orders'), 'orders'),
        stat(active.length, active.length === 1 ? 'Active subscription' : 'Active subscriptions', this.url('subscriptions-url', '/account/subscriptions'), 'subscriptions'),
        stat(downloads.pagination.total, downloads.pagination.total === 1 ? 'Download' : 'Downloads', this.url('downloads-url', '/account/downloads'), 'downloads'),
      ),
      el(
        'div',
        { class: 'fct-account-columns' },
        card(
          { 'data-part': 'recent-orders' },
          'Recent orders',
          recent.length
            ? el(
                'ul',
                {},
                ...recent.map((order) =>
                  el(
                    'li',
                    {},
                    thumbs(order.items),
                    el('span', { 'data-part': 'order' }, el('strong', {}, orderName(order)), el('small', { 'data-part': 'date' }, date(order.created_at)), el('span', { 'data-part': 'status' }, orderPills(order))),
                    el('span', { 'data-part': 'total' }, money(order.total)),
                    el('a', { href: orderLink(orderUrl, order), class: 'fct-button', 'data-variant': 'secondary', 'aria-label': `View order ${orderName(order)}` }, 'View'),
                  ),
                ),
              )
            : this.empty('No orders yet.', linkButton(this.url('shop-url', '/collections/all'), 'Start shopping')),
          orders.pagination.total > recent.length ? el('p', { 'data-part': 'more' }, el('a', { href: this.url('orders-url', '/account/orders') }, 'View all orders')) : null,
        ),
        el(
          'div',
          {},
        active.length
          ? card(
              { 'data-part': 'subscriptions' },
              active.length === 1 ? 'Active subscription' : 'Active subscriptions',
              el(
                'ul',
                {},
                ...active.map((sub) =>
                  el(
                    'li',
                    {},
                    thumb(sub.image, sub.title),
                    el('div', {}, el('a', { href: `${subscriptionUrl}?uuid=${encodeURIComponent(sub.uuid)}` }, sub.title), el('p', {}, price(sub)), sub.next_billing_date ? el('small', {}, `Next payment ${date(sub.next_billing_date)}`) : null),
                  ),
                ),
              ),
            )
          : null,
          this.downloadsCard(downloads),
        ),
      ),
    );
  }

  /** The first product with files: its cover, file count and size, and Download (one file) or a link to them all. */
  downloadsCard(downloads) {
    const files = downloads.downloads || [];
    if (!files.length) {
      return null;
    }
    const first = files[0];
    const same = files.filter((file) => (first.product_id ? file.product_id === first.product_id : file.title === first.title));
    const bytes = same.reduce((sum, file) => sum + (/^\d+$/.test(String(file.size)) ? Number(file.size) : 0), 0);
    const all = this.url('downloads-url', '/account/downloads');
    return card(
      { 'data-part': 'downloads' },
      'Downloads',
      el(
        'div',
        { 'data-part': 'product' },
        thumb(first.image, first.product_title || first.title),
        el('div', {}, el('strong', {}, first.product_title || first.title), el('small', {}, [plural(same.length, 'file', 'files'), bytes ? fileSize(bytes) : null].filter(Boolean).join(' · '))),
      ),
      el(
        'p',
        { 'data-part': 'actions' },
        same.length === 1 ? el('a', { href: first.url, class: 'fct-button', 'data-variant': 'secondary', 'data-part': 'download', 'aria-label': `Download ${first.title}` }, 'Download') : linkButton(all, 'View files'),
        downloads.pagination.total > same.length ? el('a', { href: all, 'data-part': 'more' }, 'All downloads') : null,
      ),
    );
  }
}

const ELEMENTS = {
  'fct-account-dashboard': FctAccountDashboard,
  'fct-account-profile': FctAccountProfile,
  'fct-account-addresses': FctAccountAddresses,
  'fct-account-orders': FctAccountOrders,
  'fct-account-order': FctAccountOrder,
  'fct-account-downloads': FctAccountDownloads,
  'fct-account-subscriptions': FctAccountSubscriptions,
  'fct-account-subscription': FctAccountSubscription,
  'fct-account-licenses': FctAccountLicenses,
};

if (typeof customElements !== 'undefined') {
  for (const [name, element] of Object.entries(ELEMENTS)) {
    if (!customElements.get(name)) {
      customElements.define(name, element);
    }
  }
}
