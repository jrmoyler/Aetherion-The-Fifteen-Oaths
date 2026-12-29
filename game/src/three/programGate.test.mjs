import test from 'node:test';
import assert from 'node:assert/strict';
import { createProgramGate, createWarm } from './warm.js';

/** A stand-in that chooses and links programs the way three does: by key, on the spot, when a draw finds none. */
function rig({ tells = true } = {}) {
  const props = new Map(), drawn = [], compiled = [], stalls = [], fences = []; let t = 0;
  const get = (m) => props.get(m) ?? (props.set(m, {}), props.get(m));
  const key = (o, m) => `${m.name}${m.version ?? 0}${o.isInstancedMesh ? 'i' : ''}${renderer.env ?? ''}`;
  const choose = (o, m, spot) => { const p = get(m), k = key(o, m); p.programs ??= new Map(); let q = p.programs.get(k); if (!q) { q = { key: k, ready: !tells || spot, isReady() { return this.ready; } }; p.programs.set(k, q); if (spot) stalls.push(k); } p.currentProgram = q; };
  const gl = { fenceSync: () => fences[fences.push({ signaled: false }) - 1], flush() {}, deleteSync() {}, isContextLost: () => false, getSyncParameter: (f) => f.signaled, SIGNALED: true };
  const renderer = { getContext: () => gl, getRenderTarget: () => null, setRenderTarget() {}, extensions: { has: () => tells }, properties: { get }, initTexture() {},
    compile(list) { const all = new Set(); list.traverse((o) => { compiled.push(o.name); choose(o, o.material, false); all.add(o.material); }); return all; },
    renderBufferDirect(c, s, g, m, o) { choose(o, m, true); drawn.push(get(m).currentProgram.key); } };
  const scene = {}, gate = createProgramGate(renderer, scene, {}, () => null, { now: () => t }), object = (name) => ({ name, isMesh: true, material: { name, uuid: name } });
  return { fences, renderer, scene, gate, get, drawn, compiled, stalls, object, link: (m) => get(m).programs.forEach((q) => { q.ready = true; }), pass: (ms) => { t += ms; }, draw: (o, from = scene) => renderer.renderBufferDirect({}, from, {}, o.material, o) };
}
test('something new is left out until its program is linked, and no frame waits for it', () => {
  const r = rig(), o = r.object('wall'); r.gate.on = true;
  r.draw(o); assert.deepEqual(r.drawn, []); r.gate.flush(); r.draw(o); r.gate.flush(); assert.deepEqual([r.drawn, r.compiled], [[], ['wall']], 'asked for once');
  r.link(o.material); r.gate.flush(); r.draw(o); assert.deepEqual(r.drawn, ['wall0']);
  // The same material on a herd is another program; the wall stays in the picture meanwhile.
  const herd = { ...r.object('herd'), material: o.material, isInstancedMesh: true };
  r.draw(herd); r.gate.flush(); r.draw(herd); r.draw(o); assert.deepEqual(r.drawn, ['wall0', 'wall0']);
  r.link(o.material); r.gate.flush(); r.draw(herd); r.draw(o); assert.deepEqual(r.drawn.slice(2), ['wall0i', 'wall0']); assert.deepEqual(r.stalls, []);
});
test('what changes on screen, or is lit anew, is drawn as it was until its new program is linked', () => {
  const r = rig(), o = r.object('chest'); r.gate.on = true; r.draw(o); r.gate.flush(); r.link(o.material); r.gate.flush(); r.draw(o);
  o.material.version = 2; r.draw(o); r.gate.flush(); r.draw(o); r.gate.flush(); assert.deepEqual(r.drawn, ['chest0', 'chest0', 'chest0']);
  r.link(o.material); r.gate.flush(); r.draw(o); assert.equal(r.drawn.at(-1), 'chest2');
  r.renderer.env = 'dusk'; r.draw(o); r.gate.flush(); assert.equal(r.drawn.at(-1), 'chest2'); r.link(o.material); r.gate.flush(); r.draw(o); assert.equal(r.drawn.at(-1), 'chest2dusk'); assert.deepEqual(r.stalls, []);
});
test('warming something that shares a material on screen does not touch what is on screen', async () => {
  const r = rig(), o = r.object('chitin'); r.gate.on = true; r.draw(o); r.gate.flush(); r.link(o.material); r.gate.flush(); r.draw(o);
  const swarm = { ...r.object('swarm'), material: o.material, isInstancedMesh: true }, done = createWarm(r.renderer, r.scene, {}, () => null, r.gate.pass)({ traverse: (f) => f(swarm) }, 500);
  assert.equal(r.get(o.material).currentProgram.key, 'chitin0'); r.link(o.material); assert.equal(await done, true); r.draw(swarm); assert.equal(r.drawn.at(-1), 'chitin0i'); assert.deepEqual(r.stalls, []);
});
test('an order that never yields the wanted program is not repeated for ever', () => {
  const r = rig(), o = r.object('odd'); r.gate.on = true; r.draw(o); r.gate.flush(); r.link(o.material); r.gate.flush(); r.draw(o);
  const compile = r.renderer.compile; r.renderer.compile = (list) => { r.renderer.env = ''; const all = compile(list); r.link(o.material); r.renderer.env = 'other'; return all; }; r.renderer.env = 'other';
  for (let i = 0; i < 9; i++) { r.draw(o); r.gate.flush(); } assert.equal(r.drawn.at(-1), 'odd0other');
});
test('what a warm-up has finished is let through at once', async () => {
  const r = rig(), o = r.object('city'); r.gate.on = true; const done = createWarm(r.renderer, r.scene, {}, () => null, r.gate.pass)({ traverse: (f) => f(o) }, 500); r.link(o.material); assert.equal(await done, true); r.draw(o); assert.deepEqual(r.drawn, ['city0']);
});
test('before the game runs, for other scenes and for overriding materials nothing is held back', () => {
  const r = rig(), o = r.object('sky'); r.draw(o); r.gate.on = true; r.draw(r.object('post'), {});
  r.renderer.renderBufferDirect({}, r.scene, {}, { name: 'depth', uuid: 'depth' }, r.object('body')); assert.deepEqual(r.drawn, ['sky0', 'post0', 'depth0']);
});
test('a browser that cannot tell when a link is done is asked with a fence instead, and nothing stays hidden for good', () => {
  const r = rig({ tells: false }), o = r.object('door'); r.gate.on = true; r.draw(o); r.gate.flush(); r.gate.flush(); r.draw(o); assert.deepEqual(r.drawn, []); r.fences[0].signaled = true; r.gate.flush(); r.draw(o); assert.deepEqual(r.drawn, ['door0']);
  const s = rig(), never = s.object('stuck'); s.gate.on = true; s.draw(never); s.gate.flush(); s.pass(31000); s.gate.flush(); s.draw(never); assert.deepEqual(s.drawn, ['stuck0']);
});
test('no more than a handful of programs are on order at a time', async () => {
  const r = rig(); r.gate.on = true; for (let i = 0; i < 20; i++) r.draw(r.object('o' + i)); for (let i = 0; i < 5; i++) r.gate.flush(); assert.equal(r.compiled.length, 6);
  const w = rig(), warm = createWarm(w.renderer, w.scene, {}), many = Array.from({ length: 20 }, (_, i) => w.object('m' + i)), done = warm({ traverse: (f) => many.forEach(f) }, 60);
  assert.equal(await done, false); assert.equal(w.compiled.length, 6);
});


