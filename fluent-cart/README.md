# fluent-cart

The command line for a [FluentCart](https://fluentcart.com) headless store, on Astro or Next.js:

```sh
npx fluent-cart init     # AGENTS.md, CLAUDE.md and the agent skills (.agents/skills, .claude/skills)
npx fluent-cart check    # the store connection, JS per page, alt text, CSS; --only cls for layout shift
```

- **init** writes the guide for coding agents (Claude Code, Codex, Antigravity, Cursor and others). In a Next.js project (`next` in `package.json`) it writes the Next.js guide and skills; otherwise the Astro ones. It replaces only its own section of `AGENTS.md` and skill files it wrote; `--force` replaces hand-edited skills.
- **check** builds nothing: build first (`npx astro build` or `npx next build`). It reads `dist/` (Astro) or `.next/` (Next.js) and prints each page type's up-front JS (gzip). For Next.js it shows the part every page shares (Next.js, React, the root layout) apart, and warns on a page's own JS above 50 KB. Only limits the store owner sets in `package.json` (`fluentCart.budgets`) fail it.

Add it to a project as a dev dependency (`npm install -D fluent-cart`), so `npx fluent-cart` runs your pinned version. It has no dependencies; `check --only cls` uses Playwright from your project.

To start a new store: `npm create fluent-cart my-store` ([create-fluent-cart](https://www.npmjs.com/package/create-fluent-cart)).

MIT, © 2026 FluentCart Inc. Source: [fluent-cart/headless](https://github.com/fluent-cart/headless).
