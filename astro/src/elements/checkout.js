import { fieldApplies } from '@fluent-cart/storefront';
import { getClient } from '../client.js';
import { $cart, loadCart } from '../stores/cart.js';
import { intervalUnit, termsText } from './terms.js';
/**
 * Analytics loads on the first event, out of the up-front bundle: no checkout
 * event must go out before the next paint. The cart is read now, when it happened.
 */
const trackCart = (event, cart, extra) =>
  cart && cart.lines.length && import('../analytics.js').then(({ cartPayload, track }) => track(event, cartPayload(cart, extra))).catch(() => null);

/**
 * <fct-checkout>: the store's checkout form, built from GET checkout/manifest.
 * Each customer field saves on change (PATCH cart/customer); shipping rates
 * and totals follow. The payment step lists the store's gateways and places
 * the order on Pay; a gateway that cannot pay here opens the WordPress
 * checkout. When the store takes every payment on WordPress (checkout_mode
 * "hosted"), the button is "Continue to payment" and hands the cart over.
 *
 *   <fct-checkout receipt-url="/receipt"></fct-checkout>
 *
 * preload-gateway="stripe" starts fetching Stripe.js at once, for a store whose
 * first payment method is Stripe (CheckoutForm sets it from the build-time store info).
 *
 * `element.checkoutValues()` returns the fields that go with the order
 * (terms, captcha token).
 *
 * With FluentCart Pro, a signed-in customer's saved cards are listed first in
 * the payment step (manifest entry saved_payment_method), and order bumps show
 * as checkboxes (manifest entries offer) that add or remove the offer at once.
 *
 * Parts: put any of these inside <fct-checkout> to place or reorder its sections.
 * The ones left out are added at the end, in this order. With none, the element
 * renders as one form, as before.
 *
 *   <fct-checkout receipt-url="/receipt">
 *     <fct-checkout-contact></fct-checkout-contact>     contact fields
 *     <fct-checkout-address></fct-checkout-address>     billing, business and shipping address
 *     <fct-checkout-shipping></fct-checkout-shipping>   shipping rates, order notes
 *     <fct-order-bump></fct-order-bump>                 offers
 *     <fct-checkout-payment></fct-checkout-payment>     gateways, terms, Pay
 *     <fct-order-summary></fct-order-summary>           lines and totals (also works alone)
 *   </fct-checkout>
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

const SECTION_TITLES = {
  contact: 'Contact',
  billing_address: 'Billing address',
  business: 'Business details',
  shipping_address: 'Shipping address',
  order: 'Order notes',
  terms: 'Terms',
  captcha: 'Security check',
  offers: 'Add to your order',
};

/** Part elements, in the order a missing one is added */
const PARTS = {
  contact: 'fct-checkout-contact',
  address: 'fct-checkout-address',
  shipping: 'fct-checkout-shipping',
  bump: 'fct-order-bump',
  payment: 'fct-checkout-payment',
  summary: 'fct-order-summary',
};

/** The part each manifest section renders in; any other section goes in the address part */
const SECTION_PARTS = {
  contact: 'contact',
  billing_address: 'address',
  business: 'address',
  shipping_address: 'address',
  offers: 'bump',
  // After the shipping methods: nothing sits between the payment fields and Pay
  order: 'shipping',
  terms: 'payment',
  captcha: 'payment',
};

/** Autofill tokens by field name, for a manifest entry that sends none */
const AUTOCOMPLETE = {
  full_name: 'name',
  first_name: 'given-name',
  last_name: 'family-name',
  email: 'email',
  phone: 'tel',
  address_1: 'address-line1',
  address_2: 'address-line2',
  city: 'address-level2',
  state: 'address-level1',
  postcode: 'postal-code',
  zip: 'postal-code',
  country: 'country',
  company_name: 'organization',
};

/** "billing_city" → "billing address-level2": the section prefix tells the browser which address */
function autocompleteFor(field) {
  if (field.autocomplete) {
    return field.autocomplete;
  }
  const match = /^(billing|shipping)_(.+)$/.exec(field.key);
  const token = AUTOCOMPLETE[match ? match[2] : field.key];
  if (!token) {
    return 'on';
  }
  return match && !['email', 'tel', 'name', 'given-name', 'family-name'].includes(token) ? `${match[1]} ${token}` : token;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The one line under Pay when fields need the shopper's attention; the fields say what */
export const CHECK_FIELDS = 'Check the highlighted fields.';

/** The message for a value the shopper left wrong, checked when they leave the field */
function invalidMessage(field, value) {
  if (field.type === 'captcha' || field.type === 'offer') {
    return '';
  }
  if (field.required && (value === '' || (field.type === 'checkbox' && value !== 'yes'))) {
    return field.type === 'checkbox' ? 'Please tick this box to continue.' : `Enter your ${field.label.toLowerCase()}.`;
  }
  if (field.type === 'email' && value !== '' && !EMAIL.test(value)) {
    return 'Enter a valid email address.';
  }
  return '';
}

/** Layout presets: classic (form beside the summary) and split (a summary panel beside the form) */
const LAYOUTS = ['classic', 'split'];

/** Section titles that read better in a layout preset, by layout */
const LAYOUT_TITLES = {
  classic: { contact: 'Contact', business: 'Business details' },
  split: { contact: 'Contact information', billing_address: 'Billing details' },
};

/**
 * Resolves when a mounted card form stops changing height (Stripe animates its own
 * box down to the fields after it reports ready), or after 1.5s.
 */
function settled(container) {
  const box = () => (container.firstElementChild ? container.firstElementChild.getBoundingClientRect().height : 0);
  if (typeof requestAnimationFrame === 'undefined' || !container.firstElementChild) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const started = performance.now();
    let last = -1;
    let steady = 0;
    const frame = () => {
      const height = box();
      steady = height === last ? steady + 1 : 0;
      last = height;
      if (steady >= 5 || performance.now() - started > 1500) {
        resolve();
      } else {
        requestAnimationFrame(frame);
      }
    };
    requestAnimationFrame(frame);
  });
}

/**
 * After the card form settles: no fixed height and no clip (theme.css ties both to
 * data-loading), so errors, 3DS notices and fields Stripe adds on input stay
 * visible. A minimum of its settled height keeps anything under it in place.
 */
export function releaseCardBox(container) {
  if (!container.removeAttribute || !container.getBoundingClientRect) {
    return;
  }
  container.style.minHeight = `${container.getBoundingClientRect().height}px`;
  container.removeAttribute('data-loading');
}

/** How payment methods show: logo cards, or radio rows */
const PAYMENT_VIEWS = ['logo', 'radio'];

/** Field label styles, the same values as the WordPress checkout's */
const LABEL_STYLES = ['grouped', 'docked', 'floating', 'placeholder'];

/** Manifest entries that are not form inputs: the payment step and the offer routes handle them */
const NOT_SUBMITTED = ['saved_payment_method', 'offer'];

const SAVED_CARD = 'fct_saved_card';

/** Fields whose change can change the manifest: state options, VAT state, conditions */
export const RELOADS_MANIFEST = /^(billing_country|shipping_country|ship_to_different|is_business|tax_id)$/;

const TURNSTILE_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

/**
 * Client steps by gateway slug. Each is imported only when the shopper picks it,
 * so a page that never shows card payment never loads Stripe.js, the PayPal SDK, Paddle.js or Accept.js.
 * `mount` returns { submit, confirm, update, destroy }; `confirmBody` turns its
 * confirm result into the body of POST checkout/{order}/confirm. PayPal has no
 * confirmBody: its own buttons place and confirm the order (mountPayPal).
 * `chargesOnConfirm`: the server charges in confirm, so a refused confirm is a failed payment.
 */
const PAYMENT_ADAPTERS = {
  stripe: {
    mount: async (container, gateway, total, host) =>
      (await import('@fluent-cart/storefront/stripe')).mountStripe(container, {
        publishableKey: gateway.client.publishable_key,
        total,
        elements: gateway.client.elements,
        appearance: host.stripeAppearance(),
        // Our form has the billing address: no second Country field in the card form
        collectAddress: false,
      }),
    confirmBody: (result, client) => ({ [client.intent_type === 'setup' ? 'setup_intent' : 'payment_intent']: result.intentId }),
  },
  paypal: {
    mount: async (container, gateway, total, host) => host.mountPayPal(await import('@fluent-cart/storefront/paypal'), container, gateway),
  },
  paddle: {
    mount: async (container) => (await import('@fluent-cart/storefront/paddle')).mountPaddle(container),
    confirmBody: (result) => ({ transaction_id: result.transactionId }),
  },
  authorize_dot_net: {
    mount: async (container, gateway) => (await import('@fluent-cart/storefront/authorizenet')).mountAuthorizeNet(container, { client: gateway.client }),
    confirmBody: (result) => ({ data_descriptor: result.dataDescriptor, data_value: result.dataValue }),
    chargesOnConfirm: true,
  },
  // The server charges the saved card; Stripe.js loads only when the bank asks for 3DS
  [SAVED_CARD]: {
    mount: async () => ({
      submit: async () => null,
      confirm: async (client) => (await import('@fluent-cart/storefront/stripe')).authenticateStripe(client),
      update() {},
      destroy() {},
    }),
    confirmBody: (result) => ({ payment_intent: result.intentId }),
  },
};

