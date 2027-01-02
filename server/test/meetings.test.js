// Elements that meet (shared/meetings.js, shared/sim/meetings.js) and the shared ceiling on being held (shared/sim/control.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSim } from '../../shared/sim/index.js';
import { OATHS } from '../../shared/oaths.js';
import { ELEMENTS, elementOf } from '../../shared/ability-elements.js';
import { ABILITY_BY_ID } from '../../shared/abilities.js';
import { MATTER, MEET, KINDS, answer, code, recordOf } from '../../shared/meetings.js';
import { applyStatus, hasStatus, launchBolt, resolveAbility, statusKind, TEAM_MOB } from '../../shared/sim/combat.js';
import { createMob } from '../../shared/sim/mobs.js';
import { CREATURES } from '../../shared/creatures.js';
import { put } from '../../shared/sim/meetings.js';
import { blast } from '../../shared/sim/property.js';
import { CONTROL, MOVED_MAX, controlled } from '../../shared/sim/control.js';

const DT = 1 / 20, HEX = 'ab'.repeat(16);
const make = () => createSim({ seed: 15015, bots: 0, firstEventMs: 1e12 });
const run = (sim, seconds) => { const out = []; for (let i = 0; i < Math.round(seconds / DT); i++) out.push(...sim.tick(DT)); return out.filter((o) => o.msg.t === 'ev').map((o) => o.msg.e); };
const join = (sim, saved = null, oath = 'oath-01', id = 'p1') => { sim.addPlayer(id, { t: 'hello', name: 'Tester', oath, cls: 'sorcerer', token: HEX }, saved); return sim._S.players.get(id); };
const tech = Object.fromEntries(ELEMENTS.map((el) => [el, [...Object.values(ABILITY_BY_ID)].find((a) => a.element === el && a.kind !== 'basic')?.id]));
/** A hero at a quiet spot with one piece of matter before them, and a foe beside it if asked. */
function scene(sub, { foe = false, saved = null } = {}) {
  const sim = make(), S = sim._S, p = join(sim, saved), c = S.camps.find((k) => k.oath === 'oath-07' && !k.starter);
  for (const m of [...S.mobs]) if (Math.hypot(m.x - c.x, m.z - c.z) < 60) S.despawnMob(m);
  S.place(p, c.x, c.z, 'test');
  const e = put(S, MATTER.find((m) => m.sub === sub), 'oath-07', c.x + 2, c.z, S.groundY(c.x + 2, c.z));
  let m = null;
  if (foe) { m = createMob(S, CREATURES.find((k) => k.oath === 'oath-07' && k.role === 'common').id, c.x + 4, c.z, 5, { hpMul: 50 }); m.speed = 0; }
  return { sim, S, p, e, m };
}
const strike = (s, el, tag = tech[el]) => blast(s.S, s.p, s.e.x, s.e.z, 1, 2, el, tag);

test('every pair of the canon answers in each of its directions, and nothing but the piece decides', () => {
  const canon = JSON.parse(readFileSync(new URL('../../AETHERION_CANON/07_GAMEPLAY_SYSTEMS/INTERACTION_RULES.json', import.meta.url))), records = canon.records ?? canon.rules ?? canon.interactions ?? Object.values(canon).find(Array.isArray);
  const ids = new Set(records.map((r) => r.id ?? r.interaction_id)), seen = new Set();
  for (let i = 0; i < 15; i++) for (let j = 0; j < 15; j++) { assert.ok(KINDS[answer(i, j)], `${i} on ${j}`); seen.add(recordOf(i, j)); }
  assert.equal(seen.size, 120); for (const id of ids) assert.ok(seen.has(id), id); assert.equal(ids.size, 120);
});
test('inside the canon ceilings', () => { assert.ok(MEET.r <= 4 && MEET.life <= 10000 && MEET.shove <= 6 && MEET.hold <= 2 && MEET.stop <= 2); });

test('the pieces stand where a hero will meet them, and every realm has each kind within its reach', () => {
  const S = make()._S;
  for (const o of OATHS) {
    const mine = S.meetings.all.filter((e) => e.oath === o.id);
    assert.ok(new Set(mine.map((e) => e.pub.sub)).size >= 12, `${o.id} ${mine.length}`);
    for (const e of mine) assert.ok(Math.hypot(e.x - o.center[0], e.z - o.center[1]) > 150);
  }
  assert.deepEqual(make()._S.meetings.all.map((e) => [e.id, e.x, e.z]), S.meetings.all.map((e) => [e.id, e.x, e.z]));
});

