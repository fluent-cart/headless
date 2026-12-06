/** localStorage key of the shopper's currency */
export const CURRENCY = 'tf_currency';

/**
 * The currency selector: shown only when the store has several currencies. A
 * choice is kept and sent as ?currency=, which the store API converts prices to.
 */
export function startCurrency(select, win = window) {
  if (!select || select.tfStarted) {
    return;
  }
  select.tfStarted = true;
  const url = new URL(win.location.href);
  let chosen = url.searchParams.get('currency');
  try {
    chosen = chosen || win.localStorage.getItem(CURRENCY);
  } catch (error) {
    // Storage off
  }
  if (chosen && [...select.options].some((option) => option.value === chosen)) {
    // The option, not select.value: the same in every browser, and before any choice
    [...select.options].forEach((option) => option.toggleAttribute('selected', option.value === chosen));
  }
  select.addEventListener('change', () => {
    try {
      win.localStorage.setItem(CURRENCY, select.value);
    } catch (error) {
      // Storage off: the URL still carries it
    }
    const next = new URL(win.location.href);
    next.searchParams.set('currency', select.value);
    win.location.assign(next.toString());
  });
}
