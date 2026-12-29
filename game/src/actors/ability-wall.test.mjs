import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// The controller pulls in browser modules, so the method is read out of the file and run on a stand-in.
const src = readFileSync(new URL('./controller.js', import.meta.url), 'utf8'), at = src.indexOf('  abilityMove(e) {'), body = src.slice(at, src.indexOf('\n  }\n', at) + 4);
const abilityMove = new Function('TUNING', `return { ${body.trim()} }.abilityMove`)({ radius: 0.4 });
const hero = (hit) => ({ actor: { root: { position: { x: 0, y: 0, z: 0 }, rotation: {} } }, vel: {}, closeGlide() {}, terrainH: () => 0, ctx: { collision: { segmentHit: () => hit } }, teleport(x, y, z) { this.put = { x, y, z }; } });
test('an ultimate that carries the hero stops at a wall and goes the whole way without one', () => {
  const open = hero(1); abilityMove.call(open, { x: 0, y: 0, z: 9 }); assert.equal(open.script.z1, 9);
  const shut = hero(1 / 3); abilityMove.call(shut, { x: 0, y: 0, z: 9 }); assert.ok(shut.script.z1 > 2.6 && shut.script.z1 < 3);
  const flush = hero(0); abilityMove.call(flush, { x: 0, y: 0, z: 9 }); assert.equal(flush.put.z, 0);
});