/**
 * The address parts both sides have. With the delivery model, the main box holds
 * shipping_*; while billing = delivery, each edit goes to billing_* too.
 */
const ADDRESS_PARTS = ['full_name', 'country', 'address_1', 'address_2', 'city', 'state', 'postcode'];
const BILLING_ADDRESS = new RegExp(`^billing_(${ADDRESS_PARTS.join('|')})$`);
const SHIPPING_ADDRESS = new RegExp(`^shipping_(${ADDRESS_PARTS.join('|')})$`);
const DIFFERENT_BILLING = 'Use a different billing address';

/** Fields a wallet sheet (Apple Pay, Google Pay, Link) fills: another required field rules express checkout out */
const WALLET_FILLS = /^(billing|shipping)_(email|full_name|first_name|last_name|phone|address_1|address_2|city|state|postcode|zip|country)$|^(agree_terms|ship_to_different|order_note)$/;

/** This browser's last express answer: '1' it showed wallets, '0' none */
export const EXPRESS_SEEN = 'fct_express_wallets';

/** Gateways whose own buttons place the order: the Pay button hides while one is picked */
const OWN_BUTTONS = ['paypal'];

/** Nothing to pay now or later. A free trial still collects the payment method for the renewals. */
const isFree = (cart) =>
  !!cart && Number(cart.totals.total.amount) <= 0 && !cart.lines.some((line) => line.subscription && Number(line.subscription.recurring_amount.amount) > 0);

const dueNow = (cart) => !!cart && Number(cart.totals.total.amount) > 0;

/** "Visa •••• 4242", or the account email of a PayPal or Link entry */
function savedMethodLabel(method) {
  if (method.last4) {
    const brand = method.brand ? method.brand.charAt(0).toUpperCase() + method.brand.slice(1) : 'Card';
    return `${brand} •••• ${method.last4}` + (method.is_default ? ' (default)' : '');
  }
  return (method.email || (method.gateway === 'paypal' ? 'PayPal account' : 'Saved payment method')) + (method.is_default ? ' (default)' : '');
}

/** Summary rows of a cart: [label, money, key] */
function totalRows(cart) {
  const rows = [['Subtotal', cart.totals.subtotal, 'subtotal']];
  if (Number(cart.totals.discount.amount) > 0) {
    rows.push(['Discount', { ...cart.totals.discount, amount: '-' + cart.totals.discount.amount }, 'discount']);
  }
  if (cart.requires_shipping) {
    rows.push(['Shipping', cart.totals.shipping, 'shipping']);
  }
  rows.push([cart.reverse_charge ? 'Tax (reverse charge)' : 'Tax', cart.totals.tax, 'tax']);
  if (Number(cart.totals.fees.amount) > 0) {
    rows.push(['Fees', cart.totals.fees, 'fees']);
  }
  rows.push(['Total', cart.totals.total, 'total']);
  return rows;
}

/** The offer price, with the price before the discount when there is one */
function offerPrice(config) {
  return config.original_price ? `${money(config.price)} (was ${money(config.original_price)})` : money(config.price);
}

class FctCheckout extends HTMLElement {
  /** Customer saves in flight or queued, by key */
  pending = {};

  saving = Promise.resolve();

  connectedCallback() {
    if (this.form) {
      return;
    }
    this.values = {};
    this.controls = {};
    const found = Object.fromEntries(Object.entries(PARTS).map(([name, tag]) => [name, this.querySelector(tag)]));
    if (Object.values(found).some(Boolean)) {
      this.mountParts(found);
    } else {
      this.form = this.appendChild(el('form', { class: this.formClass(), novalidate: true, onsubmit: (event) => event.preventDefault() }));
      this.ratesBox = this.appendChild(el('section', { class: 'fct-shipping-rates', 'aria-labelledby': 'fct-rates-title', hidden: true }));
      this.totalsBox = this.appendChild(el('section', { class: 'fct-checkout-totals', 'aria-live': 'polite' }));
      this.paymentBox = this.appendChild(el('section', { class: 'fct-payment', 'aria-labelledby': 'fct-payment-title', hidden: true }));
      this.payButton = this.appendChild(el('button', { type: 'button', class: 'fct-pay', hidden: true, onclick: () => this.pay() }, 'Pay'));
      this.status = this.appendChild(el('p', { role: 'alert', class: 'fct-error' }));
    }

    this.unsubscribe = $cart.subscribe((cart) => this.onCart(cart));
    // Until the first full render: theme.css keeps the space, so nothing shifts when it arrives
    this.setAttribute('data-loading', '');
    this.start();
    // Stripe is the first method: fetch Stripe.js beside the API calls just started.
    // Only fetch (running it would hold the main thread), and not from the HTML head,
    // where on a slow line it takes the bandwidth this page's own scripts need
    if (this.getAttribute('preload-gateway') === 'stripe') {
      // The Stripe adapter chunk holds the URL, so the up-front scripts name no gateway script
      import('@fluent-cart/storefront/stripe').then((stripe) => stripe.preloadStripeJs()).catch(() => null);
    }
  }

  /**
   * How fields show their name: grouped (the default: fields in one bordered box
   * per section, the name as placeholder), or as on the WordPress checkout: docked
   * (above the field), floating (inside it, moving up on a value) or placeholder.
   * Every field keeps a real <label> in all four.
   */
  get labelStyle() {
    const style = this.getAttribute('label-style');
    if (LABEL_STYLES.includes(style)) {
      return style;
    }
    return 'grouped';
  }

  /**
   * layout="classic" (the default) or "split". The page lays the parts out; the
   * layout sets defaults: section titles and email first in Contact.
   */
  get layout() {
    const layout = this.getAttribute('layout');
    return LAYOUTS.includes(layout) ? layout : 'classic';
  }

  /** payment-view, else the store's setting from the manifest, else logo */
  get paymentView() {
    const view = this.getAttribute('payment-view');
    if (PAYMENT_VIEWS.includes(view)) {
      return view;
    }
    return this.manifest && this.manifest.checkout_method_style === 'radio' ? 'radio' : 'logo';
  }

  /**
   * Stripe's Payment Element runs in an iframe, out of reach of theme.css: give it
   * the page's --fct-* values through Stripe's Appearance API.
   */
  stripeAppearance() {
    const style = getComputedStyle(this);
    const token = (name, fallback) => style.getPropertyValue('--fct-' + name).trim() || fallback;
    const border = token('border', '#d6dae1');
    const accent = token('accent', '#253241');
    return {
      theme: 'stripe',
      variables: {
        colorPrimary: accent,
        colorBackground: token('surface', '#ffffff'),
        colorText: token('text', '#2f3448'),
        colorTextSecondary: token('text-muted', '#565865'),
        colorDanger: token('danger', '#f04438'),
        fontFamily: token('font', 'system-ui, sans-serif'),
        borderRadius: token('radius', '8px'),
        spacingUnit: '4px',
      },
      rules: {
        '.Input': { border: `1px solid ${border}`, boxShadow: 'none', padding: '12px' },
        '.Input:focus': { borderColor: accent, boxShadow: `0 0 0 3px color-mix(in srgb, ${accent} 18%, transparent)` },
        '.Label': { fontSize: '13px', fontWeight: '500' },
        '.Tab': { border: `1px solid ${border}`, boxShadow: 'none' },
        '.Tab--selected': { borderColor: accent, boxShadow: `inset 0 0 0 1px ${accent}` },
      },
    };
  }

  formClass() {
    return `fct-checkout fct-field-labels-${this.labelStyle}`;
  }

  /** Each section goes into its part element; a missing part is added at the end. */
  mountParts(found) {
    const form = () => el('form', { class: this.formClass(), novalidate: true, onsubmit: (event) => event.preventDefault() });
    this.parts = {};
    for (const [name, tag] of Object.entries(PARTS)) {
      this.parts[name] = found[name] || this.appendChild(document.createElement(tag));
    }
    this.partForms = { contact: form(), address: form(), shipping: form(), bump: form(), payment: form() };
    this.parts.contact.append(this.partForms.contact);
    this.parts.address.append(this.partForms.address);
    this.parts.bump.append(this.partForms.bump);
    this.form = this.partForms.contact;
    this.ratesBox = this.parts.shipping.appendChild(el('section', { class: 'fct-shipping-rates', 'aria-labelledby': 'fct-rates-title', hidden: true }));
    // Order notes, after the methods
    this.parts.shipping.append(this.partForms.shipping);
    // <fct-order-summary> draws the lines and totals itself
    this.totalsBox = el('section');
    this.paymentBox = this.parts.payment.appendChild(el('section', { class: 'fct-payment', 'aria-labelledby': 'fct-payment-title', hidden: true }));
    // An optional <fct-checkout-pay> takes terms, the captcha and Pay, e.g. after the billing details
    const payPart = this.querySelector('fct-checkout-pay') || this.parts.payment;
    payPart.append(this.partForms.payment);
    this.payButton = payPart.appendChild(el('button', { type: 'button', class: 'fct-pay', hidden: true, onclick: () => this.pay() }, 'Pay'));
    this.status = payPart.appendChild(el('p', { role: 'alert', class: 'fct-error' }));
    this.renderSignIn();
  }

