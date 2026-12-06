# fluent-cart

The command line of the FluentCart headless kit, under a short name:

```sh
npx fluent-cart init     # AGENTS.md, CLAUDE.md and the agent skills in your Astro project
npx fluent-cart check    # the store connection, JS per page, alt text, CSS; --only cls for layout shift
```

It runs the command of [`@fluent-cart/astro`](https://www.npmjs.com/package/@fluent-cart/astro), with the same options and exit codes. In a project that has `@fluent-cart/astro` installed, the canonical form is `npx @fluent-cart/astro init` (it uses your installed version and fetches nothing).

To start a new store: `npm create fluent-cart my-store` ([create-fluent-cart](https://www.npmjs.com/package/create-fluent-cart)).

MIT, © 2026 FluentCart Inc. Source: [fluent-cart/headless](https://github.com/fluent-cart/headless).
