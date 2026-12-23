// Pure-logic tests for the animation runtime: move selection, combo window, lunge, blend space, two-bone IK,
// rig discovery on the old and the re-rigged skeletons, and the layered graph's state machine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { AnimationClip, Bone, Group, QuaternionKeyframeTrack, Skeleton, Vector3, VectorKeyframeTrack, Quaternion } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

registerHooks({ resolve(specifier, context, next) {
  if (specifier.startsWith('@shared/')) return next(new URL('../../../shared/' + specifier.slice(8), import.meta.url).href, context);
  return next(specifier, context);
} });
const { resolveClip, ComboTracker, selectMove, moveCategory, lungeCurve, lungeDistance, blendTime, COMBO } = await import('./anim-moves.js');
const { gaitWeights, directionWeights, locomotionWeights, phaseRate, Spring } = await import('./anim-blend.js');
const { solveTwoBone, legIK } = await import('./anim-ik.js');
const { discoverRig, splitClip, norm } = await import('./anim-rig.js');
const { AnimGraph } = await import('./anim-graph.js');
const { ABILITY_BY_ID, hotbarFor } = await import('@shared/abilities.js');

const LEGACY = ['attack_1', 'attack_2', 'attack_3', 'backpedal', 'cast_aoe', 'cast_channel', 'cast_release', 'death', 'dodge', 'emote_bow', 'hit', 'idle', 'idle_combat', 'interact', 'jump_loop', 'jump_start', 'land', 'run', 'sit', 'sprint', 'strafe_l', 'strafe_r', 'walk'];
const NEW = ['attack_4', 'heavy_slam', 'cast_projectile', 'cast_buff', 'dash_strike', 'hit_heavy', 'stagger', 'victory'];
const hasOf = list => { const s = new Set(list); return n => s.has(n); };

test('clips fall back gracefully on the legacy roster and resolve directly on the new one', () => {
  const legacy = hasOf(LEGACY), full = hasOf([...LEGACY, ...NEW]), creature = hasOf(['idle', 'walk', 'run', 'attack', 'hit', 'death']);
  assert.equal(resolveClip('attack_4', legacy), 'attack_3');
  assert.equal(resolveClip('heavy_slam', legacy), 'cast_aoe');
  assert.equal(resolveClip('cast_projectile', legacy), 'cast_release');
  assert.equal(resolveClip('cast_buff', legacy), 'cast_release');
  assert.equal(resolveClip('dash_strike', legacy), 'attack_3');
  assert.equal(resolveClip('hit_heavy', legacy), 'hit');
  assert.equal(resolveClip('victory', legacy), 'emote_bow');
  for (const n of NEW) assert.equal(resolveClip(n, full), n);
  assert.equal(resolveClip('attack_2', creature), 'attack');
  assert.equal(resolveClip('heavy_slam', creature), 'attack');
  assert.equal(resolveClip('emote', legacy), 'emote_bow');
  assert.equal(resolveClip('nonsense', legacy), null);
});

test('basic attacks chain 1→2→3(→4) inside the window and reset outside it', () => {
  const c = new ComboTracker(), dur = () => 0.6;
  assert.deepEqual([0, 0.8, 1.6].map(t => c.next(t, 3, dur)), [1, 2, 3]);
  assert.equal(c.next(2.4, 3, dur), 1, 'after the finisher the chain restarts');
  const d = new ComboTracker();
  assert.deepEqual([0, 0.8, 1.6, 2.4, 3.2].map(t => d.next(t, 4, dur)), [1, 2, 3, 4, 1]);
  const e = new ComboTracker();
  e.next(0, 4, dur);
  const late = Math.max(0.6, COMBO.minSpacing) + COMBO.grace + 0.01;
  assert.equal(e.next(late, 4, dur), 1, 'a pause longer than the window starts over');
  assert.equal(e.open(late + 0.2), true);
  assert.equal(e.open(late + 5), false);
});

