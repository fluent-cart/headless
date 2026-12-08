// <fct-search>: the ARIA combobox, debounce, minimum length and stale-request cancellation
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { installDom, json, settle } from './dom.mjs';
import { astroRenderer } from './render.mjs';
import { image, product, usd } from './fixtures.mjs';

const { document } = installDom();
await import('../../elements/src/elements/search.js');

let renderer;
let markup;
let markupCollapsible;
let markupDialog;
before(async () => {
  renderer = await astroRenderer();
  // The element runs on the markup SearchBox.astro builds
  markup = await renderer.render('SearchBox', {});
  markupCollapsible = await renderer.render('SearchBox', { collapsible: true });
  markupDialog = await renderer.render('SearchBox', {
    dialog: true,
    popular: ['linen', 'mug'],
    links: [{ label: 'Kitchen', href: '/collections/kitchen' }],
    featured: [mug],
    suggestions: [{ label: 'Mugs and cups', href: '/collections/mugs', group: 'Collections' }, { label: 'A mug a day', href: '/journal/a-mug-a-day/', group: 'Journal' }, { label: 'Linen', href: '/collections/linen', group: 'Collections' }],
  });
});
after(() => renderer?.close());

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// The page scripts go; the JSON data (suggestions) stays
const strip = (html) => html.replace(/<script(?! type="application\/json")[\s\S]*?<\/script>/g, '');

/** Answers GET products?search=… from a table; records each call with its signal */
let calls;
function answer(results, { delay = 0 } = {}) {
  calls = [];
  globalThis.fctFetch = (url, init = {}) => {
    const query = new URL(url).searchParams.get('search');
    calls.push({ query, signal: init.signal, url });
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => resolve(json(200, { products: results[query] || [], next_cursor: null })), typeof delay === 'function' ? delay(query) : delay);
      init.signal?.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      });
    });
  };
}

const mug = product({ id: 1, slug: 'blue-mug', title: 'Blue mug', images: [image(5, 'Mug')], price_range: { min: usd('12.00'), max: usd('12.00') } });
const mugs = product({ id: 2, slug: 'mug-set', title: 'Mug set', images: [], price_range: { min: usd('30.00'), max: usd('45.00') } });

async function mount(html = markup) {
  document.body.innerHTML = strip(html);
  await settle();
  const element = document.querySelector('fct-search');
  const input = element.querySelector('input');
  element.went = null;
  element.navigate = (url) => (element.went = url);
  return { element, input, list: element.querySelector('[role="listbox"]') };
}
const type = (input, value) => {
  input.value = value;
  input.dispatchEvent(new Event('input'));
};
const key = (input, name) => {
  const event = new Event('keydown', { cancelable: true });
  event.key = name;
  input.dispatchEvent(event);
  return event;
};

beforeEach(() => answer({ mug: [mug, mugs] }));

test('the markup is a combobox: a search form, an input with role combobox, a listbox it controls', async () => {
  const { element, input, list } = await mount();
  assert.equal(element.querySelector('form').getAttribute('role'), 'search');
  assert.equal(element.querySelector('form').getAttribute('action'), '/search', 'Without JavaScript the form still searches.');
  assert.equal(input.getAttribute('name'), 'q');
  assert.equal(input.getAttribute('aria-autocomplete'), 'list');
  assert.equal(input.getAttribute('aria-expanded'), 'false');
  assert.equal(input.getAttribute('aria-controls'), list.id);
  assert.equal(list.getAttribute('role'), 'listbox');
});

test('one call 250 ms after the last key, none under 2 characters; results show image, title and price, then "See all results"', async () => {
  const { input, list } = await mount();
  type(input, 'm');
  await wait(300);
  assert.equal(calls.length, 0, 'One character: no call.');

  type(input, 'mu');
  type(input, 'mug');
  await wait(100);
  assert.equal(calls.length, 0, 'Still typing.');
  await wait(250);
  await settle();
  assert.deepEqual(calls.map((call) => call.query), ['mug'], 'One call for the last value.');
  assert.match(calls[0].url, /per_page=6/);

  const options = [...list.querySelectorAll('[role="option"]')];
  assert.equal(list.hidden, false);
  assert.equal(input.getAttribute('aria-expanded'), 'true');
  assert.equal(options.length, 3);
  assert.equal(options[0].querySelector('[data-part="title"]').textContent, 'Blue mug');
  assert.equal(options[0].querySelector('[data-part="price"]').textContent, '$12.00');
  assert.equal(options[0].querySelector('img').getAttribute('src'), 'https://shop.example.com/img-5-300.jpg');
  assert.equal(options[0].getAttribute('data-href'), '/products/blue-mug');
  assert.equal(options[1].querySelector('[data-part="price"]').textContent, 'From $30.00');
  assert.equal(options[2].textContent, 'See all results for “mug”');
  assert.equal(options[2].getAttribute('data-href'), '/search?q=mug');
});

