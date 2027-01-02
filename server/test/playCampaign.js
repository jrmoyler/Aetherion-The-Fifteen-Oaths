import { strideFactor } from '../../shared/sim/motion.js';
// Drive the same local campaign protocol as a client. No spawn overrides, quest
// callbacks, edits to player state, scripted deaths or fabricated inventory.
// Static building collisions and rendering are client-side browser checks.
import assert from 'node:assert/strict';
import { CLASSES } from '../../shared/oaths.js';
import { TICK_HZ } from '../../shared/protocol.js';
import { createSim } from '../../shared/sim/index.js';
import { CAMPAIGN_END } from '../../shared/sim/campaign.js';
import { routedWaypoint, trackedObjective } from '../../game/src/ui/questNavigation.js';
import { validate } from '../lib/validate.js';
import { teleOf, teleHits, teleEscape } from '../../shared/sim/moves.js';

const distance = (p, goal) => Math.hypot(p.x - goal.x, p.z - goal.z);

export function campaign(oath, cls, choice, { checkpointAtEnd = false, checkpoints = choice === 'relief', mode = true } = {}) {
  const options = { campaign: mode, seed: 15015, bots: 0, firstEventMs: 75000 };
  let sim = createSim(options);
  let S = sim._S;
  const id = 'c1';
  const hello = { name: 'Traveler', oath, cls };
  const welcome = sim.addPlayer(id, hello);
  let p = S.players.get(id);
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
    assert.ok(p.alive, 'Died on step ' + p.campaignStep + '/' + p.chainStep + ' (' + p.x + ',' + p.z + ')');
    assert.equal(p.violations, 0);
    for (const o of events) {
      const e = o.to === id || o.to === '*' ? o.msg?.e : null;
      // Every painted shape the client is shown (circle, ring, cone, line), read exactly as the client draws it.
      const tele = e?.type === 'cast' ? teleOf(e) : null;
      if (tele) dangers.push({ tele, src: e.src, until: S.t + (e.castTime ?? 0) * 1000 + 100 });
      if (e?.type === 'interrupt') for (let i = dangers.length - 1; i >= 0; i--) if (dangers[i].src === e.id) dangers.splice(i, 1);
    }
    for (let i = dangers.length - 1; i >= 0; i--) if (dangers[i].until < S.t) dangers.splice(i, 1);
    return events;
  };
  const stride = () => CLASSES[cls].moveSpeed * strideFactor(p.stride) / TICK_HZ;
  /** Step straight out of any telegraph the player stands in. Returns true when it moved. */
  function evade() {
    const zone = dangers.find(d => teleHits(d.tele, p.x, p.z, 1.5));
    if (!zone) return false;
    const away = teleEscape(zone.tele, p.x, p.z);
    const x = p.x + away.x * stride(), z = p.z + away.z * stride();
    send({ t: 'move', x, z, y: S.groundY(x, z), ry: Math.atan2(x - p.x, z - p.z), anim: 'run' });
    return true;
  }
  function walk(goal) {
    if (evade()) return;
    const fraction = Math.min(1, stride() / distance(p, goal));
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
    return event.text;
  }
  function fight(waypoint, step) {
    const score = item => (item?.stats.power || 0) + (item?.stats.hp || 0) + (item?.stats.armor || 0);
    for (const item of [...p.inventory]) {
      if (item.kind === 'gear' && score(item) > score(p.equipment[item.slot])) send({ t: 'equip', item: item.id });
    }
    go(waypoint, 20);
    // A shared world stages this company's own copy as the hero approaches.
    if (mode === 'shared') for (let i = 0; i < 6; i++) tick();
    const camp = (mode === 'shared' ? S.staged : S.storyEncounters).find(site => !site.resolved && distance(site, waypoint) < .1);
    const limit = S.t + (step.endsWith('-7') ? 300000 : 90000); // this hero only ever presses the basic attack: a finale of 50 to 100 s for a whole kit may take it five minutes
    while (objective()?.id === step) {
      if (S.t > limit) assert.fail('Fight stalled at step ' + step + ' ' + JSON.stringify(camp.mobs.map(m => [m.model,m.state,m.hp,m.mhp,distance(m,p),p.hp,m.alt,m.invuln,m.st.map(s=>s.id)])));
      const potion = p.inventory.find(i => i.key === 'potion');
      if (p.hp < .54 * p.mhp && p.potionCd <= S.t && potion) send({ t: 'use', item: potion.id });
      const adds = S.mobs.filter(m => m.alive && m.encounterOwner === camp.mobs[0].id);
      const enemy = (adds.length ? adds : camp.mobs).filter(m => m.alive).sort((a,b) => distance(p,a) - distance(p,b))[0];
      assert.ok(enemy);
      if (evade()) { tick(); continue; }
      // Steps out of danger all lead away from the foe: walk back in well before the boss gives up and the fight starts over,
      // unless the foe itself is farther out, which is then the way to go.
      if (distance(p, waypoint) > 28 && distance(p, waypoint) > distance(enemy, waypoint)) { walk(waypoint); tick(); continue; }
      if (distance(p, enemy) > CLASSES[cls].basicRange - .9) walk(enemy);
      else if (!p.casting && p.cds[0] <= S.t) {
        send({ t: 'target', id: enemy.id });
        send({ t: 'cast', slot: 0, target: enemy.id, aim: { x: enemy.x, y: enemy.y, z: enemy.z } });
      }
      tick();
    }
    if (mode === 'shared') { for (let i = 0; i < 6; i++) tick(); assert.ok(!S.staged.includes(camp), 'the finished encounter is struck'); }
    else assert.equal(camp.resolved, true);
  }
  for (let step = 1; step < CAMPAIGN_END; step++) {
    const q = objective();
    assert.equal(q?.id, 'story-' + oath + '-' + step);
    assert.equal(q.chapter, step < 6 ? 'The Broken Ward' : 'A Second Witness');
    if (step === 7) assert.equal(q.title, choice === 'relief' ? 'The Names on the Wagon' : 'The Second Record');
    if (q.kind === 'talk') talk(q.waypoint, step === 4 ? choice : null);
    else if (q.kind === 'kill') fight(q.waypoint, q.id);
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
  function resume() {
    const checkpoint = JSON.parse(JSON.stringify(sim.removePlayer(id)));
    sim = createSim(options);
    S = sim._S;
    const state = sim.addPlayer(id, { ...hello, token: checkpoint.token }, checkpoint).you;
    p = S.players.get(id);
    dangers.length = 0;
    assert.equal(state.wardDecision, choice);
    assert.equal(state.actOneComplete, true);
    return state;
  }
  // One route runs uninterrupted. The other resumes at both handoffs.
  const handoff = checkpoints ? resume() : S.youState(p);
  assert.equal(handoff.campaignComplete, false);
  assert.equal(handoff.wardDecision, choice);
  send({ t: 'travel', shrine: oath });
  tick();
  for (let step = 1; step <= 8; step++) {
    const q = objective();
    assert.equal(q?.id, 'chain-' + oath + '-' + step);
    assert.equal(q.chapter, step <= 4 ? 'The Counterseal' : 'No Single Witness');
    if (q.kind === 'talk') {
      if (checkpointAtEnd && step === 8) {
        go(q.waypoint, 1.8);
        return { hero: hello, saved: sim.serialize(id) };
      }
      const text = talk(q.waypoint);
      if (step === 8) assert.match(text, choice === 'relief' ? /last wagon/ : /both records/);
    } else if (q.kind === 'kill') fight(q.waypoint, q.id);
    else {
      go(q.waypoint, 6);
      send({ t: 'interact', id: 'shrine:' + oath });
      tick();
    }
    assert.equal(p.chainStep, step + 1);
    if (checkpoints && step === 6) assert.equal(resume().campaignComplete, false);
  }
  const gold = p.gold;
  assert.equal(resume().campaignComplete, true);
  assert.equal(p.gold, gold);
  assert.equal(objective(), null);
}
