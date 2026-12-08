// The theme's sections and frame components, rendered: markup, ARIA wiring, and the rules that pick content
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { astroRenderer } from './render.mjs';
import { collection, product } from './fixtures.mjs';

let renderer;
let lib;
before(async () => {
  renderer = await astroRenderer();
  lib = await renderer.load('lib/collections.ts');
});
after(() => renderer?.close());
const render = (...args) => renderer.render(...args);
const count = (html, needle) => html.split(needle).length - 1;

const products = [
  product(1, { title: 'Guide', fulfillment_type: 'digital' }),
  product(2, { title: 'Hoodie' }),
  product(3, { title: 'Runner' }),
  product(4, { title: 'No image', images: [] }),
];

test('a collection cover: the configured product, else the first physical product with an image, else any with an image', () => {
  const mixed = collection('apparel', products);
  assert.equal(lib.coverProduct(mixed, {}).title, 'Hoodie', 'A digital cover is passed over for a physical one.');
  assert.equal(lib.coverProduct(mixed, { apparel: 'p3' }).title, 'Runner');
  assert.equal(lib.coverProduct(collection('digital', [products[0]]), {}).title, 'Guide');
  assert.equal(lib.coverProduct(collection('none', [products[3]]), {}), null);
});

test('tiles never repeat a cover when the collection has another product', () => {
  const covers = lib.coversFor([collection('a', [products[1], products[2]]), collection('b', [products[1], products[2]]), collection('c', [products[1]])], {});
  assert.deepEqual(covers.map((cover) => cover.title), ['Hoodie', 'Runner', 'Hoodie']);
});

test('tiles and menu columns leave out a collection whose only cover another already shows', () => {
  const lookbook = product(9, { title: 'Lookbook', fulfillment_type: 'digital' });
  const picked = lib.distinctCovers([collection('digital', [lookbook]), collection('presets', [lookbook]), collection('apparel', [products[1]])], 4, {});
  assert.deepEqual(picked.map((tile) => tile.collection.slug), ['digital', 'apparel']);
  assert.deepEqual(lib.distinctCovers([collection('digital', [lookbook]), collection('presets', [lookbook])], 4, { presets: 'p9' }).map((tile) => tile.collection.slug), ['digital', 'presets'], 'A configured cover always counts.');
});

test('hero, split: one slide per entry with a product on the plate; h1 only on the first; controls after the slides, each labelled', async () => {
  const html = await render('sections/Hero', {
    products,
    slides: [{ heading: 'One', cta: { label: 'Shop', href: '/a' } }, { heading: 'Two' }],
  });
  assert.match(html, /class="tf-hero tf-hero-split"[^>]*aria-roledescription="carousel"/);
  assert.equal(count(html, 'data-part="slide"'), 2);
  assert.equal(count(html, '<h1'), 1);
  assert.match(html, /<h2>Two<\/h2>/);
  assert.match(html, /aria-roledescription="slide" aria-label="1 of 2: One"/);
  assert.match(html, /img-2-300\.jpg/, 'The first physical product, not the digital one.');
  assert.match(html, /img-3-300\.jpg/, 'The second slide takes the next product.');
  assert.ok(html.indexOf('tf-hero-controls') > html.lastIndexOf('data-part="slide"'), 'The controls come after the slides.');
  for (const label of ['Previous slide', 'Next slide', 'Show slide 1: One', 'Show slide 2: Two', 'Pause slideshow']) {
    assert.match(html, new RegExp(`aria-label="${label}"`), label);
  }
  assert.match(html, /data-part="slide"[^>]*aria-hidden="true"[^>]*inert/, 'The second slide starts inert.');
});

test('hero, full: a full-bleed image when the merchant gives one; one slide has no controls', async () => {
  const html = await render('sections/Hero', { layout: 'full', products, slides: [{ heading: 'Look', image: '/lifestyle.jpg' }] });
  assert.match(html, /class="tf-hero tf-hero-full"/);
  assert.match(html, /<img src="\/lifestyle\.jpg"/);
  assert.equal(count(html, 'tf-hero-controls'), 0);
});

