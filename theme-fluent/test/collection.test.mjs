// Collection filters (core and controls), product cards and the quick view, in a linkedom DOM
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { installDom, json, routeFetch, settle } from '../../astro/test/dom.mjs';

const { document, window } = installDom();
await import('../src/scripts/filter-core.js');
const core = globalThis.tfFilterCore;
const { startFilters } = await import('../src/scripts/filters.js');
const { pickSwatch } = await import('../src/scripts/cards.js');

/** A list of built cards: [slug, price, priceMax, collections, available, sale, created, title] */
function grid(rows) {
  const items = rows.map(([slug, price, max, collections, available, sale, created, title], index) => `
    <li data-part="item"><article data-tf-card data-slug="${slug}" data-title="${title || slug}" data-price="${price}" data-price-max="${max}" data-collections="${collections}" data-available="${available}" data-sale="${sale}" data-created="${created}" data-position="${index}"></article></li>`);
  return `<ul id="tf-results" data-tf-results>${items.join('')}<li data-part="empty" hidden></li></ul>`;
}
const ROWS = [
  ['hoodie', '40', '60', 'menswear', '1', '1', '2026-11-01', 'hoodie'],
  ['cap', '20', '20', 'menswear accessories', '1', '0', '2026-11-20', 'cap'],
  ['runner', '90', '90', 'shoes', '0', '1', '2026-10-01', 'runner'],
  ['vase', '35', '35', 'home', '1', '0', '2026-11-25', 'vase'],
];
const visible = (list) => [...list.querySelectorAll('[data-part="item"]')].filter((item) => !item.hidden).map((item) => item.querySelector('[data-tf-card]').dataset.slug);

test('the URL state round-trips, defaults left out and other parameters kept', () => {
  const state = core.parse('?collection=menswear,shoes&available=1&min=10&sort=price-asc&currency=EUR');
  assert.deepEqual(state, { collections: ['menswear', 'shoes'], available: true, sale: false, min: 10, max: null, sort: 'price-asc' });
  assert.equal(core.write(state, '?currency=EUR'), '?currency=EUR&collection=menswear%2Cshoes&available=1&min=10&sort=price-asc');
  assert.equal(core.write(core.parse(''), ''), '');
  assert.equal(core.parse('?sort=nope&min=-5').sort, 'featured');
  assert.equal(core.parse('?min=-5').min, null);
});

test('filters combine; a price range overlaps the filter; sort orders the shown cards', () => {
  document.body.innerHTML = grid(ROWS);
  const list = document.getElementById('tf-results');
  core.apply(list, core.parse('?collection=menswear,shoes'), 24);
  assert.deepEqual(visible(list), ['hoodie', 'cap', 'runner']);
  core.apply(list, core.parse('?collection=menswear,shoes&available=1'), 24);
  assert.deepEqual(visible(list), ['hoodie', 'cap']);
  core.apply(list, core.parse('?min=50&max=70'), 24);
  assert.deepEqual(visible(list), ['hoodie'], 'From $40 to $60 overlaps $50 to $70.');
  core.apply(list, core.parse('?sort=price-asc'), 24);
  assert.deepEqual(visible(list), ['cap', 'vase', 'hoodie', 'runner']);
  core.apply(list, core.parse('?sort=newest'), 24);
  assert.deepEqual(visible(list), ['vase', 'cap', 'hoodie', 'runner']);
  core.apply(list, core.parse('?sort=name'), 24);
  assert.deepEqual(visible(list), ['cap', 'hoodie', 'runner', 'vase']);
  core.apply(list, core.parse(''), 24);
  assert.deepEqual(visible(list), ['hoodie', 'cap', 'runner', 'vase'], 'Featured: the catalog order again.');
});

test('a page of results, the empty state, and counts that leave out their own facet', () => {
  document.body.innerHTML = grid(ROWS);
  const list = document.getElementById('tf-results');
  const page = core.apply(list, core.parse(''), 2);
  assert.deepEqual(visible(list), ['hoodie', 'cap']);
  assert.deepEqual([page.total, page.shown], [4, 2]);
  const result = core.apply(list, core.parse('?collection=menswear&available=1'), 24);
  // A collection with no match has no entry; the controls show it as 0
  assert.equal(result.counts.collection.shoes ?? 0, 0, 'Shoes has no product in stock.');
  assert.equal(result.counts.collection.home, 1, 'Counting a collection option ignores the collection filter itself.');
  assert.equal(result.counts.available, 2);
  assert.equal(result.counts.sale, 1);
  core.apply(list, core.parse('?collection=nothing'), 24);
  assert.equal(list.querySelector('[data-part="empty"]').hidden, false);
});

