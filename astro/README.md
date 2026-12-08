# @fluent-cart/astro

Build an Astro store on top of FluentCart. FluentCart stays on WordPress as the backend. This package gives your Astro site:

- an Astro integration that holds the store URL and key,
- a content loader that turns the catalog into an Astro content collection,
- framework-free web components for add to cart, the cart drawer, the cart badge, coupons, checkout, the receipt, sign-in and the customer account,
- Astro components for the catalog (product card, grid, gallery, price, variant picker, buy box, collection links, reviews) and the page frame (header, footer, hero, featured products),
- `theme.css`: one set of `--fct-*` tokens and a finished default look for all of them, light and dark.

It uses [`@fluent-cart/storefront`](https://www.npmjs.com/package/@fluent-cart/storefront) for every API call. The web components work with any UI framework or none. They are not React-only.

## Install

```sh
npm install @fluent-cart/astro @fluent-cart/storefront
```

In WordPress, install and activate the free **FluentCart Headless** add-on: download fluent-cart-headless.zip and upload it in WordPress → Plugins → Add New → Upload Plugin (beta: not yet listed in FluentCart → Addons). FluentCart (core) built from its `develop` branch is required until a FluentCart release ships with it; the minimum version will be named here then. Then open **FluentCart → Settings → Storefront API**. Turn the API on, add your site's origin to the allowed origins, and copy the store key.

```js
// astro.config.mjs
import { defineConfig } from 'astro/config';
import fluentCart from '@fluent-cart/astro';

export default defineConfig({
  integrations: [
    fluentCart({ storeUrl: 'https://store.example.com', storeKey: 'fct_pk_…' }),
  ],
});
```

The store key is public by design. It goes into the browser bundle.

## Product pages

```ts
// src/content.config.ts
import { defineCollection } from 'astro:content';
import { fluentCartLoader } from '@fluent-cart/astro/loader';

export const collections = {
  products: defineCollection({ loader: fluentCartLoader() }),
};
```

Each entry's id is the product slug, and its data is the Storefront API product. Options: `currency`, `collection` (a category slug) and `incremental` (fetch only products changed since the last build).

```astro
---
import { getCollection } from 'astro:content';
import Money from '@fluent-cart/astro/Money.astro';
import Image from '@fluent-cart/astro/Image.astro';

export async function getStaticPaths() {
  return (await getCollection('products')).map((entry) => ({ params: { slug: entry.id }, props: { product: entry.data } }));
}
const { product } = Astro.props;
---
<h1>{product.title}</h1>
{product.images[0] && <Image image={product.images[0]} />}
<Money money={product.variants[0].price} />
<fct-add-to-cart variation-id={product.variants[0].id}></fct-add-to-cart>
<script>import '@fluent-cart/astro/elements';</script>
```

## Build with an AI agent

The kit ships a guide for coding agents (Claude Code, Cursor, Codex and others). Agents do not read `node_modules`, so copy it into your project:

```sh
npx fluent-cart init
```

| It writes | For |
|---|---|
| `AGENTS.md` | Every agent (Codex, Antigravity, Cursor and others read it at start): how the store works, the rules (tokens, performance first, honest content), the check loop. The kit's part sits between `<!-- fluent-cart:start -->` and `<!-- fluent-cart:end -->`; your own text around it stays |
| `CLAUDE.md` | Claude Code: an `@AGENTS.md` line (added to your file if you have one) |
| `.agents/skills/fluent-cart-*` | Skills for Codex and Antigravity: connect, build-store, design, checkout, performance, verify. Beside build-store: `components.md` and `components.json`, every component's props, slots and parts, every element and token, generated from the source (`npm run catalog`) |
| `.claude/skills/fluent-cart-*` | The same skills for Claude Code |

Run it again after you update the package. A skill you edited by hand is skipped (`--force` replaces it).

Then let the agent, or yourself, check the store before calling it done:

```sh
npx astro build
npx fluent-cart check
```

| Check | What it checks |
|---|---|
| `api` | The store answers this site: the URL, the store key, the allowed origin (`--origin`, default `FCT_SITE_URL` or `http://localhost:4321`). It prints the host and the answer, never the key |
| `bundle` | Prints each page type's up-front JS (gzip); the kit alone loads 15–20 KB. Performance first: it warns above 50 KB, an alarm for something clearly heavy, and when a payment script loads up front. It is your store: set your own limits, any size, in `package.json` → `"fluentCart": { "budgets": { "product": 30 } }`, and a page above one of those fails |
| `images` | Every `<img>` has `alt` |
| `css` | Warnings: a colour written as a value instead of a token, `!important`, a global element reset |
| `cls` | Only with `--only cls --url <running site>` (and `--pages` for URL-dependent pages): layout shift in a real browser at phone and desktop width; above 0.1 fails, above 0.02 warns. Needs Playwright in your project |

Each finding names the file and a one-line fix. `--only api,bundle`, `--json`, `--strict` (warnings fail too), `--dist`, `--src`. For a local WordPress site with its own certificate, run with `NODE_OPTIONS=--use-system-ca`.

## Theme

```astro
---
import '@fluent-cart/astro/theme.css';
---
```

The theme gives every component and element below its default look. Change the look in three ways:

1. **Tokens.** Set any `--fct-*` variable on `:root`, or on one element.
2. **Parts.** Each inner piece has a stable `data-part`. Target it, for example `.fct-product-card [data-part="title"]`.
3. **Your own CSS.** Every theme rule sits in `:where()`, so it has zero specificity. Your rule wins without `!important`.

```css
:root {
  --fct-accent: #0f766e;        /* buttons, selected chips, focus rings */
  --fct-radius: 4px;
  --fct-font: 'Inter', system-ui, sans-serif;
}
```

| Token | What it colours or sets |
|---|---|
| `--fct-accent`, `--fct-accent-contrast` | Buttons and their text, selected options, focus rings |
| `--fct-text`, `--fct-text-muted` | Body text and secondary text |
| `--fct-surface`, `--fct-surface-2` | Page and panel backgrounds |
| `--fct-border`, `--fct-divider` | Field borders and dividing lines |
| `--fct-success`, `--fct-success-soft`, `--fct-info`, `--fct-info-soft`, `--fct-danger`, `--fct-danger-soft`, `--fct-sale`, `--fct-warning-soft`, `--fct-star` | States and status pills, sale prices, offers and stars |
| `--fct-overlay` | The backdrop behind the cart drawer |
| `--fct-shadow`, `--fct-shadow-lg` | Shadows |
| `--fct-radius`, `--fct-radius-lg` | Corner radius |
| `--fct-section-gap` | Space between checkout sections (28px); sections have no lines between them |
| `--fct-font` | Font stack (system fonts by default; the theme loads no web font) |
| `--fct-image-glyph` | The placeholder glyph for a missing or broken product image |

Dark mode follows the visitor's `prefers-color-scheme`. Set `data-theme="light"` or `data-theme="dark"` on `<html>` to force one mode.

**Scope your element resets.** Because the theme has zero specificity, a global reset such as `a { color: inherit }` or `img { height: auto }` overrides it, even in `:where()`, when your CSS loads after the theme. Put such resets on your own markup (`.my-page a`), not on every `a` or `img`.

## Components

Astro components render at build time: no JavaScript, and search engines see them. Web components (`fct-*`) run in the browser and call the API. All of them render in the light DOM, so your CSS and fonts reach them.

| Import | Renders |
|---|---|
| `@fluent-cart/astro/ProductCard.astro` | A product tile: image, title, price, rating; Sale and Sold out flags |
| `@fluent-cart/astro/ProductGrid.astro` | A grid of product cards, with an empty state and skeleton cards (`loading={8}`) |
| `@fluent-cart/astro/ProductGallery.astro` | Main image and thumbnails; shows a variant's own image when the shopper picks it |
| `@fluent-cart/astro/Price.astro` | A price, a sale price, a range, or a recurring price with its plan terms |
| `@fluent-cart/astro/VariantPicker.astro` | Variant chips (radio buttons); a sold-out variant shows but is disabled |
| `@fluent-cart/astro/ProductInfo.astro` | The buy box: title, rating, price, short description, variants, stock, quantity, add to cart; its slot takes perks lines |
| `@fluent-cart/astro/ProductDescription.astro` | The long description under a "Description" heading, full width below the buy box; nothing when it is empty |
| `@fluent-cart/astro/CollectionNav.astro` | Collection links as pills, with "All" first |
| `@fluent-cart/astro/Reviews.astro` | Rating summary and the review list, loaded live; nothing for a product with no reviews |
| `@fluent-cart/astro/StoreHeader.astro` | Logo or store name (from `GET /storefront/store`), links, a search icon (`searchUrl`, default `/search`; `false` for none), customer menu, cart badge |
| `@fluent-cart/astro/RelatedProducts.astro` | "You may also like": `limit` (4) products from the same collections first, then the rest of the catalog you pass; never the product itself or a sold-out one. Chosen at build time, no API call. `@fluent-cart/astro/related` exports the rule |
| `@fluent-cart/astro/SearchBox.astro` | Product search: a form to the search page that, with `<fct-search>`, shows live results as the shopper types (image, title, price, "See all results"). The ARIA combobox: arrow keys, Enter, Escape. 250 ms after the last key, from 2 characters; a newer search cancels the older call. `collapsible`: an icon that opens a small panel (a full-width sheet on phones). `dialog`: an icon that opens a modal search panel (full screen on phones): before typing, recent searches and `popular`, `links` and `featured` products; while typing, products (the match marked, the collection, a sale price) and the `suggestions` whose name matches, grouped. Escape clears, then closes. The script loads on the first hover, focus or click, so it adds nothing to the page's up-front JS; without JavaScript the icon links to the search page |
| `@fluent-cart/astro/StoreFooter.astro` | Store name, link columns, small print |
| `@fluent-cart/astro/Hero.astro` | Heading, text, buttons and an image |
| `@fluent-cart/astro/FeaturedProducts.astro` | A titled row of products with a "View all" link |
| `@fluent-cart/astro/ProductSchema.astro` | JSON-LD for a product page: schema.org `Product` (name, plain-text description, images, SKU, brand, an `Offer` or, for a price range, an `AggregateOffer`, and `aggregateRating` when it has reviews) and, with `crumbs`, a `BreadcrumbList`. `@fluent-cart/astro/seo` exports the builders |
| `@fluent-cart/astro/elements` | `<fct-add-to-cart variation-id quantity>`, `<fct-cart checkout-url>` (the drawer; any `[data-fct-cart-open]` button opens it), `<fct-cart-badge>`, `<fct-coupon>` |
| `@fluent-cart/astro/CheckoutForm.astro` | `<fct-checkout>`: the store's checkout fields from `GET checkout/manifest`, shipping, tax, totals and the payment step. `layout="classic"` (the form beside a full-height summary) or `layout="split"` (a summary panel beside the form); `labelStyle` and `paymentView` change the look |
| `@fluent-cart/astro/Receipt.astro` | `<fct-receipt>`: the order from `?order=…&token=…` in the page URL. `accountUrl` adds a link to the account |
| `@fluent-cart/astro/SignIn.astro` | `<fct-sign-in>`: sign-in by an emailed 6-digit code |
| `@fluent-cart/astro/Account.astro` | One account section: `profile`, `addresses`, `orders`, `order`, `downloads`, `subscriptions`, `subscription`, `licenses` |
| `@fluent-cart/astro/Money.astro` | A money object formatted with `Intl.NumberFormat` |
| `@fluent-cart/astro/Image.astro` | A product image with `srcset` from its WordPress sizes |

The checkout loads a gateway script (Stripe.js, the PayPal SDK, Paddle.js, Accept.js) only when the shopper picks that gateway.

### Design variants

Each storefront element takes a `variant` (rendered as `data-variant`, so your CSS can target it too) and a few options. Omit `variant` for today's look. Every variant uses the `--fct-*` tokens only, light DOM and `:where()` CSS, and keeps the element's `data-part` names. A live gallery of every variant is in the theme at `/elements`.

Status: ✓ built, ○ planned (slice in brackets).

| Element | `variant` | What it looks like | Options | Status |
|---|---|---|---|---|
| `ProductCard` | `standard` (default) | Picture, title, price, rating | `imageRatio`: `square`, `portrait`, `landscape` · `showRating` (true) | ✓ |
| | `minimal` | Centred text, no frame, quiet price, no rating | same | ✓ |
| | `overlay` | Title and price on the picture, over a shade (white text) | same | ✓ |
| | `horizontal` | A list row: the picture on the left; Sale / Sold out as a text badge by the price | same | ✓ |
| | `compact` | Small and dense: a 64 px picture, title and price, the badge by the price; for side lists | same | ✓ |
| | `editorial` | A tall (portrait by default) picture, a display-font title (`--fct-font-display`), the short description (`excerpt`, 3 lines) | same | ✓ |
| | `bordered` | A framed card with room inside; a lift on hover | same | ✓ |
| | (all) | Variant pictures as round chips (up to 5, then +N; only variants with their own picture) | `showSwatches` | ✓ |
| | (all) | Add to cart under the card for a one-variant product, "Choose options" (a link) for one with variants, nothing when sold out. Never inside the card link. Needs `@fluent-cart/astro/elements` on the page (StoreHeader loads it) | `quickAdd` | ✓ |
| `ProductGrid` | `grid` (default) | As many 220 px columns as fit; 2 on a phone | `columns`: 2–5 on wide screens (3 on tablets, 2 on phones) · `card`: ProductCard options for every card | ✓ |
| | `carousel` | One scroll-snap row with Previous / Next buttons (they turn off at the ends); swipe, trackpad, or arrow keys once the row has focus; 4 / 2.4 / 1.4 cards per view | `card` | ✓ |
| | `list` | One product per row (horizontal cards unless `card` says otherwise) | `card` | ✓ |
| | `bento` | The first product spans 2 × 2 with a larger title and price; on a phone 2 columns with the first across both | `card` | ✓ |
| | `staggered` | 4 columns, every other one set lower by `--fct-stagger` (48px). In place of the proposed "masonry": CSS columns would read down each column while keyboard order runs across, so this keeps row order | `card` | ✓ |
| `Hero` | `split` (default) | Text beside a picture | `image`, `eyebrow`, `text`, `actions`, `headingLevel` (1) | ✓ |
| | `full-bleed` | The picture fills the block; white text on a shade | same | ✓ |
| | `centered` | Centred text, the picture as a wide band under it | same | ✓ |
| | `collage` | Up to 3 pictures, the first large | `images` | ✓ |
| | `video` | A muted, looped, inline video (aria-hidden) with its poster; it plays only without reduced motion (a few lines of inline script, only on a video hero) | `video: { src, poster, type }` | ✓ |
| `CollectionTiles` | `label-below` (default) | Square pictures, the name and product count under them; a first-letter tile without a picture | `collections: { title, href, image, count }[]`, `label` | ✓ |
| | `overlay` | Tall pictures, the name on a shade | same | ✓ |
| | `circles` | Round pictures, centred names | same | ✓ |
| | `chips` | One scrolling row of pills, no pictures | same | ✓ |
| `Banner` | `accent` (default), `soft`, `outline` | A heading, a line and one action | `title`, `text`, `action` | ✓ |
| `ImageWithText` | | A picture beside text and an action; on a phone the picture first | `imageSide`: `left` (default), `right` | ✓ |
| `USPStrip` | `row` (default), `cards`, `centered` | Short promises with a line icon (truck, return, lock, chat, gift, star, leaf, clock) | `items: { icon, title, text }[]` | ✓ |
| `Testimonials` | `cards` (default) | A grid of quotes with stars, name and role; "Verified buyer" only for `verified: true` | `items: { quote, name, role, rating, verified }[]`, `title`, `id` | ✓ |
| | `slider` | One large quote per view in a scroll-snap row with Previous / Next (carousel.js) | same | ✓ |
| `LogoStrip` | | Logos greyed until hovered; a logo without `src` shows its name as a wordmark | `logos: { src, alt, href }[]`, `title` | ✓ |
| `Newsletter` | `inline` (default), `banner` | A labelled email field that posts to your mailing tool's `action` (the kit has no list of its own) | `action`, `title`, `text`, `button`, `name` | ✓ |
| `ProductGallery` | `thumbs-left` (default) | One picture, thumbnails beside it | | ✓ |
| | `thumbs-below` | Thumbnails in a row under the picture | | ✓ |
| | `grid-2col` / `stacked` | Every picture at once, two columns / one column; a variant's own picture comes first when chosen | | ✓ |
| | `slider` | A swipeable scroll-snap track (focusable, labelled) with dots that follow the swipe | | ✓ |
| `Price` | `inline` (default), `stacked` (old price above), `large` | | `showSavings`: "Save N%" only for a real sale, rounded down | ✓ |
| `VariantPicker` | `chips` (default) | Text chips (radio buttons) | `name` (two pickers of one product) | ✓ |
| | `swatches` | Round pictures only (or a letter); the name stays for assistive tech and the tooltip | same | ✓ |
| | `image-chips` | A larger picture above the name | same | ✓ |
| | `select` | A native select | same | ✓ |
| | (options) | A product with options (advanced variations, `product.options`): one group per option (Colour, Size) instead of one list of variants, the default variant's values chosen at build time; a value no in-stock variant has with the other choices is disabled; the option that decides the picture shows pictures with `swatches` / `image-chips`; `select` gives a select per option | same | ✓ |
| `PlanPicker` (new) | | Subscription plans as cards: price per interval, trial, sign-up fee, instalments; "Save N%" against the monthly price only for a clean set of plans (ongoing plans, one per interval), never across tiers or instalments | `label`, `name` | ✓ |
| `VariantCompare` (new) | | A table of every option: price (with Save N%), billing, availability | `caption` | ✓ |
| `TierTable` | | Quantity / tier pricing | | ✗ API gap: the Storefront API exposes no tier or quantity prices |
| `ProductInfo` | `stacked` (default) | The buy box | `picker`, `priceVariant`, `showSavings`, `headingLevel` (1), `stickyBar` (true) | ✓ |
| | `compact` | Tighter, a smaller title, a 2-line excerpt | same | ✓ |
| | `side-panel` | A framed panel that stays in view while the page scrolls (`--fct-sticky-top`); static on phones | same | ✓ |
| `StoreHeader` | `logo-left` (default) | Logo, links, actions | `links`, `searchUrl` | ✓ |
| | `logo-centered` | Links left, the logo in the middle, actions right; the default layout on a phone | same | ✓ |
| | `minimal` | A thin bar: the logo and the actions, no links | same | ✓ |
| `StoreFooter` | `columns` (default) | Name, tagline, link columns, small print | `columns`, `tagline`, `smallPrint` | ✓ |
| | `compact` | One row: name, every link, small print | same | ✓ |
| | `newsletter` | A sign-up band (Newsletter) above the columns; only with `newsletter.action` | `newsletter: { action, title, text, button }` | ✓ |

**Checkout** (`CheckoutForm`). Every look is CSS only: none adds script to the checkout. Only `layout="steps"` has a script, a chunk of its own fetched only for that layout.

| Option | Values | What it does |
|---|---|---|
| `layout` | `classic` (default preset), `split`, `steps` | `steps`: Contact → Delivery → Payment with a progress bar, Back / Continue; Continue checks the step's fields with the checkout's own rules; only step 1 shows before its script runs (nothing jumps) |
| `summary` | `card` (default), `minimal`, `collapsible` | `collapsible`: the summary behind its toggle on every screen |
| `payment` | `cards` (default), `list`, `tabs`, `accordion` | `accordion`: the chosen method's form right under it (up to 8 methods) |
| `pay` | `full` (default), `lock`, `large` | A padlock in the button, or a taller button |
| `express` | `divider` (default), `boxed` | The express buttons in a titled panel |
| `coupon` | `inline` (default), `link` | "Have a discount code?" that opens the field (a `<details>`) |
| `trust` | `true` or `{ returns }` | `CheckoutTrust` under Pay: a padlock, the accepted methods and your returns line (also its own component) |
| `labelStyle` | `grouped` (default), `docked`, `floating`, `placeholder` | Field label styles (existing) |

`.fct-checkout-look` takes the same `data-*` attributes outside a checkout, for a static preview (the theme's `/elements` draws one at build time).

`payment="tabs"` is one row that scrolls sideways (snapping to a tab, with a shade at an edge while there is more) when the methods do not fit; equal widths when they do. `payment="accordion"` sets `display: contents` on the methods' radio group; current Chrome, Safari and Firefox keep the group's role for assistive technology, older browsers may not.

**Keep the checkout light: load new checkout behaviour as a lazy chunk.** The kit's up-front checkout JS is 19.8 KB (`npm run verify`).

```astro
<ProductGrid products={products} variant="carousel" card={{ variant: 'minimal', imageRatio: 'square' }} />
<ProductCard product={product} variant="overlay" imageRatio="portrait" />
```

### Checkout parts

`<fct-checkout>` alone renders one form. To place or reorder its sections, put part elements inside it. Parts you leave out are added at the end, in this order:

```html
<fct-checkout receipt-url="/receipt">
  <div class="left">
    <fct-checkout-contact></fct-checkout-contact>    <!-- contact fields -->
    <fct-checkout-address></fct-checkout-address>    <!-- billing, business and shipping address -->
    <fct-checkout-shipping></fct-checkout-shipping>  <!-- shipping rates, order notes -->
    <fct-order-bump></fct-order-bump>                <!-- offers -->
    <fct-checkout-payment></fct-checkout-payment>    <!-- payment, terms, Pay -->
  </div>
  <fct-order-summary></fct-order-summary>            <!-- lines and totals; also works alone -->
</fct-checkout>
```

`<fct-checkout>` still makes every API call, so the parts change only where the sections show.

### Checkout options

| Attribute on `<fct-checkout>` (CheckoutForm prop) | Values | Default |
|---|---|---|
| `layout` (`layout`) | `classic`, `split`: section titles and email first in Contact; CheckoutForm lays the parts out | `classic` |
| `label-style` (`labelStyle`) | `grouped`: fields in one bordered box per section, the name as placeholder, one error line under the box. `docked`, `floating`, `placeholder`: as on the WordPress checkout | `grouped` |
| `payment-view` (`paymentView`) | `logo`: payment methods as cards with their logo. `radio`: rows | the store's Settings → Checkout choice |

Every field keeps a real `<label>` in every style; grouped and placeholder hide it visually only.

**Addresses (layouts with parts).** For a cart that ships, the main box is the **Delivery** address (the store's `shipping_*` fields). Under it, "Use a different billing address" is unticked: billing is the delivery address, and each edit is saved to both `shipping_*` and `billing_*` with `ship_to_different` = `no`, so the order gets a complete billing address. Ticked (`ship_to_different` = `yes`), a **Billing address** box opens, country first, and the two addresses are saved apart. Shipping rates always use the delivery address. Tax uses the address of the store's tax basis (Settings → Taxes): with the default shipping basis, the delivery address in both states; with the billing basis, the billing address. That is how core reads `ship_to_different`. A cart saved with two different addresses opens ticked. A cart with only digital products has one billing box and no toggle. The plain `<fct-checkout>` keeps the store's own field order.

### Express checkout

When the store's Stripe gateway takes payments on the page, `<fct-checkout>` shows Stripe's wallet buttons (Apple Pay, Google Pay, Link) above Contact, with "or" under them. The shopper pays in the wallet sheet. The sheet gives the email and the billing address, and the shipping address when the cart ships. The store quotes its shipping rates for the address in the sheet. PayPal stays in the Payment step.

- **When it shows.** A Stripe gateway in on-site mode, something to pay, no captcha, and no required field that a wallet cannot fill (for example a required custom field). Stripe shows only the wallets that the device and your Stripe account have; with none, the row goes away.
- **Terms.** If the store asks the shopper to accept terms, the wallet sheet opens only after the box is ticked.
- **Subscriptions.** A subscription cart offers Apple Pay and Google Pay but no Link: its payment takes cards only.
- **No layout shift.** The row keeps its height from the first paint when it will likely have buttons. A row that turns out empty, or one that appears late, moves the form with a transform, so the page does not jump.

**Register your storefront's domain with Stripe, or Apple Pay does not show.** Stripe requires this for Apple Pay with Elements ([Apple Pay on the web](https://docs.stripe.com/apple-pay?platform=web)). The domain is the one that shows the buttons, your Astro site (for example `shop.example.com`), not your WordPress site.

1. Open [Payment method domains](https://dashboard.stripe.com/settings/payment_method_domains) in the Stripe Dashboard.
2. Click **Add a new domain**, enter the domain, and click **Save and continue**.
3. Repeat for each other domain or subdomain that shows the checkout. `www.shop.example.com` is a separate domain.

Or register it with the API, with your secret key: `POST /v1/payment_method_domains` with `domain_name=shop.example.com` ([Register domains for payment methods](https://docs.stripe.com/payments/payment-methods/pmd-registration)).

- **Live and test mode.** A domain registered in live mode is also registered in your sandboxes. Register in live mode before you go live. Register each domain once per account.
- **No file to host, no Apple Merchant ID.** Stripe handles Apple's merchant validation, including the Merchant ID and the certificate request: "Don't follow the merchant validation process in the Apple Pay documentation" ([Apple Pay on the web](https://docs.stripe.com/apple-pay?platform=web)).
- **Google Pay and Link.** Stripe marks the registration required only for Apple Pay. A registered domain is ready for the other wallets too.
- **Stripe Connect.** If your store charges through a connected account with direct charges, register the domain on each connected account through the API (platform secret key, `Stripe-Account` header); the Dashboard cannot do it. With destination charges, register it on the platform account ([Register domains for payment methods](https://docs.stripe.com/payments/payment-methods/pmd-registration)).
- **Which browsers.** The checkout asks Stripe for Apple Pay with `applePay: 'auto'`, so Apple Pay shows in Safari. Stripe shows it in other desktop browsers only with `always` ([Express Checkout Element](https://docs.stripe.com/elements/express-checkout-element)).
- **Testing.** Use your test keys and a real card in Apple Wallet: Stripe returns a test token and charges nothing. Test cards cannot go in Apple Wallet. To test on your own computer, serve the site over HTTPS (Stripe suggests a tunnel such as ngrok) and register that domain.

## Analytics

The elements and the catalog components send GA4 ecommerce events (`view_item_list`, `select_item`, `view_item`, `add_to_cart`, `remove_from_cart`, `view_cart`, `begin_checkout`, `add_shipping_info`, `add_payment_info`, `purchase`, `sign_up`, `login`) to `window.dataLayer`, and fire `fct:analytics` on `document` with the same payload. Nothing goes over the network from the kit, and no payload holds personal data. Turn it off with `<html data-fct-analytics="off">` or `window.FCT_ANALYTICS = false`. `@fluent-cart/astro/analytics` exports `track()` and the item helpers for your own events. The starter's README has the GTM and gtag snippets, consent notes and every payload.

## Shared state

`@fluent-cart/astro/stores/cart` and `@fluent-cart/astro/stores/customer` export [Nano Stores](https://github.com/nanostores/nanostores) atoms (`$cart`, `$cartOpen` and `$customer`). Islands in any framework can subscribe to them.

`getClient()` from `@fluent-cart/astro/client` returns the shared `@fluent-cart/storefront` client. It keeps tokens in a first-party cookie on your site, so a server-rendered page can read them with `cookieStore(Astro.cookies, { httpOnly: false })`. Keep `httpOnly: false` here: the browser components read the same cookie, and they cannot read or replace an `httpOnly` cookie that a server page wrote.

## Rebuilds

Add your host's deploy hook (Netlify, Vercel, Cloudflare Pages) in **Settings → Storefront API → Rebuild hooks**. FluentCart posts to it about 60 seconds after a product, price or stock change.

## License

MIT
