// node qa/tree-sheet.mjs OUT SPEC.json   (from game/). SPEC: [{ name, keys, distance, sun, ... }], see tree-stage.js.
// Prints triangles and, with `overdraw`, how many leaf layers a covered pixel was shaded.
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const [out, file] = process.argv.slice(2), only = process.env.ONLY && new RegExp(process.env.ONLY), rows = JSON.parse(readFileSync(file, 'utf8')).filter((r) => !only || only.test(r.name));
mkdirSync(out, { recursive: true });
const server = await createServer({ server: { host: '127.0.0.1', hmr: false, port: 0 }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(); page.setDefaultTimeout(600000);
page.on('pageerror', (e) => console.log('page', e.stack?.slice(0, 700))); page.on('console', (m) => { if (!/GPU stall/.test(m.text())) console.log(m.text().slice(0, 1800)); });
await page.route('**/stage.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Trees</title><body></body>' })); await page.goto(`${server.resolvedUrls.local[0]}stage.html`);
for (const row of rows) { const t = Date.now(), png = await page.evaluate(async (o) => (await import('/qa/tree-stage.js'))[o.sheet ? 'sheet' : 'lineup'](o), row); writeFileSync(`${out}/${row.name}.png`, Buffer.from(png.split(',')[1], 'base64')); console.log(row.name, Date.now() - t, 'ms'); }
await browser.close(); await server.close();
