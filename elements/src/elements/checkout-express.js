/**
 * Express checkout in <fct-checkout>: Stripe's wallet buttons and the sheet's
 * address, rate and approval steps. Loaded only for a cart that can use them;
 * these methods join the element (`this` is the <fct-checkout>).
 */
import { getClient } from '../client.js';
import { $cart } from '../stores/cart.js';
import { cartPayload, track } from '../analytics.js';
import { EXPRESS_SEEN, RELOADS_MANIFEST } from './checkout.js';

/** Wallet address keys → our field names */
const WALLET_ADDRESS = { line1: 'address_1', line2: 'address_2', city: 'city', state: 'state', postal_code: 'postcode', country: 'country' };

/** The fields an address in the sheet can change */
const ADDRESS_FIELD = /^(billing|shipping)_(country|state|city|postcode|zip|address_1|address_2)$/;

export const expressMethods = {
  async startExpress() {
    const gateway = this.expressGateway();
    const cart = $cart.get();
    try {
      const { mountExpressCheckout } = await import('@fluent-cart/storefront/stripe');
      this.express = await mountExpressCheckout(this.expressButtons, {
        publishableKey: gateway.client.publishable_key,
        total: cart.totals.total,
        elements: gateway.client.elements,
        appearance: this.stripeAppearance(),
        link: this.expressLink(gateway),
        shipping: !!this.manifest.requires_shipping,
        initialRates: (this.rates || []).map((rate) => ({ id: String(rate.id), displayName: rate.title, amount: rate.cost })),
        onClick: () => {
          const allowed = this.expressAllowed();
          if (allowed) {
            this.snapshotAddress();
          }
          return allowed;
        },
        onCancel: () => this.restoreAddress(),
        onShippingAddress: (address) => this.expressAddress(address),
        onShippingRate: async (id) => {
          $cart.set(await getClient().store.checkout.selectShippingRate(id));
          return { total: $cart.get().totals.total };
        },
        onConfirm: (details, payment) => this.expressConfirm(details, payment),
        onError: (message) => {
          this.status.textContent = message;
        },
      });
    } catch (error) {
      // The form below still pays
      this.removeExpress();
      return;
    }
    const timeout = new Promise((resolve) => setTimeout(() => resolve([]), 8000));
    const methods = await Promise.race([this.express.available, timeout]);
    try {
      localStorage.setItem(EXPRESS_SEEN, methods.length ? '1' : '0');
    } catch (error) {
      // Storage off
    }
    if (!methods.length) {
      this.collapseExpress();
      return;
    }
    if (this.expressBox && this.expressBox.hidden) {
      const box = this.expressBox;
      this.glide(box, () => {
        box.hidden = false;
      });
    }
  },

  /**
   * Change the layout above the sections that follow `anchor` without a layout
   * shift: they are moved back to where they were in the same frame (the browser
   * counts no shift that a transform cancels), then glide to their new place.
   */
  glide(anchor, change) {
    const canMeasure = typeof anchor.getBoundingClientRect === 'function' && typeof requestAnimationFrame !== 'undefined';
    const below = [];
    for (let node = anchor.nextElementSibling; node; node = node.nextElementSibling) {
      below.push(node);
    }
    const first = canMeasure && below[0] ? below[0].getBoundingClientRect().top : 0;
    change();
    const last = canMeasure && below[0] && below[0].isConnected ? below[0].getBoundingClientRect().top : first;
    const delta = first - last;
    if (!delta) {
      return;
    }
    below.forEach((node) => {
      node.style.transform = `translateY(${delta}px)`;
    });
    // Two frames: a callback asked for in a task runs before that frame paints, and the moved-back state must paint first
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
      below.forEach((node) => {
        node.style.transition = reduce ? '' : 'transform 200ms ease';
        node.style.transform = '';
      });
      setTimeout(() => below.forEach((node) => (node.style.transition = '')), 250);
    }));
  },

  /** A reserved row with no buttons goes away without a layout shift */
  collapseExpress() {
    const box = this.expressBox;
    if (!box || box.hidden) {
      this.removeExpress();
      return;
    }
    this.glide(box, () => this.removeExpress());
  },

  /** The sheet opens only once the terms are accepted: they belong to the submit step */
  expressAllowed() {
    const terms = this.controls.agree_terms;
    if (!terms || terms.wrapper.hidden || this.values.agree_terms === 'yes') {
      return true;
    }
    this.setError('agree_terms', this.fieldMessage('agree_terms'));
    terms.input.focus();
    return false;
  },

  /** A field's value as the store has it: a select takes its option's value, matched by value or label */
  walletValue(key, value) {
    const control = this.controls[key];
    const options = control && control.field.type === 'select' ? control.field.options || [] : null;
    if (!options || value == null || value === '') {
      return value == null ? '' : String(value);
    }
    const text = String(value).trim().toLowerCase();
    const option = options.find((item) => String(item.value).toLowerCase() === text) || options.find((item) => String(item.label).toLowerCase() === text);
    return option ? option.value : '';
  },

  /** The wallet address as our fields of one prefix, only those the form has */
  walletFields(prefix, address) {
    const out = {};
    const set = (name, value) => {
      const key = `${prefix}_${name}`;
      if (this.controls[key] && value != null) {
        out[key] = value;
      }
    };
    if (address.name) {
      set('full_name', address.name);
      const [first, ...rest] = String(address.name).trim().split(/\s+/);
      set('first_name', first);
      set('last_name', rest.join(' '));
    }
    // Country first: the state's options depend on it
    for (const [from, name] of Object.entries(WALLET_ADDRESS)) {
      if (address[from] != null) {
        set(name, address[from]);
      }
    }
    if (out[`${prefix}_postcode`] != null && this.controls[`${prefix}_zip`]) {
      out[`${prefix}_zip`] = out[`${prefix}_postcode`];
    }
    return out;
  },

  /**
   * Save many fields in one PATCH, after the queued saves. Keys the cart does not
   * keep (checkout fields) only go in the values.
   */
  async saveFields(values, countryFirst = true) {
    // A new country first: the manifest reloads with that country's states, which the state is matched against
    const countries = Object.keys(values).filter((key) => /_country$/.test(key) && this.walletValue(key, values[key]) !== this.values[key]);
    if (countryFirst && countries.length && countries.length < Object.keys(values).length) {
      const rest = { ...values };
      countries.forEach((key) => delete rest[key]);
      await this.saveFields(Object.fromEntries(countries.map((key) => [key, values[key]])), false);
      // The country save cleared the state; the rest sets it again
      return this.saveFields(rest, false);
    }
    const input = {};
    for (const [key, value] of Object.entries(values)) {
      const control = this.controls[key];
      const next = this.walletValue(key, value);
      this.values[key] = next;
      if (control) {
        this.setError(key, '');
        if (control.field.submit_to === 'customer') {
          input[key] = next;
        }
      }
    }
    this.applyConditions();
    if (!Object.keys(input).length) {
      return this.saving;
    }
    this.saving = this.saving.then(async () => {
      $cart.set(await getClient().store.checkout.updateCustomer(input));
      if (Object.keys(input).some((key) => RELOADS_MANIFEST.test(key))) {
        await this.loadManifest();
      }
    });
    return this.saving;
  },

  /** Before the sheet opens: the cart's address fields and shipping method, to put back if it closes unpaid */
  snapshotAddress() {
    const address = {};
    for (const key of Object.keys(this.controls)) {
      if (ADDRESS_FIELD.test(key)) {
        address[key] = this.values[key] ?? '';
      }
    }
    const rate = (this.rates || []).find((item) => item.selected);
    this.expressBefore = { address, rate: rate ? String(rate.id) : null, changed: false };
  },

  /** The sheet closed without paying: the cart gets back what it had, if the sheet changed it */
  restoreAddress() {
    const before = this.expressBefore;
    this.expressBefore = null;
    if (!before || !before.changed) {
      return Promise.resolve();
    }
    return this.saveFields(before.address).then(async () => {
      const list = await this.loadRates();
      const current = list && list.rates.find((rate) => rate.selected);
      if (before.rate && list && list.rates.some((rate) => String(rate.id) === before.rate) && (!current || String(current.id) !== before.rate)) {
        $cart.set(await getClient().store.checkout.selectShippingRate(before.rate));
        await this.loadRates();
      }
    }).catch((error) => {
      this.status.textContent = (error && error.message) || 'Your address could not be put back. Check it before you pay.';
    });
  },

  /** An address picked in the sheet: quote it (the delivery address in use) and answer with the rates */
  async expressAddress(address) {
    if (this.expressBefore) {
      this.expressBefore.changed = true;
    }
    const prefix = this.values.ship_to_different === 'yes' ? 'shipping' : 'billing';
    const { name, ...place } = address;
    await this.saveFields(this.walletFields(prefix, place));
    const list = await this.loadRates();
    if (!list || !list.rates.length) {
      return null;
    }
    const chosen = list.rates.find((rate) => rate.selected) || list.rates[0];
    if (!chosen.selected) {
      $cart.set(await getClient().store.checkout.selectShippingRate(chosen.id));
    }
    // The selected rate first: the sheet shows the first as chosen
    const rates = [chosen, ...list.rates.filter((rate) => rate !== chosen)];
    return { rates: rates.map((rate) => ({ id: String(rate.id), displayName: rate.title, amount: rate.cost })), total: $cart.get().totals.total };
  },

  /** The shopper approved in the sheet: save what it collected, place a Stripe order, and confirm it */
  async expressConfirm(details, payment) {
    if (this.paying) {
      throw new Error('A payment is already running.');
    }
    this.paying = true;
    this.payButton.disabled = true;
    this.status.textContent = '';
    try {
      const values = { billing_email: details.email, ...this.walletFields('billing', details.billing) };
      if (details.phone && this.controls.billing_phone) {
        values.billing_phone = details.phone;
      }
      const shipping = details.shipping;
      const differs = shipping && ['line1', 'postal_code', 'country'].some((key) => (shipping[key] || '') !== (details.billing[key] || ''));
      if (this.controls.ship_to_different) {
        values.ship_to_different = differs ? 'yes' : '';
      }
      if (differs) {
        Object.assign(values, this.walletFields('shipping', shipping));
      }
      await this.saveFields(values);
      // add_shipping_info for the rate the sheet ended on, then the wallet as the payment
      const rate = (this.rates || []).find((item) => item.selected);
      if (rate && this.manifest.requires_shipping) {
        track('add_shipping_info', cartPayload($cart.get(), { shipping_tier: rate.title }));
      }
      this.trackPayment(details.walletType || 'express_checkout');
      const placed = await this.placeOrder('stripe', null);
      await this.runSession(placed, payment);
    } catch (error) {
      this.resetTurnstile();
      this.showPayError(error);
      throw error;
    } finally {
      this.paying = false;
      this.payButton.disabled = false;
    }
  }
};
