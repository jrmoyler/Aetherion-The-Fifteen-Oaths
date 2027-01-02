// The war grounds: a match runs from the muster stone to the lease, by choice only, and is paid once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSim } from '../../shared/sim/index.js';
import { GROUND_BY_ID, GROUNDS, PHASES, WARS, WALLS, STANDING, matchBlow, payFor, portal, ranking, sheltered, standingShift, walled, wayPoint } from '../../shared/wars.js';
import { pvpHostile } from '../../shared/sim/social.js';
import * as wars from '../../shared/sim/wars.js';
import { applyStatus, dealDamage } from '../../shared/sim/combat.js';
import { findRiftSpot } from '../../shared/sim/rifts.js';
import { CONTROL } from '../../shared/sim/control.js';
import { WAR_FIELDS } from '../../shared/estates.js';
import { validate } from '../lib/validate.js';

const HERO = { oath: 'oath-09', cls: 'ninja', lvl: 12 };
function world(opts = {}) {
  const saves = new Map(), sim = createSim({ seed: 15015, bots: 0, campsPerRegion: 1, firstEventMs: 1e9, riftFirstMs: 1e9, allowSpawnParam: true, wars: null, persistence: { load: (t) => saves.get(t) ?? null, save: (t, d) => saves.set(t, JSON.parse(JSON.stringify(d))) }, ...opts }), S = sim._S;
  const add = (id, save = {}, hello = {}) => { sim.addPlayer(id, { oath: HERO.oath, cls: HERO.cls, name: id, spawn: { x: 700, z: -700 }, ...hello }, { ...HERO, ...save }); return S.players.get(id); };
  const run = (n, until) => { const ev = []; for (let i = 0; i < n; i++) { for (const o of sim.tick(0.05)) if (o.msg.t === 'ev') ev.push({ to: o.to, ...o.msg.e }); if (until?.()) break; } return ev; };
  const war = (id, m) => { S.t += 1000; sim.handle(id, { t: 'war', ...m }); };
  return { sim, S, add, run, war, saves, f: (g) => S.wars.grounds.get(g) };
}
/** Sign up, call it, and go to the first moment of the fight. */
function begin(w, ground, list) {
  for (const [id, n, extra] of list) w.war(id, { op: 'join', id: ground, n, ...extra });
  for (const [id] of list) w.war(id, { op: 'ready' });
  w.run(10); const f = w.f(ground); assert.equal(f.match.phase, PHASES[f.g.mode][1]);
  f.match.until = w.S.t; w.run(10); assert.equal(f.match.phase, PHASES[f.g.mode][2]);
  return f.match;
}
const still = (w, m) => { for (const b of m.bots) { const q = w.S.players.get(b); q.brain = { next: Infinity }; } }; // nobody moves: the rules alone are on trial
const put = (w, p, x, z) => { p.x = x; p.z = z; p.y = w.S.groundY(x, z); p.invuln = false; p.warShield = 0; w.S.grid.move(p); w.S.pgrid.move(p); };

test('every ground can be crossed by whoever did not sign up, and no opening is out of reach in any state', () => {
  const g = GROUND_BY_ID.keep;
  assert.equal(walled('keep', { gate: true, wall: true }, null, g.x, g.z + 30, g.x, g.z - 18), null, 'a traveller walks in by the gate');
  for (const shut of [{ gate: false, wall: true }, { gate: true, wall: false }, { gate: false, wall: false }]) for (const side of [0, 1]) for (const [ax, az] of [[0, 62], [46, 48], [-60, 2], [60, -2], [38, -46], [0, -36]]) {
    let p = { x: g.x + ax, z: g.z + az }, n = 0; const t = { x: g.x, z: g.z - 18 };
    while (Math.hypot(t.x - p.x, t.z - p.z) > 1 && n++ < 900) {
      const q = wayPoint(g, shut, side, p.x, p.z, t.x, t.z), d = Math.hypot(q.x - p.x, q.z - p.z), s = Math.min(0.4, d), to = { x: p.x + (q.x - p.x) / d * s, z: p.z + (q.z - p.z) / d * s };
      assert.equal(walled('keep', shut, side, p.x, p.z, to.x, to.z), null); p = to;
    }
    assert.ok(n < 900, `side ${side} from ${ax},${az} reaches the heart`);
  }
  assert.ok(WALLS.keep.length > 10 && portal(g, 'gate').out.z > portal(g, 'gate').in.z);
  assert.ok(GROUNDS.every((q) => q.rallies.every((r) => r.length === 2)), 'every side has a second camp');
  for (const g of GROUNDS) assert.ok(WAR_FIELDS.some(([x, z, r]) => x === g.x && z === g.z && r >= g.r), `${g.id} is kept clear of trees`);
  const three = GROUND_BY_ID.cairns; assert.ok(three.exits.every((e) => e.length === 2), 'and two safe ways out of it');
});

