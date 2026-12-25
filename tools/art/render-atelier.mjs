// Step 1b of the painted ability icons: photographs of the Atelier sculptures, from a running dev server.
//   node tools/art/render-atelier.mjs http://localhost:5210 WORKDIR
import { chromium } from '../../game/node_modules/playwright/index.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const [base, out] = process.argv.slice(2); mkdirSync(`${out}/atelier`, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 520, height: 520 } }); page.on('pageerror', (e) => console.error(e.message));
await page.goto(`${base}/qa/atelier-stage.html`); await page.waitForFunction(() => window.ready, null, { timeout: 200000 });
for (const id of await page.evaluate(() => window.atelierIds)) { const r = await page.evaluate((i) => window.shoot(i), id); if (!r) { console.log('EMPTY', id); continue; } for (const k of ['black', 'white']) writeFileSync(`${out}/atelier/${id}-${k}.png`, Buffer.from(r[k], 'base64')); if (r.score < 1500) console.log('thin', id, r.score); }
await browser.close();
