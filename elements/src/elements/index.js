import { $cart, $cartBusy, $cartOpen, addToCart, applyCoupon, loadCart, removeCoupon, removeLine, updateLine } from '../stores/cart.js';
import { termsText } from './terms.js';
/** Analytics loads on the first event, out of the up-front bundle */
const analytics = (send) => import('../analytics.js').then(send).catch(() => null);
import '../image-fallback.js';

/**
 * Framework-free cart web components. Import this module once in a client
 * script; the elements then work on any page:
 *
 *   <fct-add-to-cart variation-id="12"></fct-add-to-cart>
 *   <fct-cart checkout-url="/checkout"></fct-cart>     the drawer
 *   <fct-cart-badge></fct-cart-badge>                  opens the drawer, shows the count
 *   <fct-coupon></fct-coupon>                          coupon form and applied coupons
 *   <button data-fct-cart-open>Cart</button>
 */

const money = (value) =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency: value.currency_code }).format(Number(value.amount));

/** createElement with text and attributes. Text goes in as textContent, never as HTML. */
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (name.startsWith('on')) {
      node.addEventListener(name.slice(2), value);
    } else if (value !== false && value !== null && value !== undefined) {
      node.setAttribute(name, value === true ? '' : String(value));
    }
  }
  node.append(...children.filter((child) => child !== null && child !== undefined));
  return node;
}

/** The product's category and brand, from <ProductInfo> around the button (data-fct-product) */
function productExtras(node) {
  const holder = node.closest('[data-fct-product]');
  try {
    return holder ? JSON.parse(holder.getAttribute('data-fct-product')) || {} : {};
  } catch (error) {
    return {};
  }
}

/** add_to_cart or remove_from_cart for a quantity change of one line */
function trackQuantity(event, line, quantity, extras = {}) {
  if (!line || quantity <= 0) {
    return;
  }
  analytics(({ amount, cartLineItem, sum, track }) =>
    track(event, {
      currency: line.unit_price.currency_code,
      value: sum([amount(line.unit_price) * quantity]),
      items: [cartLineItem(line, quantity, extras)],
    }),
  );
}

const errorText = (error) => {
  const fields = Object.values((error && error.fields) || {});
  return fields.length ? fields.join(' ') : (error && error.message) || 'Something went wrong.';
};

class FctAddToCart extends HTMLElement {
  connectedCallback() {
    if (this.button) {
      return;
    }
    this.button = this.querySelector('button') || this.appendChild(el('button', { type: 'button', class: 'fct-button', 'data-part': 'button' }, 'Add to cart'));
    this.message = this.appendChild(el('span', { role: 'alert', class: 'fct-error', 'data-part': 'error' }));
    this.button.addEventListener('click', () => this.add());
  }

  async add() {
    if (this.button.getAttribute('aria-busy') === 'true') {
      return;
    }
    const variationId = Number(this.getAttribute('variation-id'));
    const quantity = Number(this.getAttribute('quantity') || 1);
    const label = [...this.button.childNodes];
    // Keep the button's width while its text changes
    if (this.button.offsetWidth) {
      this.button.style.minWidth = this.button.offsetWidth + 'px';
    }
    const show = (...content) => this.button.replaceChildren(...content);
    this.message.textContent = '';
    this.button.setAttribute('aria-busy', 'true');
    show(el('span', { class: 'fct-spinner', 'aria-hidden': 'true' }), 'Adding…');
    try {
      await addToCart(variationId, quantity);
      const cart = $cart.get();
      trackQuantity('add_to_cart', cart && cart.lines.find((line) => line.variation_id === variationId), quantity, productExtras(this));
      show('Added');
      this.setAttribute('data-state', 'added');
      $cartOpen.set(true);
      await new Promise((resolve) => setTimeout(resolve, 1500));
    } catch (error) {
      this.message.textContent = errorText(error);
    } finally {
      show(...label);
      this.removeAttribute('data-state');
      this.button.removeAttribute('aria-busy');
      this.button.style.minWidth = '';
    }
  }
}

/**
 * <fct-coupon>: a coupon code form and the cart's applied coupons. The cart
 * drawer has one; put another on a cart or checkout page.
 */
let couponForms = 0;

