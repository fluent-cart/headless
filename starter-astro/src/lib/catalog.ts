import type { Product } from '@fluent-cart/storefront';

/** The collections the products belong to, once each, by name. */
export function collectionsOf(products: Product[]): { slug: string; name: string }[] {
  const bySlug = new Map<string, string>();
  for (const product of products) {
    for (const collection of product.collections) {
      bySlug.set(collection.slug, collection.name);
    }
  }
  return [...bySlug].map(([slug, name]) => ({ slug, name })).sort((a, b) => a.name.localeCompare(b.name));
}
