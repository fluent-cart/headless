---
name: fluent-cart-verify
description: Verify a FluentCart Astro store before reporting work as done - build it, run `npx @fluent-cart/astro check`, read and fix its findings, and test the pages in a browser. Use at the end of any change to the store, before a deploy, or when asked whether the store is ready.
---
<!-- Written by @fluent-cart/astro 0.1.0 (npx @fluent-cart/astro init). The next init replaces this file. Put your own rules in AGENTS.md outside the FluentCart section, or in a skill folder of your own; or remove this line to keep your edits here. -->

# Verify before you say done

## 1. Build and check

```sh
npx astro build
npx @fluent-cart/astro check
```

| Check | Needs | Fails when | Typical fix |
|---|---|---|---|
| `api` | `.env` and the store online | The store does not answer this site | See `fluent-cart-connect` |
| `bundle` | `dist/` from a build | Above a limit the store owner set in `package.json`. Warns above 50 KB, or when a payment script loads up front. Prints each page type's JS size | See `fluent-cart-performance` |
| `images` | `dist/` from a build | An `<img>` has no `alt` | Describe the image; `alt=""` only when decorative |
| `css` | `src/` | Warnings only: a raw colour, `!important`, a global element rule | See `fluent-cart-design` |
| `cls` (only with `--only cls`) | A running site (`--url`) and Playwright | Layout shift above 0.1 at phone or desktop width; warns above 0.02. Add `--pages` for URL-dependent pages such as `/search?q=shirt` | See `fluent-cart-performance` |

After the build checks, serve the site and run `npx @fluent-cart/astro check --only cls --url http://localhost:4321 --pages "<pages your change touched that read the URL>"`. If you cannot (no Playwright, no browser), say so and report layout shift as not measured.

Each finding gives the file (and line for CSS) and a fix. `--json` gives the same as data; `--only api,bundle` runs some checks; `--strict` makes warnings fail. Fix all errors. Fix warnings, or say why one stays.

**When the store cannot be reached** (no `.env`, offline, a sandbox), `astro build` cannot load the catalog. Run what you can (`--only css` needs no store). Report each check as passed, failed or not run, with the reason; say if `dist/` is from an older build. Do not report the work as verified. If `node_modules` is missing and you may not install, say so: `npx @fluent-cart/astro` then cannot run offline.

Do not weaken a check, a test or the owner's limits to make your change pass. If your change alters behaviour on purpose, update the test that describes it and say so. If a check looks wrong, say so.

## 2. Look at it

Serve the build. With a static site: `npx astro preview --port 4321`. With the Node adapter (`@astrojs/node`, standalone): `PORT=4321 node dist/server/entry.mjs`. That origin (`http://localhost:4321`) must be in the store's allowed origins. For the dev server, an agent runs `npx astro dev --ignore-lock`: without it, Astro moves the server to the background when an agent starts it. A local store with its own certificate needs `NODE_OPTIONS=--use-system-ca` for the build and the server (see `fluent-cart-connect`).

- **Always:** the pages your change touches, at 390 px and at desktop width.
- **If you changed a layout, the header or footer, or global CSS:** also home, a collection, a product with variants, search and the cart drawer.
- **If you changed checkout, sign-in or account:** those pages too. Account pages need a signed-in customer (a code by email): use a test account the merchant gave you, or report them as not tested.

On each: keyboard only (every control reachable, focus visible, Escape closes the cart and dialogs), nothing jumps while loading, dark mode if the design has one. If the project has browser tests (Playwright under `e2e/`), run the ones for the pages you changed; a new spec file runs only once the config lists it (`testMatch` in `playwright.config.*`). Never run tests that place orders against a live store.

Add a product to the cart and open the checkout. **Do not place an order** unless the store's payment gateway is in test mode and the person you work for agreed.

If you cannot open a browser, say which of these you could not check.

## 3. Report

Say what you changed, the `check` result (errors, warnings, the heaviest page of each kind with its KB), what your change added to each page's JS, and anything you could not test. Report a failure as a failure.
