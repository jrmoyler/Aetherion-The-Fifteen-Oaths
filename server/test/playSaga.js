// A player for the long story: walks, fights, talks and decides through validated client messages only.
// Nothing here edits player state. Deaths are allowed, and answered the way a player answers them: respawn and return.
import assert from 'node:assert/strict';
import { CLASSES, OATHS, OATH_BY_ID, ROUTES } from '../../shared/oaths.js';
import { TICK_HZ } from '../../shared/protocol.js';
import { createSim } from '../../shared/sim/index.js';
import { QUEST_BY_ID } from '../../shared/saga/index.js';
import { validate } from '../lib/validate.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const centre = (id) => ({ x: OATH_BY_ID[id].center[0], z: OATH_BY_ID[id].center[1] });
const nearestRealm = (p) => OATHS.reduce((a, b) => (dist(p, centre(b.id)) < dist(p, centre(a.id)) ? b : a)).id;
/** Sanctuaries along the roads from one realm to another. */
function roads(from, to) {
  const prev = new Map([[from, null]]), queue = [from];
  while (queue.length) {
    const at = queue.shift();
    if (at === to) break;
    for (const r of ROUTES) if (r.includes(at)) { const n = r.find((x) => x !== at); if (!prev.has(n)) { prev.set(n, at); queue.push(n); } }
  }
  const out = [];
  for (let at = to; at; at = prev.get(at)) out.unshift(at);
  return out;
}

