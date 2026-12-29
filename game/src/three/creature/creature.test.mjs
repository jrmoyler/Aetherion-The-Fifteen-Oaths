// creature-client: strike timing, boss builds, tier dress, pets, affixes, flight. Run: node --test src/three/creature/
import test from 'node:test';
import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CREATURES, ARCHETYPES } from '../../../../shared/creatures.js';
import { OATH_BY_ID } from '../../../../shared/oaths.js';
import { MOVES, MOVE_IDS, ATTACK_CONTACT, ROAR_PEAK, strikePlan, clipContact, moveOf, telegraphOf, insideTelegraph, chargeAt, beats } from './strike.js';
import { Bone, Matrix4, Mesh, MeshStandardMaterial, Scene, ShaderLib, Skeleton, Vector3 } from 'three';
import { Kit, MATS, PARTS, measureRig } from './kit.js';
import { STYLE, Spectacle } from './spectacle.js';
import { SKINNED, patchSkin, skinBoss } from './bossSkin.js';
import { KIND, VEIL, lifeUniforms, patchSurface, patchVeil } from './surface.js';
import { PROPORTIONS, planBody, proportion, shiftClips } from '../creatureProportions.js';
import { buildDress, BUDGET, ELEMENTS, ELEMENT_STYLE, TIER_SCALE, rankOf } from './dress.js';
import { BOSSES, BOSS_IDS, buildBoss, growFor } from './bosses.js';
import { PET_BODIES, PET_ARCHETYPES, petBody, petOf } from './pets.js';
import { affixLook, AFFIX_LOOK, VISUAL_TRIS, auraRing } from './visuals.js';
import { newFlight, stepFlight, altitudeShadow, canFly, hovers } from './flight.js';
import { sparing } from './trim.js';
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
const finiteBox = (built) => MATS.every((k) => { const b = built[k]?.boundingBox; return !built[k] || [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z].every(Number.isFinite); });
const draws = (built) => MATS.filter((k) => built[k]).length;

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
      const cap = low ? BUDGET.boss.low : BUDGET.boss.tris; assert.ok(built.tris <= cap, `${c.id} ${built.tris} tris within ${cap}`);
      assert.ok(built.shed.length % 4 === 0 && built.shed.every(Number.isFinite), `${c.id} knows what to throw off`);
      assert.ok(draws(built) <= BUDGET.boss.draws && finiteBox(built), `${c.id} draws and bounds`);
      const groups = new Set(); for (const k of MATS) { const a = built[k]?.attributes.aFx; if (a) for (let i = 0; i < a.count; i++) groups.add(a.getX(i)); }
      assert.ok(groups.has(2) && groups.has(3), `${c.id} has a second and a final form`);
      for (const k of MATS) built[k]?.dispose();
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
    for (const rank of ['warden', 'herald']) { const b = buildDress(rig, { archetype: arch, element: 'fire', tier: 'elite', rank, palette: {} }); assert.ok(b.tris <= BUDGET.rank.tris && b.glow, `${arch} ${rank}`); }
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

test('every boss has its own body plan, skin and spectacle, and no two share one', () => {
  const ids = [...BOSS_IDS].sort();
  assert.deepEqual(Object.keys(PROPORTIONS).sort(), ids); assert.deepEqual([...SKINNED].sort(), ids); assert.deepEqual(Object.keys(STYLE).sort(), ids);
  assert.equal(new Set(ids.map((id) => JSON.stringify(STYLE[id]))).size, 15);
  for (const id of ids) {
    const chunk = '#include <common>\n#include <clipping_planes_fragment>\n#include <normal_fragment_begin>\n#include <emissivemap_fragment>', shader = { uniforms: {}, vertexShader: '#include <common>\n#include <skinning_vertex>\n#include <project_vertex>', fragmentShader: chunk };
    patchSkin(shader, lifeUniforms(), id); assert.ok(!/undefined|NaN/.test(shader.fragmentShader + shader.vertexShader) && shader.fragmentShader.includes('uSkinUnit'), id);
    const once = shader.fragmentShader; patchSkin(shader, lifeUniforms(), id); assert.equal(shader.fragmentShader, once, 'a second pass changes nothing');
  }
});

test('a skin changes the program key once, and a body worn again keeps one patch', () => {
  const mesh = new Mesh(undefined, new MeshStandardMaterial({ name: 'body' })), a = lifeUniforms(), b = lifeUniforms();
  skinBoss([mesh], 'gravemass', a); const key = mesh.material.customProgramCacheKey(); assert.ok(key.endsWith('|boss-gravemass'));
  skinBoss([mesh], 'gravemass', b); assert.equal(mesh.material.customProgramCacheKey(), key);
  const other = new Mesh(undefined, new MeshStandardMaterial({ name: 'body' })); skinBoss([other], 'gravemass', a, { low: true }); assert.notEqual(other.material.customProgramCacheKey(), key, 'the low tier compiles its own');
});