test('ability shape/school/kind picks distinct fighting moves', () => {
  const full = hasOf([...LEGACY, ...NEW]), legacy = hasOf(LEGACY);
  const ninja = hotbarFor('oath-04', 'ninja'), sorc = hotbarFor('oath-04', 'sorcerer');
  assert.equal(selectMove(ninja[0], { cls: 'ninja', has: full, comboStep: 4 }).clip, 'attack_4');
  assert.equal(selectMove(ninja[0], { cls: 'ninja', has: legacy, comboStep: 4 }).clip, 'attack_3');
  assert.equal(selectMove(sorc[0], { cls: 'sorcerer', has: full }).clip, 'cast_projectile');
  assert.equal(selectMove(sorc[0], { cls: 'sorcerer', has: legacy }).clip, 'cast_release');
  assert.equal(selectMove(ABILITY_BY_ID['linear-ext/boost'], { cls: 'sorcerer', has: full }).clip, 'cast_buff');
  assert.equal(selectMove(ABILITY_BY_ID['collective/blink'], { cls: 'ninja', has: full }).clip, 'dash_strike');
  assert.equal(selectMove(ABILITY_BY_ID['linear/ice'], { cls: 'sorcerer', has: full }).clip, 'cast_projectile');
  const earth = Object.values(ABILITY_BY_ID).find(a => a.shape === 'zone' && a.school === 'earth');
  assert.equal(selectMove(earth, { cls: 'sorcerer', has: full }).clip, 'heavy_slam');
  assert.equal(selectMove(earth, { cls: 'sorcerer', has: legacy }).clip, 'cast_aoe');
  const softZone = Object.values(ABILITY_BY_ID).find(a => a.shape === 'zone' && moveCategory(a, 'sorcerer') === 'aoe');
  assert.equal(selectMove(softZone, { cls: 'sorcerer', has: full }).clip, 'cast_aoe');
  assert.equal(selectMove(softZone, { cls: 'sorcerer', has: full, ultimate: true }).clip, 'heavy_slam');
  assert.equal(selectMove(softZone, { cls: 'ninja', has: full, ultimate: true }).clip, 'heavy_slam');
  // Every catalog ability resolves to a clip the legacy rig has.
  for (const ab of Object.values(ABILITY_BY_ID)) for (const cls of ['ninja', 'sorcerer']) assert.ok(legacy(selectMove(ab, { cls, has: legacy }).clip), ab.id);
  // The kits use more than one move per class.
  const kinds = new Set(ninja.slice(1).map((ab, i) => selectMove(ab, { cls: 'ninja', has: full, ultimate: i === 4 }).clip));
  assert.ok(kinds.size >= 2, [...kinds].join());
});

test('melee lunge drives to the contact and settles back on the sim position', () => {
  assert.equal(lungeCurve(0, 0.2, 0.6), 0);
  assert.ok(Math.abs(lungeCurve(0.2, 0.2, 0.6) - 1) < 1e-9);
  assert.equal(lungeCurve(0.6, 0.2, 0.6), 0);
  assert.ok(lungeCurve(0.5999, 0.2, 0.6) < 1e-3);
  let prev = 0;
  for (let t = 0; t <= 0.6; t += 0.005) { const v = lungeCurve(t, 0.2, 0.6); assert.ok(Math.abs(v - prev) < 0.12, 'continuous at ' + t); prev = v; }
  assert.equal(lungeDistance('attack_2', Infinity), 0.28);
  assert.equal(lungeDistance('attack_4', 1.2, 1.05).toFixed(2), '0.15');
  assert.equal(lungeDistance('attack_1', 0.5, 1.05), 0, 'never steps into the target');
  assert.ok(blendTime('loco', 'jump') < blendTime('land', 'loco'));
});

test('blend space weights are normalised, continuous and fold missing clips', () => {
  for (let s = 0; s <= 10; s += 0.25) {
    const g = gaitWeights(s);
    assert.ok(Math.abs(g.idle + g.walk + g.run + g.sprint - 1) < 1e-9, 'gait sum at ' + s);
    const w = locomotionWeights({ speed: s, forward: Math.cos(s), lateral: Math.sin(s), combat: 0.5 }, () => true);
    assert.ok(Math.abs(Object.values(w).reduce((a, b) => a + b, 0) - 1) < 1e-9);
  }
  assert.equal(gaitWeights(0).idle, 1);
  assert.equal(gaitWeights(6).run, 1);
  assert.ok(gaitWeights(7.25).run > 0.4 && gaitWeights(7.25).sprint > 0.4);
  const d = directionWeights(0, 1, () => true);
  assert.equal(d.left, 1);
  const folded = directionWeights(0.6, 0.8, n => n === 'run');
  assert.ok(Math.abs(folded.fwd - 1) < 1e-9);
  const pivot = locomotionWeights({ speed: 0, turn: 0.6 }, () => true);
  assert.ok(Math.abs(pivot.walk - 0.6) < 1e-9, 'turning in place steps on the walk cycle');
  assert.ok(phaseRate({ run: 1 }, { run: 0.96 }, 6) > phaseRate({ walk: 1 }, { walk: 1.46 }, 2.2));
  const sp = new Spring(100); for (let i = 0; i < 120; i++) sp.step(1, 1 / 60);
  assert.ok(Math.abs(sp.x - 1) < 1e-3);
});