export function player(hello, { saved = null, options = {}, decide = {} } = {}) {
  const sim = createSim({ campaign: true, seed: 15015, bots: 0, rifts: true, firstEventMs: 1e12, ...options });
  const S = sim._S, id = 'c1';
  sim.addPlayer(id, saved ? { ...hello, token: saved.token } : hello, saved);
  const p = S.players.get(id);
  const log = { deaths: 0, quests: [], fighting: 0, kills: 0 }, dangers = [], asked = new Map();
  const saga = () => sim._S.youState(p).saga;
  const send = (m) => { const clean = validate(m); assert.ok(clean, JSON.stringify(m)); sim.handle(id, clean); };
  let events = [];
  function tick() {
    events = [];
    for (const o of sim.tick(1 / TICK_HZ)) {
      const e = o.to === id || o.to === '*' ? o.msg?.e : null;
      if (!e) continue;
      events.push(e);
      if (e.type === 'cast' && e.telegraph && e.aim && e.radius) dangers.push({ x: e.aim.x, z: e.aim.z, r: e.radius, until: S.t + (e.castTime ?? 0) * 1000 + 100 });
    }
    for (let i = dangers.length - 1; i >= 0; i--) if (dangers[i].until < S.t) dangers.splice(i, 1);
    if (!p.alive) {
      log.deaths++;
      assert.ok(log.deaths < 400, 'Dies without end');
      for (let i = 0; i < 400 && !p.alive; i++) { if (i % 20 === 0) send({ t: 'respawn' }); sim.tick(1 / TICK_HZ); }
      assert.ok(p.alive, 'Respawn refused');
      dangers.length = 0;
      return false;
    }
    return true;
  }
  const stride = CLASSES[hello.cls].moveSpeed * 1.45 / TICK_HZ;
  function step(goal) {
    const d = dist(p, goal), f = d > 0 ? Math.min(1, stride / d) : 0;
    const x = p.x + (goal.x - p.x) * f, z = p.z + (goal.z - p.z) * f;
    send({ t: 'move', x, z, y: S.groundY(x, z), ry: Math.atan2(goal.x - p.x, goal.z - p.z), anim: 'run' });
  }
  function evade() {
    const zone = dangers.find((d) => dist(p, d) < d.r + 1.5);
    if (!zone) return false;
    const l = dist(p, zone) || 1;
    step({ x: p.x + (p.x - zone.x) / l * 5 + (l < .05 ? 5 : 0), z: p.z + (p.z - zone.z) / l * 5 });
    return true;
  }
  const worth = (i) => (i?.stats?.power || 0) * 2 + (i?.stats?.hp || 0) + (i?.stats?.armor || 0) * 2;
  function dress() { for (const i of [...p.inventory]) if (i.kind === 'gear' && i.lvl <= p.lvl + 1 && worth(i) > worth(p.equipment[i.slot])) send({ t: 'equip', item: i.id }); }
  /** One tick of fighting with whatever is hunting us, or with `want`. False when there is nobody to fight. */
  function fight(want) {
    const foes = S.mobs.filter((m) => m.alive && !m.own && !m.invuln && (m.threat.has(p.id) || want?.(m)) && dist(m, p) < 80);
    if (!foes.length) return false;
    const foe = foes.sort((a, b) => dist(a, p) - dist(b, p))[0];
    const potion = p.inventory.find((i) => i.key === 'potion');
    if (p.hp < .5 * p.mhp && p.potionCd <= S.t && potion) send({ t: 'use', item: potion.id });
    if (!evade()) {
      if (dist(p, foe) > CLASSES[hello.cls].basicRange - .9) step(foe);
      else if (!p.casting) {
        const slot = [1, 2, 3, 4, 5, 0].find((k) => p.cds[k] <= S.t && (k === 0 || p.mp > p.hotbar[k].mana + 5));
        if (slot != null) { send({ t: 'target', id: foe.id }); send({ t: 'cast', slot, target: foe.id, aim: { x: foe.x, y: foe.y, z: foe.z } }); }
      }
    }
    log.fighting += 1000 / TICK_HZ;
    tick();
    if (!foe.alive) log.kills++;
    return true;
  }
  function run(goal, radius) {
    const limit = S.t + 900000;
    while (dist(p, goal) > radius) {
      assert.ok(S.t < limit, `Route stalled at ${Math.round(p.x)},${Math.round(p.z)} for ${JSON.stringify(goal)}`);
      if (S.mobs.some((m) => m.alive && m.threat.has(p.id) && m.state === 'chase' && dist(m, p) < 14) && p.hp > 0) { fight(); continue; }
      step(goal);
      if (!tick()) return false;
    }
    return true;
  }
  /** Travel by shrine when the shrine is known, by road when it is not. */
  function go(goal, radius) {
    for (let tries = 0; tries < 12; tries++) {
      const to = nearestRealm(goal);
      if (dist(p, goal) > 700) {
        if (p.discovered.has(to)) {
          for (let i = 0; i < 1200 && dist(p, centre(to)) > 160; i++) { if (i % 40 === 0) send({ t: 'travel', shrine: to }); if (!fight()) tick(); }
        } else {
          let ok = true;
          for (const r of roads(nearestRealm(p), to).slice(1)) if (!(ok = run(S.sanctuaries.find((s) => s.oathId === r).shrine, 8))) break;
          if (!ok) continue;
        }
      }
      if (run(goal, radius)) return;
    }
    assert.fail('Never arrived');
  }
  const npcs = () => S.npcs;
  function dialog(npc, option) {
    send(option ? { t: 'interact', id: npc.id, option } : { t: 'interact', id: npc.id });
    tick();
    return events.find((e) => e.type === 'npc' && e.npc === npc.id);
  }
  function accept(questId) {
    const q = QUEST_BY_ID[questId], realm = q.realm === 'own' ? p.oath : q.realm;
    assert.ok(saga().available.some((x) => x.id === questId), `${questId} is not on offer`);
    const npc = npcs().find((n) => n.oath === realm && n.role === q.giver);
    go(npc, 5);
    let e = dialog(npc);
    for (let i = 0; i < 4 && !e.options.some((o) => o.id === `sg:${questId}`); i++) e = dialog(npc, 'sg:more') ?? e;
    if (saga().active.some((x) => x.id === questId)) return;
    // Someone with a great deal to say lists five matters at a time; the journal reaches the rest.
    if (!e.options.some((o) => o.id === `sg:${questId}`)) send({ t: 'saga', op: 'accept', id: questId });
    else { e = dialog(npc, `sg:${questId}`); assert.ok(e.text.length > 40); dialog(npc, `sg:${questId}:yes`); }
    assert.ok(saga().active.some((x) => x.id === questId) || saga().done.includes(questId), `${questId} was not accepted`);
  }
  /** Follow one accepted quest to its end by its own waypoints. `onWait` handles a step that waits on the world. */
  function follow(questId, onWait) {
    let limit = S.t + 3600000;
    for (;;) {
      const v = saga(), a = v.active.find((x) => x.id === questId);
      if (!a) { assert.ok(v.done.includes(questId)); break; }
      assert.ok(S.t < limit, `${questId} step ${a.step} stalled: ${JSON.stringify(a)} ${JSON.stringify({ x: p.x, z: p.z, lvl: p.lvl, deaths: log.deaths })}`);
      dress();
      if (a.kind === 'attest' && a.progress < a.need) { assert.ok(onWait, 'Nobody to settle a realm'); onWait(a); limit = S.t + 3600000; continue; }
      if (!a.waypoint) { tick(); continue; }
      if (a.kind === 'talk' || a.kind === 'choose' || (a.kind === 'bring' && a.progress >= a.need)) {
        const npc = npcs().find((n) => dist(n, a.waypoint) < .1);
        assert.ok(npc, `${questId} points at nobody`);
        go(npc, 5);
        if (a.kind === 'choose') {
          const { choice } = (() => { for (let i = 0; i < 25; i++) tick(); return saga().active.find((x) => x.id === questId); })();
          assert.ok(choice?.options.length > 1, `${questId} shows no choice`);
          const key = QUEST_BY_ID[questId].steps[a.step].key;
          // A list is a change of mind: each visit takes the next entry, and the last one stands.
          const plan = [].concat(decide[key] ?? choice.options[0].id), nth = asked.get(key) ?? 0;
          const want = plan[Math.min(nth, plan.length - 1)];
          asked.set(key, nth + 1);
          assert.ok(choice.options.some((o) => o.id === want), `${key} does not offer ${want}`);
          if (questId.length % 2) dialog(npc, `sg:${questId}:${want}`); else { send({ t: 'saga', op: 'choose', id: questId, option: want }); tick(); }
        } else dialog(npc);
        continue;
      }
      const radius = { scout: 8, camp: 6, hold: 8, cast: 10, hunt: 20, rift: 4 }[a.kind] ?? 25;
      if (dist(p, a.waypoint) > radius && !(['kill', 'help', 'bring', 'hunt', 'hold', 'rift'].includes(a.kind) && dist(p, a.waypoint) < 60 && fight((m) => !m.saga || m.saga.startsWith(questId)))) { go(a.waypoint, radius); continue; }
      if (a.kind === 'cast' && !p.casting) {
        const slot = [1, 2, 3, 4, 5].find((k) => p.cds[k] <= S.t && p.mp > p.hotbar[k].mana);
        if (slot) send({ t: 'cast', slot, aim: { x: p.x + 5, y: p.y, z: p.z } });
        tick(); continue;
      }
      const mine = (m) => (['hunt', 'hold'].includes(a.kind) ? m.saga?.startsWith(questId) : a.kind === 'rift' ? m.rift : ['kill', 'help', 'bring'].includes(a.kind) && !m.worldBoss && m.role !== 'boss');
      if (!fight(mine)) tick();
    }
    log.quests.push(questId);
  }
  return { sim, S, p, id, saga, send, tick, go, accept, follow, log, play(q, onWait) { accept(q); follow(q, onWait); } };
}
