// Every yard piece builds, in both levels of detail, within its budget and with sound geometry.
import test from 'node:test';
import assert from 'node:assert/strict';
import { REGIONAL_EVENTS } from '../../../../shared/regional.js';
import { WORK_SUBS, workModel } from './regional.js';

const tris = (parts) => parts.reduce((n, p) => n + p.geometry.attributes.position.count / 3, 0);
function sound(parts, name) {
  assert.ok(parts.length, name);
  for (const { key, geometry: g } of parts) { const p = g.attributes.position.array; for (let i = 0; i < p.length; i++) assert.ok(Number.isFinite(p[i]), `${name} ${key}`); g.dispose(); }
}
test('fifteen centrepieces, each in three states that differ', () => {
  let most = 0;
  for (const e of REGIONAL_EVENTS) {
    const sizes = ['failing', 'mended', 'scarred'].map((s) => { const m = workModel(`heart-${e.n}`, e.oath, s, 1), n = tris(m); most = Math.max(most, n); sound(m, `${e.name} ${s}`); return n; });
    assert.equal(new Set(sizes).size, 3, e.name); sound(workModel(`heart-${e.n}`, e.oath, 'failing', .5), e.name);
  }
  assert.ok(most < 60000, `${most} triangles`);
});
test('everything a job can look like is drawn, open and done, and nothing while it is carried', () => {
  for (const e of REGIONAL_EVENTS) for (const g of e.goals) {
    assert.ok(WORK_SUBS.includes(g.look), g.look);
    for (const s of ['open', 'done', 'shut']) { const m = workModel(g.look, e.oath, s, 1); assert.ok(tris(m) < 16000, `${g.look} ${tris(m)}`); sound(m, `${g.look} ${s}`); }
    assert.deepEqual(workModel(g.look, e.oath, 'held', 1), []);
  }
  for (const sub of ['post', 'survey', 'trestle', 'detour']) sound(workModel(sub, 'oath-07', 'open', 1), sub);
});