class FctCoupon extends HTMLElement {
  connectedCallback() {
    if (!this.form) {
      this.input = el('input', {
        name: 'code',
        class: 'fct-input',
        autocomplete: 'off',
        'aria-label': 'Coupon code',
        placeholder: 'Coupon code',
        required: true,
        'data-focus': 'coupon-code',
        'data-part': 'input',
      });
      this.applyButton = el('button', { type: 'submit', class: 'fct-button', 'data-variant': 'secondary', 'data-focus': 'coupon-apply', 'data-part': 'apply' }, 'Apply');
      this.error = el('span', { role: 'alert', class: 'fct-error', 'data-part': 'error' });
      this.form = el(
        'form',
        {
          class: 'fct-coupon',
          'data-part': 'form',
          onsubmit: (event) => {
            event.preventDefault();
            this.apply(this.input.value.trim());
          },
        },
        el('div', { 'data-part': 'row' }, this.input, this.applyButton),
        this.error,
      );
      this.list = el('ul', { class: 'fct-coupons', 'data-part': 'applied' });
      // collapsed: a link opens the form, so a shopper with no code is not invited to look for one
      if (this.hasAttribute('collapsed')) {
        this.form.id = this.form.id || `fct-coupon-form-${++couponForms}`;
        this.form.hidden = true;
        this.toggle = el(
          'button',
          {
            type: 'button',
            class: 'fct-coupon-toggle',
            'data-part': 'toggle',
            'aria-expanded': 'false',
            'aria-controls': this.form.id,
            onclick: () => {
              const open = this.form.hidden;
              this.form.hidden = !open;
              this.toggle.setAttribute('aria-expanded', String(open));
              if (open) {
                this.input.focus();
              }
            },
          },
          this.getAttribute('toggle-label') || 'Have a discount code?',
        );
        this.append(this.toggle, this.form, this.list);
      } else {
        this.append(this.form, this.list);
      }
    }
    if (!this.unsubscribe) {
      this.unsubscribe = $cart.subscribe((cart) => this.renderApplied(cart));
    }
  }

  disconnectedCallback() {
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
  }

  /** Run a coupon change; a refusal shows under the field and keeps the typed code */
  async change(call) {
    this.error.textContent = '';
    this.setAttribute('aria-busy', 'true');
    try {
      await call();
      return true;
    } catch (error) {
      this.error.textContent = errorText(error);
      return false;
    } finally {
      this.removeAttribute('aria-busy');
    }
  }

  async apply(code) {
    if (code && (await this.change(() => applyCoupon(code)))) {
      this.input.value = '';
    }
  }

  renderApplied(cart) {
    const coupons = (cart && cart.coupons) || [];
    this.list.hidden = coupons.length === 0;
    this.list.replaceChildren(
      ...coupons.map((coupon) =>
        el(
          'li',
          { 'data-part': 'coupon' },
          el('span', {}, `${coupon.title} −${money(coupon.discount)}`),
          el(
            'button',
            { type: 'button', 'aria-label': `Remove coupon ${coupon.code}`, 'data-focus': 'coupon-remove-' + coupon.code, 'data-part': 'remove', onclick: () => this.change(() => removeCoupon(coupon.code)) },
            '×',
          ),
        ),
      ),
    );
  }
}

/**
 * <fct-cart-badge>: a button that opens the cart drawer, with the item count.
 * Server-rendered content stays until the cart loads; a button inside with a
 * [data-part="count"] is kept and only its count changes.
 */
class FctCartBadge extends HTMLElement {
  connectedCallback() {
    if (this.unsubscribe) {
      return;
    }
    this.button =
      this.querySelector('button') ||
      this.appendChild(
        el('button', { type: 'button', class: 'fct-cart-badge-button', 'data-part': 'button', 'data-fct-cart-open': true }, el('span', { 'data-part': 'label' }, 'Cart'), ' ', el('span', { 'data-part': 'count' }, '0')),
      );
    this.button.setAttribute('data-fct-cart-open', '');
    this.unsubscribe = $cart.subscribe((cart) => this.render(cart));
    loadCart()
      .catch(() => null)
      .then(() => {
        this.loaded = true;
        this.render($cart.get());
      });
  }

  disconnectedCallback() {
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
  }

