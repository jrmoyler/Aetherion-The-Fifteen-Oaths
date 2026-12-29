// Every ultimate has a show, at every tier, inside the tier's budget; emissive colour stays under the
// bloom ceiling; a full run with synthetic events throws nothing and allocates no tweens it cannot hold.
// No GPU: three.js builds geometry and materials without a renderer.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ULTIMATES, ULTIMATE_BY_ID } from '../../../../shared/ultimates.js';
import { OATHS } from '../../../../shared/oaths.js';
import { FX_HDR_CEILING } from '../fx-palette.js';
import { createKit, ULT_BUDGET, ultTier, reducedTier } from './kit.js';
import { buildShow, createDirector } from './index.js';

const load = (oath) => import(`./${oath}.js`).then((m) => m.default);
// stage names per mechanic, read out of the simulation source so a renamed stage fails here
import fs from 'node:fs';
const SIM = fs.readFileSync(new URL('../../../../shared/sim/ultimates.js', import.meta.url), 'utf8');
function stagesOf(mech) {
  const at = SIM.search(new RegExp(`^  ${mech}: \\{$`, 'm')); assert.ok(at >= 0, `mechanic ${mech} is in the simulation`);
  const rest = SIM.slice(at + 4), end = rest.search(/^  [a-z0-9]+: \{$/m);
  return [...new Set([...(end < 0 ? rest : rest.slice(0, end)).matchAll(/stage\(S, a, '([a-z0-9]+)'/g)].map((m) => m[1]))];
}
const fake = (stage, i = 0) => ({ type: 'ult', op: 'stage', stage, i, k: i, x: 10 + i, z: 20 - i, dx: 0, dz: 1, r: 6, from: { x: 8, z: 18 }, to: { x: 14, z: 26 }, dst: 'm1', pet: 'm1', ids: ['m1', 'm2'], count: (i % 4) + 1, true: i % 2 === 0, weld: i % 2 === 1,
  seams: [[0, 0, 6, 0], [6, 0, 3, 5], [3, 5, 0, 0]], marks: [{ id: 'm1', x: 12, z: 22 }, { id: 'm2', x: 9, z: 24 }], fuse: 0.6, hold: 1, fall: 0.8, sweep: 1.2, arc: 1.6, base: 0.2, length: 16, term: 3, span: 3, full: 1.2, grade: 'green', strokes: 5, first: 3, spacing: 3, every: 0.3, stored: 200, share: 0.6, amount: 50 });

test('one recipe per ultimate, built at each tier inside its budget', async () => {
  const worst = { low: { draws: 0, tris: 0, points: 0 }, medium: { draws: 0, tris: 0, points: 0 }, high: { draws: 0, tris: 0, points: 0 } };
  for (const tier of ['low', 'medium', 'high']) {
    const kit = createKit(tier), cap = ULT_BUDGET[tier];
    for (const def of ULTIMATES) {
      const rec = await load(def.oath); assert.equal(typeof rec[def.cls], 'function', `${def.id} has a recipe`);
      const show = buildShow(kit, def, rec), st = show.stats();
      assert.ok(st.layers >= 5, `${def.id} ${tier}: at least five layers (${st.layers})`);
      assert.ok(st.draws <= cap.draws, `${def.id} ${tier}: ${st.draws} draws over ${cap.draws}`);
      assert.ok(st.tris <= cap.tris, `${def.id} ${tier}: ${st.tris} triangles over ${cap.tris}`);
      assert.ok(st.points <= cap.points, `${def.id} ${tier}: ${st.points} particles over ${cap.points}`);
      for (const k of ['draws', 'tris', 'points']) worst[tier][k] = Math.max(worst[tier][k], st[k]);
      if (tier === 'low') assert.ok(!show.layers.some((l) => l.light), `${def.id}: no light on low`);
      for (const l of show.layers) for (const key of ['uCore', 'uMid', 'uRim']) { const v = l.u?.[key]?.value; if (v) assert.ok(Math.max(v.x, v.y, v.z) <= FX_HDR_CEILING + 1e-6, `${def.id}: ${key} under the bloom ceiling`); }
      for (const l of show.layers) if (l.lit) assert.ok(l.mesh.material.emissiveIntensity <= 1.2, `${def.id}: solids stay under bloom`);
      // every stage the simulation can send has a handler, or is deliberately silent
      for (const stage of stagesOf(def.mech)) assert.ok(show.handlers.has(stage) || ['track', 'bolt', 'stance', 'count', 'raise', 'drift'].includes(stage), `${def.id}: stage ${stage} is handled`);
    }
    kit.dispose();
  }
  if (process.env.ULT_REPORT) console.log(JSON.stringify(worst));
});

test('a full run of every ultimate throws nothing, ends, and hides itself', async () => {
  const scene = new THREE.Scene(), bus = [];
  const actors = { c1: { position: new THREE.Vector3(10, 0, 20), playAnim(n) { bus.push(['clip', n]); } }, m1: { position: new THREE.Vector3(12, 0, 23) }, m2: { position: new THREE.Vector3(8, 0, 25) } };
  const d = createDirector({ scene, quality: () => 'high', actor: (id) => actors[id] ?? null, selfId: () => 'c1', emit: (n, p) => bus.push([n, p]), load });
  const errors = []; const warn = console.warn; console.warn = (...a) => errors.push(a.join(' '));
  try {
    for (const def of ULTIMATES) {
      bus.length = 0;
      d.handle({ type: 'ult', op: 'start', src: 'c1', id: def.id, x: 10, z: 20, dx: 0, dz: 1, target: 'm1', windup: def.windup, duration: def.duration });
      await new Promise((r) => setTimeout(r, 0)); await new Promise((r) => setTimeout(r, 0));
      assert.equal(d.active, 1, `${def.id} started`);
      const stages = stagesOf(def.mech);
      for (let round = 0; round < 3; round++) for (const [i, st] of stages.entries()) { d.handle({ ...fake(st, round * 2 + i), src: 'c1', id: def.id }); for (let f = 0; f < 12; f++) d.update(1 / 30); }
      d.handle({ type: 'ult', op: 'end', src: 'c1', id: def.id }); for (let f = 0; f < 90; f++) d.update(1 / 30); // aftermath may linger up to two seconds
      assert.equal(d.active, 0, `${def.id} released`);
      if (def.camera?.length) assert.ok(bus.some(([n]) => n === 'camera:shake' || n === 'camera:kick'), `${def.id} moved the camera`);
      if (def.perform?.length) assert.ok(bus.some(([n]) => n === 'clip'), `${def.id} played a hero clip`);
    }
    assert.deepEqual(errors, []);
    for (const child of scene.children) assert.equal(child.visible, false, 'every show is hidden once it ends');
    // a teammate's ultimate is built one tier down, and reduced motion sends no camera events
    bus.length = 0; const calm = createDirector({ scene, quality: () => 'high', actor: (id) => actors[id] ?? null, selfId: () => 'c1', emit: (n, p) => bus.push([n, p]), calm: () => true, load });
    calm.handle({ type: 'ult', op: 'start', src: 'c1', id: ULTIMATES[0].id, x: 0, z: 0, dx: 0, dz: 1 }); await new Promise((r) => setTimeout(r, 0));
    for (let f = 0; f < 90; f++) calm.update(1 / 30);
    assert.ok(!bus.some(([n]) => n.startsWith('camera:')), 'reduced motion: no camera kick or shake');
    calm.handle({ type: 'ult', op: 'start', src: 'p2', id: ULTIMATES[1].id, x: 0, z: 0, dx: 0, dz: 1 }); await new Promise((r) => setTimeout(r, 0));
    assert.ok(Object.keys(calm.stats()).some((k) => k.endsWith('|medium')), 'another player\'s ultimate uses the reduced tier');
    d.dispose(); calm.dispose(); assert.equal(scene.children.length, 0, 'dispose removes every show from the scene');
  } finally { console.warn = warn; }
  assert.equal(ultTier('ultra'), 'high'); assert.equal(reducedTier('medium'), 'low'); assert.equal(reducedTier('low'), 'low');
  assert.equal(Object.keys(ULTIMATE_BY_ID).length, OATHS.length * 2);
});

test('no ultimate ends on bare ground: something of it is still there half a second later', async () => {
  const scene = new THREE.Scene(), at = (x, z) => ({ position: new THREE.Vector3(x, 0, z), playAnim() {} });
  const actors = { c1: at(10, 20), m1: at(12, 23), m2: at(8, 25) };
  for (const tier of ['low', 'high']) {
    const d = createDirector({ scene, quality: () => tier, actor: (id) => actors[id] ?? null, selfId: () => 'c1', emit() {}, load });
    for (const def of ULTIMATES) {
      const known = new Set(scene.children);
      d.handle({ type: 'ult', op: 'start', src: 'c1', id: def.id, x: 10, z: 20, dx: 0, dz: 1, target: 'm1', windup: def.windup, duration: def.duration });
      await new Promise((r) => setTimeout(r, 0)); await new Promise((r) => setTimeout(r, 0));
      for (const [i, st] of stagesOf(def.mech).entries()) { d.handle({ ...fake(st, i), src: 'c1', id: def.id }); for (let f = 0; f < 45; f++) d.update(1 / 30); }
      d.handle({ type: 'ult', op: 'end', src: 'c1', id: def.id }); for (let f = 0; f < 24; f++) d.update(1 / 30);
      const group = scene.children.find((c) => !known.has(c)); assert.ok(group, `${def.id} was built`);
      const left = group.children.filter((m) => m.visible && !m.isLight && (m.material.uniforms ? m.material.uniforms.uFade.value > 0.25 : Math.min(m.scale.x, m.scale.y) > 0.2));
      assert.ok(left.length > 0, `${def.id} ${tier}: nothing left at 0.8 s`);
      for (let f = 0; f < 70; f++) d.update(1 / 30);
    }
    d.dispose();
  }
});

test('Oaths 1 to 8: a lit solid form is up a third of a second after the press', async () => {
  const at = (x, z) => ({ position: new THREE.Vector3(x, 0, z), playAnim() {} }), actors = { c1: at(10, 20), m1: at(12, 27) }, box = new THREE.Box3(), size = new THREE.Vector3(), one = new THREE.Matrix4(), seen = [];
  for (const tier of ['low', 'high']) for (const def of ULTIMATES.filter((d) => +d.oath.slice(5) <= 8)) {
    const scene = new THREE.Scene(), d = createDirector({ scene, quality: () => tier, actor: (id) => actors[id] ?? null, selfId: () => 'c1', emit() {}, load });
    d.handle({ type: 'ult', op: 'start', src: 'c1', id: def.id, x: 10, z: 20, dx: 0, dz: 1, target: 'm1', windup: def.windup, duration: def.duration });
    await new Promise((r) => setTimeout(r, 0)); await new Promise((r) => setTimeout(r, 0));
    for (let f = 0; f < 10; f++) d.update(1 / 30);
    let tall = 0; scene.updateMatrixWorld(true); scene.traverseVisible((m) => { if (m.isMesh && m.material.isMeshStandardMaterial) for (let i = 0; i < (m.isInstancedMesh ? m.count : 1); i++) { if (m.isInstancedMesh) m.getMatrixAt(i, one); else one.identity(); m.geometry.computeBoundingBox(); box.copy(m.geometry.boundingBox).applyMatrix4(one.premultiply(m.matrixWorld)); if (box.max.y > -5) tall = Math.max(tall, box.getSize(size).y); } }); // spare instances are parked far below
    seen.push(`${def.id} ${tier} ${tall.toFixed(1)}`); assert.ok(tall >= 2.5, `${def.id} ${tier}: tallest solid is ${tall.toFixed(1)} m`); d.dispose();
  }
  if (process.env.ULT_REPORT) console.log(seen.join('\n'));
});