  /** "Have an account? Sign in" beside the email, from sign-in-url, for a shopper not signed in */
  renderSignIn() {
    const url = this.getAttribute('sign-in-url');
    if (!url || getClient().auth.customer()) {
      return;
    }
    this.parts.contact.prepend(el('p', { 'data-part': 'sign-in' }, 'Have an account? ', el('a', { href: url }, 'Sign in')));
  }

  /** Whether a node is one of the checkout's field inputs */
  fieldsContain(node) {
    return this.partForms ? Object.values(this.partForms).some((form) => form.contains(node)) : this.form.contains(node);
  }

  onCart(cart) {
    this.renderTotals(cart);
    this.updatePayLabel(cart);
    if (!cart || !this.gateways) {
      return;
    }
    // A subscription's due-now total crossing zero changes its gateways: Stripe needs a setup or a payment Element
    if (cart.lines.some((line) => line.subscription) && dueNow(cart) !== this.gatewaysDue) {
      this.gatewaysDue = dueNow(cart);
      return this.loadManifest().catch((error) => {
        this.status.textContent = (error && error.message) || 'The checkout could not load.';
      });
    }
    this.syncPayment(cart);
  }

  syncPayment(cart) {
    if (this.express) {
      if (isFree(cart)) {
        this.removeExpress();
      } else {
        this.express.update(cart.totals.total);
      }
    }
    if (isFree(cart) !== this.shownFree) {
      this.renderPayment();
    } else if (this.payment && !isFree(cart)) {
      this.payment.update(cart.totals.total);
    }
  }

  /** The manifest's gateway list depends on the cart; a changed list mounts the payment form again. */
  applyGateways(gateways) {
    this.gatewaysDue = dueNow($cart.get());
    if (JSON.stringify(gateways) === JSON.stringify(this.gateways)) {
      this.syncPayment($cart.get());
      return;
    }
    this.gateways = gateways;
    this.renderPayment();
  }

  disconnectedCallback() {
    if (this.unsubscribe) {
      this.unsubscribe();
    }
    this.removeExpress();
  }

  /**
   * Cart, manifest and shipping rates load in one round trip, then the form renders
   * once. The rates are asked for every cart and used only when it ships.
   */
  async start() {
    const client = getClient();
    const later = (call) => Promise.resolve().then(call);
    try {
      // No cart token: no cart, and nothing to ask the store
      if (!client.tokenStore.get('cart_token')) {
        this.setAttribute('data-empty', '');
        this.form.replaceChildren(el('p', {}, 'Your cart is empty.'));
        return;
      }
      const [cart, manifest, rates] = await Promise.allSettled([
        loadCart(),
        later(() => client.store.checkout.manifest()),
        later(() => client.store.checkout.shippingRates()),
      ]);
      if (cart.status === 'rejected') {
        throw cart.reason;
      }
      if (!cart.value || !cart.value.lines.length) {
        this.setAttribute('data-empty', '');
        this.form.replaceChildren(el('p', {}, 'Your cart is empty.'));
        return;
      }
      if (manifest.status === 'rejected') {
        throw manifest.reason;
      }
      this.applyManifest(manifest.value);
      if (!this.manifest.requires_shipping) {
        this.ratesBox.hidden = true;
      } else if (rates.status === 'rejected') {
        throw rates.reason;
      } else {
        this.renderRates(rates.value);
      }
      this.presetCountry();
      // Before the first paint, so a row that will hold wallet buttons is there from the start
      this.prepareExpress();
      // Shown before the payment step renders: a card form (Stripe) measures its box when it mounts,
      // and a hidden box measures 0. Same task, so the form and the payment step still paint together
      this.removeAttribute('data-loading');
      await this.loadGateways();
      this.trackBegin();
      this.mountExpress();
    } catch (error) {
      this.status.textContent = (error && error.message) || 'The checkout could not load.';
    } finally {
      this.removeAttribute('data-loading');
    }
  }

  /**
   * Gateways with storefront_support "hosted" pay on the WordPress checkout through a hand-off.
   * The manifest lists the ones this cart can use: a subscription leaves out those that cannot bill it.
   */
  async loadGateways() {
    const mode = this.manifest && this.manifest.checkout_mode;
    // An add-on older than checkout_mode in the manifest: ask GET store
    const info = mode && this.manifest.gateways ? null : await getClient().store.info();
    this.hostedMode = (mode || info.checkout_mode) === 'hosted';
    this.gateways = this.manifest && this.manifest.gateways ? this.manifest.gateways : info.gateways;
    this.gatewaysDue = dueNow($cart.get());
    this.renderPayment();
  }

  renderPayment() {
    const cart = $cart.get();
    this.shownFree = isFree(cart);
    this.shownSaved = this.savedKey();
    if (this.payment) {
      this.payment.destroy();
      this.payment = null;
    }
    this.paymentBox.hidden = false;
    this.payButton.hidden = false;
    const title = el('h3', { id: 'fct-payment-title' }, 'Payment');
    this.updatePayLabel(cart);

    if (this.hostedMode) {
      this.method = '';
      this.paymentBox.replaceChildren(title, el('p', {}, "You pay on the store's checkout page."));
      return;
    }
    if (isFree(cart)) {
      this.method = '';
      this.paymentBox.replaceChildren(title, el('p', {}, 'No payment is needed for this order.'));
      return;
    }
    if (!this.gateways.length) {
      this.payButton.hidden = true;
      this.paymentBox.replaceChildren(title, el('p', {}, 'No payment method is available on this site.'));
      return;
    }

    this.paymentForm = el('div', { class: 'fct-payment-form' });
    const saved = this.savedMethods();
    const gateways = this.gateways.filter((gateway) => gateway.slug !== SAVED_CARD);
    // A new list keeps the shopper's choice while it is still there; else the default saved card first, as the theme checkout does
    const keptSaved = saved && this.savedMethodId ? saved.config.methods.find((method) => method.id === this.savedMethodId) : null;
    const keptGateway = this.savedMethodId ? null : gateways.find((gateway) => gateway.slug === this.method);
    const savedChoice = keptSaved || (!keptGateway && saved ? saved.config.methods.find((method) => method.id === saved.value) : null) || null;
    const chosen = savedChoice ? null : keptGateway || gateways[0] || null;
    const savedOptions = saved
      ? saved.config.methods.map((method) => {
          const id = 'fct-saved-' + method.id;
          return el(
            'div',
            { class: 'fct-gateway fct-saved-method' },
            el('input', { type: 'radio', name: 'fct_payment_method', id, value: method.id, checked: method === savedChoice, onchange: () => this.selectSaved(saved, method) }),
            el('label', { for: id }, el('span', { 'data-part': 'name' }, savedMethodLabel(method))),
          );
        })
      : [];
    const options = gateways.map((gateway) => {
      const id = 'fct-gateway-' + gateway.slug;
      return el(
        'div',
        { class: 'fct-gateway' },
        el('input', { type: 'radio', name: 'fct_payment_method', id, value: gateway.slug, checked: gateway === chosen, onchange: () => this.selectGateway(gateway) }),
        el(
          'label',
          { for: id },
          gateway.logo ? el('img', { src: gateway.logo, alt: '', 'data-part': 'logo', height: 24, loading: 'lazy' }) : null,
          el('span', { 'data-part': 'name' }, gateway.title),
        ),
        gateway.storefront_support === 'hosted' ? el('small', {}, " Opens the store's checkout page.") : null,
      );
    });
    this.paymentBox.replaceChildren(
      title,
      el('div', { role: 'radiogroup', 'aria-labelledby': 'fct-payment-title', class: `fct-payment-methods fct-payment-view-${this.paymentView}` }, ...savedOptions, ...options),
      this.paymentForm,
    );

    if (savedChoice) {
      this.selectSaved(saved, savedChoice);
      return;
    }
    if (!chosen) {
      this.payButton.hidden = true;
      return;
    }
    this.selectGateway(chosen);
  }

