import { getClient } from '../client.js';

/**
 * <fct-search>: product search as you type, in the ARIA combobox pattern.
 * SearchBox.astro renders its markup at build time; this element adds the
 * live results. Without JavaScript the form still submits to the search page.
 *
 *   <fct-search search-url="/search" product-url="/products/{slug}" limit="6" min-chars="2" [collapsible]>
 *     ...markup from SearchBox.astro
 *   </fct-search>
 *
 * Calls GET products?search= 250 ms after the last key, from 2 characters, and
 * cancels a call that a newer one replaced.
 *
 * The dialog variant (data-variant="dialog"): the icon opens a modal <dialog>. Before typing it
 * shows recent searches (localStorage, the last 5), popular searches and links; while typing,
 * products (the match marked in the title, the collection, a sale price) and the suggestions
 * (a JSON list in the markup) whose name matches. Escape clears the field, then closes.
 */

const RECENT_KEY = 'fct-search-recent';
const RECENT_MAX = 5;

function readRecent() {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(list) ? list.filter((item) => typeof item === 'string').slice(0, RECENT_MAX) : [];
  } catch (error) {
    return [];
  }
}

function writeRecent(list) {
  try {
    if (list.length) {
      localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, RECENT_MAX)));
    } else {
      localStorage.removeItem(RECENT_KEY);
    }
  } catch (error) {
    // Private mode or storage off: no recent searches
  }
}

/** The title with each match of the query in <mark> (text nodes only, never HTML) */
function marked(text, query) {
  const nodes = [];
  const lower = text.toLowerCase();
  const needle = query.toLowerCase();
  let at = 0;
  let found = needle ? lower.indexOf(needle) : -1;
  while (found !== -1) {
    if (found > at) nodes.push(text.slice(at, found));
    const mark = document.createElement('mark');
    mark.textContent = text.slice(found, found + needle.length);
    nodes.push(mark);
    at = found + needle.length;
    found = lower.indexOf(needle, at);
  }
  if (at < text.length) nodes.push(text.slice(at));
  return nodes;
}

const DEBOUNCE_MS = 250;

const money = (value) => new Intl.NumberFormat(undefined, { style: 'currency', currency: value.currency_code }).format(Number(value.amount));

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value !== false && value !== null && value !== undefined) {
      node.setAttribute(name, value === true ? '' : String(value));
    }
  }
  node.append(...children.filter((child) => child !== null && child !== undefined));
  return node;
}

/** The smallest image size that is at least 96 px wide, for a 48 px thumbnail */
function thumbnail(image) {
  const sizes = [...(image.sizes || [])].sort((a, b) => a.width - b.width);
  const fit = sizes.find((size) => size.width >= 96);
  return (fit || sizes[sizes.length - 1] || image).url;
}

function priceText(product) {
  const range = product.price_range;
  if (!range) {
    return '';
  }
  return range.min.amount === range.max.amount ? money(range.min) : `From ${money(range.min)}`;
}

/** The default variant's old price when it is on sale and the product has one price */
function oldPrice(product) {
  const range = product.price_range;
  if (!range || range.min.amount !== range.max.amount) {
    return null;
  }
  const variant = (product.variants || []).find((item) => item.id === product.default_variant_id) || (product.variants || [])[0];
  return variant && variant.compare_at_price && Number(variant.compare_at_price.amount) > Number(range.min.amount) ? variant.compare_at_price : null;
}

let instances = 0;

