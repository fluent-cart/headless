# Tidewell demo store

The demo store for FluentCart Headless. Tidewell is a fictional coastal-living brand: linen clothing, home goods, ceramics, coffee, a gift bundle, a coffee subscription and two digital downloads. The product photos are AI-generated for this demo and show no real brand.

The storefront is the Fluent theme (`../theme-fluent`) with this folder's brand settings:

- `theme.ts`, `home.ts` and `brand.css`: Tidewell's theme settings, home page and colour and type tokens;
- `public/`: the hero images and the self-hosted Fraunces font (SIL Open Font License, see `public/fonts/OFL.txt`).

Build it against a seeded store:

```bash
FCT_THEME_DIR=../demo-store FCT_STORE_URL=https://your-store.example.com FCT_STORE_KEY=fct_pk_... \
FCT_SITE_URL=https://demo.example.com npm run build -w theme-fluent
```

Shipping in the demo is a flat $6 per order, with free shipping on Coffee Club boxes. The theme's promises match what the seed sets up.

## Seed a store

On a WordPress site with FluentCart, FluentCart Pro and FluentCart Headless active:

```bash
wp eval-file packages/demo-store/seed/seed.php packages/demo-store/images
wp eval-file packages/demo-store/seed/seed.php packages/demo-store/images reset   # remove the Tidewell products first
```

The seed:

- sets the store name (Tidewell), the logo, USD and **test mode**;
- adds the images to the media library once, from the local folder;
- creates 21 products in 8 collections, a bundle and two downloads;
- can run again: a product that exists is left alone.

Run it only on a demo store: it changes the store's name, logo, currency and order mode.

## Change the catalog

`tools/catalog.py` is the source for products, copy, prices and the image prompts.

1. Edit `tools/catalog.py`.
2. `python3 tools/build_seed.py` writes `seed/catalog.json` and `seed/extras.json`.
3. New images: `python3 tools/generate.py` (needs the `treg` CLI; Gemini 3 Pro Image, about $0.03 an image). It makes only the images that are missing, in `originals/`, which git ignores. Then `tools/web.sh` makes the 1600 px copies in `images/`.
4. `tools/make-logo.mjs` and `tools/make-pdfs.mjs` render the logo and the two demo PDFs (Playwright).