  /** "Pay $65.00" with the amount due now; "Continue to payment" when WordPress takes the payment */
  updatePayLabel(cart) {
    if (this.hostedMode) {
      this.payButton.textContent = 'Continue to payment';
    } else {
      this.payButton.textContent = dueNow(cart) ? `Pay ${money(cart.totals.total)}` : 'Pay';
    }
  }

  /** The saved card ids the payment options show, to redraw them when the manifest changes them. */
  savedKey() {
    const saved = this.savedMethods();
    return saved ? saved.config.methods.map((method) => method.id).join() : '';
  }

  /** The saved_payment_method manifest entry, when the signed-in customer has saved cards. */
  savedMethods() {
    const entry = this.manifest && this.manifest.fields.find((field) => field.type === 'saved_payment_method');
    return entry && entry.config && entry.config.methods && entry.config.methods.length ? entry : null;
  }

  selectSaved(entry, method) {
    return this.selectGateway({ slug: entry.config.payment_method, title: entry.label, storefront_support: 'onsite', client: {} }, method.id);
  }

  /** @param savedMethodId a saved card's id when the gateway is the saved card one */
  async selectGateway(gateway, savedMethodId = null) {
    this.method = gateway.slug;
    this.savedMethodId = savedMethodId;
    if (this.payment) {
      this.payment.destroy();
      this.payment = null;
    }
    this.paymentForm.replaceChildren();
    this.payButton.hidden = OWN_BUTTONS.includes(gateway.slug);

    const adapter = PAYMENT_ADAPTERS[gateway.slug];
    // A hand-off gateway pays on the WordPress checkout, and Stripe hosted mode and Mollie on the gateway's page: nothing to mount here
    if (!adapter || gateway.storefront_support === 'hosted' || gateway.client.checkout_mode === 'hosted') {
      return;
    }

    const selected = gateway.slug;
    this.payButton.disabled = true;
    try {
      // data-gateway lets theme.css reserve the form's height before its iframe loads
      // data-loading holds the reserved height until the form is drawn: Stripe's loader is taller
      const container = this.paymentForm.appendChild(el('div', { class: 'fct-payment-element', 'data-gateway': gateway.slug, 'data-loading': true }));
      const payment = await adapter.mount(container, gateway, $cart.get().totals.total, this);
      settled(container).then(() => releaseCardBox(container));
      if (this.method === selected) {
        this.payment = payment;
      } else {
        payment.destroy();
      }
    } catch (error) {
      this.status.textContent = (error && error.message) || 'The payment form could not load.';
    } finally {
      this.payButton.disabled = false;
    }
  }

  /** begin_checkout, once per page */
  trackBegin() {
    const cart = $cart.get();
    if (this.begun || !cart || !cart.lines.length) {
      return;
    }
    this.begun = true;
    const coupon = (cart.coupons || []).map((item) => item.code).join(',');
    trackCart('begin_checkout', cart, coupon ? { coupon } : {});
  }

  /** add_payment_info: the shopper submits a payment method (Pay, or a wallet sheet) */
  trackPayment(paymentType) {
    return trackCart('add_payment_info', $cart.get(), { payment_type: paymentType });
  }

  /** Place the order and run its payment session. */
  async pay() {
    if (this.paying) {
      return;
    }
    this.paying = true;
    this.payButton.disabled = true;
    this.status.textContent = '';

    try {
      if (this.hostedMode) {
        // The hand-off copies the saved cart, so the last field save must land first
        await this.saving;
        const handoff = await getClient().store.cart.handoff();
        return this.navigate(handoff.url);
      }

      // Our fields and the card form are checked in one pass, and all of them are marked
      const fieldsValid = this.validateAll();
      const cardInvalid = this.payment ? await this.payment.submit() : null;
      if (!fieldsValid || cardInvalid) {
        this.status.textContent = CHECK_FIELDS;
        if (!fieldsValid) {
          this.focusFirstError();
        }
        return;
      }

      this.trackPayment(this.savedMethodId ? 'saved_card' : this.method);
      const placed = await this.placeOrder();

      await this.runSession(placed);
    } catch (error) {
      this.resetTurnstile();
      this.showPayError(error);
    } finally {
      this.paying = false;
      this.payButton.disabled = false;
    }
  }

  async placeOrder(method = this.method, savedMethodId = this.savedMethodId) {
    // The order is placed from the saved cart, so the last field save must land first
    await this.saving;
    return getClient().store.checkout.place({
      payment_method: method || undefined,
      payment_data: method && savedMethodId ? { saved_payment_method_id: savedMethodId } : undefined,
      fields: this.checkoutValues(),
      expected_total: $cart.get().totals.total,
    });
  }

  /**
   * PayPal Buttons (see checkout-paypal.js). Their code loads on first use, out
   * of the up-front checkout bundle: only a shopper who picks PayPal needs it.
   */
  async mountPayPal(adapter, container, gateway) {
    const { mountPayPal } = await import('./checkout-paypal.js');
    return mountPayPal(this, adapter, container, gateway);
  }

  async runSession(placed, payment = this.payment) {
    const session = placed.payment_session;
    const receipt = this.receiptUrl(placed);

    if (session.type === 'complete') {
      getClient().store.cart.forget();
      return this.navigate(receipt);
    }
    // hosted_checkout keeps the cart: the WordPress checkout pays it, and Back still finds it
    if (session.type === 'redirect' || session.type === 'hosted_checkout') {
      return this.navigate(session.url);
    }

    const adapter = PAYMENT_ADAPTERS[session.gateway];
    if (!payment || !adapter || !adapter.confirmBody) {
      throw new Error('This payment method cannot be completed here.');
    }
    const result = await payment.confirm(session.client);
    const body = adapter.confirmBody(result, session.client);

    // The failure is reported too: the server marks the attempt failed, so the next Pay starts a new one
    if (Object.values(body).every(Boolean)) {
      const confirm = () => getClient().store.checkout.confirm(placed.order_uuid, placed.receipt_token, body);
      const lost = (error) => error && (error.status === 0 || error.status >= 500);
      try {
        await confirm();
      } catch (error) {
        // The gateway took the money: the webhook completes the order and the receipt waits for it
        if (!result.ok || (adapter.chargesOnConfirm && !lost(error))) {
          throw error;
        }
        // Only confirm charges, so a lost answer proves nothing. A second confirm with the
        // same token is safe: the server skips a recorded charge and reuses the PO number.
        if (adapter.chargesOnConfirm) {
          try {
            await confirm();
          } catch (retryError) {
            throw lost(retryError) ? new Error('The payment could not be confirmed. Check your connection and press Pay again.') : retryError;
          }
        }
      }
    }
    if (!result.ok) {
      throw new Error(result.message);
    }

    getClient().store.cart.forget();
    return this.navigate(receipt);
  }

  /**
   * Express checkout (Stripe's Express Checkout Element) for this cart, or null:
   * Stripe on-site, something to pay, no captcha, and no required field a wallet
   * sheet cannot fill.
   */
  expressGateway() {
    const manifest = this.manifest;
    const cart = $cart.get();
    if (!manifest || manifest.checkout_mode === 'hosted' || !cart || isFree(cart) || !manifest.gateways) {
      return null;
    }
    const gateway = manifest.gateways.find((item) => item.slug === 'stripe');
    if (!gateway || gateway.storefront_support === 'hosted' || !gateway.client || gateway.client.checkout_mode === 'hosted' || !gateway.client.publishable_key) {
      return null;
    }
    const blocked = manifest.fields.some((field) => field.type === 'captcha' || (field.required && field.type !== 'saved_payment_method' && !WALLET_FILLS.test(field.key)));
    return blocked ? null : gateway;
  }

  /** Link only for a one-time payment: a subscription's intent takes cards (Apple Pay and Google Pay are cards) */
  expressLink(gateway) {
    return !gateway.client.elements || gateway.client.elements.mode === 'payment';
  }

  /**
   * The express row goes in before the first paint. It keeps its height from the
   * start when it will likely hold buttons: Link for this cart, Apple Pay in this
   * browser, or wallets here before. Otherwise it stays hidden until Stripe shows some.
   */
  prepareExpress() {
    const gateway = this.expressGateway();
    if (!gateway || this.expressBox) {
      return;
    }
    let seen = null;
    try {
      seen = localStorage.getItem(EXPRESS_SEEN);
    } catch (error) {
      // Storage off: decide from this visit
    }
    const likely = seen === '1' || (seen !== '0' && (this.expressLink(gateway) || (typeof window !== 'undefined' && !!window.ApplePaySession)));
    this.expressButtons = el('div', { 'data-part': 'express-buttons' });
    this.expressBox = el(
      'section',
      { class: 'fct-express', 'data-part': 'express', 'aria-label': 'Express checkout', hidden: !likely, 'data-reserved': likely ? '' : null },
      this.expressButtons,
      el('p', { 'data-part': 'express-or' }, el('span', {}, 'or')),
    );
    const anchor = this.parts ? this.parts.contact : this.form;
    anchor.before(this.expressBox);
  }

