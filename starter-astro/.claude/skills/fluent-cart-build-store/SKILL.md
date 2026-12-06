---
name: fluent-cart-build-store
description: Build or extend a FluentCart storefront in Astro with the @fluent-cart/astro kit. Use when creating a store from scratch, adding or changing a page (home, collection, product, search, cart, checkout, receipt, account), adding a section such as a hero, product grid, testimonials or newsletter, or deciding which kit component fits a need.
---
<!-- Written by @fluent-cart/astro 0.1.0 (npx @fluent-cart/astro init). The next init replaces this file. Put your own rules in AGENTS.md outside the FluentCart section, or in a skill folder of your own; or remove this line to keep your edits here. -->

# Build the store from the kit

Start from a working site when you can: the **starter** (`starter-astro`: small, plain) or the **theme** (`theme-fluent`: every page, a config file for the look). Both are built only from this kit, so everything below applies to them.

## Data

```ts
// src/content.config.ts
import { defineCollection } from 'astro:content';
import { fluentCartLoader } from '@fluent-cart/astro/loader';
export const collections = { products: defineCollection({ loader: fluentCartLoader() }) };
```

Each entry's `id` is the product slug and `data` is the Storefront API product. Its fields:

| Field | What |
|---|---|
| `id`, `slug`, `title`, `url` | `url` is the WordPress page; link to your own `/products/<slug>` |
| `description`, `excerpt` | The long description (HTML) and the short one |
| `type`, `fulfillment_type` | `simple`, `simple_variations` or `advanced_variations`; `physical` or `digital` |
| `in_stock`, `price_range` | True when any variant is in stock; `{ min, max }` money, or null without an active variant |
| `default_variant_id`, `variants[]` | Each: `id`, `title`, `sku`, `price`, `compare_at_price`, `in_stock`, `payment_type`, `subscription`, `image` |
| `images[]` | Each: `url`, `alt`, `width`, `height`, `sizes[]` |
| `collections[]` | `{ slug, name }` |
| `rating`, `seo`, `created_at`, `updated_at` | |

Money is `{ amount, currency_code }` in major units. The exact types are in `@fluent-cart/storefront` (`import type { Product } from '@fluent-cart/storefront'`). Loader options: `collection` (one category slug), `currency`, `incremental`.

**The API has no custom fields or product metadata.** Content the store does not hold (a size guide, care notes, a video) lives in this site: a content collection or a data file keyed by product slug or collection slug. Ask the merchant for the content; never invent it.

## Pages and their parts

Import each component from `@fluent-cart/astro/<Name>.astro`. **`components.md` beside this file** lists every component's props (type, default, note), slots and `data-part` names: read it before you use or style a component; never guess a prop. Look at the project's own pages first and extend them; the routes below are the usual ones, not fixed.

| Page | Use | Notes |
|---|---|---|
| Store layout (every page but a focused checkout) | `StoreHeader`, `StoreFooter`, `<fct-cart>`, `import '@fluent-cart/astro/theme.css'` | In the layout's `<script>`: `import '@fluent-cart/astro/elements'` (cart, cart badge, add to cart, coupons) and `import '@fluent-cart/astro/elements/customer-menu'` (the header's account menu). `<fct-cart>` links to `/checkout` unless you set `checkout-url`. Any `[data-fct-cart-open]` button opens the cart. A checkout layout may leave out the header and footer |
| Home | `Hero`, `CollectionTiles` or `CollectionNav`, `FeaturedProducts` or `ProductGrid`, `ImageWithText`, `USPStrip`, `Testimonials`, `LogoStrip`, `Newsletter`, `Banner` | Use only content the store really has (see "Honest content") |
| Collection | `CollectionNav` + `ProductGrid` | Either one static page per collection (`/collections/<slug>` from `product.collections`) or one list page filtered by `?collection=<slug>`. Link only to routes that exist in this project |
| Product (`/products/[slug]`) | `ProductGallery`, `ProductInfo` (the buy box), `ProductDescription`, `RelatedProducts`, `Reviews`, `ProductSchema` in the head | One page per entry in `getStaticPaths()`. Extra buy-box content goes in `ProductInfo`'s default slot (it shows under Add to cart) |
| Search | `SearchBox` | `SearchBox` loads its own `<fct-search>` script and shows live suggestions as the shopper types. For a results page, a static site builds every product's card with `ProductGrid` at build time and shows or orders them by `getClient().store.product.list({ search })` in the browser; an Astro component cannot render in the browser. Apply `?q=` and reserve the results area before the first paint (the `fluent-cart-performance` skill shows how) |
| Checkout | `CheckoutForm receiptUrl="/receipt"` | See the `fluent-cart-checkout` skill |
| Receipt | `Receipt accountUrl="/account/orders"` | Reads `?order=…&token=…` |
| Account | `SignIn redirect="/account"` on the sign-in page; `Account section="…"` per page | Sections: `dashboard`, `profile`, `addresses`, `orders`, `order`, `downloads`, `subscriptions`, `subscription`, `licenses` |

Slots (all in `components.md`): `ProductInfo` (default: under Add to cart), `Hero` and `ImageWithText` (`media`: replace the picture), `ProductGrid` (`empty`), `StoreHeader` (`cart`), `StoreFooter` (default), `CheckoutForm` (default: the checkout parts, see the checkout skill).

Mark private pages (checkout, receipt, account) `noindex` and keep them out of the sitemap.

## Choosing a look

Most components take a `variant` and options; leave `variant` out for the default. The full table is in `node_modules/@fluent-cart/astro/README.md` under "Design variants". Common choices:

```astro
<ProductGrid products={products} variant="carousel" card={{ variant: 'minimal', imageRatio: 'portrait' }} />
<Hero variant="full-bleed" title="Made to last" image={products[0].images[0]} actions={[{ href: '/products', label: 'Shop now' }]} />
<ProductInfo product={product} variant="side-panel" picker="swatches" showSavings />
```

Use the `fluent-cart-design` skill to choose tokens and variants that fit the store.

## Your own components

Write your own only when the kit has nothing close. Then:
- Use the `--fct-*` tokens for colour, radius, shadow and font.
- Render at build time (an Astro component) when it shows catalog data. Use a small script only for behaviour, and load it lazily if it is not needed at first paint.
- Read live data through `getClient()` from `@fluent-cart/astro/client`; never call `fetch` on the store yourself.
- Prices are `{ amount, currency_code }` in major units. In Astro markup, use the kit's `Money` component. In a browser script, format with `new Intl.NumberFormat(locale, { style: 'currency', currency: money.currency_code }).format(Number(money.amount))`, as `Money` does. Never compute prices, discounts or totals yourself: show what the API returns.

## Honest content

Use the store's real products, images and reviews. Do not invent testimonials, ratings, "verified buyer" marks, press logos, discounts, countdowns, stock levels or shipping and return promises, or measurements such as a size chart. Where the merchant must supply content, build the feature so it shows only when that content exists, tell the merchant what to add, and never put placeholder text where shoppers can see it.

## Done means

Run the `fluent-cart-verify` skill.
