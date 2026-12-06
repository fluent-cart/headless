/**
 * The search page: show the built cards the API returns for ?q=, in its order.
 * The grid stays pending (no cards, no view_item_list) until the answer is in.
 */
export async function showSearchResults(doc, search, listProducts, trackListView = () => {}) {
  const root = doc.querySelector('[data-tf-search-page]');
  const grid = doc.getElementById('tf-search-results');
  if (!root || !grid) return null;
  const status = root.querySelector('[data-part="results-status"]');
  const title = root.querySelector('[data-part="title"]');
  const empty = grid.querySelector('[data-part="empty"]');
  const query = (new URLSearchParams(search).get('q') || '').trim();
  const field = root.querySelector('input[name="q"]');
  if (field) field.value = query;
  if (query.length < 2) return null;
  title.textContent = `Results for “${query}”`;
  doc.title = `Search: ${query}`;
  status.textContent = 'Searching…';
  const cards = new Map([...grid.querySelectorAll(':scope > [data-part="item"]')].map((item) => [item.querySelector('[data-tf-card]').getAttribute('data-product-id'), item]));
  try {
    const page = await listProducts(query);
    const found = page.products.map((product) => cards.get(String(product.id))).filter(Boolean);
    cards.forEach((item) => (item.hidden = true));
    found.forEach((item) => {
      grid.insertBefore(item, empty);
      item.hidden = false;
    });
    grid.removeAttribute('data-fct-list-pending');
    if (empty) empty.hidden = found.length > 0;
    status.textContent = `${found.length} ${found.length === 1 ? 'product' : 'products'}`;
    trackListView(grid);
    return found.length;
  } catch (error) {
    status.textContent = 'Search is not available right now. Please try again.';
    return null;
  }
}