  /** Stripe's wallet buttons in the express row; their code loads only for a cart that can use them */
  async mountExpress() {
    if (!this.expressGateway() || !this.expressBox || this.express) {
      this.removeExpress();
      return;
    }
    try {
      const { expressMethods } = await import('./checkout-express.js');
      Object.assign(Object.getPrototypeOf(this), expressMethods);
    } catch (error) {
      // The form below still pays
      this.removeExpress();
      return;
    }
    return this.startExpress();
  }

  removeExpress() {
    if (this.express) {
      this.express.destroy();
      this.express = null;
    }
    if (this.expressBox) {
      this.expressBox.remove();
      this.expressBox = null;
    }
  }

  receiptUrl(placed) {
    const url = new URL(this.getAttribute('receipt-url') || '/receipt', location.href);
    url.searchParams.set('order', placed.order_uuid);
    url.searchParams.set('token', placed.receipt_token);
    return url.toString();
  }

  navigate(url) {
    location.assign(url);
  }

  showPayError(error) {
    if (error && error.code === 'total_changed' && error.data && error.data.cart) {
      $cart.set(error.data.cart);
      this.status.textContent = 'Your total changed. Check the new total, then pay again.';
      return;
    }
    const fields = (error && error.fields) || {};
    let shown = false;
    for (const [key, message] of Object.entries(fields)) {
      shown = this.setError(key, this.fieldMessage(key, message)) || shown;
    }
    if (!shown) {
      this.status.textContent = (error && error.message) || 'The payment could not be completed.';
      return;
    }
    // The field says what is wrong; one message, at the field
    this.focusFirstError();
  }

  /** Move focus to the first field marked invalid, in page order */
  focusFirstError() {
    const first = [...this.querySelectorAll('[aria-invalid="true"]')].find(
      (input) => this.controls[input.name] && !input.closest('[hidden]'),
    );
    if (first) {
      first.focus();
    }
  }

  async loadManifest() {
    this.applyManifest(await getClient().store.checkout.manifest());
  }

  applyManifest(manifest) {
    this.manifest = manifest;
    // Text in the focused field has no change event yet; the rebuild must not wipe it
    const active = typeof document !== 'undefined' ? document.activeElement : null;
    const typing = active && active.name && this.fieldsContain(active) && active.tagName !== 'SELECT' && active.type !== 'checkbox' ? active : null;
    for (const field of this.manifest.fields) {
      if (typing && typing.name === field.key) {
        this.values[field.key] = typing.value;
      } else if (!(field.key in this.values) || NOT_SUBMITTED.includes(field.type) || (field.submit_to === 'customer' && !this.pending[field.key])) {
        // A queued save is newer than this server value; checkout fields live only here; an offer is in the cart or not
        this.values[field.key] = field.value ?? '';
      }
    }
    this.seedDelivery();
    this.renderForm();
    if (this.gateways && this.manifest.gateways) {
      this.applyGateways(this.manifest.gateways);
    }
  }

  async loadRates() {
    if (!this.manifest || !this.manifest.requires_shipping) {
      this.ratesBox.hidden = true;
      return;
    }
    const list = await getClient().store.checkout.shippingRates();
    this.renderRates(list);
    return list;
  }

  /** The values that go with the order, e.g. { agree_terms: 'yes', cf_turnstile_token: '…' }. */
  checkoutValues() {
    const values = {};
    for (const field of (this.manifest && this.manifest.fields) || []) {
      if (field.submit_to === 'checkout' && !NOT_SUBMITTED.includes(field.type) && fieldApplies(field, this.values)) {
        values[field.key] = this.values[field.key] ?? '';
      }
    }
    return values;
  }

  /**
   * A cart that ships, laid out in parts: the main box is the delivery address
   * (shipping_*), and "Use a different billing address" (ship_to_different) opens
   * a billing box. Unticked, billing = delivery: each edit is saved to both, so
   * core gets a complete billing address. Core reads ship_to_different the same
   * way: 'no' copies billing to the order's shipping address and taxes it.
   */
  usesDeliveryModel() {
    const keys = new Set(((this.manifest && this.manifest.fields) || []).map((field) => field.key));
    return !!(this.partForms && this.manifest.requires_shipping && keys.has('ship_to_different') && keys.has('shipping_country'));
  }

  /** The delivery box shows the address the cart has: billing's, while billing = delivery and shipping is empty */
  seedDelivery() {
    if (!this.usesDeliveryModel() || this.values.ship_to_different === 'yes') {
      return;
    }
    for (const part of ADDRESS_PARTS) {
      const billing = this.values['billing_' + part];
      if (('shipping_' + part) in this.values && !this.values['shipping_' + part] && billing) {
        this.values['shipping_' + part] = billing;
      }
    }
  }

  /** Billing = delivery: the billing key an edit of this delivery field also goes to, or null */
  mirrorKey(key) {
    const match = SHIPPING_ADDRESS.exec(key);
    if (!this.deliveryModel || !match || this.values.ship_to_different === 'yes') {
      return null;
    }
    const billing = 'billing_' + match[1];
    return this.manifest.fields.some((field) => field.key === billing) ? billing : null;
  }

  /** Whether a field shows: its condition, and in the delivery model the side it belongs to */
  shows(field) {
    if (this.deliveryModel) {
      if (SHIPPING_ADDRESS.test(field.key)) {
        // Always the delivery box; its manifest condition is ship_to_different = yes
        return !field.condition || field.condition.key === 'ship_to_different' || fieldApplies(field, this.values);
      }
      if (BILLING_ADDRESS.test(field.key)) {
        return this.values.ship_to_different === 'yes' && fieldApplies(field, this.values);
      }
    }
    return fieldApplies(field, this.values);
  }

  renderForm() {
    // The form is rebuilt; keep keyboard focus on the same field
    const focusKey = document.activeElement && this.fieldsContain(document.activeElement) ? document.activeElement.name : null;
    this.controls = {};

    this.deliveryModel = this.usesDeliveryModel();
    this.billingBox = null;
    const sections = new Map();
    for (const raw of this.manifest.fields.filter((item) => item.type !== 'saved_payment_method')) {
      // The delivery model asks the other way round: the box under the delivery address is the billing one
      const field = this.deliveryModel && raw.key === 'ship_to_different' ? { ...raw, label: DIFFERENT_BILLING } : raw;
      const section = field.section || 'other';
      if (!sections.has(section)) {
        sections.set(section, []);
      }
      sections.get(section).push(field);
    }

    const children = [];
    for (const [section, fields] of sections) {
      const fieldset = el('fieldset', { class: 'fct-section fct-section-' + section }, el('legend', {}, SECTION_TITLES[section] || section), ...fields.map((field) => this.renderField(field)));
      fieldset.section = section;
      children.push(fieldset);
    }
    if (this.labelStyle === 'grouped') {
      // After the layout has moved fields between sections: arrangeForLayout runs first with parts
      this.groupAfterArrange = true;
    }
    if (this.partForms) {
      const arranged = this.arrangeForLayout(children);
      if (this.groupAfterArrange) {
        arranged.forEach((fieldset) => this.groupFields(fieldset));
      }
      for (const [name, form] of Object.entries(this.partForms)) {
        const own = arranged.filter((fieldset) => (SECTION_PARTS[fieldset.section] || 'address') === name);
        form.replaceChildren(...own);
        // An empty part takes no room; payment always has the gateways, and shipping its methods when the cart ships
        if (name === 'shipping') {
          this.parts[name].hidden = own.length === 0 && !this.manifest.requires_shipping;
        } else if (name !== 'payment') {
          this.parts[name].hidden = own.length === 0;
        }
      }
    } else {
      if (this.groupAfterArrange) {
        children.forEach((fieldset) => this.groupFields(fieldset));
      }
      this.form.replaceChildren(...children);
    }
    this.applyConditions();

    if (focusKey && this.controls[focusKey]) {
      this.controls[focusKey].input.focus();
    }
  }

