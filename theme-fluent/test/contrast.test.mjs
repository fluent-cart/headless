// WCAG text contrast for every preset: each text colour on the surfaces it sits on, at least 4.5:1
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const tokens = (file) => Object.fromEntries([...readFileSync(new URL(`../src/styles/presets/${file}.css`, import.meta.url), 'utf8').matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const plain = tokens('plain');
const PRESETS = { plain, bold: { ...plain, ...tokens('bold') }, luxe: { ...plain, ...tokens('luxe') } };

const hex = (value) => {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
  if (!m) return null;
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
};
const luminance = (rgb) => {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const ratio = (a, b) => {
  const [la, lb] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (la + 0.05) / (lb + 0.05);
};
const resolve = (preset, value) => {
  const ref = /^var\((--[\w-]+)(?:,[^)]*)?\)$/.exec(value);
  return ref ? resolve(preset, preset[ref[1]]) : value;
};

// [text token, background token, where it is used]
const PAIRS = [
  ['--fct-text', '--fct-surface', 'body text'],
  ['--fct-text-muted', '--fct-surface', 'secondary text'],
  ['--fct-text-muted', '--fct-surface-2', 'secondary text on panels'],
  ['--fct-text', '--fct-surface-2', 'text on panels'],
  ['--fct-accent-contrast', '--fct-accent', 'buttons, the countdown band'],
  ['--fct-accent', '--fct-surface', 'quiet buttons, links in the accent'],
  ['--tf-announce-fg', '--tf-announce-bg', 'the announcement bar'],
  ['--fct-sale', '--fct-surface', 'sale prices'],
  ['#ffffff', '--fct-sale', 'the Sale badge'],
];

for (const [name, preset] of Object.entries(PRESETS)) {
  test(`${name}: every text colour reaches 4.5:1 on its background`, () => {
    const failures = [];
    for (const [fg, bg, use] of PAIRS) {
      const a = hex(fg.startsWith('#') ? fg : resolve(preset, preset[fg]));
      const b = hex(bg.startsWith('#') ? bg : resolve(preset, preset[bg]));
      assert.ok(a && b, `${fg} on ${bg} must resolve to hex colours`);
      const r = ratio(a, b);
      if (r < 4.5) failures.push(`${use}: ${fg} on ${bg} is ${r.toFixed(2)}:1`);
    }
    assert.deepEqual(failures, []);
  });
}
