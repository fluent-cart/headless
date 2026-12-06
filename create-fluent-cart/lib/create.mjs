// `npm create fluent-cart [dir] [create-astro options]`: create-astro with the FluentCart starter as its
// template (a folder of the public repo), then the steps that connect the new site to the store.
import { spawn } from 'node:child_process';

export const TEMPLATE = 'fluent-cart/headless/starter-astro';

/** The project folder (the first argument that is not an option) and the options passed on to create-astro. */
export function parseArgs(argv) {
  const index = argv.findIndex((arg) => !arg.startsWith('-'));
  return index === -1 ? { dir: null, rest: argv } : { dir: argv[index], rest: [...argv.slice(0, index), ...argv.slice(index + 1)] };
}

/** The npm command line: npm create astro@latest <dir> -- --template <starter> <options>. */
export function npmArgs(argv) {
  const { dir, rest } = parseArgs(argv);
  if (rest.some((arg) => arg === '--template' || arg.startsWith('--template='))) {
    throw new Error('create-fluent-cart sets the template itself; leave out --template.');
  }
  return ['create', 'astro@latest', ...(dir ? [dir] : []), '--', '--template', TEMPLATE, ...rest];
}

export function nextSteps(dir) {
  const folder = dir || '<your project folder>';
  return `
Next steps:

  1. cd ${folder}
  2. cp .env.example .env, then set FCT_STORE_URL (your WordPress site) and FCT_STORE_KEY.
     The key is in WordPress: FluentCart → Settings → Storefront API (turn the API on there).
  3. On that screen, add http://localhost:4321 to the allowed origins.
  4. npx @fluent-cart/astro check --only api     the store should answer 200
  5. npm run dev                                 http://localhost:4321

The site needs the FluentCart Headless plugin on the WordPress site.
Coding agents: the guide is already in the project (AGENTS.md, CLAUDE.md, .agents/skills, .claude/skills).
After you update @fluent-cart/astro, run npx @fluent-cart/astro init to refresh it.
`;
}

/** Runs npm create astro with the starter; resolves with npm's exit code. */
export function run(argv, { spawnImpl = spawn, log = console.log, platform = process.platform } = {}) {
  const args = npmArgs(argv);
  return new Promise((resolve) => {
    // npm is npm.cmd on Windows, which needs a shell
    const child = spawnImpl('npm', args, { stdio: 'inherit', shell: platform === 'win32' });
    child.on('error', (error) => {
      log(`Could not run npm: ${error.message}`);
      resolve(1);
    });
    child.on('exit', (code) => {
      if (code === 0) log(nextSteps(parseArgs(argv).dir));
      resolve(code ?? 1);
    });
  });
}