  render(cart) {
    // Before the cart loads, keep the count the server rendered
    if (!cart && !this.loaded) {
      return;
    }
    const count = cart ? cart.item_count : 0;
    this.querySelectorAll('[data-part="count"], [data-fct-cart-count]').forEach((node) => {
      node.textContent = String(count);
      node.setAttribute('data-count', String(count));
    });
    this.button.setAttribute('aria-label', `Cart, ${count} ${count === 1 ? 'item' : 'items'}`);
  }
}

class FctCart extends HTMLElement {
  connectedCallback() {
    if (this.dialog) {
      return;
    }
    const close = () => $cartOpen.set(false);
    this.closeButton = el('button', { type: 'button', class: 'fct-cart-close', 'data-part': 'close', 'data-focus': 'close', 'aria-label': 'Close cart', onclick: close }, '×');
    this.body = el('div', { 'data-part': 'body' });
    this.coupon = el('fct-coupon', { 'data-part': 'coupon' });
    this.totalsBox = el('div', { 'data-part': 'summary' });
    this.foot = el(
      'footer',
      { 'data-part': 'foot', hidden: true },
      this.coupon,
      this.totalsBox,
      el('a', { class: 'fct-button', 'data-size': 'lg', 'data-part': 'checkout', href: this.getAttribute('checkout-url') || '/checkout' }, 'Checkout'),
    );
    this.dialog = this.appendChild(
      el(
        'dialog',
        {
          class: 'fct-cart',
          'aria-labelledby': 'fct-cart-title',
          'data-part': 'dialog',
          // A click on the backdrop lands on the dialog itself
          onclick: (event) => event.target === this.dialog && close(),
        },
        el('header', { 'data-part': 'head' }, el('h2', { id: 'fct-cart-title' }, 'Cart'), this.closeButton),
        this.body,
        this.foot,
      ),
    );
    this.dialog.addEventListener('close', () => $cartOpen.set(false));
    this.lineError = '';

    this.unsubscribe = [
      $cart.subscribe(() => this.render()),
      // An empty aria-busy reads as false
      $cartBusy.subscribe((busy) => this.dialog.setAttribute('aria-busy', busy ? 'true' : 'false')),
      $cartOpen.subscribe((open) => {
        if (open && !this.dialog.open) {
          this.dialog.showModal();
          const cart = $cart.get();
          if (cart && cart.lines.length) {
            analytics(({ cartPayload, track }) => track('view_cart', cartPayload(cart)));
          }
        } else if (!open && this.dialog.open) {
          this.dialog.close();
        }
      }),
    ];

    this.openers = (event) => {
      if (event.target instanceof Element && event.target.closest('[data-fct-cart-open]')) {
        $cartOpen.set(true);
      }
    };
    document.addEventListener('click', this.openers);

    loadCart().catch((error) => {
      this.lineError = errorText(error);
      this.render();
    });
  }

  disconnectedCallback() {
    (this.unsubscribe || []).forEach((stop) => stop());
    document.removeEventListener('click', this.openers);
  }

  /** Run a cart change; show its error inline in the drawer. */
  async change(call) {
    this.lineError = '';
    try {
      await call();
      return true;
    } catch (error) {
      this.lineError = errorText(error);
      return false;
    } finally {
      this.render();
    }
  }

  render() {
    // The lines are rebuilt; keep keyboard focus on the same control
    const active = document.activeElement;
    const focusId = active && this.body.contains(active) ? active.getAttribute('data-focus') : null;

    const cart = $cart.get();
    const lines = cart ? cart.lines : [];
    const content = lines.length
      ? el('ul', { class: 'fct-cart-lines', 'data-part': 'lines' }, ...lines.map((line) => this.line(line)))
      : el(
          'div',
          { 'data-part': 'empty' },
          el('p', {}, 'Your cart is empty.'),
          el('button', { type: 'button', class: 'fct-button', 'data-variant': 'secondary', 'data-focus': 'continue', onclick: () => $cartOpen.set(false) }, 'Continue shopping'),
        );
    this.body.replaceChildren(content, el('p', { role: 'alert', class: 'fct-error', 'data-part': 'error' }, this.lineError));

    this.foot.hidden = !lines.length;
    if (cart && lines.length) {
      this.totalsBox.replaceChildren(this.totals(cart));
    }

    if (focusId) {
      const target = [...this.body.querySelectorAll('[data-focus]')].find((node) => node.getAttribute('data-focus') === focusId);
      // The control is gone, e.g. its line was removed
      (target || this.closeButton).focus();
    }
  }

