// The weight of a blow in the sim: what it shoves and what it leaves standing, and how long every creature warns first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { createMob } from '../../shared/sim/mobs.js';
import { dealDamage, applyStatus } from '../../shared/sim/combat.js';
import { KNOCK, knockDistance } from '../../shared/sim/combat-knock.js';
import { BOSS_SCRIPTS, wardenScript, heraldScript, finaleScript } from '../../shared/sim/bosses.js';
import { ARCHETYPES, CREATURES, FIGHT } from '../../shared/creatures.js';

function ring(role = 'common', fields = {}) {
  const sim = createSim({ seed: 7, bots: 0, firstEventMs: 1e9 }), S = sim._S;
  for (const m of [...S.mobs]) S.despawnMob(m);
  const at = flat(S), def = CREATURES.find((c) => c.archetype === 'hound');
  const m = createMob(S, def.id, at.x, at.z + 2, 6, { role, plain: true, fields: { temp: true, ...fields } });
  const src = { id: 'h', k: 'p', team: 1, st: [], x: at.x, y: 0, z: at.z, ry: 0, radius: 0.5, alive: true, hp: 1, mhp: 1, stats: {}, lvl: 6 };
  const hit = (share, opts) => dealDamage(S, src, m, Math.round(m.mhp * share), null, 'basic/test', { fixed: true, noCrit: true, ...opts });
  return { S, sim, m, at, hit, tick: () => sim.tick(0.05), run(s) { for (let i = 0; i < s * 20; i++) sim.tick(0.05); } };
}
/** Open, level ground: a shove stops at a bank, so the tests stand where there is none. */
function flat(S) {
  for (let x = -600; x < 600; x += 40) for (let z = -600; z < 600; z += 40) {
    const y = S.groundY(x, z); let ok = true;
    for (let a = 0; a < 8 && ok; a++) for (const r of [2, 5]) if (Math.abs(S.groundY(x + Math.cos(a) * r, z + Math.sin(a) * r) - y) > 0.3) ok = false;
    if (ok) return { x, z };
  }
  throw new Error('no level ground');
}

test('a blow shoves by its share of the victim, after the hit stop, and eases to rest in a fifth of a second', () => {
  const r = ring(); applyStatus(r.S, r.m, 'stun', 3, 1, null); // held still, so only the shove moves it
  r.hit(0.3); const z = r.m.z, steps = [];
  for (let i = 0; i < 12; i++) { const was = r.m.z; r.tick(); steps.push(r.m.z - was); }
  const first = steps.findIndex((s) => s > 0), moved = steps.filter((s) => s > 0);
  assert.equal((first + 1) * 50, KNOCK.hold); assert.equal(moved.length, KNOCK.ms / 50);
  for (let i = 1; i < moved.length; i++) assert.ok(moved[i] < moved[i - 1], 'it eases out');
  assert.ok(Math.abs(r.m.z - z - knockDistance(0.3, 'common', r.m.radius)) < 0.01);
  assert.ok(knockDistance(0.3) > 2 * knockDistance(0.08) && knockDistance(0.08) > 0.2 && knockDistance(1) <= KNOCK.max);
  assert.equal(knockDistance(0.01), 0, 'a chip moves nobody');
});

test('what stands fast: guardians, sentries, the rooted, whoever is committed to a marked blow, and burns', () => {
  const still = (r, opts) => { const { x, z } = r.m; r.hit(0.3, opts); assert.equal(r.m.knock ?? null, null); assert.deepEqual([r.m.x, r.m.z], [x, z]); };
  still(ring('boss')); still(ring('common', { encounterOwner: 'x' })); still(ring('common', { inert: true })); still(ring(), { dot: true });
  const sentry = ring(); sentry.m.speed0 = 0; still(sentry);
  const root = ring(); applyStatus(root.S, root.m, 'root', 3, 1, null); still(root);
  const wind = ring(); wind.m.casting = { mv: { id: 'slam' }, done: false }; still(wind);
  assert.ok(knockDistance(0.3, 'elite') < knockDistance(0.3) / 2, 'an elite gives half as much ground');
});

test('ten heroes cannot juggle one wolf, nor push it off its leash', () => {
  const r = ring(); applyStatus(r.S, r.m, 'stun', 3, 1, null); r.m.mhp = r.m.hp = 1e6;
  const z = r.m.z; for (let t = 0; t < 20; t++) { for (let i = 0; i < 10; i++) { r.m.hp = 1e6; r.hit(0.1); } r.tick(); }
  assert.ok(r.m.z - z > 1 && r.m.z - z < KNOCK.cap * 2.2, `${r.m.z - z} m in a second`);
  const e = ring(); applyStatus(e.S, e.m, 'stun', 3, 1, null); e.m.home = { x: e.at.x, z: e.m.z - e.m.leash + 4.1 }; const edge = e.m.z;
  e.hit(0.4); for (let i = 0; i < 12; i++) e.tick();
  assert.ok(e.m.z - edge < 0.5, 'the slide ends before the leash does');
});

test('the same blows give the same fight, and no dice are rolled for the shove', () => {
  const play = () => { const r = ring(); for (let i = 0; i < 5; i++) { r.hit(0.05); r.run(0.4); } return [r.m.x, r.m.z, r.S.rng()]; };
  assert.deepEqual(play(), play());
});

test('every creature warns before it strikes, and the heavier the blow the longer the warning', () => {
  const attack = (mv) => (mv.dmg ?? 0) > 0;
  for (const [id, f] of Object.entries(FIGHT)) {
    assert.ok(ARCHETYPES[id], id);
    assert.ok(f.basic.wind >= 0.3 && f.basic.wind <= 0.8, `${id}: basic ${f.basic.wind}`);
    for (const mv of f.moves) if (attack(mv)) {
      assert.ok(mv.wind >= 0.3, `${id}/${mv.id}: ${mv.wind}`);
      if (mv.dmg > f.basic.dmg) assert.ok(mv.wind >= f.basic.wind, `${id}/${mv.id} hits harder than the basic and warns less`);
    }
  }
  const scripts = [...Object.entries(BOSS_SCRIPTS), ...Object.entries(BOSS_SCRIPTS).map(([id, s]) => [`${id} (finale)`, finaleScript(s)]), ...CREATURES.flatMap((c) => [[`warden ${c.id}`, wardenScript(c, 7)], [`herald ${c.id}`, heraldScript(c)]])];
  for (const [id, s] of scripts) {
    const least = Math.min(1, ...s.phases.map((p) => p.windMul ?? 1));
    for (const mv of [s.basic, ...Object.values(s.moves)]) if (mv && attack(mv)) assert.ok(mv.wind * least >= 0.3, `${id}/${mv.id}: ${mv.wind * least}`);
  }
});
