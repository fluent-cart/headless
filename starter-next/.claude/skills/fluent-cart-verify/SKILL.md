---
name: fluent-cart-verify
description: Verify a FluentCart store on Next.js before reporting work as done - build it, run `npx fluent-cart check`, read and fix its findings, and test the pages in a browser. Use at the end of any change to the store, before a deploy, or when asked whether the store is ready.
---
<!-- Written by fluent-cart 0.2.0 (npx fluent-cart init). The next init replaces this file. Put your own rules in AGENTS.md outside the FluentCart section, or in a skill folder of your own; or remove this line to keep your edits here. -->

# Verify before you say done

## 1. Build and check

```sh
npx next build
npx fluent-cart check --origin http://localhost:3000
```

| Check | Needs | Fails when | Typical fix |
|---|---|---|---|
| `api` | `.env.local` and the store online | The store does not answer this site | See `fluent-cart-connect` |
| `bundle` | `.next/` from a build | Above a limit the store owner set in `package.json` (`fluentCart.budgets`). Prints each page type's first-load JS (gzip) and its own part; warns when a page's own JS is above 50 KB, or a payment script loads up front | Server components, `import()` for heavy client code |
| `images` | `.next/` from a build | An `<img>` has no `alt` | Describe the image; `alt=""` only when decorative |
| `css` | `app/` | Warnings only: a raw colour, `!important`, a global element rule | Tokens; resets in `:where()` |

The JS every page shares (Next.js, React, the root layout, about 170 KB) is shown apart: report the per-page numbers your change moved.

## 2. Layout shift

```sh
npx next start -p 3000 &
npx fluent-cart check --only cls --url http://localhost:3000
```

Needs Playwright in the project (`npm install -D @playwright/test && npx playwright install chromium`). It measures the home page and one page of each kind at a phone and a desktop width. Target 0.02 or less.

## 3. In a browser

- A product page: pick each option; Add to cart opens the drawer and the badge counts.
- The checkout: the fields, shipping, the summary and the payment methods render; no console errors.
- Signed out, an account page goes to sign-in.

## 4. Report

For each check say passed, failed (and what you fixed) or not run (and why). Quote the numbers.
