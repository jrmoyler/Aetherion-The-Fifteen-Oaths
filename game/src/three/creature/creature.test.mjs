// creature-client: strike timing, boss builds, tier dress, pets, affixes, flight. Run: node --test src/three/creature/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CREATURES, ARCHETYPES } from '../../../../shared/creatures.js';
import { OATH_BY_ID } from '../../../../shared/oaths.js';
import { MOVES, MOVE_IDS, ATTACK_CONTACT, ROAR_PEAK, strikePlan, clipContact, moveOf, telegraphOf, insideTelegraph, chargeAt, beats } from './strike.js';
import { measureRig } from './kit.js';
import { buildDress, BUDGET, ELEMENTS, TIER_SCALE, rankOf } from './dress.js';
import { BOSSES, BOSS_IDS, buildBoss, growFor } from './bosses.js';
import { PET_BODIES, PET_ARCHETYPES, petBody, petOf } from './pets.js';
import { affixLook, AFFIX_LOOK, VISUAL_TRIS } from './visuals.js';
import { newFlight, stepFlight, altitudeShadow, canFly, hovers } from './flight.js';
import { strideReach } from '../creature-motion.js';

globalThis.self ??= globalThis;
globalThis.createImageBitmap ??= async () => ({ width: 1, height: 1, close() {} });
const assets = new URL('../../../public/assets/', import.meta.url);
const cache = new Map();
function load(name) {
  if (!cache.has(name)) cache.set(name, readFile(new URL(`creatures/${name}.glb`, assets)).then((d) => new GLTFLoader().parseAsync(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength), '')));
  return cache.get(name);
}
async function rigOf(name) { const g = await load(name), meshes = []; g.scene.updateMatrixWorld(true); g.scene.traverse((n) => n.isMesh && meshes.push(n)); return measureRig(meshes); }
const archetypes = Object.keys(ARCHETYPES);
const finiteBox = (built) => ['hide', 'metal', 'glow'].every((k) => { const b = built[k]?.boundingBox; return !built[k] || [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z].every(Number.isFinite); });
const draws = (built) => ['hide', 'metal', 'glow'].filter((k) => built[k]).length;

test('strike timing lands the contact frame at wind for every archetype clip', async () => {
  for (const arch of archetypes) {
    const { animations } = await load(arch), attack = animations.find((c) => c.name.toLowerCase() === 'attack'), roar = animations.find((c) => c.name.toLowerCase() === 'roar');
    assert.ok(attack && roar, `${arch} has attack and roar`);
    assert.ok(ATTACK_CONTACT[arch] > .2 && ATTACK_CONTACT[arch] < .7, `${arch} contact fraction`);
    const measured = clipContact(attack);
    assert.ok(measured === null || (measured > 0 && measured <= attack.duration), `${arch} measured contact inside the take`);
    for (const [clip, frac] of [[attack, ATTACK_CONTACT[arch]], [roar, ROAR_PEAK]]) for (const wind of [.25, .5, .8, 1.2, 1.8, 3]) {
      const contact = clip.duration * frac, plan = strikePlan(wind, contact, clip.duration);
      assert.ok(Math.abs(plan.lands - wind) < 1e-6, `${arch} ${clip.name} wind ${wind} lands at ${plan.lands}`);
      assert.ok(plan.speed >= .6 && plan.speed <= 1.7 && plan.delay >= 0 && plan.time >= 0 && plan.time <= contact);
    }
  }
  assert.equal(strikePlan(0, .4, 1).speed, 1, 'no wind plays the take as authored');
});