  /**
   * With parts: the email alone in Contact (other contact fields move to the
   * address), section titles of the layout, and for a cart that ships nothing,
   * the optional billing fields behind a link.
   */
  arrangeForLayout(fieldsets) {
    const titles = LAYOUT_TITLES[this.layout];
    const contact = fieldsets.find((fieldset) => fieldset.section === 'contact');
    const billing = fieldsets.find((fieldset) => fieldset.section === 'billing_address');
    if (contact && billing) {
      const moving = [...contact.querySelectorAll(':scope > .fct-field')].filter((wrapper) => !wrapper.querySelector('input[type="email"]'));
      billing.querySelector('legend').after(...moving);
    }
    for (const fieldset of fieldsets) {
      const legend = fieldset.querySelector('legend');
      let title = titles[fieldset.section];
      if (fieldset.section === 'billing_address' && !this.manifest.requires_shipping) {
        // A cart that ships nothing: one billing box, the same title in both layouts
        title = 'Billing address';
      } else if (fieldset.section === 'billing_address' && this.layout === 'classic') {
        title = 'Delivery';
      }
      if (title && legend) {
        legend.textContent = title;
      }
    }
    if (this.deliveryModel) {
      const arranged = this.arrangeDelivery(fieldsets, billing);
      if (arranged) {
        return arranged;
      }
    }
    // One control is not a section: business and "ship to a different address" end the
    // address, the shipping fields follow it, and order notes open from a link
    const kept = this.compactSections(fieldsets, billing);
    if (billing && !this.manifest.requires_shipping) {
      const optional = [...billing.querySelectorAll(':scope > .fct-field')].filter((wrapper) => {
        const control = Object.values(this.controls).find((item) => item.wrapper === wrapper);
        return control && !control.field.required && !this.values[control.field.key];
      });
      if (optional.length) {
        optional.forEach((wrapper) => wrapper.setAttribute('data-optional', ''));
        billing.setAttribute('data-collapsed', '');
        const more = el(
          'button',
          {
            type: 'button',
            class: 'fct-more-fields',
            'data-part': 'more-fields',
            'aria-expanded': 'false',
            onclick: () => {
              billing.removeAttribute('data-collapsed');
              more.remove();
              optional[0].querySelector('input, select, textarea')?.focus();
            },
          },
          'Add more address details (optional)',
        );
        billing.append(more);
      }
    }
    return kept;
  }

  /**
   * The delivery model's boxes: "Delivery" (the shipping fields, then the business
   * rows and "Use a different billing address"), then "Billing address" (country
   * first), which applyConditions shows only while that box is ticked.
   * @returns the fieldsets in page order, or null to keep the usual layout
   */
  arrangeDelivery(fieldsets, billing) {
    const shipping = fieldsets.find((fieldset) => fieldset.section === 'shipping_address');
    const business = fieldsets.find((fieldset) => fieldset.section === 'business');
    const toggle = this.controls.ship_to_different;
    if (!billing || !shipping || !toggle) {
      return null;
    }
    shipping.querySelector('legend').textContent = 'Delivery';
    billing.querySelector('legend').textContent = 'Billing address';
    if (business) {
      shipping.append(...business.querySelectorAll(':scope > .fct-field'));
    }
    shipping.append(toggle.wrapper);
    // Same order as the delivery box: name first (the grouped box orders the fields)
    this.billingBox = billing;
    billing.setAttribute('data-part', 'billing-box');
    // Notes as usual; business and shipping are already placed (no billing passed)
    const kept = this.compactSections(fieldsets, null);
    const rest = kept.filter((fieldset) => fieldset !== shipping && fieldset !== billing);
    const at = rest.findIndex((fieldset) => fieldset.section !== 'contact');
    rest.splice(at < 0 ? rest.length : at, 0, shipping, billing);
    return rest;
  }

  /** @returns the fieldsets that still hold fields */
  compactSections(fieldsets, billing) {
    const business = fieldsets.find((fieldset) => fieldset.section === 'business');
    const shipping = fieldsets.find((fieldset) => fieldset.section === 'shipping_address');
    const notes = fieldsets.find((fieldset) => fieldset.section === 'order');
    if (billing && business) {
      billing.append(...business.querySelectorAll(':scope > .fct-field'));
    }
    if (billing && shipping) {
      const toggle = this.controls.ship_to_different;
      if (toggle) {
        billing.append(toggle.wrapper);
      }
      // Its title shows only with its fields: theme.css hides the section while they are hidden
      shipping.classList.add('fct-section-follows');
    }
    if (notes) {
      notes.querySelector('legend')?.remove();
      const wrappers = [...notes.querySelectorAll(':scope > .fct-field')];
      const empty = wrappers.every((wrapper) => {
        const control = Object.values(this.controls).find((item) => item.wrapper === wrapper);
        return !control || !this.values[control.field.key];
      });
      if (empty && wrappers.length) {
        const id = 'fct-order-notes-fields';
        const box = el('div', { id, 'data-part': 'notes', hidden: true }, ...wrappers);
        const open = el(
          'button',
          {
            type: 'button',
            class: 'fct-more-fields',
            'data-part': 'add-note',
            'aria-expanded': 'false',
            'aria-controls': id,
            onclick: () => {
              box.hidden = false;
              open.setAttribute('aria-expanded', 'true');
              open.hidden = true;
              box.querySelector('textarea, input')?.focus();
            },
          },
          'Add a note',
        );
        notes.append(open, box);
      }
      notes.classList.add('fct-section-compact');
    }
    return fieldsets.filter((fieldset) => fieldset !== business && fieldset.querySelector('.fct-field, button'));
  }

  /**
   * label-style="grouped": wrap each run of text fields (not checkboxes) in one
   * bordered box, with a line under it that repeats the box's errors.
   */
  groupFields(fieldset) {
    let run = [];
    const close = () => {
      if (run.length) {
        const group = el('div', { class: 'fct-field-group', 'data-part': 'group' });
        run[0].before(group);
        group.append(...run);
        group.errorLine = el('p', { class: 'fct-group-errors', 'data-part': 'group-errors', 'aria-hidden': 'true' });
        group.after(group.errorLine);
      }
      run = [];
    };
    for (const child of [...fieldset.children]) {
      if (child.classList.contains('fct-field') && !child.classList.contains('fct-field-checkbox') && !child.classList.contains('fct-offer')) {
        run.push(child);
      } else {
        close();
      }
    }
    close();
  }

  renderField(field) {
    const id = 'fct-field-' + field.key;
    const errorId = id + '-error';
    const label = field.label + (field.required ? ' *' : '');
    const common = {
      id,
      name: field.key,
      autocomplete: autocompleteFor(field),
      'aria-describedby': errorId,
      'aria-required': field.required ? 'true' : null,
    };
    const value = this.values[field.key] ?? '';
    // Floating labels read :placeholder-shown, so an empty placeholder marks an empty field
    const placeholder = this.labelStyle === 'floating' ? ' ' : this.labelStyle === 'placeholder' ? label : this.labelStyle === 'grouped' ? field.label : null;
    let input;

    if (field.type === 'captcha') {
      input = el('div', { id, class: 'fct-captcha' });
      this.mountTurnstile(input, field);
    } else if (field.type === 'offer') {
      input = el('input', { ...common, type: 'checkbox', autocomplete: null, checked: value === 'yes', onchange: () => this.toggleOffer(field, input.checked) });
    } else if (field.type === 'checkbox') {
      input = el('input', { ...common, type: 'checkbox', autocomplete: null, checked: value === 'yes', onchange: () => this.save(field, input.checked ? 'yes' : field.key === 'agree_terms' ? '' : 'no') });
    } else if (field.type === 'select') {
      input = el(
        'select',
        { ...common, onchange: () => this.save(field, input.value) },
        // Grouped fields show no label: the empty choice names the field
        el('option', { value: '' }, this.labelStyle === 'grouped' ? field.label : 'Select'),
        ...(field.options || []).map((option) => el('option', { value: option.value, selected: option.value === value }, option.label)),
      );
    } else if (field.type === 'textarea') {
      input = el('textarea', { ...common, rows: 3, placeholder, onchange: () => this.save(field, input.value) });
      input.value = value;
    } else {
      const type = ['email', 'tel'].includes(field.type) ? field.type : 'text';
      input = el('input', {
        ...common,
        type,
        inputmode: type === 'text' ? null : type,
        enterkeyhint: 'next',
        spellcheck: type === 'email' ? 'false' : null,
        placeholder,
        onchange: () => this.save(field, input.value.trim()),
      });
      input.value = value;
    }

    const note = field.type === 'tax_id' && field.config && field.config.reverse_charge ? el('small', {}, 'VAT reverse charge applies.') : null;
    const wrapper =
      field.type === 'offer'
        ? el(
            'div',
            { class: 'fct-field fct-field-checkbox fct-offer' },
            el('label', { for: id }, input, ' ', field.label, ' – ', offerPrice(field.config)),
            field.config.description ? el('small', {}, field.config.description) : null,
            el('span', { id: errorId, class: 'fct-error', role: 'alert' }),
          )
        : field.type === 'checkbox'
        ? el('div', { class: 'fct-field fct-field-checkbox' }, el('label', { for: id }, input, ' ', field.label), el('span', { id: errorId, class: 'fct-error', role: 'alert' }))
        : el('div', { class: 'fct-field' }, el('label', { for: id }, label), input, note, el('span', { id: errorId, class: 'fct-error', role: 'alert' }));

    this.controls[field.key] = { field, wrapper, input, error: wrapper.querySelector('#' + CSS.escape(errorId)) };
    // Checked when the shopper leaves the field, not on every keystroke. Typing only clears a shown error
    if (field.type !== 'captcha' && field.type !== 'offer') {
      input.addEventListener('blur', () => this.validate(field.key));
      input.addEventListener('input', () => {
        if (input.getAttribute('aria-invalid') === 'true' && !this.invalid(field.key)) {
          this.setError(field.key, '');
        }
      });
    }
    return wrapper;
  }

