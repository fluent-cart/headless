// The kit catalog for agents: every Astro component (import, summary, props with types, defaults and
// notes, slots, data-part names), every <fct-*> element, and the --fct-* tokens. Generated from the
// source, so it cannot drift: test/catalog.test.mjs fails when the committed copy differs.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// The sibling package in this repo's workspace (the catalog is generated here, not on a user's machine)
const ELEMENTS = join(ROOT, '..', 'elements');
// Generated here from the kit's source, shipped with the guide in the fluent-cart package (npx fluent-cart init copies it)
export const CATALOG_DIR = join(ROOT, '..', 'fluent-cart', 'agents', 'skills', 'fluent-cart-build-store');

const unique = (items) => [...new Set(items)];
/** Marks a generated file; init replaces a file that carries it. */
export const GENERATED = 'Generated from the kit source by npx fluent-cart init. Do not edit: the next init replaces it.';

/** The props block of a component as [{ name, optional, type, doc }]. */
function parseProps(source) {
  const start = source.indexOf('interface Props {');
  if (start === -1) return [];
  const props = [];
  let depth = 0;
  let doc = '';
  let current = null;
  const body = source.slice(start + 'interface Props {'.length);
  for (const raw of body.split('\n')) {
    const line = raw.trim();
    if (depth === 0 && line === '}') break;
    if (current) {
      current.type += ' ' + line;
      depth += (line.match(/[{(]/g) || []).length - (line.match(/[})]/g) || []).length;
      if (depth === 0) {
        current.type = current.type.replace(/;\s*$/, '').replace(/\s+/g, ' ');
        props.push(current);
        current = null;
      }
      continue;
    }
    const comment = /^\/\*\*\s*(.*?)\s*\*\/$/.exec(line);
    if (comment) { doc = comment[1]; continue; }
    if (line.startsWith('/**') || line.startsWith('*')) { doc += ' ' + line.replace(/^\/?\*+\/?\s?/, '').replace(/\*\/$/, ''); continue; }
    const member = /^(\[?[\w-]+(?::\s*string\])?)(\?)?:\s*(.*)$/.exec(line);
    if (!member || member[1].startsWith('[')) { doc = ''; continue; }
    const entry = { name: member[1], optional: Boolean(member[2]), type: member[3], doc: doc.trim() };
    doc = '';
    depth = (entry.type.match(/[{(]/g) || []).length - (entry.type.match(/[})]/g) || []).length;
    if (depth > 0) { current = entry; continue; }
    entry.type = entry.type.replace(/;\s*$/, '').replace(/\s+/g, ' ');
    props.push(entry);
  }
  return props;
}

/** Defaults from `const { a = 'x', b } = Astro.props;` */
function parseDefaults(source) {
  const match = /const\s*\{([\s\S]*?)\}\s*=\s*Astro\.props/.exec(source);
  const defaults = {};
  if (!match) return defaults;
  let depth = 0;
  let part = '';
  const parts = [];
  for (const char of match[1]) {
    if ('{[('.includes(char)) depth += 1;
    if ('}])'.includes(char)) depth -= 1;
    if (char === ',' && depth === 0) { parts.push(part); part = ''; } else part += char;
  }
  parts.push(part);
  for (const item of parts) {
    const assigned = /^\s*(\w+)(?:\s*:\s*\w+)?\s*=\s*([\s\S]+?)\s*$/.exec(item);
    if (assigned) defaults[assigned[1]] = assigned[2].replace(/\s+/g, ' ');
  }
  return defaults;
}

/** The first paragraph of the component's header comment. */
function summary(source) {
  const match = /^---\s*\n\/\*\*([\s\S]*?)\*\//.exec(source);
  if (!match) return '';
  const lines = match[1].split('\n').map((line) => line.replace(/^\s*\*\s?/, ''));
  const first = [];
  for (const line of lines) {
    if (!line.trim()) { if (first.length) break; continue; }
    if (/^\s{2,}</.test(line)) break;
    first.push(line.trim());
  }
  return first.join(' ');
}

