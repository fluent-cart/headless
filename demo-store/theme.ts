import type { ThemeOverlay } from '../theme-fluent/src/config/theme';

// Tidewell's settings over the Fluent theme. Only what differs from the theme's defaults.
// Every promise below is true for the demo store: flat $6 shipping, free on Coffee Club boxes, and checkout in test mode.
export const theme = {
  preset: 'plain',
  /** The logo from public/, so it does not depend on the store's settings; at its own size, so it reserves its space */
  logo: { src: '/logo.png', alt: 'Tidewell', width: 881, height: 152 },
  /** First-visit heading font: preloaded, with font-display: optional in brand.css */
  preload: [
    { href: '/fonts/archivo-latin.woff2', as: 'font', type: 'font/woff2' },
    { href: '/fonts/archivo-expanded-latin.woff2', as: 'font', type: 'font/woff2' },
  ],
  demoBar: {
    text: 'A FluentCart Headless demo. Pay with test card 4242 4242 4242 4242.',
    href: 'https://github.com/fluent-cart/headless',
  },
  announcement: {
    messages: [
      { text: 'Flat $6 shipping on every order', href: '/collections/all' },
      { text: 'Use WELCOME10 for 10% off your order', href: '/collections/all' },
      { text: 'Free shipping on every Coffee Club box', href: '/products/morning-tide-coffee-club' },
      { text: 'New: the Harbour linen shirt in four colours', href: '/products/harbour-linen-shirt' },
    ],
  },
  menu: {
    columns: 4,
    productsPerColumn: 3,
    links: 2,
    extraLinks: [
      { label: 'Journal', href: '/journal/' },
      { label: 'Our Story', href: '/our-story/' },
    ],
  },
  collectionImages: {
    'linen-wear': 'harbour-linen-shirt',
    homeware: 'salt-turkish-towel',
    ceramics: 'tide-mug',
    coffee: 'morning-tide-coffee-club',
    gifts: 'weekend-by-the-sea-bundle',
    accessories: 'canvas-market-tote',
    digital: 'tidewell-kitchen-recipe-book',
    subscriptions: 'morning-tide-coffee-club',
  },
  /** All demo products were created on one day, so no New badge */
  newDays: 0,
  swatches: 'auto',
  product: {
    trust: [
      { icon: 'truck', text: 'Flat $6 shipping' },
      { icon: 'lock', text: 'Secure checkout' },
    ],
    panels: [
      { title: 'Shipping', text: 'Flat $6 shipping on every order, and free on Coffee Club boxes.' },
    ],
    /** What a single-choice product's picker is called */
    optionLabels: {
      'tide-mug': 'Glaze',
      'low-tide-candle': 'Scent',
      'shell-vase': 'Size',
      'morning-tide-coffee': 'Grind',
      'morning-tide-coffee-club': 'Plan',
      'linen-bucket-hat': 'Colour',
      'canvas-market-tote': 'Colour',
      'salt-turkish-towel': 'Colour',
      'harbour-throw': 'Colour',
      'linen-cushion-cover': 'Colour',
    },
    gallery: 'thumbs-left',
    showSavings: true,
  },
  search: {
    popular: ['linen', 'mug', 'coffee', 'towel'],
    featured: ['harbour-linen-shirt', 'tide-mug', 'morning-tide-coffee-club', 'salt-turkish-towel'],
  },
  journal: {
    intro: 'Notes on linen, coffee and slow days by the sea.',
    dateLocale: 'en-GB',
  },
  footer: {
    variant: 'columns',
    columns: [
      {
        title: 'Shop',
        links: [
          { label: 'All products', href: '/collections/all/' },
          { label: 'Linen Wear', href: '/collections/linen-wear/' },
          { label: 'Homeware', href: '/collections/homeware/' },
          { label: 'Ceramics', href: '/collections/ceramics/' },
          { label: 'Coffee Club', href: '/products/morning-tide-coffee-club/' },
        ],
      },
      {
        title: 'Help',
        links: [
          { label: 'FAQ', href: '/faq/' },
          { label: 'Shipping', href: '/shipping/' },
          { label: 'Contact', href: '/contact/' },
        ],
      },
      {
        title: 'About',
        links: [
          { label: 'Our Story', href: '/our-story/' },
          { label: 'Journal', href: '/journal/' },
          { label: 'Privacy', href: '/privacy/' },
          { label: 'Terms', href: '/terms/' },
        ],
      },
    ],
  },
} satisfies ThemeOverlay;
