import { getClient } from '@fluent-cart/astro/client';

export interface ThemeStoreInfo { name: string; logo: string | null; currency: string; currencies: string[] }

/** The store's name, logo and currencies, read once per build */
let info: Promise<ThemeStoreInfo> | null = null;
export function storeInfo(): Promise<ThemeStoreInfo> {
  info ??= getClient()
    .store.info()
    .then((data) => ({ name: data.store.name, logo: data.store.logo || null, currency: data.store.currency, currencies: data.store.currencies }))
    .catch(() => ({ name: 'Store', logo: null, currency: 'USD', currencies: [] }));
  return info;
}
