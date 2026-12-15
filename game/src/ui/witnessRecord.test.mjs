import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../../shared/sim/index.js';
import { CAMPAIGN_END } from '../../../shared/sim/campaign.js';
import { witnessRecord } from './witnessRecord.js';

test('the journal preserves the outcome on a completed local save without leaking it into online play', () => {
  const hero = { oath: 'oath-09', cls: 'ninja', name: 'Traveler' };
  const sim = createSim({ campaign: true, campsPerRegion: 0 });
  assert.equal(witnessRecord(sim.addPlayer('fresh', hero).you), null);
  const saved = sim.removePlayer('fresh');
  for (const wardDecision of ['relief', 'evidence']) {
    const { you } = sim.addPlayer(wardDecision, hero, { ...saved, wardDecision, campaignStep: CAMPAIGN_END });
    assert.equal(you.actOneComplete, true);
    assert.equal(you.campaignComplete, false);
    const entry = witnessRecord(you);
    assert.equal(entry.title, wardDecision === 'relief' ? 'The Names on the Wagon' : 'The Second Record');
    assert.notEqual(witnessRecord({wardDecision}).title, entry.title);
  }
  const online = createSim({ campsPerRegion: 0 });
  assert.equal(online.addPlayer('web', hero).you.campaignStep, undefined);
});
