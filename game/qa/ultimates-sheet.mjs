// Contact sheets of the thirty Oath Ultimates: wind-up, peak and aftermath of each, five to a sheet.
//   node qa/ultimates-sheet.mjs OUTDIR [id,id…]
// Each run is recorded from the real simulation (three dummies in front of the caster), then replayed on
// qa/ultimates-stage.html with a fixed time step. Needs the dev server (PORT, default 5397) and a Chromium
// on SwiftShader. A software rasteriser shows shape, layering and timing order; it does not show bloom,
// frame rate, or how the colours sit on a real display. Q=low|medium|high picks the tier, OTHER=1 the
// teammate's reduced version, NIGHT=1 a dark scene,
// PALE=1 snow at noon from the game's own camera, shot 0.15 and 0.33 s after the press, at the peak, just after it and in the aftermath;
// AT=0,0.1,0.3 shoots those moments around the peak instead.
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
import { ULTIMATES } from '../../shared/ultimates.js';
import { record } from './ultimate-record.mjs';

const [outDir = '.', only = ''] = process.argv.slice(2);
const defs = ULTIMATES.filter((d) => !only || only.split(',').includes(d.id) || only.split(',').includes(d.id.replace('ultimate/', '')));
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 520, height: 340 } }), errors = [];
  page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 400)); });
  const qs = new URLSearchParams(); if (process.env.Q) qs.set('q', process.env.Q); if (process.env.OTHER) qs.set('other', '1'); if (process.env.NIGHT) qs.set('night', '1'); if (process.env.PALE) qs.set('pale', '1');
  await page.goto(`http://localhost:${process.env.PORT ?? 5397}/qa/ultimates-stage.html?${qs}`); await page.waitForFunction('window.__done === true', null, { timeout: 120000 });
  const per = +(process.env.PER ?? 5), tag = process.env.NAME ?? `ultimates${process.env.Q ? `-${process.env.Q}` : ''}${process.env.OTHER ? '-teammate' : ''}${process.env.PALE ? '-pale' : ''}`;
  for (let i = 0; i < defs.length; i += per) {
    const runs = defs.slice(i, i + per).map((d) => ({ def: d, rec: record(d) })); if (process.env.PALE && !process.env.AT) for (const { rec } of runs) rec.times = [0.15, 0.33, rec.peak + 0.1, rec.peak + 0.35, Math.max(rec.end, rec.peak) + 1.1].sort((a, b) => a - b);
    const url = await page.evaluate(async (list) => { const rows = []; for (const r of list) rows.push({ label: r.label, frames: await window.__shoot(r.rec) }); return window.__sheet(rows, 0.78); }, runs.map((r) => ({ rec: r.rec, label: `${r.def.name}  (${r.def.oath} ${r.def.cls}, ${r.def.school})   ${process.env.AT ? `peak + ${process.env.AT} s` : r.rec.times.map((t) => `${t.toFixed(2)}s`).join(' · ')}` })));
    const file = `${outDir}/${tag}-${String(1 + i / per).padStart(2, '0')}.jpg`, buf = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(file, buf);
    console.log(file, buf.length, runs.map((r) => `${r.def.id.slice(9)}[${r.rec.stages.join(',')}]`).join(' '));
  }
  console.log(JSON.stringify(await page.evaluate(() => { const s = window.__stats(); return { calls: s.calls, tris: s.tris, programs: s.programs }; })));
  if (errors.length) console.log('PAGE ERRORS\n' + [...new Set(errors)].slice(0, 12).join('\n'));
} finally { await browser.close(); }
