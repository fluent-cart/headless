/**
 * What the header's search panel offers: theme.search's popular searches, the top collections,
 * featured products (theme.search.featured slugs, else the newest with a picture), and the pages
 * matched by name as the shopper types (every collection, and journal posts when there are any).
 */
import type { Product } from '@fluent-cart/storefront';
import type { CollectionSummary } from './catalog';

interface Link { label: string; href: string }
export interface SearchPanel {
  popular: string[];
  links: Link[];
  featured: Product[];
  suggestions: (Link & { group: string })[];
}

export function searchPanel(
  products: Product[],
  collections: CollectionSummary[],
  settings: { popular: string[]; featured: string[]; collections: number },
  posts: { title: string; href: string }[] = [],
): SearchPanel {
  const withProducts = collections.filter((collection) => collection.products.length > 0);
  const top = [...withProducts].sort((a, b) => b.products.length - a.products.length).slice(0, settings.collections);
  const bySlug = (slug: string) => products.find((product) => product.slug === slug);
  const chosen = settings.featured.map(bySlug).filter((product): product is Product => Boolean(product && product.images.length));
  const newest = [...products]
    .filter((product) => product.images.length)
    .sort((a, b) => (Date.parse(b.created_at ?? '') || 0) - (Date.parse(a.created_at ?? '') || 0));
  return {
    popular: settings.popular,
    links: top.map((collection) => ({ label: collection.name, href: `/collections/${collection.slug}/` })),
    featured: (chosen.length ? chosen : newest).slice(0, 4),
    suggestions: [
      ...withProducts.map((collection) => ({ label: collection.name, href: `/collections/${collection.slug}/`, group: 'Collections' })),
      ...posts.map((post) => ({ label: post.title, href: post.href, group: 'Journal' })),
    ],
  };
}
