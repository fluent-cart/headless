import type { components } from '../schema.js';
import type { RequestOptions } from '../client.js';
import type { TokenStore } from '../token-store.js';
import { CART_TOKEN, type Cart } from './cart.js';

export type SignInResult = components['schemas']['SignInResult'];
export type SignedInCustomer = components['schemas']['SignedInCustomer'];

/** Token store key of the customer token. The client sends it on every call. */
export const CUSTOMER_TOKEN = 'customer_token';

/** Token store key of the signed-in customer's name and email, for a header greeting. */
export const CUSTOMER = 'customer';

/** Token store key of the customer token's expiry (ISO 8601 UTC). */
export const CUSTOMER_TOKEN_EXPIRES = 'customer_token_expires_at';

type Request = <T>(path: string, init?: RequestOptions) => Promise<T>;

/** Customer sign-in by an emailed 6-digit code. */
export function authApi(request: Request, tokenStore: TokenStore) {
  const forget = () => {
    tokenStore.remove(CUSTOMER_TOKEN);
    tokenStore.remove(CUSTOMER);
    tokenStore.remove(CUSTOMER_TOKEN_EXPIRES);
  };

  // The store serves an expired token's calls as a guest, so the page must not show a signed-in customer
  const isSignedIn = () => {
    if (!tokenStore.get(CUSTOMER_TOKEN)) {
      return false;
    }
    if (Date.parse(tokenStore.get(CUSTOMER_TOKEN_EXPIRES) ?? '') <= Date.now()) {
      forget();
      return false;
    }
    return true;
  };

  return {
    /** Ask for a code. Resolves the same way for every email, known or not. */
    requestCode: (email: string) => request<{ message: string }>('auth/code', { method: 'POST', body: { email } }),

    /**
     * Trade the code for a customer token and keep it. The visitor's cart, when
     * there is one, is linked to the customer and comes back as `cart`.
     * Throws invalid_code, or too_many_attempts after five wrong codes.
     */
    async verify(email: string, code: string): Promise<{ customer: SignedInCustomer; cart: Cart | null; created: boolean }> {
      const cartToken = tokenStore.get(CART_TOKEN);
      const result = await request<SignInResult>('auth/verify', {
        method: 'POST',
        body: { email, code },
        headers: cartToken ? { 'FCT-Cart-Token': cartToken } : {},
      });
      tokenStore.set(CUSTOMER_TOKEN, result.customer_token);
      tokenStore.set(CUSTOMER_TOKEN_EXPIRES, result.expires_at);
      tokenStore.set(CUSTOMER, JSON.stringify(result.customer));

      return { customer: result.customer, cart: result.cart ?? null, created: result.created === true };
    },

    /**
     * Revoke the token on the store and forget it here, even when the store cannot be reached.
     * The cart goes too: sign-in put the customer's name and email on it.
     */
    async logout(): Promise<void> {
      if (!tokenStore.get(CUSTOMER_TOKEN)) {
        forget();
        return;
      }
      try {
        await request('auth/logout', { method: 'POST' });
      } finally {
        forget();
        tokenStore.remove(CART_TOKEN);
      }
    },

    /** The signed-in customer saved at sign-in, or null. Makes no request. */
    customer(): SignedInCustomer | null {
      const saved = tokenStore.get(CUSTOMER);
      if (!saved || !isSignedIn()) {
        return null;
      }
      try {
        return JSON.parse(saved) as SignedInCustomer;
      } catch {
        return null;
      }
    },

    isSignedIn,
  };
}
