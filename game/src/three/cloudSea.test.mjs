import test from 'node:test';
import assert from 'node:assert/strict';
import { FogExp2, PerspectiveCamera, Scene, Vector3 } from 'three';
import { DECK, SWELL, billowAt, createCloudSea, seaCover, seaGrid, whiteOf } from './cloudSea.js';

test('the sea is whole under a low sun and by night, and opens toward noon', () => {
  assert.equal(seaCover(.3), 1); assert.equal(seaCover(-.5), 1); assert.equal(seaCover(1), 0); assert.equal(seaCover(1, 1), 1, 'a wet front closes it');
});
test('going through is one breath of white, softer on foot and with less motion', () => {
  assert.equal(whiteOf(-1), 0); assert.ok(whiteOf(.35) > .99); assert.ok(whiteOf(1.1) < .01);
  assert.ok(whiteOf(.35, { flying: false }) < .5); assert.ok(whiteOf(.6, { still: true }) <= .6);
});
test('the billows tile and the grid is one sheet facing up', () => {
  for (let i = 0; i < 20; i++) { const v = i / 20; assert.ok(Math.abs(billowAt(0, v) - billowAt(1, v)) < 2e-3); const h = billowAt(v * .7, v); assert.ok(h >= 0 && h <= 1); }
  for (const low of [true, false]) {
    const g = seaGrid(low), p = g.attributes.position, index = g.index.array, a = new Vector3(), b = new Vector3(), c = new Vector3();
    for (let i = 0; i < index.length; i += 3) { a.fromBufferAttribute(p, index[i]); b.fromBufferAttribute(p, index[i + 1]).sub(a); c.fromBufferAttribute(p, index[i + 2]).sub(a); assert.ok(b.cross(c).y > 0); }
  }
});
test('nobody below it ever sees it; above it it is there, and it stands back from whoever walks', () => {
  const scene = new Scene(), camera = new PerspectiveCamera(), ctx = { scene, camera, quality: { name: 'low' }, render: {}, actors: { player: { position: new Vector3(360, 251, 2040) } } }; scene.fog = new FogExp2('#abc', .002);
  const sea = createCloudSea(ctx), sky = { direction: new Vector3(.9, .25, .2).normalize(), high: .4, golden: 1, night: 0, wet: 0, wind: { x: 1, z: 0 } };
  camera.position.set(0, 60, 1530); sea.update(.1, sky, true); assert.equal(sea.group.visible, false); assert.equal(sea.uniforms.uBillow.value, null, 'and nothing was made');
  camera.position.set(360, 255, 2040); sea.update(.1, sky, true); assert.equal(sea.group.visible, true); assert.equal(sea.uniforms.uShow.value, 1); assert.ok(sea.uniforms.uWalker.value.w > .9);
  ctx.actors.player.position.y += 60; sea.update(.1, sky, true); assert.equal(sea.uniforms.uWalker.value.w, 0, 'whole under the wing');
  for (let i = 0; i < 20; i++) sea.update(.1, sky);
  camera.position.y = DECK - 5; let white = 0; for (let i = 0; i < 30; i++) { sea.update(.05, sky); white = Math.max(white, sea.white); }
  assert.ok(white > .9, 'a breath of white'); assert.ok(sea.white < .05); assert.equal(sea.uniforms.uShow.value, 0); assert.ok(SWELL < 40);
  sea.dispose(); assert.equal(scene.children.length, 0);
});
