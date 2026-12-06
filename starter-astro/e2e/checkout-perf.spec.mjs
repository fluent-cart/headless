// Checkout speed budgets on a real store: no layout shift, and one API round trip before the form
import { test, expect } from './fixtures.mjs';
import { addFirstProductToCart } from './helpers.mjs';

// Pacing: each case loads a product, a cart and a checkout, about 10 storefront calls.
// The store limits storefront calls per IP, and 12 cases back to back hit that limit
// after about 10 cases: the last ones failed waiting for elements, not on CLS.
// So the cases run one at a time (one worker; the browse project sets workers: 1)
// with a pause after each. The pause changes no assertion.
const PAUSE_MS = 3000;
test.afterEach(async () => {
  await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
});

const VIEWPORTS = [
  ['desktop', { viewport: { width: 1280, height: 900 } }],
  // No deviceScaleFactor: headless Chromium draws Stripe's cross-origin iframe wrongly above 1x (taller, half width)
  ['mobile 390×844', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
];

// Both layout presets of the starter
const PAGES = [['classic', '/checkout'], ['split', '/checkout/split']];

/**
 * Stripe's Express Checkout Element answers "no wallets on this device": the
 * reserved express row must collapse within the budget too. Stripe.js defines
 * window.Stripe itself, so the wrapper is appended to the script it serves.
 */
const WRAP_STRIPE = `;(() => {
  const real = window.Stripe;
  if (!real) return;
  // Stripe's objects may be frozen: wrap them in proxies, never assign to them
  const swap = (target, name, replace) => new Proxy(target, {
    get(object, key) {
      const value = Reflect.get(object, key, object);
      if (key !== name || typeof value !== 'function') return typeof value === 'function' ? value.bind(object) : value;
      return replace(value.bind(object));
    },
  });
  const wrapped = function (...args) {
    return swap(real(...args), 'elements', (elements) => (...options) =>
      swap(elements(...options), 'create', (create) => (type, ...rest) => {
        const element = create(type, ...rest);
        if (type !== 'expressCheckout') return element;
        window.__walletsStubbed = true;
        return swap(element, 'on', (on) => (event, handler) =>
          on(event, event === 'ready' ? (answer) => handler({ ...answer, availablePaymentMethods: undefined }) : handler));
      }));
  };
  Object.defineProperty(window, 'Stripe', { configurable: true, writable: true, value: wrapped });
})();`;

async function noWallets(page) {
  await page.route('https://js.stripe.com/v3/', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()) + WRAP_STRIPE });
  });
}

/** This browser had no wallets last time: no row is reserved, and one that Stripe then fills must not shift the form */
async function noneLastTime(page) {
  await page.addInitScript(() => localStorage.setItem('fct_express_wallets', '0'));
}

const WALLETS = [['', null], [', no wallets', noWallets], [', no wallets last time', noneLastTime]];

for (const [layout, path] of PAGES)
for (const [name, options] of VIEWPORTS)
for (const [walletCase, stub] of WALLETS) {
  test(`${layout} checkout on ${name}${walletCase}: CLS under 0.02 and one API round trip before the form`, async ({ browser }) => {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    await addFirstProductToCart(page);
    if (stub) {
      await stub(page);
    }

    await page.addInitScript(() => {
      window.__cls = 0;
      window.__shifts = [];
      const name = (node) => (node && node.nodeType === 1 ? node.tagName.toLowerCase() + (node.className && typeof node.className === 'string' ? '.' + node.className.trim().split(/\s+/).join('.') : '') : '?');
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) {
            window.__cls += entry.value;
            window.__shifts.push(`${entry.value.toFixed(4)} @${Math.round(entry.startTime)}ms: ` + entry.sources.map((source) => `${name(source.node)} y${Math.round(source.previousRect.y)}→${Math.round(source.currentRect.y)}`).join(', '));
          }
        }
      }).observe({ type: 'layout-shift', buffered: true });
      // The moment the checkout renders its form: it drops data-loading
      new MutationObserver(() => {
        const checkout = document.querySelector('fct-checkout');
        if (checkout && customElements.get('fct-checkout') && !checkout.hasAttribute('data-loading') && window.__formAt === undefined) {
          window.__formAt = performance.now();
        }
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-loading'], childList: true });
    });

    await page.goto(path);
    const firstField = page.locator('fct-checkout .fct-field :is(input, select)').first();
    await expect(firstField).toBeVisible();
    await expect(page.locator('.fct-pay')).toBeVisible();
    // A card form, when the store's first method has one, may still change the layout
    await page.locator('.fct-payment-form iframe').first().waitFor({ timeout: 15_000 }).catch(() => null);
    await page.waitForTimeout(1500);

    const { cls, shifts } = await page.evaluate(() => ({ cls: window.__cls, shifts: window.__shifts }));
    console.log(`CLS ${layout} ${name}${walletCase}: ${cls.toFixed(4)}`);
    expect(cls, `CLS ${cls.toFixed(4)}; shifts:\n${shifts.join('\n')}`).toBeLessThan(0.02);

    // Storefront API calls before the form rendered, timed on the page's own clock.
    // A call that started after another one finished is a second round trip
    const { formAt, calls } = await page.evaluate(() => ({
      formAt: window.__formAt,
      calls: performance.getEntriesByType('resource')
        .filter((entry) => entry.name.includes('/storefront/'))
        .map((entry) => ({ path: new URL(entry.name).pathname.replace(/^.*\/storefront\//, ''), start: entry.startTime, end: entry.responseEnd })),
    }));
    expect(formAt, 'The checkout rendered its form').toBeDefined();
    const before = calls.filter((call) => call.start < formAt);
    const waits = before.filter((call) => before.some((other) => other.end <= call.start));
    expect(before.length, 'The form needs the store API').toBeGreaterThan(0);
    expect(waits.map((call) => call.path), 'API calls that waited for another before the form rendered').toEqual([]);

    await context.close();
  });
}
