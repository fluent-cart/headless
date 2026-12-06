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
 */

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
    this.active = -1;
    this.query = '';

    this.input.addEventListener('input', () => this.schedule());
    this.input.addEventListener('keydown', (event) => this.onKey(event));
    // Keep focus in the input while an option is clicked
    this.list.addEventListener('mousedown', (event) => event.preventDefault());
    this.list.addEventListener('click', (event) => {
      const option = event.target instanceof Element ? event.target.closest('[role="option"]') : null;
      if (option) {
        this.navigate(option.getAttribute('data-href'));
      }
    });
    this.addEventListener('focusout', (event) => {
      if (!event.relatedTarget || !this.contains(event.relatedTarget)) {
        this.close();
      }
    });
    if (this.toggle && this.panel) {
      this.toggle.addEventListener('click', () => this.setOpen(this.panel.hidden));
      this.querySelector('[data-part="close"]')?.addEventListener('click', () => this.setOpen(false, true));
      this.outside = (event) => {
        if (!this.panel.hidden && event.target instanceof Element && !this.contains(event.target)) {
          this.setOpen(false);
        }
      };
      document.addEventListener('click', this.outside);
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

  /** The options: one per product, then "See all results"; null products means the search failed */
  render(query, products) {
    const options = [];
    (products || []).forEach((product, index) => {
      const image = product.images && product.images[0];
      options.push(
        el(
          'li',
          { role: 'option', id: `${this.uid}-opt-${index}`, 'aria-selected': 'false', 'data-href': this.productUrl(product), 'data-part': 'option' },
          image ? el('img', { src: thumbnail(image), alt: '', width: 48, height: 48, loading: 'lazy', 'data-part': 'thumb' }) : el('span', { 'data-part': 'thumb', 'aria-hidden': 'true' }),
          el('span', { 'data-part': 'title' }, product.title),
          el('span', { 'data-part': 'price' }, priceText(product)),
        ),
      );
    });
    if (products && products.length) {
      options.push(el('li', { role: 'option', id: `${this.uid}-opt-all`, 'aria-selected': 'false', 'data-href': this.allResultsUrl(query), 'data-part': 'all' }, `See all results for “${query}”`));
    }
    this.list.replaceChildren(...options);
    this.active = -1;
    this.input.removeAttribute('aria-activedescendant');
    const message = products === null ? 'Search is not available right now.' : products.length ? `${products.length} ${products.length === 1 ? 'product' : 'products'} found.` : `No products match “${query}”.`;
    if (this.status) {
      // Read out in every case; shown only when there is no list to show
      this.status.textContent = message;
      this.status.toggleAttribute('data-quiet', options.length > 0);
    }
    this.list.hidden = options.length === 0;
    this.input.setAttribute('aria-expanded', options.length ? 'true' : 'false');
    this.setAttribute('data-open', '');
  }

  close() {
    this.list.hidden = true;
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
        this.navigate(option.getAttribute('data-href'));
      }
      // Otherwise the form submits to the search page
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