function page(search = '') {
  document.body.innerHTML = `<section data-tf-collection>
    <button data-tf-filter-open aria-expanded="false"></button>
    <p data-tf-count></p>
    <select data-tf-sort><option value="featured" selected>F</option><option value="price-asc">P</option></select>
    <dialog data-tf-filter-drawer><form data-tf-filters>
      <label><input type="checkbox" name="collection" value="menswear" data-label="Menswear"> <span data-count-for="collection:menswear"></span></label>
      <label><input type="checkbox" name="collection" value="shoes" data-label="Shoes"> <span data-count-for="collection:shoes"></span></label>
      <label><input type="checkbox" name="available" value="1"> <span data-count-for="available"></span></label>
      <input type="number" name="min"><input type="number" name="max">
      <button type="button" data-tf-filter-close data-tf-show-count></button><button type="button" data-tf-clear></button>
    </form></dialog>
    <div data-tf-chips hidden></div>${grid(ROWS)}<button data-tf-more></button></section>`;
  const urls = [];
  const win = { location: { search, pathname: '/collections/all', hash: '' }, history: { replaceState: (_, __, url) => urls.push(url) }, document, tfFilterCore: core };
  const controls = startFilters(document.querySelector('[data-tf-collection]'), win);
  return { controls, urls, win, root: document.querySelector('[data-tf-collection]') };
}
const change = (input, value) => {
  if (input.type === 'checkbox') input.checked = value; else input.value = value;
  input.dispatchEvent(new Event('change', { bubbles: true }));
};

test('controls: a change filters, writes the URL, updates counts, the result line and removable chips', () => {
  const { urls, root } = page();
  change(root.querySelector('[name="collection"][value="menswear"]'), true);
  assert.equal(urls.at(-1), '/collections/all?collection=menswear');
  assert.equal(root.querySelector('[data-tf-count]').textContent, '2 products');
  assert.equal(root.querySelector('[data-tf-show-count]').textContent, 'Show 2 products');
  assert.equal(root.querySelector('[data-count-for="available"]').textContent, '2');
  const chips = root.querySelector('[data-tf-chips]');
  assert.equal(chips.hidden, false);
  assert.equal(chips.querySelector('button').getAttribute('aria-label'), 'Remove filter: Menswear');
  chips.querySelector('button').click();
  assert.equal(urls.at(-1), '/collections/all');
  assert.equal(root.querySelector('[name="collection"][value="menswear"]').checked, false);
  assert.equal(root.querySelector('[data-tf-count]').textContent, '4 products');
});

test('controls: an option with no result is disabled; the URL state fills the controls on load; Clear keeps the sort', () => {
  const { urls, root } = page('?collection=shoes&available=1&sort=price-asc');
  assert.equal(root.querySelector('[name="collection"][value="shoes"]').checked, true);
  assert.equal(root.querySelector('[name="available"]').checked, true);
  assert.equal(root.querySelector('[data-tf-count]').textContent, '0 products');
  assert.equal(root.querySelector('[name="collection"][value="menswear"]').disabled, false, 'Menswear has stock.');
  root.querySelector('[data-tf-clear]').click();
  assert.equal(urls.at(-1), '/collections/all?sort=price-asc');
});

test('controls: the drawer opens as a modal and returns focus to its button', () => {
  const { root } = page();
  const opener = root.querySelector('[data-tf-filter-open]');
  const drawer = root.querySelector('[data-tf-filter-drawer]');
  let modal = false;
  drawer.showModal = () => (modal = true);
  drawer.close = () => drawer.dispatchEvent(new Event('close'));
  let focused = false;
  opener.focus = () => (focused = true);
  opener.click();
  assert.ok(modal);
  assert.equal(opener.getAttribute('aria-expanded'), 'true');
  root.querySelector('[data-tf-filter-close]').click();
  assert.equal(opener.getAttribute('aria-expanded'), 'false');
  assert.ok(focused);
});