test('a mirrored piece is a true reflection: same bulk, faces still outward', async () => {
  const rig = await rigOf('golem'), volume = (g) => { let v = 0; const p = g.attributes.position, ix = g.index, a = new Vector3(), b = new Vector3(), c = new Vector3(); for (let i = 0; i < ix.count; i += 3) { a.fromBufferAttribute(p, ix.getX(i)); b.fromBufferAttribute(p, ix.getX(i + 1)); c.fromBufferAttribute(p, ix.getX(i + 2)); v += a.dot(b.cross(c)) / 6; } return v; };
  const make = (flip) => new Kit(rig).add('spike', 'chest', new Vector3(0, 0, 0), [0, 1, 0], [.3, 1], { flip }).build().hide;
  const plain = volume(make(false)), mirrored = volume(make(true)); assert.ok(plain > 0 && Math.abs(plain - mirrored) < 1e-4, `${plain} ${mirrored}`);
});

test('a reshaped boss keeps its bind pose at rest and its takes follow the moved joints', async () => {
  for (const c of CREATURES.filter((x) => x.role === 'boss')) {
    const g = await load(c.archetype); let mesh = null; g.scene.updateMatrixWorld(true); g.scene.traverse((n) => { if (n.isSkinnedMesh) mesh ??= n; });
    const plan = planBody(mesh.skeleton, PROPORTIONS[c.id]); assert.ok(plan.shift.size > 3, `${c.id} moves joints`);
    for (const m of plan.inverses) assert.ok(m.elements.every(Number.isFinite), c.id);
    const raw = g.animations, moved = shiftClips(raw, { id: `${c.id}-test`, shift: plan.shift }); assert.equal(moved.length, raw.length); assert.equal(shiftClips(raw, { id: `${c.id}-test`, shift: plan.shift }), moved, 'made once');
    const name = [...plan.shift.keys()].find((n) => raw[0].tracks.some((t) => t.name === `${n}.position`)); if (!name) continue;
    const before = raw[0].tracks.find((t) => t.name === `${name}.position`).values, after = moved[0].tracks.find((t) => t.name === `${name}.position`).values;
    assert.ok(Math.abs(after[1] - before[1] - plan.shift.get(name).y) < 1e-4, `${c.id} ${name}`);
  }
  assert.equal(proportion({ meshes: [] }, { role: 'common', id: 'gravemass' }), null, 'only bosses are reshaped');
});

test('a spectacle draws only while something happens, stays finite and leaves nothing behind', () => {
  const scene = new Scene(), root = new Mesh(); root.position.set(3, 1, 2); root.updateMatrixWorld(true);
  const bone = new Bone(), skeleton = new Skeleton([bone]), ground = (x) => x * .01;
  for (const id of BOSS_IDS) for (const low of [false, true]) {
    const s = new Spectacle(scene, id, { low }); assert.ok(!s.busy && s.draws === 0, `${id} idle`);
    s.shock(root, 6, ground); s.pillar(root, 1, 4); s.burst(root, 3); s.throwOff([0, 1, 0, 0, .3, 1.2, 0, 0], skeleton, new Matrix4(), root, .2);
    s.update(1 / 60, 1, 1, ground); assert.equal(s.draws, 4); assert.ok(s.bits.count <= (low ? 10 : 26));
    for (let i = 0; i < 90; i++) s.update(1 / 30, 1, 1, ground);
    assert.ok(s.bits.instanceMatrix.array.every(Number.isFinite) && s.wave.geometry.attributes.position.array.every(Number.isFinite), id);
    for (let i = 0; i < 60; i++) s.update(1 / 30, 1, 1, ground); assert.ok(!s.busy && s.draws === 0, `${id} ends`);
    s.dispose(); assert.equal(scene.children.length, 0);
  }
});

test('flat trim casts no shadow and is left out far away, comes back near, and a boss keeps all of it', () => {
  for (const boss of [false, true]) {
    const meshes = ['stag_1', 'stag__head__inlay', 'stag__head__ormolu'].map((name) => Object.assign(new Mesh(undefined, new MeshStandardMaterial()), { name })), [coat, ...trim] = meshes, update = sparing(meshes, boss);
    assert.ok(trim.every((m) => m.userData.noShadow) && !coat.userData.noShadow);
    const seen = [20, 46, 42, 38].map((d) => { update(d); return trim.every((m) => m.visible); });
    assert.deepEqual(seen, boss ? [true, true, true, true] : [true, false, false, true]); assert.ok(coat.visible);
  }
});