test('the published order settles equal scores, and a true tie is a draw', () => {
  assert.equal(ranking([{ score: 10, held: 1, at: 5 }, { score: 10, held: 2, at: 9 }]).winner, 1);
  assert.equal(ranking([{ score: 10, held: 1, at: 5 }, { score: 10, held: 1, at: 4 }]).winner, 1);
  assert.equal(ranking([{ score: 0 }, { score: 0 }, { score: 0 }]).winner, -1);
  assert.deepEqual(payFor({ result: 'won', deed: 2, level: 12, today: 0 }), { gold: 0, shards: 0, xp: 0 }, 'standing about earns nothing');
  assert.ok(payFor({ result: 'lost', deed: 80, level: 12, today: 0 }).gold > 0);
  assert.ok(payFor({ result: 'won', deed: 80, level: 12, today: 9 }).gold < payFor({ result: 'lost', deed: 80, level: 12, today: 0 }).gold);
  assert.ok(matchBlow(true, false) < matchBlow(true, true));
});

test('a siege: breach, hold, one lease, one reward, and the keep stands again', () => {
  const w = world(), h = w.add('hero'), by = w.add('bystander'), m = begin(w, 'keep', [['hero', 0]]); still(w, m);
  assert.equal(m.bots.length, 11, 'empty places are filled');
  assert.ok(m.bots.every((b) => Math.abs(w.S.players.get(b).lvl - 12) <= 1));
  const warden = m.bots.map((b) => w.S.players.get(b)).find((b) => b.match.side === 1), mate = m.bots.map((b) => w.S.players.get(b)).find((b) => b.match.side === 0), g = m.g;
  // Who may hurt whom
  put(w, warden, g.x + 30, g.z + 20); put(w, h, g.x + 28, g.z + 20); put(w, mate, g.x + 29, g.z + 22); put(w, by, g.x + 27, g.z + 20);
  assert.equal(pvpHostile(h, warden), true); assert.equal(pvpHostile(h, mate), false);
  assert.equal(pvpHostile(h, by), false); assert.equal(pvpHostile(warden, by), false); assert.equal(pvpHostile(by, warden), false);
  put(w, h, g.x, g.z + 60); assert.ok(sheltered(g, 0, false, h.x, h.z)); assert.equal(pvpHostile(h, warden), false, 'nobody fights out of their own camp');
  // No walking through a shut gate, and no reaching over it
  put(w, h, g.x, g.z + 8); put(w, warden, g.x, g.z + 4); assert.equal(pvpHostile(h, warden), false);
  const z0 = h.z; w.S.t += 400; w.sim.handle('hero', { t: 'move', x: h.x, y: h.y, z: h.z - 3, ry: 0 }); assert.ok(h.z >= z0 - 0.5, 'the gate holds'); const at = [h.x, h.z]; w.S.place(h, h.x, h.z - 12, 'ability'); assert.equal(walled('keep', { gate: true, wall: true }, 0, at[0], at[1], h.x, h.z), null, 'nor is it blinked through'); put(w, h, ...at);
  // The gate falls to blows, once
  const gold = h.gold, shards = h.mastery.shards; let blows = 0;
  while (m.phase === 'assault' && blows++ < 400) w.S.warBlow(h, h.x, h.z - 1, 3, 4, () => true, new Set());
  assert.equal(m.phase, 'occupation'); assert.equal(m.pieces.gate.stage, 'breached'); assert.equal(m.pieces.wall.stage === 'breached', false);
  put(w, warden, g.x + 60, g.z + 40); put(w, h, g.x + g.heart.x, g.z + g.heart.z);
  const ev = w.run(20 * (g.heart.needS + 10), () => m.settled);
  assert.equal(m.result.winner, 0); assert.equal(m.result.why, 'held');
  assert.equal(ev.filter((e) => e.type === 'war' && e.op === 'end').length, 1);
  const lease = w.S.wars.ledger.leases.keep; assert.deepEqual(lease.tokens, [h.token]); assert.equal(lease.id, m.id);
  assert.ok(h.gold > gold && h.mastery.shards > shards); assert.equal(h.wars.paid.length, 1);
  const after = h.gold; w.run(40); assert.equal(h.gold, after, 'and only once');
  assert.equal(w.f('keep').parts.get('banner').pub.colours, 'oath-09');
  m.until = w.S.t; w.run(10); assert.equal(w.f('keep').match, null); assert.equal(h.match, null);
  assert.equal(w.f('keep').parts.get('gate').pub.stage, 'open', 'the gate stands open to everybody');
  assert.ok(Math.hypot(h.x - 700, h.z + 700) < 30, 'and the hero is back where they signed up');
  assert.ok([...w.S.players.values()].every((p) => !p.bot), 'the adventurers leave with the match');
  // Both towns beside it sell a twentieth cheaper, to the holder alone
  const sys = w.S.price?.bind(w.S); if (sys) { assert.ok(sys(h, { oath: 'oath-14' }, 1000) < sys(by, { oath: 'oath-14' }, 1000)); assert.equal(sys(h, { oath: 'oath-01' }, 1000), sys(by, { oath: 'oath-01' }, 1000)); }
});

