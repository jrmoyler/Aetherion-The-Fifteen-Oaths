// Flight and height in combat, how each archetype fights, affixes, and pet bodies.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CREATURES, CREATURE_BY_ID, ARCHETYPES, FIGHT, AFFIX_IDS, PET_MODELS, petModel } from '../../shared/creatures.js';
import { ABILITY_BY_ID } from '../../shared/abilities.js';
import { OATHS } from '../../shared/oaths.js';
import { TICK_HZ } from '../../shared/protocol.js';
import { createSim } from '../../shared/sim/index.js';
import { computeStats } from '../../shared/sim/items.js';
import { dealDamage, applyStatus, hasStatus, resolveAbility, HEIGHT_REACH, LOW_REACH, outOfReach } from '../../shared/sim/combat.js';
import { createMob, affixFor, spawnPet } from '../../shared/sim/mobs.js';
import { strikeShape } from '../../shared/sim/moves.js';

const byArch = (arch, role) => CREATURES.find((c) => c.archetype === arch && c.role === role) ?? CREATURES.find((c) => c.archetype === arch && c.role !== 'boss' && c.role !== 'game');

/** An empty patch of a real world with one sturdy hero and whatever the test spawns beside them. */
function field(cls = 'sorcerer') {
  const sim = createSim({ seed: 15015, bots: 0, firstEventMs: 1e9 });
  const S = sim._S;
  sim.addPlayer('h', { name: 'Hero', oath: 'oath-01', cls });
  const p = S.players.get('h');
  p.lvl = 12; computeStats(p); p.mhp = p.hp = 1e6;
  const lair = S.lairs[0]; // open country, far from any sanctuary
  p.x = lair.x + 60; p.z = lair.z; p.y = S.groundY(p.x, p.z); S.grid.move(p); S.pgrid.move(p);
  for (const m of [...S.mobs]) if (m.alive && Math.hypot(m.x - p.x, m.z - p.z) < 200) S.despawnMob(m);
  const events = [];
  const run = (sec, each) => { for (let i = 0; i < sec * TICK_HZ; i++) { for (const o of sim.tick(1 / TICK_HZ)) if (o.msg?.e) events.push(o.msg.e); each?.(); } };
  const spawn = (id, dx, dz, lvl = 10, extra = {}) => createMob(S, id, p.x + dx, p.z + dz, lvl, { plain: true, ...extra, fields: { leash: 500, ...extra.fields } });
  return { sim, S, p, events, run, spawn };
}

test('a drake takes wing, is out of a blade\'s reach aloft, can be shot, and comes down to bite', () => {
  const { S, p, events, run, spawn } = field();
  const drake = spawn(byArch('drake', 'veteran').id, 8, 0);
  dealDamage(S, p, drake, 1, null, 'test/poke', {});
  let aloft = 0, grounded = 0, maxAlt = 0;
  run(40, () => { if (drake.air) aloft++; else grounded++; maxAlt = Math.max(maxAlt, drake.y - S.groundY(drake.x, drake.z)); });
  assert.ok(aloft > 0 && grounded > 0, 'it flies and it lands');
  assert.ok(maxAlt > 6, `real altitude (${maxAlt.toFixed(1)} m)`);
  assert.ok(events.some((e) => e.type === 'cast' && e.src === drake.id && e.move === 'dive' && e.telegraph), 'the dive is telegraphed');
  // climb back up and test reach
  run(30, () => { if (drake.air && !drake._seen) { drake._seen = true;
    assert.equal(S.fullState(drake, S.prep(drake, 0)).air, true, 'public state says aloft');
    assert.ok(outOfReach(p, drake));
    const hp = drake.hp;
    p.x = drake.x; p.z = drake.z - 1; p.ry = 0;
    resolveAbility(S, p, { id: 'test/slash', shape: 'melee', range: 3, damage: 50, kind: 'basic' }, 0, null, { x: 0, z: 1 }, drake);
    assert.equal(drake.hp, hp, 'a blade passes under it');
    dealDamage(S, p, drake, 50, null, 'test/bolt', {});
    assert.ok(drake.hp < hp, 'a shot reaches it');
  } });
  assert.ok(drake._seen);
});

test('a stunned flier falls, is hurt by the fall, and can be reached on the ground', () => {
  const { S, p, events, run, spawn } = field();
  const drake = spawn(byArch('drake', 'veteran').id, 8, 0);
  dealDamage(S, p, drake, 1, null, 'test/poke', {});
  let done = false;
  run(30, () => { if (drake.air && !done) { done = true; drake.stunImmune = 0; applyStatus(S, drake, 'stun', 2, 1, p); } });
  assert.ok(done);
  assert.ok(events.some((e) => e.type === 'fall' && e.id === drake.id));
  assert.ok(events.some((e) => e.type === 'hit' && e.dst === drake.id && e.ability === 'mob/fall'));
});

