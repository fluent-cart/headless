/**
 * The store on the server: the catalog at build time (and when the rebuild hook revalidates).
 * Prices, stock and totals in the cart and checkout always come live from the store, in the browser.
 */
import { createClient, type Product } from '@fluent-cart/storefront';

const storeUrl = process.env.NEXT_PUBLIC_FCT_STORE_URL;
const storeKey = process.env.NEXT_PUBLIC_FCT_STORE_KEY;

export function store() {
  if (!storeUrl || !storeKey) {
    throw new Error('Set NEXT_PUBLIC_FCT_STORE_URL and NEXT_PUBLIC_FCT_STORE_KEY in .env (see .env.example).');
  }
  return createClient({ storeUrl, storeKey });
}

let products: Promise<Product[]> | null = null;

/** Every published product, read once per build */
export function catalog(): Promise<Product[]> {
  if (!products) {
    products = (async () => {
      const all: Product[] = [];
      for await (const product of store().store.product.listAll()) all.push(product);
      return all;
    })();
  }
  return products;
}

export interface CollectionSummary { slug: string; name: string; products: Product[] }

/** Collections with their products, the largest first (category collections only) */
export function collectionsOf(list: Product[]): CollectionSummary[] {
  const map = new Map<string, CollectionSummary>();
  for (const product of list) {
    for (const ref of product.collections) {
      if (ref.type !== 'category') continue;
      const entry = map.get(ref.slug) ?? { slug: ref.slug, name: ref.name, products: [] };
      entry.products.push(product);
      map.set(ref.slug, entry);
    }
  }
  return [...map.values()].sort((a, b) => b.products.length - a.products.length);
}

export const money = (value: { amount: string; currency_code: string }) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: value.currency_code }).format(Number(value.amount));

export function priceText(product: Product) {
  const range = product.price_range;
  if (!range) return '';
  return range.min.amount === range.max.amount ? money(range.min) : `From ${money(range.min)}`;
}

/** srcset from the store's image sizes, narrowest first */
export const srcset = (image: Product['images'][number]) =>
  image.sizes.length ? image.sizes.map((size) => `${size.url} ${size.width}w`).join(', ') : undefined;
