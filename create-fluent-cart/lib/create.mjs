// `npm create fluent-cart [dir] [--template astro|next] [options]`: the framework's own create tool with the
// FluentCart starter as its template (a folder of the public repo), then the steps that connect the site to the store.
//   astro (the default): npm create astro@latest <dir> -- --template fluent-cart/headless/starter-astro
//   next:                npm create next-app@latest <dir> -- --example https://github.com/fluent-cart/headless/tree/main/starter-next
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline/promises';

export const TEMPLATE = 'fluent-cart/headless/starter-astro';
export const NEXT_EXAMPLE = 'https://github.com/fluent-cart/headless/tree/main/starter-next';
export const TEMPLATES = ['astro', 'next'];

/**
 * The project folder (the first argument that is not an option), the template (--template astro|next, or null
 * when not given) and the options passed on to the create tool.
 */
export function parseArgs(argv) {
  const rest = [];
  let dir = null;
  let template = null;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--template' || arg.startsWith('--template=')) {
      template = arg.includes('=') ? arg.slice('--template='.length) : argv[++i];
      if (!TEMPLATES.includes(template)) {
        throw new Error(`--template is astro or next${template ? `, not "${template}"` : ''}. create-fluent-cart picks the FluentCart starter for it.`);
      }
    } else if (dir === null && !arg.startsWith('-')) {
      dir = arg;
    } else {
      rest.push(arg);
    }
  }
  return { dir, template, rest };
}

/** The npm command line for the template. */
export function npmArgs({ dir, template = 'astro', rest = [] }) {
  return template === 'next'
    ? ['create', 'next-app@latest', ...(dir ? [dir] : []), '--', '--example', NEXT_EXAMPLE, ...rest]
    : ['create', 'astro@latest', ...(dir ? [dir] : []), '--', '--template', TEMPLATE, ...rest];
}

export function nextSteps(dir, template = 'astro') {
  const folder = dir || '<your project folder>';
  if (template === 'next') {
    return `
Next steps:

  1. cd ${folder}
  2. cp .env.example .env.local, then set NEXT_PUBLIC_FCT_STORE_URL (your WordPress site),
     NEXT_PUBLIC_FCT_STORE_KEY and FCT_REVALIDATE_SECRET (any long random string).
     The key is in WordPress: FluentCart → Settings → Storefront API (turn the API on there).
  3. On that screen, add http://localhost:3000 to the allowed origins, and later
     https://<your site>/api/revalidate?secret=<FCT_REVALIDATE_SECRET> as a rebuild hook.
  4. npx fluent-cart check --only api   the store should answer 200
  5. npm run dev                        http://localhost:3000

The site needs the FluentCart Headless plugin on the WordPress site.
Coding agents: the guide is already in the project (AGENTS.md, CLAUDE.md, .agents/skills, .claude/skills).
`;
  }
  return `
Next steps:

  1. cd ${folder}
  2. cp .env.example .env, then set FCT_STORE_URL (your WordPress site) and FCT_STORE_KEY.
     The key is in WordPress: FluentCart → Settings → Storefront API (turn the API on there).
  3. On that screen, add http://localhost:4321 to the allowed origins.
  4. npx fluent-cart check --only api   the store should answer 200
  5. npm run dev                        http://localhost:4321

The site needs the FluentCart Headless plugin on the WordPress site.
Coding agents: the guide is already in the project (AGENTS.md, CLAUDE.md, .agents/skills, .claude/skills).
After you update the FluentCart packages, run npx fluent-cart init to refresh it.
`;
}

/** Asks Astro or Next.js on a terminal; Astro when there is no terminal, with --yes, or on Enter. */
export async function chooseTemplate({ rest, input = process.stdin, output = process.stdout } = {}) {
  if (!input.isTTY || rest.includes('--yes') || rest.includes('-y')) return 'astro';
  const rl = createInterface({ input, output });
  try {
    const answer = (await rl.question('Which framework? 1) Astro (default)  2) Next.js  [1]: ')).trim().toLowerCase();
    return ['2', 'next', 'next.js', 'nextjs'].includes(answer) ? 'next' : 'astro';
  } finally {
    rl.close();
  }
}

/** Runs the create tool with the starter; resolves with npm's exit code. */
export async function run(argv, { spawnImpl = spawn, log = console.log, platform = process.platform, choose = chooseTemplate } = {}) {
  const parsed = parseArgs(argv);
  const template = parsed.template || (await choose({ rest: parsed.rest }));
  const args = npmArgs({ ...parsed, template });
  return new Promise((resolve) => {
    // npm is npm.cmd on Windows, which needs a shell
    const child = spawnImpl('npm', args, { stdio: 'inherit', shell: platform === 'win32' });
    child.on('error', (error) => {
      log(`Could not run npm: ${error.message}`);
      resolve(1);
    });
    child.on('exit', (code) => {
      if (code === 0) log(nextSteps(parsed.dir, template));
      resolve(code ?? 1);
    });
  });
}
