// The agent catalog (components.md / components.json beside the build-store skill) is generated from
// the source and must match it: run `node cli/catalog.mjs` after changing a component, an element or a token.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { buildCatalog, renderMarkdown, CATALOG_DIR } from '../cli/catalog.mjs';

const catalog = buildCatalog();
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('the committed catalog matches the source (run node cli/catalog.mjs)', () => {
  assert.equal(readFileSync(join(CATALOG_DIR, 'components.md'), 'utf8'), renderMarkdown(catalog));
  assert.deepEqual(JSON.parse(readFileSync(join(CATALOG_DIR, 'components.json'), 'utf8')), catalog);
});

test('every exported component is in it, with its import path', () => {
  const exported = Object.keys(pkg.exports).filter((key) => key.endsWith('.astro')).map((key) => key.slice(2, -6)).sort();
  assert.deepEqual(catalog.components.map((component) => component.name), exported);
  for (const component of catalog.components) assert.equal(component.import, `@fluent-cart/astro/${component.name}.astro`);
});

test('props carry type, default and note; slots and parts are listed', () => {
  const by = Object.fromEntries(catalog.components.map((component) => [component.name, component]));
  const prop = (component, name) => by[component].props.find((item) => item.name === name);
  assert.deepEqual(prop('CheckoutForm', 'backUrl'), { name: 'backUrl', optional: true, type: 'string', doc: 'split: the "Back to store" link', default: "'/'" });
  assert.equal(prop('ProductCard', 'variant').type, "'standard' | 'minimal' | 'overlay' | 'horizontal' | 'compact' | 'editorial' | 'bordered'");
  assert.equal(prop('Account', 'section').optional, false);
  assert.match(prop('Image', 'image').type, /^\{ url: string; alt: string;.*sizes: \{ url: string; width: number \}\[\]; \}$/);
  assert.deepEqual(by.ProductInfo.slots, ['default']);
  assert.deepEqual(by.Hero.slots, ['media']);
  assert.ok(by.Banner.parts.includes('title'));
});

test('every element file that defines <fct-*> tags is listed, and every token', () => {
  const tags = catalog.elements.flatMap((element) => element.tags);
  for (const tag of ['fct-cart', 'fct-checkout', 'fct-account-orders', 'fct-customer-menu', 'fct-search', 'fct-sign-in', 'fct-receipt']) {
    assert.ok(tags.includes(tag), tag);
  }
  const css = readFileSync(new URL('../../elements/src/theme.css', import.meta.url), 'utf8');
  for (const token of ['--fct-accent', '--fct-surface', '--fct-sale', '--fct-section-gap']) {
    assert.ok(css.includes(token + ':') && catalog.tokens.includes(token), token);
  }
});

test('the catalog files ship with the guide in the fluent-cart package, and init copies them (skills folder)', () => {
  // Moved on purpose in 0.2.0: the guide and the command are in the fluent-cart package, not in the kit
  const cli = JSON.parse(readFileSync(new URL('../../fluent-cart/package.json', import.meta.url), 'utf8'));
  assert.ok(cli.files.includes('agents'));
  assert.deepEqual(readdirSync(CATALOG_DIR).sort(), ['SKILL.md', 'components.json', 'components.md']);
});
