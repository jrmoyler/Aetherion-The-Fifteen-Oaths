import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { ABILITIES_BY_OATH, ABILITY_BY_ID, KITS } from '../../../shared/abilities.js';
import { createSim } from '../../../shared/sim/index.js';
import { createMob } from '../../../shared/sim/mobs.js';
import { resolveAbility } from '../../../shared/sim/combat.js';
import { moveFacts } from './fx-facts.js';
import { createFxLayer } from './fx-layer.js';
import { finalePlan } from './finales.js';

const ALL = Object.values(ABILITIES_BY_OATH).flat(), near = (a, b, what, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${what}: drawn ${a}, struck ${b}`);

/** Resolve one technique in the real simulation and list what it scheduled, in seconds after the release. */
function struck(sim, S, p, foe, ab, slot, distance) {
  foe.x = p.x; foe.z = p.z + distance; foe.y = S.groundY(foe.x, foe.z); foe.hp = foe.mhp; S.grid.move?.(foe); S.delayed.length = 0; p.st.length = 0;
  resolveAbility(S, p, { damage: 50, ...ab }, slot, { x: foe.x, y: foe.y, z: foe.z }, { x: 0, z: 1 }, foe);
  return S.delayed.map((d) => ({ ...d, s: (d.at - S.t) / 1000 }));
}
function field() {
  const sim = createSim({ seed: 11, bots: 0, campsPerRegion: 0, firstEventMs: 1e9 }); sim.addPlayer('c1', { t: 'hello', name: 'Tester', oath: 'oath-01', cls: 'sorcerer' });
  const S = sim._S, p = S.players.get('c1'), foe = createMob(S, 'reef-serpent', p.x, p.z + 5, p.lvl, { fields: { respawnMs: 0, temp: true } });
  Object.assign(foe, { mhp: 1e6, hp: 1e6, dmg: 0, speed: 0 }); return { sim, S, p, foe };
}

test('the picture knows where and when every one of the techniques strikes', () => {
  const { sim, S, p, foe } = field(); let zones = 0, lanes = 0, novas = 0; assert.equal(ALL.length, 607);
  for (const ab of ALL) for (const slot of [1, 5]) {
    const distance = Math.min(6, (ab.range || 6) * .6), facts = moveFacts(ab, { distance, ultimate: slot === 5 }), hits = struck(sim, S, p, foe, ab, slot, distance), id = `${ab.id} slot ${slot}`;
    if (facts.kind === 'zone') {
      const areas = hits.filter((h) => h.kind === 'area'), ticks = hits.find((h) => h.kind === 'zonetick'); assert.ok(areas.length, id);
      const times = areas.map((h) => h.s).concat(ticks ? Array.from({ length: ticks.left }, (_, i) => ticks.s + i) : []).sort((a, b) => a - b);
      assert.equal(facts.beats.length, times.length, `${id}: number of blows`); times.forEach((t, i) => near(facts.beats[i], t, `${id} blow ${i}`, 2e-3)); for (const h of areas) near(facts.radius, h.r, `${id} radius`); zones++;
    } else if (facts.kind === 'lane') {
      const own = hits.filter((h) => h.kind === 'hit' && h.dst === foe.id); assert.equal(own.length, facts.beats.length, `${id}: number of blows`);
      near(facts.radius, own[0].corridor.radius, `${id} half width`); near(facts.length, Math.hypot(own[0].corridor.ex - own[0].corridor.x, own[0].corridor.ez - own[0].corridor.z), `${id} length`, 1e-3);
      own.forEach((h, i) => near(facts.beats[i] + (ab.speed ? Math.min(1, distance / ab.speed) : 0), h.s, `${id} blow ${i}`, 2e-3)); assert.ok(facts.sweep >= own[0].s - 1e-3, id); lanes++;
    } else if (facts.kind === 'nova') { const a = hits.find((h) => h.kind === 'area'); assert.ok(a, id); near(facts.radius, a.r, `${id} radius`); near(facts.beats[0], a.s, `${id} delay`, 2e-3); novas++; }
    else assert.ok(!hits.some((h) => h.kind === 'area'), `${id} harms the ground and nothing is drawn`);
  }
  assert.ok(zones > 600 && lanes > 300 && novas > 2, `${zones} ${lanes} ${novas}`);
});

function layer() {
  const scene = new Scene(), camera = new PerspectiveCamera(50, 1.6, .1, 200); camera.position.set(0, 5, -8); camera.lookAt(0, 0, 4); camera.updateMatrixWorld();
  return { scene, fx: createFxLayer({ scene, camera, quality: { name: 'high' }, world: { heightAt: () => 0 }, addUpdate() {} }) };
}
test('the ground is marked until the blow, and the blow is drawn at its moment and size', () => {
  const { scene, fx } = layer(), caster = { position: new Vector3(), cls: 'sorcerer' }, DT = 1 / 60, done = new Set(), fronts = [];
  const { rings } = fx.systems, claim = rings.claim; rings.claim = (owner) => { const item = claim(owner); fronts.push(item); return item; };
  for (const ab of ALL) {
    const distance = 6, facts = moveFacts(ab, { distance }), key = [facts.kind, facts.radius, facts.length, facts.sweep.toFixed(3), facts.beats.map((b) => b.toFixed(3)), !!ab.family].join('|');
    if (facts.kind === null || done.has(key)) continue; done.add(key);
    fx.stopAll(); fx.cast({ ...ab, damage: 50 }, { caster, castTime: .3, local: true, dir: { x: 0, z: 1 }, target: new Vector3(0, 0, distance) });
    const seen = []; let gone = null; fronts.length = 0;
    for (let t = DT; t < .3 + facts.beats.at(-1) + facts.sweep + .4; t += DT) {
      fx.update(DT); const marked = !!scene.getObjectByName(facts.kind === 'lane' ? 'LineWindup' : 'ZoneWindup'); if (!marked && gone === null) gone = t;
      for (const { mesh } of fronts.splice(0)) if (Math.abs(mesh.scale.x * .93 - facts.radius) < .02) seen.push(t);
    }
    if (facts.kind === 'lane') near(gone, .3 + facts.sweep, `${ab.id}: lane mark goes with its front`, .04);
    if (facts.kind === 'zone') near(gone, .3 + facts.beats.at(-1), `${ab.id}: zone mark goes with its last blow`, .04);
    if (facts.kind === 'zone') { assert.equal(seen.length, facts.beats.length, ab.id); seen.forEach((t, i) => near(t, .3 + facts.beats[i], `${ab.id}: blow ${i}`, .04)); }
    if (facts.kind === 'nova') near(seen[0], .3 + facts.beats[0], `${ab.id}: nova`, .04);
  }
  assert.ok(done.size > 20, String(done.size)); fx.dispose();
});

test('the finale of a fifth slot comes down with the server', () => {
  let n = 0;
  for (const kit of Object.values(KITS)) for (const cls of ['ninja', 'sorcerer']) for (const { id } of kit[cls]) { const ab = ABILITY_BY_ID[id]; if (ab?.shape !== 'zone') continue; n++; for (const d of [3, 9]) near(finalePlan(ab, Math.min(d, ab.range)).at[0][3], moveFacts(ab, { distance: d, ultimate: true }).beats[0], id); }
  assert.ok(n > 60, String(n));
});

test('a cast broken off leaves nothing, and a crowd of casters stays inside the pools', () => {
  const { scene, fx } = layer(), one = { position: new Vector3(), cls: 'sorcerer' }, zone = ALL.find((a) => a.shape === 'zone' && !a.family), line = ALL.find((a) => a.shape === 'line' && !a.family);
  for (const ab of [zone, line]) {
    const handle = { stop() {} }; fx.cast(ab, { caster: one, castTime: .6, local: true, dir: { x: 0, z: 1 }, target: new Vector3(0, 0, 5) }, handle);
    for (let i = 0; i < 12; i++) fx.update(1 / 60); handle.stop(); for (let i = 0; i < 90; i++) fx.update(1 / 30);
    assert.equal(fx.stats.effects, 0, ab.id); assert.equal(fx.stats.volumes, 0); assert.equal(fx.stats.sigils, 0); assert.ok(!scene.getObjectByName('ZoneWindup') && !scene.getObjectByName('LineWindup'));
  }
  const cap = fx.volumes.spec.cap, sizes = []; let most = 0;
  for (let round = 0; round < 3; round++) {
    for (let n = 0; n < 24; n++) fx.cast(n % 2 ? zone : line, { caster: { position: new Vector3(n % 6 * 3, 0, n / 6 | 0), cls: 'sorcerer' }, castTime: .3, local: n === 0, dir: { x: 0, z: 1 }, target: new Vector3(n % 6 * 3, 0, 6) });
    for (let i = 0; i < 300; i++) { fx.update(1 / 30); most = Math.max(most, fx.stats.volumes); }
    sizes.push(fx.root.children.length);
  }
  assert.equal(sizes[2], sizes[1], 'the pools are full, and stay as they are');
  assert.equal(fx.cast(zone, { caster: { position: new Vector3(0, 0, 300) }, castTime: .3, local: false, target: new Vector3(0, 0, 305) }), null, 'too far off to be seen');
  assert.ok(most > 10 && most <= cap, String(most)); assert.equal(fx.stats.effects, 0); assert.equal(fx.stats.volumes, 0); fx.dispose();
});
