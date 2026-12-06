// The account's actions that run only after a click: the address form, the
// Stripe card update and a license's sites. They load on first use, so the
// account pages carry less script up front.
import { getClient } from '../client.js';
import { el, errorText, licenseLine, date, words } from './account.js';

const ADDRESS_FIELDS = [
  ['name', 'Full name', 'name'],
  ['email', 'Email', 'email'],
  ['phone', 'Phone', 'tel'],
  ['address_1', 'Street address', 'address-line1'],
  ['address_2', 'Apartment, suite (optional)', 'address-line2'],
  ['city', 'City', 'address-level2'],
  ['state', 'State / region', 'address-level1'],
  ['postcode', 'Postcode', 'postal-code'],
  ['label', 'Label (optional), e.g. Home', 'off'],
];

/** The address form, for a new address (null) or an existing one. */
export function editAddress(host, address) {
  const values = address || { type: 'billing', country: '' };
  const status = el('p', { role: 'status', 'aria-live': 'polite', class: 'fct-error' });
  const controls = {};
  const rows = [];

  if (!address) {
    controls.type = el('select', { id: 'fct-address-type', name: 'type' }, el('option', { value: 'billing' }, 'Billing address'), el('option', { value: 'shipping' }, 'Shipping address'));
    rows.push(el('label', { for: 'fct-address-type' }, 'Type'), controls.type);
  }
  for (const [key, text, autocomplete] of ADDRESS_FIELDS) {
    controls[key] = el('input', { id: 'fct-address-' + key, name: key, autocomplete, value: values[key] || '', required: ['name', 'postcode'].includes(key) });
    rows.push(el('label', { for: 'fct-address-' + key }, text), controls[key]);
  }

  // Company, VAT and registration: billing only, as the store's Checkout Fields set them
  const business = {};
  const businessBox = el('div', { class: 'fct-business-fields' });
  for (const field of host.businessFields) {
    business[field.key] = el('input', { id: 'fct-address-' + field.key, name: field.key, value: values[field.key] || '', required: field.required });
    businessBox.append(el('label', { for: 'fct-address-' + field.key }, field.label), business[field.key]);
  }
  const isBilling = () => (address ? address.type : controls.type.value) === 'billing';
  const showBusiness = () => {
    businessBox.hidden = !isBilling();
    // A hidden required input would block the form
    Object.values(business).forEach((input) => (input.disabled = !isBilling()));
  };
  if (controls.type) {
    controls.type.addEventListener('change', showBusiness);
  }
  showBusiness();
  controls.country = el(
    'select',
    { id: 'fct-address-country', name: 'country', autocomplete: 'country', required: true },
    el('option', { value: '' }, 'Choose a country'),
    ...host.countries.map((country) => el('option', { value: country.code, selected: country.code === values.country }, country.name)),
  );
  rows.push(el('label', { for: 'fct-address-country' }, 'Country'), controls.country);

  const form = el(
    'form',
    {
      class: 'fct-account-form fct-account-card',
      onsubmit: (event) => {
        event.preventDefault();
        const sent = isBilling() ? { ...controls, ...business } : controls;
        const input = Object.fromEntries(Object.entries(sent).map(([key, control]) => [key, control.value.trim()]));
        host.change(status, () => (address ? host.account.addresses.update(address.id, input) : host.account.addresses.create(input)));
      },
    },
    el('h3', { 'data-part': 'card-title' }, address ? 'Edit address' : 'New address'),
    ...rows,
    businessBox,
    el('p', { 'data-part': 'form-actions' }, el('button', { type: 'submit' }, address ? 'Save address' : 'Add address'), el('button', { type: 'button', class: 'fct-link-button', onclick: () => host.formSlot.replaceChildren() }, 'Cancel')),
    status,
  );
  host.formSlot.replaceChildren(form);
  (controls.type || controls.name).focus();
}

/** Stripe card fields in place; Stripe.js loads only now. */
export async function updateCard(host, subscription, button, status) {
  button.disabled = true;
  status.textContent = '';
  try {
    const { gateways } = await getClient().store.info();
    const stripe = gateways.find((gateway) => gateway.slug === 'stripe');
    if (!stripe || !stripe.client.publishable_key) {
      throw new Error('Card payments are not available right now.');
    }
    const { mountStripeCardUpdate } = await import('@fluent-cart/storefront/stripe');
    const holder = el('div');
    // Off until the card fields are in: a submit before that has nothing to save
    const save = el('button', { type: 'submit', disabled: true }, 'Save card');
    let update = null;
    const form = el(
      'form',
      {
        onsubmit: async (event) => {
          event.preventDefault();
          if (!update) {
            return;
          }
          save.disabled = true;
          status.textContent = '';
          let result;
          try {
            result = await update.save();
          } catch (error) {
            result = { ok: false, message: errorText(error) };
          }
          save.disabled = false;
          if (result.ok) {
            update.destroy();
            host.render(result.subscription);
          } else {
            status.textContent = result.message;
          }
        },
      },
      holder,
      save,
    );
    host.cardSlot.replaceChildren(form);
    try {
      update = await mountStripeCardUpdate(holder, { publishableKey: stripe.client.publishable_key, account: host.account, subscription });
    } catch (error) {
      host.cardSlot.replaceChildren();
      throw error;
    }
    save.disabled = false;
  } catch (error) {
    status.textContent = errorText(error);
    button.disabled = false;
  }
}

export async function toggleSites(host, key, toggle, sites, status, line, meter) {
  if (toggle.getAttribute('aria-expanded') === 'true') {
    toggle.setAttribute('aria-expanded', 'false');
    toggle.textContent = 'Show sites';
    sites.replaceChildren();
    return;
  }
  status.textContent = '';
  try {
    const { license } = await host.account.licenses.get(key);
    toggle.setAttribute('aria-expanded', 'true');
    toggle.textContent = 'Hide sites';
    renderSites(host, license, sites, status, line, meter);
  } catch (error) {
    status.textContent = errorText(error);
  }
}

export function renderSites(host, license, sites, status, line, meter) {
  if (!license.activations.length) {
    sites.replaceChildren(el('p', {}, 'No site uses this license.'));
    return;
  }
  sites.replaceChildren(
    el(
      'ul',
      {},
      ...license.activations.map((site) =>
        el(
          'li',
          {},
          el('span', {}, el('strong', {}, `${site.site_url}${site.is_local ? ' (local)' : ''}`), site.activated_at ? el('small', {}, ` · since ${date(site.activated_at)}`) : null),
          el(
            'button',
            {
              type: 'button',
              class: 'fct-link-button',
              'aria-label': `Deactivate ${site.site_url}`,
              onclick: async (event) => {
                const button = event.currentTarget;
                if (!confirm(`Deactivate ${site.site_url}? The site stops getting updates.`)) {
                  return;
                }
                button.disabled = true;
                status.textContent = '';
                try {
                  const { license: changed } = await host.account.licenses.deactivateSite(license.license_key, site.site_url);
                  renderSites(host, changed, sites, status, line, meter);
                  line.textContent = licenseLine(changed);
                  if (meter) {
                    host.renderMeter(meter, changed);
                  }
                  status.textContent = `${site.site_url} is deactivated.`;
                } catch (error) {
                  status.textContent = errorText(error);
                  button.disabled = false;
                }
              },
            },
            'Deactivate',
          ),
        ),
      ),
    ),
  );
}
