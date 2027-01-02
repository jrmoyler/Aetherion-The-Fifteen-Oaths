import test from 'node:test';
import assert from 'node:assert/strict';
const context = new Proxy({}, { get: (_, key) => key === 'createImageData' || key === 'getImageData' ? (...args) => ({ data: new Uint8ClampedArray(args.at(-2) * args.at(-1) * 4) }) : () => context, set: () => true });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => context }) };
const { MATTER } = await import('../../../../shared/meetings.js');
const { OATHS } = await import('../../../../shared/oaths.js');
const M = await import('./matter.js');
const measure = (parts) => { let tris = 0, r = 0, low = Infinity, high = -Infinity; for (const { geometry: g } of parts) { const p = g.attributes.position; tris += p.count / 3; for (let i = 0; i < p.count * 3; i++) assert.ok(Number.isFinite(p.array[i])); g.computeBoundingBox(); const b = g.boundingBox; r = Math.max(r, Math.abs(b.min.x), b.max.x, Math.abs(b.min.z), b.max.z); low = Math.min(low, b.min.y); high = Math.max(high, b.max.y); } return { tris, r, low, high, draws: parts.length }; };

test('fifteen pieces, each its own shape, standing on the ground and about as tall as a hero', () => {
  assert.deepEqual(M.MATTER_SHAPES, MATTER.map((m) => m.sub)); const seen = new Set(); let most = 0;
  for (const m of MATTER) for (const lit of [true, false]) { const q = measure(M.matterModel(m.sub, 'oath-04', lit)); assert.ok(q.low > -.2 && q.low < .05, `${m.sub} ${q.low}`); assert.ok(q.high > 1 && q.high < 3, `${m.sub} ${q.high}`); assert.ok(q.r < 1.5, `${m.sub} ${q.r}`); assert.ok(q.draws <= 8); most = Math.max(most, q.tris); if (lit) seen.add(`${q.tris}:${q.high.toFixed(2)}`); }
  assert.equal(seen.size, 15); assert.ok(most < 12000, `${most}`);
});
test('ready and resting are told apart, and a low tier spends less', () => {
  const key = (p) => JSON.stringify(p.map((q) => [q.key, [...q.geometry.attributes.color.array.slice(0, 3000)].reduce((a, b) => a + b, 0).toFixed(2), q.geometry.attributes.position.count]));
  for (const m of MATTER) { assert.notEqual(key(M.matterModel(m.sub, 'oath-01', true)), key(M.matterModel(m.sub, 'oath-01', false)), m.sub); assert.ok(measure(M.matterModel(m.sub, 'oath-01', true, .5)).tris <= measure(M.matterModel(m.sub, 'oath-01', true)).tris); }
});
test('pegs, slats, bells, gauges, benches, cradles and anchors', () => {
  for (const o of OATHS) for (const parts of [M.pegModel(o.index - 1), M.slatModel(o.index - 1), M.bellModel(o.id), M.gaugeModel(o.id, 2, 4), M.benchModel(o.id, false), M.benchModel(o.id, true), M.cradleModel(o.id, true), M.cradleModel(o.id, false), M.anchorModel(o.id, true), M.anchorModel(o.id, false)]) { const q = measure(parts); assert.ok(q.tris > 20 && q.tris < 9000 && q.high < 3.6 && q.r < 1.4, JSON.stringify(q)); }
});
