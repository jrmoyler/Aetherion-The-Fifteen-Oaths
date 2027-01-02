// Homes that are kept, and the trades worked in them (shared/homes.js, shared/trades.js, shared/sim/home.js).
import { UNLOCK_BY_ID } from '../../shared/unlocks.js';
import { HOME_LEVEL } from '../../shared/homes.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { OATHS } from '../../shared/oaths.js';
import { MATERIALS, RECIPES } from '../../shared/crafting.js';
import { heightAt, roadInfo, waterLevelAt } from '../../shared/terrain.js';
import { FOOT, HOMES, HOME_PLOTS, HOME_PRICE, LAMP_MAX, PIECES, PIECE_MAX, gateOf, inRoom, lanesOf, outOf, readKit, readPieces, refusal, settle, writeKit } from '../../shared/homes.js';
import { cleared, homeGround } from '../../shared/home-ground.js';
import { CALLS, TRADES, TRADE_RANKS, WORK, batchOf, batchPlan, rankOf, servicePlan } from '../../shared/trades.js';
import * as wilds from '../../shared/sim/wilds.js';
import * as camp from '../../shared/sim/camp.js';
import * as home from '../../shared/sim/home.js';
import { validate } from '../lib/validate.js';

const make = (opts = {}) => createSim({ seed: 15015, bots: 0, firstEventMs: 1e12, clock: () => 1.7e12, ...opts });
const run = (sim, s) => { const out = []; for (let i = 0; i < Math.round(s * 20); i++) out.push(...sim.tick(.05)); return out; };
function join(sim, oath = 'oath-09', saved = null, id = 'p1') { sim.addPlayer(id, { t: 'hello', name: `Tester ${id}`, oath, cls: 'ninja', token: id.charCodeAt(1).toString(16).repeat(16) }, saved); const p = sim._S.players.get(id); if (!saved) p.lvl = 5; return p; }
const send = (sim, p, m) => { const v = validate({ t: 'home', ...m }); assert.ok(v, `validator rejects ${JSON.stringify(m)}`); sim.handle(p.id, v); return run(sim, .6).filter((o) => o.to === p.id && o.msg.t === 'ev' && o.msg.e.type === 'system').map((o) => o.msg.e.text).join(' | '); };
const at = (S, p, [x, z]) => { S.place(p, x, z, 'test'); p.combatUntil = 0; };
const toYard = (S, p, oath) => at(S, p, [HOME_PLOTS[oath].yard[0] + 2, HOME_PLOTS[oath].yard[1]]);
const site = (S, p, oath) => S.homes.sites.get(p.id).find((s) => s.oath === oath);
const indoors = (S, p, s, lx = HOMES[s.oath].door, lz = -2) => { at(S, p, outOf(s.plot, lx, lz)); p.y = s.plot[3]; };
function settled(sim, oath, id = 'p1', own = oath) { const S = sim._S, p = join(sim, own, null, id); toYard(S, p, oath); send(sim, p, { op: 'claim', oath }); const s = site(S, p, oath); indoors(S, p, s); return { S, p, s }; }
/** A free spot for a piece in a home. */
function spot(oath, pieces, kind) { for (let x = -7; x <= 7; x += .5) for (let z = -6; z <= 6; z += .5) for (const r of [0, 6]) { const q = settle(kind, x, z, r); if (!refusal(oath, pieces, q)) return q; } throw new Error(`no room for ${kind} in ${oath}`); }

test('every realm has a yard and eight level, dry plots outside the ward, off the road and off each other', () => {
  for (const o of OATHS) {
    const { yard, plots } = HOME_PLOTS[o.id]; assert.equal(plots.length, 8, o.id);
    for (const [x, z, ry, y] of [yard, ...plots]) {
      assert.ok(Math.hypot(x - o.center[0], z - o.center[1]) > 155, `${o.id} past the ward`); assert.ok(roadInfo(x, z).d > 7); assert.ok(y > heightAt(x, z), 'the floor stands over the ground'); assert.ok(heightAt(x, z) > waterLevelAt(x, z) + .5);
      assert.ok(homeGround(x, z) && cleared(x, z));
    }
    for (let i = 0; i < 8; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(plots[i][0] - plots[j][0], plots[i][1] - plots[j][1]) > 24);
  }
});