test('collection tiles: the name and count under the image, not over it', async () => {
  const html = await render('sections/CollectionTiles', { title: 'Shop', collections: [collection('apparel', products.slice(0, 3)), collection('shoes', [products[2]])] });
  const tile = html.slice(html.indexOf('class="tf-tile"'));
  assert.ok(tile.indexOf('tf-tile-media') < tile.indexOf('tf-tile-label'));
  assert.match(html, /<strong>Apparel<\/strong><span>3 products<\/span>/);
  assert.match(html, /<strong>Shoes<\/strong><span>1 product<\/span>/);
});

test('countdown: rendered only while its end is in the future, with a guard for the time after the build', async () => {
  const future = await render('sections/Countdown', { heading: 'Edit', endsAt: new Date(Date.now() + 864e5 * 3).toISOString() });
  assert.match(future, /data-tf-countdown/);
  assert.match(future, /<dd data-unit="days">0[23]<\/dd>/);
  assert.match(future, /document\.currentScript\.previousElementSibling/, 'An inline check removes it before paint once it has ended.');
  assert.doesNotMatch(future, /%|off/i, 'The demo copy names no discount.');
  const past = await render('sections/Countdown', { heading: 'Edit', endsAt: '2020-01-01T00:00:00Z' });
  assert.doesNotMatch(past, /data-tf-countdown/);
});

test('announcement bar: the first message shows, the others wait; a labelled close button', async () => {
  const html = await render('components/AnnouncementBar', { messages: [{ text: 'One' }, { text: 'Two', href: '/x' }] });
  assert.match(html, /role="region" aria-label="Announcements"/);
  assert.match(html, /<p data-part="message">One<\/p>/);
  assert.match(html, /<p data-part="message" hidden><a href="\/x">Two<\/a><\/p>/);
  assert.match(html, /aria-label="Dismiss announcements"/);
});

test('currency selector: nothing for one currency; a labelled select for several', async () => {
  assert.equal((await render('components/CurrencySelector', { currencies: ['USD'], base: 'USD' })).replace(/<script[\s\S]*?<\/script>/g, '').trim(), '');
  const html = await render('components/CurrencySelector', { currencies: ['USD', 'EUR'], base: 'USD' });
  assert.match(html, /<span class="tf-visually-hidden">Currency<\/span>/);
  assert.match(html, /<option value="USD" selected>USD<\/option>/);
});

test('header: the Shop menu is a disclosure button with a column per collection; the phone drawer lists every collection with its count', async () => {
  const collections = [collection('apparel', products.slice(1, 3)), collection('digital', [products[0]])];
  const html = await render('components/Header', { storeName: 'Shop', collections, allCount: 4, currencies: ['USD'], baseCurrency: 'USD' });
  assert.match(html, /<button type="button" class="tf-nav-link" data-part="mega-toggle" aria-expanded="false" aria-controls="tf-mega">Shop/);
  assert.match(html, /<div class="tf-mega" id="tf-mega" hidden>/);
  assert.equal(count(html, 'class="tf-mega-column"'), 2);
  assert.doesNotMatch(html, /role="menu"/, 'Navigation, not an application menu.');
  assert.match(html, /data-part="menu-button" aria-controls="tf-drawer" aria-expanded="false" aria-label="Menu"/);
  assert.match(html, /<dialog class="tf-drawer" id="tf-drawer" aria-label="Menu">/);
  assert.match(html, /Shop all <span>4<\/span>/);
  assert.match(html, /Apparel <span>2<\/span>/);
});

