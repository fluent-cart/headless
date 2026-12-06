// The theme's client scripts in a linkedom DOM: announcement bar, header, slideshow, countdown, currency
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { installDom, settle } from '../../astro/test/dom.mjs';

const { document, window } = installDom();
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
let reduced = false;
globalThis.matchMedia = (query) => ({ matches: query.includes('reduce') && reduced });

const { startAnnouncement, DISMISSED } = await import('../src/scripts/announce.js');
const { startHeader } = await import('../src/scripts/header.js');
const { startSlideshow } = await import('../src/scripts/slideshow.js');
const { startCountdown } = await import('../src/scripts/countdown.js');
const { startCurrency, CURRENCY } = await import('../src/scripts/currency.js');

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const press = (node, key) => {
  const event = new Event('keydown', { bubbles: true });
  event.key = key;
  node.dispatchEvent(event);
};
beforeEach(() => {
  store.clear();
  reduced = false;
});

test('announcement: one message at a time, rotating; paused while hovered', async () => {
  document.body.innerHTML = `<div data-tf-announce data-interval="20" data-key="a|b"><p data-part="message">a</p><p data-part="message" hidden>b</p><button data-part="close"></button></div>`;
  const bar = document.querySelector('[data-tf-announce]');
  startAnnouncement(bar);
  const shown = () => [...bar.querySelectorAll('[data-part="message"]')].filter((m) => !m.hidden).map((m) => m.textContent);
  assert.deepEqual(shown(), ['a']);
  await wait(35);
  assert.deepEqual(shown(), ['b']);
  bar.dispatchEvent(new Event('mouseenter'));
  await wait(50);
  assert.deepEqual(shown(), ['b'], 'Paused while hovered.');
  clearInterval(bar.tfTimer);
});

test('announcement: with reduced motion every message shows, none rotates', () => {
  reduced = true;
  document.body.innerHTML = `<div data-tf-announce data-interval="20"><p data-part="message">a</p><p data-part="message" hidden>b</p></div>`;
  const bar = document.querySelector('[data-tf-announce]');
  startAnnouncement(bar);
  assert.ok(bar.hasAttribute('data-static'));
  assert.deepEqual([...bar.querySelectorAll('[hidden]')], []);
  assert.equal(bar.tfTimer, undefined);
});

test('announcement: the close button hides the bar and remembers this set of messages', () => {
  document.body.innerHTML = `<div data-tf-announce data-interval="0" data-key="a|b"><p data-part="message">a</p><button data-part="close"></button></div>`;
  const bar = document.querySelector('[data-tf-announce]');
  startAnnouncement(bar);
  bar.querySelector('[data-part="close"]').click();
  assert.equal(bar.hidden, true);
  assert.equal(store.get(DISMISSED), 'a|b');
});

function headerMarkup() {
  return `<header data-tf-header>
    <button data-part="menu-button" aria-controls="tf-drawer" aria-expanded="false"></button>
    <nav><button data-part="mega-toggle" aria-expanded="false" aria-controls="tf-mega">Shop</button><div id="tf-mega" hidden><a href="/c">C</a></div></nav>
    <dialog id="tf-drawer"><button data-part="drawer-close"></button></dialog>
  </header>`;
}

test('header: hides when scrolling down past it, shows when scrolling up', () => {
  document.body.innerHTML = headerMarkup();
  const header = document.querySelector('[data-tf-header]');
  const win = { scrollY: 0, addEventListener() {}, document, Element: window.Element };
  startHeader(header, win);
  win.scrollY = 400;
  header.tfScroll();
  assert.ok(header.hasAttribute('data-hidden'));
  win.scrollY = 300;
  header.tfScroll();
  assert.equal(header.hasAttribute('data-hidden'), false);
});

test('header: the Shop menu is a disclosure; Escape closes it and returns focus; it stays shown while open', () => {
  document.body.innerHTML = headerMarkup();
  const header = document.querySelector('[data-tf-header]');
  const win = { scrollY: 0, addEventListener() {}, document, Element: window.Element };
  startHeader(header, win);
  const toggle = header.querySelector('[data-part="mega-toggle"]');
  const panel = header.querySelector('#tf-mega');
  toggle.click();
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  assert.equal(panel.hidden, false);

  win.scrollY = 500;
  header.tfScroll();
  assert.equal(header.hasAttribute('data-hidden'), false, 'Never hidden while the menu is open.');

  let focused = null;
  toggle.focus = () => (focused = 'toggle');
  press(panel, 'Escape');
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(panel.hidden, true);
  assert.equal(focused, 'toggle');
});

test('header: the menu button opens the drawer as a modal dialog; closing it resets aria-expanded and returns focus', () => {
  document.body.innerHTML = headerMarkup();
  const header = document.querySelector('[data-tf-header]');
  startHeader(header, { scrollY: 0, addEventListener() {}, document, Element: window.Element });
  const opener = header.querySelector('[data-part="menu-button"]');
  const drawer = document.getElementById('tf-drawer');
  let modal = false;
  drawer.showModal = () => {
    modal = true;
    drawer.setAttribute('open', '');
  };
  drawer.close = () => {
    drawer.removeAttribute('open');
    drawer.dispatchEvent(new Event('close'));
  };
  let focused = null;
  opener.focus = () => (focused = 'opener');
  opener.click();
  assert.ok(modal, 'showModal: the browser traps focus and Escape closes it.');
  assert.equal(opener.getAttribute('aria-expanded'), 'true');
  drawer.querySelector('[data-part="drawer-close"]').click();
  assert.equal(opener.getAttribute('aria-expanded'), 'false');
  assert.equal(focused, 'opener');
});

