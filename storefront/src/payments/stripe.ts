/**
 * Stripe Payment Element for a client_confirm session: `@fluent-cart/storefront/stripe`.
 * Stripe.js loads only when this module mounts, so a page that never shows
 * card payment never downloads it.
 */
import type { Money, SavedCardSessionClient, StripeSessionClient } from '../store/checkout.js';
import type { AccountApi, AccountSubscriptionDetail } from '../store/account.js';

const STRIPE_JS = 'https://js.stripe.com/v3/';

/* The part of Stripe.js this adapter uses. */
interface StripeError {
  message?: string;
  payment_intent?: { id: string };
  setup_intent?: { id: string };
}
interface StripeIntent {
  id: string;
  status: string;
}
interface StripeElement {
  mount(target: HTMLElement): void;
  destroy(): void;
  on?(event: string, handler: (event: any) => void): void;
}
interface StripeElements {
  create(type: 'payment' | 'expressCheckout', options?: Record<string, unknown>): StripeElement;
  submit(): Promise<{ error?: StripeError }>;
  update(options: Record<string, unknown>): void;
}
interface StripePaymentMethod {
  id: string;
  [key: string]: unknown;
}
interface StripeJs {
  elements(options: Record<string, unknown>): StripeElements;
  createPaymentMethod(options: Record<string, unknown>): Promise<{ error?: StripeError; paymentMethod?: StripePaymentMethod }>;
  confirmCardSetup(clientSecret: string, options: Record<string, unknown>): Promise<{ error?: StripeError; setupIntent?: StripeIntent }>;
  confirmPayment(options: Record<string, unknown>): Promise<{ error?: StripeError; paymentIntent?: StripeIntent }>;
  confirmSetup(options: Record<string, unknown>): Promise<{ error?: StripeError; setupIntent?: StripeIntent }>;
  handleNextAction(options: { clientSecret: string }): Promise<{ error?: StripeError; paymentIntent?: StripeIntent }>;
}
type StripeFactory = (publishableKey: string) => StripeJs;

let loading: Promise<StripeFactory> | null = null;

/**
 * Start fetching Stripe.js without running it: a <link rel="preload"> that the
 * script tag of loadStripeJs() reuses. Call it while other work runs, when Stripe
 * is the likely payment method.
 */
export function preloadStripeJs(): void {
  if ((globalThis as { Stripe?: StripeFactory }).Stripe || document.querySelector(`link[rel="preload"][href="${STRIPE_JS}"], script[src="${STRIPE_JS}"]`)) {
    return;
  }
  const link = document.createElement('link');
  link.setAttribute('rel', 'preload');
  link.setAttribute('as', 'script');
  link.setAttribute('href', STRIPE_JS);
  document.head.appendChild(link);
}

/** Load Stripe.js once per page. */
export function loadStripeJs(): Promise<StripeFactory> {
  const existing = (globalThis as { Stripe?: StripeFactory }).Stripe;
  if (existing) {
    return Promise.resolve(existing);
  }
  if (!loading) {
    loading = new Promise<StripeFactory>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = STRIPE_JS;
      script.async = true;
      script.onload = () => {
        const factory = (globalThis as { Stripe?: StripeFactory }).Stripe;
        if (factory) {
          resolve(factory);
        } else {
          reject(new Error('Stripe.js did not load.'));
        }
      };
      script.onerror = () => {
        loading = null;
        reject(new Error('Stripe.js could not be loaded.'));
      };
      document.head.appendChild(script);
    });
  }
  return loading;
}

/**
 * Stripe's zero-decimal currencies, as StripeHelper::isZeroDecimal() lists them.
 * UGX is left out: Stripe takes it ×100. Display decimals do not decide this:
 * TWD shows none, but Stripe counts it in hundredths.
 */
const ZERO_DECIMAL = ['BIF', 'CLP', 'DJF', 'GNF', 'JPY', 'KMF', 'KRW', 'MGA', 'PYG', 'RWF', 'VND', 'VUV', 'XAF', 'XOF', 'XPF'];

