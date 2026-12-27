// Contact sheets of heroes, weapons and townsfolk. From game/: node qa/cast-sheet.mjs OUTDIR [heroes|crouch|weapons|rarity|travel|folk|street] [filter]
// Staged on SwiftShader: shape, pose and colour, not frame rate. CHROMIUM names the browser. ROWS=6 sets rows per sheet.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { OATHS } from '../../shared/oaths.js';
import { ARSENAL_WEAPONS } from '../../shared/arsenal.js';
const [out = '.', set = 'heroes', filter = ''] = process.argv.slice(2), env = process.env; mkdirSync(out, { recursive: true });
const heroes = OATHS.flatMap((o) => ['ninja', 'sorcerer'].map((cls) => ({ oath: o.id, cls, id: `${o.id}-${cls}` }))).filter((h) => !filter || filter.split(',').some((f) => h.id.includes(f)));
const near = { dist: 4.9, look: [0, 1, 0] };
const SHOTS = {
  heroes: [['idle', { ...near }], ['back', { ...near, yaw: 3.6 }], ['run', { ...near, speed: 6, at: .3, yaw: 1.2 }], ['sprint', { ...near, speed: 9, at: .4, yaw: 2.4 }], ['attack', { ...near, clip: 'attack_1', at: .28 }], ['slam', { ...near, clip: 'heavy_slam', at: .55, yaw: 1.1 }], ['cast aoe', { ...near, clip: 'cast_aoe', at: .6 }], ['dodge', { ...near, state: 'dodge', at: .25, yaw: 1.2 }], ['play camera', { dist: 7.5, rise: 2.2, fov: 55, yaw: 2.9 }]],
  crouch: [.2, .4, .6, .8, 1].map((at) => [`cast_aoe ${at}`, { ...near, clip: 'cast_aoe', at, yaw: .3 }]).concat([.3, .5, .7, .9].map((at) => [`slam ${at}`, { ...near, clip: 'heavy_slam', at, yaw: .9 }])),
};
const jobs = [];
if (SHOTS[set]) jobs.push(...heroes.map((h) => ({ label: h.id, who: { oath: h.oath, cls: h.cls }, shots: SHOTS[set].map((s) => s[1]) })));
const play = { dist: 5.6, rise: 1.5, fov: 40 }, wants = (id) => !filter || filter.split(',').some((f) => id.includes(f));
if (set === 'weapons') for (const [i, id] of Object.keys(ARSENAL_WEAPONS).filter(wants).entries()) { const h = heroes[i % 30] ?? { oath: 'oath-01', cls: 'ninja' }; jobs.push({ label: id.slice(8), who: { oath: h.oath, cls: h.cls, weapon: id }, shots: [{ dist: 2.6, look: [0, 1, 0] }, { ...play, yaw: 2.9 }, { ...near, yaw: 1.1, clip: 'attack_1', at: .28 }] }); }
if (set === 'rarity') for (const id of filter ? Object.keys(ARSENAL_WEAPONS).filter(wants) : ['swords/longsword', 'short_blades/dagger', 'polearms/glaive', 'casting_implements/oak-staff', 'heavy_impact/warhammer'].map((k) => `arsenal:${k}`)) for (const [light, name] of [['studio', ''], ['pale', ' · pale']]) jobs.push({ label: id.slice(8) + name, tiers: [0, 1, 2, 3, 4].map((rarity) => ({ oath: 'oath-04', cls: 'ninja', weapon: id, rarity, element: 'water' })), shots: [{ ...play, dist: 5, fov: 40, yaw: 2.5, light }] });
if (set === 'travel') for (const h of heroes.filter((_, i) => filter || i % 5 === 0)) for (const [travel, pace] of [['ride', 0], ['ride', 12], ['glide', 16]]) { const v = travel === 'ride' ? { dist: 8, look: [0, 1.4, 0] } : { dist: 10, look: [0, 1.6, 0] }; jobs.push({ label: `${h.id} ${travel} ${pace}`, who: { oath: h.oath, cls: h.cls, travel, pace }, shots: [{ ...v, yaw: 1.3 }, { ...v, yaw: .4 }, { ...v, yaw: 2.7, rise: 2.4 }, { ...v, yaw: 1.7, dist: v.dist * .5, rise: .1 }, { ...v, yaw: 3.1, rise: travel === 'glide' ? 4.5 : .8 }] }); }
if (set === 'folk') for (const o of OATHS.filter((x) => wants(x.id))) for (const role of ['Oathkeeper', 'Quartermaster']) jobs.push({ label: `${o.id} ${role}`, who: { folk: 'folk', role, oath: o.id }, shots: [{ ...near }, { ...near, yaw: 3.4 }, { ...near, speed: 1.6, at: .3, yaw: 1.2 }, { ...near, speed: 1.6, at: .6, yaw: 2 }, { ...near, clip: 'emote_bow', at: .6 }] });
if (set === 'street') for (const [i, job] of ['porter', 'minstrel', 'scribe', 'baker', 'pilgrim', 'courier', 'guard', 'sweeper'].entries()) jobs.push({ label: job, who: { citizen: job, seed: i * 7 + 1, oath: OATHS[i * 2 % 15].id }, shots: [...[0, 1.5, 1.5, 1.5].map((at) => ({ ...near, at })), { ...near, gaze: .9, at: .5 }, { ...near, speed: 1.2, at: 1, yaw: 1.2 }, { ...near, fear: 1, at: .8 }] });
if (env.SPEC) jobs.push(...JSON.parse(env.SPEC));
const browser = await chromium.launch({ executablePath: env.CHROMIUM, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-gpu-blocklist'] });
const server = await createServer({ server: { host: '127.0.0.1', hmr: false, port: 0 }, cacheDir: env.VITE_CACHE_DIR, logLevel: 'error' }); await server.listen();
try {
  const p = await browser.newPage(); p.on('pageerror', (e) => { console.error('[pageerror]', e.message); process.exitCode = 1; });
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') { const t = m.text(); if (!/GPU stall|GL Driver|Automatic fallback/.test(t)) console.log('[page]', t.slice(0, 300)); } });
  await p.route('**/cast.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Cast</title>' })); await p.goto(server.resolvedUrls.local[0] + 'cast.html');
  await p.evaluate(async () => { window.cast = await import('/qa/cast-stage.js'); });
  const n = +(env.ROWS ?? 5), cell = (env.CELL ?? '230x290').split('x').map(Number);
  for (let i = 0; i < jobs.length; i += n) {
    const t0 = Date.now(), url = await p.evaluate(([rows, o]) => window.cast.sheet(rows, o), [jobs.slice(i, i + n), { cell, heads: (SHOTS[set] ?? []).map((s) => s[0]) }]);
    const file = `${out}/${env.NAME ?? set}-${1 + i / n}.jpg`; writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); console.log(file, ((Date.now() - t0) / 1000).toFixed(0) + ' s');
  }
} finally { await browser.close(); await server.close(); }