test('two-bone IK keeps bone lengths, reaches the target and clamps when out of reach', () => {
  const a = new Vector3(0, 1, 0), b = new Vector3(0, 0.55, 0.05), c = new Vector3(0, 0.1, 0);
  const l1 = a.distanceTo(b), l2 = b.distanceTo(c);
  const nb = new Vector3(), nc = new Vector3();
  for (const t of [new Vector3(0, 0.3, 0.1), new Vector3(0.1, 0.2, -0.05), new Vector3(0, 0.5, 0.2)]) {
    const r = solveTwoBone(a, b, c, t, new Vector3(0, 0, 1), nb, nc);
    assert.ok(Math.abs(nb.distanceTo(a) - l1) < 1e-6);
    assert.ok(Math.abs(nc.distanceTo(nb) - l2) < 1e-6);
    assert.ok(nc.distanceTo(t) < 1e-4, 'reaches ' + t.toArray());
    assert.equal(+r.toFixed(4), 1);
    assert.ok(nb.z > 0, 'knee stays on its bend side');
  }
  const far = new Vector3(0, -2, 0);
  const r = solveTwoBone(a, b, c, far, new Vector3(0, 0, 1), nb, nc);
  assert.ok(r < 1 && nc.distanceTo(a) <= l1 + l2 + 1e-6);
  // Straight limb uses the pole.
  solveTwoBone(new Vector3(0, 1, 0), new Vector3(0, 0.5, 0), new Vector3(0, 0, 0), new Vector3(0, 0.3, 0), new Vector3(0, 0, 1), nb, nc);
  assert.ok(nb.z > 0.1);
});

function bone(name, parent, y = 0, z = 0) { const b = new Bone(); b.name = name; b.position.set(0, y, z); parent?.add(b); return b; }
function legRig() {
  const root = new Group(), hips = bone('hips', null, 1);
  root.add(hips);
  const thigh = bone('thighL', hips, -0.05), shin = bone('shinL', thigh, -0.45, 0.03), foot = bone('footL', shin, -0.45, -0.03);
  bone('footR', bone('shinR', bone('thighR', hips, -0.05), -0.45, 0.03), -0.45, -0.03);
  return { root, hips, thigh, shin, foot };
}

test('legIK plants a skeleton foot on the target and keeps its orientation', () => {
  const { root, thigh, shin, foot } = legRig();
  root.updateMatrixWorld(true);
  const q0 = foot.getWorldQuaternion(new Quaternion());
  const target = foot.getWorldPosition(new Vector3()).add(new Vector3(0, 0.22, 0.05));
  legIK({ thigh, shin, foot }, target, new Vector3(0, 0, 1), 1);
  root.updateMatrixWorld(true);
  assert.ok(foot.getWorldPosition(new Vector3()).distanceTo(target) < 1e-3);
  assert.ok(foot.getWorldQuaternion(new Quaternion()).angleTo(q0) < 1e-4);
});

async function loadGlb(path) {
  globalThis.self ??= globalThis;
  globalThis.createImageBitmap ??= async () => ({ width: 1, height: 1, close() {} });
  const bytes = await readFile(new URL('../../public/assets/' + path, import.meta.url));
  return new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
}

