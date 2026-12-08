<!-- fluent-cart:start -->
<!-- fluent-cart 0.2.0: npx fluent-cart init updates this section; write your own notes outside it. -->
## FluentCart storefront (Next.js)

This site is a headless store. **WordPress with FluentCart is the backend and the only source of truth** (products, prices, stock, carts, orders, customers). This Next.js site reads it through the Storefront API with `@fluent-cart/storefront`, and runs the cart, checkout and account with the `@fluent-cart/elements` web components.

- **Catalog pages are static (ISR).** Server components read the products with `@fluent-cart/storefront` at build time. The store POSTs to the rebuild hook (`app/api/revalidate?secret=…`) about 60 s after a product, price or stock change, and every page is rebuilt on its next visit.
- **Cart, checkout, receipt and account are live.** The `<fct-*>` elements call the store from the browser and render themselves. Never copy prices, stock or totals into code: the store computes them.
- **Element reference:** `node_modules/@fluent-cart/elements/README.md` lists the imports and their elements. The API types: `node_modules/@fluent-cart/storefront/`.

### Rules

1. **Use the elements for anything live.** Cart, checkout, receipt, sign-in and account are `<fct-*>` elements, loaded in the browser after render (`components/LoadElements.tsx`), only on the pages that use them. Do not rebuild them in React.
2. **Style with tokens.** Set `--fct-*` tokens on `:root`. Target inner pieces by `[data-part="…"]`. The elements' CSS sits in `:where()` (zero specificity): import your CSS before `@fluent-cart/elements/theme.css`, and keep element resets (`img`, `a`, `button`) in `:where()` too, or they break the elements' layout. Never use `!important`.
3. **Performance first.** Next.js and React load about 170 KB gzip on every page; that floor is the framework's. Every KB on top must earn its place: server components by default, `'use client'` only for what reacts to the shopper, `import()` for anything heavy. `npx fluent-cart check` prints each page type's first-load JS and the part that is its own: report what your change added. Never load a payment script (Stripe.js, PayPal, Paddle, Accept.js) yourself: the checkout loads it when the shopper picks that gateway.
4. **No layout shift.** Give every image its width and height (the API gives them), and draw an element's first state on the server where it has one (the Add to cart button inside `<fct-add-to-cart>`). Target CLS < 0.02.
5. **Accessible by default.** Real `<label>`s, `alt` on every image (`alt=""` only when decorative), visible focus, keyboard use, `prefers-reduced-motion` respected.
6. **Original and honest content.** No copied themes, brands, logos or images. Never invent reviews, ratings, discounts, stock counts or policies the store does not have.
7. **Secrets.** `NEXT_PUBLIC_FCT_STORE_KEY` is public by design (it goes in the browser bundle). `FCT_REVALIDATE_SECRET` is server-only: never prefix it with `NEXT_PUBLIC_`. Nothing else from WordPress (passwords, application passwords, gateway secret keys) belongs in this site.

### Before you say it is done

```sh
npx next build
npx fluent-cart check        # api, bundle, images, css; each finding gives the file and the fix
npx fluent-cart check --only cls --url http://localhost:3000   # layout shift, with next start running (needs Playwright)
```

Fix every error. Fix warnings unless you have a reason, and say the reason.

### Skills

**Before a task in the table below, read the matching skill.** The same files are in `.agents/skills/<name>/SKILL.md` (Codex, Antigravity) and `.claude/skills/<name>/SKILL.md` (Claude Code). `npx fluent-cart init` writes both; do not edit them. Put project rules in this file, outside the FluentCart section.

| Skill | Use it to |
|---|---|
| `fluent-cart-connect` | Connect the site to the store: `.env.local`, the store key, allowed origins, the rebuild hook; read API errors |
| `fluent-cart-build-store` | Build or extend the store's pages: catalog data, the option picker, the elements |
| `fluent-cart-checkout` | Set up and style the checkout, receipt and account |
| `fluent-cart-verify` | Run the checks and read their results before you report done |
<!-- fluent-cart:end -->
