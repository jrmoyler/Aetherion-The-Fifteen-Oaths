// node qa/hall-stage.mjs OUT 1,2,3 [rooms|porch]   (from game/). One picture of each room of each dungeon, from its entrance.
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { hallOf, inward } from '../../shared/dungeons.js';
const [out, list = '1', what = 'rooms', only] = process.argv.slice(2), low = process.env.Q === 'low'; mkdirSync(out, { recursive: true });
const server = await createServer({ server: { host: '127.0.0.1', hmr: false, port: 0 } }); await server.listen(); const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(); page.setDefaultTimeout(600000); page.on('pageerror', (e) => console.log('!', e.stack?.slice(0, 600))); page.on('console', (m) => { if (m.type() !== 'log' && m.type() !== 'debug' && m.type() !== 'info') console.log('!', m.text().slice(0, 600)); });
await page.route('**/stage.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Hall</title><body></body>' })); await page.goto(`${base}stage.html`); await page.evaluate(async () => { window.stage = await import('/qa/hall-stage.js'); });
for (const n of list.split(',').map(Number)) {
  console.log(n, JSON.stringify(await page.evaluate(([n, low, porch, w, h]) => window.stage.open(n, { low, porch, w, h }), [n, low, what === 'porch', +(process.env.W || 800), +(process.env.H || 450)])));
  const rooms = hallOf(n).rooms, shots = what === 'porch' ? [{ name: 'porch', eye: [5, 2.6, 9], look: [0, 1.8, -1] }] : rooms.filter((r) => !only || only.includes(String(r.i))).map((r) => { const v = inward(n, r.i), hw = r.w / 2 - 1, hd = r.d / 2 - 1; return { name: `room${r.i}`, at: r.i, fov: 68, eye: [r.cx - v.x * hw - v.z * hw * .55, 3.4, r.cz - v.z * hd + v.x * hd * .55], look: [r.cx + v.x * hw * .4, 1.7, r.cz + v.z * hd * .4] }; });
  for (const s of shots) { const r = await page.evaluate((s) => window.stage.shot(s), s); writeFileSync(`${out}/${n}-${s.name}${low ? '-low' : ''}.png`, Buffer.from(r.px, 'base64')); console.log(n, s.name, r.calls, 'calls', Math.round(r.tris / 1000), 'ktri'); }
}
await browser.close(); await server.close(); process.exit(0);