/** A Money amount in the unit the server's PaymentIntent uses: hundredths, or whole units for a zero-decimal currency. */
export function toMinorUnits(money: Money): number {
  const hundredths = Math.round(Number(money.amount) * 100);
  return ZERO_DECIMAL.includes(money.currency_code.toUpperCase()) ? Math.round(hundredths / 100) : hundredths;
}

/** Drop empty values: Stripe refuses an empty country or postal code it was told to expect. */
function compact(value: unknown): unknown {
  if (!value || typeof value !== 'object') {
    return value;
  }
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    const clean = compact(item);
    if (clean !== '' && clean !== null && clean !== undefined && !(typeof clean === 'object' && !Object.keys(clean as object).length)) {
      out[key] = clean;
    }
  }
  return out;
}

/**
 * With address: 'never', Stripe needs every address key in the confirm: the empty
 * ones go as null. Empty name and email are dropped, as compact() does.
 */
function fullAddress(details: unknown): unknown {
  const source = (details && typeof details === 'object' ? details : {}) as Record<string, unknown>;
  const address = (source.address && typeof source.address === 'object' ? source.address : {}) as Record<string, unknown>;
  const out = compact({ ...source, address: undefined }) as Record<string, unknown>;
  out.address = Object.fromEntries(['line1', 'line2', 'city', 'state', 'postal_code', 'country'].map((key) => [key, address[key] ? String(address[key]) : null]));
  return out;
}

/** `client.elements` of the stripe gateway for a subscription cart (checkout manifest gateways). */
export interface StripeElementsMode {
  mode: 'payment' | 'subscription' | 'setup';
  setup_future_usage?: 'off_session' | 'on_session';
}

/**
 * The stripe.elements() intent options. They must match the intent the order
 * gets, or Stripe.js refuses the confirm; a setup intent has no amount.
 */
export function elementsOptions(total: Money, intent: StripeElementsMode = { mode: 'payment' }): Record<string, unknown> {
  const options: Record<string, unknown> = { mode: intent.mode, currency: total.currency_code.toLowerCase() };
  if (intent.mode !== 'setup') {
    options.amount = toMinorUnits(total);
  }
  if (intent.setup_future_usage) {
    options.setupFutureUsage = intent.setup_future_usage;
  }
  return options;
}

export interface StripeMountOptions {
  /** `client.publishable_key` of the stripe gateway in store.info() */
  publishableKey: string;
  /** The cart total, for wallets and the amount Stripe shows */
  total: Money;
  /** `client.elements` of the gateway for this cart. Default: a one-time payment. */
  elements?: StripeElementsMode;
  /** Passed to stripe.elements(): https://docs.stripe.com/elements/appearance-api */
  appearance?: Record<string, unknown>;
  /**
   * false: the page's own form has the billing address, so the Payment Element
   * shows no country or postal code field, and the confirm sends the whole address.
   * Default true: Stripe asks for what it needs.
   */
  collectAddress?: boolean;
  locale?: string;
}

export type StripeConfirmResult =
  | { ok: true; intentId: string; status: string }
  | { ok: false; intentId?: string; message: string };

export interface StripePayment {
  /** Check the card fields before the order is placed. Returns an error message, or null. */
  submit(): Promise<string | null>;
  /** Run the session's confirm step. 3DS opens in place. */
  confirm(client: StripeSessionClient): Promise<StripeConfirmResult>;
  /** Keep the shown amount in step with the cart. */
  update(total: Money): void;
  destroy(): void;
}

/** Confirm a client_confirm session's intent with the Elements group that collected the payment method */
async function confirmIntent(stripe: StripeJs, elements: StripeElements, client: StripeSessionClient, confirmParams: Record<string, unknown>): Promise<StripeConfirmResult> {
  const args = { elements, clientSecret: client.client_secret, confirmParams, redirect: 'if_required' };
  const result =
    client.intent_type === 'setup'
      ? await stripe.confirmSetup(args).then((r) => ({ error: r.error, intent: r.setupIntent }))
      : await stripe.confirmPayment(args).then((r) => ({ error: r.error, intent: r.paymentIntent }));

  if (result.error) {
    return {
      ok: false,
      intentId: result.error.payment_intent?.id ?? result.error.setup_intent?.id,
      message: result.error.message || 'The payment could not be completed.',
    };
  }
  if (!result.intent) {
    return { ok: false, message: 'The payment could not be completed.' };
  }
  return { ok: true, intentId: result.intent.id, status: result.intent.status };
}

