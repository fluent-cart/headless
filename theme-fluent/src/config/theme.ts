/**
 * Theme settings. Demo content: replace the announcement messages with your own.
 * Never announce a discount or a policy the store does not run.
 */
export const theme = {
  /** The look: a token file in src/styles/presets (plain, bold, luxe). A brand overlay's brand.css adds its own tokens on top */
  preset: 'plain' as 'plain' | 'bold' | 'luxe',
  /** A thin bar above everything, e.g. for a demo store: { text, href }. Off by default */
  demoBar: undefined as undefined | { text: string; href?: string },
  /** The header's logo instead of the store's name: its size in pixels (so the header does not move), and src
      when it is not the store's logo from WordPress (FluentCart store settings). Shown 32px high (--tf-logo-height) */
  logo: undefined as undefined | { width: number; height: number; src?: string; alt?: string },
  /** Files the first paint needs, fetched early: a self-hosted heading font, e.g. { href: '/fonts/x.woff2', as: 'font', type: 'font/woff2' } */
  preload: [] as { href: string; as: 'font' | 'image' | 'style'; type?: string }[],
  announcement: {
    messages: [
      { text: 'New arrivals every week', href: '/collections/all' },
      { text: 'Secure checkout with card or PayPal' },
    ],
    /** ms between messages; 0 shows only the first. No rotation with reduced motion */
    interval: 5000,
    dismissible: true,
  },
  menu: {
    /** Collections shown as columns in the Shop menu, by product count */
    columns: 4,
    /** Product links under each column */
    productsPerColumn: 3,
    /** Collections linked beside "Shop" on wide screens */
    links: 3,
    /** More links after the collections, e.g. [{ label: 'Journal', href: '/journal/' }]; also in the phone drawer */
    extraLinks: [] as { label: string; href: string }[],
  },
  /** The header's search panel */
  search: {
    /** Searches offered before typing, e.g. ['linen', 'mug'] */
    popular: [] as string[],
    /** Product slugs shown before typing; empty: the 4 newest with a picture */
    featured: [] as string[],
    /** Collections linked before typing, the largest first */
    collections: 5,
  },
  /** The journal's index (/journal/, when the brand overlay has posts) */
  journal: {
    title: 'Journal',
    intro: undefined as undefined | string,
    /** How post dates read: 'en-US' "November 20, 2026", 'en-GB' "20 November 2026" */
    dateLocale: 'en-US',
  },
  /** Collection slug → product slug whose first image the collection's tile and menu column use */
  collectionImages: {} as Record<string, string>,
  /** A product created within this many days gets the New badge */
  newDays: 30,
  /**
   * Card swatches. 'auto': only when the variants' names differ in more than a
   * trailing number ("Mustard / Crimson" yes, "Stripe 1 / Stripe 2" no).
   * 'always' or 'never' for every product.
   */
  swatches: 'auto' as 'auto' | 'always' | 'never',
  /**
   * Product page. Demo content: say only what the store does. The trust lines
   * below are true for the demo store (Stripe and PayPal checkout).
   */
  product: {
    trust: [
      { icon: 'lock', text: 'Secure checkout' },
      { icon: 'card', text: 'Card and PayPal accepted' },
    ] as { icon: 'lock' | 'card' | 'truck' | 'return' | 'chat'; text: string }[],
    /** Extra panels under the description: plain text */
    panels: [
      { title: 'Shipping', text: 'Shipping options and costs are shown at checkout, for your address.' },
    ] as { title: string; text: string }[],
    /** Products in "Frequently bought together", besides this one */
    bundle: 2,
    /** Products in "Recently viewed" */
    recent: 4,
    /** Kit element looks on the product page (see /elements). Undefined keeps the default */
    gallery: undefined as undefined | 'thumbs-left' | 'thumbs-below' | 'grid-2col' | 'stacked' | 'slider',
    buyBox: undefined as undefined | 'stacked' | 'compact' | 'side-panel',
    picker: undefined as undefined | 'chips' | 'swatches' | 'image-chips' | 'select' | 'plans',
    price: undefined as undefined | 'inline' | 'stacked' | 'large',
    /** "Save N%" next to a sale price */
    showSavings: false,
    /** A buy bar in the full-screen picture viewer: the variant, its price, Add to cart and Buy now */
    lightboxBuy: true,
    /** The variant list's name for products without options ("Option" by default), and per product slug */
    optionLabel: undefined as undefined | string,
    optionLabels: {} as Record<string, string>,
  },
  /** The site footer's look (the kit's StoreFooter). 'newsletter' needs a newsletter.action */
  footer: {
    /** The footer's link columns; undefined keeps the theme's Shop and Account columns */
    columns: undefined as undefined | { title: string; links: { label: string; href: string }[] }[],
    variant: undefined as undefined | 'columns' | 'compact' | 'newsletter',
    newsletter: undefined as undefined | { action: string; title?: string; text?: string },
  },
};

export type ThemeConfig = typeof theme;

type DeepPartial<T> = T extends readonly unknown[] ? T : T extends object ? { [K in keyof T]?: DeepPartial<T[K]> } : T;
/** What a brand overlay's theme.ts exports as `theme`: any part of ThemeConfig (objects merge, arrays replace) */
export type ThemeOverlay = DeepPartial<ThemeConfig>;
