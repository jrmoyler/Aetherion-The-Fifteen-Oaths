import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFinales, finaleElement, finalePlan, FINALE_BUDGET } from './finales.js';
import { FINALES } from './finales-forms.js';
import { hotbarFor, KITS } from '../../../shared/abilities.js';

const ELEMENTS = ['fire', 'frost', 'storm', 'water', 'earth', 'wind', 'nature', 'poison', 'light', 'cosmic', 'shadow', 'blood', 'arcane', 'time', 'tech'];
const make = (name = 'low') => { const scene = new THREE.Scene(), shakes = []; return { scene, shakes, f: createFinales({ scene, quality: { name }, world: { heightAt: () => 3 }, bus: { emit: (n, e) => shakes.push(e) } }) }; };
const cast = (f, element, shape = 'zone', local = true) => f.cast({ element, shape, radius: 5, range: 18, speed: 30, castTime: 1 }, { caster: { position: { x: 0, y: 3, z: 0 } }, target: { x: 0, y: 3, z: 9 }, dir: { x: 0, z: 1 }, local });
const M = new THREE.Matrix4();
/** Bounds of the standing solids right now. */
const bounds = (stage) => { const all = new THREE.Box3(); for (const l of stage.layers.filter((x) => x.lit)) { l.mesh.geometry.computeBoundingBox(); for (let i = 0; i < l.mesh.count; i++) { l.mesh.getMatrixAt(i, M); const b = l.mesh.geometry.boundingBox.clone().applyMatrix4(M); if (b.max.y > -100) all.union(b); } } return all; };
const run = (f, seconds) => { for (let i = 0; i < Math.round(seconds * 60); i++) f.update(1 / 60); };

test('every element has a finale of its own, and no two are built of the same things', () => {
  assert.deepEqual(Object.keys(FINALES), ELEMENTS);
  const forms = ELEMENTS.map((e) => Object.values(FINALES[e].parts).map(([g, n]) => `${g}${n}`).join('+'));
  assert.equal(new Set(forms).size, 15); assert.equal(new Set(ELEMENTS.map((e) => FINALES[e].pose.toString())).size, 15);
});

test('a finale stands several times a hero high over its footprint, within the tier budget', () => {
  for (const tier of ['low', 'high']) for (const element of ELEMENTS) {
    const { f } = make(tier), { stage } = cast(f, element), b = FINALE_BUDGET[tier];
    assert.ok(stage.layers.length <= b.draws, `${element} ${tier} draws ${stage.layers.length}`);
    const tris = stage.layers.reduce((n, l) => n + l.tris, 0); assert.ok(tris <= b.tris, `${element} ${tier} tris ${tris}`);
    let high = 0; for (let i = 0; i < 100; i++) { f.update(1 / 60); if (stage.age > 1.25) high = Math.max(high, bounds(stage).max.y - 3); }
    assert.ok(high > 5.4 && high < 17, `${element} is ${high.toFixed(1)} m high`);
    for (const l of stage.layers) if (l.lit) assert.ok(l.mesh.instanceMatrix.array.every(Number.isFinite), element);
    f.dispose();
  }
});

test('a zone strikes with the server and answers three times, a single blow does not', () => {
  const { f, shakes } = make(), { stage } = cast(f, 'cosmic'); run(f, 1.25); assert.equal(stage.struck, 0); run(f, .1); assert.equal(stage.struck, 1);
  run(f, 3.2); assert.equal(stage.struck, 4); assert.equal(shakes.length, 4); assert.ok(shakes[1].strength < shakes[0].strength);
  run(f, 3.2); assert.equal(f.activeCount, 0); assert.equal(stage.group.visible, false);
  const bolt = cast(f, 'cosmic', 'projectile').stage; run(f, 3); assert.equal(bolt.struck, 1);
  const lane = cast(f, 'cosmic', 'line').stage; run(f, 3); assert.equal(lane.struck, 3);
});

test('a cast broken off drops its finale before the blow, and leaves a struck one alone', () => {
  const { f } = make(); let h = cast(f, 'fire'); run(f, .5); h.stop(); run(f, .3); assert.equal(h.stage.struck, 0); assert.equal(f.activeCount, 0);
  h = cast(f, 'fire'); run(f, 1.5); h.stop(); run(f, .5); assert.equal(f.activeCount, 1);
  const old = h, a = cast(f, 'fire'), b = cast(f, 'fire'); assert.equal(b.stage, old.stage, 'the oldest is taken over'); old.stop(); run(f, .4); assert.equal(f.activeCount, 2, 'its late stop does not touch the new cast'); assert.ok(a);
});

test('stages are pooled, built ahead, and gone after dispose', () => {
  const { f, scene } = make(); f.prepare({ element: 'time', shape: 'zone' }); assert.equal(f.stages.length, 1); const built = f.stages[0];
  assert.equal(cast(f, 'time').stage, built); for (let i = 0; i < 5; i++) cast(f, 'time'); assert.equal(f.stages.length, 2);
  f.stopAll(); assert.equal(f.activeCount, 0); f.dispose(); assert.equal(scene.children.length, 0); assert.equal(f.stages.length, 0);
});

test('slot five of every kit has a plan, and a borrowed technique keeps its own element', () => {
  for (const oath of Object.keys(KITS)) for (const cls of ['ninja', 'sorcerer']) { const ab = hotbarFor(oath, cls)[5], plan = finalePlan(ab, 9); assert.ok(FINALES[ab.element], ab.id); assert.ok(plan.at.length && plan.at.every((s) => s.every(Number.isFinite)), ab.id); assert.equal(plan.beats, ab.shape === 'zone' ? 4 : 1); }
  assert.equal(finaleElement({ element: 'frost' }, 'fire'), 'frost'); assert.equal(finaleElement({}, 'fire'), 'fire'); assert.equal(finaleElement({}, 'x'), 'arcane');
});