test('every move id has a performance, and a telegraph shape that covers its target', () => {
  assert.deepEqual(MOVE_IDS, ['claw', 'bite', 'bolt', 'slam', 'nova', 'roar', 'charge', 'dive', 'breath', 'sweep', 'summon', 'burrow', 'phase']);
  const src = { x: 10, z: 5, y: 0, ry: 0 };
  for (const id of MOVE_IDS) {
    const m = moveOf({ move: id, wind: 1, aim: { x: 10, y: 0, z: 9 }, dir: { x: 0, z: 1 }, radius: 4, strike: id === 'claw' || id === 'bite' || id === 'sweep' ? { x: 10, z: 5, reach: 3, halfAngle: .9 } : undefined }, 'drake');
    assert.ok(['attack', 'roar'].includes(m.clip) && typeof m.act === 'string', id);
    assert.ok(['lunge', 'inhale', 'rear', 'spread', 'roar', 'coil', 'dive', 'sweep', 'summon', 'burrow', 'phase'].includes(m.act), `${id} act ${m.act}`);
    const t = telegraphOf({ aim: { x: 10, y: 0, z: 9 }, dir: { x: 0, z: 1 }, radius: 4, shape: id === 'slam' ? 'zone' : undefined }, m, src);
    if (!MOVES[id].shape) { assert.equal(t, null, id); continue; }
    assert.ok(t && ['arc', 'line', 'cone', 'ring', 'shadow'].includes(t.shape) && t.duration === 1, id);
    const probe = t.shape === 'ring' || t.shape === 'shadow' ? [t.x, t.z + t.reach * .5] : [src.x, src.z + Math.min(2, t.reach * .5)];
    assert.ok(insideTelegraph(t, probe[0], probe[1]), `${id} covers the ground ahead`);
    assert.ok(!insideTelegraph(t, src.x + 40, src.z - 40), `${id} excludes far ground`);
  }
  assert.equal(moveOf({ move: 'made-up', wind: .5 }, 'hound').clip, 'attack', 'unknown move falls back to the attack take');
  assert.equal(moveOf({ ability: 'mob/nova', castTime: 1.8 }, 'golem').id, 'nova');
  assert.equal(moveOf({ move: 'kiln-breath' }, 'drake', { moves: { 'kiln-breath': { label: 'Kiln Breath', shape: 'cone', wind: 1.4 } } }).wind, 1.4);
  assert.ok(chargeAt(1, 1) > chargeAt(.5, 1) && chargeAt(1.3, 1) === 0, 'charge peaks on contact');
  assert.ok(beats(1, 1).gather > .99 && beats(1.5, 1).done);
});

test('all fifteen bosses have a build with finite bounds inside the boss budget, and it changes by phase', async () => {
  const bosses = CREATURES.filter((c) => c.role === 'boss');
  assert.equal(bosses.length, 15);
  assert.deepEqual([...BOSS_IDS].sort(), bosses.map((c) => c.id).sort());
  for (const c of bosses) {
    const rig = await rigOf(c.archetype), element = OATH_BY_ID[c.oath].element;
    for (const low of [false, true]) {
      const built = buildBoss(rig, c.id, element, c.tint, low);
      assert.ok(built.tris > 400, `${c.id} is more than trim (${built.tris})`);
      assert.ok(built.tris <= BUDGET.boss.tris, `${c.id} ${built.tris} tris within ${BUDGET.boss.tris}`);
      assert.ok(draws(built) <= 3 && finiteBox(built), `${c.id} draws and bounds`);
      const groups = new Set(); for (const k of ['hide', 'metal', 'glow']) { const a = built[k]?.attributes.aFx; if (a) for (let i = 0; i < a.count; i++) groups.add(a.getX(i)); }
      assert.ok(groups.has(2) && groups.has(3), `${c.id} has a second and a final form`);
      for (const k of ['hide', 'metal', 'glow']) built[k]?.dispose();
    }
    assert.ok(BOSSES[c.id].title.length > 3);
  }
  assert.deepEqual(growFor(0), [1, 1, 0, 0]); assert.deepEqual(growFor(1), [1, 0, 1, 0]); assert.deepEqual(growFor(2), [1, 0, 1, 1]);
});

test('tier and Oath dress: every archetype, tier and element stays in budget and grows with rank', async () => {
  for (const arch of archetypes) {
    const rig = await rigOf(arch); assert.ok(rig, arch);
    for (const element of ELEMENTS) {
      let last = -1;
      for (const tier of ['common', 'veteran', 'elite']) {
        const built = buildDress(rig, { archetype: arch, element, tier, palette: { glow: '#ffaa55' }, seed: 3 });
        assert.ok(built.tris <= BUDGET[tier].tris, `${arch} ${element} ${tier}: ${built.tris} tris over ${BUDGET[tier].tris}`);
        assert.ok(draws(built) <= 3 && finiteBox(built));
        assert.ok(built.tris > last, `${arch} ${element} ${tier} adds silhouette over the tier below`); last = built.tris;
        for (const k of ['hide', 'metal', 'glow']) built[k]?.dispose();
      }
    }
    for (const rank of ['warden', 'herald']) { const b = buildDress(rig, { archetype: arch, element: 'fire', tier: 'elite', rank, palette: {} }); assert.ok(b.tris <= BUDGET.boss.tris && b.glow, `${arch} ${rank}`); }
    const pet = buildDress(rig, { archetype: arch, element: 'nature', tier: 'pet', palette: {} }); assert.ok(pet.tris <= BUDGET.pet.tris);
  }
  assert.equal(rankOf('Rift Warden Ashmaw'), 'warden'); assert.equal(rankOf('Herald of the Kiln'), 'herald'); assert.equal(rankOf('Ash Hound'), null);
  assert.ok(TIER_SCALE.elite > TIER_SCALE.veteran && TIER_SCALE.veteran > TIER_SCALE.common);
});