class FctSearch extends HTMLElement {
  connectedCallback() {
    if (this.input) {
      return;
    }
    this.input = this.querySelector('input[role="combobox"]');
    this.list = this.querySelector('[role="listbox"]');
    if (!this.input || !this.list) {
      return;
    }
    this.uid = 'fct-search-' + ++instances;
    this.list.id = this.list.id || this.uid + '-list';
    this.input.setAttribute('aria-controls', this.list.id);
    this.status = this.querySelector('[data-part="status"]');
    this.form = this.querySelector('form');
    this.panel = this.querySelector('[data-part="panel"]');
    this.toggle = this.querySelector('[data-part="toggle"]');
    this.dialog = this.querySelector('dialog[data-part="dialog"]');
    this.start = this.querySelector('[data-part="start"]');
    this.clearButton = this.querySelector('[data-part="clear"]');
    this.active = -1;
    this.query = '';
    try {
      const data = this.querySelector('script[data-part="suggestions"]');
      this.suggestions = data ? JSON.parse(data.textContent || '[]') : [];
    } catch (error) {
      this.suggestions = [];
    }

    this.input.addEventListener('input', () => {
      this.showClear();
      this.schedule();
    });
    this.form?.addEventListener('submit', () => this.remember(this.input.value));
    this.input.addEventListener('keydown', (event) => this.onKey(event));
    // Keep focus in the input while an option is clicked
    this.list.addEventListener('mousedown', (event) => event.preventDefault());
    this.list.addEventListener('click', (event) => {
      const option = event.target instanceof Element ? event.target.closest('[role="option"]') : null;
      if (option) {
        this.remember(this.query);
        this.navigate(option.getAttribute('data-href'));
      }
    });
    this.addEventListener('focusout', (event) => {
      if (!event.relatedTarget || !this.contains(event.relatedTarget)) {
        this.close();
      }
    });
    if (this.dialog && this.toggle) {
      this.toggle.addEventListener('click', (event) => {
        event.preventDefault();
        this.openSearch();
      });
      this.querySelector('[data-part="close"]')?.addEventListener('click', () => this.closeDialog());
      this.clearButton?.addEventListener('click', () => {
        this.input.value = '';
        this.showClear();
        this.schedule();
        this.input.focus();
      });
      this.dialog.addEventListener('click', (event) => {
        // The backdrop: a click on the dialog itself, outside its sheet
        if (event.target === this.dialog) {
          this.closeDialog();
          return;
        }
        const chip = event.target instanceof Element ? event.target.closest('[data-part="chip"]') : null;
        if (chip) {
          event.preventDefault();
          this.input.value = chip.getAttribute('data-query') || chip.textContent || '';
          this.showClear();
          this.input.focus();
          this.search(this.input.value.trim());
        }
      });
      this.querySelector('[data-part="clear-recent"]')?.addEventListener('click', () => {
        writeRecent([]);
        this.showRecent();
        this.input.focus();
      });
      this.dialog.addEventListener('cancel', (event) => {
        // Escape with text in the field clears it first
        if (this.input.value) {
          event.preventDefault();
          this.clearField();
        }
      });
      this.dialog.addEventListener('close', () => {
        this.close();
        this.toggle.setAttribute('aria-expanded', 'false');
        this.toggle.focus();
      });
    } else if (this.toggle && this.panel) {
      this.toggle.addEventListener('click', () => this.setOpen(this.panel.hidden));
      this.querySelector('[data-part="close"]')?.addEventListener('click', () => this.setOpen(false, true));
      this.outside = (event) => {
        if (!this.panel.hidden && event.target instanceof Element && !this.contains(event.target)) {
          this.setOpen(false);
        }
      };
      document.addEventListener('click', this.outside);
    }
    // Typed before the script loaded: search now
    this.showClear();
    if (document.activeElement === this.input && this.input.value.trim().length >= this.minChars) {
      this.schedule();
    }
  }

  disconnectedCallback() {
    clearTimeout(this.timer);
    if (this.controller) {
      this.controller.abort();
    }
    if (this.outside) {
      document.removeEventListener('click', this.outside);
    }
  }

  /** Open the search: the dialog, or the collapsible panel */
  openSearch() {
    if (this.dialog) {
      if (!this.dialog.open) {
        if (typeof this.dialog.showModal === 'function') {
          this.dialog.showModal();
        } else {
          this.dialog.setAttribute('open', '');
        }
      }
      this.toggle?.setAttribute('aria-expanded', 'true');
      this.showRecent();
      this.input.focus();
    } else {
      this.setOpen(true);
    }
  }

  closeDialog() {
    if (!this.dialog) {
      return;
    }
    if (typeof this.dialog.close === 'function' && this.dialog.open) {
      this.dialog.close();
    } else {
      this.dialog.removeAttribute('open');
      this.dialog.dispatchEvent(new Event('close'));
    }
  }

  clearField() {
    this.input.value = '';
    this.showClear();
    this.schedule();
  }

  showClear() {
    if (this.clearButton) {
      this.clearButton.hidden = this.input.value === '';
    }
  }

  remember(query) {
    const value = String(query || '').trim();
    if (!this.dialog || value.length < this.minChars) {
      return;
    }
    writeRecent([value, ...readRecent().filter((item) => item.toLowerCase() !== value.toLowerCase())]);
  }

