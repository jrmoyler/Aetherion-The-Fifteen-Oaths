// The changed animals and tending machines of the realms: where they stand, what they count as, and the mark each one makes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createSim } from '../../shared/sim/index.js';
import { createMob } from '../../shared/sim/mobs.js';
import { startMove } from '../../shared/sim/moves.js';
import { kill } from '../../shared/sim/wilds.js';
import { buildCamps } from '../../shared/sim/world.js';
import { CREATURE_BY_ID, CREATURES } from '../../shared/creatures.js';
import { ALTERED, GUARDIANS, OWN_BODIES, OWN_BY_ID, standIn } from '../../shared/own-bodies.js';
import { dealDamage } from '../../shared/sim/combat.js';
import { TICK_HZ } from '../../shared/protocol.js';
import { OATHS } from '../../shared/oaths.js';

const HEX = 'ef'.repeat(16), make = (opts = {}) => createSim({ seed: 15015, bots: 0, firstEventMs: 1e12, ...opts });
function pair(id) { const sim = make({ campsPerRegion: 1 }), S = sim._S; sim.addPlayer('p1', { t: 'hello', name: 'Tester', oath: 'oath-01', cls: 'ninja', token: HEX }); const p = S.players.get('p1'), x = 1500, z = 0; S.place(p, x, z + 3, 'test'); const m = createMob(S, id, x, z, 5); return { sim, S, p, m }; }

test('each realm has one changed animal and one tending machine, each in the place of a kind of its own realm', () => {
  for (const [list, role] of [[ALTERED, 'common'], [GUARDIANS, 'veteran']]) {
    assert.deepEqual(list.map((c) => c.oath), OATHS.map((o) => o.id));
    for (const c of list) { const of = CREATURES.find((k) => k.id === c.of); assert.ok(of && of.oath === c.oath && of.role === role && c.role === role, c.id); assert.ok(!CREATURES.some((k) => k.id === c.id || k.name === c.name)); assert.equal(CREATURE_BY_ID[c.id], c); }
  }
  assert.equal(new Set(OWN_BODIES.map((c) => c.moves[0].id)).size, 30); assert.equal(new Set(OWN_BODIES.map((c) => c.beat)).size, 30);
  for (const c of OWN_BODIES) assert.ok(existsSync(new URL(`../../game/public/assets/creatures/altered/${c.id}.glb`, import.meta.url)), `${c.id} has a body`);
});

test('they stand in the camps without changing who a camp is made of, and never in a first camp or a story', () => {
  for (const seed of [undefined, 7, 15015]) {
    const S = make(seed ? { seed } : {})._S, met = {};
    for (const c of S.camps) {
      assert.equal(c.mobs.length, c.members.length);
      c.mobs.forEach((m, j) => { assert.equal(m.def.id, c.members[j], 'counts as the member it replaces'); const own = OWN_BY_ID[m.model]; if (!own) return; assert.ok(!c.starter); assert.equal(m.role, CREATURE_BY_ID[c.members[j]].role); met[m.model] = (met[m.model] ?? 0) + 1; });
      assert.ok(c.mobs.filter((m) => OWN_BY_ID[m.model]).length <= 1);
    }
    for (const b of OWN_BODIES) assert.ok(met[b.id] >= 2, `${b.id} stands in ${met[b.id] ?? 0} camps of seed ${seed}`);
    assert.ok(S.mobs.every((m) => !(m.echo || m.camp?.storyEncounter) || !OWN_BY_ID[m.model]));
  }
  const camp = buildCamps(3).find((c) => c.starter); assert.equal(standIn(camp, camp.members[0], 0, 0), camp.members[0]);
});

test('each one makes its own mark, long enough to read, and the mark can be walked out of', () => {
  for (const c of OWN_BODIES) {
    const { sim, S, p, m } = pair(c.id), mv = m.moves[0]; assert.equal(m.moves.length, 1); assert.equal(m.headY, c.tall); assert.equal(m.def.id, c.of); assert.equal(m.name, c.name);
    assert.ok(mv.wind >= 0.9, `${c.id} warns for ${mv.wind}s`); p.invuln = true; p.invulnUntil = Infinity;
    startMove(S, m, mv, p); const seen = sim.tick(1 / 20).filter((o) => o.msg.t === 'ev' && o.msg.e.type === 'cast' && o.msg.e.src === m.id).map((o) => o.msg.e);
    assert.ok(seen.some((e) => e.move === mv.id && e.telegraph), `${c.id} paints ${mv.id}`);
  }
});

test('what is left of one keeps its own shape, and it still counts as its kind', () => {
  const { S, p, m } = pair('cinder-burrower'); m.credit.set(p.id, 1); kill(S, p, m);
  assert.equal(m.carcass.pub.who, 'cinder-burrower'); assert.equal(m.def.id, 'ember-hound');
});

test('a changed animal leaves people be while its country is mended, and fights when it is struck', () => {
  const at = (rest, strike) => {
    const sim = make({ campsPerRegion: 0, allowSpawnParam: true }), S = sim._S; sim.addPlayer('c', { t: 'hello', name: 'T', oath: 'oath-10', cls: 'ninja', token: HEX, spawn: { x: 2130, z: 670 } });
    const p = S.players.get('c'), m = createMob(S, 'gravity-crawler', p.x - 5, p.z, 4); p.campaignStep = null; S.beasts.realms['oath-10'].h.rest = rest;
    for (let i = 0; i < 40; i++) sim.tick(1 / TICK_HZ); if (strike) dealDamage(S, p, m, 5, 'gravity'); for (let i = 0; i < 5; i++) sim.tick(1 / TICK_HZ); return m.state;
  };
  assert.notEqual(at(0), 'idle', 'left alone it comes for you'); assert.equal(at(60), 'idle'); assert.notEqual(at(60, true), 'idle');
});
