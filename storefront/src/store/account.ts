import type { components } from '../schema.js';
import type { RequestOptions } from '../client.js';

export type Address = components['schemas']['Address'];
export type AddressInput = components['schemas']['AddressInput'];
export type Pagination = components['schemas']['Pagination'];
export type AccountOrderSummary = components['schemas']['AccountOrderSummary'];
export type AccountOrder = components['schemas']['AccountOrder'];
export type AccountTransaction = components['schemas']['AccountTransaction'];
export type AccountDownload = components['schemas']['AccountDownload'];
export type AccountSubscription = components['schemas']['AccountSubscription'];
export type AccountSubscriptionDetail = components['schemas']['AccountSubscriptionDetail'];
export type AccountCustomer = components['schemas']['SignedInCustomer'];
export type AccountLicense = components['schemas']['AccountLicense'];
export type AccountLicenseDetail = components['schemas']['AccountLicenseDetail'];
export type LicenseActivation = components['schemas']['LicenseActivation'];
export type BusinessField = { key: 'company_name' | 'vat_number' | 'legal_registration_id'; label: string; required: boolean };

export interface PageQuery {
  page?: number;
  per_page?: number;
}

export type PaymentMethodUpdateResult =
  | { status: 'updated'; subscription: AccountSubscriptionDetail }
  | { status: 'requires_action'; client_secret: string };

type Request = <T>(path: string, init?: RequestOptions) => Promise<T>;

/**
 * The signed-in customer's account. Every call needs a customer token
 * (auth.verify() keeps it); without one it throws customer_token_required.
 * Another customer's order, address or subscription throws a 404 *_not_found.
 */
export function accountApi(request: Request) {
  const page = (query: PageQuery = {}) => ({ page: query.page, per_page: query.per_page });
  const licensePath = (key: string) => `me/licenses/${encodeURIComponent(key)}`;

  /**
   * License keys (FluentCart Pro). Call only when `store.info()` reports
   * `features.licenses`; otherwise it throws licenses_unavailable, or http_404
   * when the store has no FluentCart Pro (or an older one) and so no such route.
   */
  const licenses = Object.assign(
    (query: PageQuery = {}) =>
      request<{ licenses: AccountLicense[]; pagination: Pagination }>('me/licenses', { query: page(query) }),
    {
      /** The license with the sites it is active on. */
      get: (key: string) => request<{ license: AccountLicenseDetail }>(licensePath(key)),
      /** `siteUrl`: an activation's `site_url`. Frees one activation; returns the license as it is now. */
      deactivateSite: (key: string, siteUrl: string) =>
        request<{ license: AccountLicenseDetail }>(`${licensePath(key)}/deactivate-site`, { method: 'POST', body: { site_url: siteUrl } }),
    },
  );

  return {
    get: () => request<{ customer: AccountCustomer }>('me'),

    /** A name left out keeps its value. */
    update: (input: { first_name?: string; last_name?: string }) =>
      request<{ customer: AccountCustomer }>('me', { method: 'PATCH', body: input }),

    addresses: {
      /** `business_fields`: the company, VAT and registration fields a billing address asks for. */
      list: () => request<{ addresses: Address[]; business_fields: BusinessField[] }>('me/addresses'),
      /** The first address of a type becomes its primary. */
      create: (input: AddressInput) => request<{ address: Address }>('me/addresses', { method: 'POST', body: input }),
      /** Replaces the address; its type and primary flag stay. A business field left out keeps its value. */
      update: (id: number, input: AddressInput) =>
        request<{ address: Address }>(`me/addresses/${id}`, { method: 'PUT', body: input }),
      makePrimary: (id: number) => request<{ addresses: Address[] }>(`me/addresses/${id}/primary`, { method: 'POST' }),
      /** A primary address and the last address throw address_not_deleted. */
      delete: (id: number) => request<{ addresses: Address[] }>(`me/addresses/${id}`, { method: 'DELETE' }),
    },

    orders: {
      list: (query: PageQuery & { search?: string } = {}) =>
        request<{ orders: AccountOrderSummary[]; pagination: Pagination }>('me/orders', {
          query: { ...page(query), search: query.search },
        }),
      get: (uuid: string) => request<{ order: AccountOrder }>(`me/orders/${encodeURIComponent(uuid)}`),
    },

    /** Files of paid orders. Each link lasts one hour, so fetch the list when the page shows it. */
    downloads: (query: PageQuery = {}) =>
      request<{ downloads: AccountDownload[]; pagination: Pagination }>('me/downloads', { query: page(query) }),

    licenses,

    subscriptions: {
      list: (query: PageQuery = {}) =>
        request<{ subscriptions: AccountSubscription[]; pagination: Pagination }>('me/subscriptions', { query: page(query) }),
      get: (uuid: string) => request<{ subscription: AccountSubscriptionDetail }>(`me/subscriptions/${encodeURIComponent(uuid)}`),
      /** Throws subscription_not_cancellable when `can_cancel` is false. */
      cancel: (uuid: string) =>
        request<{ subscription: AccountSubscriptionDetail }>(`me/subscriptions/${encodeURIComponent(uuid)}/cancel`, { method: 'POST' }),
      /**
       * Put a new card on the subscription. `paymentMethod` is what the gateway's
       * browser library made; `@fluent-cart/storefront/stripe` has mountStripeCardUpdate().
       */
      updatePaymentMethod: (uuid: string, paymentMethod: { id: string } & Record<string, unknown>, verificationStatus: 'verify' | 'verified' = 'verify') =>
        request<PaymentMethodUpdateResult>(`me/subscriptions/${encodeURIComponent(uuid)}/payment-method`, {
          method: 'POST',
          body: { payment_method: paymentMethod, verification_status: verificationStatus },
        }),
    },
  };
}

export type AccountApi = ReturnType<typeof accountApi>;