test('without the matter two elements leave each other alone', () => {
  const s = scene('ice', { foe: true }); s.S.removeEnt?.(s.e);
  blast(s.S, s.p, s.e.x + 30, s.e.z, 1, 2, 'fire', tech.fire);
  assert.equal(s.e.pub.stage, 'ready'); assert.equal(s.p.meetings.met.size, 0);
});
test('all 225 answers wake, end, rest and are ready again; a second strike on a waking piece does nothing', () => {
  const s = scene('ice', { foe: true });
  for (let i = 0; i < 15; i++) for (const m of MATTER) {
    s.p.hp = s.p.mhp; s.S.grid.remove(s.e); s.S.ents.delete(s.e.id);
    s.e = put(s.S, m, 'oath-07', s.p.x + 2, s.p.z, s.p.y);
    strike(s, ELEMENTS[i]);
    assert.equal(s.e.pub.stage, 'met', `${ELEMENTS[i]} on ${m.sub}`); assert.equal(s.e.kind, answer(i, m.i));
    const until = s.e.until; strike(s, 'fire'); assert.equal(s.e.until, until); assert.equal(s.e.pub.el, i);
    s.S.t += MEET.life; s.sim.tick(DT); s.sim.tick(DT); assert.equal(s.e.pub.stage, 'spent'); assert.equal(s.e.pub.el, undefined);
    strike(s, 'fire'); assert.equal(s.e.pub.stage, 'spent');
    s.S.t += MEET.rest; s.sim.tick(DT); assert.equal(s.e.pub.stage, 'ready');
  }
  assert.equal(s.p.meetings.met.size, 225); assert.equal(s.S.meetings.live.size, 0); assert.equal(s.S.meetings.screens.length, 0);
});
test('a basic strike, a burn and a creature wake nothing', () => {
  const s = scene('ice', { foe: true });
  strike(s, 'fire', s.p.basic.id); strike(s, 'fire', 'status/burn'); assert.equal(s.e.pub.stage, 'ready');
  blast(s.S, s.m, s.e.x, s.e.z, 1, 2, 'fire', 'mob/slam'); assert.equal(s.e.pub.stage, 'ready');
  const ab = s.p.hotbar.slice(1).find((a) => ['zone', 'line', 'projectile'].includes(a.shape) && elementOf(a, s.p));
  resolveAbility(s.S, s.p, ab, 1, { x: s.e.x, y: s.e.y, z: s.e.z }, { x: 1, z: 0 }, null); run(s.sim, 1.2);
  assert.ok(s.p.meetings.met.size >= 1, 'a real technique does');
});

test('foes are hindered, friends and the townsfolk never, and no answer deals damage', () => {
  const s = scene('graft', { foe: true }), hp = s.m.hp;
  strike(s, 'water'); run(s.sim, 1); // mends
  const t = scene('keystone', { foe: true }), q = join(t.sim, null, 'oath-05', 'p2'); t.S.place(q, t.p.x + 1, t.p.z + 1, 'test');
  strike(t, 'shadow'); run(t.sim, .2); // opens a way: quickens
  assert.ok(hasStatus(t.p, 'haste') && hasStatus(q, 'haste') && !hasStatus(t.m, 'haste'));
  const u = scene('hearth', { foe: true }), r = join(u.sim, null, 'oath-05', 'p2'); u.S.place(r, u.p.x + 1, u.p.z + 1, 'test');
  const full = u.m.hp; u.p.hp = u.p.mhp;
  strike(u, 'storm'); assert.ok(statusKind(u.m, 'stun')); assert.ok(!statusKind(r, 'stun') && !statusKind(u.p, 'stun')); assert.equal(u.m.hp, full);
  assert.equal(s.m.hp, hp);
});
test('pushes and pulls move a creature, within the ceiling', () => {
  for (const [el, sub, out] of [['wind', 'hearth', 1], ['storm', 'weight', -1]]) {
    const s = scene(sub, { foe: true }), d0 = Math.hypot(s.m.x - s.e.x, s.m.z - s.e.z), x0 = s.m.x, z0 = s.m.z;
    s.m.nextThink = Infinity; strike(s, el); run(s.sim, .5);
    const d1 = Math.hypot(s.m.x - s.e.x, s.m.z - s.e.z);
    assert.ok((d1 - d0) * out > .3, `${sub}: ${d0} to ${d1}`); assert.ok(Math.hypot(s.m.x - x0, s.m.z - z0) <= MOVED_MAX);
  }
});
test('a screen takes an enemy bolt from outside, and lets ours through', () => {
  const s = scene('cistern', { foe: true }); s.m.nextThink = Infinity; s.m.x = s.e.x + 8; s.S.grid.move(s.m);
  strike(s, 'fire'); assert.equal(s.e.kind, 'S');
  const hp = s.p.hp, shoot = (src, team, x, dx) => launchBolt(s.S, { src: src.id, team, x, z: s.e.z, dx, dz: 0, speed: 30, left: 20, r: .4, amount: 10, element: null, ability: 'x', opts: { noCrit: true } });
  shoot(s.m, TEAM_MOB, s.e.x + 7, -1); const ev = run(s.sim, .8);
  assert.equal(s.p.hp, hp); assert.ok(ev.some((e) => e.type === 'meet' && e.op === 'stop'));
  const was = s.m.hp; shoot(s.p, s.p.team, s.p.x, 1); run(s.sim, .8); assert.ok(s.m.hp < was);
});
test('the vow bowl serves only the one who gave, and Blood is paid from the striker alone', () => {
  const s = scene('bowl'), q = join(s.sim, null, 'oath-12', 'p2'); s.S.place(q, s.p.x + 1, s.p.z + 1, 'test');
  const a = s.p.hp, b = q.hp; strike(s, 'blood'); assert.ok(s.p.hp < a && s.p.hp > 0); assert.equal(q.hp, b);
  s.p.mp = 0; q.mp = 0; run(s.sim, .2); assert.ok(s.p.mp > q.mp + 1);
  s.p.hp = 1; s.S.t += 60000; s.sim.tick(DT); s.sim.tick(DT); s.p.hp = 1; strike(s, 'blood'); assert.ok(s.p.hp >= 1 && s.p.alive);
});
test('what was met is kept; garbage and old saves are met with an empty page', () => {
  const s = scene('ice'); strike(s, 'fire'); const saved = s.sim.serializePlayer?.('p1') ?? s.S.serialize?.(s.p);
  const met = [...s.p.meetings.met]; assert.deepEqual(met, [code(0, 1)]);
  for (const raw of [undefined, null, 7, { met: 'x' }, { met: [1e9, -1, 'a', null, 2.5, 224] }]) { const t = make(), p = join(t, { meetings: raw }); assert.ok(p.meetings.met.size <= 1); }
  if (saved) assert.deepEqual(saved.meetings.met, met);
});
test('the same strikes in the same order come out the same', () => {
  const go = () => { const s = scene('weight', { foe: true }); strike(s, 'storm'); run(s.sim, 2); return [s.m.x, s.m.z, s.p.hp, s.S.rng()]; };
  assert.deepEqual(go(), go());
});