/**
 * Mount the Payment Element before the order exists (Stripe's deferred intent
 * flow), so the shopper types the card first and the order is placed on Pay.
 */
export async function mountStripe(container: HTMLElement, options: StripeMountOptions): Promise<StripePayment> {
  const stripe = (await loadStripeJs())(options.publishableKey);
  const elements = stripe.elements({
    ...elementsOptions(options.total, options.elements),
    appearance: options.appearance,
    locale: options.locale ?? 'auto',
  });
  // Name and email come from the checkout form with the session's billing_details
  const collectAddress = options.collectAddress !== false;
  const element = elements.create('payment', {
    fields: { billingDetails: { name: 'never', email: 'never', ...(collectAddress ? {} : { address: 'never' }) } },
    // The page's own form has the email: no Link sign-up box asking for it again
    ...(collectAddress ? {} : { wallets: { link: 'never' } }),
  });
  element.mount(container);
  // Resolve when Stripe has drawn the fields: until then it shows a loader of another height
  if (typeof element.on === 'function') {
    await new Promise<void>((resolve) => {
      element.on!('ready', () => resolve());
      setTimeout(resolve, 8000);
    });
  }

  return {
    async submit() {
      const result = await elements.submit();
      return result.error ? result.error.message || 'Check your card details.' : null;
    },

    confirm(client) {
      return confirmIntent(stripe, elements, client, {
        return_url: client.return_url || location.href,
        payment_method_data: { billing_details: collectAddress ? compact(client.billing_details) : fullAddress(client.billing_details) },
      });
    },

    update(total) {
      const next = elementsOptions(total, { mode: options.elements?.mode ?? 'payment' });
      delete next.mode;
      elements.update(next);
    },

    destroy() {
      element.destroy();
    },
  };
}

/**
 * The 3DS step of a saved card (`fct_saved_card` client_confirm session): the
 * server charged the card, and the bank asks the shopper to approve it. Needs
 * no card form; confirm the result with `{ payment_intent: intentId }`.
 */
export async function authenticateStripe(client: SavedCardSessionClient): Promise<StripeConfirmResult> {
  const stripe = (await loadStripeJs())(client.publishable_key);
  const result = await stripe.handleNextAction({ clientSecret: client.client_secret });
  if (result.error) {
    return {
      ok: false,
      intentId: result.error.payment_intent?.id,
      message: result.error.message || 'The payment could not be completed.',
    };
  }
  if (!result.paymentIntent) {
    return { ok: false, message: 'The payment could not be completed.' };
  }
  return { ok: true, intentId: result.paymentIntent.id, status: result.paymentIntent.status };
}

export interface StripeCardUpdateOptions {
  /** `client.publishable_key` of the stripe gateway in store.info() */
  publishableKey: string;
  /** The client's `account` API */
  account: AccountApi;
  /** The subscription to put the new card on */
  subscription: Pick<AccountSubscriptionDetail, 'uuid' | 'recurring_amount'>;
  appearance?: Record<string, unknown>;
  locale?: string;
}

export type StripeCardUpdateResult =
  | { ok: true; subscription: AccountSubscriptionDetail }
  | { ok: false; message: string };

export interface StripeCardUpdate {
  /** Make a payment method from the card fields and put it on the subscription. A card check opens in place. */
  save(): Promise<StripeCardUpdateResult>;
  destroy(): void;
}

/**
 * Card fields that replace a subscription's card, the same steps as the WP
 * customer portal: create the payment method, send it, and when the store
 * asks for a card check, confirm it and send it again as verified.
 */
