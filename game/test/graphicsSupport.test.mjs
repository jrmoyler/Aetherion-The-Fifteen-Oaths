import { test } from 'node:test';
import assert from 'node:assert/strict';
import { graphicsProblem, openRenderer } from '../src/core/graphicsSupport.js';
const canvas = (...kinds) => () => ({ getContext: (k) => (kinds.includes(k) ? { getExtension: () => null } : null) });
test('a browser that cannot show the game is told why, in words that help', () => {
  assert.equal(graphicsProblem({ make: canvas('webgl2', 'webgl'), known: true }), null);
  assert.equal(graphicsProblem({ make: canvas('webgl'), known: false }).reason, 'old');
  assert.equal(graphicsProblem({ make: canvas('webgl'), known: true }).reason, 'webgl1');
  const blocked = graphicsProblem({ make: canvas(), known: true }); assert.equal(blocked.reason, 'blocked'); assert.match(blocked.message, /hardware \(graphics\) acceleration/);
  assert.equal(graphicsProblem({ make: () => ({ getContext() { throw new Error('no'); } }), known: true }).reason, 'blocked');
});
test('a driver that refuses the fast card is asked again without the wish', () => {
  const asked = [], made = openRenderer((o) => { asked.push(o.powerPreference); if (o.powerPreference) throw new Error('Error creating WebGL context.'); return 'renderer'; });
  assert.deepEqual([made, asked], ['renderer', ['high-performance', undefined]]);
  assert.throws(() => openRenderer(() => { throw new Error('never'); }));
});
