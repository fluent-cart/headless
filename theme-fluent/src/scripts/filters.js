/**
 * The collection page's filter and sort controls, on the cards the page built:
 * every change re-applies tfFilterCore (inlined after the grid), writes the state
 * to the URL (replaceState), and updates the counts, the result line and the
 * removable chips. Below 861px the filters live in a modal drawer.
 */
export function startFilters(root, win = window) {
  const core = win.tfFilterCore || globalThis.tfFilterCore;
  const list = root.querySelector('[data-tf-results]');
  const form = root.querySelector('[data-tf-filters]');
  if (!core || !list || !form || root.tfStarted) {
    return null;
  }
  root.tfStarted = true;
  const sort = root.querySelector('[data-tf-sort]');
  const status = root.querySelector('[data-tf-count]');
  const more = root.querySelector('[data-tf-more]');
  const chips = root.querySelector('[data-tf-chips]');
  const drawer = root.querySelector('[data-tf-filter-drawer]');
  const opener = root.querySelector('[data-tf-filter-open]');
  const labels = {};
  form.querySelectorAll('input[name="collection"]').forEach((input) => (labels[input.value] = input.getAttribute('data-label')));
  let state = core.parse(win.location.search);
  let limit = core.PAGE;

  const fill = () => {
    form.querySelectorAll('input[name="collection"]').forEach((input) => (input.checked = state.collections.includes(input.value)));
    const set = (name, value) => {
      const input = form.querySelector(`[name="${name}"]`);
      if (input) {
        if (input.type === 'checkbox') input.checked = value; else input.value = value ?? '';
      }
    };
    set('available', state.available);
    set('sale', state.sale);
    set('min', state.min);
    set('max', state.max);
    if (sort) {
      [...sort.options].forEach((option) => option.toggleAttribute('selected', option.value === state.sort));
    }
  };

  const render = (push) => {
    const result = core.apply(list, state, limit);
    form.querySelectorAll('[data-count-for]').forEach((node) => {
      const [facet, value] = node.getAttribute('data-count-for').split(':');
      const n = facet === 'collection' ? result.counts.collection[value] || 0 : result.counts[facet] || 0;
      node.textContent = String(n);
      const input = node.closest('label')?.querySelector('input');
      if (input) input.disabled = n === 0 && !input.checked;
    });
    if (status) {
      status.textContent = result.total === result.shown ? `${result.total} ${result.total === 1 ? 'product' : 'products'}` : `Showing ${result.shown} of ${result.total} products`;
    }
    root.querySelectorAll('[data-tf-show-count]').forEach((node) => (node.textContent = `Show ${result.total} ${result.total === 1 ? 'product' : 'products'}`));
    if (more) more.hidden = result.shown >= result.total;
    renderChips();
    if (push) {
      win.history.replaceState(null, '', win.location.pathname + core.write(state, win.location.search) + win.location.hash);
    }
    return result;
  };

  const chip = (label, clear) => {
    const button = win.document.createElement('button');
    button.type = 'button';
    button.className = 'tf-chip-remove';
    button.setAttribute('aria-label', `Remove filter: ${label}`);
    button.textContent = `${label} ×`;
    button.addEventListener('click', () => {
      clear();
      limit = core.PAGE;
      fill();
      render(true);
    });
    return button;
  };
  const renderChips = () => {
    if (!chips) return;
    const items = [];
    state.collections.forEach((slug) => items.push(chip(labels[slug] || slug, () => (state.collections = state.collections.filter((other) => other !== slug)))));
    if (state.available) items.push(chip('In stock', () => (state.available = false)));
    if (state.sale) items.push(chip('On sale', () => (state.sale = false)));
    if (state.min !== null || state.max !== null) {
      items.push(chip(`Price ${state.min ?? 0}–${state.max ?? '∞'}`, () => { state.min = null; state.max = null; }));
    }
    if (items.length > 1) items.push(chip('Clear all', () => clearAll()));
    chips.replaceChildren(...items);
    chips.hidden = items.length === 0;
  };
  const clearAll = () => {
    state = { ...core.parse(''), sort: state.sort };
  };

  const read = () => {
    const number = (name) => {
      const value = form.querySelector(`[name="${name}"]`)?.value;
      return value === '' || value === undefined ? null : Math.max(0, Number(value));
    };
    state = {
      collections: [...form.querySelectorAll('input[name="collection"]')].filter((input) => input.checked).map((input) => input.value),
      available: !!form.querySelector('[name="available"]')?.checked,
      sale: !!form.querySelector('[name="sale"]')?.checked,
      min: number('min'),
      max: number('max'),
      sort: state.sort,
    };
  };

  form.addEventListener('change', () => {
    read();
    limit = core.PAGE;
    render(true);
  });
  form.addEventListener('submit', (event) => event.preventDefault());
  sort?.addEventListener('change', () => {
    state.sort = sort.value;
    render(true);
  });
  more?.addEventListener('click', () => {
    limit += core.PAGE;
    render(false);
  });
  root.querySelectorAll('[data-tf-clear]').forEach((button) => button.addEventListener('click', () => {
    clearAll();
    limit = core.PAGE;
    fill();
    render(true);
  }));
  if (drawer && opener) {
    opener.addEventListener('click', () => {
      drawer.showModal();
      opener.setAttribute('aria-expanded', 'true');
    });
    drawer.querySelectorAll('[data-tf-filter-close]').forEach((button) => button.addEventListener('click', () => drawer.close()));
    drawer.addEventListener('close', () => {
      opener.setAttribute('aria-expanded', 'false');
      opener.focus();
    });
  }

  fill();
  // The inline copy applied the URL before paint; this adds the counts and chips
  render(false);
  root.removeAttribute('data-tf-filtering');
  win.document.documentElement.removeAttribute('data-tf-filtered');
  return { state: () => state, render };
}
