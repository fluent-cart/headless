/*
 * Collection filters over the cards a page built: parse and write the URL state,
 * test a card, count facet options, sort, and show a page of results. No imports:
 * the collection page inlines this file right after its grid, so a filtered URL
 * is applied before the first paint. It sets globalThis.tfFilterCore.
 */
(function () {
  var SORTS = ['featured', 'newest', 'price-asc', 'price-desc', 'name'];
  var num = function (value) {
    var n = value === null || value === undefined || value === '' ? NaN : Number(value);
    return isFinite(n) && n >= 0 ? n : null;
  };

  var core = {
    PAGE: 24,
    SORTS: SORTS,

    /** The state in a query string: ?collection=a,b&available=1&sale=1&min=10&max=50&sort=price-asc */
    parse: function (search) {
      var params = new URLSearchParams(search || '');
      var sort = params.get('sort');
      return {
        collections: (params.get('collection') || '').split(',').filter(Boolean),
        available: params.get('available') === '1',
        sale: params.get('sale') === '1',
        min: num(params.get('min')),
        max: num(params.get('max')),
        sort: SORTS.indexOf(sort) >= 0 ? sort : 'featured',
      };
    },

    /** The query string for a state; defaults are left out. Other parameters (currency) are kept */
    write: function (state, search) {
      var params = new URLSearchParams(search || '');
      ['collection', 'available', 'sale', 'min', 'max', 'sort'].forEach(function (key) { params.delete(key); });
      if (state.collections.length) params.set('collection', state.collections.join(','));
      if (state.available) params.set('available', '1');
      if (state.sale) params.set('sale', '1');
      if (state.min !== null) params.set('min', String(state.min));
      if (state.max !== null) params.set('max', String(state.max));
      if (state.sort !== 'featured') params.set('sort', state.sort);
      var text = params.toString();
      return text ? '?' + text : '';
    },

    active: function (state) {
      return state.collections.length > 0 || state.available || state.sale || state.min !== null || state.max !== null;
    },

    /** Whether a card passes the state; `skip` leaves one facet out (to count its options) */
    test: function (card, state, skip) {
      var data = card.dataset;
      if (skip !== 'collection' && state.collections.length) {
        var own = (data.collections || '').split(' ');
        if (!state.collections.some(function (slug) { return own.indexOf(slug) >= 0; })) return false;
      }
      if (skip !== 'available' && state.available && data.available !== '1') return false;
      if (skip !== 'sale' && state.sale && data.sale !== '1') return false;
      // A price range overlaps the filter: a product from $20 to $40 is in "$30 to $50"
      var low = Number(data.price);
      var high = Number(data.priceMax || data.price);
      if (state.min !== null && !(high >= state.min)) return false;
      if (state.max !== null && !(low <= state.max)) return false;
      return true;
    },

    compare: function (sort) {
      var by = {
        featured: function (a, b) { return Number(a.dataset.position) - Number(b.dataset.position); },
        newest: function (a, b) { return (b.dataset.created || '').localeCompare(a.dataset.created || ''); },
        'price-asc': function (a, b) { return Number(a.dataset.price) - Number(b.dataset.price); },
        'price-desc': function (a, b) { return Number(b.dataset.priceMax || b.dataset.price) - Number(a.dataset.priceMax || a.dataset.price); },
        name: function (a, b) { return (a.dataset.title || '').localeCompare(b.dataset.title || ''); },
      };
      return by[sort] || by.featured;
    },

    /**
     * Show the cards that pass, sorted, the first `limit` of them. Returns the
     * total and, per facet option, how many cards would show with it.
     */
    apply: function (list, state, limit) {
      var items = Array.prototype.slice.call(list.querySelectorAll(':scope > [data-part="item"]'));
      var card = function (item) { return item.querySelector('[data-tf-card]'); };
      var passing = items.filter(function (item) { return core.test(card(item), state); });
      var order = core.compare(state.sort);
      passing.sort(function (a, b) { return order(card(a), card(b)); });
      var shown = Math.max(limit || core.PAGE, 1);
      items.forEach(function (item) { item.hidden = true; });
      passing.forEach(function (item, index) {
        list.insertBefore(item, list.querySelector(':scope > [data-part="empty"]'));
        item.hidden = index >= shown;
      });
      var empty = list.querySelector(':scope > [data-part="empty"]');
      if (empty) empty.hidden = passing.length > 0;

      var counts = { collection: {}, available: 0, sale: 0 };
      items.forEach(function (item) {
        var c = card(item);
        if (core.test(c, state, 'collection')) {
          (c.dataset.collections || '').split(' ').filter(Boolean).forEach(function (slug) {
            counts.collection[slug] = (counts.collection[slug] || 0) + 1;
          });
        }
        if (c.dataset.available === '1' && core.test(c, state, 'available')) counts.available += 1;
        if (c.dataset.sale === '1' && core.test(c, state, 'sale')) counts.sale += 1;
      });
      return { total: passing.length, shown: Math.min(shown, passing.length), counts: counts };
    },
  };

  globalThis.tfFilterCore = core;
})();
