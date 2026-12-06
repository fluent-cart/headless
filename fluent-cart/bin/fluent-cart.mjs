#!/usr/bin/env node
// `npx fluent-cart …` runs the @fluent-cart/astro command line (init, check) in this process, so the
// arguments (process.argv) and the exit code are the kit's own.
import { pathToFileURL } from 'node:url';
import { kitBin } from '../lib/kit-bin.mjs';

await import(pathToFileURL(kitBin()).href);
