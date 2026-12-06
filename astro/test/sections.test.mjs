// Hero variants, CollectionTiles and the content sections: their parts, variants and accessible names
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { astroRenderer } from './render.mjs';
import { image } from './fixtures.mjs';

let renderer;
before(async () => (renderer = await astroRenderer()));
after(() => renderer?.close());
const render = (...args) => renderer.render(...args);
const count = (html, needle) => html.split(needle).length - 1;

test('Hero with no variant renders as before (split): no data-variant, an h1, the picture', async () => {
  const html = await render('Hero', { title: 'Slow mornings', image: image(1) });
  assert.doesNotMatch(html, /data-variant=/);
  assert.match(html, /<h1 data-part="title">Slow mornings<\/h1>/);
  assert.match(html, /data-part="media" data-fct-frame/);
});

test('Hero variants: full-bleed, centered, collage (up to 3 tiles), heading level', async () => {
  assert.match(await render('Hero', { title: 'A', variant: 'full-bleed', image: image(1) }), /class="fct-hero" data-variant="full-bleed"/);
  assert.match(await render('Hero', { title: 'A', variant: 'centered' }), /data-variant="centered"/);
  const collage = await render('Hero', { title: 'A', variant: 'collage', images: [image(1), image(2), image(3), image(4)] });
  assert.match(collage, /data-collage="3"/);
  assert.equal(count(collage, 'data-part="tile"'), 3);
  assert.match(await render('Hero', { title: 'A', headingLevel: 2 }), /<h2 data-part="title">/);
});

test('Hero video: muted, looped, inline, poster, hidden from assistive tech; the play script only on a video hero', async () => {
  const html = await render('Hero', { title: 'A', variant: 'video', video: { src: '/loop.mp4', poster: image(5) } });
  assert.match(html, /<video data-part="video" muted loop playsinline preload="none" poster="https:\/\/shop\.example\.com\/img-5\.jpg" aria-hidden="true" data-fct-hero-video>/);
  assert.match(html, /<source src="\/loop\.mp4" type="video\/mp4"/);
  assert.match(html, /prefers-reduced-motion: reduce/);
  assert.doesNotMatch(await render('Hero', { title: 'A', image: image(1) }), /prefers-reduced-motion|<video/);
});

test('CollectionTiles: links with picture, title and count; a letter tile without a picture; variants; chips have no pictures', async () => {
  const collections = [{ title: 'Menswear', href: '/collections/menswear', image: image(1), count: 10 }, { title: 'Digital', href: '/collections/digital', count: 1 }];
  const html = await render('CollectionTiles', { collections });
  assert.match(html, /<ul class="fct-collection-tiles" aria-label="Collections">/);
  assert.match(html, /href="\/collections\/menswear"/);
  assert.match(html, /data-part="count">10 products</);
  assert.match(html, /data-part="count">1 product</);
  assert.match(html, /data-part="letter" aria-hidden="true">D</);
  for (const look of ['overlay', 'circles', 'chips']) {
    assert.match(await render('CollectionTiles', { collections, variant: look }), new RegExp(`data-variant="${look}"`));
  }
  const chips = await render('CollectionTiles', { collections, variant: 'chips' });
  assert.doesNotMatch(chips, /data-part="media"|data-part="count"/);
});

test('Banner, ImageWithText, USPStrip, LogoStrip: parts and variants', async () => {
  const banner = await render('Banner', { title: 'Free shipping', text: 'This week', action: { href: '/sale', label: 'Shop' }, variant: 'soft' });
  assert.match(banner, /class="fct-banner" data-variant="soft"/);
  assert.match(banner, /<a class="fct-button" data-part="action" href="\/sale">Shop<\/a>/);
  assert.doesNotMatch(await render('Banner', { title: 'A' }), /data-variant=/);
  const right = await render('ImageWithText', { title: 'Fewer things', image: image(1), imageSide: 'right' });
  assert.match(right, /class="fct-image-text" data-side="right"/);
  assert.match(right, /<h2 data-part="title">Fewer things<\/h2>/);
  const usp = await render('USPStrip', { items: [{ icon: 'truck', title: 'Free shipping', text: 'Over $50' }, { icon: 'nope', title: 'Plain' }], variant: 'cards' });
  assert.match(usp, /class="fct-usp" data-variant="cards" aria-label="Why shop with us"/);
  assert.equal(count(usp, '<svg'), 1, 'An unknown icon name draws nothing.');
  assert.match(usp, /<svg data-part="icon" viewBox="0 0 24 24" aria-hidden="true">/);
  const logos = await render('LogoStrip', { title: 'As seen in', logos: [{ src: '/a.svg', alt: 'Daily Paper', href: 'https://x.test' }, { alt: 'Studio North' }] });
  assert.match(logos, /<img src="\/a\.svg" alt="Daily Paper"/);
  assert.match(logos, /data-part="wordmark">Studio North</);
});

