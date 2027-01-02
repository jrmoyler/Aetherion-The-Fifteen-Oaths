// The war grounds in words: the terms come before the choice, and every prompt matches what the realm would do.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GROUNDS, GROUND_BY_ID, LIVE, PHASES } from '../../../shared/wars.js';
import { bookView, groundView, phaseWord, trackerView, warAction } from './warsView.js';
import { createSim } from '../../../shared/sim/index.js';

const quiet = { grounds: GROUNDS.map((g) => ({ id: g.id, phase: null, until: null, rest: null, practice: false, seats: [], lease: null })), match: null, full: true };
test('every ground says what it is, what is at stake, how it is settled and how to leave, before anybody signs', () => {
  for (const g of GROUNDS) {
    const v = groundView(g.id, quiet, { level: 12, materials: { stone: 7, timber: 30 } });
    assert.equal(v.state, 'open'); assert.equal(v.why, null); assert.equal(v.sides.length, g.sides.length); assert.ok(v.tie.length > 40 && v.what.length > 40); assert.equal(v.stakes.length, 3);
    assert.match(v.stakes.join(' '), /Nobody loses gold/); assert.match(v.stakes.join(' '), /walk away at any time/); assert.ok(PHASES[g.mode].every((p) => phaseWord(p) !== 'Open'));
  }
  const v = groundView('keep', quiet, { level: 12, materials: { stone: 7, timber: 30 } }); assert.equal(v.pledge[0].max, 2); assert.equal(v.pledge[1].max, 6);
  assert.match(groundView('keep', quiet, { level: 3 }).why, /level 9/); assert.equal(groundView('nowhere', undefined).id, 'keep');
});
test('the tracker and the prompts read a real match, side by side with the realm', () => {
  const sim = createSim({ seed: 15015, bots: 0, campsPerRegion: 1, firstEventMs: 1e9, riftFirstMs: 1e9, allowSpawnParam: true, wars: null }), S = sim._S;
  sim.addPlayer('h', { oath: 'oath-09', cls: 'ninja', name: 'Wren', spawn: { x: 700, z: -700 } }, { oath: 'oath-09', cls: 'ninja', lvl: 12 }); let you = null; const ents = new Map();
  const run = (n) => { for (let i = 0; i < n; i++) for (const { msg } of sim.tick(.05)) { if (msg.you) you = { ...you, ...msg.you }; for (const e of msg.ents ?? []) ents.set(e.id, { ...ents.get(e.id), ...e }); } };
  const say = (m) => { S.t += 1000; sim.handle('h', m); };
  say({ t: 'war', op: 'join', id: 'keep', n: 1 }); run(10); assert.equal(groundView('keep', you.wars, { level: 12 }).state, 'signed'); assert.match(trackerView(you.wars, S.serverTime()).line, /Wardens/);
  say({ t: 'war', op: 'ready' }); run(20); const f = S.wars.grounds.get('keep'), m = f.match; for (const b of m.bots) S.players.get(b).brain = { next: Infinity };
  assert.ok(Object.hasOwn(you.wars.match, 'phase')); m.until = S.t; run(20); assert.ok(LIVE.has(you.wars.match.phase));
  const t = trackerView(you.wars, S.serverTime()); assert.deepEqual(t.rows.map((r) => r.name), ['Gate', 'Cracked wall']); assert.match(t.note, /Repairs left: 6/);
  const e = (k) => ents.get(`war-keep-${k}`) ?? { ...f.parts.get(k).pub, id: f.parts.get(k).id };
  assert.equal(warAction(e('gate'), you), null, 'a whole gate needs nothing'); m.pieces.gate.hp = 100; run(20); assert.match(warAction(e('gate'), you).label, /Mend the gate \(6 left\)/);
  assert.match(warAction(e('engine'), you).label, /Break/); assert.match(warAction(e('depot1'), you).label, /Take a load/); assert.equal(warAction(e('store0'), you), null); assert.equal(warAction(e('board'), you), null);
  assert.equal(warAction(e('engine'), { wars: { match: null } }), null, 'whoever is not in it is offered nothing'); assert.equal(warAction(e('board'), { wars: { match: null } }).open, 'wars');
  m.pieces.gate.mended = 1; run(20); assert.ok(warAction(e('gate'), you).idle);
});
test('no side is told apart by colour alone', () => { for (const g of GROUNDS) assert.equal(new Set(g.sides).size, g.sides.length); assert.equal(Object.keys(GROUND_BY_ID).length, 3); });
test('looking on, the book and the work are put in plain words', () => {
  const sim = createSim({ seed: 15015, bots: 0, campsPerRegion: 1, firstEventMs: 1e9, riftFirstMs: 1e9, allowSpawnParam: true, wars: null }), S = sim._S, add = (id) => sim.addPlayer(id, { oath: 'oath-09', cls: 'ninja', name: id === 'h' ? 'Wren' : 'Sable', spawn: { x: 700, z: -700 } }, { oath: 'oath-09', cls: 'ninja', lvl: 12 }); add('h'); add('eye');
  const you = {}; let book = null; const run = (n) => { for (let i = 0; i < n; i++) for (const { to, msg } of sim.tick(.05)) { if (msg.you) you[to] = { ...you[to], ...msg.you }; if (msg.t === 'ev' && msg.e.op === 'book') book = msg.e; } }, say = (id, m) => { S.t += 1000; sim.handle(id, { t: 'war', ...m }); };
  say('h', { op: 'join', id: 'fords', n: 0 }); say('h', { op: 'ready' }); run(20); assert.ok(groundView('fords', you.eye.wars, { level: 12 }).canWatch); assert.equal(groundView('fords', you.h.wars, { level: 12 }).canWatch, false);
  say('eye', { op: 'watch', id: 'fords' }); run(40); const t = trackerView(you.eye.wars, S.serverTime()); assert.match(t.line, /looking on/); assert.equal(t.rows.length, 2); assert.ok(t.rows.every((r) => !r.mine)); assert.equal(groundView('fords', you.eye.wars, { level: 12 }).state, 'watch');
  const m = S.wars.grounds.get('fords').match; m.until = S.t; run(10); m.seats.forEach((s) => { s.deed = 60; }); m.sides[0].score = m.g.goal; run(20); assert.match(trackerView(you.eye.wars, S.serverTime()).line, /The West road won\.$/);
  const v = groundView('fords', you.h.wars, { level: 12 }); assert.equal(v.work.pick.length, 3); assert.equal(groundView('fords', you.eye.wars, { level: 12 }).work.pick, null);
  say('h', { op: 'look' }); run(2); const b = bookView(book, S.serverTime()); assert.equal(b.past.length, 1); assert.match(b.past[0].what, /The West road won: Wren/); assert.deepEqual(b.mine[0][0], 'Standing'); assert.match(b.seasons[0].rows[0][1], /1 match\. Won most by Wren \(1\)/); assert.match(b.season, /nothing is paid/);
});
test('only the match is on screen while it runs, and every card that steps aside is a real one', async () => {
  const { readFileSync, readdirSync } = await import('node:fs'), here = new URL('./', import.meta.url), css = readFileSync(new URL('wars.css', here), 'utf8'), rule = css.match(/#ui\.has-war :is\(([^)]+)\) \{ display: none; \}/)[1];
  const code = ['', 'connect/', 'openworld/', 'social/'].flatMap((d) => readdirSync(new URL(d, here)).filter((f) => f.endsWith('.js')).map((f) => readFileSync(new URL(d + f, here), 'utf8'))).join('\n'), names = rule.split(',').map((s) => s.trim().slice(1));
  for (const n of ['ae-quests', 'rf-tracker', 'cn-cta', 'ae-story-objective', 'ae-guide']) assert.ok(names.includes(n), n);
  for (const n of names) assert.match(code, new RegExp(`['" ]${n}['" ]`), n);
});
