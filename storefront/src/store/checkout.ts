import type { components } from '../schema.js';
import { StorefrontError, type RequestOptions } from '../client.js';
import type { TokenStore } from '../token-store.js';
import { CART_TOKEN, type Cart } from './cart.js';

export type CheckoutManifest = components['schemas']['CheckoutManifest'];
export type CheckoutField = components['schemas']['CheckoutField'];
export type ShippingRate = components['schemas']['ShippingRate'];
export type ShippingRateList = components['schemas']['ShippingRateList'];
export type PaymentSession = components['schemas']['PaymentSession'];
export type StripeSessionClient = components['schemas']['StripeSessionClient'];
export type PayPalSessionClient = components['schemas']['PayPalSessionClient'];
export type PayPalSubscriptionSessionClient = components['schemas']['PayPalSubscriptionSessionClient'];
export type PaddleSessionClient = components['schemas']['PaddleSessionClient'];
export type AuthorizeNetSessionClient = components['schemas']['AuthorizeNetSessionClient'];
export type SavedCardSessionClient = components['schemas']['SavedCardSessionClient'];
export type SavedPaymentMethodConfig = components['schemas']['SavedPaymentMethodConfig'];
export type OfferConfig = components['schemas']['OfferConfig'];
export type PlaceOrderResult = components['schemas']['PlaceOrderResult'];
export type ConfirmResult = components['schemas']['ConfirmResult'];
export type Receipt = components['schemas']['Receipt'];
export type Money = components['schemas']['Money'];

export interface PlaceOrderInput {
  /** A gateway slug from store.info(). Leave it out for a free order. */
  payment_method?: string;
  /** E.g. `{ saved_payment_method_id }` with `payment_method: 'fct_saved_card'`, from the saved_payment_method manifest entry. */
  payment_data?: Record<string, string | number | boolean | null>;
  /** Manifest fields with `submit_to: "checkout"`, e.g. from <fct-checkout>.checkoutValues(). */
  fields?: Record<string, string | number | boolean | null>;
  /** The cart total the shopper saw. A different server total throws total_changed. */
  expected_total: Money;
}

export interface PlaceOrderOptions {
  /** Reuse the key of an attempt whose answer never arrived. Default: a new key. */
  idempotencyKey?: string;
  /** Retries of a lost or busy request, with the same key. Default 2. */
  retries?: number;
}

/** A gateway client step's result, e.g. { payment_intent: 'pi_…' } for Stripe, { paypal_order_id } or { paypal_subscription_id } for PayPal, { transaction_id: 'txn_…' } for Paddle, { data_descriptor, data_value } for Authorize.Net. */
export type ClientResult = Record<string, string>;

/** A random UUID v4 for the Idempotency-Key header. */
export function newIdempotencyKey(): string {
  const cryptoApi = (globalThis as { crypto?: Crypto }).crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return cryptoApi.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
    cryptoApi.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Errors where the first request may still have placed the order: retry with the same key. */
const isRetryable = (error: unknown) => {
  const failure = error as { status?: number; code?: string } | null;
  return !!failure && (failure.status === 0 || (failure.status ?? 0) >= 500 || failure.code === 'checkout_in_progress');
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Values for PATCH /cart/customer: manifest keys with `submit_to: "customer"`. */
export type CustomerInput = Record<string, string | null>;

type Request = <T>(path: string, init?: RequestOptions) => Promise<T>;

/**
 * The checkout form of the current cart. Every call needs a cart; with none,
 * it throws StorefrontError cart_not_found.
 */
export function checkoutApi(request: Request, tokenStore: TokenStore) {
  const call = <T>(path: string, init: RequestOptions = {}) => {
    const token = tokenStore.get(CART_TOKEN);
    if (!token) {
      return Promise.reject(new StorefrontError(404, 'cart_not_found', 'This visitor has no cart.'));
    }
    return request<T>(path, { ...init, headers: { ...init.headers, 'FCT-Cart-Token': token } });
  };

  return {
    /** The fields to show, in order. Fetch again after the country changes. */
    manifest: () => call<CheckoutManifest>('checkout/manifest'),

    /**
     * Save the shopper's details. Send only the changed keys; the others keep their value.
     * A refused value throws invalid_param with the message in `fields[key]`.
     */
    updateCustomer: (input: CustomerInput) =>
      call<{ cart: Cart }>('cart/customer', { method: 'PATCH', body: input }).then((data) => data.cart),

    /** Rates for the saved address. */
    shippingRates: () => call<ShippingRateList>('cart/shipping-rates'),

    selectShippingRate: (rateId: string) =>
      call<{ cart: Cart }>('cart/shipping-rate', { method: 'PUT', body: { rate_id: rateId } }).then((data) => data.cart),

    /**
     * Place the order. One Idempotency-Key per call: a lost answer or a busy cart is
     * retried with the same key, so the store never creates a second order.
     * Throws total_changed (new cart in `error.data.cart`) when the total moved.
     */
    async place(input: PlaceOrderInput, options: PlaceOrderOptions = {}): Promise<PlaceOrderResult> {
      const key = options.idempotencyKey ?? newIdempotencyKey();
      const retries = options.retries ?? 2;
      for (let attempt = 0; ; attempt++) {
        try {
          return await call<PlaceOrderResult>('checkout', { method: 'POST', body: input, headers: { 'Idempotency-Key': key } });
        } catch (error) {
          if (attempt >= retries || !isRetryable(error)) {
            throw error;
          }
          await wait(1000 * (attempt + 1));
        }
      }
    },

    /** Report a client_confirm result, success or failure. A decline throws payment_failed. */
    confirm: (orderUuid: string, receiptToken: string, result: ClientResult) =>
      request<ConfirmResult>('checkout/' + encodeURIComponent(orderUuid) + '/confirm', {
        method: 'POST',
        body: { ...result, receipt_token: receiptToken },
      }),

    /** The order's receipt. Needs no cart: the receipt token is the key. */
    receipt: (orderUuid: string, receiptToken: string) =>
      request<Receipt>('orders/' + encodeURIComponent(orderUuid), { query: { receipt_token: receiptToken } }),
  };
}

/**
 * Whether a field applies to the current values: true unless its `condition`
 * names another field with a different value.
 */
export function fieldApplies(field: CheckoutField, values: Record<string, string | null | undefined>): boolean {
  const condition = field.condition as { key: string; value: string } | null;
  return !condition || (values[condition.key] ?? '') === condition.value;
}
