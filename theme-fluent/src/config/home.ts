/**
 * The home page, as an ordered list of sections. Each entry picks a section from
 * src/sections and passes its props. Reorder, remove or repeat entries freely.
 * Demo content: replace the copy with your own. Never claim a discount or a
 * policy the store does not run.
 */
export type HomeSection =
  | { type: 'hero'; layout?: 'split' | 'full'; interval?: number; slides: { heading: string; text?: string; cta?: { label: string; href: string }; productSlug?: string; image?: string }[] }
  | { type: 'featured-collection'; title: string; collection?: string; limit?: number }
  | { type: 'collection-tiles'; title: string; limit?: number; only?: string[] }
  | { type: 'image-with-text'; eyebrow?: string; heading: string; text: string; cta?: { label: string; href: string }; productSlug?: string; image?: string; imageSide?: 'left' | 'right' }
  | { type: 'testimonials'; title: string; limit?: number }
  | { type: 'logo-strip'; title?: string; logos: { name: string; src?: string }[] }
  | { type: 'newsletter'; heading: string; text: string; action?: string }
  | { type: 'countdown'; heading: string; text?: string; endsAt: string; cta?: { label: string; href: string } }
  /** One large sentence in the display font */
  | { type: 'statement'; text: string }
  /** A numbered sequence: 4 columns on desktop, 2 on tablets, 1 on phones */
  | { type: 'steps'; title: string; steps: { heading: string; text: string }[] }
  /** Grouped questions and answers; answers are plain text with Markdown links */
  | { type: 'faq'; title: string; intro?: string; groups: { title: string; items: { q: string; a: string }[] }[] };

export const home: HomeSection[] = [
  {
    type: 'hero',
    layout: 'split',
    // No productSlug: each slide takes the next physical product with an image
    slides: [
      { heading: 'Made for every day', text: 'Soft layers and fits that last the season.', cta: { label: 'Shop new arrivals', href: '/collections/all' } },
      { heading: 'Ready to move', text: 'Runners and court shoes for every day.', cta: { label: 'Shop shoes', href: '/collections/mens-shoes' } },
      { heading: 'Small things, well made', text: 'Caps, watches and pieces for the home.', cta: { label: 'Shop all', href: '/collections/all' } },
    ],
  },
  { type: 'featured-collection', title: 'New this week', limit: 4 },
  { type: 'collection-tiles', title: 'Shop by collection', limit: 4 },
  {
    type: 'image-with-text',
    eyebrow: 'Our approach',
    heading: 'Fewer, better things',
    text: 'A small range, made well: durable fabrics and careful finishing.',
    cta: { label: 'Shop all', href: '/collections/all' },
    imageSide: 'left',
  },
  // Demo content: shown only while endsAt is in the future. Name no discount the store is not running
  { type: 'countdown', heading: 'The winter edit is here', text: 'New layers for colder days.', endsAt: '2026-12-31T23:59:59Z', cta: { label: 'Shop the edit', href: '/collections/all/' } },
  // Quotes the store's own approved reviews; renders nothing without them
  { type: 'testimonials', title: 'What customers say', limit: 3 },
  { type: 'newsletter', heading: 'Get the first look', text: 'New arrivals, once a month.' },
  // A logo strip ({ type: 'logo-strip', logos: [...] }) is left out of the demo: add your own press or partner logos
];