test('rig discovery works on the shipped 23-joint rig, on a re-rig with helpers, and on creatures', async () => {
  const hero = await loadGlb('characters/oath-04-ninja.glb');
  const r = discoverRig(hero.scene);
  assert.ok(r.biped && r.legs.L.thigh.name === 'thighL' && r.legs.R.foot.name === 'footR');
  assert.ok(r.upper.has('spine1') && r.upper.has('handR') && r.upper.has('head'));
  assert.ok(!r.upper.has('thighL') && !r.upper.has('hips') && !r.upper.has('spine'));
  assert.equal(r.springs.length, 0);
  // Re-rigged hero: twist, finger, cloth and weapon helpers (GLTFLoader names, punctuation stripped).
  const root = new Group(), rootB = bone('root', null); root.add(rootB);
  const hips = bone('hips', rootB, 1), sp = bone('spine', hips, 0.1), sp1 = bone('spine1', sp, 0.12), sp2 = bone('spine2', sp1, 0.12);
  const ua = bone('upperarmR', sp2, 0.1), tw = bone('upperarm_twistR', ua, 0.1), fa = bone('forearmR', ua, 0.25), hand = bone('handR', fa, 0.25);
  const finger = bone('index01R', hand, 0.05), weapon = bone('weaponR', hand, 0.05);
  const cloth1 = bone('cloth_back01', sp, -0.1, -0.1), cloth2 = bone('cloth_back02', cloth1, -0.15), cloth3 = bone('cloth_back03', cloth2, -0.15);
  for (const s of ['L', 'R']) { const th = bone('thigh' + s, hips, -0.05); bone('thigh_twist' + s, th, -0.2); const sh = bone('shin' + s, th, -0.45); bone('foot' + s, sh, -0.45); }
  void tw; void finger; void cloth3; void weapon;
  const rr = discoverRig(root);
  assert.ok(rr.biped);
  assert.equal(rr.legs.L.thigh.name, 'thighL');
  for (const n of ['upperarm_twistR', 'index01R', 'weaponR', 'handR']) assert.ok(rr.upper.has(n), n);
  assert.ok(!rr.upper.has('cloth_back01'), 'cloth hangs from the lower spine and stays with the legs');
  const chains = rr.springs.map(c => c.map(b => b.name).join('>'));
  assert.ok(chains.includes('cloth_back01>cloth_back02>cloth_back03'), chains.join());
  assert.ok(chains.includes('weaponR'));
  assert.ok(!chains.some(c => /twist|index/.test(c)));
  const hound = await loadGlb('creatures/hound.glb');
  const hr = discoverRig(hound.scene);
  const hc = hr.springs.map(c => c.map(b => b.name).join('>'));
  assert.ok(hc.includes('tail1>tail2>tail3>tail4') && hc.includes('ear_L'), hc.join());
  assert.ok(!hc.some(c => /fore/.test(c)), 'forearm is not an ear');
  assert.equal(norm('shoulder.L'), 'shoulderl');
});

test('clip split partitions every track between the lower and upper body', async () => {
  const hero = await loadGlb('characters/oath-04-ninja.glb');
  const rig = discoverRig(hero.scene), clip = hero.animations.find(c => c.name === 'attack_1');
  const { lower, upper } = splitClip(clip, rig.upper);
  assert.equal(lower.tracks.length + upper.tracks.length, clip.tracks.length);
  assert.ok(upper.tracks.every(t => rig.upper.has(t.name.split('.')[0])));
  assert.ok(lower.tracks.some(t => t.name === 'hips.position'));
  assert.equal(splitClip(clip, rig.upper), splitClip(clip, rig.upper), 'cached');
});

function synthetic(names) {
  const { root, hips } = legRig();
  const spine1 = bone('spine1', hips, 0.2); bone('head', spine1, 0.4);
  const track = (b, x) => new QuaternionKeyframeTrack(`${b}.quaternion`, [0, 1], [x, 0, 0, Math.sqrt(1 - x * x), x, 0, 0, Math.sqrt(1 - x * x)]);
  const clips = names.map((n, i) => new AnimationClip(n, 1, [track('spine1', 0.01 * (i + 1)), track('thighL', 0.02 * (i + 1)),
    new VectorKeyframeTrack('hips.position', [0, 1], [0, 1, 0, 0, 1, 0])]));
  new Skeleton([]);
  return { scene: root, animations: clips };
}

