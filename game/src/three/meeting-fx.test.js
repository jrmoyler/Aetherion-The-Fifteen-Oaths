import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { KINDS, MATTER, MEET } from '../../../shared/meetings.js';
import { PLAN_KINDS, answerMesh, createMeetingFx, reachOf } from './meeting-fx.js';

const floorOf = (mesh) => { // the flat vertices: a foot on the origin
  const { position, foot, deed } = mesh.geometry.attributes, out = [];
  for (let i = 0; i < position.count; i++) if (!foot.getX(i) && !foot.getZ(i)) out.push([Math.hypot(position.getX(i), position.getZ(i)), deed.getX(i)]);
  return out;
};

test('every answer and every rite has a plan, and each lays the ground its own way', () => {
  assert.deepEqual(PLAN_KINDS.slice(0, 13).sort(), Object.keys(KINDS).sort()); assert.deepEqual(PLAN_KINDS.slice(13), ['raise', 'break', 'won']);
  const seen = new Set();
  for (const kind of PLAN_KINDS) {
    const g = answerMesh(kind, 'fire').geometry, { position, foot, deed } = g.attributes;
    for (const a of [position, foot, deed]) assert.ok(a.array.every(Number.isFinite), kind);
    assert.ok(Math.max(...g.index.array) < position.count, kind); assert.ok(g.index.count / 3 < 14000, `${kind} ${g.index.count / 3}`);
    // Shape and journey together, without a word about colour.
    const mark = `${position.count}:${[...new Set(deed.array.filter((_, i) => !(i % 2)))].sort().join()}`; assert.ok(!seen.has(mark), kind); seen.add(mark);
  }
});

test('the drawn edge is the edge the simulation uses', () => {
  for (const kind of PLAN_KINDS.slice(0, 13)) for (const element of ['frost', 'blood']) {
    const r = Math.max(...floorOf(answerMesh(kind, element)).map(([d]) => d)); assert.equal(reachOf(kind), kind === 'S' ? MEET.screen : MEET.r);
    assert.ok(Math.abs(r - reachOf(kind)) < .03, `${kind} ${r}`);
  }
});

test('low quality draws fewer pieces; a stop stands still, and calm motion slows the rest', () => {
  assert.ok(answerMesh('G', 'earth', { detail: .4 }).geometry.index.count < answerMesh('G', 'earth').geometry.index.count);
  const still = (kind, o) => answerMesh(kind, 'time', o).material[0].uniforms.still.value;
  assert.equal(still('T'), 0); assert.equal(still('Q'), 1); assert.ok(still('Q', { reduced: true }) < .5);
});

const stage = (extra = {}) => { const scene = new Group(), hits = []; return { scene, hits, ctx: { scene, quality: { name: 'high' }, world: { heightAt: (x) => x * .1 }, vfx: { impact: (...a) => hits.push(a) }, actors: { forEach: (fn) => fn({ kind: 'mob', alive: true, position: { x: 20, z: 5 } }) }, ...extra } }; };

test('an answer lies on the slope, lasts as long as the rule, and its mesh serves the next one', () => {
  const { scene, ctx } = stage(), fx = createMeetingFx(ctx), e = { id: 'a', el: 1, kind: 'L', x: 10, z: 5 };
  const item = fx.meet(e); assert.equal(fx.meet(e), item); assert.equal(fx.active, 1); assert.ok(Math.abs(item.mesh.position.y - 1) < 1e-6);
  assert.ok(Math.abs(item.u.hill.value[6] - .45) < 1e-6); assert.ok(Math.abs(item.u.hill.value[0] + .45) < 1e-6);
  for (let t = 0; t < MEET.life / 1000 - .1; t += .05) fx.update(.05); assert.equal(fx.active, 1);
  for (let i = 0; i < 6; i++) fx.update(.05); assert.equal(fx.active, 0); assert.equal(item.mesh.visible, false);
  assert.equal(fx.meet({ ...e, id: 'b' }).mesh, item.mesh); fx.end('b'); for (let i = 0; i < 9; i++) fx.update(.05); assert.equal(fx.active, 0);
  fx.meet({ ...e, kind: 'P' }); for (let t = 0; t < MEET.brief / 1000 + .1; t += .05) fx.update(.05); assert.equal(fx.active, 0);
  for (let i = 0; i < 15; i++) { fx.meet({ ...e, id: 'n', el: i, kind: 'W' }); } assert.ok(fx.kept <= 12); assert.equal(fx.active, 1);
  fx.dispose(); assert.equal(scene.children.length, 0); assert.equal(fx.meet(e), null);
});

test('a stopped bolt is answered on the rim, on the side it came from, and the screen stays', () => {
  const { hits, ctx } = stage(), fx = createMeetingFx(ctx), item = fx.meet({ id: 's', el: 4, kind: 'S', x: 10, z: 5 }); fx.stop({ id: 's', x: 10, z: 5 });
  const [element, at] = hits[0]; assert.equal(element, MATTER[4].element); assert.ok(Math.abs(at.x - 10 - MEET.screen + .1) < 1e-6 && Math.abs(at.z - 5) < 1e-6); assert.equal(item.u.blow.value.z, 0); assert.equal(fx.active, 1);
});

test('a rite draws in the Oath\'s own matter, and only its three great moments', () => {
  const { ctx } = stage(), fx = createMeetingFx(ctx), e = { oath: 'oath-02', x: 0, z: 0 };
  assert.equal(fx.rite({ ...e, op: 'step' }), null); assert.equal(fx.rite({ ...e, op: 'won', x: undefined }), null);
  for (const op of ['raise', 'break', 'won']) assert.equal(fx.rite({ ...e, op }).element, 'frost'); assert.equal(fx.active, 3);
  for (let i = 0; i < 60; i++) fx.update(.05); assert.equal(fx.active, 0);
});
