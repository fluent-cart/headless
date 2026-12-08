# starter-next

A small [FluentCart](https://fluentcart.com) store on Next.js (App Router). WordPress with FluentCart is the backend and the only source of truth; this site reads it through the Storefront API.

- **Catalog pages are static** (home, all products, collections, products): built from [`@fluent-cart/storefront`](../storefront) on the server, refreshed when the store calls the rebuild hook (`app/api/revalidate`), and at most an hour old otherwise.
- **Cart, checkout, receipt and account are live**, in the browser: the [`@fluent-cart/elements`](../elements) web components (`<fct-cart>`, `<fct-checkout>`, `<fct-receipt>`, `<fct-sign-in>`, `<fct-account-*>`). Payments (Stripe and PayPal confirmed in the browser, offline methods) work as in the Astro kit, because they are the same elements. Each page loads only the elements it uses, after it renders.
- **No UI framework** beyond React itself; the option picker and gallery are one small client component.

## Start

```sh
cp .env.example .env.local     # the store's address and its Storefront API key
npm install
npm run dev
```

In WordPress (FluentCart → Settings → Storefront API):

1. Add this site's address to the allowed origins (for development, `http://localhost:3000`).
2. Add `https://<your site>/api/revalidate?secret=<FCT_REVALIDATE_SECRET>` as a rebuild hook. The store calls it about 60 seconds after a product, price or stock change.

## Routes

| Route | What |
|---|---|
| `/`, `/products`, `/collections/[slug]`, `/products/[slug]` | The catalog, static (ISR) |
| `/search` | Search, rendered per request; a plain GET form, so it works without JavaScript |
| `/checkout`, `/receipt` | `<fct-checkout>` (classic two columns) and `<fct-receipt>` |
| `/account/sign-in`, `/account`, `/account/[section]` | Sign-in by emailed code; orders, downloads, subscriptions, licenses, addresses, profile |
| `POST /api/revalidate?secret=…` | The rebuild hook: revalidates every page |

## Check it

```sh
npx next build
npx fluent-cart check --origin http://localhost:3000
```

`check` reads the prerendered pages in `.next/server/app`: the API connection, first-load JS per route (gzip, with the part every page shares, Next.js and React, shown apart), image alt text and CSS.

## Styles

`app/globals.css` sets the store's tokens (`--fct-*`) and the layout; `@fluent-cart/elements/theme.css` styles the elements. Element styles sit in `:where()`, so any rule you write wins. Keep your own element resets in `:where()` too, or they override the elements' layout.
