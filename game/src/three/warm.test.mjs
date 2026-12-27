import test from 'node:test';
import assert from 'node:assert/strict';
import { createWarm } from './warm.js';

function rig(states) {
  const props = new Map(Object.entries(states)), renderer = { getRenderTarget: () => null, setRenderTarget() {}, compile: () => new Set(props.keys()), properties: { get: (m) => props.get(m) ?? {} } };
  return { props, warm: createWarm(renderer, {}, {}) };
}
test('a material disposed while its program links neither throws nor holds the others up', async () => {
  let linked = false; const { props, warm } = rig({ boss: { currentProgram: { isReady: () => linked } }, summon: { currentProgram: { isReady: () => false } } });
  const done = warm({}); setTimeout(() => { props.delete('summon'); linked = true; }, 25);
  assert.equal(await done, true);
});
test('a program that never links is given up on after the limit', async () => {
  const { warm } = rig({ slow: { currentProgram: { isReady: () => false } } }); assert.equal(await warm({}, 40), false);
});
