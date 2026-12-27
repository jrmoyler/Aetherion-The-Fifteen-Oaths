// Portraits of the finished heroes, from a running dev server, then packed by pack_portraits.py.
//   node tools/art/portraits.mjs http://localhost:5210 WORKDIR [oath-09-ninja,...] && python3 tools/art/pack_portraits.py WORKDIR
import { chromium } from '../../game/node_modules/playwright/index.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const [base, out, only] = process.argv.slice(2); mkdirSync(`${out}/portraits`, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 780, height: 780 } }); page.on('pageerror', (e) => console.error(e.message));
await page.goto(`${base}/qa/bust-stage.html`); await page.waitForFunction(() => window.ready, null, { timeout: 200000 });
for (const id of only ? only.split(',') : await page.evaluate(() => window.heroes)) {
  writeFileSync(`${out}/portraits/${id}.png`, Buffer.from(await page.evaluate((i) => window.shoot(i), id), 'base64'));
  writeFileSync(`${out}/portraits/${id}-full.png`, Buffer.from(await page.evaluate((i) => window.shootFull(i), id), 'base64'));
}
await browser.close();
