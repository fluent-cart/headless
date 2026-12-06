import { getClient } from '../client.js';
import { amount, receiptLineItem, sum, track } from '../analytics.js';

/**
 * <fct-receipt>: the order receipt, read from ?order=<uuid>&token=<receipt token>
 * in the page URL (the link the checkout and the gateway return send the shopper to).
 *
 *   <fct-receipt></fct-receipt>
 */

const money = (value) =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency: value.currency_code }).format(Number(value.amount));

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value !== false && value !== null && value !== undefined) {
      node.setAttribute(name, value === true ? '' : String(value));
    }
  }
  node.append(...children.filter((child) => child !== null && child !== undefined));
  return node;
}

const SUBSCRIPTION_LABELS = { trialing: 'Trial active', active: 'Subscription active', pending: 'Subscription pending', intended: 'Subscription pending' };

const PAYMENT_LABELS = { paid: 'Paid', pending: 'Pending payment', failed: 'Payment failed', refunded: 'Refunded', partially_refunded: 'Partially refunded' };

/** A pending card payment usually settles within seconds, through the gateway webhook. */
const POLLS = 5;
const POLL_MS = 3000;

const PURCHASES_SENT = 'fct_purchase_sent';

/**
 * purchase, once per order in this browser session: a reload or a second visit
 * to the receipt sends nothing. Only for a paid order, or one that pays later
 * by an offline method (cash on delivery); a pending card payment waits for its poll.
 */
export function trackPurchase(order) {
  const settled = ['paid', 'authorized'].includes(order.payment_status) || (order.payment_status === 'pending' && order.payment_method === 'offline_payment');
  if (!settled) {
    return;
  }
  let sent = [];
  try {
    sent = JSON.parse(sessionStorage.getItem(PURCHASES_SENT) || '[]');
  } catch (error) {
    sent = [];
  }
  if (sent.includes(order.uuid)) {
    return;
  }
  const { total, tax, shipping } = order.totals;
  track('purchase', {
    transaction_id: order.invoice_no || order.uuid,
    currency: total.currency_code,
    // GA4's value leaves out tax and shipping
    value: sum([amount(total), -amount(tax), -amount(shipping)]),
    tax: amount(tax),
    shipping: amount(shipping),
    items: order.lines.map(receiptLineItem),
  });
  try {
    sessionStorage.setItem(PURCHASES_SENT, JSON.stringify([...sent, order.uuid].slice(-20)));
  } catch (error) {
    // Storage off: a reload may send it again
  }
}

/** The heading for a receipt's payment status. */
export function paymentLabel(status) {
  return PAYMENT_LABELS[status] || String(status || '').replace(/_/g, ' ');
}

class FctReceipt extends HTMLElement {
  connectedCallback() {
    if (this.started) {
      return;
    }
    this.started = true;
    const params = new URLSearchParams(location.search);
    this.load(params.get('order') || '', params.get('token') || '', POLLS);
  }

  async load(orderUuid, token, polls) {
    if (!orderUuid || !token) {
      const accountUrl = this.getAttribute('account-url') || '/account/orders';
      const shopUrl = this.getAttribute('continue-url') || '/products';
      this.replaceChildren(
        el(
          'div',
          { 'data-part': 'empty' },
          el('h2', {}, 'We could not open this receipt'),
          el('p', { role: 'alert' }, 'This receipt link is not complete. Your orders are in your account.'),
          el(
            'div',
            { 'data-part': 'actions' },
            el('a', { class: 'fct-button', href: accountUrl }, 'Go to your account'),
            el('a', { class: 'fct-button', 'data-variant': 'secondary', href: shopUrl }, 'Continue shopping'),
          ),
        ),
      );
      return;
    }
    try {
      const { order } = await getClient().store.checkout.receipt(orderUuid, token);
      this.render(order);
      trackPurchase(order);
      if (order.payment_status === 'pending' && order.payment_method !== 'offline_payment' && polls > 0) {
        setTimeout(() => this.load(orderUuid, token, polls - 1), POLL_MS);
      }
    } catch (error) {
      this.replaceChildren(el('p', { role: 'alert' }, error && error.code === 'order_not_found' ? 'No order matches this link.' : (error && error.message) || 'The receipt could not load.'));
    }
  }

