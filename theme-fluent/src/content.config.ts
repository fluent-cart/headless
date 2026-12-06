import { defineCollection } from 'astro:content';
import { fluentCartLoader } from '@fluent-cart/astro/loader';

export const collections = {
  // Every published product, fetched at build time. One page per product.
  products: defineCollection({ loader: fluentCartLoader() }),
};