test('a hero cut off at the end is paid on return, once, even through a restart and a repeated receipt', () => {
  const w = world(), h = w.add('hero'), other = w.add('other'), m = begin(w, 'fords', [['hero', 0], ['other', 1]]); still(w, m);
  const token = h.token; m.seats.get(token).deed = 60; m.seats.get(other.token).deed = 60; m.sides[0].score = GROUND_BY_ID.fords.goal;
  w.sim.removePlayer('hero'); const gold = w.saves.get(token).gold;
  w.run(20); assert.equal(m.settled, true); assert.equal(m.result.winner, 0);
  assert.equal(w.S.wars.ledger.owed.length, 1);
  const ledger = JSON.parse(JSON.stringify(w.sim.wars()));
  const again = world({ wars: ledger, persistence: { load: (t) => w.saves.get(t) ?? null, save: (t, d) => w.saves.set(t, JSON.parse(JSON.stringify(d))) } });
  const back = () => { again.sim.addPlayer('hero', { ...HERO, name: 'hero', token }); return again.S.players.get('hero'); };
  let p = back(); again.run(60); assert.ok(p.gold > gold); const paid = p.gold; assert.equal(again.S.wars.ledger.owed.length, 0);
  assert.ok(Math.hypot(p.x - 700, p.z + 700) < 30, 'set down where they came from, not on a dead field');
  again.sim.removePlayer('hero'); again.S.wars.ledger.owed.push(ledger.owed[0]); // the world file was older than the hero's own
  p = back(); again.run(60); assert.equal(p.gold, paid); assert.equal(again.S.wars.ledger.owed.length, 0);
  assert.ok(again.S.wars.ledger.leases.fords.tokens.includes(token), 'the lease outlives the restart');
});

test('leaving is free at any moment: the pledge, the place and the health come back, and a blade steps in', () => {
  const w = world(), h = w.add('hero'); h.wilds.materials.stone = 20;
  w.war('hero', { op: 'join', id: 'keep', n: 0, pledge: 2 }); assert.equal(h.wilds.materials.stone, 14);
  w.war('hero', { op: 'leave' }); assert.equal(h.wilds.materials.stone, 20); assert.equal(w.f('keep').match, null);
  const m = begin(w, 'keep', [['hero', 0, { pledge: 2 }]]); still(w, m); assert.equal(m.sides[0].stock, 10);
  m.sides[0].stock = 1; h.hp = 0; h.alive = false; h.deadAt = w.S.t;
  w.war('hero', { op: 'leave' }); assert.equal(h.alive, true); assert.equal(h.match, null); assert.equal(h.wilds.materials.stone, 17, 'the ground gives of its own first; of the pledge, what was used is used');
  assert.ok(Math.hypot(h.x - 700, h.z + 700) < 5); assert.equal(h.wars.pledge, null);
  m.fillAt = 0; w.run(10); assert.equal(m.bots.filter((b) => w.S.players.get(b).match.side === 0).length, 6);
  assert.equal(h.wars.paid.length, 0);
});

test('a crash in the middle of a match gives the pledge back and puts nobody down inside the walls', () => {
  const w = world(), h = w.add('hero'); h.wilds.materials.stone = 20; const m = begin(w, 'keep', [['hero', 0, { pledge: 3 }]]); still(w, m);
  const save = JSON.parse(JSON.stringify(w.S.serialize(h)));
  const again = world({ persistence: { load: () => save, save() {} } }); again.sim.addPlayer('hero', { ...HERO, name: 'hero', token: h.token });
  const p = again.S.players.get('hero'); assert.equal(p.wilds.materials.stone, 20); assert.equal(p.wars.pledge, null); assert.ok(Math.hypot(p.x - 700, p.z + 700) < 30);
});

