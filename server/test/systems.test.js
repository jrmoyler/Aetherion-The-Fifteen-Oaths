import test from 'node:test';
import assert from 'node:assert/strict';
import { SYSTEMS, messageHandler } from '../../shared/sim/systems.js';

test('open-world systems have unique ids and resolvable message handlers', () => {
  assert.equal(new Set(SYSTEMS.map((s) => s.id)).size, SYSTEMS.length);
  for (const s of SYSTEMS) for (const type of Object.keys(s.messages ?? {})) assert.equal(typeof messageHandler(type), 'function');
  assert.equal(messageHandler('constructor'), null);
});

test('hunting an animal on the approaches is not a defence of the sanctuary, killing a raider there is', async () => {
  const covenant = await import('../../shared/sim/covenant.js');
  const { OATHS } = await import('../../shared/oaths.js');
  const [x, z] = OATHS[0].center, deeds = [];
  const S = { t: 0, deed: (p, d) => deeds.push(d.kind) };
  const p = { oath: OATHS[0].id, lvl: 5, covenant: { used: {}, attune: {}, standing: {}, learned: [], log: [] } };
  const mob = { lvl: 5, role: 'common', x: x + 60, z };
  covenant.kill(S, p, { ...mob, wild: true, role: 'game' });
  assert.deepEqual(deeds, []);
  covenant.kill(S, p, mob);
  assert.deepEqual(deeds, ['defend']);
});
