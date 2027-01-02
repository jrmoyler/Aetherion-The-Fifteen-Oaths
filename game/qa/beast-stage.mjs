// Review sheets for the beasts. From game/:  CHROMIUM=... OUT=dir node qa/beast-stage.mjs <views|acts|far|head> id,id,...
// Software frames: they show shape, colour and pose, not a real GPU's shading or its speed.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, readdirSync } from 'node:fs';
const [mode = 'views', only = ''] = process.argv.slice(2), out = process.env.OUT || '/tmp/beasts'; mkdirSync(out, { recursive: true });
const all = readdirSync(new URL('../public/assets/creatures/beasts/', import.meta.url)).map((f) => f.replace('.glb', '')), ids = only ? only.split(',') : all;
const per = { views: (id) => [{ id, yaw: 1.0, man: 1 }, { id, yaw: 3.9 }], acts: (id) => [...['walk', 'run', 'feed', 'shelter', 'alert'].map((act) => ({ id, act, yaw: 1.3, at: .12 }))], far: (id) => [{ id, far: 1, yaw: 1 }], head: (id) => [{ id, head: 1, zoom: .38, yaw: .7 }], gait: (id) => [0, .07, .14, .21, .28, .35].map((at) => ({ id, act: process.env.ACT || 'walk', at: at * +(process.env.K || 1), yaw: 1.57 })) }[mode];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-gpu-blocklist'] }), server = await createServer({ server: { host: '127.0.0.1', hmr: false, port: 0 }, logLevel: 'error' }); await server.listen();
try {
  const p = await browser.newPage(); p.on('console', (m) => { if (m.type() === 'error' || /warn/.test(m.type())) { if (!/GPU stall|GL Driver|Automatic/.test(m.text())) console.log('[page]', m.text().slice(0, 900)); } }); p.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await p.route('**/stage.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Beasts</title>' })); await p.goto(server.resolvedUrls.local[0] + 'stage.html');
  await p.evaluate(async () => { window.stage = await import('/qa/beast-stage.js'); });
  const shots = ids.flatMap(per), cols = +(process.env.COLS || { views: 6, acts: 5, gait: 6 }[mode] || 5), res = await p.evaluate(([s, o]) => window.stage.sheet(s, o), [shots, { cols, cell: +(process.env.CELL || 250) }]);
  const file = `${out}/${process.env.NAME || mode}.jpg`; writeFileSync(file, Buffer.from(res.data.split(',')[1], 'base64')); console.log(file, res.info.filter((q, i, a) => a.findIndex((z) => z.id === q.id) === i || mode === 'acts').map((i) => `${i.id} ${i.low}..${i.top} w${i.walk} r${i.run}`).join('\n'));
} finally { await browser.close(); await server.close(); }