test('the fallen rise together, sheltered until they strike; a camp under siege moves', () => {
  const w = world(), h = w.add('hero'), m = begin(w, 'keep', [['hero', 0]]); still(w, m);
  h.alive = false; h.hp = 0; h.deadAt = w.S.t - 5000; w.sim.handle('hero', { t: 'respawn' }); assert.equal(h.alive, false, 'no rising early');
  w.run(20 * 13, () => h.alive); assert.equal(h.alive, true); assert.ok(h.warShield > w.S.t && h.invuln);
  assert.ok(sheltered(m.g, 0, false, h.x, h.z)); h.gcd = w.S.t + 500; w.run(6); assert.equal(h.invuln, false, 'a blow ends it');
  const foes = m.bots.map((b) => w.S.players.get(b)).filter((b) => b.match.side === 1).slice(0, 2); foes.forEach((b, i) => put(w, b, m.g.x + 16 + i, m.g.z + 50));
  w.run(10); assert.equal(m.sides[0].fallback, true);
});

test('supplies, repair and the engine are finite, and taking part is what counts', () => {
  const w = world(), h = w.add('hero'), e = w.add('engineer'), m = begin(w, 'keep', [['hero', 1], ['engineer', 0]]); still(w, m);
  const part = (k) => w.f('keep').parts.get(k), act = (p, id) => { put(w, p, part(id).x + 1, part(id).z + (id === 'gate' ? -2.5 : 1)); w.S.t += 1000; w.sim.handle(p.id, { t: 'interact', id: part(id).id }); };
  act(e, 'engine'); assert.equal(e.warAct?.kind, 'crew'); const stock = m.sides[0].stock; w.run(20 * 7); assert.equal(m.sides[0].stock, stock - 1); assert.ok(m.pieces.gate.hp < m.pieces.gate.max);
  act(e, 'engine'); assert.equal(e.warAct?.kind ?? null, null, 'not before the arm is down');
  m.pieces.gate.hp = 90; for (let i = 0; i < 6; i++) { act(h, 'gate'); w.run(20 * 5); }
  assert.ok(m.pieces.gate.hp <= 90 + m.pieces.gate.max * 0.43); assert.equal(m.sides[1].stock, 3);
  act(h, 'depot1'); assert.equal(h.warLoad, true); act(h, 'store0'); assert.equal(h.warLoad, true, 'not into their pile'); act(h, 'store1'); assert.equal(h.warLoad, false); assert.equal(m.sides[1].stock, 5);
  act(h, 'engine'); assert.equal(h.warAct.kind, 'break'); w.run(20 * 6); assert.ok(m.engine.broken > w.S.t); act(e, 'engine'); assert.equal(e.warAct.kind, 'patch');
  assert.ok(m.seats.get(h.token).deed > 30);
  const n = part('depot0').pub.n; act(e, 'depot0'); w.run(3); dealDamage(w.S, null, e, 1e6, 'earth', 'test', { raw: true }); w.run(10); assert.equal(e.warLoad, false); assert.equal(m.depots[0], n, 'a load that falls goes back to its cart');
});

test('time up: the keep stands, unless they are in the courtyard, and then not for ever', () => {
  const w = world(), h = w.add('hero'), m = begin(w, 'keep', [['hero', 0]]); still(w, m);
  w.S.warBlow(h, m.g.x, m.g.z + 6, 3, 1e6, () => true, new Set()); assert.equal(m.phase, 'occupation');
  const warden = m.bots.map((b) => w.S.players.get(b)).find((b) => b.match.side === 1), c = [m.g.x + m.g.heart.x, m.g.z + m.g.heart.z];
  put(w, h, ...c); put(w, warden, c[0] + 2, c[1]); warden.mhp = warden.hp = h.mhp = h.hp = 1e7; m.until = w.S.t; w.run(20); assert.equal(m.settled, false, 'contested: the glass runs on');
  w.run(20 * 50, () => m.settled); assert.equal(m.result.winner, 1); assert.equal(m.hold < m.g.heart.needS, true);
});

