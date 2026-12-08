// Brand a store without forking the theme: FCT_THEME_DIR=<folder> at build time loads
//   <folder>/theme.ts   overrides for src/config/theme.ts (merged: objects deeply, arrays and values replaced)
//   <folder>/home.ts    the home page sections (replace src/config/home.ts)
//   <folder>/brand.css  tokens on :root (--fct-*, --tf-*), loaded after the presets; @font-face for self-hosted fonts
//   <folder>/public/    the site's public files (logo, fonts, favicon)
// Each is optional. Without FCT_THEME_DIR the theme builds exactly as before.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const FILES = { theme: 'theme.ts', home: 'home.ts', 'brand.css': 'brand.css' };
const EMPTY = '\0theme-overlay-empty';

/** The overlay folder, or null. Relative paths are read from the folder the build runs in. */
export function overlayDir(env = process.env, cwd = process.cwd()) {
  if (!env.FCT_THEME_DIR) return null;
  const dir = resolve(cwd, env.FCT_THEME_DIR);
  if (!existsSync(dir)) throw new Error(`FCT_THEME_DIR does not exist: ${dir}`);
  return dir;
}

/** Vite plugin: virtual:theme-overlay/<theme|home|brand.css> is the overlay's file, or an empty module. */
export function themeOverlay(dir) {
  return {
    name: 'fluent-cart-theme-overlay',
    enforce: 'pre',
    resolveId(id) {
      if (!id.startsWith('virtual:theme-overlay/')) return undefined;
      const key = id.slice('virtual:theme-overlay/'.length);
      if (!(key in FILES)) return undefined;
      const file = dir && resolve(dir, FILES[key]);
      if (file && existsSync(file)) return file;
      return EMPTY + (key === 'brand.css' ? '.css' : '.js');
    },
    load(id) {
      // Both names, undefined: the config merges nothing and keeps its own home (and Vite has nothing to warn about)
      if (id === EMPTY + '.js') return 'export const theme = undefined; export const home = undefined;';
      if (id === EMPTY + '.css') return '';
      return undefined;
    },
  };
}

/** The overlay's public folder, when it has one. */
export function overlayPublicDir(dir) {
  const folder = dir && resolve(dir, 'public');
  return folder && existsSync(folder) ? folder : undefined;
}