test('every pet ability maps to an archetype whose GLB exists', async () => {
  for (const [ability, arch] of Object.entries(PET_BODIES)) { assert.ok(PET_ARCHETYPES.includes(arch) && ARCHETYPES[arch], ability); await access(new URL(`creatures/${arch}.glb`, assets)); }
  for (const id of [...Object.keys(PET_BODIES), 'some/new-summon']) { const p = petBody(id, 'oath-07', 'nature'); assert.ok(p && ARCHETYPES[p.archetype] && p.creature.pet && p.creature.scale < 1, id); }
  assert.equal(petBody('hound').archetype, 'hound', 'an archetype sent as model is used as it is');
  assert.equal(petBody(null), null);
  const wolf = CREATURES.find((c) => c.role === 'common'), pet = petOf(wolf);
  assert.ok(pet.pet && pet.role === 'pet' && pet.archetype === wolf.archetype && pet.tint.glow !== wolf.tint.glow, 'a summoned creature wears friendly colours');
});

test('affix visuals exist for the fixture list and unknown affixes still show', () => {
  for (const id of ['shield', 'shielded', 'volatile', 'haste', 'hasted', 'link', 'linked', 'vampiric', 'frenzied', 'regen', 'thorns']) { const look = affixLook(id); assert.ok(AFFIX_LOOK[id] ? look === AFFIX_LOOK[id] : look.kind !== 'motes' || id === 'vampiric' || id === 'regen', id); assert.ok(VISUAL_TRIS[look.kind] <= 400, `${id} within the affix budget`); }
  assert.equal(affixLook('never-heard-of-it', '#123456').kind, 'motes');
  assert.equal(new Set(['shield', 'volatile', 'haste', 'link'].map((a) => affixLook(a).kind)).size, 4, 'the four named affixes read differently');
});

test('flight: takes off, beats, banks, flares on landing; hoverers bob; the stride follows the ground speed', () => {
  assert.ok(canFly('drake') && canFly('raptor') && hovers('wraith') && hovers('wisp') && !canFly('hound'));
  const f = newFlight('drake');
  for (let i = 0; i < 60; i++) stepFlight(f, { air: true, y: 6, ground: 0, speed: 6, yawVel: 1 }, 1 / 30);
  assert.ok(f.k > .95 && f.phase > 5 && f.bank < -.1, 'aloft, beating, banked into the turn');
  stepFlight(f, { air: false, y: .1, ground: 0, speed: 1, yawVel: 0 }, 1 / 30);
  assert.ok(f.flare > .9, 'flares as it lands');
  for (let i = 0; i < 90; i++) stepFlight(f, { air: false, y: 0, ground: 0, speed: 0, yawVel: 0 }, 1 / 30);
  assert.ok(f.k < .02 && f.flare === 0, 'settled');
  const w = newFlight('wisp'); let lo = 1, hi = -1; for (let i = 0; i < 120; i++) { stepFlight(w, { y: 1, ground: 0 }, 1 / 30); lo = Math.min(lo, w.bob); hi = Math.max(hi, w.bob); }
  assert.ok(hi > .05 && lo < -.05);
  assert.ok(altitudeShadow(0).opacity === 0 && altitudeShadow(8).opacity > .2 && altitudeShadow(8).spread > 1);
  assert.ok(strideReach(.6, 1.2) < 1, 'a creep shortens the stride instead of skating'); assert.equal(strideReach(1.2, 1.2), 1); assert.ok(strideReach(3, 1.2) > 1.9);
});

test('every affix is its own shape, one draw, within its stated triangles, and big enough to see at 20 m', async () => {
  const { affixVisual } = await import('./visuals.js'), T = await import('three');
  const seen = new Map();
  for (const id of Object.keys(AFFIX_LOOK)) {
    const root = new T.Group(), v = affixVisual(id, root, { r: .5, h: 1.4 }), g = v.mesh.geometry;
    v.update(1.3, { speedEst: 0, root }, { root: { position: new T.Vector3(3, 0, 0), scale: root.scale } });
    assert.equal(root.children.length, 1, `${id}: one draw`);
    assert.ok((g.index?.count ?? g.attributes.position.count) / 3 <= VISUAL_TRIS[v.kind], `${id}: ${(g.index?.count ?? g.attributes.position.count) / 3} triangles`);
    root.updateMatrixWorld(true);
    const size = new T.Box3().setFromObject(v.mesh).getSize(new T.Vector3()), across = Math.max(size.x, size.z) * size.y;
    if (v.kind !== 'beam') assert.ok(across > .8, `${id}: ${across.toFixed(2)} m² of silhouette`);
    const key = v.mesh.geometry.uuid + ':' + (v.kind === 'core'); assert.ok(!seen.has(key), `${id} looks like ${seen.get(key)}`); seen.set(key, id);
    v.release(); assert.equal(root.children.length, 0);
  }
});