test('cut off and back again: the same side; and a field everybody left is set right', () => {
  const w = world(), h = w.add('hero'), m = begin(w, 'cairns', [['hero', 2]]), token = h.token; still(w, m);
  w.sim.removePlayer('hero'); w.run(40); assert.equal(m.over, false);
  w.sim.addPlayer('hero', { ...HERO, name: 'hero', token }); const p = w.S.players.get('hero'); assert.equal(p.match.side, 2); assert.equal(m.seats.size, 1);
  w.war('hero', { op: 'join', id: 'cairns', n: 0 }); assert.equal(p.match.side, 2, 'nobody changes sides in a match');
  w.sim.removePlayer('hero'); const before = JSON.stringify(w.S.wars.ledger.leases);
  w.run(20 * (WARS.emptyMs / 1000 + WARS.rebuildMs / 1000 + 3)); assert.equal(w.f('cairns').match, null); assert.equal(JSON.stringify(w.S.wars.ledger.leases), before, 'an abandoned match changes nothing');
  assert.ok(w.f('cairns').list.every((e) => e.pub.side == null || e.war.sub === 'depot')); assert.equal(w.S.players.size, 0);
});

test('posts: presence takes, company contests, a load scores only where you hold, and each far cairn is double for one side', () => {
  const w = world(), h = w.add('hero'), e = w.add('enemy'), m = begin(w, 'fords', [['hero', 0], ['enemy', 1]]); still(w, m);
  const n = m.nodes[0], at = [m.g.x + n.x, m.g.z + n.z]; put(w, h, ...at); h.mhp = h.hp = e.mhp = e.hp = 1e7; w.run(20 * 9); assert.equal(n.side, 0);
  put(w, e, at[0] + 2, at[1]); w.run(20 * 9); assert.equal(n.side, 0, 'two sides there: nothing moves');
  const cart = w.f('fords').parts.get('depot0'); put(w, h, cart.x + 1, cart.z); w.S.t += 1000; w.sim.handle('hero', { t: 'interact', id: cart.id }); assert.equal(h.warLoad, true);
  const was = m.sides[0].score; put(w, h, at[0] + 1, at[1]); for (let i = 0; i < 3; i++) { w.S.t += 1000; w.sim.handle('hero', { t: 'interact', id: w.f('fords').parts.get(n.id).id }); } assert.equal(m.sides[0].score, was + 8, 'sent three times, counted once');
  const three = world(), t = three.add('hero'), k = begin(three, 'cairns', [['hero', 0]]); still(three, k); k.nodes[1].side = 0; k.nodes[2].side = 2; three.run(45); assert.ok(k.sides[0].score === 2 * k.sides[2].score && k.sides[2].score > 0); void t;
});

test('a practice match pays nothing and moves no banner', () => {
  const w = world(), h = w.add('hero'), m = begin(w, 'fords', [['hero', 0, { practice: true }]]); still(w, m); m.seats.get(h.token).deed = 90; const gold = h.gold;
  m.sides[0].score = m.g.goal; w.run(10); assert.equal(m.result.winner, 0); assert.equal(h.gold, gold); assert.deepEqual(w.S.wars.ledger.leases, {});
});

test('old and broken saves load, a young hero is told when, and every message is checked', () => {
  for (const wars of [undefined, null, 7, 'x', [], { paid: 3, day: [], lease: { f: 'keep' }, pledge: { n: -4 }, back: { x: 'a' } }, { lease: { f: '__proto__' }, paid: [1, 'ok'] }]) {
    const w = world(wars === undefined ? { wars: undefined } : { wars }), p = w.add('hero', { wars }); w.run(3); assert.ok(Array.isArray(p.wars.paid)); assert.equal(p.wars.lease, null); assert.equal(p.match ?? null, null);
  }
  const w = world(), young = w.add('young', { lvl: 3 }); w.war('young', { op: 'join', id: 'keep', n: 0 }); assert.equal(w.f('keep').match, null); void young;
  const ok = (m) => validate({ t: 'war', ...m }); const good = (r) => !!(r && r.ok !== false && (r.msg ?? r));
  assert.ok(good(ok({ op: 'join', id: 'keep', n: 1, pledge: 2 })));
  for (const m of [{ op: 'win' }, { op: 'join', id: 'keep', n: 9 }, { op: 'join', id: 'keep', n: 0, pledge: 99 }, { op: 'join', id: 'x'.repeat(50), n: 0 }, { op: 'join', id: 'keep', n: 0.5 }, { op: 'join', id: 'keep', n: 0, practice: 'yes' }]) assert.ok(!good(ok(m)), JSON.stringify(m));
  const q = world(); q.add('hero'); for (const m of [{ op: 'join', id: '__proto__', n: 0 }, { op: 'join', id: 'keep' }, { op: 'aim', option: '__proto__' }, { op: 'aim', option: 'gate' }, { op: 'ready' }, { op: 'leave' }]) q.war('hero', m); assert.ok([...q.S.wars.grounds.values()].every((f) => !f.match));
});