export function buildCatalog() {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  // Every exported component, wherever its file lives (Money.astro is in src/)
  const components = Object.entries(pkg.exports).filter(([key]) => key.endsWith('.astro')).sort(([a], [b]) => a.localeCompare(b)).map(([key, path]) => {
    const file = key.slice(2);
    const source = readFileSync(join(ROOT, path), 'utf8');
    const defaults = parseDefaults(source);
    const name = basename(file, '.astro');
    return {
      name,
      import: `@fluent-cart/astro/${file}`,
      summary: summary(source),
      props: parseProps(source).map((prop) => ({ ...prop, default: defaults[prop.name] ?? null })),
      slots: unique([...source.matchAll(/<slot(?:\s+name="([\w-]+)")?/g)].map((match) => match[1] || 'default')),
      parts: unique([...source.matchAll(/data-part[=:]\s*["']([\w-]+)["']/g)].map((match) => match[1])).sort(),
    };
  });

  // The elements and the tokens live in @fluent-cart/elements (the kit re-exports its paths)
  const elementsDir = join(ELEMENTS, 'src', 'elements');
  const elements = [];
  for (const file of readdirSync(elementsDir).filter((name) => name.endsWith('.js')).sort()) {
    const source = readFileSync(join(elementsDir, file), 'utf8');
    const subpath = file === 'index.js' ? '@fluent-cart/elements' : `@fluent-cart/elements/${basename(file, '.js')}`;
    // customElements.define('fct-x', …), or a { 'fct-x': Class } table defined in a loop
    const tags = unique([...source.matchAll(/customElements\.define\(\s*'(fct-[\w-]+)'|^\s*'(fct-[\w-]+)':\s*Fct\w+,?$/gm)].map((match) => match[1] || match[2]));
    if (!tags.length) continue;
    elements.push({
      import: pkg.exports['./' + subpath.replace('@fluent-cart/astro/', '')] || file === 'index.js' ? subpath : null,
      file: `elements/src/elements/${file}`,
      tags,
      // Attributes the elements read; aria-*, for, value and data-focus are read from inner nodes
      attributes: unique([...source.matchAll(/getAttribute\('([\w-]+)'\)/g)].map((match) => match[1]))
        .filter((name) => !/^(aria-|for$|value$|data-focus$)/.test(name)).sort(),
      events: unique([...source.matchAll(/new CustomEvent\('([\w:-]+)'/g)].map((match) => match[1])).sort(),
    });
  }

  const css = readFileSync(join(ELEMENTS, 'src', 'theme.css'), 'utf8');
  const tokens = unique([...css.matchAll(/(--fct-[\w-]+)\s*:/g)].map((match) => match[1])).sort();
  return { $comment: GENERATED, version: pkg.version, components, elements, tokens };
}

const cell = (text) => String(text ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');

export function renderMarkdown(catalog) {
  const out = [
    `# @fluent-cart/astro ${catalog.version}: components, elements and tokens`,
    '',
    `<!-- ${GENERATED} -->`,
    '',
    'Every component\'s import, props (type, default, note), slots and `data-part` names; every `<fct-*>` element; every token. The same data as JSON: `components.json`. What each variant looks like: the kit README ("Design variants").',
    '',
    '## Components',
    '',
  ];
  for (const component of catalog.components) {
    out.push(`### ${component.name}`, '', `\`import ${component.name} from '${component.import}';\``, '');
    if (component.summary) out.push(component.summary, '');
    if (component.props.length) {
      out.push('| Prop | Type | Default | Note |', '|---|---|---|---|');
      for (const prop of component.props) {
        out.push(`| \`${prop.name}\`${prop.optional ? '' : ' (required)'} | \`${cell(prop.type)}\` | ${prop.default ? `\`${cell(prop.default)}\`` : ''} | ${cell(prop.doc)} |`);
      }
      out.push('');
    }
    if (component.slots.length) out.push(`Slots: ${component.slots.map((slot) => `\`${slot}\``).join(', ')}.`, '');
    if (component.parts.length) out.push(`Parts (\`data-part\`): ${component.parts.map((part) => `\`${part}\``).join(', ')}.`, '');
  }
  out.push('## Elements (browser)', '', '| Tags | Import | Attributes read | Events |', '|---|---|---|---|');
  for (const element of catalog.elements) {
    out.push(`| ${element.tags.map((tag) => `\`<${tag}>\``).join(' ')} | ${element.import ? `\`${element.import}\`` : `(loaded by its component; ${element.file})`} | ${element.attributes.map((name) => `\`${name}\``).join(' ')} | ${element.events.map((name) => `\`${name}\``).join(' ')} |`);
  }
  out.push('', '## Tokens', '', 'Set them on `:root` or on one element. What each colours: the kit README, "Theme".', '', catalog.tokens.map((token) => `\`${token}\``).join(' '), '');
  return out.join('\n');
}

/** Writes components.md and components.json into the build-store skill. */
export function writeCatalog() {
  const catalog = buildCatalog();
  writeFileSync(join(CATALOG_DIR, 'components.md'), renderMarkdown(catalog));
  writeFileSync(join(CATALOG_DIR, 'components.json'), JSON.stringify(catalog, null, 2) + '\n');
  return catalog;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const catalog = writeCatalog();
  console.log(`${catalog.components.length} components, ${catalog.elements.length} element files, ${catalog.tokens.length} tokens`);
}