test('graph state machine: jump → fall → land → loco, dodge, death, revive', () => {
  const g = synthetic(LEGACY);
  const graph = new AnimGraph(g.scene, g, { kind: 'player', quality: 'high' });
  assert.equal(graph.baseKey, 'loco');
  graph.setState('jump'); assert.equal(graph.baseKey, 'jump');
  for (let i = 0; i < 8; i++) graph.update(0.04);
  assert.equal(graph.baseKey, 'fall', 'jump_start hands over to the airborne loop');
  graph.setState('land'); graph.update(0.04); assert.equal(graph.baseKey, 'land');
  graph.setState('loco'); assert.equal(graph.state, 'land', 'landing is not cut short');
  for (let i = 0; i < 10; i++) graph.update(0.04);
  assert.equal(graph.state, 'loco'); assert.equal(graph.baseKey, 'loco');
  graph.playAnim('attack_1'); graph.setState('dodge');
  assert.equal(graph.action, null, 'dodge cancels the swing');
  graph.setState('loco');
  graph.setState('dead'); graph.update(0.1); assert.equal(graph.baseKey, 'dead');
  graph.playAnim('attack_1'); assert.equal(graph.slots.filter(s => !s.ending).length, 0, 'the dead do not attack');
  graph.setState('loco'); assert.equal(graph.baseKey, 'loco');
  graph.setState('emote'); assert.equal(graph.baseKey, 'pose');
});

test('graph action layer: masked strikes on the move, channel loops, hits never cancel a swing', () => {
  const g = synthetic(LEGACY);
  const graph = new AnimGraph(g.scene, g, { kind: 'player', quality: 'high' });
  graph.speed = 6; graph.forward = 1;
  for (let i = 0; i < 20; i++) graph.update(1 / 30);
  graph.playAnim('attack_2');
  for (let i = 0; i < 4; i++) graph.update(1 / 30);
  const e = graph.entries.get('attack_2');
  assert.ok(e.upper.weight > 0.95, 'upper body swings: ' + e.upper.weight);
  assert.ok(e.lower.weight < 0.1, 'legs keep running: ' + e.lower.weight);
  assert.ok(graph.entries.get('run').lower.weight > 0.85);
  assert.equal(graph.action, 'attack_2');
  graph.playAnim('hit');
  assert.equal(graph.slots.at(-1).name, 'attack_2', 'hit lands as a flinch, not a cancel');
  for (let i = 0; i < 40; i++) graph.update(1 / 30);
  assert.equal(graph.action, null, 'the action layer releases after the clip');
  // Standing still the whole body plays it.
  graph.speed = 0;
  for (let i = 0; i < 30; i++) graph.update(1 / 30);
  graph.playAnim('attack_1');
  for (let i = 0; i < 4; i++) graph.update(1 / 30);
  assert.ok(graph.entries.get('attack_1').lower.weight > 0.9);
  graph.playAnim('cast_channel');
  for (let i = 0; i < 45; i++) graph.update(1 / 30);
  assert.equal(graph.channel, true); assert.equal(graph.action, 'cast_channel');
  graph.playAnim('cast_release');
  graph.update(1 / 30);
  assert.equal(graph.channel, false);
  // Combo uses the finisher only when the model has it.
  assert.deepEqual([0, 0.7, 1.4, 2.1].map(t => graph.nextCombo(t)), [1, 2, 3, 1]);
});