  render(order) {
    const totals = [
      ['Subtotal', order.totals.subtotal],
      Number(order.totals.discount.amount) > 0 ? ['Discount', { ...order.totals.discount, amount: '-' + order.totals.discount.amount }] : null,
      Number(order.totals.shipping.amount) > 0 ? ['Shipping', order.totals.shipping] : null,
      ['Tax', order.totals.tax],
      ['Total', order.totals.total],
    ].filter(Boolean);

    const downloads = order.downloads.length
      ? el(
          'section',
          { class: 'fct-receipt-downloads', 'data-part': 'downloads' },
          el('h3', {}, 'Downloads'),
          ...order.downloads.map((group) =>
            el('div', {}, el('h4', {}, group.title), el('ul', {}, ...group.files.map((file) => el('li', {}, el('a', { href: file.url }, file.title), file.size ? ` (${file.size})` : null)))),
          ),
        )
      : null;

    const subscriptions = (order.subscriptions || []).length
      ? el(
          'section',
          { class: 'fct-receipt-subscriptions', 'data-part': 'subscriptions' },
          el('h3', {}, 'Subscription'),
          ...order.subscriptions.map((sub) =>
            el(
              'p',
              { 'data-status': sub.status },
              el('strong', {}, SUBSCRIPTION_LABELS[sub.status] || sub.status.replace(/_/g, ' ')),
              ` · ${sub.item_name} · ${money(sub.recurring_amount)} ${sub.interval.replace(/_/g, ' ')}`,
              sub.next_billing_date ? ` · next payment ${new Date(sub.next_billing_date).toLocaleDateString()}` : null,
            ),
          ),
        )
      : null;

    const paid = order.payment_status === 'paid';
    const accountUrl = this.getAttribute('account-url');
    // Optional parts (subscriptions, downloads, the account link) may be null: replaceChildren() would print "null"
    const show = (...children) => this.replaceChildren(...children.filter((child) => child !== null && child !== undefined && child !== false));
    show(
      el(
        'header',
        { 'data-part': 'head' },
        el('span', { 'data-part': 'mark', 'data-status': order.payment_status, 'aria-hidden': 'true' }, paid ? '✓' : '…'),
        el('h2', { class: 'fct-receipt-status', 'data-status': order.payment_status }, paymentLabel(order.payment_status)),
        el('p', { 'data-part': 'meta' }, `Order #${order.invoice_no || order.uuid}`, order.payment_title ? ` · ${order.payment_title}` : null),
      ),
      el(
        'section',
        { 'data-part': 'panel' },
        el(
          'ul',
          { class: 'fct-checkout-lines', 'data-part': 'lines' },
          ...order.lines.map((line) =>
            el(
              'li',
              { 'data-part': 'line' },
              el('span', { 'data-part': 'line-title' }, `${line.title}${line.variation_title && line.variation_title !== line.title ? ' – ' + line.variation_title : ''} × ${line.quantity}`),
              el('span', { 'data-part': 'line-total' }, money(line.total)),
            ),
          ),
        ),
        el('dl', { class: 'fct-totals', 'data-part': 'totals' }, ...totals.map(([label, value]) => el('div', { 'data-part': label === 'Total' ? 'grand' : 'row' }, el('dt', {}, label), el('dd', {}, money(value))))),
      ),
      subscriptions,
      downloads,
      accountUrl ? el('p', { 'data-part': 'account' }, 'See this order and your downloads any time in ', el('a', { href: accountUrl }, 'your account'), '.') : null,
    );
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('fct-receipt')) {
  customElements.define('fct-receipt', FctReceipt);
}
