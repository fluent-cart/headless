# FluentCart Astro starter

A small, plain store built only from `@fluent-cart/astro`. Pages are in `src/pages`, the store frame in `src/layouts/Base.astro`, the checkout frame in `src/layouts/CheckoutLayout.astro`. Settings go in `.env` (see `.env.example`).

- Routes: `/products` lists every product and filters by `?collection=<slug>` (there are no `/collections/*` pages); `/products/<slug>`; `/search` builds every product's card at build time, then shows and orders them by the search API's answer (a product published after the last build has no card until the next build); `/checkout` (classic) and `/checkout/split` (in `CheckoutLayout bare`, with `backUrl`): keep the one you use and delete the other; `/receipt`; `/account/*`.
- The header's cart badge is a server island (`CartBadge.astro`, `server:defer`): it reads the visitor's cart cookie on the server, so the site needs the Node adapter. Keep `adapter` in `astro.config.mjs`.
- Run it with `npm run dev` (port 4321). It uses the Node adapter: serve a build with `node dist/server/entry.mjs`, not `astro preview`.
- Check it with `npm run build && npx @fluent-cart/astro check`. Browser tests (Playwright, `e2e/`): `npx playwright test --project=browse` covers the catalog, cart and search and places no order; `checkout-address` and `checkout-perf` place none either. The store limits calls per IP: run those projects one at a time with a minute between them. **The purchase tests (`purchase-*.spec.mjs`) place real orders.** They run only with `E2E_ORDERS=1`. The Stripe and PayPal ones skip themselves on a live gateway (the Stripe key's prefix; PayPal's login domain); Cash on Delivery moves no money but sends the store's order emails. Run them only against a store in test mode, with the owner's OK; never set `E2E_ALLOW_LIVE_ORDERS=1` yourself.

<!-- fluent-cart:start -->
<!-- @fluent-cart/astro 0.1.0: npx @fluent-cart/astro init updates this section; write your own notes outside it. -->
## FluentCart storefront (Astro)

This site is a headless store. **WordPress with FluentCart is the backend and the only source of truth** (products, prices, stock, carts, orders, customers). This Astro site reads it through the Storefront API with `@fluent-cart/astro`, which uses `@fluent-cart/storefront` for every call.

- **Catalog pages are static.** `fluentCartLoader()` reads the products at build time. The store posts to the host's deploy hook about 60 s after a product, price or stock change, and the site rebuilds.
- **Cart, checkout, receipt and account are live.** The `<fct-*>` web components call the store from the browser. Never copy prices, stock or totals into code: the store computes them.
- **Component reference:** `components.md` beside the `fluent-cart-build-store` skill (`.agents/skills/fluent-cart-build-store/components.md`, or the `.claude/skills/` copy) lists every component's import, props with types and defaults, slots and `data-part` names, every `<fct-*>` element and every token. It is generated from the kit source and needs no install. What each design variant looks like: `node_modules/@fluent-cart/astro/README.md`. The API types: `node_modules/@fluent-cart/storefront/`.

### Rules

1. **Build from the kit.** Use the kit's components and elements before you write your own. Pick a look with `variant` and options, not by rewriting markup. A component with no `variant` keeps its default look.
2. **Style with tokens.** Set `--fct-*` tokens on `:root` (or on one element). Target inner pieces by `[data-part="…"]`. Kit CSS sits in `:where()` (zero specificity), so a plain selector wins: never use `!important`. Scope element resets to your markup (`.my-page a`, not `a`).
3. **Performance first.** Every KB of JavaScript must earn its place. Render at build time; load behaviour with `import()` only when it is needed; no UI framework for small widgets. The kit pages load about 15–20 KB of their own JS (gzip): keep yours close to that. `npx @fluent-cart/astro check` prints each page type's size: report what your feature added. It warns only above 50 KB, as an alarm for something clearly heavy, not as a target. The store owner decides what their store loads, and can set their own limits in `package.json`. Never load a payment script (Stripe.js, PayPal, Paddle, Accept.js) yourself: the checkout loads it when the shopper picks that gateway.
4. **No layout shift.** Give every image and late-loading block its space from the first paint (aspect-ratio or a fixed height). Target CLS < 0.02.
5. **Accessible by default.** Real `<label>`s, `alt` on every image (`alt=""` only when decorative), visible focus, keyboard use, `prefers-reduced-motion` respected. A popup is a native `<dialog>` opened with `showModal()`: a visible title it is labelled by, a close button, Escape closes it, focus goes into it and back to the button that opened it.
6. **Original and honest content.** No copied themes, brands, logos or images. Never invent reviews, ratings, "verified buyer" marks, discounts, stock counts or policies the store does not have.
7. **Secrets.** `FCT_STORE_KEY` is public by design (it goes in the browser bundle). Nothing else from WordPress (passwords, application passwords, gateway secret keys) belongs in this site.

### Before you change a page

Build and measure first, so you can report what your change cost: `npx astro build && npx @fluent-cart/astro check --only bundle`. Always run the kit's command as `npx @fluent-cart/astro …` (not `npx fluent-cart`, which could fetch an unrelated package).

### Before you say it is done

```sh
npx astro build
npx @fluent-cart/astro check        # api, bundle, images, css; each finding gives the file and the fix
npx @fluent-cart/astro check --only cls --url http://localhost:4321   # layout shift, with the site running (needs Playwright)
```

Fix every error. Fix warnings unless you have a reason, and say the reason. The `fluent-cart-verify` skill says what each check needs and what to do when the store cannot be reached.

### Skills

**Before a task in the table below, read the matching skill.** The same files are in `.agents/skills/<name>/SKILL.md` (Codex, Antigravity) and `.claude/skills/<name>/SKILL.md` (Claude Code). `npx @fluent-cart/astro init` writes both; do not edit them (your edits would be replaced, and the two copies would differ). Put project rules in this file, outside the FluentCart section.

| Skill | Use it to |
|---|---|
| `fluent-cart-connect` | Connect the site to the store: `.env`, the store key, allowed origins, the rebuild hook; read API errors |
| `fluent-cart-build-store` | Build or extend the store's pages from the kit |
| `fluent-cart-design` | Choose a look: tokens, variants, type and spacing for this kind of store |
| `fluent-cart-checkout` | Set up and style the checkout, receipt and account |
| `fluent-cart-performance` | Keep pages fast: budgets, lazy chunks, images, layout shift |
| `fluent-cart-verify` | Run the checks and read their results before you report done |
<!-- fluent-cart:end -->
