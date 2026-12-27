// Is the fight still legible under the spectacle?  From game/:  node qa/fight-stage.mjs OUTDIR JOBS.json|ultimates [filter]
// Sheets of real moments, the clarity rule off above and on below, with the share of the picture that is blown to white.
//   JOBS.json: [{ name, oath, hour, hero, foes, spell|strike|ult, times, ... }] (see fight-stage.js `run`)
//   ultimates: all thirty in their own realms; HOUR=14 (day) or 22, OATH=oath-02 plays them all in one realm, AT=-0.2,0.15,0.6 around the peak
// W, H the picture, Q the tier, PER rows to a sheet. SwiftShader: shape, colour and layering, never a frame rate.
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { ULTIMATES } from '../../shared/ultimates.js';
import { OATH_BY_ID } from '../../shared/oaths.js';
import { heightAt, waterLevelAt } from '../../shared/terrain.js';
import { record } from './ultimate-record.mjs';
const [out = '.', set = 'ultimates', filter = ''] = process.argv.slice(2), env = process.env, W = +(env.W || 640), H = +(env.H || 360), per = +(env.PER || 3); mkdirSync(out, { recursive: true });
const wants = (s) => !filter || filter.split(',').some((f) => s.includes(f));
// The most level clearing on the ring where a realm's first creatures graze.
function open_(oath) {
  const [cx, cz] = OATH_BY_ID[oath].center; let best, least = Infinity;
  for (let a = 0; a < 6.28; a += .13) for (const d of [150, 178, 205]) { const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, h = heightAt(x, z); if (h < waterLevelAt(x, z) + 1) continue; let rough = 0; for (let k = 0; k < 8; k++) for (const r of [4, 9]) rough += Math.abs(heightAt(x + Math.cos(k * .785) * r, z + Math.sin(k * .785) * r) - h); if (rough < least) { least = rough; best = [x, z]; } }
  return best;
}
let jobs;
if (set === 'ultimates') jobs = ULTIMATES.filter((u) => wants(u.id)).map((u) => { const r = record(u), p = r.snaps[0].p; return { name: u.id.slice(9), label: `${u.name} · ${u.id}`, oath: env.OATH ?? u.oath, hour: +(env.HOUR || 14), hero: `${u.oath}-${u.cls}`, at: env.OATH ? open_(env.OATH) : r.at, ult: r, foes: p.slice(1).map(([, x, z], i) => [['ember-hound', 'slag-golem', 'ember-hound'][i], x, z]), times: (env.AT ?? '0.12,0.7').split(',').map((d) => Math.max(.1, r.peak + +d)) }; });
else jobs = JSON.parse(readFileSync(set, 'utf8')).filter((j) => wants(j.name)).map((j) => ({ ...j, at: j.at ?? open_(j.oath) }));
const server = await createServer({ server: { host: '127.0.0.1', hmr: false, watch: null, port: 0, fs: { strict: false } }, logLevel: 'error' }); await server.listen();
const oaths = [...new Set(jobs.map((j) => j.oath))], problems = new Set();
for (const oath of oaths) {
  const list = jobs.filter((j) => j.oath === oath), browser = await chromium.launch({ executablePath: env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const page = await browser.newPage(); page.setDefaultTimeout(900000);
    page.on('pageerror', (e) => problems.add(e.stack?.slice(0, 600))); page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|Automatic fallback/.test(m.text())) problems.add(m.text().slice(0, 1200)); });
    await page.route('**/stage.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Fight</title><body></body>' })); await page.goto(server.resolvedUrls.local[0] + 'stage.html');
    await page.evaluate(async (o) => { window.stage = await import('/qa/fight-stage.js'); await window.stage.open(o); }, { tier: env.Q || 'medium', oath, width: W, height: H });
    for (let i = 0; i < list.length; i += per) {
      const t0 = Date.now(), part = list.slice(i, i + per), url = await page.evaluate(async (part) => { const rows = []; for (const j of part) { rows.push({ label: j.label ?? j.name, frames: await window.stage.run(j) }); } return window.stage.sheet(rows); }, part);
      const file = `${out}/${env.NAME ? env.NAME + '-' : ''}${part[0].name}.jpg`; writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); console.log(file, part.map((j) => j.name).join(' '), Math.round((Date.now() - t0) / 1000) + ' s');
    }
  } catch (e) { console.log(oath, 'FAILED', e.message.slice(0, 900)); process.exitCode = 1; }
  await browser.close();
}
await server.close(); for (const p of problems) console.log('  !', p);