test('graph on a shipped hero: phase-synced gaits, finite pose, foot IK onto a slope', async () => {
  const hero = await loadGlb('characters/oath-04-ninja.glb');
  const parent = new Group(); parent.add(hero.scene);
  const slope = (x, z) => 0.18 * z; // 10° ramp rising along +Z (the hero's forward)
  const graph = new AnimGraph(hero.scene, hero, { kind: 'player', quality: 'high', ground: slope });
  graph.baseY = 0;
  for (const k of ['walk', 'run', 'sprint', 'strafe_l', 'strafe_r', 'backpedal']) assert.ok(graph.gaitPhase[k] >= 0 && graph.gaitPhase[k] < 1, k);
  for (let i = 0; i < 60; i++) graph.update(1 / 30);
  parent.updateMatrixWorld(true);
  const rig = graph.rig, fl = rig.legs.L.foot.getWorldPosition(new Vector3()), fr = rig.legs.R.foot.getWorldPosition(new Vector3());
  for (const v of [fl, fr]) assert.ok(Number.isFinite(v.x + v.y + v.z));
  // Each foot sits at the slope height under it (plus the authored ankle height of idle, measured flat).
  const flat = new AnimGraph((await loadGlb('characters/oath-04-ninja.glb')).scene, hero, { kind: 'player', quality: 'high', ground: () => 0 });
  flat.baseY = 0;
  for (let i = 0; i < 60; i++) flat.update(1 / 30);
  flat.root.updateMatrixWorld(true);
  const ankle = flat.rig.legs.L.foot.getWorldPosition(new Vector3()).y;
  assert.ok(Math.abs(fl.y - (slope(fl.x, fl.z) + ankle)) < 0.03, `left foot ${fl.y} vs ${slope(fl.x, fl.z) + ankle}`);
  assert.ok(Math.abs(fr.y - (slope(fr.x, fr.z) + ankle)) < 0.03, `right foot ${fr.y} vs ${slope(fr.x, fr.z) + ankle}`);
  assert.ok(graph.proc.ik.drop < 0, 'the pelvis drops toward the downhill foot');
  // q=low skips IK.
  const low = new AnimGraph((await loadGlb('characters/oath-04-ninja.glb')).scene, hero, { kind: 'player', quality: 'low', ground: slope });
  low.baseY = 0; for (let i = 0; i < 10; i++) low.update(1 / 30);
  assert.equal(low.proc.ik.w, 0);
  // Running: phase advances at the stride rate and the gaits share it.
  graph.speed = 6; for (let i = 0; i < 30; i++) graph.update(1 / 30);
  assert.ok(graph.entries.get('run').lower.weight > 0.8);
  graph.dispose(); flat.dispose(); low.dispose();
});

test('lunge offsets the body root forward and returns it exactly; creature death waits for its clip', async () => {
  const { startLunge, applyReaction, deathProgress } = await import('./juice-react.js');
  const bodyRoot = new Group();
  const actor = { kind: 'player', alive: true, root: { rotation: { y: 0 }, scaling: { z: 1 } }, body: { root: bodyRoot, height: 1.8 } };
  startLunge(actor, 0.4, 0.2, 0.6);
  let peak = 0;
  for (let i = 0; i < 40; i++) { applyReaction(actor, 1 / 60); peak = Math.max(peak, bodyRoot.position.z); }
  assert.ok(peak > 0.39 && peak <= 0.4 + 1e-9, 'peak ' + peak);
  for (let i = 0; i < 40; i++) applyReaction(actor, 1 / 60);
  assert.equal(bodyRoot.position.z, 0);
  assert.equal(actor._lunge, null);
  assert.equal(deathProgress(1.5, 2.0), 0, 'sink waits for a 2 s death clip');
  assert.ok(deathProgress(2.5, 2.0) > 0);
});

test('retriggering an active cast keeps one mixer slot and the current blend weight', () => {
  const g = synthetic(LEGACY);
  const graph = new AnimGraph(g.scene, g, { kind: 'player', quality: 'high' });
  graph.playAnim('cast_release');
  graph.update(1 / 30);
  const weight = graph.slots[0].w;
  graph.playAnim('cast_release');
  assert.equal(graph.slots.length, 1);
  assert.equal(graph.slots[0].w, weight);
  assert.equal(graph.slots[0].t, 0);
  for (let i = 0; i < 60; i++) graph.update(1 / 30);
  assert.equal(graph.slots.length, 0);
});

test('interrupting a partially blended jump preserves total pose weight across three sources', () => {
  const hero = synthetic(LEGACY);
  const graph = new AnimGraph(hero.scene, hero);
  graph.setState('jump');
  graph.update(.03);
  graph.setState('dodge');
  for (let i = 0; i < 10; i++) {
    graph.update(.01);
    const total = [...graph.sources.values()].reduce((sum, s) => sum + s.w, 0);
    assert.ok(Math.abs(total - 1) < 1e-6, 'base weight ' + total);
  }
  graph.dispose();
});

test('running landing returns to a live stride after contact, while a stationary hero settles', () => {
  for (const speed of [0, 6]) {
    const hero = synthetic(LEGACY);
    const graph = new AnimGraph(hero.scene, hero);
    graph.speed = speed;
    for (let i = 0; i < 30; i++) graph.update(.02);
    graph.setState('fall'); graph.update(.2);
    graph.setState('land'); graph.update(.05);
    assert.ok(graph.entries.get('land').lower.weight > .999);
    const phase = graph.phase;
    for (let i = 0; i < 6; i++) graph.update(.02);
    if (speed) {
      assert.notEqual(graph.phase, phase);
      assert.ok(graph.entries.get('run').lower.weight > .99);
    } else assert.ok(graph.entries.get('land').lower.weight > .999);
    graph.dispose();
  }
});

