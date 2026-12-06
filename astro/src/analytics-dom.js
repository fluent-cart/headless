/**
 * Analytics for the build-time components (ProductGrid, FeaturedProducts,
 * ProductCard, ProductInfo): they carry their GA4 data in the HTML, and this
 * script sends view_item_list (once per list, when it comes on screen),
 * select_item (a card link click) and view_item (a product page).
 */
import { track } from './analytics.js';

const read = (node, name) => {
  try {
    return JSON.parse(node.getAttribute(name) || 'null');
  } catch (error) {
    return null;
  }
};

/** The cards a list shows now: a page that filters cards hides some */
function listItems(list) {
  const id = list.getAttribute('data-fct-list-id') || undefined;
  const name = list.getAttribute('data-fct-list-name') || undefined;
  return [...list.querySelectorAll('[data-fct-item]')]
    .filter((card) => !card.closest('[hidden]'))
    .map((card, index) => ({ ...read(card, 'data-fct-item'), index, item_list_id: id, item_list_name: name }));
}

function listPayload(list, items) {
  return {
    item_list_id: list.getAttribute('data-fct-list-id') || undefined,
    item_list_name: list.getAttribute('data-fct-list-name') || undefined,
    items,
  };
}

/**
 * view_item_list for the cards a list shows now. For a page that fills or
 * filters a list after load (search results): call it after each change.
 */
export function trackListView(list) {
  const items = listItems(list);
  if (items.length) {
    track('view_item_list', listPayload(list, items));
  }
}

export function startAnalytics(root = document) {
  if (root.fctAnalyticsStarted) {
    return;
  }
  root.fctAnalyticsStarted = true;

  const lists = [...root.querySelectorAll('[data-fct-list-id]')];
  const viewList = (list) => {
    // A page still filling the list (data-fct-list-pending) calls trackListView() itself
    if (list.fctListSeen || list.hasAttribute('data-fct-list-pending')) {
      return;
    }
    list.fctListSeen = true;
    const items = listItems(list);
    if (items.length) {
      track('view_item_list', listPayload(list, items));
    }
  };
  if (typeof IntersectionObserver === 'undefined') {
    lists.forEach(viewList);
  } else {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          observer.unobserve(entry.target);
          viewList(entry.target);
        }
      }
    });
    lists.forEach((list) => observer.observe(list));
  }

  root.addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
    const card = link && link.closest('[data-fct-item]');
    if (!card) {
      return;
    }
    const list = card.closest('[data-fct-list-id]');
    const own = read(card, 'data-fct-item');
    if (!own) {
      return;
    }
    // In a list: with its place in the list and the list's name
    const item = (list && listItems(list).find((entry) => entry.item_id === own.item_id)) || own;
    track('select_item', list ? listPayload(list, [item]) : { items: [item] });
  });

  root.querySelectorAll('[data-fct-view-item]').forEach((node) => {
    const payload = read(node, 'data-fct-view-item');
    if (payload) {
      track('view_item', payload);
    }
  });
}

if (typeof document !== 'undefined') {
  startAnalytics();
}
