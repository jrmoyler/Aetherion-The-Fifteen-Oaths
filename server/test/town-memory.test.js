// The whole circle, through real systems only: things broken, a warning, a name, prices and path that show it, things mended, the name gone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { blast } from '../../shared/sim/property.js';

const DT = 1 / 20;
test('a town that sees its stalls broken warns, then names you, and takes the name back for mending', () => {
  const sim = createSim({ seed: 15015, bots: 0, firstEventMs: 1e12 }), S = sim._S, out = [];
  const run = (s) => { for (let i = 0; i < s / DT; i++) out.push(...sim.tick(DT)); };
  sim.addPlayer('p1', { t: 'hello', name: 'Tester', oath: 'oath-01', cls: 'ninja', token: 'ab'.repeat(16) }, null);
  const p = S.players.get('p1'), list = S.property.towns.find((t) => t.list[0].oath === 'oath-04').list;
  p.invuln = true; p.invulnUntil = Infinity; S.mobs.length = 0;
  let broken = 0;
  for (const e of list) {
    S.place(p, e.x + 1.5, e.z, 'test'); run(0.2);
    blast(S, p, e.x, e.z, 1, 9, 'fire'); run(3); broken++;
    if (p.renown.towns['oath-04']?.id) break;
  }
  const evs = (type) => out.filter((o) => o.msg.t === 'ev' && o.msg.e.type === type).map((o) => o.msg.e);
  assert.ok(evs('warden').length >= 1, 'warned'); const label = evs('label')[0];
  assert.ok(label && label.oath === 'oath-04' && label.tone < 0 && label.why, 'named'); assert.ok(broken >= 2 && broken <= 8, `after ${broken} pieces`);
  assert.ok(p.path.xp?.ruin > 0 || JSON.stringify(p.path).includes('ruin'), 'the path remembers too');
  p.gold = 1e4; p.wilds.materials = { ...p.wilds.materials, timber: 99, stone: 99 };
  const hurt = () => list.filter((e) => e.pub.stage !== 'whole');
  for (const e of hurt()) for (let k = 0; k < 3 && e.pub.stage !== 'whole'; k++) { S.place(p, e.x + 1.5, e.z, 'test'); run(0.4); sim.handle('p1', { t: 'interact', id: e.id }); run(1.5); }
  assert.equal(hurt().length, 0, 'all mended'); const t = p.renown.towns['oath-04'];
  assert.equal(t.id, 'redeemed', 'what was broken is whole again, and so is the name');
});