export async function mountStripeCardUpdate(container: HTMLElement, options: StripeCardUpdateOptions): Promise<StripeCardUpdate> {
  const stripe = (await loadStripeJs())(options.publishableKey);
  const elements = stripe.elements({
    mode: 'setup',
    currency: options.subscription.recurring_amount.currency_code.toLowerCase(),
    paymentMethodTypes: ['card'],
    // createPaymentMethod({ elements }) needs it; Stripe.js throws an IntegrationError without it
    paymentMethodCreation: 'manual',
    appearance: options.appearance,
    locale: options.locale ?? 'auto',
  });
  const element = elements.create('payment');
  element.mount(container);

  const failed = (error: unknown, fallback: string): StripeCardUpdateResult => ({
    ok: false,
    message: (error as { message?: string } | undefined)?.message || fallback,
  });

  return {
    async save() {
      const submitted = await elements.submit();
      if (submitted.error) {
        return failed(submitted.error, 'Check your card details.');
      }
      const created = await stripe.createPaymentMethod({ elements });
      if (created.error || !created.paymentMethod) {
        return failed(created.error, 'The card could not be saved.');
      }
      const paymentMethod = created.paymentMethod;

      try {
        let result = await options.account.subscriptions.updatePaymentMethod(options.subscription.uuid, paymentMethod);
        if (result.status === 'requires_action') {
          const checked = await stripe.confirmCardSetup(result.client_secret, { payment_method: paymentMethod.id });
          if (checked.error || checked.setupIntent?.status !== 'succeeded') {
            return failed(checked.error, 'The card check did not pass.');
          }
          result = await options.account.subscriptions.updatePaymentMethod(options.subscription.uuid, paymentMethod, 'verified');
        }
        return result.status === 'updated' ? { ok: true, subscription: result.subscription } : failed(null, 'The card check did not pass.');
      } catch (error) {
        return failed(error, 'The card could not be saved.');
      }
    },

    destroy() {
      element.destroy();
    },
  };
}


/** An address from a wallet sheet (Apple Pay, Google Pay, Link) */
export interface ExpressAddress {
  name?: string;
  line1?: string;
  line2?: string | null;
  city?: string;
  state?: string;
  postal_code?: string;
  country?: string;
}

export interface ExpressShippingRate {
  id: string;
  displayName: string;
  amount: Money;
}

export interface ExpressConfirmDetails {
  /** The wallet the shopper paid with, e.g. 'apple_pay', 'google_pay', 'link' */
  walletType?: string;
  email: string;
  phone?: string;
  billing: ExpressAddress;
  /** null when the sheet collected no shipping address */
  shipping: ExpressAddress | null;
}

export interface ExpressCheckoutOptions {
  /** `client.publishable_key` of the stripe gateway */
  publishableKey: string;
  total: Money;
  /** `client.elements` of the gateway for this cart. Default: a one-time payment. */
  elements?: StripeElementsMode;
  appearance?: Record<string, unknown>;
  /** Offer Link. Default true; a subscription cart turns it off (its intent takes cards only). */
  link?: boolean;
  /** Ask the sheet for a shipping address and offer rates */
  shipping?: boolean;
  /** Rates to show before the sheet has an address */
  initialRates?: ExpressShippingRate[];
  buttonHeight?: number;
  /** Before the sheet opens. Return false to keep it closed (e.g. terms not accepted). */
  onClick?(): boolean;
  /** The shopper picked an address: save it, and return the rates and the new total, or null for none */
  onShippingAddress?(address: ExpressAddress): Promise<{ rates: ExpressShippingRate[]; total: Money } | null>;
  /** The shopper picked a rate: select it, and return the new total */
  onShippingRate?(rateId: string): Promise<{ total: Money }>;
  /**
   * The shopper approved in the sheet: save the details, place the order, and
   * run its session with `payment` (its confirm() confirms the intent with the
   * wallet's payment method). A throw tells the sheet the payment failed.
   */
  onConfirm(details: ExpressConfirmDetails, payment: StripePayment): Promise<void>;
  /** The sheet could not be submitted (Stripe's own check refused it) */
  onError?(message: string): void;
  /** The shopper closed the sheet without paying: undo what onShippingAddress saved */
  onCancel?(): void;
}

export interface ExpressCheckout {
  /** The wallets Stripe shows on this device, e.g. ['applePay', 'link']; [] for none */
  available: Promise<string[]>;
  update(total: Money): void;
  destroy(): void;
}

const expressRate = (rate: ExpressShippingRate) => ({ id: rate.id, displayName: rate.displayName, amount: toMinorUnits(rate.amount) });

