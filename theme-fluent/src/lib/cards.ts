import type { Product, Variant } from '@fluent-cart/storefront';
import { theme } from '../config/theme';

/** A variant name without a trailing number: "Stripe 3" → "stripe", "Version 12" → "version" */
const baseName = (title: string) => title.trim().toLowerCase().replace(/[\s#-]*\d+$/, '').trim();

/**
 * Whether swatches help: the variants' names say more than a number ("Stripe 1",
 * "Stripe 2" are near-identical shots of one product). 'always'/'never' override.
 */
export function swatchesWorthShowing(variants: { title: string }[], mode: 'auto' | 'always' | 'never' = theme.swatches): boolean {
  if (mode !== 'auto') {
    return mode === 'always' && variants.length > 1;
  }
  return new Set(variants.map((variant) => baseName(variant.title))).size > 1;
}

/** Variants worth a swatch: in stock or not, each with its own picture, one per picture */
export function swatchVariants(product: Product): Variant[] {
  const seen = new Set<string>();
  return product.variants.filter((variant) => {
    if (!variant.image || seen.has(variant.image.url)) {
      return false;
    }
    seen.add(variant.image.url);
    return true;
  });
}

export type Badge = 'sold-out' | 'sale' | 'new';

/** The card's one badge: sold out, else sale, else new, else none */
export function badge(product: Product, now: number = Date.now(), newDays: number = theme.newDays): Badge | null {
  if (!product.in_stock) {
    return 'sold-out';
  }
  if (product.variants.some((variant) => variant.compare_at_price && Number(variant.compare_at_price.amount) > Number(variant.price.amount))) {
    return 'sale';
  }
  const created = product.created_at ? Date.parse(product.created_at) : NaN;
  return created && now - created <= newDays * 864e5 ? 'new' : null;
}

/** What the quick button does: add the only variant, open the quick view, or nothing (sold out) */
export function quickAction(product: Product): { kind: 'add'; variantId: number } | { kind: 'options' } | null {
  if (!product.in_stock) {
    return null;
  }
  const buyable = product.variants.filter((variant) => variant.in_stock);
  if (product.variants.length === 1 && buyable.length === 1) {
    return { kind: 'add', variantId: buyable[0].id };
  }
  return buyable.length ? { kind: 'options' } : null;
}
