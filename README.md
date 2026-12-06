# FluentCart Headless

Build a fast storefront for a [FluentCart](https://fluentcart.com) store on any front end. WordPress with FluentCart stays the backend and the only source of truth: products, prices, stock, carts, orders and customers. Your site reads the catalog at build time and runs the cart, checkout and customer account live in the browser.

| Package | What it is |
|---|---|
| [`@fluent-cart/storefront`](storefront) | A typed `fetch` client for the Storefront API, with no dependencies. `openapi.yaml` is the API contract |
| [`@fluent-cart/astro`](astro) | The Astro kit: a catalog loader, Astro components, `<fct-*>` web components for the cart, checkout and account, a token-based theme, and the `fluent-cart` command for coding agents |
| [`starter-astro`](starter-astro) | A small, plain store built from the two packages |
| [`theme-fluent`](theme-fluent) | A full store theme with every page, presets and a gallery of every design variant at `/elements` |
| [`create-fluent-cart`](create-fluent-cart) | `npm create fluent-cart my-store`: a new store from the starter, and the steps to connect it |
| [`fluent-cart`](fluent-cart) | `npx fluent-cart init` / `check`: the kit's command under a short name |

## What you need

- WordPress with FluentCart and the **FluentCart Headless** plugin (beta), with the Storefront API turned on in FluentCart → Settings → Storefront API. During the beta, FluentCart core built from its `develop` branch is required.
- The Node version your Astro needs (Astro 7: Node 22.23 or later). The client alone runs on Node 18 or later, in browsers and on edge runtimes.

## Start

```sh
npm create fluent-cart my-store         # a new store from the starter
```

Or add the kit to an Astro project you have:

```sh
npm install @fluent-cart/astro          # brings @fluent-cart/storefront with it
npx @fluent-cart/astro init             # the guide for coding agents: AGENTS.md and skills
npx astro build && npx @fluent-cart/astro check
```

Or start from the starter or the theme in this repository: each README has the steps.

## Build it with an AI agent

`npx @fluent-cart/astro init` writes `AGENTS.md`, a `CLAUDE.md` that imports it, and skills in `.agents/skills` and `.claude/skills`. With them, Claude Code, Codex, Antigravity, Cursor and other agents can build and check the store. The guide covers the rules: tokens, performance first, accessibility and honest content. The skills cover connecting, building, design, checkout, performance and verifying. Alongside them is a component catalog generated from the source. `npx @fluent-cart/astro check` checks the result: the API connection, JS size per page, alt text, CSS, and with `--only cls`, layout shift.

## Work on this repository

```sh
npm install
npm test             # the client, the kit, the theme and the starter's test helpers
npm run verify       # builds the starter and the theme against a store (.env) and checks their JavaScript budgets
```

Each package's README has the details.

## License

MIT, © 2026 FluentCart Inc. See [LICENSE](LICENSE).
