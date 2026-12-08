// `fluent-cart init`: puts the agent guide where coding agents look for it.
// Agents do not read node_modules, so the guide is copied into the project:
//   AGENTS.md            the kit's section, between markers (the rest of the file is the user's)
//   CLAUDE.md            "@AGENTS.md", so Claude Code loads the same guide
//   .agents/skills/...   one folder per skill, where Codex and Antigravity look
//   .claude/skills/...   the same skills, where Claude Code looks
// It never overwrites what a person wrote: a skill folder without the kit's stamp is skipped unless --force.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const START = '<!-- fluent-cart:start -->';
/** .agents/skills: Codex and Antigravity; .claude/skills: Claude Code */
export const SKILL_FOLDERS = ['.agents', '.claude'];
const END = '<!-- fluent-cart:end -->';

export const version = () => JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;
const stamp = () => `<!-- Written by fluent-cart ${version()} (npx fluent-cart init). The next init replaces this file. Put your own rules in AGENTS.md outside the FluentCart section, or in a skill folder of your own; or remove this line to keep your edits here. -->`;

/** The guide for this project: agents/next for a Next.js project (next in package.json), else agents (Astro) */
export function guideDir(cwd) {
  const pkgPath = join(cwd, 'package.json');
  const pkg = existsSync(pkgPath) ? JSON.parse(readFileSync(pkgPath, 'utf8')) : {};
  return ({ ...pkg.dependencies, ...pkg.devDependencies }).next ? join(ROOT, 'agents', 'next') : join(ROOT, 'agents');
}

function agentsSection(guide) {
  const body = readFileSync(join(guide, 'AGENTS.md'), 'utf8').trim();
  return `${START}\n<!-- fluent-cart ${version()}: npx fluent-cart init updates this section; write your own notes outside it. -->\n${body}\n${END}`;
}

/** @returns {{ path: string, action: string }[]} what it did to each file */
export function init({ cwd, force = false }) {
  const done = [];
  const report = (path, action) => done.push({ path, action });
  const guide = guideDir(cwd);

  // AGENTS.md: replace the kit's section, or add it; never touch the rest
  const agentsPath = join(cwd, 'AGENTS.md');
  const section = agentsSection(guide);
  if (!existsSync(agentsPath)) {
    writeFileSync(agentsPath, section + '\n');
    report('AGENTS.md', 'created');
  } else {
    const text = readFileSync(agentsPath, 'utf8');
    const start = text.indexOf(START);
    const end = text.indexOf(END);
    if ((start !== -1 || end !== -1) && !(start !== -1 && end > start)) {
      // One marker without its partner (or in the wrong order): replacing or appending would lose or repeat text
      report('AGENTS.md', 'skipped: the FluentCart section markers are broken (each of `<!-- fluent-cart:start -->` and `<!-- fluent-cart:end -->` must appear once, in that order). Fix them or delete the section, then run init again');
    } else if (start !== -1) {
      const next = text.slice(0, start) + section + text.slice(end + END.length);
      report('AGENTS.md', next === text ? 'unchanged' : 'updated the FluentCart section');
      if (next !== text) writeFileSync(agentsPath, next);
    } else {
      writeFileSync(agentsPath, text.replace(/\s*$/, '\n\n') + section + '\n');
      report('AGENTS.md', 'added the FluentCart section at the end');
    }
  }

  // CLAUDE.md: Claude Code reads CLAUDE.md; the import line loads AGENTS.md too
  const claudePath = join(cwd, 'CLAUDE.md');
  if (!existsSync(claudePath)) {
    writeFileSync(claudePath, '@AGENTS.md\n');
    report('CLAUDE.md', 'created');
  } else if (/^@AGENTS\.md\s*$/m.test(readFileSync(claudePath, 'utf8'))) {
    report('CLAUDE.md', 'unchanged');
  } else {
    writeFileSync(claudePath, readFileSync(claudePath, 'utf8').replace(/\s*$/, '\n\n') + '@AGENTS.md\n');
    report('CLAUDE.md', 'added @AGENTS.md');
  }

  // Skills, in each folder that agents scan: SKILL.md (stamped) and any generated files beside it
  const skillsDir = join(guide, 'skills');
  for (const folder of SKILL_FOLDERS) {
    for (const name of readdirSync(skillsDir).sort()) {
      for (const file of readdirSync(join(skillsDir, name)).sort()) {
        const source = readFileSync(join(skillsDir, name, file), 'utf8');
        // The stamp goes after the frontmatter, which must stay first; generated files carry their own mark
        const content = file === 'SKILL.md' ? source.replace(/^(---\n[\s\S]*?\n---\n)/, `$1${stamp()}\n`) : source;
        const target = join(cwd, folder, 'skills', name, file);
        const rel = `${folder}/skills/${name}/${file}`;
        const exists = existsSync(target);
        if (exists) {
          const current = readFileSync(target, 'utf8');
          if (current === content) {
            report(rel, 'unchanged');
            continue;
          }
          // The kit's mark: today's (npx fluent-cart init), and the ones written by @fluent-cart/astro before 0.2.0
          if (!/\(npx (?:@fluent-cart\/astro|fluent-cart) init\)|npx @fluent-cart\/astro init\. Do not edit/.test(current) && !force) {
            report(rel, 'skipped: edited by hand (run with --force to replace it)');
            continue;
          }
        }
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, content);
        report(rel, exists ? 'updated' : 'created');
      }
    }
  }
  return done;
}
