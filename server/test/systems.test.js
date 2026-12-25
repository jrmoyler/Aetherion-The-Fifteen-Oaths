import test from 'node:test';
import assert from 'node:assert/strict';
import { SYSTEMS, messageHandler } from '../../shared/sim/systems.js';

test('open-world systems have unique ids and resolvable message handlers', () => {
  assert.equal(new Set(SYSTEMS.map((s) => s.id)).size, SYSTEMS.length);
  for (const s of SYSTEMS) for (const type of Object.keys(s.messages ?? {})) assert.equal(typeof messageHandler(type), 'function');
  assert.equal(messageHandler('constructor'), null);
});
