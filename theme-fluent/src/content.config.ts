import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { fluentCartLoader } from '@fluent-cart/astro/loader';
import { contentFolder } from './lib/content';

// A brand overlay (FCT_THEME_DIR) may bring content: content/pages/*.md and content/journal/*.md.
// A collection exists only when its folder does, so the plain theme has no page or journal route.
const pagesFolder = contentFolder('pages');
const journalFolder = contentFolder('journal');

export const collections = {
  // Every published product, fetched at build time. One page per product.
  products: defineCollection({ loader: fluentCartLoader() }),
  // /<slug>/: Our Story, FAQ, Shipping & Returns…
  ...(pagesFolder ? { pages: defineCollection({
    loader: glob({ pattern: '**/*.md', base: pagesFolder }),
    schema: z.object({
      title: z.string(),
      /** For search engines and link previews */
      description: z.string().optional(),
      /** A wide picture above the text, a path in the overlay's public/ */
      image: z.string().optional(),
      eyebrow: z.string().optional(),
      /** The home page's sections, full width above the text (HomeSection; checked when the page is built) */
      sections: z.array(z.object({ type: z.string() }).passthrough()).optional(),
    }),
  }) } : {}),
  // /journal/ and /journal/<slug>/
  ...(journalFolder ? { journal: defineCollection({
    loader: glob({ pattern: '**/*.md', base: journalFolder }),
    schema: z.object({
      title: z.string(),
      description: z.string(),
      date: z.coerce.date(),
      image: z.string(),
      /** A short subject (Care, Rituals…), shown above the title */
      topic: z.string().optional(),
      /** Product slugs shown as a row under the post */
      products: z.array(z.string()).default([]),
    }),
  }) } : {}),
};
