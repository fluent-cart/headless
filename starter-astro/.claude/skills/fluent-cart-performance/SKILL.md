---
name: fluent-cart-performance
description: Keep a FluentCart Astro store fast, performance first - lean JavaScript per page, lazy loading, images, fonts, and no layout shift (CLS). Use when adding scripts, interactive features, third-party tags, fonts or large images, when `fluent-cart check` warns about a page's JavaScript, or when a page is slow or jumps while loading.
---
<!-- Written by @fluent-cart/astro 0.1.0 (npx @fluent-cart/astro init). The next init replaces this file. Put your own rules in AGENTS.md outside the FluentCart section, or in a skill folder of your own; or remove this line to keep your edits here. -->

# Performance

## Performance first

Fast pages sell more, and speed is the reason to run a headless store. Treat every KB of JavaScript as a cost the shopper pays on a mid-range phone.

`npx @fluent-cart/astro check --only bundle` measures each built page's **up-front** JavaScript (gzip) and always prints the heaviest page of each type. Use the numbers to see what your work costs:

| Page | The kit alone loads about |
|---|---|
| Checkout | 19–20 KB |
| Product | 17–18 KB |
| Account | 20–21 KB |
| Other pages | 15–18 KB |

Aim to stay close to those. **Measure before you change anything** (`npx astro build && npx @fluent-cart/astro check --only bundle`), again after, and report both.

- **Above 50 KB** on any page, the check warns: something there is clearly heavy. It is an alarm, not a target; a page at 45 KB is not "fine" if 25 KB would do.
- **The store owner decides.** They can set their own limits, any size, in `package.json`: `"fluentCart": { "budgets": { "product": 40 } }`. A page above one of **those** fails the check. Set them only when the owner asks; never set or raise one yourself to silence a warning.
- If a feature the owner wants is heavy, build it lazily, tell them what it costs (the KB and the page), and let them decide.

"Up front" means what the build shows a page loading at start: module scripts, their static imports and inline scripts. It is an estimate from the built files: a dynamic `import()` is not counted, even one that runs at startup, so check those in the browser's Network panel. Scripts from other domains (analytics, chat, pixels) are not counted either, but they cost the shopper too: load them after the page is usable.

## Rules

1. **Render at build time.** Catalog content belongs in Astro components (HTML, no JS). Use a script only for behaviour.
2. **Lazy by default.** Load behaviour that is not needed at first paint on demand:
   ```js
   // The module downloads on the first click only; later clicks reuse it (import() caches it)
   button.addEventListener('click', async () => {
     const { openLightbox } = await import('../scripts/lightbox.js');
     openLightbox(button);
   });
   ```
   Load on use (a click, a focus) for features most shoppers never open, such as a size guide or a lightbox. Load when visible (IntersectionObserver) or idle for things most shoppers will see, such as reviews below the fold; that is prefetching, so expect the chunk to load without a click. Never call `import()` at the top of a script: it runs at startup. A handler of a few lines can stay inline: splitting it can cost more than it saves, so measure. Do not import a module dynamically if other up-front code imports it statically: the bundler then adds a runtime chunk and the page gets heavier. Check in the browser's Network panel that the chunk loads only when you use the feature.
3. **No UI framework for small things.** A React, Vue or Svelte island costs its runtime on every page that uses it. Use a few lines of plain JS or a web component.
4. **Third-party tags** (analytics, chat, reviews widgets) load after the page is usable, behind consent where required, and **never on the checkout page**: with a gateway whose card fields sit on that page (Authorize.Net, Accept.js), any script there is in the store's PCI scope. The kit already sends GA4 ecommerce events to `window.dataLayer`; do not add a second tracking layer for them.
5. **Payment scripts** load only from the checkout, only for the chosen gateway.

## Images

- Use the kit's `Image` component (or product components): it writes `srcset` from the store's image sizes. Set `sizes` to the real display width.
- Load the likely largest image of the first screen (usually the hero or the product's main picture) eagerly, and do not lazy-load other images that are visible on first paint. Lazy-load everything below the fold.
- Give every image box its space before the image loads (`aspect-ratio`, or `width` and `height`).

## No layout shift (CLS < 0.02)

- Reserve the final size of every late block: images, the cart badge count, banners, consent bars, embeds, live prices.
- **A static page whose content depends on the URL or the visitor** (search results for `?q=`, a filter, "your cart is empty") cannot know it at build time, and a module script runs only after the first paint. Apply what you can know at once with a tiny inline script placed right after the markup it changes, which runs before the first paint, and keep the results area's height reserved until the answer comes:
  ```astro
  <h1 data-part="title">Search</h1>
  <div class="results" data-results>…built cards, hidden until the answer…</div>
  <script is:inline>
    (function () {
      var q = (new URLSearchParams(location.search).get('q') || '').trim();
      if (q.length < 2) return;
      document.querySelector('[data-results]').setAttribute('data-query', '');          /* CSS: [data-query] { min-height: 80vh } */
      document.querySelector('[data-part="title"]').textContent = 'Results for \u201c' + q + '\u201d';  /* textContent, never innerHTML */
    })();
  </script>
  ```
  Then let the module script fill the reserved area. The kit does this for you in `SignIn` (drawn on the server) and the empty checkout.
- Animate with `transform` and `opacity` only.
- Fonts: see the `fluent-cart-design` skill (`font-display: swap`, close fallback metrics).
- **Measure it.** `npx @fluent-cart/astro check --only cls --url <your running site> --pages "/search?q=shirt"` loads one page of each kind (and the pages you name) at a phone and a desktop width in a real browser and reports the CLS and the element that moved. It needs Playwright in the project (`npm install -D @playwright/test && npx playwright install chromium`). Name the pages whose content depends on the URL: the check cannot guess them.
- Respect `prefers-reduced-motion`: no autoplay or large motion when it is set.

## When a page got heavier

1. Measure before and after, building each time: `npx astro build && npx @fluent-cart/astro check --only bundle --json` before you change anything, then again after, and compare.
2. Find what you added to that page's scripts or its layout's scripts.
3. Optimize: make it lazy, make it smaller, or load it only on the pages that need it. Import only the kit elements a page uses (`@fluent-cart/astro/elements/customer-menu` for a header menu, not the whole sign-in form).
4. Report the page, its size and the feature that costs it, and let the owner decide.
