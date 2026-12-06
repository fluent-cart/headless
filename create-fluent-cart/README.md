# create-fluent-cart

Start a new Astro store for [FluentCart](https://fluentcart.com):

```sh
npm create fluent-cart my-store
```

It runs `npm create astro@latest` with the FluentCart starter (`fluent-cart/headless/starter-astro`) as the template. Options after the folder go to create-astro, for example `--install`, `--git` or `--yes`. Then it prints the steps that connect the site to your store:

1. `cp .env.example .env` and set `FCT_STORE_URL` and `FCT_STORE_KEY` (WordPress: FluentCart → Settings → Storefront API).
2. Add `http://localhost:4321` to the allowed origins on that screen.
3. `npx @fluent-cart/astro check --only api`, then `npm run dev`.

The WordPress site needs the FluentCart Headless plugin. The new project already holds the guide for coding agents (`AGENTS.md`, `CLAUDE.md` and the skills). After you update `@fluent-cart/astro`, refresh the guide with `npx @fluent-cart/astro init`.

MIT, © 2026 FluentCart Inc. Source: [fluent-cart/headless](https://github.com/fluent-cart/headless).
