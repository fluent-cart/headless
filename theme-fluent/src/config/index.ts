/**
 * The theme's config: src/config/theme.ts and home.ts, with a brand overlay on top when the build
 * sets FCT_THEME_DIR (see theme-overlay.mjs). Import the config from here, not from theme.ts.
 */
import { theme as base, type ThemeConfig, type ThemeOverlay } from './theme';
import { home as baseHome, type HomeSection } from './home';
// @ts-ignore: a virtual module (the overlay's theme.ts, or an empty module)
import * as themeOverlay from 'virtual:theme-overlay/theme';
// @ts-ignore: a virtual module (the overlay's home.ts, or an empty module)
import * as homeOverlay from 'virtual:theme-overlay/home';
import { merge } from '../lib/merge.js';

export const theme: ThemeConfig = merge(base, (themeOverlay as { theme?: unknown }).theme);
export const home: HomeSection[] = (homeOverlay as { home?: HomeSection[] }).home ?? baseHome;
export type { ThemeConfig, ThemeOverlay, HomeSection };
