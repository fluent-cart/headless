import { getCollection } from 'astro:content';
import type { Product } from '@fluent-cart/storefront';

/** Every product from the build-time catalog, in catalog order */
export async function catalog(): Promise<Product[]> {
  return (await getCollection('products')).map((entry) => entry.data as Product);
}

export interface CollectionSummary {
  slug: string;
  name: string;
  type: string;
  products: Product[];
}

/** The collections the catalog's products belong to, each with its products, by product count */
export function collectionsOf(products: Product[], type: 'category' | 'brand' = 'category'): CollectionSummary[] {
  const bySlug = new Map<string, CollectionSummary>();
  for (const product of products) {
    for (const collection of product.collections) {
      if (collection.type !== type) continue;
      const entry = bySlug.get(collection.slug) ?? { slug: collection.slug, name: collection.name, type: collection.type, products: [] };
      entry.products.push(product);
      bySlug.set(collection.slug, entry);
    }
  }
  return [...bySlug.values()].sort((a, b) => b.products.length - a.products.length);
}