test('arrow keys move aria-activedescendant and aria-selected, wrapping; Enter opens the active option; Escape closes', async () => {
  const { element, input, list } = await mount();
  type(input, 'mug');
  await wait(300);
  await settle();
  const options = [...list.querySelectorAll('[role="option"]')];

  assert.ok(key(input, 'ArrowDown').defaultPrevented);
  assert.equal(input.getAttribute('aria-activedescendant'), options[0].id);
  assert.equal(options[0].getAttribute('aria-selected'), 'true');
  key(input, 'ArrowDown');
  key(input, 'ArrowDown');
  key(input, 'ArrowDown');
  assert.equal(input.getAttribute('aria-activedescendant'), options[0].id, 'Past the last option: back to the first.');
  key(input, 'ArrowUp');
  assert.equal(input.getAttribute('aria-activedescendant'), options[2].id);
  assert.equal(options.filter((option) => option.getAttribute('aria-selected') === 'true').length, 1);

  key(input, 'ArrowUp');
  assert.ok(key(input, 'Enter').defaultPrevented);
  assert.equal(element.went, '/products/mug-set');

  key(input, 'Escape');
  assert.equal(list.hidden, true);
  assert.equal(input.getAttribute('aria-expanded'), 'false');
  assert.equal(input.hasAttribute('aria-activedescendant'), false);
});

test('Enter with no active option submits the form to the search page', async () => {
  const { input } = await mount();
  type(input, 'mug');
  await wait(300);
  await settle();
  assert.equal(key(input, 'Enter').defaultPrevented, false);
});

test('a newer search cancels the older call, and a late answer to it is never shown', async () => {
  // "mu" answers after "mug" would have
  answer({ mu: [mugs], mug: [mug] }, { delay: (query) => (query === 'mu' ? 400 : 10) });
  const { input, list } = await mount();
  type(input, 'mu');
  await wait(300);
  assert.equal(calls.length, 1);
  type(input, 'mug');
  await wait(300);
  await settle();
  assert.equal(calls[0].signal.aborted, true, 'The "mu" call was cancelled.');
  assert.equal(calls[1].signal.aborted, false);
  await wait(200);
  await settle();
  const titles = [...list.querySelectorAll('[data-part="title"]')].map((node) => node.textContent);
  assert.deepEqual(titles, ['Blue mug']);
});

test('going under 2 characters cancels a call in flight and closes the list', async () => {
  answer({ mug: [mug] }, { delay: 300 });
  const { input, list } = await mount();
  type(input, 'mug');
  await wait(270);
  type(input, 'm');
  await settle();
  assert.equal(calls[0].signal.aborted, true);
  await wait(100);
  assert.equal(list.hidden, true);
});

test('no match says so in the status line; a failed call says search is not available', async () => {
  const { element, input, list } = await mount();
  type(input, 'zzz');
  await wait(300);
  await settle();
  const status = element.querySelector('[data-part="status"]');
  assert.equal(list.hidden, true);
  assert.equal(status.textContent, 'No products match “zzz”.');
  assert.equal(status.hasAttribute('data-quiet'), false);

  globalThis.fctFetch = async () => json(500, { error: { code: 'server', message: 'Down' } });
  type(input, 'zzzz');
  await wait(300);
  await settle();
  assert.equal(status.textContent, 'Search is not available right now.');
});

test('the header search: the icon opens the panel and focuses the field; Escape and the close button close it and return focus', async () => {
  const { element, input } = await mount(markupCollapsible);
  const toggle = element.querySelector('[data-part="toggle"]');
  const panel = element.querySelector('[data-part="panel"]');
  let focused = null;
  input.focus = () => (focused = 'input');
  toggle.focus = () => (focused = 'toggle');
  assert.equal(panel.hidden, true);
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');

  toggle.click();
  assert.equal(panel.hidden, false);
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  assert.equal(focused, 'input');

  key(input, 'Escape');
  assert.equal(panel.hidden, true);
  assert.equal(focused, 'toggle');

  toggle.click();
  element.querySelector('[data-part="close"]').click();
  assert.equal(panel.hidden, true);
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
});

