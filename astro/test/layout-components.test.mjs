// Layout and reviews Astro components
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { astroRenderer } from './render.mjs';
import { product } from './fixtures.mjs';

let renderer;
before(async () => (renderer = await astroRenderer()));
after(() => renderer?.close());
const render = (...args) => renderer.render(...args);
const withoutScripts = (html) => html.replace(/<script[\s\S]*?<\/script>/g, '');

test('StoreHeader falls back to "Store" when the store cannot be reached, and has a badge and customer menu', async () => {
  const html = await render('StoreHeader');
  assert.match(html, /<a data-part="brand" href="\/">\s*<span data-part="name">Store<\/span>/);
  assert.match(html, /<fct-customer-menu sign-in-url="\/account\/sign-in">/);
  // The badge button is in the HTML before its element starts, so the header does not grow
  assert.match(html, /<fct-cart-badge><button type="button" class="fct-cart-badge-button" data-part="button" data-fct-cart-open>Cart <span data-part="count" data-count="0">0<\/span><\/button><\/fct-cart-badge>/);
  assert.match(html, /<a href="\/products">Shop<\/a>/);
});

test('StoreHeader shows the logo, with the store name as the link text, kept for a failed logo', async () => {
  const html = await render('StoreHeader', { name: 'Bean Co', logo: 'https://shop.example.com/logo.png' });
  assert.match(html, /<img data-part="logo" data-fct-fallback src="https:\/\/shop\.example\.com\/logo\.png" alt=""/);
  // theme.css hides the name visually while the logo shows; screen readers read it either way
  assert.match(html, /<span data-part="name">Bean Co<\/span>/);
});

test('StoreHeader takes its own links and a cart slot', async () => {
  const html = await render('StoreHeader', { name: 'Bean Co', links: [{ href: '/shop', label: 'Beans' }] }, { cart: '<button id="mine">Bag</button>' });
  assert.match(html, /<a href="\/shop">Beans<\/a>/);
  assert.doesNotMatch(html, />Account</);
  assert.match(html, /<button id="mine">Bag<\/button>/);
  assert.doesNotMatch(html, /<fct-cart-badge>/);
});

test('StoreFooter lists its columns and the small print with the store name', async () => {
  const html = await render('StoreFooter', { name: 'Bean Co', columns: [{ title: 'Help', links: [{ href: '/faq', label: 'FAQ' }] }] });
  assert.match(html, /<nav data-part="column" aria-label="Help">\s*<h2>Help<\/h2>/);
  assert.match(html, /<a href="\/faq">FAQ<\/a>/);
  assert.match(html, new RegExp(`© ${new Date().getFullYear()} Bean Co`));
});

test('Hero shows its title, text and buttons; an image sits in a frame', async () => {
  const html = await render('Hero', {
    eyebrow: 'New',
    title: 'Better coffee',
    text: 'Small batches.',
    actions: [{ href: '/products', label: 'Shop' }, { href: '/sub', label: 'Subscribe', secondary: true }],
    image: product().images[0],
  });
  assert.match(html, /<h1 data-part="title">Better coffee<\/h1>/);
  assert.match(html, /<a class="fct-button" data-size="lg" href="\/products">Shop<\/a>/);
  assert.match(html, /data-variant="secondary" href="\/sub">Subscribe</);
  assert.match(html, /<div data-part="media" data-fct-frame>\s*<img/);
  assert.doesNotMatch(await render('Hero', { title: 'Plain' }), /data-fct-frame|data-part="actions"/);
});

test('FeaturedProducts shows a titled grid of at most `limit` products and a View all link', async () => {
  const products = [1, 2, 3, 4, 5].map((id) => product({ id, slug: 'p' + id }));
  const html = await render('FeaturedProducts', { products, title: 'Best sellers', limit: 3 });
  assert.match(html, /<h2 id="fct-featured-best-sellers" data-part="title">Best sellers<\/h2>/);
  assert.match(html, /aria-labelledby="fct-featured-best-sellers"/);
  assert.equal(html.split('class="fct-product-card"').length - 1, 3);
  assert.match(html, /<a data-part="link" href="\/products">View all →<\/a>/);
});

test('Reviews shows the rating summary from the product, and an empty list that loads in the browser', async () => {
  const html = withoutScripts(await render('Reviews', { product: product() }));
  assert.match(html, /<section class="fct-reviews" id="reviews" data-slug="kettle" data-per-page="5"/);
  assert.match(html, /data-part="average">4\.6</);
  assert.match(html, /Based on 12 reviews/);
  assert.match(html, /<ol data-part="list" aria-live="polite"><\/ol>/);
  assert.match(html, /data-part="more" hidden/);
});

test('Reviews renders nothing, and no script that fetches, for a product with no reviews', async () => {
  const html = await render('Reviews', { product: product({ rating: { average: 0, count: 0 } }) });
  assert.doesNotMatch(withoutScripts(html), /fct-reviews|Reviews|No reviews/);
  // The bundled script finds no .fct-reviews section, so it asks the store for nothing
});

test('StoreFooter shows a logo with its size instead of the name, in both looks', async () => {
  const logo = { src: 'https://store.example.test/logo.png', width: 954, height: 168 };
  for (const variant of [undefined, 'compact']) {
    const html = await render('StoreFooter', { name: 'Tidewell', logo, variant });
    assert.match(html, /<img data-part="logo" src="https:\/\/store\.example\.test\/logo\.png" width="954" height="168" alt="Tidewell"/);
  }
  assert.match(await render('StoreFooter', { name: 'Tidewell' }), /<strong>Tidewell<\/strong>/);
});
