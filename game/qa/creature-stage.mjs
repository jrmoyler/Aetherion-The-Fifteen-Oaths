// Review sheets for creatures and bosses. From game/:  CHROMIUM=/usr/bin/google-chrome node qa/creature-stage.mjs [before|after|stills|all]
// Staged frames on SwiftShader: they show shape, colour and pose, not frame rate, and not a real GPU's shading.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { CREATURES, ARCHETYPES, WILDLIFE, STORY_BOSSES } from '../../shared/creatures.js';
import { ALTERED, GUARDIANS } from '../../shared/own-bodies.js';
import { OATHS } from '../../shared/oaths.js';

const mode = process.argv[2] ?? 'after', only = process.argv[3];
const out = process.env.OUT || '../docs/upgrades/evidence/connect-and-play/creatures'; mkdirSync(out, { recursive: true });
const TIERS = ['common', 'veteran', 'elite'], before = mode === 'before';
const pick = (arch, role) => CREATURES.find((c) => c.archetype === arch && c.role === role) ?? CREATURES.find((c) => c.archetype === arch && c.role !== 'boss') ?? CREATURES.find((c) => c.archetype === arch);
const archetypes = Object.keys(ARCHETYPES);
const tierSpecs = (list) => list.flatMap((arch) => TIERS.map((role) => { const c = pick(arch, role); return { id: c.id, role, before, label: `${arch} · ${role}`, hero: false }; }));
const bosses = CREATURES.filter((c) => c.role === 'boss');
const jobs = {
  'tiers-a': () => ({ specs: tierSpecs(archetypes.slice(0, 6)), cols: 6, cell: 250, title: `Archetypes × tier (${mode}) 1/2` }),
  'tiers-b': () => ({ specs: tierSpecs(archetypes.slice(6)), cols: 6, cell: 250, title: `Archetypes × tier (${mode}) 2/2` }),
  'bosses-a': () => ({ specs: bosses.slice(0, 8).map((c) => ({ id: c.id, before, hero: true, label: c.name })), cols: 4, cell: 330, title: `Oath bosses 01–08 (${mode}), grey figure = hero height` }),
  'bosses-b': () => ({ specs: bosses.slice(8).map((c) => ({ id: c.id, before, hero: true, label: c.name })), cols: 4, cell: 330, title: `Oath bosses 09–15 (${mode}), grey figure = hero height` }),
};
const afterOnly = {
  'huntables': () => ({ specs: WILDLIFE.map((c) => ({ id: c.id, label: c.name })), cols: 6, cell: 240, title: 'What the realms hunt' }),
  ...Object.fromEntries([['altered', ALTERED], ['guardians', GUARDIANS]].flatMap(([n, list]) => [[n, () => ({ specs: list.flatMap((c) => [{ id: c.id, hero: true, label: c.name }, { id: c.id, yaw: 3.7, label: 'behind' }]), cols: 6, cell: 260, title: n })],
    [`moves-${n}`, () => ({ specs: list.flatMap((c) => { const m = c.moves[0]; return [{ id: c.id, pose: 'strike', move: m.as, wind: m.wind, at: m.wind * .9, yaw: 1.25, label: `${m.label} · gathers` }, { id: c.id, pose: 'strike', move: m.as, wind: m.wind, at: m.wind + .06, yaw: 1.25, label: 'lands' }, { id: c.id, event: 'down', at: 2, label: 'down' }]; }), cols: 6, cell: 260, title: `${n}: one marked move each` })]])),
  'boss-phases': () => ({ specs: bosses.flatMap((c) => [{ id: c.id, phase: 3, hero: true, label: `${c.name} · final phase` }]), cols: 5, cell: 264, title: 'Oath bosses, final phase' }),
  'oath-dress': () => ({ specs: OATHS.map((o) => ({ id: 'ember-hound', oathDress: o.id, label: `hound · ${o.element}` })), cols: 5, cell: 264, title: 'One hound in fifteen realms (code-built Oath dress)' }),
  'affixes': () => ({ specs: ['shielded', 'volatile', 'hasted', 'linked', 'vampiric', 'frenzied'].map((a) => ({ id: 'slag-golem', role: 'elite', afx: [a], label: a })).concat([{ id: 'slag-golem', role: 'elite', sc: 1.2, warden: true, label: 'Rift Warden' }, { id: 'slag-golem', role: 'boss', herald: true, sc: .7, label: 'Herald' }]), cols: 4, cell: 300, title: 'Elite affixes, Rift Warden, Herald' }),
  'affix-far': () => ({ specs: ['none', 'shielded', 'volatile', 'hasted', 'linked', 'vampiric', 'frenzied', 'regen', 'thorns'].flatMap((a) => [{ id: 'slag-golem', role: 'elite', afx: [a], label: a, sub: '20 m, game field of view', far: 20 }, { id: 'ember-hound', role: 'elite', afx: [a], label: a, sub: '20 m, game field of view', far: 20 }]).filter((x) => x.label !== 'none' || (x.afx = null, true)), cols: 6, cell: 250, title: 'Affixes at 20 m' }),
  'pets': () => ({ specs: [], cols: 4, cell: 300, title: 'Pets' }),
  'flight': () => ({ specs: [{ id: 'cinder-drake', pose: 'air', height: 6, label: 'drake aloft, 6 m' }, { id: 'furnace-wyrm-vahl', pose: 'air', height: 8, hero: true, label: 'Furnace Witness aloft, 8 m' }, { id: pick('raptor', 'common').id, pose: 'air', height: 5, label: 'raptor aloft, 5 m' }, { id: pick('wraith', 'veteran').id, pose: 'air', height: 1.2, label: 'wraith hovering' }, { id: pick('wisp', 'veteran').id, pose: 'air', height: 1.6, label: 'wisp hovering' }, { id: 'crimson-rite', pose: 'air', height: 8, hero: true, label: 'Crimson Rite aloft' }], cols: 3, cell: 380, title: 'Flight and hover (shadow on the ground below)' }),
  'strike': () => ({ specs: [['ember-hound', 'bite', .7], ['cinder-drake', 'breath', 1.1], ['slag-golem', 'slam', 1.2], [pick('boar', 'common').id, 'charge', 1]].flatMap(([id, move, wind]) => [{ id, pose: 'strike', move, wind, at: 0.02, label: `${move} · start` }, { id, pose: 'strike', move, wind, at: wind * .85, label: `${move} · anticipation` }, { id, pose: 'strike', move, wind, at: wind + .03, label: `${move} · contact (t = wind)` }]), cols: 3, cell: 330, title: 'Strikes: start, anticipation, contact' }),
};
// Large review of chosen bosses:  BOSS=gravemass,seraph node qa/creature-stage.mjs review [views|silhouette|events|strike]
const chosen = (process.env.BOSS ?? '').split(',').filter(Boolean), CELL = +(process.env.CELL || 620);
const picked = [...bosses, ...(chosen.length ? STORY_BOSSES : [])].filter((c) => !chosen.length || chosen.some((k) => c.id.includes(k)));
const review = mode !== 'review' ? null : {
  views: () => picked.map((c) => [c.id, { specs: [{ id: c.id, hero: true, label: c.name }, { id: c.id, yaw: 0, label: 'front' }, { id: c.id, yaw: 2.6, label: 'back' }, { id: c.id, phase: 3, hero: true, label: 'final form' }], cols: 2, cell: CELL }]),
  silhouette: () => [['silhouettes', { specs: picked.flatMap((c) => [{ id: c.id, silhouette: true, label: c.name }]), cols: 5, cell: +(process.env.CELL || 300) }]],
  events: () => picked.map((c) => [c.id + '-events', { specs: [['intro', .35], ['intro', .9], ['intro', 1.5], ['phase', .3], ['phase', .8], ['phase', 1.6], ['down', .5], ['down', 1.4], ['down', 2.6]].map(([event, at]) => ({ id: c.id, event, at, label: `${event} +${at} s` })), cols: 3, cell: +(process.env.CELL || 420) }]),
  strike: () => picked.map((c) => [c.id + '-strike', { specs: [.05, .5, .95].map((at) => ({ id: c.id, pose: 'strike', move: process.env.MOVE || 'slam', wind: 1.1, at: at * 1.1, label: `wind-up ${Math.round(at * 100)}%` })), cols: 3, cell: 500 }]),
};
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-gpu-blocklist'] });
const server = await createServer({ server: { host: '127.0.0.1', hmr: false, port: 0 } }); await server.listen();
const report = {};
try {
  const p = await browser.newPage();
  p.on('console', (m) => { if (['warning', 'error'].includes(m.type()) && !/GPU stall|GL Driver|Automatic fallback/.test(m.text())) console.log('[page]', m.text().slice(0, 400)); });
  p.on('pageerror', (e) => { console.error('[pageerror]', e.message); process.exitCode = 1; });
  await p.route('**/stage.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Creature stage</title>' }));
  await p.goto(server.resolvedUrls.local[0] + 'stage.html');
  await p.evaluate(async () => { window.stage = await import('/src/three/creature/stage.js'); });
  const all = review ? Object.fromEntries((review[only ?? 'views']()).map(([k, j]) => [k, () => j])) : { ...jobs, ...(before ? {} : afterOnly) };
  if (!before && !review) { const pets = await p.evaluate(async () => { const r = await import('/src/three/creature/pets.js'); return Object.keys(r.PET_BODIES).slice(0, 8); }).catch(() => []); const s = pets.map((id) => ({ id: 'pet', pet: id, hero: true, label: id })); afterOnly.pets = () => ({ specs: s, cols: 4, cell: 300, title: 'Pets (friendly tint, smaller than a hero)' }); all.pets = afterOnly.pets; }
  for (const [name, make] of Object.entries(all)) {
    if (only && !review && !name.startsWith(only)) continue;
    const job = make(); if (!job.specs.length) continue;
    const t0 = Date.now();
    const res = await p.evaluate(([specs, o]) => window.stage.sheet(specs, o), [job.specs, { cols: job.cols, cell: job.cell, title: job.title, quality: process.env.Q || 'high', jpeg: +(process.env.JPEG || .78) }]);
    const file = `${out}/${review ? 'review' : before ? 'before' : 'after'}-${name}.jpg`, buf = Buffer.from(res.data.split(',')[1], 'base64');
    writeFileSync(file, buf); report[name] = res.info;
    console.log(name, (buf.length / 1024).toFixed(0) + ' KB', ((Date.now() - t0) / 1000).toFixed(0) + ' s');
  }
  if (review) console.log(Object.values(report).flat().map((i) => `${i.id} ${i.tris}/${i.draws} kit ${i.extra?.tris}/${i.extra?.draws}`).join('\n'));
  writeFileSync(`${process.env.REPORT || '/tmp'}/creature-stage-${mode}.json`, JSON.stringify(report, null, 1));
} finally { await browser.close(); await server.close(); }
