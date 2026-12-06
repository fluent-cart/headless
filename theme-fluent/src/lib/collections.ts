import type { Product } from '@fluent-cart/storefront';
import type { CollectionSummary } from './catalog';
import { theme } from '../config/theme';

/**
 * The product whose image stands for a collection: the configured one, else the
 * first physical product with an image (digital products often show text-heavy
 * covers), else any product with an image.
 */
export function coverProduct(collection: CollectionSummary, overrides: Record<string, string> = theme.collectionImages, taken: Set<number> = new Set()): Product | null {
  const withImage = collection.products.filter((product) => product.images.length > 0);
  const chosen = overrides[collection.slug] && withImage.find((product) => product.slug === overrides[collection.slug]);
  if (chosen) {
    return chosen;
  }
  // A product another tile already shows comes last: two tiles with one photo read as a mistake
  const fresh = withImage.filter((product) => !taken.has(product.id));
  const pool = fresh.length ? fresh : withImage;
  return pool.find((product) => product.fulfillment_type === 'physical') || pool[0] || null;
}

/**
 * Collections that each show a different cover, in order: one whose only
 * possible cover another already shows is left out (two tiles with one photo
 * read as a mistake). Configured covers always count.
 */
export function distinctCovers(collections: CollectionSummary[], limit: number, overrides: Record<string, string> = theme.collectionImages): { collection: CollectionSummary; cover: Product }[] {
  const taken = new Set<number>();
  const picked: { collection: CollectionSummary; cover: Product }[] = [];
  for (const collection of collections) {
    if (picked.length >= limit) {
      break;
    }
    const cover = coverProduct(collection, overrides, taken);
    if (!cover || (taken.has(cover.id) && !overrides[collection.slug])) {
      continue;
    }
    taken.add(cover.id);
    picked.push({ collection, cover });
  }
  return picked;
}

/** One cover per collection, in order, never the same product twice when another is free */
export function coversFor(collections: CollectionSummary[], overrides: Record<string, string> = theme.collectionImages): (Product | null)[] {
  const taken = new Set<number>();
  return collections.map((collection) => {
    const cover = coverProduct(collection, overrides, taken);
    if (cover) {
      taken.add(cover.id);
    }
    return cover;
  });
}