test('the ledger accounts for every match record and every contract, each once', () => {
  const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8'), rows = read('docs/canon/wars.md').split('\n').filter((l) => l.startsWith('| `'));
  const ids = ['16_PVP_AND_TERRITORY/PVP_MODE_CONTRACTS', '18_IMPLEMENTATION_CONTRACTS/IMPLEMENTATION_CONTRACTS'].flatMap((f) => { const d = JSON.parse(read(`AETHERION_CANON/${f}.json`)); return (d.records ?? d.contracts ?? d).map((r) => r.id); });
  assert.equal(ids.length, 23);
  for (const id of ids) { const mine = rows.filter((l) => l.startsWith(`| \`${id}\` |`)); assert.equal(mine.length, 1, id); assert.match(mine[0].split('|')[2].trim(), /^(IN|BUILT NOW|PART|MISSING|DIFFERS|NEEDS OWNER)$/, id); }
});

test('looking on: no side, no harm, no help, no secrets; and home again when it ends', () => {
  const w = world({ campsPerRegion: 5 }), h = w.add('hero'), by = w.add('eye'); w.war('eye', { op: 'watch', id: 'keep' }); assert.equal(by.warWatch, null, 'nothing to see yet');
  const m = begin(w, 'keep', [['hero', 0]]); still(w, m); w.war('eye', { op: 'watch', id: 'keep' }); assert.equal(by.warWatch, 'keep');
  const d = Math.hypot(by.x - m.g.x, by.z - m.g.z); assert.ok(d > m.g.r && d < m.g.r + 30);
  assert.ok(w.f('keep').look.clear > 40, `no camp at the lookout (${w.f('keep').look.clear | 0} m)`);
  w.run(30); const v = wars.view(by, w.S); assert.equal(v.match, null); assert.equal(v.watch.phase, 'assault'); assert.equal(v.watch.sides[0].stock, undefined, 'supplies stay hidden'); assert.ok(!JSON.stringify(v.watch).includes('hero'));
  assert.equal(wars.view(h, w.S).match.eyes, 1, 'those who fight see how many look on');
  const warden = m.bots.map((b) => w.S.players.get(b)).find((b) => b.match.side === 1); assert.equal(pvpHostile(by, warden), false); assert.equal(pvpHostile(warden, by), false);
  assert.equal(wars.alongside(by, h), false); assert.equal(wars.alongside(h, warden), false); assert.equal(wars.alongside(h, m.bots.map((b) => w.S.players.get(b)).find((b) => b.match.side === 0)), true);
  m.until = w.S.t; w.run(10); m.until = w.S.t; w.run(10); assert.equal(by.warWatch, null); assert.ok(Math.hypot(by.x - 700, by.z + 700) < 5, 'set back where they stood');
  // leaving early, and signing up instead
  const n = (w.S.t += WARS.restMs, begin(w, 'keep', [['hero', 0]])); still(w, n); w.war('eye', { op: 'watch', id: 'keep' }); w.war('eye', { op: 'leave' }); assert.ok(Math.hypot(by.x - 700, by.z + 700) < 5);
  w.war('eye', { op: 'watch', id: 'keep' }); w.war('eye', { op: 'join', id: 'keep', n: 1 }); assert.equal(by.warWatch, null); assert.equal(by.match.side, 1); w.war('eye', { op: 'leave' }); assert.ok(Math.hypot(by.x - 700, by.z + 700) < 5);
});