test('a swatch shows its picture on the card, is pressed, and is remembered for the quick view', () => {
  document.body.innerHTML = `<article data-tf-card><img class="tf-card-img" src="a.jpg" srcset="a.jpg 300w">
    <button class="tf-swatch" aria-pressed="true" data-variant-id="1" data-src="a.jpg" data-srcset="a.jpg 300w"></button>
    <button class="tf-swatch" aria-pressed="false" data-variant-id="2" data-src="b.jpg" data-srcset="b-300.jpg 300w, b.jpg 800w"></button></article>`;
  const [, second] = document.querySelectorAll('.tf-swatch');
  pickSwatch(second);
  const image = document.querySelector('.tf-card-img');
  assert.equal(image.getAttribute('src'), 'b.jpg');
  assert.equal(image.getAttribute('srcset'), 'b-300.jpg 300w, b.jpg 800w');
  assert.deepEqual([...document.querySelectorAll('.tf-swatch')].map((swatch) => swatch.getAttribute('aria-pressed')), ['false', 'true']);
  assert.equal(document.querySelector('[data-tf-card]').getAttribute('data-variant'), '2');
});

test('the quick view: the swatch\'s variant first, a radio per variant (sold out disabled), Add to cart follows the choice', async () => {
  const { renderQuickView } = await import('../src/scripts/quick-view.js');
  const usd = (amount) => ({ amount, currency_code: 'USD' });
  const variant = (id, title, extra = {}) => ({ id, title, sku: null, price: usd('20.00'), compare_at_price: null, in_stock: true, payment_type: 'onetime', subscription: null, image: null, ...extra });
  const product = { slug: 'hoodie', title: 'Hoodie', default_variant_id: 1, images: [{ url: 'h.jpg', alt: 'Hoodie' }], variants: [variant(1, 'Blue'), variant(2, 'Red', { price: usd('25.00'), compare_at_price: usd('30.00') }), variant(3, 'Gold', { in_stock: false })] };
  const box = document.createElement('dialog');
  document.body.replaceChildren(box);
  renderQuickView(box, product, '2');
  assert.equal(box.querySelector('h2').textContent, 'Hoodie');
  assert.equal(box.querySelector('h2').id, 'tf-quick-title');
  const radios = [...box.querySelectorAll('input[type="radio"]')];
  assert.deepEqual(radios.map((radio) => radio.hasAttribute('checked')), [false, true, false], 'The variant the shopper picked on the card.');
  assert.equal(radios[2].hasAttribute('disabled'), true);
  assert.equal(box.querySelector('fct-add-to-cart').getAttribute('variation-id'), '2');
  assert.match(box.querySelector('.tf-quick-price').textContent, /\$25\.00.*\$30\.00/);
  radios[0].dispatchEvent(new Event('change'));
  assert.equal(box.querySelector('fct-add-to-cart').getAttribute('variation-id'), '1');
  assert.equal(box.querySelector('.tf-quick-close').getAttribute('aria-label'), 'Close');
  assert.equal(box.querySelector('.tf-quick-details').getAttribute('href'), '/products/hoodie');
});

test('search page: the API\'s cards in its order, the result line in its own element (not the search box\'s), the empty state', async () => {
  const { showSearchResults } = await import('../src/scripts/search-page.js');
  const card = (id) => `<li data-part="item"><article data-tf-card data-product-id="${id}"></article></li>`;
  document.body.innerHTML = `<section data-tf-search-page><h1 data-part="title">Search</h1>
    <fct-search><input name="q"><p data-part="status" role="status"></p></fct-search>
    <p data-part="results-status"></p>
    <ul id="tf-search-results" data-fct-list-pending>${card(1)}${card(2)}${card(3)}<li data-part="empty" hidden></li></ul></section>`;
  const listed = [];
  const found = await showSearchResults(document, '?q=mug', async () => ({ products: [{ id: 3 }, { id: 1 }] }), (list) => listed.push(list));
  assert.equal(found, 2);
  const shown = [...document.querySelectorAll('#tf-search-results > [data-part="item"]')].filter((item) => !item.hidden).map((item) => item.firstElementChild.getAttribute('data-product-id'));
  assert.deepEqual(shown, ['3', '1']);
  assert.equal(document.querySelector('[data-part="results-status"]').textContent, '2 products');
  assert.equal(document.querySelector('fct-search [data-part="status"]').textContent, '', 'The search box keeps its own status line.');
  assert.equal(document.querySelector('input[name="q"]').value, 'mug');
  assert.equal(document.getElementById('tf-search-results').hasAttribute('data-fct-list-pending'), false);
  assert.equal(listed.length, 1, 'view_item_list once the results show.');
  await showSearchResults(document, '?q=none', async () => ({ products: [] }));
  assert.equal(document.querySelector('[data-part="empty"]').hidden, false);
});
