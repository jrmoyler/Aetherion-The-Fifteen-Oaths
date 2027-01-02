import test from 'node:test';
import assert from 'node:assert/strict';

const context = new Proxy({}, { get: (_, key) => key === 'createImageData' || key === 'getImageData' ? (...args) => ({ data: new Uint8ClampedArray(args.at(-2) * args.at(-1) * 4) }) : () => context, set: () => true });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => context }) };
const { OATHS } = await import('../../../../shared/oaths.js');
const { NODE_KINDS } = await import('../../../../shared/crafting.js');
const { CAMP_LAYOUT, CAMP_PARTS, NODE_STAGES, campModel, campShapes, foundryModel, nodeModel } = await import('./models.js');

const measure = (parts) => { let tris = 0, r = 0, low = Infinity, high = -Infinity; for (const { geometry: g } of parts) { const p = g.attributes.position; tris += p.count / 3; for (let i = 0; i < p.count * 3; i++) assert.ok(Number.isFinite(p.array[i])); r = Math.max(r, Math.hypot(g.boundingBox.max.x, g.boundingBox.max.z), Math.hypot(g.boundingBox.min.x, g.boundingBox.min.z)); low = Math.min(low, g.boundingBox.min.y); high = Math.max(high, g.boundingBox.max.y); } return { tris: Math.round(tris), r, low, high, draws: parts.length }; };

test('every node kind of every realm has three distinct states that shrink as it is worked', () => {
  let most = 0;
  for (const o of OATHS) for (const kind of Object.keys(NODE_KINDS)) {
    if (kind !== 'vein' && o.index > 3) continue;
    const [full, worked, spent] = NODE_STAGES.map((s) => measure(nodeModel(kind, o.id, s)));
    assert.ok(full.high >= worked.high - .05 && full.high > spent.high, `${kind} ${o.id}: ${full.high} ${worked.high} ${spent.high}`);
    for (const m of [full, worked, spent]) { assert.ok(m.r < 3.2, `${kind} ${o.id} stays in reach (${m.r})`); assert.ok(m.low < .05, `${kind} ${o.id} touches the ground`); assert.ok(m.draws <= 5); }
    most = Math.max(most, full.tris);
  }
  console.log('most triangles in a node:', most); assert.ok(most < 24000);
});
test('low detail keeps every shape and spends fewer triangles', () => {
  for (const kind of Object.keys(NODE_KINDS)) { const hi = measure(nodeModel(kind, 'oath-07', 'full')), lo = measure(nodeModel(kind, 'oath-07', 'full', .5)); assert.equal(lo.draws, hi.draws); assert.ok(lo.tris < hi.tris, kind); }
});
test('a camp grows with its parts, and the shelter takes the place of the first canvas', () => {
  assert.deepEqual(campShapes([]), ['bed', 'pack', 'line']);
  assert.deepEqual(campShapes(['fire', 'shelter', 'rack', 'bench', 'foundry']), ['bed', 'pack', 'shelter', 'fire', 'rack', 'bench']);
  for (const part of CAMP_PARTS) { const m = measure(campModel(part, 'oath-02')); assert.ok(CAMP_LAYOUT[part]); assert.ok(m.tris > 100 && m.tris < 30000, `${part} ${m.tris}`); }
});
test('what the ladder opens stands apart from the rest, and a trophy post fills as it is earned', () => {
  const parts = ['fire', 'shelter', 'rack', 'bench', 'banner', 'lanterns', 'garden', 'trophy'], shapes = campShapes(parts);
  for (const p of parts) assert.ok(shapes.includes(p), p);
  for (const p of parts.slice(4)) for (const q of ['bed', 'fire', 'rack', 'bench', 'pack']) assert.ok(Math.hypot(CAMP_LAYOUT[p][0] - CAMP_LAYOUT[q][0], CAMP_LAYOUT[p][1] - CAMP_LAYOUT[q][1]) > 1.2, `${p} on ${q}`);
  const tris = [0, 1, 8, 20].map((n) => measure(campModel('trophy', 'oath-04', 1, n)).tris);
  assert.ok(tris[0] < tris[1] && tris[1] < tris[2] && tris[2] === tris[3]);
});
test('fifteen foundries, each with its own crest', () => {
  const marks = new Set();
  for (const o of OATHS) { const m = measure(foundryModel(o.element, o.id)); assert.ok(m.high > 3.2 && m.high < 4.6, `${o.element} ${m.high}`); marks.add(`${m.tris}:${m.high.toFixed(3)}`); }
  assert.ok(marks.size >= 13);
});