test('a hero is held two seconds in eight at most, then stands firm for three', () => {
  const S = { t: 0 }, p = { k: 'p' }, held = [];
  for (; S.t < 30000; S.t += 100) { const d = controlled(S, p, .9); if (d > 0) held.push([S.t, S.t + d * 1000]); }
  for (let a = 0; a < 30000; a += 100) { let n = 0, end = a; for (const [f, t] of held) { const lo = Math.max(f, end), hi = Math.min(t, a + 8000); if (hi > lo) { n += hi - lo; end = hi; } } assert.ok(n <= CONTROL.hero.cap * 1000 + 1, `${a}: ${n}`); }
  assert.ok(held.length > 2, 'it can be held again later');
});
test('a stun and a root draw on one budget; a guardian is still only slowed', () => {
  const s = scene('ice', { foe: true });
  applyStatus(s.S, s.p, 'root', 5, 1, s.m); assert.ok(hasStatus(s.p, 'root').until - s.S.t <= 2001);
  applyStatus(s.S, s.p, 'stun', 1, 1, s.m); assert.ok(!hasStatus(s.p, 'stun'));
  const b = { ...s.m, role: 'boss', st: [] }; applyStatus(s.S, b, 'stun', 3, 1, s.p); assert.equal(b.st[0].id, 'slow');
});
test('one push moves a body six metres at most', () => { const s = scene('ice', { foe: true }), x = s.m.x; s.S.pushEnt(s.m, 40, 0); assert.ok(Math.abs(s.m.x - x - MOVED_MAX) < 1e-6); });

test('a guardian\'s own holds are its authored profile: never longer than the cap, never spending the shared budget', () => {
  const S = { t: 1000 }, p = { k: 'p' }, guardian = { k: 'm', lair: true }, wolf = { k: 'm' };
  assert.equal(controlled(S, p, 5, guardian), CONTROL.hero.cap); assert.equal(controlled(S, p, 1.6, { k: 'm', encounterOwner: 'x' }), 1.6);
  assert.equal(controlled(S, p, 1.5, wolf), 1.5); S.t += 1500; assert.equal(controlled(S, p, 1.5, wolf), .5); S.t += 600; assert.equal(controlled(S, p, 1, wolf), 0);
});
test('a scrap of a hold is shrugged off and not landed', () => {
  const S = { t: 1000 }, p = { k: 'p' }; controlled(S, p, 1.7); S.t += 1700; assert.equal(controlled(S, p, 1), 0); S.t += 2900; assert.equal(controlled(S, p, .2), 0);
});