test('all fifteen forms have a doorway, a way in, room for a household and one furnishing of their own', () => {
  for (const o of OATHS) {
    const h = HOMES[o.id]; assert.equal(h.id, `housing-${String(o.index).padStart(2, '0')}`);
    assert.ok(Math.abs(h.door) + 1.3 <= FOOT.hw); assert.ok(inRoom(h, h.hearth[0], h.hearth[1]) , `${o.id} the hearth is indoors`);
    const pieces = []; for (const k of ['bed', 'table', 'chair', 'chair', 'lamp', 'rug', 'chest', 'shelf', 'desk', `fine-${o.index}`, `mark-${o.index}`, 'planter', 'tree']) pieces.push(spot(o.id, pieces, k));
    assert.match(refusal(o.id, pieces, settle('chair', h.door, 5.5, 0)), /way in/); assert.ok(refusal(o.id, pieces, settle('chair', h.post[0], h.post[1], 0))); assert.match(refusal(o.id, pieces, settle('bed', 9, 9, 0)), /edge/);
    assert.match(refusal(o.id, pieces, settle('stool', pieces[1][1], pieces[1][2], 0)), /Long Table/); assert.equal(refusal(o.id, pieces, pieces[1], 1), null, 'a piece is not in its own way');
    assert.deepEqual(readKit(writeKit(pieces)), pieces); assert.equal(lanesOf(o.id).length, 6);
  }
  for (const d of Object.values(PIECES)) for (const m of Object.keys(d.cost)) assert.ok(MATERIALS[m], m);
});

