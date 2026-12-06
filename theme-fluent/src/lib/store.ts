import { getClient } from '@fluent-cart/astro/client';

export interface ThemeStoreInfo { name: string; currency: string; currencies: string[] }

/** The store's name and currencies, read once per build */
let info: Promise<ThemeStoreInfo> | null = null;
export function storeInfo(): Promise<ThemeStoreInfo> {
  info ??= getClient()
    .store.info()
    .then((data) => ({ name: data.store.name, currency: data.store.currency, currencies: data.store.currencies }))
    .catch(() => ({ name: 'Store', currency: 'USD', currencies: [] }));
  return info;
}