test('Testimonials: cards by default; the slider is a labelled, focusable scroll row with buttons that control it', async () => {
  const items = [{ quote: 'Lovely.', name: 'Ana', role: 'Designer', rating: 5 }, { quote: 'Fast.', name: 'Bo' }];
  const cards = await render('Testimonials', { items, title: 'Loved by customers' });
  assert.doesNotMatch(cards, /data-variant=|data-fct-carousel/);
  assert.match(cards, /aria-labelledby="fct-testimonials-title"/);
  assert.match(cards, /<blockquote data-part="quote">Lovely\.<\/blockquote>/);
  assert.match(cards, /Rated 5 out of 5/);
  const slider = await render('Testimonials', { items, variant: 'slider', id: 'quotes' });
  assert.match(slider, /id="quotes" data-fct-carousel tabindex="0" aria-label="Quotes"/);
  assert.match(slider, /data-fct-carousel-next aria-controls="quotes" aria-label="Next quote"/);
});

test('Newsletter: a labelled email field posting to the action; the banner variant', async () => {
  const html = await render('Newsletter', { action: 'https://list.example/join', title: 'First look' });
  assert.match(html, /<form data-part="form" method="post" action="https:\/\/list\.example\/join">/);
  assert.match(html, /<label for="fct-newsletter-email" class="fct-visually-hidden">Email address<\/label>/);
  assert.match(html, /type="email" name="email" autocomplete="email" required/);
  assert.match(await render('Newsletter', { action: '/x', variant: 'banner' }), /class="fct-newsletter" data-variant="banner"/);
});

test('Testimonials says "Verified buyer" only for an item with verified: true, never by default', async () => {
  const plain = await render('Testimonials', { items: [{ quote: 'Nice.', name: 'Ana', role: 'Designer' }, { quote: 'Good.', name: 'Bo', verified: 'yes' }] });
  assert.doesNotMatch(plain, /Verified/);
  const checked = await render('Testimonials', { items: [{ quote: 'Nice.', name: 'Ana', verified: true }, { quote: 'Good.', name: 'Bo' }] });
  assert.equal(count(checked, 'data-part="verified">Verified buyer<'), 1);
});

test('StoreHeader: as before by default; logo-centered and minimal (no links)', async () => {
  const plain = await render('StoreHeader', { name: 'Shop', logo: null, searchUrl: false });
  assert.doesNotMatch(plain, /class="fct-store-header" data-variant=/);
  assert.match(plain, /<nav data-part="nav" aria-label="Main">/);
  assert.match(await render('StoreHeader', { name: 'Shop', logo: null, searchUrl: false, variant: 'logo-centered' }), /class="fct-store-header" data-variant="logo-centered"[\s\S]*data-part="nav"/);
  const minimal = await render('StoreHeader', { name: 'Shop', logo: null, searchUrl: false, variant: 'minimal' });
  assert.match(minimal, /data-variant="minimal"/);
  assert.doesNotMatch(minimal, /data-part="nav"/);
});

test('StoreFooter: as before by default; compact puts every link in one row; newsletter adds the form only with an action', async () => {
  const columns = [{ title: 'Shop', links: [{ href: '/a', label: 'A' }] }, { title: 'Help', links: [{ href: '/b', label: 'B' }] }];
  const plain = await render('StoreFooter', { name: 'Shop', columns });
  assert.doesNotMatch(plain, /class="fct-store-footer" data-variant=/);
  assert.equal(count(plain, 'data-part="column"'), 2);
  const compact = await render('StoreFooter', { name: 'Shop', columns, variant: 'compact' });
  assert.match(compact, /<nav data-part="links" aria-label="Footer"><ul><li><a href="\/a">A<\/a><\/li><li><a href="\/b">B<\/a><\/li><\/ul>/);
  assert.doesNotMatch(compact, /data-part="column"/);
  const news = await render('StoreFooter', { name: 'Shop', columns, variant: 'newsletter', newsletter: { action: 'https://list.example/join' } });
  assert.match(news, /data-part="signup"[\s\S]*action="https:\/\/list\.example\/join"/);
  assert.doesNotMatch(await render('StoreFooter', { name: 'Shop', columns, variant: 'newsletter' }), /data-part="signup"/, 'No action, no form.');
});
