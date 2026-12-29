import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

const context = new Proxy({}, { get: (_, key) => key === 'createImageData' || key === 'getImageData' ? (...args) => ({ data: new Uint8ClampedArray(args.at(-2) * args.at(-1) * 4) }) : () => context, set: () => true });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => context }) };
const { OATHS } = await import('../../../../shared/oaths.js');
const { PROPERTY, STAGES, TOWN_STOCK } = await import('../../../../shared/property.js');
const { propModel, createWreckage } = await import('./property.js');

function measure(parts) {
  let tris = 0, r = 0, low = Infinity, high = -Infinity;
  for (const { geometry: g } of parts) { const p = g.attributes.position; tris += p.count / 3; for (let i = 0; i < p.count; i++) { assert.ok(Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))); r = Math.max(r, Math.hypot(p.getX(i), p.getZ(i))); low = Math.min(low, p.getY(i)); high = Math.max(high, p.getY(i)); } }
  return { tris, r, low, high, draws: parts.length };
}
test('every piece has three states that touch the ground, fit their place and fall as they break', () => {
  const report = {};
  for (const o of OATHS) for (const [sub] of TOWN_STOCK[o.id]) {
    const [whole, cracked, broken] = STAGES.map((s) => measure(propModel(sub, o.id, s)));
    assert.ok(broken.high < whole.high * .95, `${sub}: ${whole.high} to ${broken.high}`);
    for (const m of [whole, cracked, broken]) { assert.ok(m.low > -.2 && m.low < .06, `${sub} stands at ${m.low}`); assert.ok(m.r < PROPERTY[sub].r + 1.2, `${sub} spreads ${m.r}`); assert.ok(m.draws <= 5, `${sub} ${m.draws}`); assert.ok(m.tris < 16000, `${sub} ${m.tris}`); }
    assert.ok(whole.r < PROPERTY[sub].r + .35, `${sub} whole ${whole.r}`);
    const lite = measure(propModel(sub, o.id, 'whole', .5)); assert.ok(lite.tris < whole.tris, sub);
    report[sub] ??= `${sub} ${whole.tris}/${cracked.tris}/${broken.tris} low ${lite.tris} draws ${whole.draws} high ${whole.high.toFixed(2)} r ${whole.r.toFixed(2)}`;
  }
  console.log(Object.values(report).join('\n'));
});
test('wreckage settles and goes out by itself', () => {
  const scene = new THREE.Scene(), w = createWreckage(scene);
  w.burst(new THREE.Vector3(), 'jars', 'oath-01', 1, { x: 1, z: 0 }); assert.ok(scene.children.every((c) => c.visible));
  for (let i = 0; i < 80; i++) w.update(.05, 700); assert.ok(scene.children.every((c) => !c.visible)); w.dispose(); assert.equal(scene.children.length, 0);
});