  /**
   * A cart with no country yet starts on the store's country (Settings → Store),
   * else the region of the browser language, when the store sells there. It saves
   * like a pick, so tax and rates follow. A saved country is never changed.
   */
  presetCountry() {
    const key = this.deliveryModel ? 'shipping_country' : 'billing_country';
    const control = this.controls[key];
    if (!control || this.values[key]) {
      return;
    }
    const sold = (code) => !!code && (control.field.options || []).some((option) => option.value === code);
    const region = typeof navigator === 'undefined' ? '' : String(navigator.language || '').split('-')[1] || '';
    // The store's country first, then the browser's region; only a country the store sells to
    const country = [this.manifest.default_country, region.toUpperCase()].find(sold);
    if (!country) {
      return;
    }
    // As renderField marks a saved choice: the option, not select.value
    control.input.querySelectorAll('option').forEach((option) => option.toggleAttribute('selected', option.getAttribute('value') === country));
    this.save(control.field, country);
  }

  /**
   * Whether the delivery address can be quoted: country, postcode, and the state when
   * the country has states. The shipping address when it is in use, else billing.
   */
  addressComplete() {
    const prefix = this.values.ship_to_different === 'yes' ? 'shipping' : 'billing';
    const filled = (key) => !this.controls[key] || this.controls[key].wrapper.hidden || String(this.values[key] || '').trim() !== '';
    const control = (key) => this.controls[key];
    if (!control(`${prefix}_country`) || !String(this.values[`${prefix}_country`] || '')) {
      return false;
    }
    return filled(`${prefix}_postcode`) && filled(`${prefix}_state`) && filled(`${prefix}_city`);
  }

  /** The current value's error message, or '' */
  invalid(key) {
    const control = this.controls[key];
    if (!control || control.wrapper.hidden) {
      return '';
    }
    const { field, input } = control;
    const value = field.type === 'checkbox' ? (input.checked ? 'yes' : '') : String(input.value || '').trim();
    return invalidMessage(field, value);
  }

  /** Check every shown field and mark each wrong one; true when all are valid */
  validateAll() {
    let valid = true;
    for (const key of Object.keys(this.controls)) {
      valid = this.validate(key) && valid;
    }
    return valid;
  }

  /**
   * Our words for a field error the store sent ("The billing_email must be a valid
   * email address."): a shopper never sees a field key. A field we do not show keeps
   * the store's text with its keys spelled as words.
   */
  fieldMessage(key, serverMessage) {
    const control = this.controls[key];
    if (!control) {
      return String(serverMessage || '').replace(/\b[a-z]+(?:_[a-z0-9]+)+\b/g, (name) => name.replace(/_/g, ' '));
    }
    const { field, input } = control;
    const value = field.type === 'checkbox' ? (input.checked ? 'yes' : '') : String(input.value || '').trim();
    const own = invalidMessage(field, value);
    if (own) {
      return own;
    }
    // Valid to us, refused by the store
    if (field.type === 'email') {
      return 'Enter a valid email address.';
    }
    if (field.type === 'checkbox') {
      return 'Please tick this box to continue.';
    }
    return value === '' ? invalidMessage({ ...field, required: true }, '') : `Check your ${field.label.toLowerCase()}.`;
  }

  /** Show or clear the error of one field; true when it is valid */
  validate(key) {
    const message = this.invalid(key);
    this.setError(key, message);
    return !message;
  }

  applyConditions() {
    for (const { field, wrapper } of Object.values(this.controls)) {
      // A state list with no states: this country has none to pick
      const noStates = /_state$/.test(field.key) && field.type === 'select' && !(field.options || []).length;
      wrapper.hidden = !this.shows(field) || noStates;
    }
    if (this.billingBox) {
      this.billingBox.toggleAttribute('hidden', this.values.ship_to_different !== 'yes');
    }
  }

  setError(key, message) {
    const control = this.controls[key];
    if (control && control.error) {
      control.error.textContent = message || '';
      control.input.setAttribute('aria-invalid', message ? 'true' : 'false');
      // A group shows its fields' errors in one line under it; the field's own message stays for screen readers
      const group = control.wrapper.closest && control.wrapper.closest('.fct-field-group');
      if (group && group.errorLine) {
        group.errorLine.textContent = [...group.querySelectorAll('.fct-error')].map((node) => node.textContent).filter(Boolean).join(' ');
      }
      return true;
    }
    return false;
  }

  save(field, value) {
    this.values[field.key] = value;
    this.applyConditions();
    this.setError(field.key, '');
    this.status.textContent = '';

    if (field.submit_to !== 'customer') {
      return Promise.resolve();
    }

    const input = { [field.key]: value };
    const mirror = this.mirrorKey(field.key);
    if (mirror) {
      input[mirror] = value;
      this.values[mirror] = value;
    }
    if (this.deliveryModel && field.key === 'ship_to_different') {
      for (const part of ADDRESS_PARTS) {
        const keys = this.manifest.fields.map((item) => item.key);
        if (value === 'yes' && keys.includes('shipping_' + part)) {
          // Ticked: shipping_* becomes the delivery address on its own, so it must be complete
          input['shipping_' + part] = this.values['shipping_' + part] ?? '';
        } else if (value !== 'yes' && keys.includes('billing_' + part) && keys.includes('shipping_' + part)) {
          // Unticked: billing is the delivery address again
          input['billing_' + part] = this.values['shipping_' + part] ?? '';
          this.values['billing_' + part] = input['billing_' + part];
        }
      }
    }
    // A new country makes the old state meaningless
    for (const key of Object.keys(input)) {
      const country = /^(billing|shipping)_country$/.exec(key);
      if (country && key !== 'ship_to_different' && (key === field.key || key === mirror)) {
        input[country[1] + '_state'] = '';
        this.values[country[1] + '_state'] = '';
      }
    }

    for (const key of Object.keys(input)) {
      this.pending[key] = (this.pending[key] || 0) + 1;
    }
    // One PATCH at a time: each one rewrites the cart's form from what it read, so overlapping saves drop fields
    this.saving = this.saving.then(() => this.send(field, input));
    return this.saving;
  }

  async send(field, input) {
    this.setAttribute('aria-busy', 'true');
    try {
      $cart.set(await getClient().store.checkout.updateCustomer(input));
      if (RELOADS_MANIFEST.test(field.key)) {
        await this.loadManifest();
      }
      // Live carriers quote from name, street and phone too, and the server may pick a new rate
      await this.loadRates();
    } catch (error) {
      if (field.key === 'tax_id') {
        // A refused number still removed the validated one, and its reverse charge, on the server
        await this.reloadAfterRefusal();
      }
      const fields = (error && error.fields) || {};
      let shown = false;
      for (const [key, message] of Object.entries(fields)) {
        shown = this.setError(key, this.fieldMessage(key, message)) || shown;
      }
      if (!shown) {
        this.status.textContent = (error && error.message) || 'Something went wrong.';
      }
    } finally {
      for (const key of Object.keys(input)) {
        this.pending[key]--;
      }
      this.removeAttribute('aria-busy');
    }
  }

  /** Add or remove an order bump at once; the totals, offers and rates follow. */
  toggleOffer(field, add) {
    this.setError(field.key, '');
    this.status.textContent = '';
    // After the queued customer saves: each one rewrites the cart it read
    this.saving = this.saving.then(async () => {
      this.setAttribute('aria-busy', 'true');
      try {
        const cart = getClient().store.cart;
        $cart.set(await (add ? cart.addOffer(field.config.offer_id) : cart.removeOffer(field.config.offer_id)));
        await this.loadManifest();
        // A free cart had no saved cards; the payment options were drawn from the old manifest
        if (this.gateways && this.savedKey() !== this.shownSaved) {
          this.renderPayment();
        }
        await this.loadRates();
      } catch (error) {
        const message = (error && error.fields && error.fields.id) || (error && error.message) || 'The offer could not be changed.';
        if (!this.setError(field.key, message)) {
          this.status.textContent = message;
        }
        const control = this.controls[field.key];
        if (control) {
          control.input.checked = !add;
        }
      } finally {
        this.removeAttribute('aria-busy');
      }
    });
    return this.saving;
  }

  async reloadAfterRefusal() {
    try {
      $cart.set(await getClient().store.cart.retrieve());
      await this.loadManifest();
    } catch (error) {
      // The field error below still shows
    }
  }