test('the book: results, who held what, one hero’s record; it pays nothing and survives a restart', () => {
  const w = world(), h = w.add('hero'), o = w.add('other'), m = begin(w, 'fords', [['hero', 0], ['other', 1]]); still(w, m);
  m.seats.get(h.token).deed = 80; m.seats.get(o.token).deed = 50; m.sides[0].score = m.g.goal; w.run(10); assert.equal(m.result.winner, 0);
  assert.deepEqual(h.wars.by.fords, [1, 1]); assert.deepEqual(o.wars.by.fords, [1, 0]); assert.equal(h.wars.best, 80); assert.ok(h.wars.standing > STANDING.start && o.wars.standing < STANDING.start);
  assert.equal(h.wars.standing - STANDING.start, STANDING.start - o.wars.standing, 'what one gains the other loses');
  const L = w.S.wars.ledger; assert.equal(L.past.length, 1); assert.equal(L.past[0].holder, 'hero'); assert.deepEqual(L.seasons[0].f.fords, { m: 1, by: { hero: 1 } });
  assert.deepEqual(payFor({ result: 'won', deed: 80, level: 12, today: 0 }), payFor({ result: 'won', deed: 80, level: 12, today: 0, standing: 1900 }), 'a standing is worth nothing');
  const again = world({ wars: JSON.parse(JSON.stringify(w.sim.wars())) }); assert.deepEqual(again.S.wars.ledger.past, L.past); assert.deepEqual(again.S.wars.ledger.seasons, L.seasons);
  // alone, the hero's own save carries the book
  const solo = world({ wars: undefined }), p = solo.add('solo', { wars: { ...wars.save(h), book: { past: L.past, seasons: L.seasons } } }); assert.equal(solo.S.wars.ledger.past.length, 1); assert.equal(p.wars.standing, h.wars.standing); assert.equal(wars.save(p).book.past.length, 1);
  const bad = world({ wars: undefined }), q = bad.add('bad', { wars: { standing: 1e9, by: { keep: 'x' }, season: 4, book: { past: [1, { f: 'nope' }], seasons: [{ n: 1, f: { keep: 3 } }, 'x'] } } }); assert.equal(q.wars.standing, STANDING.max); assert.deepEqual(q.wars.by.keep, [0, 0]); assert.equal(bad.S.wars.ledger.past.length, 0);
  assert.equal(standingShift(1000, [1000, 1000], 0, 0), 12); assert.equal(standingShift(1000, [1000, 1000], 0, -1), 0); assert.ok(standingShift(1400, [1400, 1000], 0, 0) < 4, 'beating the weak teaches little');
});

test('a lease does one work for everybody, picked once by whoever did most', () => {
  const w = world({ roads: true }), h = w.add('hero'), by = w.add('by'), m = begin(w, 'keep', [['hero', 0]]); still(w, m); m.seats.get(h.token).deed = 60; m.hold = m.g.heart.needS; breachNow(w, m); put(w, h, m.g.x + m.g.heart.x, m.g.z + m.g.heart.z); m.hold = m.g.heart.needS; w.run(20, () => m.settled); assert.equal(m.result?.winner, 0);
  const town = { oath: 'oath-14' }, far = { oath: 'oath-01' }, near = [m.g.x + 300, m.g.z], price = (p, n) => w.S.price(p, n, 1000);
  assert.ok(price(h, town) < price(by, town) && price(by, town) < price(by, far), 'the stalls come first: everybody saves a little, the holders more');
  assert.equal(w.S.warWork('stalls', ...near), true); assert.equal(w.S.warWork('carts', ...near), false);
  w.war('by', { op: 'work', id: 'keep', option: 'carts' }); assert.equal(w.S.wars.ledger.leases.keep.work, null, 'only the one who did most');
  w.war('hero', { op: 'work', id: 'keep', option: 'towers' }); assert.equal(w.S.wars.ledger.leases.keep.work, null);
  w.war('hero', { op: 'work', id: 'keep', option: 'carts' }); w.war('hero', { op: 'work', id: 'keep', option: 'watch' }); assert.equal(w.S.wars.ledger.leases.keep.work, 'carts', 'and only once');
  assert.equal(price(by, town), price(by, far)); assert.ok(price(h, town) < price(h, far), 'the holders keep their twentieth');
  assert.equal(w.S.warWork('carts', ...near), true); assert.equal(w.S.warWork('carts', m.g.x + 1000, m.g.z), false);
  const again = world({ wars: JSON.parse(JSON.stringify(w.sim.wars())) }); assert.equal(again.S.warWork('carts', ...near), true, 'kept through a restart');
  again.S.wars.ledger.leases.keep.until = 0; assert.equal(again.S.warWork('carts', ...near), false, 'and over when the lease is');
});
const breachNow = (w, m) => { w.sim.handle('hero', { t: 'chat', text: '/war breach' }); if (m.phase === 'assault') { m.pieces.gate.hp = .01; w.S.warBlow(w.S.players.get('hero'), m.g.x, m.g.z + 8, 6, 4, () => true, new Set()); } w.run(2); };

