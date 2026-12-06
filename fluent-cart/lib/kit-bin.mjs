// Finds the @fluent-cart/astro command file: the kit's main entry, then up to its package.json, then its bin.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export function kitBin(resolve = (name) => import.meta.resolve(name)) {
  let dir = dirname(fileURLToPath(resolve('@fluent-cart/astro')));
  const isKit = (folder) => existsSync(join(folder, 'package.json')) && JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')).name === '@fluent-cart/astro';
  while (!isKit(dir)) {
    const up = dirname(dir);
    if (up === dir) throw new Error('@fluent-cart/astro is not installed.');
    dir = up;
  }
  const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  return join(dir, manifest.bin['fluent-cart']);
}