test('elite crowns mount to the skull below antlers, canopy and swept crests', async () => {
  for (const [archetype, limit] of [['stag', .09], ['treant', .28], ['raptor', .14]]) {
    const rig = await rigOf(archetype), head = rig.bones.get('head');
    const built = buildDress(rig, { archetype, tier: 'elite', element: 'fire' });
    let seen = false;
    for (const mat of MATS) {
      const a = built[mat]?.attributes;
      if (!a) continue;
      for (let i = 0; i < a.position.count; i++) {
        if (a.skinIndex.getX(i) !== head.index) continue;
        seen = true;
        assert.ok(a.aPivot.getY(i) - head.pos.y < limit, archetype);
        assert.ok(a.aPivot.getZ(i) > head.pos.z, archetype);
      }
      built[mat].dispose();
    }
    assert.ok(seen, archetype);
  }
});

test('wind-up opens the ridge, respects calm and releases on a break, reset or death', async () => {
  const hooks = registerHooks({ resolve(id, context, next) {
    return next(id.startsWith('@shared/') ? new URL('../../../../shared/' + id.slice(8), import.meta.url).href : id, context);
  } });
  try {
    const { adoptBody, beginStrike, bossEvent, creatureFrame, releaseBody } = await import('./index.js');
    // A finished animal grows no ridge; what answers the wind-up on it is its own light.
    { const { scene } = await load('hound'), own = []; scene.traverse((m) => { if (m.isSkinnedMesh) own.push(m); });
      const beast = { root: scene, id: 'own', kind: 'mob', creature: { ...CREATURES.find((c) => c.id === 'ember-hound'), role: 'elite' }, body: { meshes: own, animator: { playAnim() {} } } }, S = adoptBody(beast, { quality: { name: 'low' } });
      assert.equal(S.kits.length, 0); assert.ok(S.lights.length && S.lights.every((l) => l.cap > l.idle), 'the coat can light up'); releaseBody(beast); }
    // Bare rigs and bodies without a sculpt still wear one.
    const rig = await readFile(new URL('../../../../tools/creatures/rigs/hound.glb', import.meta.url)), root = (await new GLTFLoader().parseAsync(rig.buffer.slice(rig.byteOffset, rig.byteOffset + rig.byteLength), '')).scene, meshes = [];
    root.traverse(m => { if (m.isSkinnedMesh) meshes.push(m); });
    const base = CREATURES.find(c => c.id === 'ember-hound');
    const actor = { root, id: 'qa', kind: 'mob', creature: { ...base, role: 'elite' }, body: { meshes, animator: { playAnim() {} } } };
    const env = { quality: { name: 'low' }, flashScale: .35 };
    const state = adoptBody(actor, env);
    try {
      const kit = state.kits[0], { bristle, life } = kit.uniforms;
      assert.ok(kit.meshes.some(m => m.geometry.attributes.aFx.array.some(v => v < 0)));
      for (const op of ['break', 'reset', 'down']) {
        assert.ok(beginStrike(actor, { move: 'bite', wind: 1 }, 0, env));
        creatureFrame(actor, .016, .8, env);
        assert.ok(bristle.value > .5 && bristle.value < 1);
        assert.equal(life.uStrikePulse.value, bristle.value);
        assert.equal(life.uStrikeGain.value, .35);
        creatureFrame(actor, .016, .82, { ...env, calm: true });
        assert.equal(bristle.value, 0);
        assert.equal(life.uStrikePulse.value, 0);
        assert.ok(life.uCharge.value > .5);
        bossEvent(actor, { op }, env, .83);
        creatureFrame(actor, .016, .85, env);
        assert.equal(bristle.value + life.uCharge.value + state.act.gather + state.act.release, 0, op);
      }
    } finally { releaseBody(actor); }
  } finally { hooks.deregister(); }
});

