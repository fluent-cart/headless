// <fct-customer-menu> on its own: a layout that shows the header menu on every page
// loads only the menu, not the sign-in form and its analytics.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { installDom } from './dom.mjs';

installDom();
const { $customer } = await import('../../elements/src/stores/customer.js');
await import('../../elements/src/elements/customer-menu.js');

test('the customer menu defines itself without the sign-in form', () => {
  assert.ok(customElements.get('fct-customer-menu'));
  assert.equal(customElements.get('fct-sign-in'), undefined);
});

test('the customer menu module imports no sign-in or analytics code', () => {
  const source = readFileSync(new URL('../../elements/src/elements/customer-menu.js', import.meta.url), 'utf8');
  const imports = [...source.matchAll(/from\s+['"]([^'"]+)['"]|import\s+['"]([^'"]+)['"]/g)].map((match) => match[1] || match[2]);
  assert.deepEqual(imports, ['../stores/customer.js']);
});

test('sign-in.js still defines the customer menu (pages that import only sign-in keep it)', () => {
  const source = readFileSync(new URL('../../elements/src/elements/sign-in.js', import.meta.url), 'utf8');
  assert.match(source, /import ['"]\.\/customer-menu\.js['"]/);
});

test('signed out it links to sign-in; signed in it greets and offers sign out', () => {
  document.body.innerHTML = '<fct-customer-menu sign-in-url="/login"></fct-customer-menu>';
  const menu = document.querySelector('fct-customer-menu');
  $customer.set(null);
  assert.equal(menu.querySelector('a').getAttribute('href'), '/login');
  $customer.set({ email: 'ada@example.test', first_name: 'Ada' });
  assert.match(menu.textContent, /Hi Ada/);
  assert.equal(menu.querySelector('button').textContent, 'Sign out');
  menu.remove();
});
