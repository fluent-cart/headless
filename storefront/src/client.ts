import type { components } from './schema.js';
import { localStorageStore, type TokenStore } from './token-store.js';
import { productApi } from './store/product.js';
import { collectionApi } from './store/collection.js';
import { cartApi } from './store/cart.js';
import { checkoutApi } from './store/checkout.js';
import { authApi, CUSTOMER_TOKEN } from './store/auth.js';
import { accountApi } from './store/account.js';

export type StoreInfo = components['schemas']['StoreInfo'];
export type Money = components['schemas']['Money'];
export type Gateway = components['schemas']['Gateway'];
export type ErrorEnvelope = components['schemas']['ErrorEnvelope'];

export interface ClientOptions {
  /** WordPress site URL, e.g. https://shop.example.com */
  storeUrl: string;
  /** Public store key from Settings → Storefront API */
  storeKey: string;
  tokenStore?: TokenStore;
  /** Defaults to the global fetch */
  fetch?: typeof fetch;
}

/** Any non-2xx answer. `code` is the API's stable error code. */
export class StorefrontError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: Record<string, string>;
  /** The whole error body, e.g. the new `cart` of a total_changed error. */
  readonly data: unknown;

  constructor(status: number, code: string, message: string, fields: Record<string, string> = {}, data: unknown = null) {
    super(message);
    this.name = 'StorefrontError';
    this.status = status;
    this.code = code;
    this.fields = fields;
    this.data = data;
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  query?: Record<string, string | number | null | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  /** Cancels the call: it then throws a StorefrontError with code `aborted` */
  signal?: AbortSignal;
}

export function createClient(options: ClientOptions) {
  const base = options.storeUrl.replace(/\/+$/, '') + '/wp-json/fluent-cart/v2/storefront/';
  const doFetch = options.fetch ?? globalThis.fetch.bind(globalThis);
  const tokenStore = options.tokenStore ?? localStorageStore();

  async function request<T>(path: string, init: RequestOptions = {}): Promise<T> {
    const url = new URL(path.replace(/^\/+/, ''), base);
    for (const [key, value] of Object.entries(init.query ?? {})) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }

    const headers: Record<string, string> = { Accept: 'application/json', 'FCT-Store-Key': options.storeKey };
    // A signed-in customer's calls run as them: their cart, prices and checkout
    const customerToken = tokenStore.get(CUSTOMER_TOKEN);
    if (customerToken) {
      headers['FCT-Customer-Token'] = customerToken;
    }
    Object.assign(headers, init.headers);
    if (init.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    let response: Response;
    try {
      response = await doFetch(url.toString(), {
        method: init.method ?? 'GET',
        headers,
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
        ...(init.signal ? { signal: init.signal } : {}),
      });
    } catch (error) {
      if (init.signal?.aborted) {
        throw new StorefrontError(0, 'aborted', 'The request was cancelled.');
      }
      // A CORS rejection or a down server: the browser hides the reason
      throw new StorefrontError(0, 'network_error', error instanceof Error ? error.message : 'Network error');
    }

    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const envelope = (data as ErrorEnvelope | null)?.error;
      throw new StorefrontError(
        response.status,
        envelope?.code ?? 'http_' + response.status,
        envelope?.message ?? response.statusText,
        (envelope?.fields as Record<string, string> | undefined) ?? {},
        data,
      );
    }

    return data as T;
  }

  return {
    request,
    tokenStore,
    store: {
      /** Store name, currencies, countries and gateways */
      info: () => request<StoreInfo>('store'),
      product: productApi(request),
      collection: collectionApi(request),
      cart: cartApi(request, tokenStore),
      checkout: checkoutApi(request, tokenStore),
    },
    /** Customer sign-in by emailed code */
    auth: authApi(request, tokenStore),
    /** The signed-in customer's profile, addresses, orders, downloads and subscriptions */
    account: accountApi(request),
  };
}

export type StorefrontClient = ReturnType<typeof createClient>;