test('a hero in the air is missed by ground slams and low sweeps, never by tall ones', () => {
  const { S, p, spawn } = field();
  const golem = spawn(byArch('golem', 'veteran').id, 2, 0);
  const at = { shape: 'circle', x: p.x, z: p.z, r: 5 };
  const struck = (mv, hov) => { p.hov = hov; const n = strikeShape(S, golem, { as: 'slam', ...mv }, at, 10); p.hov = 0; return n; };
  assert.equal(HEIGHT_REACH, 2.5);
  assert.equal(struck({}, 0), 1);
  assert.equal(struck({}, 1), 1, 'a plain jump does not clear a slam');
  assert.equal(struck({}, 3), 0, 'a glide does');
  assert.equal(struck({ h: 'low' }, LOW_REACH + 0.2), 0, 'a jump clears a low sweep');
  assert.equal(struck({ h: 'low' }, 0), 1);
  assert.equal(struck({ h: 'tall' }, 30), 1, 'nothing clears a tall one');
});

test('heavy strikes shove heroes: the hit event carries a knockback vector', () => {
  const { S, p, events, run, spawn } = field();
  const golem = spawn(byArch('golem', 'veteran').id, 2, 0);
  strikeShape(S, golem, { as: 'slam', kb: 4 }, { shape: 'circle', x: golem.x, z: golem.z, r: 6 }, 10);
  run(0.1);
  const hit = events.find((e) => e.type === 'hit' && e.dst === p.id && e.kb);
  assert.ok(hit && Math.hypot(hit.kb.x, hit.kb.z) > 3.9 && hit.kb.up > 0);
  strikeShape(S, golem, { as: 'nova', shape: 'circle' }, { shape: 'circle', x: golem.x, z: golem.z, r: 6 }, 10); run(0.1);
  assert.ok(events.filter((e) => e.type === 'hit' && e.dst === p.id && e.kb).length === 2, 'a heavy blow shoves even when the move names no distance');
  const tele = (() => { const d = spawn(byArch('golem', 'veteran').id, 4, 0); dealDamage(S, p, d, 1, null, 'test/poke', {}); run(25); return events.find((e) => e.type === 'cast' && e.telegraph); })();
  assert.ok(tele && typeof tele.label === 'string' && tele.label.length > 1, 'a telegraphed cast carries its display name');
});

test('every archetype fights with telegraphed, named moves of its own', () => {
  const seen = {};
  for (const arch of Object.keys(ARCHETYPES)) {
    assert.ok(FIGHT[arch] && FIGHT[arch].beat, `${arch} has fight data and a counter`);
    const { S, p, events, run, spawn } = field();
    const m = spawn(byArch(arch, 'elite')?.id ?? byArch(arch).id, 6, 0, 10, { role: 'elite' });
    dealDamage(S, p, m, 1, null, 'test/poke', {});
    let n = 0;
    run(45, () => { if (++n % (7 * TICK_HZ) === 0) { if ((n / (7 * TICK_HZ)) % 2) p.x += 7; else { p.x = m.x + 1.5; p.z = m.z; } S.grid.move(p); S.pgrid.move(p); } }); // the hero backs off and closes in, as heroes do
    const casts = events.filter((e) => e.type === 'cast' && e.src === m.id);
    assert.ok(casts.length > 3, `${arch} attacks`);
    for (const e of casts) {
      assert.ok(e.move && e.as, `${arch} cast names its move`);
      if (e.move !== 'vent') assert.ok(e.wind >= 0.35, `${arch}/${e.move} wind ${e.wind}`);
    }
    seen[arch] = new Set(casts.map((e) => e.move));
    assert.ok(seen[arch].size >= 2, `${arch} has more than one move (${[...seen[arch]]})`);
  }
  assert.ok(seen.boar.has('charge') && seen.spider.has('web') && seen.treant.has('root-burst') && seen.drake.has('breath') && seen.wraith.has('hex'));
  assert.ok(new Set(Object.values(seen).map((s) => [...s].sort().join())).size >= 10, 'archetypes do not share a kit');
});

test('a boar\'s charge runs a straight line: sidestep it and it is winded with its flank open', () => {
  const { S, p, events, run, spawn } = field();
  const boar = spawn(byArch('boar', 'veteran').id, 10, 0);
  dealDamage(S, p, boar, 1, null, 'test/poke', {});
  let tele = null;
  run(20, () => {
    const e = events.find((x) => x.type === 'cast' && x.src === boar.id && x.move === 'charge' && !x.dodged); // sidestep every charge
    if (e) { e.dodged = true; tele ??= e; p.x += e.dir.z * 5; p.z -= e.dir.x * 5; S.grid.move(p); S.pgrid.move(p); }
  });
  assert.ok(tele && tele.shape === 'line' && tele.wind >= 1);
  assert.ok(events.some((e) => e.type === 'opening' && e.src === boar.id), 'a missed charge opens a counter');
  assert.ok(!events.some((e) => e.type === 'hit' && e.dst === p.id && e.ability === 'mob/charge'));
});

