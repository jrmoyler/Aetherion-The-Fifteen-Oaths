import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, ShaderMaterial, InstancedMesh, Vector3 } from 'three';
import { createRehearsal, standIn } from './first-use.js';

globalThis.document ??= { getElementById: () => null };
/** A gate that draws whatever is on the stage, one frame after it got there. */
function rig(hotbar = []) {
  const scene = new Scene(), met = new Set(), handlers = {}, casts = [];
  const kindOf = (m) => m.name, gate = { on: true, kindOf, met: (k) => met.has(k) };
  const effect = (name) => { const root = new Group(); root.add(new Mesh(new BoxGeometry(), new ShaderMaterial({ name }))); scene.add(root); let age = 0; return { get done() { return ++age > 30; }, stop() { root.removeFromParent(); } }; };
  const self = { root: new Group(), position: new Vector3(3, 1, 4), oath: 'oath-13', cls: 'ninja', level: 9, body: { root: new Group() } };
  const ctx = {
    scene, camera: new PerspectiveCamera(), render: { gate }, renderer: null, combat: { hotbar }, actors: { player: self, prepareTravel: () => casts.push('mount') },
    bus: { on: (t, f) => { handlers[t] = f; return () => { delete handlers[t]; }; }, emit() {} },
    vfx: { castEffect: (ab, o) => { casts.push(ab.id); ctx.last = o; return effect(ab.id); }, impact() {}, play: (k) => effect(k) },
  };
  const r = createRehearsal(ctx), stage = scene.getObjectByName('Rehearsal'); let most = 0;
  const run = (n) => { for (let i = 0; i < n; i++) { r.update(1 / 60); most = Math.max(most, stage.children.length); for (const o of stage.children) met.add(o.material.name); } };
  return { ctx, scene, met, handlers, casts, r, run, stage, self, most: () => most };
}
const kit = ['basic/ninja', 'a/one', 'a/two', 'a/three', 'a/four'].map((id) => ({ id, element: 'arcane' }));

test('the strike and every technique on the bar are played once, out of sight, and what they draw with has been drawn', () => {
  const t = rig(kit); t.run(2400);
  assert.deepEqual(t.casts, ['mount', ...kit.map((k) => k.id)]); for (const k of kit) assert.ok(t.met.has(k.id), k.id);
  assert.ok(t.met.has('death:arcane') && t.met.has('levelup')); assert.equal(t.r.busy, false); assert.equal(t.stage.children.length, 0);
  assert.ok(t.ctx.last.quiet && t.ctx.last.caster.position.y < t.self.position.y - 20 && t.ctx.last.caster.position.distanceTo(t.self.position) > 40); assert.ok(t.most() <= 4);
  t.r.dispose(); assert.equal(t.scene.getObjectByName('Understudy'), undefined);
});

test('a new technique on the bar is rehearsed, the old ones are not played again; a lost context starts over', () => {
  const t = rig(kit); t.run(2400); const before = t.casts.length;
  t.handlers['combat:hotbar']({ hotbar: [...kit.slice(0, 4), { id: 'b/new' }] }); t.run(600);
  assert.deepEqual(t.casts.slice(before), ['b/new']);
  t.handlers['render:lost'](); t.met.clear(); t.run(2400); assert.ok(t.met.has('a/one') && t.casts.filter((c) => c === 'a/one').length === 2);
});

test('nothing starts in the middle of a fight', () => {
  const was = globalThis.document; globalThis.document = { getElementById: () => ({ classList: { contains: () => true } }) };
  try { const t = rig(kit); t.run(300); assert.deepEqual(t.casts, []); } finally { globalThis.document = was; }
});

test('a stand-in borrows an empty pool for one draw and leaves it as it was', () => {
  const pool = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 8); pool.count = 0; pool.geometry.setDrawRange(0, 0); pool.visible = false; const world = pool.matrixWorld.clone();
  const p = standIn(pool); assert.ok(p.isInstancedMesh && p.visible && p.count === 1);
  const parent = new Group(); parent.position.x = 9; parent.add(p); parent.updateMatrixWorld(true); assert.ok(pool.matrixWorld.equals(world));
  p.onBeforeRender(); assert.equal(pool.geometry.drawRange.count, 3); p.onAfterRender(); assert.equal(pool.geometry.drawRange.count, 0);
  assert.equal(pool.count, 0); assert.equal(pool.visible, false); assert.equal(pool.parent, null);
});
