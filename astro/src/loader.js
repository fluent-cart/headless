import { createClient, memoryStore } from '@fluent-cart/storefront';

/**
 * Astro content loader for FluentCart products. Each entry's id is the
 * product slug and its data is the Storefront API product.
 *
 *   // src/content.config.ts
 *   export const collections = { products: defineCollection({ loader: fluentCartLoader() }) };
 *
 * With `incremental: true`, a rebuild asks only for products changed since the
 * last sync (`updated_since`). A product that was unpublished since then stays
 * until the next full sync, so run a full build after removing products.
 *
 * @param {{
 *   storeUrl?: string,
 *   storeKey?: string,
 *   currency?: string,
 *   collection?: string,
 *   incremental?: boolean,
 * }} [options] storeUrl and storeKey default to the fluentCart() integration's settings
 */
export function fluentCartLoader(options = {}) {
  return {
    name: 'fluent-cart-products',
    load: async ({ store, meta, logger, parseData, generateDigest }) => {
      const config = options.storeUrl && options.storeKey
        ? options
        : { ...(await import('virtual:fluent-cart/config')).default, ...options };
      const client = createClient({ storeUrl: config.storeUrl, storeKey: config.storeKey, tokenStore: memoryStore() });

      const since = options.incremental ? meta.get('synced_at') : undefined;
      if (!since) {
        store.clear();
      }

      // The cursor is the newest server updated_at seen, never this machine's
      // clock: a clock ahead of the server would skip products
      let newest = since;
      let count = 0;
      for await (const product of client.store.product.listAll({
        currency: options.currency,
        collection: options.collection,
        updated_since: since,
      })) {
        if (since) {
          // A renamed product: drop the entry under its old slug
          for (const [id, entry] of store.entries()) {
            if (id !== product.slug && entry.data.id === product.id) {
              store.delete(id);
            }
          }
        }
        const data = await parseData({ id: product.slug, data: product });
        store.set({ id: product.slug, data, digest: generateDigest(product) });
        if (product.updated_at && (!newest || product.updated_at > newest)) {
          newest = product.updated_at;
        }
        count++;
      }

      if (newest) {
        meta.set('synced_at', newest);
      }
      logger.info(since ? `Updated ${count} products changed since ${since}` : `Loaded ${count} products`);
    },
  };
}