  line(line) {
    const label = line.variant_title && line.variant_title !== line.title ? `${line.title} – ${line.variant_title}` : line.title;
    const setQuantity = async (quantity) => {
      if (await this.change(() => updateLine(line.key, quantity))) {
        trackQuantity(quantity > line.quantity ? 'add_to_cart' : 'remove_from_cart', line, Math.abs(quantity - line.quantity));
      }
    };

    return el(
      'li',
      { 'data-key': line.key, 'data-part': 'line' },
      el('span', { 'data-part': 'media', 'data-fct-frame': true }, line.image ? el('img', { src: line.image, alt: '', width: 72, height: 88, loading: 'lazy' }) : null),
      el(
        'div',
        { 'data-part': 'line-body' },
        el('span', { class: 'fct-line-title', 'data-part': 'line-title' }, label),
        line.subscription ? el('small', { class: 'fct-line-terms', 'data-part': 'line-terms' }, termsText(line.subscription, money)) : null,
        line.in_stock ? null : el('strong', { 'data-part': 'line-stock' }, ' Out of stock'),
        el(
          'div',
          { 'data-part': 'line-actions' },
          el(
            'span',
            { class: 'fct-qty', role: 'group', 'aria-label': `Quantity of ${label}`, 'data-part': 'quantity' },
            el('button', { type: 'button', 'aria-label': 'Decrease quantity', 'data-focus': 'dec-' + line.key, onclick: () => setQuantity(line.quantity - 1) }, '−'),
            el('output', {}, String(line.quantity)),
            el('button', { type: 'button', 'aria-label': 'Increase quantity', 'data-focus': 'inc-' + line.key, onclick: () => setQuantity(line.quantity + 1) }, '+'),
          ),
          el('button', { type: 'button', class: 'fct-remove', 'data-part': 'remove', 'aria-label': `Remove ${label}`, 'data-focus': 'remove-' + line.key, onclick: async () => {
            if (await this.change(() => removeLine(line.key))) {
              trackQuantity('remove_from_cart', line, line.quantity);
            }
          } }, 'Remove'),
        ),
      ),
      // A subscription line shows what it charges now: a trial charges only its setup fee
      el('span', { class: 'fct-line-total', 'data-part': 'line-total' }, money(line.subscription ? line.subscription.first_payment : line.total)),
    );
  }

  /** The subtotal (after a discount); shipping and tax come at checkout, where the address is */
  totals(cart) {
    const discount = Number(cart.totals.discount.amount);
    const rows = [];
    if (discount > 0) {
      rows.push(['Discount', { ...cart.totals.discount, amount: '-' + cart.totals.discount.amount }, 'discount']);
    }
    const subtotal = { ...cart.totals.subtotal, amount: (Number(cart.totals.subtotal.amount) - discount).toFixed(2) };
    rows.push(['Subtotal', subtotal, 'subtotal']);

    return el(
      'div',
      { 'data-part': 'totals-box' },
      el(
        'dl',
        { class: 'fct-totals', 'data-part': 'totals' },
        ...rows.map(([label, value, key]) => el('div', { 'data-part': key === 'subtotal' ? 'grand' : 'row', 'data-row': key }, el('dt', {}, label), el('dd', {}, money(value)))),
      ),
      el('p', { 'data-part': 'totals-note' }, 'Shipping and taxes calculated at checkout'),
    );
  }
}

if (typeof customElements !== 'undefined') {
  if (!customElements.get('fct-add-to-cart')) {
    customElements.define('fct-add-to-cart', FctAddToCart);
  }
  if (!customElements.get('fct-cart')) {
    customElements.define('fct-cart', FctCart);
  }
  if (!customElements.get('fct-coupon')) {
    customElements.define('fct-coupon', FctCoupon);
  }
  if (!customElements.get('fct-cart-badge')) {
    customElements.define('fct-cart-badge', FctCartBadge);
  }
}