test('a home is asked for at the yard, given once for nothing, bought after that, and refused in plain words', () => {
  const sim = make(), S = sim._S, p = join(sim, 'oath-04'); p.lvl = 2; toYard(S, p, 'oath-04');
  assert.match(send(sim, p, { op: 'claim', oath: 'oath-04' }), /level 4/); p.lvl = 4; at(S, p, OATHS[3].center); assert.match(send(sim, p, { op: 'claim', oath: 'oath-04' }), /steward's board/);
  toYard(S, p, 'oath-04'); const gold = p.gold; assert.match(send(sim, p, { op: 'claim', oath: 'oath-04' }), /yours, and stays yours/); assert.equal(p.gold, gold); assert.equal(p.home.store.bed, 1);
  toYard(S, p, 'oath-09'); p.gold = HOME_PRICE - 1; assert.match(send(sim, p, { op: 'claim', oath: 'oath-09' }), /once/); p.gold = HOME_PRICE; send(sim, p, { op: 'claim', oath: 'oath-09' }); assert.equal(p.gold, 0);
  assert.deepEqual(Object.keys(p.home.homes), ['oath-04', 'oath-09']); assert.equal(S.homes.sites.get(p.id).length, 2);
});

test('a home moves to other ground whole, or stays where it is', () => {
  const sim = make(), { S, p, s } = settled(sim, 'oath-09'), q = spot('oath-09', s.rec.pieces, 'bed'), from = s.n; send(sim, p, { op: 'place', kind: 'bed', x: q[1], z: q[2], ry: q[3], id: s.e.id, option: String(s.rec.rev) }); const pieces = JSON.stringify(s.rec.pieces), store = JSON.stringify(p.home.store);
  assert.match(send(sim, p, { op: 'resettle', oath: 'oath-09' }), /steward's board/); toYard(S, p, 'oath-09'); assert.match(send(sim, p, { op: 'resettle', oath: 'oath-09' }), /other ground now/);
  const t = site(S, p, 'oath-09'); assert.notEqual(t.n, from); assert.equal(p.home.homes['oath-09'].plot, t.n); assert.equal(JSON.stringify(t.rec.pieces), pieces); assert.equal(JSON.stringify(p.home.store), store); assert.equal(S.homes.taken['oath-09'].filter(Boolean).length, 1); assert.equal(S.homes.sites.get(p.id).length, 1);
  S.homes.taken['oath-09'] = S.homes.taken['oath-09'].map((v) => v ?? 'other'); assert.match(send(sim, p, { op: 'resettle', oath: 'oath-09' }), /stays where it is/); assert.equal(site(S, p, 'oath-09').n, t.n);
});

test('a home comes back as it was left, on any plot, and neither standing, absence nor a full lane takes it', () => {
  const sim = make(), { S, p, s } = settled(sim, 'oath-07'); for (const k of ['bed', 'table', 'lamp']) { const q = spot('oath-07', s.rec.pieces, k); send(sim, p, { op: 'place', kind: k, x: q[1], z: q[2], ry: q[3], id: s.e.id, option: String(s.rec.rev) }); }
  assert.equal(s.rec.pieces.length, 3); p.covenant.standing['oath-07'] = -90; send(sim, p, { op: 'door', oath: 'oath-07', option: 'closed' });
  const saved = JSON.parse(JSON.stringify(sim.removePlayer('p1'))); assert.equal(S.homes.sites.size, 0); assert.ok(S.homes.taken['oath-07'].every((t) => t == null));
  S.homes.taken['oath-07'].fill('other'); const q = join(sim, 'oath-07', saved); assert.equal(S.homes.sites.has(q.id), false, 'it waits'); assert.equal(q.home.homes['oath-07'].pieces.length, 3);
  S.homes.taken['oath-07'][5] = null; run(sim, 1); assert.equal(site(S, q, 'oath-07').n, 5); assert.deepEqual(q.home.homes['oath-07'].pieces, saved.home.homes['oath-07'].pieces); assert.equal(q.home.homes['oath-07'].door, 'closed'); assert.equal(q.home.store.chair, 2);
});

test('furnishing is conserved through placing, moving, lifting, clearing and every step back and forward', () => {
  const sim = make(), { p, s } = settled(sim, 'oath-01'), total = () => { const n = { ...p.home.store }; for (const [k] of s.rec.pieces) n[k] = (n[k] ?? 0) + 1; return n; }, start = total();
  const put = (k) => { const q = spot('oath-01', s.rec.pieces, k); return send(sim, p, { op: 'place', kind: k, x: q[1], z: q[2], ry: q[3] }); };
  put('bed'); put('table'); put('chair'); assert.match(send(sim, p, { op: 'place', kind: 'shelf', x: 0, z: 0 }), /none of that/); assert.deepEqual(total(), start);
  const two = JSON.stringify(s.rec.pieces); send(sim, p, { op: 'lift', n: 1 }); send(sim, p, { op: 'undo' }); assert.equal(JSON.stringify(s.rec.pieces), two); send(sim, p, { op: 'redo' }); assert.equal(s.rec.pieces.length, 2);
  send(sim, p, { op: 'clear' }); assert.equal(s.rec.pieces.length, 0); send(sim, p, { op: 'undo' }); assert.equal(s.rec.pieces.length, 2); assert.deepEqual(total(), start);
  const q = spot('oath-01', s.rec.pieces, 'bed'), was = [...s.rec.pieces[0]]; send(sim, p, { op: 'move', n: 0, x: q[1], z: q[2], ry: q[3] }); assert.notDeepEqual(s.rec.pieces[0], was); send(sim, p, { op: 'undo' }); assert.deepEqual(s.rec.pieces[0], was); assert.deepEqual(total(), start);
  assert.match(send(sim, p, { op: 'lift', n: 0, option: '1' }), /Look again/, 'a stale hand moves nothing'); for (const bad of [{ op: 'move', n: 99, x: 0, z: 0 }, { op: 'place', kind: 'constructor', x: 0, z: 0 }, { op: 'place', kind: 'chair' }, { op: 'nothing' }, { op: 'lift' }]) send(sim, p, bad); assert.deepEqual(total(), start);
});

test('making furnishing spends what it costs, and a realm\'s own piece waits for trust or a journeyman\'s hand', () => {
  const sim = make(), { S, p } = settled(sim, 'oath-05'); wilds.give(S, p, 'timber', 20); wilds.give(S, p, 'res-5', 20); wilds.give(S, p, 'stone', 20); const had = p.home.store.chair; send(sim, p, { op: 'make', kind: 'chair', n: 3 }); assert.equal(p.home.store.chair, had + 3); assert.equal(wilds.count(p, 'timber'), 17);
  p.covenant.loyalty = 0; p.home.fine = []; assert.match(send(sim, p, { op: 'make', kind: 'fine-5' }), /friends/); p.covenant.loyalty = 40; run(sim, 3); send(sim, p, { op: 'make', kind: 'fine-5' }); assert.equal(p.home.store['fine-5'], 1);
  p.covenant.loyalty = 0; run(sim, 3); send(sim, p, { op: 'make', kind: 'fine-5' }); assert.equal(p.home.store['fine-5'], 2, 'what was learned stays learned');
  assert.match(send(sim, p, { op: 'make', kind: 'mark-5' }), /master/); p.home.xp['05-a'] = 900; send(sim, p, { op: 'make', kind: 'mark-5' }); assert.equal(p.home.store['mark-5'], 1);
});

test('doors: a stranger is set at the gate, a companion comes in, an editor arranges but never touches the stores', () => {
  const sim = make(), { S, p, s } = settled(sim, 'oath-09'), q = join(sim, 'oath-03', null, 'p2'); q.lvl = 5; indoors(S, q, s); let said = run(sim, 1).filter((o) => o.to === 'p2' && o.msg.e?.type === 'system').map((o) => o.msg.e.text).join(); assert.match(said, /keeps this door closed/); const g = gateOf(s.plot, 'oath-09'); assert.ok(Math.hypot(q.x - g[0], q.z - g[1]) < .1);
  const invite = () => send(sim, p, { op: 'invite', id: 'p2' }); assert.match(invite(), /travel with/); sim.handle('p1', { t: 'party', op: 'invite', target: 'p2' }); sim.handle('p2', { t: 'party', op: 'accept', from: 'p1' }); indoors(S, q, s); run(sim, 1); assert.ok(Math.hypot(q.x - g[0], q.z - g[1]) > 3, 'companions may come in');
  const bed = spot('oath-09', [], 'bed'), put = () => send(sim, q, { op: 'place', kind: 'bed', x: bed[1], z: bed[2], ry: bed[3] }); assert.match(put(), /Only its owner/); invite(); assert.deepEqual(home.view(q, S).here.site.store.bed, 1); put(); assert.equal(s.rec.pieces.length, 1); assert.equal(p.home.store.bed, undefined); assert.equal(q.home.store.bed, undefined);
  p.camp.storage.timber = 50; q.combatUntil = 0; sim.handle('p2', { t: 'camp', op: 'take', kind: 'timber', n: 10 }); assert.equal(p.camp.storage.timber, 50); assert.equal(wilds.count(q, 'timber'), 0); assert.equal(home.stationNear(S, q, 'bench'), false); send(sim, p, { op: 'shop', oath: 'oath-09', n: 1 }); assert.equal(home.stationNear(S, q, 'bench'), true);
  send(sim, p, { op: 'dismiss', n: 0 }); send(sim, p, { op: 'door', oath: 'oath-09', option: 'closed' }); run(sim, 1); assert.ok(Math.hypot(q.x - g[0], q.z - g[1]) < .1, 'leave ended: back to the gate'); assert.ok(!JSON.stringify(sim.removePlayer('p1').home).includes(p.token));
});

test('the answer is never owed: rest is whole without it, longer with it while the hardship is abroad', () => {
  for (const o of OATHS) { const a = HOMES[o.id].answer, mid = (a.hour[0] + .5) % 24; assert.equal(home.restMinutes({ on: true }, o.id, mid), 45); assert.equal(home.restMinutes({ on: false }, o.id, mid), 30); assert.equal(home.restMinutes({ on: true }, o.id, (a.hour[1] + 1) % 24), 30); }
  const sim = make(), { S, p, s } = settled(sim, 'oath-04'); send(sim, p, { op: 'answer', id: s.e.id }); assert.equal(s.rec.on, true); assert.equal(s.e.pub.stage, 'set'); p.hp = 1; send(sim, p, { op: 'rest' }); assert.equal(p.hp, p.mhp); assert.ok(p.boons.rested.until > S.t + 29 * 60000);
  S.kill?.(p, null); assert.ok(home.respawnAt(S, p, 1e9)); assert.equal(camp.stationNear(S, p, 'foundry', 'oath-04'), true); assert.equal(camp.stationNear(S, p, 'foundry', 'oath-05'), false);
});

const answers = (p) => batchPlan(p.home.job.oath, p.home.job.seed);
test('all fifteen recipes are made at their own station, by any newcomer, from the first lesson to a batch of their own', () => {
  for (const o of OATHS) {
    const sim = make(), S = sim._S, p = join(sim, o.id); at(S, p, o.center); assert.match(send(sim, p, { op: 'begin' }), /own station/); toYard(S, p, o.id); const b = batchOf(o.id); assert.equal(b.imports.length, 2); assert.equal(RECIPES[`trade-${o.index}`].out.mat[b.out], 4);
    for (const lesson of [true, false]) {
      if (!lesson) { assert.match(send(sim, p, { op: 'begin' }), /short/); for (const [m, n] of Object.entries(b.in)) wilds.give(S, p, m, n); }
      const before = wilds.count(p, b.out); send(sim, p, { op: 'begin' }); let pl = answers(p); send(sim, p, { op: 'lot', n: pl.sound }); assert.equal(home.view(p, S).job.sign, pl.sign); send(sim, p, { op: 'act', n: pl.act }); send(sim, p, { op: 'call', n: pl.call });
      assert.equal(wilds.count(p, b.out) - before, 4, `${o.id} ${lesson}`); assert.equal(wilds.count(p, b.raw), 0);
    }
    assert.ok(p.home.xp[`${o.id.slice(5)}-a`] >= 39);
  }
});

test('mistakes are explained and bounded: nothing from abroad is ever lost to one, and every view hides the answers', () => {
  const sim = make(), S = sim._S, p = join(sim, 'oath-01'); toYard(S, p, 'oath-01'); p.home.lessons.push('oath-01'); const b = batchOf('oath-01'), fill = () => { for (const [m, n] of Object.entries(b.in)) wilds.give(S, p, m, n - wilds.count(p, m)); };
  fill(); send(sim, p, { op: 'begin' }); let pl = answers(p); const v = JSON.stringify(home.view(p, S).job); assert.ok(!/"(sound|act|call|seed)"/.test(v)); send(sim, p, { op: 'lot', n: (pl.sound + 1) % 3 }); assert.equal(p.home.job.step, 0); send(sim, p, { op: 'lot', n: pl.sound });
  assert.match(send(sim, p, { op: 'act', n: (pl.act + 1) % 3 }), /rest is saved/); assert.equal(wilds.count(p, b.raw), 1); for (const m of b.imports) assert.equal(wilds.count(p, m), 1, 'the goods from abroad are safe');
  fill(); send(sim, p, { op: 'begin' }); pl = answers(p); send(sim, p, { op: 'lot', n: pl.sound }); send(sim, p, { op: 'act', n: pl.act }); assert.match(send(sim, p, { op: 'call', n: (pl.call + 1) % 3 }), /label was wrong/); assert.equal(wilds.count(p, b.out), 3);
  p.home.xp['01-a'] = 60; fill(); send(sim, p, { op: 'begin' }); pl = answers(p); send(sim, p, { op: 'lot', n: pl.sound }); send(sim, p, { op: 'act', n: (pl.act + 1) % 3 }); assert.ok(p.home.job, 'a Hand catches it'); send(sim, p, { op: 'act', n: pl.act });
  const saved = JSON.parse(JSON.stringify(sim.removePlayer('p1'))); assert.equal(saved.wilds.materials[b.out], 6, 'a batch that came right is finished when its maker leaves'); const again = join(sim, 'oath-01', saved); assert.equal(again.home.job, null);
});

test('service: one made thing, carried to whoever needs it, in all fifteen realms', () => {
  for (const o of OATHS) {
    const sim = make(), S = sim._S, p = join(sim, o.id), w = WORK[o.id], npc = S.npcs.find((n) => n.oath === o.id && n.role === w.who); assert.ok(npc, `${o.id} ${w.who}`); toYard(S, p, o.id); assert.match(send(sim, p, { op: 'errand' }), /takes one/); wilds.give(S, p, batchOf(o.id).out, 1); send(sim, p, { op: 'errand' }); assert.equal(wilds.count(p, batchOf(o.id).out), 0);
    send(sim, p, { op: 'lay' }); assert.equal(wilds.count(p, batchOf(o.id).out), 1); send(sim, p, { op: 'errand' }); assert.equal(home.options(S, p, npc)[0].id, 'mend'); assert.match(home.choose(S, p, npc, 'mend'), /sent you/); assert.equal(home.options(S, p, npc).length, 3);
    const pl = servicePlan(o.id, p.home.errand.seed); assert.match(home.choose(S, p, npc, `mend:${(pl.act + 1) % 3}`), /Look again/); const was = p.covenant.loyalty; assert.match(home.choose(S, p, npc, `mend:${pl.act}`), /remember/); assert.equal(p.home.errand, null); assert.ok(p.covenant.loyalty >= was); assert.ok(p.home.xp[`${o.id.slice(5)}-b`] > 0);
  }
});

test('mastery: thirty trades, five ranks, repetition teaches less, a master teaches more, the prentice waits without spoiling', () => {
  assert.equal(Object.keys(TRADES).length, 30); assert.equal(new Set(Object.values(TRADES).map((t) => t.name)).size, 30); assert.equal(rankOf(0), 0); assert.equal(rankOf(900), 4); assert.equal(TRADE_RANKS.length, 5); assert.equal(CALLS.length, 3);
  let now = 1.7e12; const sim = make({ clock: () => now }), { S, p, s } = settled(sim, 'oath-15'); p.home.lessons.push('oath-15'); const b = batchOf('oath-15'), gain = () => { for (const [m, n] of Object.entries(b.in)) wilds.give(S, p, m, n); const was = p.home.xp['15-a'] ?? 0; send(sim, p, { op: 'begin' }); const pl = answers(p); send(sim, p, { op: 'lot', n: pl.sound }); send(sim, p, { op: 'act', n: pl.act }); send(sim, p, { op: 'call', n: pl.call }); return p.home.xp['15-a'] - was; };
  const xs = [0, 1, 2, 3, 4, 5, 6, 7].map(gain); assert.equal(xs[0], 20); assert.ok(xs[6] < xs[0] && xs[7] >= 5, xs.join()); const q = join(sim, 'oath-15', null, 'p2'); q.home.xp['15-a'] = 900; s.rec.door = 'open'; indoors(S, q, s); p.home.again.n = 0; assert.equal(gain(), 30);
  p.home.xp['15-a'] = 450; now += 9 * 1800000; assert.match(send(sim, p, { op: 'collect', oath: 'oath-15' }), /6/); assert.match(send(sim, p, { op: 'collect', oath: 'oath-15' }), /nothing for you yet/);
  wilds.give(S, p, 'timber', 2); wilds.give(S, p, 'raw-15', 1); send(sim, p, { op: 'tend', oath: 'oath-15' }); assert.equal(p.home.tend['oath-15'], home.TEND); p.home.again.n = 0; sim.removePlayer('p2'); assert.equal(gain(), 25);
});

test('old saves and broken ones load; what cannot stand goes back to the store and what is unknown is kept aside', () => {
  const sim = make(), S = sim._S; for (const bad of [undefined, null, 7, 'x', [], { homes: 3, store: [], xp: { '01-a': 'x', nope: 5 }, editors: [1, { key: 'DROP', name: 3 }], lessons: {}, errand: { oath: '__proto__' }, wake: 'constructor', seed: NaN }, { homes: { 'oath-02': null, '__proto__x': {}, 'oath-99': {} } }]) { const p = join(sim, 'oath-02', { oath: 'oath-02', cls: 'ninja', lvl: 4, home: bad }); assert.ok(p.home); home.view(p, S); run(sim, .6); sim.removePlayer('p1'); }
  const q = spot('oath-02', [], 'bed'), p = join(sim, 'oath-02', { oath: 'oath-02', cls: 'ninja', lvl: 4, home: { homes: { 'oath-02': { pieces: [q, q, ['future-thing', 1, 2, 3], ['chair', 99, 99, 0]], plot: 400 } }, store: { 'later-lamp': 2 } } }); assert.equal(p.home.homes['oath-02'].pieces.length, 1); assert.equal(p.home.store.bed, 1); assert.equal(p.home.store.chair, 1);
  const out = home.save(p); assert.deepEqual(out.homes['oath-02'].lost, [['future-thing', 1, 2, 3]]); assert.equal(out.odd['later-lamp'], 2); assert.equal(readPieces('oath-02', Array(900).fill(['rug', 0, -2, 0])).pieces.length, PIECE_MAX); let lamps = []; for (let i = 0; i < LAMP_MAX; i++) lamps.push(spot('oath-02', lamps, 'lamp')); assert.throws(() => spot('oath-02', lamps, 'lamp'));
});
test('the ladder and the stewards name the same level', () => assert.equal(UNLOCK_BY_ID.home.level, HOME_LEVEL));