  showRecent() {
    const section = this.querySelector('[data-part="recent"]');
    if (!section) {
      return;
    }
    const recent = readRecent();
    const url = (query) => {
      const link = new URL(this.getAttribute('search-url') || '/search', location.href);
      link.searchParams.set('q', query);
      return link.pathname + link.search;
    };
    section.querySelector('[data-part="chips"]').replaceChildren(...recent.map((query) => el('li', {}, el('a', { href: url(query), 'data-part': 'chip', 'data-query': query }, query))));
    section.hidden = recent.length === 0;
  }

  /** The suggestions whose name holds the query, up to 4 per group */
  matchSuggestions(query) {
    const needle = query.toLowerCase();
    const groups = new Map();
    for (const item of this.suggestions) {
      if (!item || typeof item.label !== 'string' || !item.label.toLowerCase().includes(needle)) {
        continue;
      }
      const list = groups.get(item.group) || [];
      if (list.length < 4) {
        list.push(item);
      }
      groups.set(item.group, list);
    }
    return groups;
  }

  get minChars() {
    return Number(this.getAttribute('min-chars') || 2);
  }

  /** Open or close the collapsible panel (the header's search) */
  setOpen(open, focusToggle = false) {
    if (!this.panel || !this.toggle) {
      return;
    }
    this.panel.hidden = !open;
    this.toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      this.input.focus();
    } else {
      this.close();
      if (focusToggle) {
        this.toggle.focus();
      }
    }
  }

  schedule() {
    clearTimeout(this.timer);
    const query = this.input.value.trim();
    if (query.length < this.minChars) {
      // Too short: no call, and no answer from an older one
      if (this.controller) {
        this.controller.abort();
      }
      this.query = '';
      this.close();
      return;
    }
    this.timer = setTimeout(() => this.search(query), DEBOUNCE_MS);
  }

  async search(query) {
    if (this.controller) {
      this.controller.abort();
    }
    const controller = new AbortController();
    this.controller = controller;
    this.query = query;
    this.setAttribute('aria-busy', 'true');
    if (this.list.hidden) {
      // Nothing shown yet: placeholder rows hold the space
      this.setAttribute('data-loading', '');
      if (this.start) this.start.hidden = true;
    }
    try {
      const limit = Number(this.getAttribute('limit') || 6);
      const page = await getClient().store.product.list({ search: query, per_page: limit }, { signal: controller.signal });
      if (controller.signal.aborted || this.query !== query) {
        return;
      }
      this.render(query, page.products);
    } catch (error) {
      if (controller.signal.aborted || (error && error.code === 'aborted')) {
        return;
      }
      this.render(query, null);
    } finally {
      if (this.controller === controller) {
        this.removeAttribute('aria-busy');
        this.removeAttribute('data-loading');
      }
    }
  }

  productUrl(product) {
    return (this.getAttribute('product-url') || '/products/{slug}').replace('{slug}', encodeURIComponent(product.slug));
  }

  allResultsUrl(query) {
    const url = new URL(this.getAttribute('search-url') || '/search', location.href);
    url.searchParams.set('q', query);
    return url.pathname + url.search;
  }

  /** One product's option: the thumbnail, the title (the match marked), the collection, the price */
  productOption(product, index, query) {
    const image = product.images && product.images[0];
    const old = oldPrice(product);
    const collection = product.collections && product.collections[0];
    return el(
      'li',
      { role: 'option', id: `${this.uid}-opt-${index}`, 'aria-selected': 'false', 'data-href': this.productUrl(product), 'data-part': 'option' },
      image ? el('img', { src: thumbnail(image), alt: '', width: 48, height: 48, loading: 'lazy', 'data-part': 'thumb' }) : el('span', { 'data-part': 'thumb', 'aria-hidden': 'true' }),
      el(
        'span',
        { 'data-part': 'text' },
        el('span', { 'data-part': 'title' }, ...(this.dialog ? marked(product.title, query) : [product.title])),
        this.dialog && collection ? el('span', { 'data-part': 'meta' }, collection.name) : null,
      ),
      // One cell for the price and an old price, so every row's price ends on the same edge
      el('span', { 'data-part': 'prices' }, el('span', { 'data-part': 'price', 'data-sale': old ? '' : null }, priceText(product)), old ? el('s', { 'data-part': 'old-price' }, money(old)) : null),
    );
  }

  /** The options: products, then suggestions by group (dialog), then "See all results"; null products means the search failed */
  render(query, products) {
    const options = [];
    const groups = [];
    const productOptions = (products || []).map((product, index) => this.productOption(product, index, query));
    const matches = this.dialog ? this.matchSuggestions(query) : new Map();
    if (this.dialog) {
      const group = (label, items) => el('li', { role: 'group', 'aria-label': label, 'data-part': 'group' }, el('span', { 'data-part': 'group-title', 'aria-hidden': 'true' }, label), el('ul', { role: 'none' }, ...items));
      if (productOptions.length) groups.push(group('Products', productOptions));
      let at = 0;
      for (const [label, items] of matches) {
        groups.push(group(label, items.map((item) => el('li', { role: 'option', id: `${this.uid}-sug-${at++}`, 'aria-selected': 'false', 'data-href': item.href, 'data-part': 'suggestion' }, el('span', { 'data-part': 'title' }, ...marked(item.label, query))))));
      }
    } else {
      options.push(...productOptions);
    }
    const found = productOptions.length + [...matches.values()].reduce((sum, items) => sum + items.length, 0);
    // "See all results" after any result, and after a failed call (the search page may still work)
    if (found || (products === null && this.dialog)) {
      options.push(el('li', { role: 'option', id: `${this.uid}-opt-all`, 'aria-selected': 'false', 'data-href': this.allResultsUrl(query), 'data-part': 'all' }, `See all results for “${query}”`));
    }
    this.list.replaceChildren(...groups, ...options);
    this.active = -1;
    this.input.removeAttribute('aria-activedescendant');
    const shown = groups.length + options.length;
    const message = products === null
      ? 'Search is not available right now.'
      : found
        ? `${found} ${productOptions.length === found ? (found === 1 ? 'product' : 'products') : found === 1 ? 'result' : 'results'} found.`
        : `No products match “${query}”.`;
    if (this.status) {
      // Read out in every case; shown only when there is no list to show
      this.status.textContent = message;
      this.status.toggleAttribute('data-quiet', shown > 0 && products !== null);
    }
    this.list.hidden = shown === 0;
    // No results: the popular searches again
    if (this.start) this.start.hidden = found > 0;
    this.input.setAttribute('aria-expanded', shown ? 'true' : 'false');
    this.setAttribute('data-open', '');
  }

  close() {
    this.list.hidden = true;
    if (this.start) this.start.hidden = false;
    this.input.setAttribute('aria-expanded', 'false');
    this.input.removeAttribute('aria-activedescendant');
    this.active = -1;
    if (this.status) {
      this.status.textContent = '';
    }
    this.removeAttribute('data-open');
  }

  options() {
    return [...this.list.querySelectorAll('[role="option"]')];
  }

  /** Move the active option; the input keeps focus (aria-activedescendant) */
  activate(index) {
    const options = this.options();
    if (!options.length) {
      return;
    }
    this.active = (index + options.length) % options.length;
    options.forEach((option, at) => option.setAttribute('aria-selected', at === this.active ? 'true' : 'false'));
    const current = options[this.active];
    this.input.setAttribute('aria-activedescendant', current.id);
    if (typeof current.scrollIntoView === 'function') {
      current.scrollIntoView({ block: 'nearest' });
    }
  }

  onKey(event) {
    const open = !this.list.hidden;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open && this.options().length) {
        this.list.hidden = false;
        this.input.setAttribute('aria-expanded', 'true');
      }
      this.activate(this.active + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.activate(this.active < 0 ? -1 : this.active - 1);
    } else if (event.key === 'Enter') {
      const option = open && this.active >= 0 ? this.options()[this.active] : null;
      if (option) {
        event.preventDefault();
        this.remember(this.query);
        this.navigate(option.getAttribute('data-href'));
      }
      // Otherwise the form submits to the search page
    } else if (event.key === 'Escape' && this.dialog) {
      // Clear first, then close (the dialog's own Escape)
      if (this.input.value) {
        event.preventDefault();
        this.clearField();
      }
    } else if (event.key === 'Escape') {
      if (open) {
        event.preventDefault();
        this.close();
      } else if (this.panel && !this.panel.hidden) {
        event.preventDefault();
        this.setOpen(false, true);
      } else if (this.input.value) {
        this.input.value = '';
        this.schedule();
      }
    }
  }

  navigate(url) {
    if (url) {
      location.assign(url);
    }
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('fct-search')) {
  customElements.define('fct-search', FctSearch);
}
