import type { components } from '../schema.js';
import { StorefrontError, type RequestOptions } from '../client.js';
import type { TokenStore } from '../token-store.js';

export type Cart = components['schemas']['Cart'];
export type CartLine = components['schemas']['CartLine'];
export type CartLineSubscription = components['schemas']['CartLineSubscription'];
export type CartCoupon = components['schemas']['CartCoupon'];
export type Handoff = components['schemas']['Handoff'];

type Request = <T>(path: string, init?: RequestOptions) => Promise<T>;

/** Token store key of the cart token. */
export const CART_TOKEN = 'cart_token';

const isCartNotFound = (error: unknown) => (error as { code?: string } | null)?.code === 'cart_not_found';

export function cartApi(request: Request, tokenStore: TokenStore) {
  let creating: Promise<Cart> | null = null;

  // Parallel first writes share one new cart, so no item lands in an orphaned one
  const create = (input: { currency?: string } = {}) => {
    if (!creating) {
      creating = request<{ cart_token: string; cart: Cart }>('cart', { method: 'POST', body: input })
        .then((data) => {
          tokenStore.set(CART_TOKEN, data.cart_token);
          return data.cart;
        })
        .finally(() => {
          creating = null;
        });
    }
    return creating;
  };

  const call = (token: string, path: string, init: RequestOptions = {}) =>
    request<{ cart: Cart }>(path, { ...init, headers: { ...init.headers, 'FCT-Cart-Token': token } }).then((data) => data.cart);

  const startCart = async () => {
    await create();
    return tokenStore.get(CART_TOKEN) as string;
  };

  /**
   * startsCart: an add can start a new cart when there is none, or when the old one
   * expired or was completed. A call on a line or coupon cannot; it forgets the token
   * and throws cart_not_found.
   */
  const write = async (path: string, init: RequestOptions, startsCart: boolean) => {
    const token = tokenStore.get(CART_TOKEN) || (startsCart ? await startCart() : null);
    if (!token) {
      throw new StorefrontError(404, 'cart_not_found', 'This visitor has no cart.');
    }
    try {
      return await call(token, path, init);
    } catch (error) {
      if (!isCartNotFound(error)) {
        throw error;
      }
      // A parallel call may already have replaced the token
      if (tokenStore.get(CART_TOKEN) === token) {
        tokenStore.remove(CART_TOKEN);
      }
      if (!startsCart) {
        throw error;
      }
      return call(tokenStore.get(CART_TOKEN) || (await startCart()), path, init);
    }
  };

  return {
    /** Start a new cart and keep its token. */
    create,

    /**
     * The current cart, or null when this visitor has none yet. Reading never
     * creates a cart; a token the store no longer knows is forgotten.
     */
    async retrieve(): Promise<Cart | null> {
      const token = tokenStore.get(CART_TOKEN);
      if (!token) {
        return null;
      }
      try {
        return await call(token, 'cart');
      } catch (error) {
        if (isCartNotFound(error)) {
          tokenStore.remove(CART_TOKEN);
          return null;
        }
        throw error;
      }
    },

    /** Add a variant. Adds to the line when the variant is already in the cart. */
    addItem: (input: { variation_id: number; quantity?: number }) => write('cart/items', { method: 'POST', body: input }, true),

    /** Set a line's quantity. 0 removes it. Throws cart_not_found when the cart is gone. */
    updateItem: (key: string, quantity: number) =>
      write('cart/items/' + encodeURIComponent(key), { method: 'PATCH', body: { quantity } }, false),

    removeItem: (key: string) => write('cart/items/' + encodeURIComponent(key), { method: 'DELETE' }, false),

    /** Throws StorefrontError invalid_param with the reason in `fields.code` when the code does not apply. */
    applyCoupon: (code: string) => write('cart/coupons', { method: 'POST', body: { code } }, true),

    removeCoupon: (code: string) => write('cart/coupons/' + encodeURIComponent(code), { method: 'DELETE' }, false),

    /**
     * Add an order bump: `config.offer_id` of an `offer` manifest entry (FluentCart Pro).
     * An offer the store's rules refuse for this cart throws invalid_param with the reason in `fields.id`.
     */
    addOffer: (offerId: number) => write('cart/offers/' + encodeURIComponent(String(offerId)), { method: 'POST' }, false),

    removeOffer: (offerId: number) => write('cart/offers/' + encodeURIComponent(String(offerId)), { method: 'DELETE' }, false),

    /**
     * A single-use link that opens the store's WordPress checkout with this cart,
     * for `checkout_mode: "hosted"`. Send the browser to `url` within 15 minutes.
     */
    async handoff(): Promise<Handoff> {
      const token = tokenStore.get(CART_TOKEN);
      if (!token) {
        throw new StorefrontError(404, 'cart_not_found', 'This visitor has no cart.');
      }
      return request<Handoff>('cart/handoff', { method: 'POST', headers: { 'FCT-Cart-Token': token } });
    },

    /** Forget the cart on this device, e.g. after the order is placed. */
    forget: () => tokenStore.remove(CART_TOKEN),
  };
}
