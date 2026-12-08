// Renders the two demo download files (clearly marked as demo files) to seed/downloads/*.pdf.
// Run with: NODE_PATH=<a node_modules with playwright> node make-pdfs.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = dirname(fileURLToPath(import.meta.url));

const css = `
  @page { size: A4; margin: 0 }
  body { margin: 0; font-family: Georgia, 'Times New Roman', serif; color: #1E2422; background: #EFE8DC }
  .page { width: 210mm; height: 297mm; box-sizing: border-box; padding: 28mm 24mm; page-break-after: always; position: relative }
  .cover { background: #2F5D62; color: #EFE8DC; display: flex; flex-direction: column; justify-content: flex-end }
  h1 { font-size: 44pt; font-weight: normal; margin: 0 0 6mm; letter-spacing: .5pt }
  h2 { font-size: 24pt; font-weight: normal; margin: 0 0 4mm; color: #2F5D62 }
  h3 { font: 600 10pt Helvetica, Arial, sans-serif; letter-spacing: 1.5pt; text-transform: uppercase; color: #C0754C; margin: 8mm 0 2mm }
  p, li { font-size: 11.5pt; line-height: 1.6 }
  .kicker { font: 600 10pt Helvetica, Arial, sans-serif; letter-spacing: 2pt; text-transform: uppercase; opacity: .8 }
  .foot { position: absolute; bottom: 14mm; left: 24mm; right: 24mm; font: 9pt Helvetica, Arial, sans-serif; opacity: .6 }
`;

const doc = (pages) => `<!doctype html><meta charset="utf-8"><style>${css}</style>${pages.join('')}`;
const foot = '<div class="foot">Tidewell is a fictional brand. This is a demo file from the FluentCart Headless demo store.</div>';

const recipe = (title, intro, ingredients, steps) => `<section class="page"><h2>${title}</h2><p>${intro}</p>
  <h3>Ingredients</h3><ul>${ingredients.map((i) => `<li>${i}</li>`).join('')}</ul>
  <h3>Method</h3><ol>${steps.map((s) => `<li>${s}</li>`).join('')}</ol>${foot}</section>`;

const kitchen = doc([
  `<section class="page cover"><div class="kicker">Tidewell</div><h1>Tidewell Kitchen</h1><p>Simple coastal recipes for long lunches and slow evenings. Sample edition.</p>${foot}</section>`,
  recipe('Grilled Sea Bream with Lemon and Herbs', 'A whole fish on the grill is the easiest way to feed friends by the water.',
    ['2 whole sea bream, cleaned', '2 lemons, sliced', 'A handful of parsley and dill', '3 tbsp olive oil', 'Flaky sea salt'],
    ['Heat the grill until very hot.', 'Fill each fish with lemon slices and herbs; rub with oil and salt.', 'Grill 6 to 7 minutes a side, until the flesh flakes.', 'Serve with more lemon and a green salad.']),
  recipe('Tomato and Peach Salad', 'Sweet and sharp, and ready in five minutes.',
    ['4 ripe tomatoes', '2 ripe peaches', '1 small red onion', 'Torn basil', 'Good olive oil and sherry vinegar'],
    ['Slice the tomatoes and peaches into wedges.', 'Shave the onion thinly and soak it in vinegar for a few minutes.', 'Toss everything with oil, salt and basil. Serve at room temperature.']),
]);

const presets = doc([
  `<section class="page cover"><div class="kicker">Tidewell</div><h1>Coastal Light Presets</h1><p>Install guide. Sample edition.</p>${foot}</section>`,
  `<section class="page"><h2>Installing the presets</h2>
   <h3>Lightroom desktop</h3><ol><li>Open the Develop module.</li><li>In the Presets panel, choose + and then Import Presets.</li><li>Select the .xmp files and choose Import.</li></ol>
   <h3>Lightroom mobile</h3><ol><li>Open one of the .dng files in Lightroom mobile.</li><li>Choose the three-dot menu and then Create Preset.</li><li>Name it and save it to a preset group.</li></ol>
   <h3>Tips</h3><p>Start with Morning Haze for overcast days and Golden Hour for late light. Lower the strength to taste.</p>${foot}</section>`,
]);

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, html] of [['tidewell-kitchen-recipe-book', kitchen], ['coastal-light-presets', presets]]) {
  await page.setContent(html, { waitUntil: 'load' });
  await page.pdf({ path: join(here, '..', 'seed', 'downloads', `${name}.pdf`), format: 'A4', printBackground: true });
  process.stdout.write(`pdf: ${name}\n`);
}
await browser.close();
