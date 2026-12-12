// Drive the same local campaign protocol as a client. No spawn overrides, quest
// callbacks, edits to player state, scripted deaths or fabricated inventory.
// Static building collisions and rendering are client-side browser checks.
import assert from 'node:assert/strict';
import test from 'node:test';
import { OATHS, CLASSES } from '../../shared/oaths.js';
import { TICK_HZ } from '../../shared/protocol.js';
import { createSim } from '../../shared/sim/index.js';
import { CAMPAIGN_END } from '../../shared/sim/campaign.js';
import { routedWaypoint, trackedObjective } from '../../game/src/ui/questNavigation.js';
import { validate } from '../lib/validate.js';

const distance = (p, goal) => Math.hypot(p.x - goal.x, p.z - goal.z);

function campaign(oath, cls, choice) {
  const options = { campaign: true, seed: 15015, bots: 0, firstEventMs: 75000 };
  const sim = createSim(options);
  const S = sim._S;
  const id = 'c1';
  const hello = { name: 'Traveler', oath, cls };
  const welcome = sim.addPlayer(id, hello);
  const p = S.players.get(id);
  const objective = () => trackedObjective(S.youState(p).quests);
  const send = message => {
    const clean = validate(message);
    if (!clean) assert.fail(JSON.stringify(message));
    sim.handle(id, clean);
  };
  // Telegraphed ground strikes this client has been shown, as a player sees them on screen.
  const dangers = [];
  const tick = () => {
    const events = sim.tick(1 / TICK_HZ);
    assert.ok(p.alive, 'Died on step ' + p.campaignStep + ' (' + p.x + ',' + p.z + ')');
    assert.equal(p.violations, 0);
    for (const o of events) {
      const e = o.to === id || o.to === '*' ? o.msg?.e : null;
      if (e?.type === 'cast' && e.telegraph && e.aim && e.radius) dangers.push({ x: e.aim.x, z: e.aim.z, r: e.radius, until: S.t + (e.castTime ?? 0) * 1000 + 100 });
    }
    for (let i = dangers.length - 1; i >= 0; i--) if (dangers[i].until < S.t) dangers.splice(i, 1);
    return events;
  };
  const stride = CLASSES[cls].moveSpeed * 1.45 / TICK_HZ;
  /** Step straight out of any telegraph the player stands in. Returns true when it moved. */
  function evade() {
    const zone = dangers.find(d => distance(p, d) < d.r + 1.5);
    if (!zone) return false;
    const away = distance(p, zone) > .01 ? { x: p.x - zone.x, z: p.z - zone.z } : { x: 1, z: 0 };
    const l = Math.hypot(away.x, away.z);
    const x = p.x + away.x / l * stride, z = p.z + away.z / l * stride;
    send({ t: 'move', x, z, y: S.groundY(x, z), ry: Math.atan2(x - p.x, z - p.z), anim: 'run' });
    return true;
  }
  function walk(goal) {
    if (evade()) return;
    const fraction = Math.min(1, stride / distance(p, goal));
    const x = p.x + (goal.x - p.x) * fraction;
    const z = p.z + (goal.z - p.z) * fraction;
    send({ t: 'move', x, z, y: S.groundY(x, z), ry: Math.atan2(x - p.x, z - p.z), anim: 'run' });
  }
  function go(waypoint, radius) {
    const limit = S.t + 600000;
    while (distance(p, waypoint) > radius) {
      if (S.t > limit) assert.fail('Route stalled at ' + JSON.stringify({ step: p.campaignStep, x: p.x, z: p.z, waypoint }));
      walk(routedWaypoint(p, waypoint));
      tick();
    }
  }
  function talk(waypoint, decision) {
    go(waypoint, 6);
    const npc = welcome.world.sanctuaries.flatMap(s => s.npcs).find(n => distance(waypoint, n) < .1);
    assert.ok(npc);
    send({ t: 'interact', id: npc.id });
    const event = tick().map(o => o.msg.e).find(e => e?.type === 'npc');
    assert.equal(event?.npc, npc.id);
    if (decision) {
      const option = 'story-' + decision;
      assert.ok(event.options.some(o => o.id === option));
      send({ t: 'dialog', npc: npc.id, option });
      tick();
    }
  }
  function fight(waypoint, step) {
    go(waypoint, 20);
    const camp = S.storyEncounters.find(site => distance(site, waypoint) < .1);
    const limit = S.t + 90000;
    while (p.campaignStep === step) {
      if (S.t > limit) assert.fail('Fight stalled at step ' + step);
      const enemy = camp.mobs.filter(m => m.alive).sort((a,b) => distance(p,a) - distance(p,b))[0];
      assert.ok(enemy);
      if (evade()) { tick(); continue; }
      if (distance(p, enemy) > CLASSES[cls].basicRange - .9) walk(enemy);
      else if (!p.casting && p.cds[0] <= S.t) {
        send({ t: 'target', id: enemy.id });
        send({ t: 'cast', slot: 0, target: enemy.id, aim: { x: enemy.x, y: enemy.y, z: enemy.z } });
      }
      tick();
    }
    assert.equal(camp.resolved, true);
  }
  for (let step = 1; step < CAMPAIGN_END; step++) {
    const q = objective();
    assert.equal(q?.id, 'story-' + oath + '-' + step);
    assert.equal(q.chapter, step < 6 ? 'The Broken Ward' : 'A Second Witness');
    if (step === 7) assert.equal(q.title, choice === 'relief' ? 'The Names on the Wagon' : 'The Second Record');
    if (q.kind === 'talk') talk(q.waypoint, step === 4 ? choice : null);
    else if (q.kind === 'kill') fight(q.waypoint, step);
    else {
      go(q.waypoint, 6);
      const sanctuary = welcome.world.sanctuaries.find(s => distance(q.waypoint, s.shrine) < .1);
      send({ t: 'interact', id: 'shrine:' + sanctuary.oathId });
      tick();
    }
    assert.equal(p.campaignStep, step + 1);
  }
  assert.equal(p.wardDecision, choice);
  assert.equal(objective().id, 'chain-' + oath + '-1');
  const saved = JSON.parse(JSON.stringify(sim.removePlayer(id)));
  assert.equal(saved.campaignStep, CAMPAIGN_END);
  assert.equal(saved.wardDecision, choice);
  const resumed = createSim(options).addPlayer(id, { ...hello, token: saved.token }, saved);
  assert.equal(resumed.you.campaignComplete, true);
  assert.equal(resumed.you.wardDecision, choice);
  assert.equal(trackedObjective(resumed.you.quests)?.id, 'chain-' + oath + '-1');
}

for (const { id } of OATHS) for (const cls of ['ninja', 'sorcerer']) for (const choice of ['evidence', 'relief']) {
  test('campaign ' + id + ' ' + cls + ' ' + choice, () => campaign(id, cls, choice));
}