test('testimonials: only the store\'s own review text; "Verified buyer" only when it is; no stars without a rating; nothing without reviews', async () => {
  const reviewed = [product(7, { rating: { average: 4.5, count: 2 } })];
  globalThis.fctTestFetch = async () => new Response(JSON.stringify({
    reviews: [
      { id: 1, title: '', content: 'Lovely fit.', rating: 5, reviewer_name: 'Ann', is_verified: true, variant_id: null, created_at: null },
      { id: 2, title: '', content: 'Good.', rating: null, reviewer_name: '', is_verified: false, variant_id: null, created_at: null },
    ],
    next_cursor: null, rating: { average: 4.5, count: 2 }, reviews_enabled: true,
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  try {
    const html = await render('sections/Testimonials', { title: 'Said', products: reviewed });
    assert.match(html, /<blockquote>Lovely fit\.<\/blockquote>/);
    assert.match(html, /Ann · Verified buyer/);
    // The product sits on its own line after "on" (changed on purpose: "Name · Product" read as one run)
    assert.match(html, /A customer<span data-part="product">on /);
    assert.equal(count(html, 'class="tf-stars"'), 1, 'No stars for the review without a rating.');
  } finally {
    delete globalThis.fctTestFetch;
  }
  assert.equal((await render('sections/Testimonials', { title: 'Said', products })).trim(), '');
});

test('card rules: swatches from variants with their own picture; badges in order; the quick button', async () => {
  const cards = await renderer.load('lib/cards.ts');
  const usd = (amount) => ({ amount, currency_code: 'USD' });
  const img = (url) => ({ url, alt: '', width: 800, height: 800, sizes: [] });
  const v = (id, extra = {}) => ({ id, title: 'V' + id, sku: null, price: usd('20.00'), compare_at_price: null, in_stock: true, payment_type: 'onetime', subscription: null, image: null, ...extra });
  const shirt = product(20, { variants: [v(1, { image: img('a') }), v(2, { image: img('b') }), v(3, { image: img('a') }), v(4)] });
  assert.deepEqual(cards.swatchVariants(shirt).map((variant) => variant.id), [1, 2], 'One per picture; none without a picture.');
  const now = Date.parse('2026-12-04T00:00:00Z');
  // One badge per card (changed on purpose: sale and new used to show together)
  assert.equal(cards.badge(product(21, { created_at: '2026-11-20T00:00:00Z', variants: [v(1, { compare_at_price: usd('30.00') })] }), now, 30), 'sale', 'Sale wins over New.');
  assert.equal(cards.badge(product(22, { in_stock: false, created_at: '2026-11-20T00:00:00Z', variants: [v(1, { compare_at_price: usd('30.00') })] }), now, 30), 'sold-out', 'Sold out wins over all.');
  assert.equal(cards.badge(product(24, { created_at: '2026-11-20T00:00:00Z' }), now, 30), 'new');
  assert.equal(cards.badge(product(23, { created_at: '2026-01-01T00:00:00Z' }), now, 30), null);
  assert.deepEqual(cards.quickAction(product(24)), { kind: 'add', variantId: 240 });
  assert.deepEqual(cards.quickAction(shirt), { kind: 'options' });
  assert.equal(cards.quickAction(product(25, { in_stock: false })), null);
});

test('product card: a labelled quick button, the image link out of the tab order, filter data, analytics data', async () => {
  // New and on sale: still one badge
  const one = product(30, { title: 'Cap', created_at: new Date().toISOString(), collections: [{ id: 1, slug: 'hats', name: 'Hats', type: 'category' }] });
  one.variants[0].compare_at_price = { amount: '30.00', currency_code: 'USD' };
  const html = await render('components/ProductCard', { product: one });
  // Labels changed on purpose: "Quick add: <title>" and "Choose options: <title>"
  assert.match(html, /<fct-add-to-cart variation-id="300" quantity="1">\s*<button type="button" class="tf-quick-button" aria-label="Quick add: Cap"><span class="tf-quick-icon" aria-hidden="true">\+<\/span><span class="tf-quick-text">Add to cart<\/span><\/button>/);
  assert.equal(count(html, 'class="tf-badge '), 1, 'One badge.');
  assert.match(html, /<a href="\/products\/p30" tabindex="-1" aria-hidden="true" class="tf-card-image-link">/);
  assert.match(html, /<h3 class="tf-card-title"><a href="\/products\/p30">Cap<\/a><\/h3>/);
  assert.match(html, /data-collections="hats" data-available="1" data-sale="1"/);
  assert.match(html, /class="tf-badge tf-badge-sale">Sale</);
  assert.match(html, /data-fct-item="[^"]*item_id/);
  const options = await render('components/ProductCard', { product: product(31, { title: 'Tee', variants: [{ id: 1, title: 'S', price: { amount: '9.00', currency_code: 'USD' }, compare_at_price: null, in_stock: true, sku: null, payment_type: 'onetime', subscription: null, image: null }, { id: 2, title: 'M', price: { amount: '9.00', currency_code: 'USD' }, compare_at_price: null, in_stock: true, sku: null, payment_type: 'onetime', subscription: null, image: null }] }) });
  assert.match(options, /data-tf-quick-view="p31" aria-haspopup="dialog" aria-label="Choose options: Tee">/);
});

test('swatches only when variant names say more than a number; config can force them on or off', async () => {
  const cards = await renderer.load('lib/cards.ts');
  const names = (...titles) => titles.map((title) => ({ title }));
  assert.equal(cards.swatchesWorthShowing(names('Mustard', 'Crimson', 'Peach'), 'auto'), true);
  assert.equal(cards.swatchesWorthShowing(names('Stripe 1', 'Stripe 2', 'Stripe 3'), 'auto'), false, 'Near-identical shots of one shoe.');
  assert.equal(cards.swatchesWorthShowing(names('Version 1', 'Version 12'), 'auto'), false);
  assert.equal(cards.swatchesWorthShowing(names('Stripe 1', 'Classy'), 'auto'), true);
  assert.equal(cards.swatchesWorthShowing(names('Stripe 1', 'Stripe 2'), 'always'), true);
  assert.equal(cards.swatchesWorthShowing(names('Mustard', 'Crimson'), 'never'), false);
  const usd = (amount) => ({ amount, currency_code: 'USD' });
  const img = (url) => ({ url, alt: '', width: 800, height: 800, sizes: [] });
  const shoe = product(40, { title: 'Runner', variants: [1, 2, 3].map((n) => ({ id: n, title: `Stripe ${n}`, sku: null, price: usd('9.00'), compare_at_price: null, in_stock: true, payment_type: 'onetime', subscription: null, image: img(`s${n}`) })) });
  assert.equal(count(await render('components/ProductCard', { product: shoe }), 'class="tf-swatch"'), 0);
});

test('frequently bought together: this product and related ones, ticked, with the total; no subscriptions; nothing without picks', async () => {
  const usd = (amount) => ({ amount, currency_code: 'USD' });
  const col = [{ id: 1, slug: 'tops', name: 'Tops', type: 'category' }];
  const own = product(50, { title: 'Hoodie', collections: col });
  const cap = product(51, { title: 'Cap', collections: col });
  const plan = product(52, { title: 'Club', collections: col });
  plan.variants[0].payment_type = 'subscription';
  const html = await render('components/FrequentlyBought', { product: own, catalog: [own, cap, plan], limit: 2 });
  assert.match(html, /<strong>This item:<\/strong> Hoodie/);
  assert.match(html, /<a href="\/products\/p51">Cap<\/a>/);
  assert.doesNotMatch(html, /Club/, 'A subscription is not bundled.');
  assert.match(html, /data-part="total">\$40\.00</);
  assert.match(html, /Add 2 items to cart/);
  assert.equal((await render('components/FrequentlyBought', { product: own, catalog: [own] })).replace(/<script[\s\S]*?<\/script>/g, '').trim(), '');
});

test('trust badges and recently viewed: config lines with hidden icons; the recent section starts hidden', async () => {
  const trust = await render('components/TrustBadges', { items: [{ icon: 'lock', text: 'Secure checkout' }] });
  assert.match(trust, /<svg aria-hidden="true"[^>]*>.*<\/svg>Secure checkout/);
  const recent = await render('components/RecentlyViewed', { current: 'p1' });
  assert.match(recent, /data-tf-recent data-current="p1" data-limit="4" aria-labelledby="tf-recent-title" hidden/);
});

test('Header: a logo with its size replaces the name in the bar (no shift as it loads); the drawer keeps the name', async () => {
  const collections = [collection('apparel', products.slice(1, 3))];
  const withLogo = await render('components/Header', { storeName: 'Tidewell', logo: { src: 'https://store.example.test/logo.png', width: 954, height: 168 }, collections, allCount: 1 });
  assert.match(withLogo, /<a class="tf-brand" href="\/"><img class="tf-brand-logo" src="https:\/\/store\.example\.test\/logo\.png" width="954" height="168" alt="Tidewell"/);
  assert.match(withLogo, /<span class="tf-brand">Tidewell<\/span>/);
  const named = await render('components/Header', { storeName: 'Tidewell', collections, allCount: 1 });
  assert.match(named, /<a class="tf-brand" href="\/">Tidewell<\/a>/);
});

test('card swatches of a product with options are named by the picture option\'s value', async () => {
  const cards = await renderer.load('lib/cards.ts');
  const image = (file) => ({ url: `https://store.example.test/${file}`, alt: '', width: 800, height: 1000, sizes: [] });
  const variant = (id, colour, size) => ({ id, title: `${colour} / ${size}`, image: image(`${colour}.jpg`), options: { colour, size } });
  const shirt = {
    options: [{ name: 'Colour', slug: 'colour', values: [{ name: 'Sand', slug: 'sand' }, { name: 'Sea Glass', slug: 'sea-glass' }] }, { name: 'Size', slug: 'size', values: [{ name: 'S', slug: 's' }, { name: 'M', slug: 'm' }] }],
    variants: [variant(1, 'sand', 's'), variant(2, 'sand', 'm'), variant(3, 'sea-glass', 's'), variant(4, 'sea-glass', 'm')],
  };
  const pictured = cards.swatchVariants(shirt);
  assert.deepEqual(pictured.map((item) => item.id), [1, 3], 'one swatch per colour');
  assert.deepEqual(pictured.map((item) => cards.swatchLabel(shirt, item, pictured)), ['Sand', 'Sea Glass']);
  const plain = { variants: [{ id: 7, title: 'Blue', image: image('b.jpg') }] };
  assert.equal(cards.swatchLabel(plain, plain.variants[0]), 'Blue');
});

test('faq: the title is the page h1 when first; groups and closed <details>; a topic list; links only in answers; FAQPage JSON-LD', async () => {
  const groups = [
    { title: 'Orders', items: [{ q: 'Can I change my order?', a: 'Write to us <soon>, see [contact](/contact/).' }] },
    { title: 'Shipping & returns', items: [{ q: 'How long?', a: 'Two days. Not [this](javascript:alert(1)).' }, { q: 'Where?', a: 'Everywhere.' }] },
  ];
  const html = await render('sections/Faq', { title: 'Questions', intro: 'Short answers.', groups, first: true });
  assert.match(html, /<h1>Questions<\/h1>/);
  assert.match(html, /<nav class="tf-faq-topics" aria-label="FAQ topics">.*href="#faq-orders".*href="#faq-shipping-returns"/s);
  assert.match(html, /<section class="tf-faq-group" id="faq-orders" aria-labelledby="faq-orders-title"><h2 id="faq-orders-title">Orders<\/h2>/);
  assert.equal((html.match(/<details class="tf-faq-item">/g) || []).length, 3, 'all closed');
  assert.match(html, /Write to us &lt;soon&gt;, see <a href="\/contact\/">contact<\/a>\./);
  assert.doesNotMatch(html, /href="javascript/);
  const ld = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)[1]);
  assert.equal(ld['@type'], 'FAQPage');
  assert.equal(ld.mainEntity.length, 3);
  assert.deepEqual(ld.mainEntity[0], { '@type': 'Question', name: 'Can I change my order?', acceptedAnswer: { '@type': 'Answer', text: 'Write to us <soon>, see contact.' } });
  assert.match(await render('sections/Faq', { title: 'Questions', groups }), /<h2>Questions<\/h2>/);
});

test('journal card: one link; topic, title, excerpt, date; the feature loads eagerly, the others lazily', async () => {
  const post = { id: 'linen-care', data: { title: 'Caring for linen', description: 'Wash cool.', date: new Date('2026-11-20T00:00:00Z'), image: '/hero/linen.jpg', topic: 'Care' } };
  const html = await render('components/JournalCard', { post, feature: true, loading: 'eager' });
  assert.equal((html.match(/<a /g) || []).length, 1);
  assert.match(html, /<article class="tf-journal-card is-feature"><a href="\/journal\/linen-care\/">/);
  assert.match(html, /<p class="tf-journal-topic">Care<\/p><h2 class="tf-journal-title">Caring for linen<\/h2>/);
  assert.match(html, /<time datetime="2026-11-20">/);
  assert.match(html, /loading="eager"[^>]*fetchpriority="high"/);
  const small = await render('components/JournalCard', { post: { ...post, data: { ...post.data, topic: undefined } }, headingLevel: 3 });
  assert.match(small, /loading="lazy"/);
  assert.match(small, /<h3 class="tf-journal-title">/);
  assert.doesNotMatch(small, /tf-journal-topic|fetchpriority/);
});

test('reading time: words at 220 a minute, tags ignored, at least 1', async () => {
  const { readingMinutes } = await import('../src/lib/content.ts');
  assert.equal(readingMinutes(''), 1);
  assert.equal(readingMinutes(`<p>${'word '.repeat(880)}</p><img src="/a.jpg">`), 4);
});
