---
name: fluent-cart-connect
description: Connect a Next.js site to a FluentCart store - set NEXT_PUBLIC_FCT_STORE_URL and NEXT_PUBLIC_FCT_STORE_KEY, add the site to the store's allowed origins, set up the rebuild hook (app/api/revalidate) and read Storefront API errors. Use when setting up a new site, moving it to a new domain, or when the store does not answer.
---
<!-- Written by fluent-cart 0.2.0 (npx fluent-cart init). The next init replaces this file. Put your own rules in AGENTS.md outside the FluentCart section, or in a skill folder of your own; or remove this line to keep your edits here. -->

# Connect the site to the store

## 1. Environment

In `.env.local` (and the host's environment for production):

```sh
NEXT_PUBLIC_FCT_STORE_URL=https://store.example.com     # the WordPress site, no trailing path
NEXT_PUBLIC_FCT_STORE_KEY=fct_pk_…                      # FluentCart → Settings → Storefront API
FCT_REVALIDATE_SECRET=<a long random string>            # server-only, never NEXT_PUBLIC_
```

- The store key is public by design: the elements send it from the browser.
- The server components read the same two variables to build the catalog. `@fluent-cart/elements` reads them through its `#fluent-cart/config` import; Next.js writes them into the build, so **rebuild after changing them**.

## 2. In WordPress (FluentCart → Settings → Storefront API)

1. **Allowed origins:** add every address the site runs on: `http://localhost:3000` for `next dev`, the preview domain, the production domain. A browser call from an origin not on the list fails with `origin_not_allowed`.
2. **Rebuild hook:** add `https://<site>/api/revalidate?secret=<FCT_REVALIDATE_SECRET>`. The store POSTs `{reason, product_ids, sent_at}` to it about 60 seconds after a product, price or stock change; the route checks the secret and revalidates every page.

## 3. Check

```sh
npx fluent-cart check --only api --origin http://localhost:3000
```

It calls the store as the browser would, and prints the host and the HTTP status, never the key.

| Error code | Meaning | Fix |
|---|---|---|
| `invalid_store_key` | Wrong or missing key | Copy the key again from Storefront API settings; rebuild |
| `origin_not_allowed` | This site's address is not on the list | Add it to the allowed origins |
| `storefront_disabled` | The Storefront API is off | Turn it on in the settings |
| `rate_limited` | Too many calls | Wait, and do not call the API in a loop at build time: `catalog()` reads the products once per build |
| A certificate error | A local store with a self-signed certificate | Run with `NODE_OPTIONS=--use-system-ca`, or trust the local CA |

Test the hook: `curl -X POST "https://<site>/api/revalidate?secret=…"` answers `{"revalidated":true}`; a wrong secret answers 401.
