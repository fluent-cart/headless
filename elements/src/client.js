import { createClient } from '@fluent-cart/storefront';
// The store: the Astro integration's settings in an Astro site, else NEXT_PUBLIC_FCT_STORE_URL and _KEY (package.json imports)
import config from '#fluent-cart/config';

let client;

/**
 * Token store on a first-party cookie of this site, so a server-rendered
 * page (cookieStore(Astro.cookies)) reads the token the browser saved.
 *
 * @returns {import('@fluent-cart/storefront').TokenStore}
 */
export function documentCookieStore() {
  const name = (key) => 'fct_' + key;
  const secure = location.protocol === 'https:' ? '; Secure' : '';

  return {
    get(key) {
      const pair = document.cookie.split('; ').find((part) => part.startsWith(name(key) + '='));
      return pair ? decodeURIComponent(pair.slice(name(key).length + 1)) : undefined;
    },
    set(key, value) {
      document.cookie = `${name(key)}=${encodeURIComponent(value)}; path=/; max-age=2592000; SameSite=Lax${secure}`;
    },
    remove(key) {
      document.cookie = `${name(key)}=; path=/; max-age=0; SameSite=Lax${secure}`;
    },
  };
}

/**
 * The shared Storefront API client for this site.
 *
 * @param {import('@fluent-cart/storefront').TokenStore} [tokenStore] e.g. cookieStore(Astro.cookies) during SSR
 */
export function getClient(tokenStore) {
  if (tokenStore) {
    return createClient({ ...config, tokenStore });
  }
  if (!client) {
    client = createClient(typeof document === 'undefined' ? config : { ...config, tokenStore: documentCookieStore() });
  }

  return client;
}
