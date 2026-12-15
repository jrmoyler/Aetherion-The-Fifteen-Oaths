import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import test from 'node:test';
import { OATHS } from '../../shared/oaths.js';
import { campaign } from './playCampaign.js';

for (const { id } of OATHS) for (const cls of ['ninja', 'sorcerer']) for (const choice of ['evidence', 'relief']) {
  const name = 'campaign ' + id + ' ' + cls + ' ' + choice;
  test(name, () => campaign(id, cls, choice));
  if (process.env.AETHERION_EXTENDED === '1') {
    test(name + ' alternate saves', () => campaign(id, cls, choice, { checkpoints: choice !== 'relief' }));
  }
}

test('returning saves preserve a defeated anchor, a bounty and the pending encounter', () => {
  const hero = { name: 'Painter', oath: 'oath-07', cls: 'sorcerer' };
  const sim = createSim({ campaign: true, bots: 0 });
  const { you } = sim.addPlayer('c1', hero, {
    ...hero, campaignStep: 8, wardDecision: 'relief', chainStep: 6,
    quests: [
      { id: 'chain-oath-07-6', step: 6, progress: 1, storyMembers: [1] },
      { id: 'bounty-oath-07', kind: 'bounty', targets: [], progress: 2, goal: 6 },
    ],
  });
  const active = you.quests.find(q => q.chapter);
  assert.equal(active.progress, 1);
  assert.equal(you.quests.find(q => q.kind === 'bounty').progress, 2);
  const site = sim._S.storyEncounters.find(s => s.storyEncounter === 'return-6');
  assert.deepEqual(site.mobs.map(m => m.storyMember), [0]);
  assert.ok(active.waypoint);
  assert.equal(you.campaignComplete, false);
});
