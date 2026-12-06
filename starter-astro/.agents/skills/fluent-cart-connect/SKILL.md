---
name: fluent-cart-connect
description: Connect an Astro site to a FluentCart store, or fix the connection. Use when setting FCT_STORE_URL or FCT_STORE_KEY, when the site shows no products, when an API call fails with invalid_store_key, origin_not_allowed, storefront_disabled or rest_no_route, when deploying to a new domain, or when setting up rebuilds on product changes.
---
<!-- Written by @fluent-cart/astro 0.1.0 (npx @fluent-cart/astro init). The next init replaces this file. Put your own rules in AGENTS.md outside the FluentCart section, or in a skill folder of your own; or remove this line to keep your edits here. -->

# Connect the site to the store

## What must be true

| Where | What |
|---|---|
| WordPress | FluentCart and the **FluentCart Headless** plugin are active |
| FluentCart → Settings → Storefront API | The API is on; this site's origin is in **Allowed origins**; you have the **store key** (`fct_pk_…`) |
| This site's `.env` | `FCT_STORE_URL` (the WordPress address, no path) and `FCT_STORE_KEY`. `FCT_SITE_URL`, this site's public address, is optional locally (default `http://localhost:4321`) and **required in production**: canonical links, Open Graph and the sitemap use it |
| `astro.config.mjs` | `fluentCart({ storeUrl, storeKey })` in `integrations` |

Add the integration to the project's existing `astro.config.mjs`; keep its `adapter`, `output` and other integrations (a sitemap, for example). A new project can start from this:

```js
// astro.config.mjs (a minimal one)
import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';
import fluentCart from '@fluent-cart/astro';

const env = loadEnv(process.env.NODE_ENV ?? 'development', process.cwd(), 'FCT_');

export default defineConfig({
  site: env.FCT_SITE_URL || 'http://localhost:4321',
  integrations: [fluentCart({ storeUrl: env.FCT_STORE_URL, storeKey: env.FCT_STORE_KEY })],
});
```

The store key is public: it ends up in the browser bundle. It identifies the storefront; it grants no admin access. The Storefront API only does what a shopper can do (read the catalog, run a cart and checkout, and, with a sign-in, see that customer's own orders). The allowed origins stop other websites from calling it from a browser; they are not a lock against scripts. Do not treat the key as a secret, and never ask for or store any other WordPress credential.

## Test the connection

```sh
npx @fluent-cart/astro check --only api                      # as http://localhost:4321
npx @fluent-cart/astro check --only api --origin https://shop.example.com
```

It prints the store's host and the answer, never the key.

| Answer | Cause | Fix |
|---|---|---|
| Cannot reach the host | Wrong `FCT_STORE_URL`, or the site is down | Use the WordPress address, for example `https://store.example.com` |
| Cannot reach the host (a certificate code) | A local site's certificate (Valet, Herd, LocalWP, mkcert) that Node does not trust | Trust its CA in the system and run with `NODE_OPTIONS=--use-system-ca` (Node 22.15 or later), or `NODE_EXTRA_CA_CERTS=/path/to/ca.pem` |
| 404 `rest_no_route` | The Headless plugin is not active | Activate FluentCart Headless in WordPress → Plugins |
| 404 `storefront_disabled` | The API is off | Turn it on in Settings → Storefront API |
| 401 `invalid_store_key` | Wrong or rotated key | Copy the key again into `FCT_STORE_KEY`, then rebuild |
| 403 `origin_not_allowed` | This site's origin is not allowed | Add the exact origin (scheme, host, port; `www.` is a different origin) |
| 429 `rate_limited` | Too many writes in a minute | Wait a minute; do not loop requests |

A browser that shows a CORS error usually means `origin_not_allowed`: check the allowed origins first.

## Rebuilds

Catalog pages are built from the API, so a product change needs a rebuild. Create a deploy hook on the host (Netlify, Vercel, Cloudflare Pages) and add its URL in **Settings → Storefront API → Rebuild hooks**. The store posts to it about 60 seconds after a product, price, stock or review change. That post runs on WP-Cron, which runs only when someone loads a WordPress page, and a headless store sends WordPress little traffic. Ask the merchant to set `DISABLE_WP_CRON` and a real system cron that calls `wp-cron.php` every minute; without it a rebuild can wait hours. The cart and checkout always use live prices and stock, so a page that is briefly out of date cannot sell at a wrong price.

`fluentCartLoader({ incremental: true })` fetches only the products changed since the last build. A product unpublished since then stays until a full build. For a full build, clear the content cache: `npx astro build --force`. Then check that the removed product's page is gone from `dist/`.
