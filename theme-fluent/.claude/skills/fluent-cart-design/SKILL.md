---
name: fluent-cart-design
description: Design the look of a FluentCart Astro store - colours, type, spacing, dark mode, and which component variants to use - so it looks distinct and polished without fighting the kit. Use when asked to make the store beautiful, match a brand, restyle a page, pick variants for a kind of store, or when custom CSS is not taking effect.
---
<!-- Written by @fluent-cart/astro 0.1.0 (npx @fluent-cart/astro init). The next init replaces this file. Put your own rules in AGENTS.md outside the FluentCart section, or in a skill folder of your own; or remove this line to keep your edits here. -->

# Design the store

The kit has a finished default look. Change it in this order; stop at the first step that does the job.

1. **Tokens.** Set `--fct-*` variables on `:root`.
2. **Variants.** Pick each component's `variant` and options.
3. **Parts.** Style an inner piece by its `data-part`, for example `.fct-product-card [data-part="title"]`. Each component's part names are in `components.md` beside the `fluent-cart-build-store` skill.
4. **Your CSS.** Kit rules sit in `:where()`, so any plain selector wins. Never `!important`.

## Tokens

```css
:root {
  --fct-accent: #1f4d3a;            /* buttons, selected options, focus rings */
  --fct-accent-contrast: #ffffff;   /* text on the accent */
  --fct-text: #1b1b1b;
  --fct-text-muted: #5b5b5b;
  --fct-surface: #fbfaf7;           /* page */
  --fct-surface-2: #f1efe9;         /* panels, image plates */
  --fct-border: #dcd8cf;
  --fct-radius: 6px;
  --fct-radius-lg: 14px;
  --fct-font: 'Inter', system-ui, sans-serif;
  --fct-font-display: 'Fraunces', Georgia, serif;   /* editorial cards and display titles */
}
```

The other tokens: `--fct-divider`; states and pills `--fct-success`, `--fct-success-soft`, `--fct-info`, `--fct-info-soft`, `--fct-danger`, `--fct-danger-soft`, `--fct-warning-soft`; `--fct-sale` (sale prices), `--fct-star` (ratings), `--fct-overlay` (the cart backdrop), `--fct-shadow`, `--fct-shadow-lg`, `--fct-section-gap` (checkout sections), `--fct-image-glyph`. What each one colours: the Theme section of `node_modules/@fluent-cart/astro/README.md`. Define colours **only** as tokens; everywhere else use `var(--…)`. Then presets and dark mode work by changing tokens alone.

- **Contrast.** Body text at least 4.5:1 on its surface, large text and UI borders 3:1. Check `--fct-accent-contrast` on `--fct-accent`.
- **Dark mode** follows `prefers-color-scheme`, and `data-theme="light|dark"` on `<html>` forces one mode. Give your dark palette with the same two selectors the kit uses, so both ways work:
  ```css
  @media (prefers-color-scheme: dark) { :root:not([data-theme='light']) { --fct-surface: #111; /* … */ } }
  :root[data-theme='dark'] { --fct-surface: #111; /* … */ }
  ```
- **Fonts.** The kit loads no web font. If you add one, self-host it, preload only the one weight used above the fold, and use `font-display: swap` with a fallback whose metrics are close (or `size-adjust`), so text does not jump.

## Variants by kind of store

These are starting points, not rules.

| Store | Cards | Grid | Hero | Product page |
|---|---|---|---|---|
| Fashion, lifestyle | `editorial` or `overlay`, `imageRatio: 'portrait'` | `staggered` or `grid` 3–4 columns | `full-bleed` or `collage` | Gallery `grid-2col`, picker `swatches` or `image-chips` |
| Electronics, tools | `bordered` or `standard`, `square` | `grid` 4–5 | `split` | Gallery `thumbs-left`, `VariantCompare`, `side-panel` buy box |
| Food, beauty, gifts | `standard` or `minimal` | `carousel` on home, `grid` elsewhere | `centered` | `stacked` buy box, `USPStrip` under it |
| Digital products, software | `horizontal` or `compact` | `list` | `split` with a product shot | `PlanPicker` for subscriptions, `Price variant="large"` |
| Few products (1–6) | `bordered` | `bento` | `split` | `stacked`, `ImageWithText` sections |

Keep one card variant per grid, two at most per page. Use one accent colour; pick sale and status colours from the state tokens.

## Layout and spacing

- One content width for the whole site (about 1200–1320 px) with fluid side padding (`clamp(16px, 4vw, 40px)`).
- A spacing scale (for example 4, 8, 12, 16, 24, 32, 48, 72, 96) and the same section gap everywhere.
- Type scale with `clamp()` for headings; body 16–18 px, line height 1.5–1.6, lines under about 75 characters.
- Phones first: test at 390 px wide. Tap targets at least 44 px.

## When your CSS does not apply

- A global reset such as `a { color: inherit }` or `img { height: auto }` that loads after the theme overrides the kit even inside `:where()`. Scope it: `.my-page a`.
- Astro scopes `<style>` to the component: to style kit markup from a page, use `:global(...)` or a stylesheet.
- Target `data-part` and `data-variant`, not generated class names.

## Originality

Do not copy another store's or theme's design, CSS, images, icons, copy, names or logo. Use the store's own images and brand.

Run `npx @fluent-cart/astro check --only css` after styling. It reads `.css` files and `<style>` blocks under `src/` and warns about:

- a colour value (`#hex`, `rgb()`, `hsl()`, `oklch()` and the like) outside a custom property: `--brand: #123456` and `var(--fct-text, #111)` are fine; `color: #111` is not. Keywords (`transparent`, `currentColor`, `inherit`) and `color-mix()` of tokens are fine. Named colours (`white`) and inline `style="…"` attributes are not checked: use tokens there too;
- `!important`;
- a rule on a bare element (`a`, `img`, `button`, `input`, `select`, `textarea`, `svg`, `label`, `h1`–`h6`, `p`, `ul`, `ol`, `li`) in a global stylesheet or `<style is:global>`. Scoped Astro styles, `html` and `body` are fine.
