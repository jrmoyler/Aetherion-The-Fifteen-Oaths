// node qa/ground-stage.mjs OUT SPEC.json   (from game/). SPEC: [{ tier?, shots: [{ name, oath, at, eye, look, hour, walks, stamps, weather, age }] }]. W, H, ONLY as in world-stage.
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const [out, file] = process.argv.slice(2), width = +(process.env.W || 960), height = +(process.env.H || 540), only = process.env.ONLY && new RegExp(process.env.ONLY); mkdirSync(out, { recursive: true });
const server = await createServer({ server: { host: '127.0.0.1', hmr: false, port: 0 } }); await server.listen(); const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const row of JSON.parse(readFileSync(file, 'utf8'))) {
  const shots = row.shots.filter((s) => !only || only.test(s.name)); if (!shots.length) continue; const page = await browser.newPage(), problems = new Set(); page.setDefaultTimeout(600000);
  page.on('pageerror', (e) => problems.add(e.stack?.slice(0, 900))); page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) problems.add(m.text().slice(0, 2500)); });
  try {
    await page.route('**/stage.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Ground stage</title><body></body>' })); await page.goto(`${base}stage.html`);
    await page.evaluate(async (o) => { window.stage = await import('/qa/ground-stage.js'); await window.stage.open(o); }, { tier: row.tier || 'high', width, height });
    for (const s of shots) { const r = await page.evaluate((o) => window.stage.shot(o), s); writeFileSync(`${out}/${s.name}-${row.tier || 'high'}.png`, Buffer.from(r.px, 'base64')); delete r.px; console.log(s.name, JSON.stringify(r)); }
  } catch (error) { console.log('FAILED', error.message.slice(0, 1200)); process.exitCode = 1; }
  for (const p of problems) console.log('  !', p); await page.close();
}
await browser.close(); await server.close();