test('what was announced as ready but needs another program after all waits like anything new', () => {
  const r = rig(), o = r.object('gem'); r.renderer.compile({ traverse: (f) => f(o) }); r.link(o.material); r.gate.pass([o]); r.gate.on = true; r.renderer.env = 'dawn';
  r.draw(o); r.gate.flush(); assert.deepEqual([r.drawn, r.stalls], [[], []]); r.link(o.material); r.gate.flush(); r.draw(o); assert.deepEqual([r.drawn, r.stalls], [['gem0dawn'], []]);
});

test('a new material made like one before it is drawn at once, and its program outlives the last thing that used it', () => {
  const r = rig(), spark = (n) => ({ name: n, isMesh: true, material: { name: 'spark', uuid: n, type: 'MeshBasicMaterial' } }), one = spark('a'); r.gate.on = true;
  r.draw(one); r.gate.flush(); r.link(one.material); r.get(one.material).programs.forEach((p) => { p.usedTimes = 1; }); r.gate.flush(); r.draw(one); assert.equal(r.get(one.material).currentProgram.usedTimes, 2, 'kept');
  const two = spark('b'); r.draw(two); assert.deepEqual(r.drawn, ['spark0', 'spark0'], 'not a frame late');
  const glass = (n) => Object.assign(spark(n), { material: { name: 'glass', uuid: n, type: 'MeshBasicMaterial', transparent: true, side: 2 } }), g = rig(), pane = glass('p'); g.gate.on = true; g.gate.pass([pane]); g.draw(pane); const again = glass('q'); again.material.side = 1; g.draw(again); assert.equal(g.drawn.length, 2, 'the back of a two-sided pane is no other make');
  const other = spark('c'); other.material.transparent = true; r.draw(other); assert.equal(r.drawn.length, 2, 'another make still waits');
  r.get(one.material).currentProgram.usedTimes = 0; const three = spark('d'); r.draw(three); assert.equal(r.drawn.length, 2, 'a program that is gone is not counted on');
});
test('after the graphics are lost nothing of the old context is used again', () => {
  const r = rig({ tells: false }), o = r.object('wall'), next = r.object('late'); next.material.type = 'other'; r.gate.on = true; r.draw(o); r.gate.flush(); r.fences.forEach((f) => { f.signaled = true; }); r.gate.flush(); r.draw(o); r.draw(next); r.gate.flush();
  r.gate.reset(); assert.equal(r.gate.on, false); for (const m of [o.material, next.material]) { const p = r.get(m); delete p.programs; delete p.currentProgram; }
  r.renderer.env = 'new'; r.draw(o); r.gate.pass([o]); r.gate.on = true; r.draw(o); r.gate.flush(); assert.deepEqual(r.drawn, ['wall0', 'wall0new', 'wall0new']);
});
