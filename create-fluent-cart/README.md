# create-fluent-cart

Start a new store for [FluentCart](https://fluentcart.com) on Astro or Next.js:

```sh
npm create fluent-cart my-store                       # asks which framework; Astro by default
npm create fluent-cart my-store -- --template next    # Next.js (App Router)
npm create fluent-cart my-store -- --template astro   # Astro
```

- **Astro** runs `npm create astro@latest` with the FluentCart starter (`fluent-cart/headless/starter-astro`) as the template.
- **Next.js** runs `npm create next-app@latest` with the FluentCart Next.js starter (`starter-next` in [fluent-cart/headless](https://github.com/fluent-cart/headless)) as the example.

Without a terminal, or with `--yes`, it picks Astro. Other options go to the framework's create tool, for example `--install`, `--git` or `--yes` for Astro, `--use-npm` for Next.js. Then it prints the steps that connect the site to your store:

1. Copy `.env.example` and set the store's address and its Storefront API key (WordPress: FluentCart → Settings → Storefront API). Astro: `FCT_STORE_URL` and `FCT_STORE_KEY` in `.env`. Next.js: `NEXT_PUBLIC_FCT_STORE_URL`, `NEXT_PUBLIC_FCT_STORE_KEY` and `FCT_REVALIDATE_SECRET` in `.env.local`.
2. Add the dev address to the allowed origins on that screen (`http://localhost:4321` for Astro, `http://localhost:3000` for Next.js).
3. `npx fluent-cart check --only api`, then `npm run dev`.

The WordPress site needs the FluentCart Headless plugin. The new project already holds the guide for coding agents (`AGENTS.md`, `CLAUDE.md` and the skills). After you update the packages, refresh the guide with `npx fluent-cart init`.

MIT, © 2026 FluentCart Inc. Source: [fluent-cart/headless](https://github.com/fluent-cart/headless).
