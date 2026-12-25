// node qa/depth-fight.mjs OUT [oath ...]   (from game/)   env: Q=high PNG=1 VIEWS=regexp FAIL=share
// Measures depth fighting in the shipped world of each sanctuary and a few places between them. See depth-fight.js.
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
const [out = '/tmp/depth-fight', ...only] = process.argv.slice(2), tier = process.env.Q || 'high', views = new RegExp(process.env.VIEWS || '.');
const oaths = only.length ? only : Array.from({ length: 15 }, (_, i) => `oath-${String(i + 1).padStart(2, '0')}`);
mkdirSync(out, { recursive: true });
// eye and look: metres from the centre of the sanctuary, height above ground.
const PLACES = [
  { name: 'court', eye: [6, 2.6, -24], look: [0, 1, 14] }, { name: 'court-back', eye: [-9, 3.4, 42], look: [2, .5, -6] }, { name: 'above', eye: [34, 26, -46], look: [0, 0, 8] },
  { name: 'streets', eye: [58, 5, 34], look: [-10, 2, -8] }, { name: 'west', eye: [-96, 9, -40], look: [0, 4, 10] }, { name: 'gate', eye: [0, 5, -165], look: [0, 8, 0] },
  { name: 'avenue', eye: [2, 2.2, -88], look: [0, 1, 0] }, { name: 'lane', eye: [-62, 2.4, 70], look: [10, 2, -20] }, { name: 'north', eye: [26, 15, 128], look: [0, 0, 0] }, { name: 'height', eye: [-205, 74, -225], look: [0, 0, 0] },
  { name: 'approach', eye: [240, 16, -260], look: [0, 10, 0] }, { name: 'afar', eye: [-520, 45, 380], look: [0, 10, 0] }, { name: 'field', eye: [330, 4, 210], look: [520, 0, 330] },
].filter((v) => views.test(v.name));
let server = null, base = process.env.BASE;
if (!base) { server = await createServer({ server: { host: '127.0.0.1', hmr: false, port: 0 }, logLevel: 'error' }); await server.listen(); base = server.resolvedUrls.local[0]; }
const rows = []; let worst = 0, blind = 0;
try {
  for (const oath of oaths) {
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    try {
      const page = await browser.newPage(); page.setDefaultTimeout(600000); page.on('pageerror', (e) => console.log('  !', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.log('  !', m.text().slice(0, 600)); });
      await page.route('**/stage.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Depth</title><body></body>' })); await page.goto(`${base}stage.html`);
      await page.evaluate(async (o) => {
        window.fight = await import('/qa/depth-fight.js'); const make = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (kind, ...a) { const gl = make.call(this, kind, ...a); if (gl && /webgl2/.test(kind)) window.fight.hookShaders(gl); return gl; };
        window.stage = await import('/qa/world-stage.js'); await window.stage.open(o);
      }, { tier, oath, width: 640, height: 360 });
      let first = true;
      for (const v of PLACES) {
        const t = Date.now(), shot = await page.evaluate((o) => window.stage.shot(o), { oath, ...v, draw: process.env.PNG === '1' });
        const r = await page.evaluate((png) => window.fight.measure(window.ctx.renderer, window.ctx.scene, window.ctx.camera, { png }), Boolean(process.env.PNG));
        if (first) { first = false; const c = await page.evaluate(() => { const c = window.fight.control(window.ctx.renderer, window.ctx.scene, window.ctx.camera); return { fighting: c.fighting, wrong: c.wrong }; }); if (c.fighting < 200) throw new Error(`the control pair was not caught: ${JSON.stringify(c)}`); console.log('control', JSON.stringify(c)); }
        if (r.seen < .2) { console.log('  !', oath, v.name, `shows only ${(r.seen * 100).toFixed(0)}% of anything:`, JSON.stringify(r.front)); blind++; }
        worst = Math.max(worst, r.share, r.wrong / r.pixels); rows.push({ oath, view: v.name, solid: r.solid, front: r.front, draws: r.names, share: r.share, wrong: r.wrong, covered: r.covered.slice(0, 8), fighting: r.fighting, draws: r.draws, pairs: r.pairs.slice(0, 8) });
        console.log(oath, v.name.padEnd(10), `fighting ${r.fighting} wrong ${r.wrong} solid ${(r.solid * 100).toFixed(0)}%`, `${((Date.now() - t) / 1000).toFixed(0)}s`, r.pairs.slice(0, 4).filter((p) => p.pixels > 5).map((p) => `\n     ${p.pixels} px at ${p.at}: ${p.pair}`).join(''), r.covered.slice(0, 5).filter((p) => p.pixels > 5).map((p) => `\n     ${p.pixels} px: ${p.pair}`).join(''));
        if (process.env.PNG) { if (shot.px) writeFileSync(`${out}/${oath}-${v.name}.png`, Buffer.from(shot.px, 'base64')); writeFileSync(`${out}/${oath}-${v.name}-fight.png`, Buffer.from(r.png, 'base64')); }
      }
    } finally { await browser.close(); }
  }
} finally { await server?.close(); }
writeFileSync(`${out}/depth-fight-${tier}.json`, JSON.stringify(rows, null, 1)); console.log('worst', `${(worst * 100).toFixed(3)}%`);
if (blind) console.log(blind, 'views saw too little to say anything'); if (blind || worst > +(process.env.FAIL || 1)) process.exitCode = 1;
