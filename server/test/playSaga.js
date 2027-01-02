// A player for the long story: walks, fights, talks and decides through validated client messages only.
// Nothing here edits player state. Deaths are allowed, and answered the way a player answers them: respawn and return.
// It plays with ordinary competence, not perfectly: it sees a telegraph a quarter of a second late, slips every other heavy
// blow, drinks, eats, runs when the fight is lost and heals before the next, spends its shards and its gold, and camps
// where it can before a stand. `naive` leaves all of that out but the telegraphs and the draughts.
import assert from 'node:assert/strict';
import { strideFactor } from '../../shared/sim/motion.js';
import { CLASSES, OATHS, OATH_BY_ID, ROUTES } from '../../shared/oaths.js';
import { TICK_HZ } from '../../shared/protocol.js';
import { createSim } from '../../shared/sim/index.js';
import { QUEST_BY_ID } from '../../shared/saga/index.js';
import { lavaAt } from '../../shared/terrain.js';
import { MOLTEN_THRESHOLD } from '../../shared/environment.js';
import { teleOf, teleHits, teleEscape } from '../../shared/sim/moves.js';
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

/**
 * How well a hand plays. see: ms before a mark is noticed; blind: share of marks never acted on; swat: one heavy blow in
 * this many is slipped; drink/flee: share of health at which it drinks, or gives a fight up; rest: health it waits for.
 * Without a skill the bot plays as it always has.
 */
export const SKILLS = Object.freeze({
  careless: { see: 700, blind: 0.6, swat: 0, drink: 0.3, flee: 0, rest: 0.35 },
  average: { see: 400, blind: 0.25, swat: 3, drink: 0.45, flee: 0.18, rest: 0.6 },
  good: { see: 220, blind: 0.05, swat: 1.4, drink: 0.55, flee: 0.28, rest: 0.8 },
});

