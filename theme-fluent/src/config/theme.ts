/**
 * Theme settings. Demo content: replace the announcement messages with your own.
 * Never announce a discount or a policy the store does not run.
 */
export const theme = {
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
  },
  /** The site footer's look (the kit's StoreFooter). 'newsletter' needs a newsletter.action */
  footer: {
    variant: undefined as undefined | 'columns' | 'compact' | 'newsletter',
    newsletter: undefined as undefined | { action: string; title?: string; text?: string },
  },
};