function slideshowMarkup(interval = 20) {
  const slide = (n) => `<div data-part="slide" ${n ? 'inert aria-hidden="true"' : 'data-active aria-hidden="false"'}>S${n}</div>`;
  return `<section data-tf-slideshow data-interval="${interval}"><div data-part="slides" aria-live="off">${slide(0)}${slide(1)}${slide(2)}</div>
    <button data-part="prev"></button><button data-part="dot" aria-current="true"></button><button data-part="dot"></button><button data-part="dot"></button><button data-part="next"></button><button data-part="pause"></button></section>`;
}
const active = (root) => [...root.querySelectorAll('[data-part="slide"]')].findIndex((slide) => slide.hasAttribute('data-active'));

test('slideshow: plays on its own; next, previous and the slide buttons move it; inactive slides are inert', async () => {
  document.body.innerHTML = slideshowMarkup();
  const root = document.querySelector('[data-tf-slideshow]');
  startSlideshow(root);
  assert.equal(root.querySelector('[data-part="slides"]').getAttribute('aria-live'), 'off', 'Not announced while it plays.');
  await wait(30);
  assert.equal(active(root), 1);
  root.querySelector('[data-part="pause"]').click();
  root.querySelector('[data-part="next"]').click();
  assert.equal(active(root), 2);
  root.querySelector('[data-part="prev"]').click();
  root.querySelector('[data-part="prev"]').click();
  assert.equal(active(root), 0);
  root.querySelectorAll('[data-part="dot"]')[2].click();
  assert.equal(active(root), 2);
  const slides = [...root.querySelectorAll('[data-part="slide"]')];
  assert.deepEqual(slides.map((slide) => slide.hasAttribute('inert')), [true, true, false]);
  assert.deepEqual([...root.querySelectorAll('[data-part="dot"]')].map((dot) => dot.getAttribute('aria-current')), ['false', 'false', 'true']);
});

test('slideshow: the pause button stops it, says so, and slide changes are then announced', async () => {
  document.body.innerHTML = slideshowMarkup();
  const root = document.querySelector('[data-tf-slideshow]');
  startSlideshow(root);
  const toggle = root.querySelector('[data-part="pause"]');
  assert.equal(toggle.getAttribute('aria-label'), 'Pause slideshow');
  toggle.click();
  assert.equal(toggle.getAttribute('aria-label'), 'Play slideshow');
  assert.equal(root.querySelector('[data-part="slides"]').getAttribute('aria-live'), 'polite');
  await wait(50);
  assert.equal(active(root), 0, 'Paused: no change.');
});

test('slideshow: with reduced motion it does not play on its own', async () => {
  reduced = true;
  document.body.innerHTML = slideshowMarkup();
  const root = document.querySelector('[data-tf-slideshow]');
  startSlideshow(root);
  await wait(50);
  assert.equal(active(root), 0);
  assert.equal(root.querySelector('[data-part="pause"]').getAttribute('aria-label'), 'Play slideshow');
});

test('slideshow: hover holds it, leaving resumes', async () => {
  document.body.innerHTML = slideshowMarkup();
  const root = document.querySelector('[data-tf-slideshow]');
  startSlideshow(root);
  root.dispatchEvent(new Event('mouseenter'));
  await wait(50);
  assert.equal(active(root), 0);
  root.dispatchEvent(new Event('mouseleave'));
  await wait(30);
  assert.ok(active(root) > 0);
  root.querySelector('[data-part="pause"]').click();
});

test('countdown: shows days, hours and minutes left, and removes itself at the end', () => {
  document.body.innerHTML = `<main><section data-tf-countdown data-ends-at="2027-01-02T03:04:00Z"><dd data-unit="days"></dd><dd data-unit="hours"></dd><dd data-unit="minutes"></dd></section></main>`;
  const section = document.querySelector('[data-tf-countdown]');
  let now = Date.parse('2027-01-01T00:00:00Z');
  startCountdown(section, () => now);
  assert.deepEqual([...section.querySelectorAll('dd')].map((dd) => dd.textContent), ['01', '03', '04']);
  clearInterval(section.tfTimer);
  // At the end: the next tick takes it away
  const again = section.cloneNode(true);
  document.querySelector('main').append(again);
  now = Date.parse('2027-01-02T03:04:00Z');
  startCountdown(again, () => now);
  assert.equal(again.isConnected, false);
});

test('currency: the stored choice is selected; a change keeps it and reloads with ?currency=', () => {
  store.set(CURRENCY, 'EUR');
  document.body.innerHTML = `<select data-tf-currency><option value="USD" selected>USD</option><option value="EUR">EUR</option></select>`;
  const select = document.querySelector('select');
  let went = null;
  const win = { location: { href: 'https://shop.example/collections/all?page=2', assign: (url) => (went = url) }, localStorage };
  startCurrency(select, win);
  assert.equal(select.value, 'EUR');
  [...select.options].forEach((option) => option.toggleAttribute('selected', option.value === 'USD'));
  select.dispatchEvent(new Event('change'));
  assert.equal(store.get(CURRENCY), 'USD');
  assert.equal(went, 'https://shop.example/collections/all?page=2&currency=USD');
});
