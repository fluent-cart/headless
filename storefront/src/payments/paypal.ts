/**
 * PayPal Buttons for a client_confirm session: `@fluent-cart/storefront/paypal`.
 * The PayPal JS SDK loads only when this module mounts, so a page that never
 * shows PayPal never downloads it.
 */

import type { PayPalSubscriptionSessionClient } from '../store/checkout.js';

const PAYPAL_JS = 'https://www.paypal.com/sdk/js';

/* The part of the PayPal JS SDK this adapter uses. */
interface PayPalButtonsInstance {
  isEligible(): boolean;
  render(container: HTMLElement): Promise<void>;
  close(): Promise<void>;
}
interface PayPalNamespace {
  Buttons(options: Record<string, unknown>): PayPalButtonsInstance;
}

interface PayPalSubscriptionActions {
  subscription: { create(options: Record<string, unknown>): Promise<string> };
}

let loaded: { src: string; promise: Promise<PayPalNamespace> } | null = null;

/** `client.mode` of the paypal gateway for a subscription cart; a one-time cart has none. */
export type PayPalMode = 'payment' | 'subscription';

/**
 * The SDK URL: one-time capture in the order currency, or a PayPal subscription
 * (vault=true&intent=subscription, as the WordPress checkout loads it). `sdkParams`
 * are the store's own SDK settings (`client.sdk_params` in store.info()), such as
 * disable-funding; they never replace the client id, currency, intent or vault.
 */
export function payPalSdkUrl(clientId: string, currency: string, sdkParams: Record<string, string> = {}, mode: PayPalMode = 'payment'): string {
  const fixed: Record<string, string> =
    mode === 'subscription' ? { 'client-id': clientId, vault: 'true', intent: 'subscription' } : { 'client-id': clientId, currency: currency.toUpperCase(), intent: 'capture' };
  const extra = { ...sdkParams };
  for (const key of ['client-id', 'currency', 'intent', 'vault']) {
    delete extra[key];
  }
  const query = new URLSearchParams({ components: 'buttons', ...extra, ...fixed });
  return PAYPAL_JS + '?' + query.toString();
}

/**
 * Load the PayPal JS SDK once per page. The SDK is bound to one currency,
 * so another currency replaces the loaded script.
 */
export function loadPayPalJs(clientId: string, currency: string, sdkParams: Record<string, string> = {}, mode: PayPalMode = 'payment'): Promise<PayPalNamespace> {
  const src = payPalSdkUrl(clientId, currency, sdkParams, mode);
  if (loaded && loaded.src === src) {
    return loaded.promise;
  }
  if (loaded) {
    document.querySelector('script[data-fct-paypal-sdk]')?.remove();
    delete (globalThis as { paypal?: PayPalNamespace }).paypal;
  }

  const promise = new Promise<PayPalNamespace>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.setAttribute('data-fct-paypal-sdk', '');
    script.onload = () => {
      const paypal = (globalThis as { paypal?: PayPalNamespace }).paypal;
      if (paypal) {
        resolve(paypal);
      } else {
        // An SDK error script (e.g. a wrong client id): the next mount tries again
        loaded = null;
        reject(new Error('The PayPal SDK did not load.'));
      }
    };
    script.onerror = () => {
      loaded = null;
      reject(new Error('The PayPal SDK could not be loaded.'));
    };
    document.head.appendChild(script);
  });
  loaded = { src, promise };
  return promise;
}

export interface PayPalMountOptions {
  /** `client.client_id` of the paypal gateway in store.info() */
  clientId: string;
  /** The cart total's currency code */
  currency: string;
  /** `client.sdk_params` of the paypal gateway in store.info() */
  sdkParams?: Record<string, string>;
  /** `client.mode` of the paypal gateway for this cart. subscription uses createSubscription. */
  mode?: PayPalMode;
  /**
   * Place the order (store.checkout.place) and resolve to the session's
   * `client.paypal_order_id`. A rejection closes the popup; show the error yourself.
   */
  createOrder?(): Promise<string>;
  /**
   * Subscription mode: place the order and resolve to the session's `client`
   * (a PayPalSubscriptionSessionClient). The buttons create the PayPal subscription from it.
   */
  createSubscription?(): Promise<PayPalSubscriptionSessionClient>;
  /**
   * The buyer approved: call store.checkout.confirm with { paypal_order_id }, or
   * { paypal_subscription_id } in subscription mode. The server captures or activates.
   */
  onApprove(id: string): Promise<void>;
  /** The buyer closed the popup. The order stays pending and the cart stays open. */
  onCancel?(): void;
  onError?(error: Error): void;
  /** https://developer.paypal.com/sdk/js/reference/#style */
  style?: Record<string, unknown>;
}

export interface PayPalPayment {
  destroy(): void;
}

/** Render PayPal Buttons. Their click places the order, so the page needs no Pay button for PayPal. */
export async function mountPayPal(container: HTMLElement, options: PayPalMountOptions): Promise<PayPalPayment> {
  const subscription = options.mode === 'subscription';
  const paypal = await loadPayPalJs(options.clientId, options.currency, options.sdkParams, subscription ? 'subscription' : 'payment');
  const create = subscription
    ? {
        createSubscription: async (_data: unknown, actions: PayPalSubscriptionActions) => {
          const client = await options.createSubscription!();
          // The same call the WordPress checkout makes; custom_id binds it to the order's subscription
          return actions.subscription.create({
            plan_id: client.plan_id,
            custom_id: client.custom_id,
            application_context: client.brand_name ? { shipping_preference: 'NO_SHIPPING', brand_name: client.brand_name } : { shipping_preference: 'NO_SHIPPING' },
          });
        },
      }
    : { createOrder: () => options.createOrder!() };
  const buttons = paypal.Buttons({
    style: options.style ?? { shape: 'pill', layout: 'vertical', label: 'paypal' },
    ...create,
    onApprove: (data: { orderID: string; subscriptionID?: string }) => options.onApprove(subscription ? data.subscriptionID ?? '' : data.orderID),
    onCancel: () => options.onCancel?.(),
    onError: (error: unknown) => options.onError?.(error instanceof Error ? error : new Error(String(error))),
  });
  if (!buttons.isEligible()) {
    throw new Error('PayPal is not available for this order.');
  }
  await buttons.render(container);

  return {
    destroy() {
      buttons.close().catch(() => undefined);
      container.replaceChildren();
    },
  };
}
