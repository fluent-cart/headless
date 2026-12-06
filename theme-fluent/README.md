# theme-fluent

A full storefront theme for FluentCart on Astro. Work in progress: see [DESIGN.md](DESIGN.md) for the pages, sections, presets, API gaps and budgets.

```sh
cp .env.example .env        # FCT_STORE_URL, FCT_STORE_KEY
npm run build -w theme-fluent
npm run preview -w theme-fluent -- --port 4323
```

Open `/?preset=bold` or `/?preset=luxe` to see the other presets (demo only).
