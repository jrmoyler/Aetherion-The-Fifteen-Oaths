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
if (what === 'places') for (const key of list.split(',')) {
  const made = await page.evaluate(([key, low, w, h]) => window.stage.open(parseInt(key, 10), { low, place: key, w, h }), [key, low, +(process.env.W || 800), +(process.env.H || 450)]); const r = await page.evaluate((s) => window.stage.shot(s), { eye: [7, 5.2, 24], look: [0, 1.8, -3], fov: 58 }); writeFileSync(`${out}/place-${key}${low ? '-low' : ''}.png`, Buffer.from(r.px, 'base64')); console.log(key, JSON.stringify(made), r.calls);
} else if (what === 'things' || what === 'yard' || what === 'post') for (const n of list.split(',').map(Number)) {
  const made = await page.evaluate(([n, low, town, w, h]) => window.stage.open(n, { low, town, w, h }), [n, low, what, +(process.env.W || 800), +(process.env.H || 450)]);
  const r = await page.evaluate((s) => window.stage.shot(s), what === 'things' ? { eye: [0, 3.6, 9.5], look: [0, 1, -3], fov: 62 } : what === 'yard' ? { eye: [5, 5.5, 29], look: [0, 1, 2] } : { eye: [3.4, 2.4, 6], look: [0, 2, 0] }); writeFileSync(`${out}/${what}-${n}${low ? '-low' : ''}.png`, Buffer.from(r.px, 'base64')); console.log(what, n, JSON.stringify(made));
} else for (const n of list.split(',').map(Number)) {
  console.log(n, JSON.stringify(await page.evaluate(([n, low, porch, w, h]) => window.stage.open(n, { low, porch, w, h }), [n, low, what === 'porch', +(process.env.W || 800), +(process.env.H || 450)])));
  const rooms = hallOf(n).rooms, shots = what === 'porch' ? [{ name: 'porch', eye: [5, 2.6, 9], look: [0, 1.8, -1] }] : rooms.filter((r) => !only || only.includes(String(r.i))).map((r) => { const v = inward(n, r.i), hw = r.w / 2 - 1, hd = r.d / 2 - 1; return { name: `room${r.i}`, at: r.i, fov: 68, eye: [r.cx - v.x * hw - v.z * hw * .55, 3.4, r.cz - v.z * hd + v.x * hd * .55], look: [r.cx + v.x * hw * .4, 1.7, r.cz + v.z * hd * .4] }; });
  let haz = -1; if (what === 'danger') haz = await page.evaluate(([n, k]) => window.stage.danger(n, k), [n, [, 'strike', 'cold', 'charge', 'tide', 'strike', 'note', 'strike', 'haze', 'gaze', 'strike', 'strike', 'debt', 'sham', 'strike', 'strike'][n]]);
  for (const s of shots) { if (haz >= 0 && s.at !== haz) continue; const r = await page.evaluate((s) => window.stage.shot(s), s); writeFileSync(`${out}/${n}-${what === 'danger' ? 'danger' : s.name}${low ? '-low' : ''}.png`, Buffer.from(r.px, 'base64')); console.log(n, s.name, r.calls, 'calls', Math.round(r.tris / 1000), 'ktri'); }
}
await browser.close(); await server.close(); process.exit(0);
