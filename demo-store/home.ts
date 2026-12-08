import type { HomeSection } from '../theme-fluent/src/config/home';

// Tidewell's home page. The hero images are in public/hero; product sections read the demo store's catalog.
export const home: HomeSection[] = [
  {
    type: 'hero',
    layout: 'full',
    interval: 6000,
    slides: [
      { heading: 'Linen for long summers', text: 'Garment-washed shirts and dresses that soften with every wear.', cta: { label: 'Shop linen', href: '/collections/linen-wear' }, image: '/hero/linen-by-the-sea.jpg' },
      { heading: 'Slow mornings', text: 'Hand-thrown mugs and fresh-roasted coffee, delivered monthly.', cta: { label: 'Join the Coffee Club', href: '/products/morning-tide-coffee-club' }, image: '/hero/slow-morning.jpg' },
      { heading: 'Made for the shore', text: 'Turkish towels and canvas totes for days by the water.', cta: { label: 'Shop home', href: '/collections/homeware/' }, image: '/hero/beach-day.jpg' },
    ],
  },
  { type: 'collection-tiles', title: 'Shop by collection', limit: 4, only: ['linen-wear', 'homeware', 'ceramics', 'coffee'] },
  { type: 'featured-collection', title: 'Linen wear', collection: 'linen-wear', limit: 4 },
  {
    type: 'image-with-text',
    heading: 'Fresh coffee, every month',
    text: 'Two bags of fresh-roasted coffee at your door each month: our house blend and a rotating single origin. Cancel any time from your account.',
    cta: { label: 'Join the Coffee Club', href: '/products/morning-tide-coffee-club' },
    productSlug: 'morning-tide-coffee-club',
    imageSide: 'right',
  },
  { type: 'featured-collection', title: 'For the home', collection: 'homeware', limit: 4 },
  {
    type: 'image-with-text',
    heading: 'A weekend by the sea, in a box',
    text: 'A Tide Mug, a Salt Turkish Towel, a bag of Morning Tide Coffee and a Low Tide Candle, gift-wrapped with a handwritten note.',
    cta: { label: 'Shop the bundle', href: '/products/weekend-by-the-sea-bundle' },
    productSlug: 'weekend-by-the-sea-bundle',
    imageSide: 'left',
  },
  { type: 'featured-collection', title: 'Ceramics', collection: 'ceramics', limit: 4 },
  // The seed's sample reviews: demo data, so the title says so
  { type: 'testimonials', title: 'Sample reviews (demo data)', limit: 3 },
];
