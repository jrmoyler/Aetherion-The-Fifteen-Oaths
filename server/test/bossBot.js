// A scripted hero for boss fights. It plays through the same protocol messages as a client and sees only what a
// client is sent: cast events (telegraphs), boss events, and the public state of the creatures near it.
// Two fixtures a real character would have earned by play: the level the lair is tuned for and the stats that level gives.
import assert from 'node:assert/strict';
import { CLASSES } from '../../shared/oaths.js';
import { TICK_HZ } from '../../shared/protocol.js';
import { createSim } from '../../shared/sim/index.js';
import { createMob } from '../../shared/sim/mobs.js';
import { CREATURE_BY_ID } from '../../shared/creatures.js';
import { computeStats } from '../../shared/sim/items.js';
import { teleOf, teleHits, teleEscape } from '../../shared/sim/moves.js';
import { validate } from '../lib/validate.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Fight the lair boss `bossId` alone. skilled: steps out of telegraphs and answers the signature mechanic;
 * otherwise it only attacks. oath: whose bar it carries (the boss's own by default). support: it also calls on boons and
 * helpers. Returns { won, died, seconds, events (boss ops seen), moves (move ids seen), log }.
 */
export function fightBoss(bossId, { cls = 'sorcerer', skilled = true, seed = 15015, limit = 520, level, oath, support = false } = {}) {
  const sim = createSim({ seed, bots: 0, firstEventMs: 1e9 });
  const S = sim._S;
  let boss = S.mobs.find((m) => m.model === bossId && m.lair);
  if (!boss && CREATURE_BY_ID[bossId]) { // a person of the story has no lair: they stand in for their realm's boss, at its level
    const host = S.mobs.find((m) => m.lair && m.oath === CREATURE_BY_ID[bossId].oath);
    S.despawnMob(host); boss = createMob(S, bossId, host.home.x, host.home.z, host.lvl, { fields: { lair: host.lair } });
  }
  assert.ok(boss, `no lair boss ${bossId}`);
  const id = 'h1';
  sim.addPlayer(id, { name: 'Hero', oath: oath ?? boss.oath, cls });
  const p = S.players.get(id);
  p.lvl = level ?? boss.lvl; computeStats(p); p.hp = p.mhp; p.mp = p.mmp;
  const a0 = Math.atan2(boss.home.x, boss.home.z);
  p.x = boss.x - Math.sin(a0) * 26; p.z = boss.z - Math.cos(a0) * 26; p.y = S.groundY(p.x, p.z); p.hov = 0;
  S.grid.move(p); S.pgrid.move(p); p.budgetT = S.t; p.corrGrace = S.t + 2000;
  // clear the neighbours so the test measures the boss, not its camp-mates
  for (const m of [...S.mobs]) if (m !== boss && m.alive && !m.encounterOwner && dist(m, boss) < 220) S.despawnMob(m);
  const send = (message) => { const clean = validate(message); if (!clean) assert.fail(JSON.stringify(message)); sim.handle(id, clean); };
  const dangers = [], ops = [], moves = new Set(), casts = [], taken = {};
  let lastMove = {}, dodgeAt = 0;
  let recess = false, charge = null, broken = 0, finished = 0; // broken: until when a finisher is open
  const stride = CLASSES[cls].moveSpeed * 1.3 / TICK_HZ;
  const range = CLASSES[cls].basicRange - 0.9;
  const step = (dx, dz) => {
    const l = Math.hypot(dx, dz) || 1, x = p.x + dx / l * stride, z = p.z + dz / l * stride;
    send({ t: 'move', x, z, y: S.groundY(x, z), ry: Math.atan2(dx, dz), anim: 'run' });
  };
  const styles = [], t0 = S.t;
  let record = null;
  let hpSeen = boss.mhp, lowest = 1, floor = 1;
  while (S.t - t0 < limit * 1000) {
    for (const o of sim.tick(1 / TICK_HZ)) {
      const e = o.to === id || o.to === '*' ? o.msg?.e : null;
      if (!e) continue;
      if (e.type === 'boss' && e.id === boss.id) { ops.push(e.op); if (e.op === 'break' || e.op === 'phase') recess = false; }
      if (e.type === 'poise' && e.id === boss.id) broken = e.op === 'broken' ? S.t + e.sec * 1000 : e.op === 'closed' ? 0 : broken;
      if (e.type === 'finisher' && e.op === 'start') finished++;
      if (e.type === 'style') styles.push(e.rank);
      if (e.type === 'record' && e.kind === 'boss') record = e;
      if (e.type === 'interrupt') { for (let i = dangers.length - 1; i >= 0; i--) if (dangers[i].src === e.id && !dangers[i].pool) dangers.splice(i, 1); if (e.id === boss.id) { recess = false; charge = null; } }
      if (e.type === 'hit' && e.dst === id && e.src && (e.src === boss.id || S.ents.get(e.src)?.encounterOwner === boss.id)) { const k = lastMove[e.ability] ?? e.ability; taken[k] = (taken[k] ?? 0) + (e.amount ?? 0); }
      if (e.type !== 'cast' || !e.move) continue;
      lastMove[e.ability] = e.move;
      const mine = e.src === boss.id;
      if (mine) { moves.add(e.move); casts.push(e); if (/^(recess|likenesses)/.test(e.move)) recess = true; }
      // a strike aimed at me paints its arc on the ground too: step out of it
      if (e.strike && e.target === id) { dangers.push({ tele: { shape: 'cone', x: e.strike.x, z: e.strike.z, dx: e.dir.x, dz: e.dir.z, r: e.strike.reach, angle: e.strike.halfAngle }, src: e.src, until: S.t + e.wind * 1000 + 100 }); continue; }
      const tele = teleOf(e);
      if (!tele) continue;
      if (e.follow === id && !e.locked) { if (e.move === 'polarity') charge = S.t + e.wind * 1000; continue; } // it follows me: outrunning it is pointless until it locks
      if (e.breakable && e.shape === 'zone' && tele.r > 20) continue; // a room-wide cast with a break bar: answer it, do not run
      dangers.push({ tele, src: e.src, until: S.t + (e.wind + (e.linger ?? 0)) * 1000 + 100, h: e.h, pool: !!e.linger });
    }
    for (let i = dangers.length - 1; i >= 0; i--) if (dangers[i].until < S.t) dangers.splice(i, 1);
    if (charge && charge < S.t) charge = null;
    if (!p.alive) return { won: false, died: true, seconds: (S.t - t0) / 1000, ops, moves, casts, taken, mhp: p.mhp, lowest, bossHp: floor, finished, styles, record };
    if (!boss.alive) return { won: true, died: false, seconds: (S.t - t0) / 1000, ops, moves, casts, taken, mhp: p.mhp, lowest, bossHp: 0, finished, styles, record };
    lowest = Math.min(lowest, p.hp / p.mhp);
    const potion = p.inventory.find((i) => i.key === 'potion');
    if (p.hp < 0.5 * p.mhp && p.potionCd <= S.t && potion) send({ t: 'use', item: potion.id });
    hpSeen = boss.hp; floor = Math.min(floor, boss.hp / boss.mhp);
    if (skilled) {
      const zone = dangers.find((d) => teleHits(d.tele, p.x, p.z, 1.2));
      if (zone) {
        // the shortest walk that ends outside every painted shape, tried along sixteen bearings (and the shape's own way out)
        if (support && S.t > dodgeAt) { dodgeAt = S.t + 2500; send({ t: 'dodge' }); }
        const inAny = (x, z) => dangers.some((d) => teleHits(d.tele, x, z, 1.2));
        const own = teleEscape(zone.tele, p.x, p.z);
        let best = own, bd = Infinity;
        for (let k = -1; k < 16; k++) {
          const dir = k < 0 ? own : { x: Math.sin(k * Math.PI / 8), z: Math.cos(k * Math.PI / 8) };
          for (let r = 1; r <= 30; r++) if (!inAny(p.x + dir.x * r, p.z + dir.z * r)) { if (r < bd) { bd = r; best = dir; } break; }
        }
        step(best.x, best.z); continue;
      }
      if (charge) { if (dist(p, boss) > 5) { step(boss.x - p.x, boss.z - p.z); continue; } } // carry the charge into the Colossus
    }
    if (skilled && dist(p, boss.home) > 34) { step(boss.home.x - p.x, boss.home.z - p.z); continue; } // stay in its arena: leave and it resets
    if (skilled && broken > S.t) { // its stance is broken: run in and finish it
      const near = dist(p, boss) <= 3 + boss.radius;
      if (near && !p.casting) { send({ t: 'finisher', target: boss.id }); broken = 0; continue; }
      if (!near && dist(p, boss) < (broken - S.t) / 1000 * CLASSES[cls].moveSpeed) { step(boss.x - p.x, boss.z - p.z); continue; }
    }
    // what to hit: the encounter's props and adds first, then the boss (the one that turns to follow me)
    let enemy = boss;
    if (skilled) {
      const near = S.mobs.filter((m) => m.alive && m.encounterOwner === boss.id && dist(m, p) < 60);
      const props = near.filter((m) => m.obj), adds = near.filter((m) => !m.obj && !m.image);
      const twins = near.filter((m) => m.image);
      if (props.length) enemy = props.sort((a, b) => dist(p, a) - dist(p, b))[0];
      else if (twins.length) {
        const facing = (m) => { const l = dist(m, p) || 1; return (Math.sin(m.ry) * (p.x - m.x) + Math.cos(m.ry) * (p.z - m.z)) / l; };
        enemy = [boss, ...twins].sort((a, b) => facing(b) - facing(a))[0];
      } else if (adds.length) enemy = adds.sort((a, b) => dist(p, a) - dist(p, b))[0];
    }
    const d = dist(p, enemy);
    if (d > range) { step(enemy.x - p.x, enemy.z - p.z); continue; }
    if (!p.casting) {
      for (let slot = p.hotbar.length - 1; slot >= 0; slot--) {
        if (p.cds[slot] > S.t || !p.hotbar[slot] || (p.hotbar[slot].mana ?? 0) > p.mp) continue;
        if (!support && (p.hotbar[slot].shape === 'summon' || p.hotbar[slot].shape === 'self')) continue;
        send({ t: 'target', id: enemy.id });
        send({ t: 'cast', slot, target: enemy.id, aim: { x: enemy.x, y: enemy.y, z: enemy.z } });
        break;
      }
    }
  }
  return { won: false, died: false, seconds: limit, ops, moves, casts, taken, mhp: p.mhp, lowest, bossHp: floor, finished, styles, record };
}
