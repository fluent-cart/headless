/** localStorage key: the products this browser viewed, newest first */
export const RECENT = 'tf_recent';
const MAX = 8;

const read = (storage) => {
  try {
    const list = JSON.parse(storage.getItem(RECENT) || '[]');
    return Array.isArray(list) ? list : [];
  } catch (error) {
    return [];
  }
};

/** Remember a viewed product: { slug, title, image, price } (the price as shown, from the build) */
export function rememberProduct(item, storage = localStorage) {
  if (!item || !item.slug) return;
  const list = [item, ...read(storage).filter((other) => other.slug !== item.slug)].slice(0, MAX);
  try {
    storage.setItem(RECENT, JSON.stringify(list));
  } catch (error) {
    // Storage off: nothing remembered
  }
}

/**
 * Fill a "Recently viewed" section from storage, leaving out `exceptSlug`.
 * The section stays hidden when there is nothing to show.
 */
export function renderRecent(section, exceptSlug = null, storage = localStorage, doc = document) {
  const list = section.querySelector('[data-part="list"]');
  const items = read(storage).filter((item) => item.slug !== exceptSlug).slice(0, Number(section.getAttribute('data-limit') || 4));
  if (!list || !items.length) {
    section.hidden = true;
    return 0;
  }
  list.replaceChildren(...items.map((item) => {
    const li = doc.createElement('li');
    const link = doc.createElement('a');
    link.href = `/products/${encodeURIComponent(item.slug)}`;
    link.className = 'tf-recent-item';
    const media = doc.createElement('span');
    media.className = 'tf-recent-media tf-media';
    if (item.image) {
      const image = doc.createElement('img');
      image.src = item.image;
      image.alt = '';
      image.loading = 'lazy';
      image.width = 300;
      image.height = 300;
      media.append(image);
    }
    const title = doc.createElement('span');
    title.className = 'tf-recent-title';
    title.textContent = item.title;
    const price = doc.createElement('span');
    price.className = 'tf-recent-price';
    price.textContent = item.price || '';
    link.append(media, title, price);
    li.append(link);
    return li;
  }));
  section.hidden = false;
  return items.length;
}
