#!/usr/bin/env node
// fluent-cart: the FluentCart headless command line (init, check) for Astro and Next.js sites.
//   fluent-cart init [--force]
//   fluent-cart check [--only api,bundle,images,css] [--dist dist] [--src src] [--origin url] [--json] [--strict]
import { init, version } from '../lib/init.mjs';
import { runChecks, CHECKS, OPTIONAL_CHECKS } from '../lib/check.mjs';

const [command, ...rest] = process.argv.slice(2);
const flags = {};
for (let index = 0; index < rest.length; index += 1) {
  const arg = rest[index];
  if (!arg.startsWith('--')) continue;
  const [name, inline] = arg.slice(2).split('=');
  flags[name] = inline ?? (rest[index + 1] && !rest[index + 1].startsWith('--') ? rest[++index] : true);
}
const cwd = process.cwd();

const HELP = `fluent-cart ${version()}

  npx fluent-cart init     Write AGENTS.md, CLAUDE.md and the fluent-cart-* skills (.agents/skills for Codex
                           and Antigravity, .claude/skills for Claude Code) for coding agents.
                           Run again after you update the package. --force replaces hand-edited skills.
  npx fluent-cart check    Check the store before you call it done:
                             api     the store answers this site (store key, allowed origin)
                             bundle  each page type's up-front JS size; warns above 50 KB or on a payment script up front;
                                     fails only above your own limits in package.json "fluentCart.budgets"
                             images  every image has alt text
                             css     colours as tokens, no !important, no global element resets (warnings)
                             cls     (only with --only cls) layout shift in a real browser, phone and desktop width:
                                     --url <running site> and optional --pages "/search?q=shirt,/cart"; needs Playwright
                           --only api,bundle   --dist <dir>   --src <dir>   --origin <url>   --json   --strict (warnings fail too)
                           Build first for bundle and images (npx astro build, or npx next build in a Next.js project).`;

if (command === 'init') {
  for (const { path, action } of init({ cwd, force: flags.force === true })) {
    console.log(`${action.startsWith('skipped') ? '!' : '✓'} ${path}: ${action}`);
  }
  console.log('\nAgents now find the FluentCart guide: AGENTS.md (Codex, Antigravity, Cursor and others; Claude Code through CLAUDE.md), and the skills in .agents/skills and .claude/skills.');
} else if (command === 'check') {
  const only = typeof flags.only === 'string' ? flags.only.split(',').map((name) => name.trim()) : CHECKS;
  const unknown = only.filter((name) => !CHECKS.includes(name) && !OPTIONAL_CHECKS.includes(name));
  if (unknown.length) {
    console.error(`Unknown check: ${unknown.join(', ')}. Checks: ${[...CHECKS, ...OPTIONAL_CHECKS].join(', ')}.`);
    process.exit(2);
  }
  const { results, errors, warnings } = await runChecks({
    cwd, only,
    dist: typeof flags.dist === 'string' ? flags.dist : undefined,
    src: typeof flags.src === 'string' ? flags.src : undefined,
    origin: typeof flags.origin === 'string' ? flags.origin : undefined,
    url: typeof flags.url === 'string' ? flags.url : undefined,
    pages: typeof flags.pages === 'string' ? flags.pages.split(',').map((page) => page.trim()).filter(Boolean) : [],
  });
  if (flags.json) {
    console.log(JSON.stringify({ errors, warnings, results }, null, 2));
  } else {
    for (const [check, { findings, notes }] of Object.entries(results)) {
      const mark = findings.some((item) => item.level === 'error') ? '✗' : findings.length ? '!' : '✓';
      console.log(`${mark} ${check}${notes.length ? ': ' + notes.join('; ') : ''}`);
      const shown = flags.verbose ? findings : findings.slice(0, 20);
      for (const item of shown) {
        console.log(`  ${item.level === 'error' ? 'error' : 'warn '} ${item.file}${item.line ? ':' + item.line : ''}  ${item.message}\n        fix: ${item.fix}`);
      }
      if (shown.length < findings.length) console.log(`  … ${findings.length - shown.length} more (--verbose shows all)`);
    }
    console.log(`\n${errors} error${errors === 1 ? '' : 's'}, ${warnings} warning${warnings === 1 ? '' : 's'}.`);
  }
  process.exit(errors || (flags.strict && warnings) ? 1 : 0);
} else {
  console.log(HELP);
  process.exit(command && command !== 'help' && command !== '--help' ? 2 : 0);
}
