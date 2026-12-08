# theme-fluent

A full storefront theme for FluentCart on Astro. Work in progress: see [DESIGN.md](DESIGN.md) for the pages, sections, presets, API gaps and budgets.

```sh
cp .env.example .env        # FCT_STORE_URL, FCT_STORE_KEY
npm run build -w theme-fluent
npm run preview -w theme-fluent -- --port 4323
```

Open `/?preset=bold` or `/?preset=luxe` to see the other presets (demo only).

## Brand it without forking: `FCT_THEME_DIR`

Keep the theme as it is and put your brand in a folder of its own. Point the build at it:

```sh
FCT_THEME_DIR=../my-brand npm run build -w theme-fluent
```

| File in the folder | What it does |
|---|---|
| `theme.ts` | `export const theme = { … } satisfies ThemeOverlay`: any part of `src/config/theme.ts`, merged over it (objects key by key; arrays and values replace). Includes `preset` (`plain`, `bold`, `luxe`), `demoBar` (`{ text, href }`, a thin bar above the page), `logo` (`{ width, height, src? }`: the header shows the store's logo from WordPress, or `src`, at its size, so it does not move as it loads) and `preload` (`[{ href, as: 'font', type: 'font/woff2' }]` for a self-hosted heading font) |
| `home.ts` | `export const home: HomeSection[] = [ … ]`: the home page sections, replacing `src/config/home.ts` |
| `brand.css` | Tokens on `:root` (`--fct-*`, `--tf-*`) and `@font-face` rules; they win over the presets. For product photos rather than cut-outs: `--tf-media-ratio: 4 / 5; --tf-media-fit: cover; --tf-media-blend: normal` (defaults `1`, `contain`, `multiply`); `--tf-logo-height` (32px) |
| `public/` | Your public files: logo, favicon, self-hosted fonts |
| `content/pages/*.md` | A page at `/<file name>/` (Our Story, FAQ…). Frontmatter: `title`, `description`, `eyebrow`, `image` (a wide picture from `public/`). A name the theme uses (`products`, `journal`…) stops the build |
| `content/journal/*.md` | A post at `/journal/<file name>/` and the `/journal/` index, newest first. Frontmatter: `title`, `description`, `date`, `image`, `products` (slugs shown as a row under the post) |

Markdown images from `public/` get their width and height from the file, so pages do not shift. Pages, posts and product descriptions share the prose style (`.tf-prose`): display-font headings, full-width figures with captions, `<p class="tf-lead">`, `<div class="tf-feature">` (a picture beside text; `tf-feature-reverse` flips it), `<ul class="tf-specs">` (`<li><strong>Term</strong> value</li>`) and blockquotes. Links: `theme.menu.extraLinks` (after the collections, and in the phone drawer) and `theme.footer.columns` (replace the theme's footer columns).

Every file is optional. The types: `import type { ThemeOverlay } from '<path to theme-fluent>/src/config/theme'` and `import type { HomeSection } from '<path to theme-fluent>/src/config/home'`. The store's name and logo come from WordPress (FluentCart store settings). `packages/demo-store` is a complete example.