test('a late channel hit stays additive and burst flinches remain bounded', () => {
  const hero = synthetic(LEGACY);
  const graph = new AnimGraph(hero.scene, hero);
  graph.playAnim('cast_channel');
  graph.update(.92);
  for (let i = 0; i < 25; i++) {
    graph.playAnim('hit');
    graph.react(.6, .8, 1);
  }
  assert.equal(graph.slots.length, 1);
  assert.equal(graph.slots[0].name, 'cast_channel');
  assert.ok(Math.hypot(graph.proc.hitP.v, graph.proc.hitR.v) <= 8.001);
  graph.update(.04);
  assert.ok(graph.channel);
  graph.dispose();
});

test('body inertia tracks strafe direction, absorbs landings and settles on a shipped sorcerer', async () => {
  const hero = await loadGlb('characters/oath-09-sorcerer.glb');
  const graph = new AnimGraph(hero.scene, hero, { quality: 'high', ground: () => 0 });
  const start = hero.scene.position.clone();
  graph.forward = 0; graph.speed = 4;
  for (const lateral of [1, -1]) {
    graph.lateral = lateral;
    for (let i = 0; i < 45; i++) graph.update(1 / 60);
    assert.ok(graph.proc.roll.x * lateral < -.03);
  }
  graph.setState('land');
  graph.proc.land(12);
  graph.update(.05);
  assert.ok(graph.proc.landing.x > .04 && graph.proc.landing.x < .16);
  graph.speed = 0;
  for (let i = 0; i < 90; i++) graph.update(1 / 60);
  assert.ok(Math.abs(graph.proc.landing.x) < .001);
  assert.ok(hero.scene.position.equals(start));
  for (const bone of graph.rig.bones.values()) assert.ok(Math.abs(bone.quaternion.length() - 1) < .001, bone.name);
  graph.dispose();
});

test('local animation deduplicates only matching predicted casts on the gameplay clock', async () => {
  const { Actor } = await import('./actor.js');
  let time = 10;
  const actor = new Actor(new Group(), { k: 'p', cls: 'sorcerer' }, { isSelf: true, actionTime: () => time });
  const hero = synthetic(LEGACY);
  const animator = new AnimGraph(hero.scene, hero);
  actor.body = { animator };
  const ability = hotbarFor('oath-04', 'sorcerer')[1];
  actor.playAnim('cast_channel', { ability, slot: 1 });
  const event = { ability: ability.id, slot: 1 };
  time += .8;
  assert.ok(actor.predictedCast(event));
  assert.ok(actor.predictedCast({ ...event, release: true }));
  assert.ok(!actor.predictedCast({ ...event, slot: 2 }));
  assert.ok(!actor.predictedCast({ ...event, ability: 'unrelated' }));
  animator.update(.4);
  actor.interruptCast(2);
  assert.equal(animator.channel, true, 'a stale rejection must not cancel the active slot');
  actor.interruptCast(1);
  assert.equal(animator.channel, false);
  assert.ok(!actor.predictedCast(event));
  actor.playAnim('cast_channel', { ability, slot: 1 });
  time += 3;
  assert.ok(!actor.predictedCast(event));
  animator.dispose();
});

test('the ground cast drops over several frames, and still lands its spell on time', async () => {
  const { prepareCombatClips, COMBAT_TIMING } = await import('./combat-clips.js');
  const clip = new AnimationClip('cast_aoe', 1, [new VectorKeyframeTrack('hips.position', [0, .31, .39, .46, 1], new Array(15).fill(0))]);
  const [cast] = prepareCombatClips([clip]), [, raised, contact, down, end] = cast.tracks[0].times;
  assert.ok(Math.abs(contact - COMBAT_TIMING.cast_aoe.contact) < 1e-5);
  assert.ok(down - raised > .2, 'at least six frames at 30 fps'); assert.ok(Math.abs(end - COMBAT_TIMING.cast_aoe.duration) < 1e-5);
});