/**
 * Stripe's Express Checkout Element: Apple Pay, Google Pay and Link buttons that
 * pay before the checkout form is filled. The wallet sheet collects the email and
 * addresses; onConfirm saves them and places the order, then this confirms the
 * intent in the same Elements group.
 */
export async function mountExpressCheckout(container: HTMLElement, options: ExpressCheckoutOptions): Promise<ExpressCheckout> {
  const stripe = (await loadStripeJs())(options.publishableKey);
  const mode = options.elements?.mode ?? 'payment';
  const elements = stripe.elements({
    ...elementsOptions(options.total, options.elements),
    // A subscription intent takes cards only: Apple Pay and Google Pay are cards, Link is not
    ...(options.link === false ? { paymentMethodTypes: ['card'] } : {}),
    appearance: options.appearance,
  });
  const element = elements.create('expressCheckout', {
    buttonHeight: options.buttonHeight ?? 48,
    paymentMethods: { applePay: 'auto', googlePay: 'auto', link: options.link === false ? 'never' : 'auto', paypal: 'never', amazonPay: 'never', klarna: 'never' },
    layout: { maxColumns: 3, maxRows: 1, overflow: 'auto' },
  });
  const updateAmount = (total: Money) => {
    if (mode !== 'setup') {
      elements.update({ amount: toMinorUnits(total) });
    }
  };

  let reportAvailable: (methods: string[]) => void = () => {};
  const available = new Promise<string[]>((resolve) => (reportAvailable = resolve));
  const on = (name: string, handler: (event: any) => void) => element.on && element.on(name, handler);

  on('ready', (event) => {
    const methods = (event && event.availablePaymentMethods) || {};
    reportAvailable(Object.keys(methods).filter((key) => methods[key]));
  });

  on('click', (event) => {
    if (options.onClick && options.onClick() === false) {
      // Not resolved: the sheet stays closed
      return;
    }
    const initial = options.initialRates && options.initialRates.length
      ? options.initialRates
      : [{ id: 'pending', displayName: 'Shipping', amount: { amount: '0', currency_code: options.total.currency_code } }];
    event.resolve({
      emailRequired: true,
      billingAddressRequired: true,
      ...(options.shipping ? { shippingAddressRequired: true, shippingRates: initial.map(expressRate) } : {}),
    });
  });

  on('cancel', () => options.onCancel?.());

  on('shippingaddresschange', async (event) => {
    try {
      const answer = options.onShippingAddress ? await options.onShippingAddress({ name: event.name, ...event.address }) : null;
      if (!answer || !answer.rates.length) {
        event.reject();
        return;
      }
      updateAmount(answer.total);
      event.resolve({ shippingRates: answer.rates.map(expressRate) });
    } catch {
      event.reject();
    }
  });

  on('shippingratechange', async (event) => {
    try {
      const answer = options.onShippingRate ? await options.onShippingRate(event.shippingRate.id) : null;
      if (answer) {
        updateAmount(answer.total);
      }
      event.resolve();
    } catch {
      event.reject();
    }
  });

  on('confirm', async (event) => {
    const submitted = await elements.submit();
    if (submitted.error) {
      options.onError?.(submitted.error.message || 'The payment could not be completed.');
      return;
    }
    const billing = event.billingDetails || {};
    const payment: StripePayment = {
      submit: async () => null,
      // The wallet supplied the billing details with its payment method
      confirm: (client) => confirmIntent(stripe, elements, client, { return_url: client.return_url || location.href }),
      update: updateAmount,
      destroy: () => element.destroy(),
    };
    try {
      await options.onConfirm(
        {
          walletType: event.expressPaymentType || undefined,
          email: billing.email || '',
          phone: billing.phone || undefined,
          billing: { name: billing.name, ...(billing.address || {}) },
          shipping: event.shippingAddress ? { name: event.shippingAddress.name, ...(event.shippingAddress.address || {}) } : null,
        },
        payment,
      );
    } catch {
      // The page shows the message; the sheet closes with a failure
      if (typeof event.paymentFailed === 'function') {
        event.paymentFailed({ reason: 'fail' });
      }
    }
  });

  element.mount(container);
  return {
    available,
    update: updateAmount,
    destroy: () => element.destroy(),
  };
}