  renderRates(list) {
    this.rates = list.rates;
    this.ratesBox.hidden = false;
    const title = el('h3', { id: 'fct-rates-title' }, this.parts ? 'Shipping method' : 'Shipping');
    const error = el('span', { class: 'fct-error', role: 'alert' });

    if (!list.rates.length) {
      // "No options" only for an address complete enough to quote
      const message = this.addressComplete() ? list.message || 'No shipping options for this address.' : 'Enter your address to see shipping options.';
      this.ratesBox.replaceChildren(title, el('p', { 'data-part': 'rates-message' }, message));
      return;
    }

    const options = list.rates.map((rate) => {
      const id = 'fct-rate-' + rate.id;
      const input = el('input', {
        type: 'radio',
        name: 'fct_shipping_rate',
        id,
        value: rate.id,
        checked: rate.selected,
        onchange: async () => {
          error.textContent = '';
          try {
            $cart.set(await getClient().store.checkout.selectShippingRate(rate.id));
            trackCart('add_shipping_info', $cart.get(), { shipping_tier: rate.title });
          } catch (failure) {
            error.textContent = (failure.fields && failure.fields.rate_id) || failure.message;
          }
        },
      });
      return el('div', { class: 'fct-rate' }, input, el('label', { for: id }, `${rate.title} – ${money(rate.cost)}`));
    });

    this.ratesBox.replaceChildren(title, el('div', { role: 'radiogroup', 'aria-labelledby': 'fct-rates-title' }, ...options), error);
  }

  renderTotals(cart) {
    if (!cart || !cart.lines.length) {
      this.totalsBox.replaceChildren();
      return;
    }
    const rows = totalRows(cart);

    this.totalsBox.replaceChildren(
      el('h3', {}, 'Order summary'),
      el(
        'ul',
        { class: 'fct-checkout-lines' },
        ...cart.lines.map((line) =>
          line.subscription
            ? el('li', {}, `${line.title} × ${line.quantity} `, money(line.subscription.first_payment), el('small', { class: 'fct-line-terms' }, ' ' + termsText(line.subscription, money)))
            : el('li', {}, `${line.title} × ${line.quantity} `, money(line.total)),
        ),
      ),
      el('dl', { class: 'fct-totals' }, ...rows.flatMap(([label, value]) => [el('dt', {}, label), el('dd', {}, money(value))])),
    );
  }

  /** Cloudflare Turnstile, loaded only when the store turned it on. */
  mountTurnstile(container, field) {
    const siteKey = field.config && field.config.site_key;
    if (!siteKey) {
      return;
    }
    const render = () => {
      this.turnstileIds = this.turnstileIds || {};
      this.turnstileIds[field.key] = window.turnstile.render(container, {
        sitekey: siteKey,
        callback: (token) => {
          this.values[field.key] = token;
          this.setError(field.key, '');
        },
        'expired-callback': () => {
          this.values[field.key] = '';
        },
      });
    };

    if (window.turnstile) {
      render();
      return;
    }
    let script = document.querySelector(`script[src="${TURNSTILE_SRC}"]`);
    if (!script) {
      script = document.head.appendChild(el('script', { src: TURNSTILE_SRC, async: true, defer: true }));
    }
    script.addEventListener('load', render, { once: true });
  }

  /** The server verified the token on the failed attempt, and Turnstile accepts a token once. */
  resetTurnstile() {
    if (typeof window === 'undefined' || !window.turnstile) {
      return;
    }
    for (const [key, id] of Object.entries(this.turnstileIds || {})) {
      this.values[key] = '';
      window.turnstile.reset(id);
    }
  }
}

/**
 * <fct-order-summary>: the cart's lines and totals, kept in step with the cart.
 * Inside <fct-checkout> it is the summary part; it also works alone. The coupon
 * attribute adds a coupon field under the lines; coupon="collapsed" puts it behind
 * "Have a discount code?" (import '@fluent-cart/astro/elements' for <fct-coupon>).
 */
class FctOrderSummary extends HTMLElement {
  connectedCallback() {
    if (this.unsubscribe) {
      return;
    }
    this.unsubscribe = $cart.subscribe((cart) => this.render(cart));
    if (!$cart.get()) {
      loadCart().catch(() => null);
    }
  }

  disconnectedCallback() {
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
  }

  render(cart) {
    if (!cart || !cart.lines.length) {
      this.replaceChildren();
      return;
    }
    const line = (item) => {
      const label = item.variant_title && item.variant_title !== item.title ? `${item.title} – ${item.variant_title}` : item.title;
      return el(
        'li',
        { 'data-part': 'line', 'data-key': item.key },
        el(
          'span',
          { 'data-part': 'media', 'data-fct-frame': true },
          item.image ? el('img', { src: item.image, alt: '', width: 56, height: 56, loading: 'lazy' }) : null,
          el('span', { 'data-part': 'quantity' }, el('span', { class: 'fct-visually-hidden' }, 'Quantity '), String(item.quantity)),
        ),
        el('span', { 'data-part': 'line-title' }, label, item.subscription ? el('small', { 'data-part': 'line-terms' }, termsText(item.subscription, money)) : null),
        // A subscription line shows what it charges now
        el('span', { 'data-part': 'line-total' }, money(item.subscription ? item.subscription.first_payment : item.total)),
      );
    };

    // What the subscriptions charge after today: "then $10.00 / month"
    const recurring = cart.lines
      .filter((item) => item.subscription)
      .map((item) => `${money({ ...item.subscription.recurring_amount, amount: String(Number(item.subscription.recurring_amount.amount) * item.quantity) })} / ${intervalUnit(item.subscription.interval)}`);
    // coupon: one <fct-coupon>, kept across renders so a typed code survives
    if (this.hasAttribute('coupon') && !this.coupon) {
      this.coupon = el('fct-coupon', { collapsed: this.getAttribute('coupon') === 'collapsed', 'data-part': 'coupon' });
    }
    // replaceChildren() would print a null as the text "null": the optional pieces are filtered out
    const pieces = [
      el('h2', { 'data-part': 'title' }, this.getAttribute('heading') || 'Order summary'),
      el('ul', { 'data-part': 'lines' }, ...cart.lines.map(line)),
      this.coupon || null,
      el(
        'dl',
        { 'data-part': 'totals', class: 'fct-totals', 'aria-live': 'polite' },
        ...totalRows(cart).map(([label, value, key]) => el('div', { 'data-part': key === 'total' ? 'grand' : 'row', 'data-row': key }, el('dt', {}, label), el('dd', {}, money(value)))),
      ),
      recurring.length ? el('p', { 'data-part': 'recurring' }, 'then ', recurring.join(' + ')) : null,
    ];
    this.replaceChildren(...pieces.filter(Boolean));
  }
}

/**
 * <fct-order-summary-toggle for="id">: on phones, a bar "Show order summary · $65.00"
 * that opens the summary in place (data-open on the target; theme.css shows it).
 * show-label and hide-label change its words.
 */
class FctOrderSummaryToggle extends HTMLElement {
  connectedCallback() {
    if (this.button) {
      return;
    }
    const target = () => document.getElementById(this.getAttribute('for') || '');
    const showLabel = this.getAttribute('show-label') || 'Show order summary';
    const hideLabel = this.getAttribute('hide-label') || 'Hide order summary';
    this.label = el('span', { 'data-part': 'label' }, showLabel);
    this.total = el('span', { 'data-part': 'total' });
    this.button = this.appendChild(
      el(
        'button',
        {
          type: 'button',
          'data-part': 'button',
          'aria-expanded': 'false',
          'aria-controls': this.getAttribute('for') || null,
          onclick: () => {
            const open = this.button.getAttribute('aria-expanded') !== 'true';
            this.button.setAttribute('aria-expanded', String(open));
            this.label.textContent = open ? hideLabel : showLabel;
            const panel = target();
            if (panel) {
              panel.toggleAttribute('data-open', open);
            }
          },
        },
        this.label,
        this.total,
      ),
    );
    this.unsubscribe = $cart.subscribe((cart) => {
      this.total.textContent = cart && cart.lines.length ? money(cart.totals.total) : '';
    });
  }

  disconnectedCallback() {
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
      this.button = null;
    }
  }
}

/** Part elements: <fct-checkout> fills them; alone they render nothing */
class FctCheckoutPart extends HTMLElement {}

if (typeof customElements !== 'undefined') {
  if (!customElements.get('fct-checkout')) {
    customElements.define('fct-checkout', FctCheckout);
  }
  if (!customElements.get('fct-order-summary')) {
    customElements.define('fct-order-summary', FctOrderSummary);
  }
  if (!customElements.get('fct-order-summary-toggle')) {
    customElements.define('fct-order-summary-toggle', FctOrderSummaryToggle);
  }
  if (!customElements.get('fct-checkout-pay')) {
    customElements.define('fct-checkout-pay', class extends FctCheckoutPart {});
  }
  for (const tag of [PARTS.contact, PARTS.address, PARTS.shipping, PARTS.bump, PARTS.payment]) {
    if (!customElements.get(tag)) {
      customElements.define(tag, class extends FctCheckoutPart {});
    }
  }
}
