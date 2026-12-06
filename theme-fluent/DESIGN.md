# theme-fluent: design spec

A full storefront theme for FluentCart on Astro: the feature set shoppers expect from the best commerce themes, in our own design language. It builds only on `@fluent-cart/astro` (kit components, elements, tokens) and `@fluent-cart/storefront` (the SDK). The minimal `starter-astro` stays as it is.

**Package:** `packages/theme-fluent` (npm name `theme-fluent`, private until it is published).

**Original design.** We match features and UX patterns only. No code, CSS, Liquid, markup, images, icons, copy, names or visual identity comes from any other theme. Layouts are our own and every value comes from kit tokens (`--fct-*`) and theme tokens (`--tf-*`). Images are the store's own product images; logos and press marks are empty placeholders until a merchant adds their own; testimonials quote the store's own approved reviews only, never invented praise.

## Pages

| Route | Built | What it holds |
|---|---|---|
| `/` | build | Home: the sections in `src/config/home.ts`, in order |
| `/collections/all`, `/collections/[slug]` | build, one page per collection | Product grid, filters, sort, counts, URL-synced state |
| `/products/[slug]` | build, one per product | Gallery with zoom and lightbox, swatches, buy box, sticky add to cart, trust badges, accordions, frequently bought together, recently viewed, reviews, JSON-LD |
| `/search` | build (results in the browser) | Search results and empty state (kit `SearchBox`, the starter's built-card approach) |
| `/checkout`, `/checkout/split` | build (form in the browser) | Kit `CheckoutForm`, unchanged |
| `/receipt`, `/account/*` | build (data in the browser) | Kit `Receipt`, `SignIn`, `Account` |
| `/404` | build | Not found: search, popular collections, recently viewed |

Every page uses one frame (`src/layouts/Theme.astro`): announcement bar, header, main, footer, cart drawer.

## Sections

Home sections are Astro components in `src/sections`, chosen and ordered by `src/config/home.ts`. All render at build time; the ones marked JS add a small script.

| Section | Props | JS |
|---|---|---|
| `hero` | `layout`: `split` (default: copy beside a product on its plate, contained, one product per slide) or `full` (a full-bleed `image` for lifestyle photos); `slides: { heading, text?, cta?: { label, href }, productSlug?, image? }[]`; `interval` (default 6 s). Controls sit under the slides | yes: slideshow. The WAI-ARIA carousel pattern: previous/next and pause buttons, slide picker, `aria-live` off while playing; no autoplay with `prefers-reduced-motion`; autoplay stops on hover and on focus |
| `featured-collection` | `title`, `collection?` (slug; default newest), `limit` (4) | no (cards add quick add, below) |
| `collection-tiles` | `title`, `limit` (4), `only?` (slugs, in order). The name and count sit under the image. The image: `collectionImages` in `config/theme.ts`, else the first physical product; a collection whose only cover another tile shows is left out. Two columns on phones | no |
| `image-with-text` | `eyebrow?`, `heading`, `text`, `cta?`, `productSlug?` or `image?`, `imageSide` (`left`/`right`) | no |
| `testimonials` | `title`, `limit` (3) | no. Quotes the store's approved reviews (`GET products/{slug}/reviews` at build); not rendered when there are none; "Verified buyer" only when the review says so |
| `logo-strip` | `title?`, `logos: { name, src? }[]`. Not in the demo home: add your own logos | no |
| `newsletter` | `heading`, `text`, `action?` (form POST URL) | no |
| `countdown` | `heading`, `text?`, `endsAt` (ISO 8601), `cta?`. Config only; the demo copy names no discount | yes: ticks each minute and removes itself at `endsAt`; not rendered at all when the build is after `endsAt` |

Frame components:

| Component | Props | JS |
|---|---|---|
| `AnnouncementBar` | `messages: { text, href? }[]`, `interval` (5 s), `dismissible` | yes: rotation (paused on hover/focus and with reduced motion), dismiss remembered in `localStorage` |
| `Header` | `menu` (built from collections), `sticky` | yes: hides on scroll down, shows on scroll up (transform only, no layout shift); `position: sticky` keeps its place in the flow. Below 860px a menu button opens a drawer (a modal `<dialog>`: focus trap and Escape from the browser) with every collection and its count, account, search and currency |
| `MegaMenu` | from collections: one column per top-level category (`parent_id` null), its children, and the first product image | yes: the disclosure navigation pattern (button + `aria-expanded`, Escape closes, focus returns), not a `menu` role |
| `SearchBox` | kit, `collapsible` | kit `<fct-search>` |
| `CartDrawer` | kit `<fct-cart>` | kit |
| `CurrencySelector` | shown when `store.currencies` has more than one | yes: sets `?currency=`, kept in `localStorage`; prices re-render from the API (static HTML is the base currency) |

Product card (theme wrapper around the kit's `ProductCard` data):

- second image on hover (the product's second image; none on touch);
- colour swatches from variants that have their own image (the API has no colour values, see gaps): a swatch shows the variant's image thumbnail and switches the card image;
- quick add: one variant adds at once (`<fct-add-to-cart>`); several open a quick-view `<dialog>` (modal dialog pattern) with the variant picker;
- badges: Sale (kit), Sold out (kit), New (created within `newDays`, default 30, theme config).

## Collection page (as built)

- Facets: Collection (on `/collections/all`), Availability (in stock), Offers (on sale, shown when any card is), Price (from–to; a product's price range overlaps the filter). Sort: Featured (catalog order), Newest, Price low–high, Price high–low, Name. No option facets (the API has no options).
- Counts: each option shows how many cards would show with it, the other facets applied; an option with none is disabled unless checked.
- State in the URL (`?collection=a,b&available=1&sale=1&min=&max=&sort=`), written with `replaceState`; other parameters (such as `currency`) are kept.
- 24 cards at a time, then "Load more". The result line, the "Show N products" button and the removable chips follow every change.
- No layout shift: the filter core is inlined right after the grid and applies a filtered URL before the first paint (the grid waits hidden until then); the chips sit in the fixed-height bar row.
- Below 861px the filters are a modal drawer from "Filter"; above, the same element is the sidebar.

## Product page (as built)

The kit's ProductGallery (with hover zoom and a lazy full-screen lightbox) beside the kit's ProductInfo (swatch chips when the swatch rule passes, the phone sticky buy bar), trust lines and short config panels; then the kit's ProductDescription at full width, frequently bought together (related products, one-time items), the kit's Reviews (when any) and recently viewed (localStorage, product data only).

## Other pages (as built)

`/search` (built cards, the API picks and orders them), `/checkout` and `/checkout/split` (the kit's CheckoutForm in a focused frame with no theme script: the theme checkout loads exactly the kit's 19.7 KB), `/receipt`, `/account/sign-in` and `/account/*` (the kit's components on the theme frame, noindex), and a 404 page (search, popular collections, recently viewed).

## Customer portal (as built)

The kit's account elements render each page's one header (title, subtitle, actions; `headingLevel={1}`), so the theme page has no heading of its own. `AccountLayout` adds an account card (initials, name, email from this browser's sign-in; its room is kept, so nothing shifts), a side menu with a line icon per item and Sign out at the bottom; on a phone, one sideways tab row with the current item in view.

- Dashboard: count tiles that link on; recent orders with item pictures (up to 3, then +N), pills and View; the active subscriptions with their picture.
- Orders: rows (cards on a phone) with pictures, number, date, item count, pills, total, View.
- Order details: Pay now (core's pay link, when unpaid), View receipt, Buy again (the kit cart store; items no longer sold are named and skipped). A timeline from the order data only: Placed, Paid, then Delivered (access granted) for a paid digital order, or Shipped/Delivered from shipping_status for goods. Items with pictures; Summary, Payment, Addresses and Subscriptions cards.
- Subscription: a summary card (picture, plan, price, status, next payment, payment method, payments), payment history linked to the orders, and a quiet "Want to stop this subscription? Cancel subscription" line at the bottom; the browser's confirm keeps the step deliberate, with no red.
- Downloads: one card per product with its cover; each file with its type, size and a Download button. Licenses: picture, status pill, the key in a read-only field with Copy, a sites meter, Show sites. Addresses: a card grid with a dashed "Add address" tile. Profile: one form card.
- Pictures come from the API (Image or null); without one, a tile with the first letter. Words come from one map in the kit (status.js).
- Click-only code (address form, card update, license sites) loads on first use: the account pages load 20.8 KB of their 22 KB.

## Element looks (config)

`src/config/theme.ts` picks the kit's looks where the theme uses kit elements: `product.gallery` (thumbs-left, thumbs-below, grid-2col, stacked, slider), `product.buyBox` (stacked, compact, side-panel), `product.picker` (chips, swatches, image-chips, select, plans), `product.price` (inline, stacked, large) and `product.showSavings`; `footer.variant` (columns, compact, newsletter) with `footer.newsletter.action`. Undefined keeps each default. Every look is shown live at `/elements`.

## Presets

Three presets, as token files only (`src/styles/presets/*.css`). The page sets `data-preset` on `<html>`; on the demo, `?preset=` switches it before the first paint. A merchant ships one preset by keeping one file.

I named them **Plain**, **Bold** and **Luxe**. "Minimal" was proposed; it is also the name of an old Shopify theme, so the first preset is Plain.

| Token | Plain | Bold | Luxe |
|---|---|---|---|
| `--fct-accent` | `#1d2026` | `#d63c16` | `#1f3a32` |
| `--fct-accent-contrast` | `#ffffff` | `#ffffff` | `#f7f3ec` |
| `--fct-text` | `#1d2026` | `#101010` | `#23201c` |
| `--fct-text-muted` | `#5f6470` | `#4a4a4a` | `#6b6458` |
| `--fct-surface` | `#ffffff` | `#ffffff` | `#f7f3ec` |
| `--fct-surface-2` | `#f4f5f7` | `#f2efe9` | `#efe8dc` |
| `--fct-border` | `#d9dce1` | `#101010` | `#cfc5b4` |
| `--fct-divider` | `#eceef1` | `#e2ded6` | `#e4dccd` |
| `--fct-sale` | `#b4232c` | `#d63c16` | `#8a3b2a` |
| `--fct-radius` / `-lg` | 8px / 14px | 0 / 0 | 2px / 4px |
| `--fct-font` | system sans | Arial Narrow stack | Avenir Next stack |
| `--tf-font-display` | = body | Impact / Arial Black | Iowan Old Style / Palatino |
| `--tf-heading-weight` | 650 | 800 | 500 |
| `--tf-heading-tracking` | -0.02em | 0.01em | 0 |
| `--tf-eyebrow-case` / tracking | none / 0 | uppercase / 0.12em | uppercase / 0.22em |
| `--tf-section-space` | 72px | 56px | 96px |
| `--tf-page-width` | 76rem | 82rem | 74rem |
| `--tf-button-radius` | 999px (pill) | 0 | 2px |
| `--tf-hero-height` | min(78svh, 640px) | min(86svh, 720px) | min(82svh, 680px) |
| `--tf-announce-bg` / `-fg` | surface-2 / text | `#101010` / white | `#1f3a32` / ivory |

All fonts are system stacks: no web font, so no font request and no font swap shift. Presets are light only; the theme sets `data-theme="light"` (a dark preset is a later option). Text contrast: `test/contrast.test.mjs` checks every text colour on its background in each preset at 4.5:1 or more. Bold's orange was darkened from `#e8421a` (4.02:1 with white) to `#d63c16` (4.65:1).

## API gaps (filters and swatches)

Checked against `packages/storefront/openapi.yaml`.

`GET /products` takes `cursor`, `per_page` (≤ 100), `search` (title), `collection` (one slug), `updated_since` and `currency`. It returns products oldest first. Missing for the collection page:

| Need | In the API? | Theme approach |
|---|---|---|
| Sort (price, newest, name) | No `sort` parameter | Sort the build-time catalog in the browser (as the starter does) |
| Price range filter | No `min_price`/`max_price` | Filter the built cards in the browser by `price_range` |
| Availability filter | No `in_stock` parameter (products and variants carry `in_stock`) | Browser filter on the built cards |
| Several collections at once | `collection` takes one slug | Browser filter (collections are on each product) |
| Variant options (size, colour) | **Not exposed.** A variant has `id`, `title`, `sku`, `price`, `compare_at_price`, `in_stock`, `payment_type`, `subscription`, `image`; no option names or values | **No option filters.** Swatches use variants with their own image; the variant title is the label |
| Colour values for swatches | None | Image swatches, not colour chips |
| Facet counts | None | Counted in the browser from the built catalog |
| Product tags, "new" flag, featured flag | None (`created_at` exists) | "New" from `created_at`; featured = config |
| Menu / navigation | None | Built from collections (`parent_id` gives the tree) |
| Newsletter sign-up | No endpoint | The form posts to a configured `action` (e.g. a FluentCRM form) |
| Frequently bought together | No order co-occurrence data | Build time, from the kit's `relatedProducts` (same collection) |

Because filtering runs on the build-time catalog, a collection page holds every card of that collection in its HTML. That is fast up to a few hundred products per collection; past that, the page should page server-side, which needs `sort`, price and availability parameters on `GET /products` (an add-on change, not core). I recommend adding those parameters before a large store uses the theme.

## JS budgets

Own JavaScript loaded up front, gzip, measured like `packages/scripts/check-theme-bundle.mjs` (module scripts and their static imports; lazy chunks excluded). Today's starter, same method: home 14.3 KB, product list 15.4 KB, product 17.0 KB, search 14.8 KB, checkout 19.4 KB.

| Page type | Budget | Main additions over the starter |
|---|---|---|
| Home | 20 KB | slideshow, announcement rotation, header scroll, mega menu, countdown |
| Collection | 22 KB | filters, sort, URL state, quick add (quick view lazy) |
| Product | 24 KB | gallery zoom, lightbox (lazy on first open), swatches, recently viewed |
| Search | 20 KB | header frame |
| Checkout | 20 KB | the kit's checkout; the focused checkout frame has no theme header |
| Checkout | 20 KB | unchanged (the checkout layout has no theme header) |
| 404 | 18 KB | header frame, recently viewed |

In this repo, `npm run verify` (at the workspace root) runs `scripts/check-theme-bundle.mjs`, which fails over budget per page type. These are our budgets for the theme as we ship it; a merchant's copy uses `npx fluent-cart check` and decides its own limits. Quick view, the lightbox and the currency selector load on first use.

## Quality bar

- CLS < 0.02 on every page type at 1280 and 390 px, measured like the starter's perf spec (slideshow, announcement bar, header hide/show, mega menu and swatches change no layout: transforms, reserved sizes, and `aspect-ratio` on media).
- Keyboard and screen reader: the patterns named above (carousel, disclosure navigation, modal dialog, combobox from the kit, accordions as `<details>`), visible focus everywhere, `prefers-reduced-motion` respected, 44 px touch targets.
- SEO: the kit's `ProductSchema`, canonical and share tags, sitemap and robots (as the starter); collection pages get `CollectionPage` + `BreadcrumbList` JSON-LD.
- Analytics: the kit's GA4 events; the theme adds `select_item` from quick view and `view_item` from it, using the same item rule.
- No new runtime dependency.

## Slices

1. This spec, the preset files and rough home screenshots.
2. Header (announcement bar, sticky hide/show, mega menu, search, cart, currency) and the home sections, finished.
3. Collection page: filters, sort, mobile filter drawer, URL state, counts; product cards (hover image, swatches, quick add/view, badges).
4. Product page: gallery zoom and lightbox, swatches, sticky add to cart, trust badges, accordions, frequently bought together, recently viewed, reviews.
5. Preset polish, 404, perf and accessibility pass.

## Open points

- **Demo port.** The theme runs on `localhost:4322` (in the store's allowed origins); the minimal starter needs no running server.
- **API parameters** for server-side sort and filters (above): recorded as an add-on follow-up for large stores, not in this project.
