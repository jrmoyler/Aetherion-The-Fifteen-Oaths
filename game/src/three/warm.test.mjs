import test from 'node:test';
import assert from 'node:assert/strict';
import { createWarm } from './warm.js';

function rig(states) {
  const props = new Map(Object.entries(states)), things = [...props.keys()].map((uuid) => ({ isMesh: true, material: { uuid } })), tree = { traverse: (f) => things.forEach(f) };
  const renderer = { getRenderTarget: () => null, setRenderTarget() {}, compile: (list) => { const all = new Set(); list.traverse((o) => all.add(o.material)); return all; }, properties: { get: (m) => props.get(m.uuid) ?? {} } };
  return { props, warm: createWarm(renderer, tree, {}) };
}
test('a material disposed while its program links neither throws nor holds the others up', async () => {
  let linked = false; const { props, warm } = rig({ boss: { currentProgram: { isReady: () => linked } }, summon: { currentProgram: { isReady: () => false } } });
  const done = warm(); setTimeout(() => { props.delete('summon'); linked = true; }, 25);
  assert.equal(await done, true);
});
test('a program that never links is given up on after the limit', async () => {
  const { warm } = rig({ slow: { currentProgram: { isReady: () => false } } }); assert.equal(await warm(undefined, 40), false);
});
