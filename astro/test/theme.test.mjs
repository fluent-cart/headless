// theme.css: zero-specificity rules and a full dark palette
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../elements/src/theme.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Every style rule's selector list, with @media and @keyframes unwrapped or skipped */
function selectors(source) {
  const found = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let match;
  while ((match = re.exec(source))) {
    const prelude = match[1].trim().replace(/^@media[^{]*\{\s*/, '');
    // A keyframe step: from, to, 50%
    if (/^(from|to|[\d.]+%)$/.test(prelude) || prelude.startsWith('@')) {
      continue;
    }
    found.push(prelude);
  }
  return found;
}

/** Split a selector list at its top-level commas, not those inside :where() or :has() */
function topLevel(list) {
  const parts = [];
  let depth = 0;
  let start = 0;
  [...list].forEach((char, at) => {
    depth += char === '(' ? 1 : char === ')' ? -1 : 0;
    if (char === ',' && depth === 0) {
      parts.push(list.slice(start, at));
      start = at + 1;
    }
  });
  return [...parts, list.slice(start)];
}

const tokens = (block) => Object.fromEntries([...block.matchAll(/(--fct-[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const block = (selector) => {
  const at = css.indexOf(selector + ' {');
  assert.ok(at >= 0, `missing ${selector}`);
  return css.slice(at, css.indexOf('}', at));
};

test('every rule sits in :where(), so a site rule always wins', () => {
  const list = selectors(css);
  assert.ok(list.length > 40);
  for (const selectorList of list) {
    for (const selector of topLevel(selectorList)) {
      // A pseudo-element cannot go inside :where(); it may follow it
      assert.match(selector.trim(), /^:where\(.*\)(::?[\w-]+(\([^)]*\))?)?$/, `not zero-specificity: ${selector.trim()}`);
    }
  }
});

test('the dark palettes set every colour token of the light palette, the same way', () => {
  const light = tokens(block(':where(:root)'));
  const media = tokens(block(":where(:root:not([data-theme='light']))"));
  const forced = tokens(block(":where(:root[data-theme='dark'])"));
  const colours = Object.keys(light).filter((name) => !['--fct-radius', '--fct-radius-lg', '--fct-font', '--fct-image-glyph', '--fct-section-gap'].includes(name));

  assert.deepEqual(Object.keys(media).sort(), colours.sort());
  assert.deepEqual(forced, media);
});

test('the design tokens are all defined', () => {
  const light = tokens(block(':where(:root)'));
  for (const name of ['accent', 'accent-contrast', 'text', 'text-muted', 'surface', 'surface-2', 'border', 'divider', 'success', 'danger', 'sale', 'radius', 'radius-lg', 'font', 'section-gap']) {
    assert.ok(light['--fct-' + name], `--fct-${name}`);
  }
});

test('the hidden attribute rule comes after every display rule', () => {
  const hidden = css.lastIndexOf("[hidden]) { display: none; }");
  const lastDisplay = css.lastIndexOf('display:', hidden - 1);
  assert.ok(hidden > 0);
  assert.equal(css.indexOf('display:', hidden + 30), -1, 'a display rule after the hidden rule would show hidden parts');
  assert.ok(lastDisplay < hidden);
});

test('a loading checkout hides its parts after every rule that displays them', () => {
  const hide = css.indexOf("[data-loading]) > [data-part='main'] > *) { display: none; }");
  assert.ok(hide > 0);
  assert.ok(hide > css.lastIndexOf('fct-checkout-payment) { display: grid'), 'The parts rule would win otherwise.');
});

test('the stylesheet parses: braces balance and never close more than they open', () => {
  let depth = 0;
  for (const char of css) {
    depth += char === '{' ? 1 : char === '}' ? -1 : 0;
    assert.ok(depth >= 0, 'A } closes nothing.');
  }
  assert.equal(depth, 0);
});

test('no !important', () => {
  assert.doesNotMatch(css, /!important/);
});