test('a hold in a match is spent from the same shared budget as anywhere else', () => {
  const w = world(), h = w.add('hero'), o = w.add('other'), m = begin(w, 'fords', [['hero', 0], ['other', 1]]); still(w, m); put(w, h, m.g.x, m.g.z + 20); put(w, o, m.g.x + 2, m.g.z + 20); w.run(1);
  for (let i = 0; i < 12; i++) { applyStatus(w.S, o, i % 2 ? 'root' : 'shock', 1.5, 1, h); w.run(4); }
  const spent = o.ctl.to.reduce((n, t, i) => n + t - o.ctl.from[i], 0); assert.ok(o.ctl.to.length >= 1); assert.ok(spent <= CONTROL.hero.cap * 1000 + 1, `${spent} ms`);
});

test('no rift tears open on a war ground', () => {
  const S = createSim({ seed: 15015, bots: 0, firstEventMs: 1e9 })._S;
  for (const g of GROUNDS) for (let i = 0; i < 40; i++) {
    const a = i, d = g.r * (i % 5) / 4, spot = findRiftSpot(S, { x: g.x + Math.cos(a) * d, z: g.z + Math.sin(a) * d, y: S.groundY(g.x, g.z), ry: a });
    if (spot) assert.ok(Math.hypot(spot.x - g.x, spot.z - g.z) >= g.r + 20, `${g.id}: ${spot.x}, ${spot.z}`);
  }
});

test('the numbers the balance was measured with stand, and no side starts nearer to anything', () => {
  // Changing one of these moves who wins: play a hundred sieges again and write the result into docs/canon/wars.md.
  const k = GROUND_BY_ID.keep, wait = (w, m, side) => { const s = m.sides[side], p = w.S.players.get(m.bots.find((b) => w.S.players.get(b).match.side === side)), at = []; s.wave = w.S.t; for (let n = 0; n < 2; n++) { p.alive = false; p.hp = 0; w.run(20 * 40, () => p.alive); at.push(w.S.t); } return (at[1] - at[0]) / 1000; };
  assert.deepEqual([k.pieces.gate.hp, k.pieces.wall.hp, k.heart.needS, k.contestMs, k.occupyMs, k.overtimeMs, ...k.stock, k.team, WARS.waveMs, WARS.lateWave], [300, 240, 26, 360000, 120000, 45000, 8, 6, 6, 12000, 1.6]);
  const w = world(); w.add('hero'); const m = begin(w, 'keep', [['hero', 0]]); still(w, m);
  assert.ok(Math.abs(wait(w, m, 1) - 12) < .6, 'the wardens rise like anybody else while the walls stand');
  w.S.warBlow(w.S.players.get('hero'), m.g.x, m.g.z + 6, 3, 1e6, () => true, new Set()); assert.equal(m.phase, 'occupation');
  assert.ok(Math.abs(wait(w, m, 1) - 12 * WARS.lateWave) < .6, 'and later once the courtyard is fought over'); assert.ok(Math.abs(wait(w, m, 0) - 12) < .6);
  // The open grounds look the same from every camp: what one side has at some distance, each other side has too.
  for (const id of ['fords', 'cairns']) {
    const g = GROUND_BY_ID[id], all = g.rallies.map((r, side) => { const from = ([x, z]) => Math.hypot(x - r[0][0], z - r[0][1]); return [r[1], g.depots?.[g.depotOf.indexOf(side)], ...(g.exits?.[side] ?? []), ...g.nodes.map((n) => [n.x, n.z])].filter(Boolean).map(from).sort((a, b) => a - b).concat(g.nodes.filter((n) => n.own === side).map((n) => from([n.x, n.z]))); });
    for (const d of all) { assert.equal(d.length, all[0].length); d.forEach((v, i) => assert.ok(Math.abs(v - all[0][i]) < 4, `${id}: ${v.toFixed(1)} m against ${all[0][i].toFixed(1)} m`)); }
  }
});

test('a side with a hero on it has a carrier too, so nobody is made to fetch loads', () => {
  const w = world(); w.add('hero'); const m = begin(w, 'fords', [['hero', 0]]), team = (side) => m.bots.map((b) => w.S.players.get(b)).filter((b) => b.match.side === side);
  for (const side of [0, 1]) { assert.equal(team(side).length, side ? 5 : 4); m.nodes[side].side = side; }
  const carried = new Set(); w.run(20 * 40, () => { for (const side of [0, 1]) if (team(side).some((b) => b.warLoad)) carried.add(side); return carried.size === 2; }); assert.equal(carried.size, 2);
});
