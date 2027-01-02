// How well every move can be seen, by number. From game/: node qa/fx-score.mjs OUT.json [words]
// Plays each technique, Oath strike and shot, hit, status, creature blow, finale and ultimate on qa/fx-score-stage.js over dark,
// pale and busy green ground and measures what it changes in the picture: lit share of the view (area, %), strength of its
// clearest quarter in OKLab (con), share blown to white, how long it stays visible (flight included), and how much of the foe
// it hides: he is repainted, and what no longer changes on the screen is hidden. What only stands behind him does not count.
// SETS=tech,strike,closer,shot,hit,crit,react,erupt,lane,cone,spit,claw,brew,status,finale,ult,meet  ONLY=ids  Q=tier  W=240  CALM=1  FLASH=0..1  OTHER=1 (a teammate's)
// FROM / TO cut the list into parts; results are merged into OUT.json by move. SHEET=file keeps pictures (KEEP=all: every moment).
// CHROMIUM names the browser, VITE_CACHE_DIR the dev server's cache. `verdict()` is what "weak" means.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { ABILITIES_BY_OATH, KITS } from '../../shared/abilities.js';
import { STATUS_FX } from '../src/three/fx-palette.js';

export const ELEMENTS = ['fire', 'frost', 'storm', 'water', 'earth', 'wind', 'nature', 'poison', 'light', 'cosmic', 'shadow', 'blood', 'arcane', 'time', 'tech'];
const FLOOR = { con: .2, area: .6, time: .25, blown: .4, hide: .5 };
/** One move's row: its worst ground, and what is wrong there. */
export function verdict(r) {
  const why = [], out = { key: r.key, el: r.el, shape: r.shape }; let worst = 9;
  const small = ['hit', 'shot', 'spit', 'status', 'brew'].includes(r.shape) ? .25 : FLOOR.area;
  for (const g of ['dark', 'pale', 'green']) {
    const after = r.rows.filter((x) => x.t >= r.strike - .1), peak = after.reduce((a, b) => (Math.sqrt(b.g[g].area) * b.g[g].con > Math.sqrt(a.g[g].area) * a.g[g].con ? b : a), after[0]), p = peak.g[g];
    let time = 0; for (let i = 1; i < r.rows.length; i++) { const a = r.rows[i - 1], b = r.rows[i]; if (a.g[g].area > .2 && a.g[g].con > .12) time += b.t - a.t; }
    const hide = after[0]?.sight != null ? 1 - after.reduce((s, x) => s + (x.sight ?? 1), 0) / after.length : after.length ? after.reduce((s, x) => s + x.g[g].foe, 0) / after.length : 0, s = Math.sqrt(p.area) * p.con; worst = Math.min(worst, s);
    out[g] = { con: p.con, area: p.area, time: +time.toFixed(2), blown: p.blown, hide: +hide.toFixed(2), s: +s.toFixed(2) };
    if (p.con < FLOOR.con) why.push(`${g}: faint ${p.con}`); if (p.area < small) why.push(`${g}: small ${p.area}%`); if (time < FLOOR.time && !['hit', 'shot'].includes(r.shape)) why.push(`${g}: short ${time.toFixed(2)}s`);
    if (p.blown > FLOOR.blown) why.push(`${g}: blown ${p.blown}`); if (hide > FLOOR.hide && r.shape !== 'status') why.push(`${g}: hides foe ${hide.toFixed(2)}`);
    const at = r.rows.filter((x) => Math.abs(x.t - r.strike) < .2).some((x) => x.g[g].area > small * .6 && x.g[g].con > .12); if (!at) why.push(`${g}: nothing at the blow`);
    if (r.cast > .3) { const w = r.rows[0]; if (w.g[g].area < .15 || w.g[g].con < .1) why.push(`${g}: no wind-up`); }
  }
  return { ...out, score: +worst.toFixed(2), why, calls: r.calls, tris: r.tris, parts: r.parts };
}
if (process.argv[1]?.endsWith('fx-score.mjs')) {
  const [outFile = 'fx-score.json', words = ''] = process.argv.slice(2), env = process.env, sets = (env.SETS ?? 'tech').split(',');
  const kit = new Map(); for (const o of Object.values(KITS)) for (const c of ['ninja', 'sorcerer']) for (const k of o[c]) kit.set(k.id, k.castTime);
  const jobs = [];
  for (const s of sets) {
    if (s === 'tech' || s === 'kit') { for (const [oath, l] of Object.entries(ABILITIES_BY_OATH)) for (const a of l) if (s === 'tech' || kit.has(a.id)) jobs.push({ kind: 'tech', id: a.id, key: a.id, el: a.element, cast: kit.get(a.id) || .35, oath }); }
    else if (s === 'status') for (const k of Object.keys(STATUS_FX)) jobs.push({ kind: s, el: k, key: `status/${k}` });
    else if (s === 'ult') { const { ULTIMATES } = await import('../../shared/ultimates.js'), { record } = await import('./ultimate-record.mjs'); for (const d of ULTIMATES) if (!words || words.split(',').some((w) => d.id.includes(w))) jobs.push({ kind: s, key: d.id, el: d.school, rec: record(d) }); }
    else if (s === 'meet') { const { PLAN_KINDS } = await import('../src/three/meeting-fx.js'); for (const el of ELEMENTS) for (const answer of PLAN_KINDS) jobs.push({ kind: s, el, answer, key: `meet/${answer}/${el}` }); } // what woken matter does, and the three moments of a rite
    else for (const el of ELEMENTS) jobs.push({ kind: s, el, key: `${s}/${el}` });
  }
  const list = jobs.filter((j) => (!words || words.split(',').some((w) => j.key.includes(w))) && (!env.ONLY || env.ONLY.split(',').includes(j.key))).slice(+(env.FROM ?? 0), +(env.TO ?? 1e9));
  if (env.LIST) { console.log(list.length); process.exit(0); }
  const { createServer } = await import('vite'), { chromium } = await import('playwright');
  const done = existsSync(outFile) ? JSON.parse(readFileSync(outFile, 'utf8')) : {}, fresh = [], errors = new Map();
  const server = await createServer({ server: { host: '127.0.0.1', hmr: false, port: 0, watch: null }, cacheDir: env.VITE_CACHE_DIR, logLevel: 'error' }); await server.listen();
  const browser = await chromium.launch({ executablePath: env.CHROMIUM, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-gpu-blocklist'] });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 240 } }), note = (t) => errors.set(t.slice(0, 260), (errors.get(t.slice(0, 260)) ?? 0) + 1);
    page.on('pageerror', (e) => note(String(e))); page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|fallback to software/.test(m.text())) note(m.text()); });
    await page.route('**/score.html*', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Score</title><body><script type="module" src="/qa/fx-score-stage.js"></script>' }));
    await page.goto(`${server.resolvedUrls.local[0]}score.html?${new URLSearchParams({ q: env.Q ?? 'high', w: env.W ?? 240, calm: env.CALM ?? '', flash: env.FLASH ?? 1 })}`); await page.waitForFunction('window.__done === true', null, { timeout: 180000 });
    for (const j of list) {
      const r = await page.evaluate((x) => Promise.race([window.__play(x), new Promise((n) => setTimeout(() => n({ key: x.key, stuck: true }), 90000))]), { ...j, keep: env.SHEET ? env.KEEP ?? 'best' : '', other: env.OTHER === '1' }).catch((e) => ({ key: j.key, error: String(e).slice(0, 200) }));
      if (!r.rows) { console.log('FAILED', JSON.stringify(r)); continue; } done[j.key] = r; fresh.push(r); if (fresh.length % 20 === 0) writeFileSync(outFile, JSON.stringify(done));
    }
    writeFileSync(outFile, JSON.stringify(done));
    if (env.SHEET) { const cols = env.KEEP === 'all' ? 1 : +(env.COLS ?? 2), grounds = (env.GROUNDS ?? 'dark,pale,green').split(','), per = +(env.PER ?? 24); for (let i = 0; i < fresh.length; i += per) { const url = await page.evaluate(([k, c, g]) => window.__sheet(k, c, g), [fresh.slice(i, i + per).map((r) => r.key), cols, grounds]), f = env.SHEET.replace(/(\.jpg)?$/, `${fresh.length > per ? `-${1 + i / per}` : ''}.jpg`); writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log(f); } }
  } finally { await browser.close(); await server.close(); }
  const rows = fresh.map(verdict).sort((a, b) => a.score - b.score), weak = rows.filter((r) => r.why.length);
  for (const r of rows.slice(0, +(env.TOP ?? 25))) console.log(`${r.key.padEnd(34)} ${String(r.el).padEnd(8)} ${String(r.shape).padEnd(8)} ${String(r.score).padStart(5)}  ${['dark', 'pale', 'green'].map((g) => `${r[g].con}/${r[g].area}%/${r[g].time}s`).join('  ')}  ${r.why.join('; ')}`);
  console.log(`${fresh.length} measured, ${weak.length} weak, ${(fresh.reduce((s, r) => s + r.ms, 0) / 1000).toFixed(0)} s`);
  if (errors.size) console.log('PAGE ' + [...errors].slice(0, 8).map(([t, n]) => `${n}x ${t}`).join('\nPAGE '));
}
