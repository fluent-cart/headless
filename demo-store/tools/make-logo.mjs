// Renders the Tidewell wordmark to seed/logo.png (transparent, 1024 px wide).
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = dirname(fileURLToPath(import.meta.url));

const font = 'data:font/woff2;base64,' + readFileSync(join(here, '..', 'public', 'fonts', 'archivo-expanded-latin.woff2')).toString('base64');
const html = `<!doctype html><meta charset="utf-8"><style>
  @font-face { font-family: 'Archivo Expanded'; src: url('${font}') format('woff2'); font-weight: 600; }
  html, body { margin: 0; background: transparent }
  .mark { display: inline-flex; align-items: center; gap: 26px; padding: 20px 28px; color: #16283A }
  .word { font: 600 104px/1 'Archivo Expanded', sans-serif; letter-spacing: 2px }
</style><div class="mark" id="logo">
  <svg width="112" height="112" viewBox="0 0 112 112" aria-hidden="true">
    <circle cx="56" cy="56" r="52" fill="#16283A"/>
    <path d="M18 62 q11 -13 22 0 t22 0 t22 0 t10 -2" fill="none" stroke="#F2C230" stroke-width="7" stroke-linecap="round"/>
    <path d="M24 80 q9 -10 18 0 t18 0 t18 0 t8 -2" fill="none" stroke="#DCE6E5" stroke-width="6" stroke-linecap="round"/>
  </svg>
  <span class="word">TIDEWELL</span>
</div>`;

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.locator('#logo').screenshot({ path: join(here, '..', 'seed', 'logo.png'), omitBackground: true });
await browser.close();
process.stdout.write('logo: seed/logo.png\n');