test('KIND.scale, KIND.chitin, VEIL.embers, and surface shaders stay bloom-safe (< 1.9) with ordered smoothsteps', () => {
  assert.equal(typeof KIND.scale, 'number');
  assert.equal(typeof KIND.chitin, 'number');
  assert.notEqual(KIND.scale, KIND.chitin);
  assert.equal(typeof VEIL.embers, 'number');
  assert.ok((PARTS.horn().index?.count ?? PARTS.horn().attributes.position.count) / 3 <= 72, 'sculpted horn <= 72 tris');
  const checkSmoothstep = (src, label) => {
    for (const m of src.matchAll(/smoothstep\(\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*,/g)) {
      assert.ok(Number(m[1]) < Number(m[2]), `${label}: smoothstep(${m[1]}, ${m[2]}) must be ordered`);
    }
  };
  for (const low of [false, true]) {
    const sh = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
    patchSurface(sh, { ...lifeUniforms('#ffaa55'), uKitGlow: { value: new Vector3(1, .6, .3) }, uGrain: { value: 1 }, uKitSpan: { value: 2 } }, { low });
    assert.ok(sh.fragmentShader.includes('min(totalEmissiveRadiance, vec3(1.82))'), 'emissive clamped < 1.9');
    if (!low) {
      assert.ok(sh.fragmentShader.includes(`kind == ${KIND.scale}`), 'KIND.scale handled');
      assert.ok(sh.fragmentShader.includes(`kind == ${KIND.chitin}`), 'KIND.chitin handled');
      assert.ok(sh.fragmentShader.includes('uStrikePulse'), 'iron/stone runic trim ignites on strike');
    } else {
      assert.ok(sh.fragmentShader.includes('kind == 4 || kind == 9 || kind == 11 || kind == 18'), 'KIT_LOW preserves gloss vs matte roughness');
    }
    checkSmoothstep(sh.fragmentShader, `surface(low=${low})`);
  }
  const vsh = { uniforms: {}, vertexShader: ShaderLib.basic.vertexShader, fragmentShader: ShaderLib.basic.fragmentShader };
  patchVeil(vsh, { ...lifeUniforms('#ffaa55'), uKitGlow: { value: new Vector3(1, .6, .3) }, uGrain: { value: 1 }, uKitSpan: { value: 2 } });
  assert.ok(vsh.fragmentShader.includes(`kind == ${VEIL.embers}`), 'VEIL.embers handled');
  assert.ok(vsh.fragmentShader.includes('uCalm'), 'VEIL.embers respects uCalm');
  assert.ok(vsh.fragmentShader.includes('min(c * 1.25, vec3(1.8))'), 'veil clamped < 1.9');
  checkSmoothstep(vsh.fragmentShader, 'veil');
});

test('auraRing exposes uPhase/uHeat/uCalm uniforms, stays 1 draw / 2 tris, and clamps colour below 1.9 bloom threshold', () => {
  const ring = auraRing('#ff7a2a');
  try {
    const u = ring.material.uniforms, frag = ring.material.fragmentShader;
    assert.equal((ring.geometry.index?.count ?? ring.geometry.attributes.position.count) / 3, 2, 'auraRing stays 2 tris');
    assert.ok('uPhase' in u && 'uHeat' in u && 'uCalm' in u, 'uPhase, uHeat, uCalm uniforms present');
    assert.ok(frag.includes('uPhase') && frag.includes('uHeat') && frag.includes('uCalm'));
    assert.ok(frag.includes('min(col, vec3(1.8))'), 'auraRing colour clamped < 1.9');
    for (const m of frag.matchAll(/smoothstep\(\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*,/g)) {
      assert.ok(Number(m[1]) < Number(m[2]), `auraRing smoothstep(${m[1]}, ${m[2]}) ordered`);
    }
  } finally {
    ring.userData.release();
  }
});

test('Oath elite crowns vary across all four element families and seat cleanly below antlers and crests', async () => {
  const families = { diadem: 'fire', tiara: 'frost', crest: 'time', laurel: 'light' };
  assert.equal(new Set(Object.values(ELEMENT_STYLE).map((s) => s.crown)).size, 4, '4 crown families defined');
  const rig = await rigOf('stag'), head = rig.bones.get('head');
  const signatures = new Set();
  for (const [family, element] of Object.entries(families)) {
    assert.equal(ELEMENT_STYLE[element].crown, family);
    const built = buildDress(rig, { archetype: 'stag', tier: 'elite', element, palette: { glow: '#ffaa55' } });
    let headVerts = 0, headMetal = 0, headGlow = 0;
    for (const mat of MATS) {
      const a = built[mat]?.attributes;
      if (!a) continue;
      for (let i = 0; i < a.position.count; i++) {
        if (a.skinIndex.getX(i) !== head.index) continue;
        headVerts++;
        if (mat === 'metal') headMetal++;
        if (mat === 'glow') headGlow++;
        assert.ok(a.aPivot.getY(i) - head.pos.y < .09, `${element} crown sits below stag antlers`);
        assert.ok(a.aPivot.getZ(i) > head.pos.z, `${element} crown sits forward of head joint`);
      }
      built[mat].dispose();
    }
    assert.ok(headVerts > 0, `${element} has crown vertices`);
    signatures.add(`${headVerts}:${headMetal}:${headGlow}`);
  }
  assert.equal(signatures.size, 4, 'each of the 4 Oath crown families produces a distinct crown build');
});