test('dialog: without JavaScript the icon links to the search page; the panel holds popular searches, links, sized featured products and the suggestions', async () => {
  assert.match(markupDialog, /<a href="\/search" class="fct-search-toggle" data-part="toggle" aria-haspopup="dialog" aria-label="Search">/);
  assert.match(markupDialog, /<dialog data-part="dialog" aria-label="Search">/);
  assert.match(markupDialog, /<a href="\/search\?q=linen" data-part="chip" data-query="linen">linen<\/a>/);
  assert.match(markupDialog, /<a href="\/collections\/kitchen">Kitchen<\/a>/);
  assert.match(markupDialog, /<img src="[^"]+" alt="" width="64" height="64" loading="lazy"/);
  assert.match(markupDialog, /<script type="application\/json" data-part="suggestions">/);
});

test('dialog: the icon opens it and focuses the field; results are grouped, the match marked, then "See all results"; Escape clears, then closes and returns focus', async () => {
  globalThis.localStorage?.clear?.();
  const { element, input, list } = await mount(markupDialog);
  const toggle = element.querySelector('[data-part="toggle"]');
  const dialog = element.querySelector('dialog');
  const start = element.querySelector('[data-part="start"]');
  let focused = null;
  input.focus = () => (focused = 'input');
  toggle.focus = () => (focused = 'toggle');

  toggle.click();
  assert.equal(dialog.hasAttribute('open'), true);
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  assert.equal(focused, 'input');
  assert.equal(start.hidden, false, 'Before typing: popular searches and links.');

  type(input, 'mug');
  assert.equal(element.querySelector('[data-part="clear"]').hidden, false, 'Text in the field: the clear button.');
  await wait(300);
  await settle();
  const groups = [...list.querySelectorAll('[role="group"]')].map((group) => group.getAttribute('aria-label'));
  assert.deepEqual(groups, ['Products', 'Collections', 'Journal']);
  const options = [...list.querySelectorAll('[role="option"]')];
  assert.equal(options.length, 5, '2 products, 2 suggestions, See all.');
  assert.equal(options[0].querySelector('mark').textContent, 'mug');
  assert.equal(options[0].querySelector('[data-part="title"]').textContent, 'Blue mug');
  assert.equal(options[2].getAttribute('data-href'), '/collections/mugs');
  assert.equal(options[4].getAttribute('data-part'), 'all');
  // Price and old price share one cell, so every row's price ends on the same edge
  assert.equal(options[0].lastElementChild.getAttribute('data-part'), 'prices');
  assert.equal(options[1].lastElementChild.getAttribute('data-part'), 'prices');
  assert.equal(start.hidden, true);
  assert.equal(element.querySelector('[data-part="status"]').textContent, '4 results found.');

  key(input, 'ArrowDown');
  assert.equal(input.getAttribute('aria-activedescendant'), options[0].id);

  const first = key(input, 'Escape');
  assert.equal(first.defaultPrevented, true, 'The first Escape clears and keeps the dialog open.');
  assert.equal(input.value, '');
  assert.equal(list.hidden, true);
  assert.equal(start.hidden, false);

  element.querySelector('[data-part="close"]').click();
  assert.equal(dialog.hasAttribute('open'), false);
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(focused, 'toggle');
});

test('dialog: a popular search runs at once; opening an option remembers the query; nothing found shows the popular searches again', async () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), clear: () => store.clear() };
  const { element, input, list } = await mount(markupDialog);
  element.querySelector('[data-part="toggle"]').click();
  element.querySelector('[data-part="chip"][data-query="linen"]').click();
  assert.equal(input.value, 'linen');
  await settle();
  assert.deepEqual(calls.map((call) => call.query), ['linen'], 'No wait after a chip.');
  assert.equal(element.querySelector('[data-part="status"]').textContent, '1 result found.', 'The Linen collection.');

  type(input, 'mug');
  await wait(300);
  await settle();
  key(input, 'ArrowDown');
  key(input, 'Enter');
  assert.equal(element.went, '/products/blue-mug');
  assert.deepEqual(JSON.parse(store.get('fct-search-recent')), ['mug']);

  type(input, 'zzz');
  await wait(300);
  await settle();
  assert.equal(list.hidden, true);
  assert.equal(element.querySelector('[data-part="start"]').hidden, false);
  assert.equal(element.querySelector('[data-part="status"]').textContent, 'No products match “zzz”.');

  element.querySelector('[data-part="close"]').click();
  element.querySelector('[data-part="toggle"]').click();
  const recent = element.querySelector('[data-part="recent"]');
  assert.equal(recent.hidden, false);
  assert.equal(recent.querySelector('[data-part="chip"]').textContent, 'mug');
  element.querySelector('[data-part="clear-recent"]').click();
  assert.equal(recent.hidden, true);
  assert.equal(store.has('fct-search-recent'), false);
  delete globalThis.localStorage;
});
