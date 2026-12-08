#!/usr/bin/env node
// npm create fluent-cart [dir] [--template astro|next] [the create tool's options, e.g. --install --git --yes]
import { run } from '../lib/create.mjs';

try {
  process.exitCode = await run(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
