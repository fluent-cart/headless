import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { overlayDir } from '../../theme-overlay.mjs';

/** The brand overlay's content/<name> folder, or null: no overlay content means no collection and no route. */
export function contentFolder(name: string): string | null {
  const brand = overlayDir();
  const folder = brand ? join(brand, 'content', name) : null;
  return folder && existsSync(folder) ? folder : null;
}

/** Routes the theme already has: a content page may not take their slug. */
export const RESERVED = ['account', 'cart', 'checkout', 'collections', 'elements', 'journal', 'products', 'receipt', 'search', '404'];

/** A journal date as the shopper reads it. */
export const postDate = (date: Date, locale = 'en-US') => date.toLocaleDateString(locale, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

/** Minutes to read an article's HTML, at 220 words a minute; at least 1. */
export const readingMinutes = (html: string) => Math.max(1, Math.round(String(html || '').replace(/<[^>]*>/g, ' ').split(/\s+/).filter(Boolean).length / 220));