export function player(hello, { saved = null, options = {}, decide = {}, naive = false, skill = null, watch = null } = {}) {
  const K = skill ? SKILLS[skill] : { see: naive ? 0 : 250, blind: 0, swat: 2, drink: 0.5, flee: 0.28, rest: 0.8 };
  let dice = 0x2f6e2b1; // the bot's own dice: they never touch the simulation's stream
  const roll = () => { dice = (Math.imul(dice, 1664525) + 1013904223) >>> 0; return dice / 4294967296; };
  const sim = createSim({ campaign: true, seed: 15015, bots: 0, rifts: true, firstEventMs: 1e12, ...options });
  const S = sim._S, id = 'c1';
  sim.addPlayer(id, saved ? { ...hello, token: saved.token } : hello, saved);
  const p = S.players.get(id);
  const log = { bosses: [], bossHits: {}, clears: 0, deaths: 0, quests: [], fighting: 0, kills: 0, retreats: 0, falls: [], close: {}, drunk: 0, low: 1 }, dangers = [], asked = new Map();
  const saga = () => sim._S.youState(p).saga;
  const send = (m) => { const clean = validate(m); assert.ok(clean, JSON.stringify(m)); sim.handle(id, clean); };
  let events = [], heavy = 0, flee = null, doing = null, hurt = false;
  function tick() {
    events = [];
    for (const o of sim.tick(1 / TICK_HZ)) {
      const e = o.to === id || o.to === '*' ? o.msg?.e : null;
      if (!e) continue;
      events.push(e);
      if (e.type === 'riftClear') log.clears++;
      if (e.type === 'hit' && e.amount > 0) {
        const boss = S.ents.get(e.dst === id ? e.src : e.dst);
        if (boss?.role === 'boss' && boss.saga) {
          const q = boss.saga.split(':')[0];
          const hits = log.bossHits[q] ??= { dealt: 0, taken: 0, first: S.t, last: S.t };
          if (e.src === id) hits.dealt++;
          if (e.dst === id) hits.taken++;
          hits.last = S.t;
        }
      }
      if (e.type === 'death') {
        const fallen = S.ents.get(e.id);
        if (fallen?.role === 'boss' && fallen.saga) log.bosses.push(fallen.saga.split(':')[0]);
      }
      const from = S.t + K.see;
      // every painted shape (circle, ring, cone, line), read as the client draws it; a mark that follows us is run from once it locks
      if (e.type === 'cast' && e.telegraph && e.aim && e.radius) { if (!(e.follow === id && !e.locked) && !(skill && roll() < K.blind)) dangers.push({ tele: teleOf(e), x: e.aim.x, z: e.aim.z, r: e.radius, from, until: S.t + (e.castTime ?? 0) * 1000 + 100 }); }
      else if (!naive && e.type === 'cast' && e.strike && e.target === id && ['elite', 'boss'].includes(S.ents.get(e.src)?.role) && (skill ? K.swat && heavy++ % K.swat < 1 : heavy++ % 2)) dangers.push({ x: e.strike.x, z: e.strike.z, r: e.strike.reach - 1, from, until: S.t + e.castTime * 1000 + 50 });
      if (e.type === 'death' && e.id === id) { const k = S.ents.get(e.killer); log.falls.push({ quest: doing?.id ?? null, kind: doing?.kind ?? 'road', lvl: p.lvl, by: k ? `${k.role} ${k.lvl}${k.rift ? ' rift' : k.saga ? ' scene' : k.camp ? ' camp' : ''}` : 'ground', foes: S.mobs.filter((m) => m.alive && m.threat.has(id)).length }); }
    }
    watch?.(events, sim._S, p, log);
    for (let i = dangers.length - 1; i >= 0; i--) if (dangers[i].until < S.t) dangers.splice(i, 1);
    const low = p.hp < .3 * p.mhp;
    log.low = Math.min(log.low, p.hp / p.mhp);
    if (low && !hurt) { const k = doing?.kind ?? 'road'; log.close[k] = (log.close[k] ?? 0) + 1; }
    hurt = low || (hurt && p.hp < .6 * p.mhp);
    if (!p.alive) {
      log.deaths++;
      assert.ok(log.deaths < 400, 'Dies without end');
      for (let i = 0; i < 400 && !p.alive; i++) { if (i % 20 === 0) send({ t: 'respawn' }); sim.tick(1 / TICK_HZ); }
      assert.ok(p.alive, 'Respawn refused');
      dangers.length = 0; flee = null;
      return false;
    }
    return true;
  }
  const ranged = CLASSES[hello.cls].basicRange > 10;
  const stride = CLASSES[hello.cls].moveSpeed * 1.45 / TICK_HZ;
  function step(goal) {
    const d = dist(p, goal), f = d > 0 ? Math.min(1, stride * strideFactor(p.stride) / 1.45 / d) : 0;
    const x = p.x + (goal.x - p.x) * f, z = p.z + (goal.z - p.z) * f;
    send({ t: 'move', x, z, y: S.groundY(x, z), ry: Math.atan2(goal.x - p.x, goal.z - p.z), anim: 'run' });
  }
  function evade() {
    const zone = dangers.find((d) => d.from <= S.t && (d.tele ? teleHits(d.tele, p.x, p.z, 1.5) : dist(p, d) < d.r + 1.5));
    if (!zone) return false;
    if (zone.tele) { const out = teleEscape(zone.tele, p.x, p.z); step({ x: p.x + out.x * 5, z: p.z + out.z * 5 }); return true; }
    const l = dist(p, zone) || 1;
    step({ x: p.x + (p.x - zone.x) / l * 5 + (l < .05 ? 5 : 0), z: p.z + (p.z - zone.z) / l * 5 });
    return true;
  }
  const worth = (i) => (i?.stats?.power || 0) * 2 + (i?.stats?.hp || 0) + (i?.stats?.armor || 0) * 2;
  function dress() { for (const i of [...p.inventory]) if (i.kind === 'gear' && i.lvl <= p.lvl + 1 && worth(i) > worth(p.equipment[i.slot])) send({ t: 'equip', item: i.id }); }
  const near = (r = 45) => S.mobs.filter((m) => m.alive && !m.own && !m.invuln && m.threat.has(p.id) && dist(m, p) < r);
  const drink = () => { const potion = p.potionCd <= S.t && p.inventory.find((i) => i.key === 'potion'); if (potion) { log.drunk++; send({ t: 'use', item: potion.id }); } return !!potion; };
  /** Break off a losing fight: away from the crowd, over ground that will carry us, until nothing follows. */
  function retreat() {
    const foes = near();
    if (!flee && (naive || !foes.length || p.hp > K.flee * p.mhp || drink())) return false;
    if (!flee) { flee = { until: S.t + 25000 }; log.retreats++; }
    if (S.t > flee.until || !foes.length) { flee = null; return false; }
    if (p.hp < .5 * p.mhp) drink();
    const cx = foes.reduce((s, m) => s + m.x, 0) / foes.length, cz = foes.reduce((s, m) => s + m.z, 0) / foes.length;
    const home = Math.atan2(p.x - cx, p.z - cz) + (flee.turn ?? 0), was = { x: p.x, z: p.z };
    step({ x: p.x + Math.sin(home) * 12, z: p.z + Math.cos(home) * 12 });
    log.fighting += 1000 / TICK_HZ;
    if (tick() && dist(was, p) < stride * .3) flee.turn = (flee.turn ?? 0) + .7;
    return true;
  }
  /** Catch breath between fights, as anyone does who means to win the next one. */
  function breathe(share = K.rest) {
    if (naive || near().length) return;
    if (skill) share = Math.min(share, K.rest);
    if (!p.boons?.food) { const kind = ['feast', 'stew', 'roast', 'broth', 'forage-mix'].find((k) => p.wilds?.materials[k]); if (kind && p.combatUntil <= S.t) send({ t: 'wilds', op: 'eat', kind }); }
    for (let i = 0; i < 700 && p.alive && p.hp < share * p.mhp && !near().length; i++) if (!tick()) return;
  }
  /** Keep a caster's distance, circling rather than running so the creature is never led home. */
  function kite(foe) {
    const out = Math.atan2(p.x - foe.x, p.z - foe.z), far = dist(p, foe.home) > 18 && dist({ x: p.x + Math.sin(out), z: p.z + Math.cos(out) }, foe.home) > dist(p, foe.home);
    const a = far ? out + 1.7 : out;
    step({ x: p.x + Math.sin(a) * 5, z: p.z + Math.cos(a) * 5 });
  }
  /** A tear walked into is a tear closed: stay by it until it is done with us. */
  function tear() {
    const r = !naive && S.rifts.list.find((x) => x.state === 'active' && x.participants.has(id) && dist(x, p) < 60);
    if (!r) return false;
    if (fight((m) => m.rift === r.id)) return true;
    if (dist(r, p) > 6) step(r);
    tick();
    return true;
  }
  /** Take what stands by the way, make a kit of it, and sleep before a stand. */
  function forage() {
    if (naive || p.combatUntil > S.t || S.t < (p.wilds?.readyAt ?? 0)) return;
    const node = S.wilds?.nodes.find((n) => n.uses > 0 && ['timber', 'fibre', 'herb'].includes(n.pub.sub) && dist(n, p) < 4);
    if (node) send({ t: 'interact', id: node.id });
    const m = p.wilds.materials;
    if ((m.timber ?? 0) >= 4 && (m.fibre ?? 0) >= 4 && !m['camp-kit']) send({ t: 'wilds', op: 'craft', kind: 'camp-kit', n: 1 });
    if ((m.herb ?? 0) >= 3 && !m['forage-mix']) send({ t: 'wilds', op: 'craft', kind: 'forage-mix', n: 1 });
  }
  function camp() {
    if (naive || p.combatUntil > S.t || near().length || (p.boons?.rested?.until ?? 0) > S.t + 60000) return;
    const bed = () => p.camp?.camps.find((c) => dist(c, p) < 11);
    if (!bed() && p.wilds?.materials['camp-kit']) {
      if (p.camp.camps.length >= 3) return;
      for (let a = 0; a < 6 && !bed(); a++) { send({ t: 'camp', op: 'place', x: p.x + Math.sin(a) * 6, z: p.z + Math.cos(a) * 6, ry: 0 }); tick(); }
    }
    if (bed()) { send({ t: 'camp', op: 'rest', id: bed().id, option: 'brief' }); tick(); }
  }
  /** Spend shards, clear the pack and restock at the door of whichever realm we are in. */
  function shop() {
    if (naive) return;
    if (p.mastery?.shards >= 2) for (const perk of ['vigor', 'edge', 'bulwark', 'hunger', 'riftborn', 'focus', 'sight']) send({ t: 'mastery', op: 'buy', perk });
    const n = S.npcs.find((x) => x.role === 'quartermaster' && dist(x, p) < 60), have = () => p.inventory.find((i) => i.key === 'potion')?.qty ?? 0;
    if (!n || have() >= 5 || p.gold < 100) return;
    if (!run(n, 5)) return;
    dialog(n, 'sell');
    for (let i = 0; i < 12 && have() < 10 && p.gold > 60; i++) dialog(n, 'buy-potion');
  }
  /** One tick of fighting with whatever is hunting us, or with `want`. False when there is nobody to fight. */
  function fight(want) {
    const foes = S.mobs.filter((m) => m.alive && !m.own && !m.invuln && (m.threat.has(p.id) || want?.(m)) && dist(m, p) < 80);
    if (!foes.length) return false;
    if (retreat()) return true;
    const foe = foes.sort((a, b) => dist(a, p) - dist(b, p))[0];
    if (p.hp < K.drink * p.mhp) drink();
    if (!evade()) {
      if (dist(p, foe) > CLASSES[hello.cls].basicRange - .9) step(foe);
      else if (!p.casting) {
        const slot = [1, 2, 3, 4, 5, 0].find((k) => p.cds[k] <= S.t && (k === 0 || p.mp > p.hotbar[k].mana + 5));
        if (slot == null && !naive && ranged && !foe.ranged && dist(p, foe) < 7) kite(foe);
        if (slot != null) { send({ t: 'target', id: foe.id }); send({ t: 'cast', slot, target: foe.id, aim: { x: foe.x, y: foe.y, z: foe.z } }); }
      }
    }
    log.fighting += 1000 / TICK_HZ;
    tick();
    if (!foe.alive) log.kills++;
    return true;
  }
  // Walk around molten channels instead of stopping to recover while still burning.
  function detour(goal) {
    const clear = (a, b) => {
      const steps = Math.ceil(dist(a, b) / 3);
      for (let i = 1; i <= steps; i++) {
        if (lavaAt(a.x + (b.x-a.x)*i/steps, a.z + (b.z-a.z)*i/steps) >= MOLTEN_THRESHOLD) return false;
      }
      return true;
    };
    if (clear(p, goal)) return goal;
    const dx = goal.x - p.x, dz = goal.z - p.z, length = dist(p, goal);
    for (let width = 20; width <= 480; width += 20) {
      for (const t of [.5, .25, .75, 0, 1]) for (const side of [1,-1]) {
        const bend = { x: p.x + t*dx - side*width*dz/length, z: p.z + t*dz + side*width*dx/length };
        if (clear(p, bend) && clear(bend, goal)) return bend;
      }
    }
    return goal;
  }
  function run(goal, radius) {
    let bend = detour(goal);
    const limit = S.t + 900000;
    while (dist(p, goal) > radius) {
      assert.ok(S.t < limit, `Route stalled at ${Math.round(p.x)},${Math.round(p.z)} for ${JSON.stringify(goal)}`);
      // A guardian under the ground cannot be fought, and fight() says so without a tick: waiting on it here stopped the clock for good (tidal-6).
      if (S.mobs.some((m) => m.alive && !m.own && m.threat.has(p.id) && m.state === 'chase' && dist(m, p) < 14) && p.hp > 0 && fight()) continue;
      if (p.hp < .5 * p.mhp && p.lava < MOLTEN_THRESHOLD) breathe();
      if (tear()) continue;
      if (bend !== goal && dist(p, bend) < 2) bend = goal;
      forage(); step(bend);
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
  const npcs = () => S.npcs, roves = (r) => r === 'wayfarer'; // Tarin is in every town: the nearest of him will do
  function dialog(npc, option) {
    send(option ? { t: 'interact', id: npc.id, option } : { t: 'interact', id: npc.id });
    tick();
    return events.find((e) => e.type === 'npc' && e.npc === npc.id);
  }
  function accept(questId) {
    const q = QUEST_BY_ID[questId], realm = q.realm === 'own' ? p.oath : q.realm;
    assert.ok(saga().available.some((x) => x.id === questId), `${questId} is not on offer`);
    const npc = npcs().filter((n) => (roves(q.giver) || n.oath === realm) && n.role === q.giver).sort((a, b) => dist(a, p) - dist(b, p))[0];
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
  function follow(questId, onWait, only) {
    let limit = S.t + 3600000, last = -1;
    const first = saga().active.find((x) => x.id === questId)?.step;
    for (;;) {
      const v = saga(), a = v.active.find((x) => x.id === questId);
      if (only && a?.step !== first) return;
      if (!a) { assert.ok(v.done.includes(questId)); break; }
      assert.ok(S.t < limit, `${questId} step ${a.step} stalled: ${JSON.stringify(a)} ${JSON.stringify({ x: p.x, z: p.z, lvl: p.lvl, deaths: log.deaths })}`);
      doing = a; dress(); shop();
      if (a.kind === 'attest' && a.progress < a.need) { assert.ok(onWait, 'Nobody to settle a realm'); onWait(a); limit = S.t + 3600000; continue; }
      if (!a.waypoint) { tick(); continue; }
      if (a.kind === 'talk' || a.kind === 'choose' || a.kind === 'check' || (a.kind === 'bring' && a.progress >= a.need)) {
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
        } else if (a.kind === 'check') { // wrong first, as a person might be, then right
          const opts = QUEST_BY_ID[questId].steps[a.step].opts, wrong = Object.keys(opts).find((k) => !opts[k].right), right = Object.keys(opts).find((k) => opts[k].right);
          assert.ok(dialog(npc, `sg:${questId}:${wrong}`).options.some((o) => o.id === `sg:${questId}:${right}`), 'a wrong answer is asked again');
          assert.equal(saga().active.find((x) => x.id === questId)?.step, a.step);
          dialog(npc, `sg:${questId}:${right}`);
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
      if (['hold', 'hunt', 'rift'].includes(a.kind) && !near().length && last !== a.step) { last = a.step; breathe(.95); camp(); }
      const mine = (m) => (['hunt', 'hold'].includes(a.kind) ? m.saga?.startsWith(questId) : a.kind === 'rift' ? m.rift : ['kill', 'help', 'bring'].includes(a.kind) && !m.worldBoss && m.role !== 'boss');
      if (p.hp < .6 * p.mhp && !near().length) breathe();
      if (!fight(mine)) tick();
    }
    doing = null;
    log.quests.push(questId);
  }
  return { sim, S, p, id, saga, send, tick, go, fight, dialog, dress, shop, breathe, near, accept, follow, followStep: (q) => follow(q, null, true), log, play(q, onWait) { accept(q); follow(q, onWait); } };
}