test('a golem\'s front shrugs off a third of a blow; its back does not', () => {
  const { S, p, spawn } = field();
  const golem = spawn(byArch('golem', 'veteran').id, 3, 0);
  golem.ry = Math.atan2(p.x - golem.x, p.z - golem.z);
  const front = dealDamage(S, p, golem, 100, null, 'test/poke', {});
  golem.ry += Math.PI;
  const back = dealDamage(S, p, golem, 100, null, 'test/poke', {});
  assert.ok(front < back * 0.72 && front > back * 0.58);
});

test('affixes: seeded by place, sent in public state, and each does what it says', () => {
  assert.equal(affixFor('common', 20, 10, 10), null);
  assert.equal(affixFor('elite', 4, 10, 10), null);
  assert.deepEqual(affixFor('elite', 9, 123.4, -55.1), affixFor('elite', 9, 123.4, -55.1));
  const spread = new Set(); for (let i = 0; i < 60; i++) spread.add(affixFor('elite', 9, i * 13.7, i * -7.3)[0]);
  assert.equal(spread.size, AFFIX_IDS.length, 'every affix turns up in the world');
  const { S, p, events, run, spawn } = field();
  const id = byArch('boar', 'veteran').id;
  const shielded = spawn(id, 5, 0, 10, { afx: ['shielded'] });
  assert.deepEqual(S.fullState(shielded, S.prep(shielded, 0)).afx, ['shielded']);
  dealDamage(S, p, shielded, 1, null, 'test/poke', {});
  assert.ok(hasStatus(shielded, 'shield'), 'a ward goes up when it wakes');
  const a = spawn(id, 5, 6, 10, { afx: ['linked'] }), b = spawn(id, 6, 8, 10);
  dealDamage(S, p, a, 1, null, 'test/poke', {});
  assert.equal(a.link, b.id);
  const linked = dealDamage(S, p, a, 100, null, 'test/poke', {});
  S.despawnMob(b);
  assert.ok(linked < dealDamage(S, p, a, 100, null, 'test/poke', {}) * 0.6, 'half damage while its partner lives');
  const volatile = spawn(id, -6, 0, 10, { afx: ['volatile'] });
  S.kill(volatile, p); run(0.1);
  const burst = events.find((e) => e.type === 'cast' && e.move === 'volatile-burst');
  assert.ok(burst && burst.telegraph && burst.wind >= 1);
  const frenzied = spawn(id, -6, 8, 10, { afx: ['frenzied'] });
  dealDamage(S, p, frenzied, 1, null, 'test/poke', {}); frenzied.hp = frenzied.mhp * 0.2; run(1);
  assert.ok(frenzied.frenzy && frenzied.pow > 1.3);
  const hasted = spawn(id, 0, 12, 10, { afx: ['hasted'] }), plain = spawn(id, 0, 14, 10);
  assert.ok(hasted.speed > plain.speed * 1.15);
});

test('every summon gets a creature body the client can draw; old callers still work', () => {
  const summons = Object.values(ABILITY_BY_ID).filter((ab) => ab.shape === 'summon');
  assert.ok(summons.length >= 5);
  for (const id of Object.keys(PET_MODELS)) assert.ok(ABILITY_BY_ID[id], `${id} is a real summon`);
  for (const ab of summons) for (const o of OATHS) {
    const [body, scale] = petModel(ab, o.id);
    assert.ok(CREATURE_BY_ID[body] && ARCHETYPES[CREATURE_BY_ID[body].archetype], `${ab.id} -> ${body}`);
    assert.ok(scale > 0.2 && scale <= 1);
  }
  const { S, p, run, events } = field();
  const pet = spawnPet(S, p, summons[0], { x: 1, z: 0 });
  assert.ok(CREATURE_BY_ID[pet.model], 'model is a creature id, not an ability id');
  assert.equal(pet.ab, summons[0].id);
  const pub = S.fullState(pet, S.prep(pet, 0));
  assert.ok(pub.sc > 0 && pub.ab === summons[0].id && pub.own === p.id);
  // a deployed weapon helper holds its ground and shoots
  const helper = spawnPet(S, p, { id: 'test-turret', name: 'Turret', element: 'tech', damage: 40 }, { x: 0, z: 1 });
  helper.deploy = true;
  assert.equal(helper.model, 'test-turret', 'a weapon helper keeps its own model id');
  const at = [helper.x, helper.z];
  const foe = createMob(S, byArch('boar', 'common').id, helper.x + 9, helper.z, 5, { plain: true });
  dealDamage(S, p, foe, 1, null, 'test/poke', {});
  const hp = foe.hp;
  run(6);
  assert.deepEqual([helper.x, helper.z], at, 'it does not walk');
  assert.ok(events.some((e) => e.type === 'hit' && e.src === helper.id && e.dst === foe.id) && hp > 0, 'it shoots what comes near');
});
