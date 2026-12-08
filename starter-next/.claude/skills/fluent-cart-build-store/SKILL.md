---
name: fluent-cart-build-store
description: Build or extend a FluentCart store on Next.js (App Router) - read the catalog in server components with @fluent-cart/storefront, render product options and variants, and use the @fluent-cart/elements web components for the cart and account. Use when adding or changing pages, product or collection layouts, or the header and cart.
---
<!-- Written by fluent-cart 0.2.0 (npx fluent-cart init). The next init replaces this file. Put your own rules in AGENTS.md outside the FluentCart section, or in a skill folder of your own; or remove this line to keep your edits here. -->

# Build the store's pages

## Data: server components, once per build

`lib/store.ts` has `store()` (the Storefront API client), `catalog()` (every published product, read once per build) and `collectionsOf()`. Catalog pages are server components with `export const revalidate = 3600` and `generateStaticParams`; the rebuild hook refreshes them sooner.

- A product has `title`, `slug`, `description` (HTML from the store), `excerpt`, `images` (each with `url`, `alt`, `width`, `height` and `sizes` for `srcset`), `price_range` (`min`/`max` money), `in_stock`, `default_variant_id`, `options` and `variants`, `collections`, `rating` and `seo`. The API has no custom fields.
- Money is `{ amount, currency_code }` in major units. Format it with `Intl.NumberFormat`; never do arithmetic on catalog prices for what the shopper pays: the cart and checkout take the store's live prices.
- **Options:** `product.options` lists the options (`slug`, `name`, `values`); each variant's `options` maps option slug → value slug. `lib/variants.mjs` resolves the chosen variant and which values can still be chosen. When `options` is empty, list `variants` by `title`.

## Live pieces: the elements

| Element | Import (in `components/LoadElements.tsx`) | Put it |
|---|---|---|
| `<fct-cart checkout-url="/checkout">` | `@fluent-cart/elements` | Once, in the root layout (it is there) |
| `<fct-cart-badge>` with a `<button data-fct-cart-open>` inside | `@fluent-cart/elements` | The header |
| `<fct-add-to-cart variation-id="…">` | `@fluent-cart/elements` | The product page; draw its `<button class="fct-button" data-part="button">` inside, so nothing moves |
| `<fct-checkout>`, `<fct-receipt>`, `<fct-sign-in>`, `<fct-account-*>` | see `fluent-cart-checkout` | Their own pages |

- A page loads the elements it uses with `<LoadElements names={['checkout']} />`. They load after the page renders, in chunks of their own.
- Declare a new tag in `types/fct.d.ts` for TSX.
- Change a variant: give `<fct-add-to-cart>` a new `key` with the new `variation-id`, so React replaces it.

## Look

- Tokens (`--fct-accent`, `--fct-radius`, `--fct-font` …) on `:root` in `app/globals.css`. The elements read them.
- Your CSS is imported before `@fluent-cart/elements/theme.css`; keep resets in `:where()`.
- Images: plain `<img>` with `width`, `height`, `srcSet` from `image.sizes` and `sizes`; `loading="lazy"` below the fold, `fetchPriority="high"` for the product's main picture.
