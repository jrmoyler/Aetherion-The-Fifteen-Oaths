// node qa/world-stage.mjs OUT SPEC.json   (from game/). SPEC: [{ oath, tier?, shots: [{ name, eye, look, hour, frames?, step?, move? ... }] }]
// move: metres [dx, dy, dz] the camera travels per frame; look moves with it.
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const along = ({ eye, look, move }, f) => move ? { eye: eye.map((v, i) => v + move[i] * f), look: look.map((v, i) => v + move[i] * f) } : {};
const [out, specFile] = process.argv.slice(2), only = process.env.ONLY && new RegExp(process.env.ONLY);
const width = +(process.env.W || 960), height = +(process.env.H || 540), jobs = +(process.env.J || 3);
const spec = JSON.parse(readFileSync(specFile, 'utf8')).map((row) => ({ ...row, shots: row.shots.filter((s) => !only || only.test(s.name)) })).filter((row) => row.shots.length);
mkdirSync(out, { recursive: true });
let base = process.env.BASE, server;
if (!base) { server = await createServer({ server: { host: '127.0.0.1', hmr: false, port: 0 } }); await server.listen(); base = server.resolvedUrls.local[0]; }
const queue = [...spec];
await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, async () => {
  while (queue.length) {
    const row = queue.shift(), start = Date.now(), problems = new Set();
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    try {
      const page = await browser.newPage(); page.setDefaultTimeout(600000);
      page.on('pageerror', (e) => problems.add(`page: ${e.stack?.slice(0, 700)}`));
      page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.add(m.text().slice(0, 1500)); });
      await page.route('**/stage.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>World stage</title><body></body>' }));
      await page.goto(`${base}stage.html`);
      await page.evaluate(async (o) => { window.stage = await import('/qa/world-stage.js'); await window.stage.open(o); }, { tier: row.tier || process.env.Q || 'high', oath: row.oath, width, height });
      const loaded = Date.now();
      for (const s of row.shots) for (let f = 0; f < (s.frames || 1); f++) {
        const r = await page.evaluate((o) => window.stage.shot(o), { oath: row.oath, ...s, ...along(s, f), settle: f === 0, step: f ? s.step || 1 / 30 : 0 });
        writeFileSync(`${out}/${row.name || row.oath}-${s.name}${s.frames > 1 ? `-${String(f).padStart(3, '0')}` : ''}.png`, Buffer.from(r.px, 'base64'));
        if (!f) console.log(row.oath, s.name, `${r.ms}ms`, r.calls, 'calls', (r.tris / 1e6).toFixed(2), 'Mtri', r.eye.join(','));
      }
      console.log(row.oath, 'load', Math.round((loaded - start) / 1000), 'total', Math.round((Date.now() - start) / 1000), 's');
    } catch (error) { console.log(row.oath, 'FAILED', error.message.slice(0, 900)); process.exitCode = 1; }
    for (const p of problems) console.log('  !', p);
    await browser.close();
  }
}));
await server?.close();
