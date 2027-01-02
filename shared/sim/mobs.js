import { OWN_BY_ID, enrol } from '../own-bodies.js';
import { campaignFinished } from './campaign.js';
// Mob creation and AI. What a creature does in a fight comes from data: its archetype's entry in FIGHT
// (shared/creatures.js) or, for bosses, wardens and heralds, a script (bosses.js). This file decides where it
// stands and which move it starts; moves.js telegraphs, times and resolves every move. Also here: flight and
// hover altitude, affixes, leash and reset, respawn, and pets.
import { CREATURE_BY_ID, ROLE_STATS, ARCHETYPES, FIGHT, AFFIX_IDS, PET_MODELS, petModel } from '../creatures.js';
import { OATH_BY_ID } from '../oaths.js';
import { TEAM_MOB, TEAM_PLAYER, dealDamage, isStunned, isRooted, moveMul, clearStatuses, schedule, launchBolt, BOLT_TURN, hostile, applyStatus, hasStatus, heal, HEIGHT_REACH } from './combat.js';
import { SAFE_RADIUS } from './world.js';
import { inScope } from './social.js';
import { clamp, wrapAngle, q2 } from './util.js';
import { startMove, cancelCast, tickCast, spawnAdds, bindMobs } from './moves.js';
import { BOSS_SCRIPTS, bossStart, bossTick, bossReset, bossDown, scriptMoveDone, scriptBroken, soloHealth, phaseFloor, finaleScript, popImage } from './bosses.js';
import { clearPoise } from './prowess.js';
import { slideKnock } from './combat-knock.js';
enrol(CREATURE_BY_ID);

export const RESPAWN_MS = { game: 0, common: 45000, veteran: 75000, elite: 150000, boss: 900000 };
const LEASH = { game: 38, common: 42, veteran: 48, elite: 56, boss: 70 };
/** Metres from its lair a scripted boss will follow a target. */
export const ARENA = 40;
const ECHO_WAIT = 4000, ECHO_EDGE = 15; // ms a story's guardian waits for a hero who was driven this little (m) too far, so the warning can still be acted on
/** A Herald walks a road and has no arena: the fight goes where its hero goes, this far from where it began and with the hero no farther off than this. */
export const ROAD = Object.freeze({ from: 180, target: 70 });
/** Past the opening, creatures use what they know more often: the marks are where the danger is, so there are more of them to read. */
const PRESS = 0.5, PRESS_FROM = 9;
const gapOf = (role, lvl) => GAP[role] * (role !== 'boss' && role !== 'game' && lvl >= PRESS_FROM ? PRESS : 1);
/** Seconds between one special move and the next: a pack of commons must not bury a hero in paint. */
const GAP = { game: 8, common: 7, veteran: 4.5, elite: 2.8, boss: 2.4 };
export const ECHO_HP = 0.72;
const RANK = { game: 0, common: 0, veteran: 1, elite: 2, boss: 3 };

export const mobHp = (lvl, role) => Math.round((70 + 26 * lvl + 1.2 * lvl * lvl) * ROLE_STATS[role].hpMul);
export const mobDmg = (lvl, role) => (5 + 2.3 * lvl) * ROLE_STATS[role].dmgMul;

/** The story's breach champion always opens with this: a slow, wide, walk-out-of-it circle. */
const STORY_SLAM = { id: 'slam', as: 'slam', label: 'Ground Slam', shape: 'circle', at: 'target', r: 5, wind: 1.8, cd: 5.4, dmg: 2.2, range: [0, 22] };

/** One affix for veterans (one in three) and elites of level five and up, fixed by where the creature lives. */
export function affixFor(role, lvl, x, z) {
  if ((role !== 'veteran' && role !== 'elite') || lvl < 5) return null;
  const h = (Math.imul(Math.round(x * 7) | 0, 73856093) ^ Math.imul(Math.round(z * 7) | 0, 19349663)) >>> 0;
  if (role === 'veteran' && h % 3 !== 0) return null;
  return [AFFIX_IDS[(h >>> 8) % AFFIX_IDS.length]];
}

/**
 * extra: { role, scale, name, hpMul, fields, script (a boss script to run), afx (affix ids), plain (no affix) }.
 */
export function createMob(S, defId, x, z, lvl, extra = {}) {
  const own = OWN_BY_ID[defId], def = own ? { ...own, id: own.of } : CREATURE_BY_ID[defId]; // a changed animal counts as the kind whose place it took
  const arch = own ? { ...ARCHETYPES[def.archetype], height: own.tall } : ARCHETYPES[def.archetype];
  const fight = FIGHT[def.archetype];
  const role = extra.role ?? def.role;
  const scale = (def.scale ?? 1) * (extra.scale ?? 1);
  const hover = fight.hover ?? 0;
  const m = {
    id: S.nextId('m'), k: 'm', team: TEAM_MOB, name: extra.name ?? def.name, oath: def.oath, cls: null, model: defId,
    def, role, lvl, element: OATH_BY_ID[def.oath].element,
    x, y: S.groundY(x, z) + hover, z, ry: S.rng() * Math.PI * 2, anim: 'idle',
    hp: 0, mhp: 0, alive: true, st: [], fxVer: 0, tgt: null,
    radius: 0.5 + arch.height * 0.25 * scale, headY: arch.height * scale,
    speed: arch.speed * 0.82, ranged: fight.basic.shape === 'bolt',
    home: { x, z }, state: 'idle', threat: new Map(), credit: new Map(),
    nextThink: S.t + S.rng() * 1000, nextWander: S.t + 2000 + S.rng() * 6000, wander: null,
    casting: null, castSeq: 0, cds: {}, gcd: 0, strikeUntil: 0, awake: false, awakeCheck: 0,
    fight, basic: fight.basic, moves: [], alt: hover, altGoal: hover, fl: null,
    armor: Math.round(3 + lvl * 2 * (role === 'boss' ? 1.4 : role === 'elite' ? 1.2 : 1)), pow: 1,
    phase: 0, respawnMs: RESPAWN_MS[role], leash: LEASH[role], combatUntil: 0, stunImmune: 0,
    lastMove: null, used: null, poise: null,
    onDeath,
    ...extra.fields,
  };
  m.mhp = m.hp = mobHp(lvl, role) * (extra.hpMul ?? 1);
  m.speed0 = m.speed;
  const story = m.camp?.storyEncounter;
  const canon = extra.script ?? (role === 'boss' ? BOSS_SCRIPTS[def.id] : null), script = canon && m.finale ? finaleScript(canon) : canon;
  if (script) {
    m.script = script; m.bs = null; m.basic = script.basic ?? fight.basic;
    if (script.phases.length > 1) m.phaseFloor = phaseFloor;
    m.onMoveDone = scriptMoveDone; m.onBroken = scriptBroken; m.air = false;
    soloHealth(m);
    if (m.echo) m.mhp = m.hp = Math.round(m.mhp * ECHO_HP); // an echo runs the whole script, so it carries less health than the old one-trick echo
  } else if (story === 'ambush') {
    m.basic = { ...fight.basic, wind: Math.max(0.8, fight.basic.wind), cd: 2.3 }; m.noFly = true; // the first fight: basics only, slowly
  } else if (story === 'breach') {
    m.moves = [STORY_SLAM, ...fight.moves.filter((mv) => mv.story)]; m.noFly = true;
  } else {
    m.moves = own ? own.moves : fight.moves.filter((mv) => RANK[mv.min ?? 'common'] <= RANK[role]);
  }
  if (m.storyMember != null) m.noFly = true; // the story's own fights stay on the ground
  if (fight.fly || fight.rise) m.air = false;
  const afx = extra.afx ?? (extra.plain || story || script || m.temp ? null : affixFor(role, lvl, x, z));
  const pub = {};
  if (extra.scale && extra.scale !== 1) pub.sc = q2(extra.scale);
  if (afx?.length) {
    m.afx = afx; pub.afx = afx;
    if (afx.includes('hasted')) { m.speed0 = m.speed *= 1.2; m.cdMul = 0.8; }
  }
  if (pub.sc || pub.afx) m.pub = { ...m.pub, ...pub };
  if (fight.guard || afx?.includes('linked') || script || m.image) m.mitigate = mitigate;
  S.addEnt(m);
  S.mobs.push(m);
  return m;
}

/** Damage multiplier for what a creature shrugs off: an armoured front, a link, a boss ward, a mirror image. */
function mitigate(S, src, m, opts) {
  if (m.image) { m.popped = true; return 0.01; }
  let mul = 1;
  const g = m.fight.guard;
  if (g && !m.script && m.storyMember == null && !opts?.dot && !(m.ventUntil > S.t) && !isStunned(m)) {
    const a = Math.abs(wrapAngle(Math.atan2(src.x - m.x, src.z - m.z) - m.ry));
    if (a <= g.arc) mul *= g.mul;
  }
  if (m.bs && m.bs.guard < 1) mul *= m.bs.guard;
  else if (m.bs?.turnUntil > S.t) mul *= 0.12;
  if (m.link) { const o = S.ents.get(m.link); if (o?.alive && (o.x - m.x) ** 2 + (o.z - m.z) ** 2 < 196) mul *= 0.5; }
  return mul;
}

function onDeath(S, m) {
  m.castSeq++; m.dash = null;
  if (m.script) { bossDown(S, m); for (const add of [...S.mobs]) if (add.encounterOwner === m.id && add.alive) S.despawnMob(add); }
  if (m.afx?.includes('volatile')) {
    const r = 4.5, wind = 1.2;
    S.ev({ type: 'cast', src: m.id, ability: 'mob/nova', move: 'volatile-burst', as: 'nova', label: 'Volatile Burst', wind, slot: -1, castTime: wind, aim: { x: q2(m.x), y: q2(m.y), z: q2(m.z) }, dir: { x: 0, z: 1 }, radius: r, shape: 'zone', element: m.element, telegraph: true }, m.x, m.z);
    schedule(S, wind, { kind: 'area', world: true, src: null, x: m.x, z: m.z, r, amount: mobDmg(m.lvl, m.role) * 1.5, element: m.element, ability: 'mob/nova', max: 16, opts: {} });
  }
}

export function moveToward(S, m, tx, tz, speed, dt, stopAt = 0) {
  const dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz);
  if (d <= stopAt + 0.01) return d;
  const step = Math.min(d - stopAt, speed * moveMul(m) * dt);
  if (step <= 0) return d;
  m.x += (dx / d) * step; m.z += (dz / d) * step;
  m.ry = Math.atan2(dx, dz);
  if (m.state === 'idle' || (S.tickN + m.idn) % 2 === 0) m.y = S.groundY(m.x, m.z) + (m.alt || 0);
  S.grid.move(m);
  return d - step;
}

function face(m, t) { m.ry = Math.atan2(t.x - m.x, t.z - m.z); }
/** Turn toward t at `rate` rad/s. Returns how far off it still is. */
function turnToward(m, t, rate, dt) {
  const off = wrapAngle(Math.atan2(t.x - m.x, t.z - m.z) - m.ry);
  const step = clamp(off, -rate * dt, rate * dt);
  m.ry = wrapAngle(m.ry + step);
  return Math.abs(off - step);
}

/** Forget the fight: nothing pending lands, altitude and affix state go back to rest. */
function calm(S, m) {
  if (m.casting && !m.casting.done) cancelCast(S, m, 'reset'); else { m.castSeq++; m.casting = null; m.dash = null; }
  if (m.script) bossReset(S, m);
  if (m.poise) clearPoise(S, m);
  m.lastMove = null; m.used = null; m.knock = null; m.farAt = 0;
  m.cds = {}; m.gcd = 0; m.strikeUntil = 0; m.counterOpening = null;
  m.fl = null; m.fallen = false; m.altGoal = m.fight.hover ?? 0;
  m.sub = false; m.frenzy = false; m.speed = m.speed0; m.vent = 0; m.ventUntil = 0; m.wardAt = 0; m.dmgMul = 1;
  if (m.link) { m.link = null; }
}

export function resetMob(S, m) {
  calm(S, m);
  m.state = 'return'; m.tgt = null;
  for (const add of [...S.mobs]) if (add.encounterOwner === m.id) S.despawnMob(add);
  m.threat.clear(); m.credit.clear();
  m.invuln = !m.camp?.storyEncounter; clearStatuses(m);
}

/** A foe of the opening story is a new hero's first long fight, often fought walking backwards. It follows them this far
 * from its post, gives up only on a hero who is really gone, can be struck on its way back, and keeps its wounds for a while. */
const OPENING = { from: 110, target: 50, mend: 20000 }; // m, m, ms

function wake(S, m, ms) {
  m.state = 'chase';
  m.gcd = S.t + (m.camp?.storyEncounter === 'breach' ? 1000 : ms);
  m.cds[m.basic.id] = S.t + 400;
  if (m.afx) {
    if (m.afx.includes('shielded')) raiseWard(S, m);
    if (m.afx.includes('linked') && !m.link) {
      let best = null, bd = 196;
      S.grid.forEachNear(m.x, m.z, 14, (e) => {
        if (e === m || e.k !== 'm' || !e.alive || e.team !== TEAM_MOB || e.inert || e.own) return;
        const d = (e.x - m.x) ** 2 + (e.z - m.z) ** 2; if (d < bd) { bd = d; best = e; }
      });
      if (best) { m.link = best.id; S.ev({ type: 'affix', id: m.id, afx: 'linked', link: best.id }, m.x, m.z); }
    }
  }
}
function raiseWard(S, m) {
  applyStatus(S, m, 'shield', 3600, 0, m);
  const sh = hasStatus(m, 'shield'); if (sh) sh.pool = Math.round(m.mhp * 0.2);
  m.wardAt = 0;
}

export function engage(S, m, target) {
  if ((m.state === 'return' && !m.camp?.storyEncounter) || !m.alive) return;
  if (!m.threat.has(target.id)) m.threat.set(target.id, 1);
  if (m.inert) return;
  if (m.state !== 'chase') wake(S, m, 3000 + S.rng() * 2500);
  // social aggro: camp mates join
  if (m.camp) for (const o of m.camp.mobs) if (o !== m && o.alive && o.state === 'idle' && !o.inert) { o.threat.set(target.id, 1); wake(S, o, 4000 + (o.idn % 5) * 600); }
}

function topThreat(S, m) {
  let best = null, bv = -1;
  for (const [id, v] of m.threat) {
    const e = S.ents.get(id);
    if (!e || !e.alive || (m.scope && !inScope(m.scope, e))) { m.threat.delete(id); continue; }
    if (v > bv) { bv = v; best = e; }
  }
  return best;
}

function inSanctuary(S, e) {
  if (e.coach?.on) return true; // a passenger has no hands free: beasts leave the public cars, boats and lifts alone (coach.js)
  for (const s of S.sanctuaries) if ((s.center[0] - e.x) ** 2 + (s.center[1] - e.z) ** 2 < (SAFE_RADIUS - 10) ** 2) return true;
  return false;
}

// ------------------------------------------------------------------------------------------------ altitude
function stepAlt(S, m, dt) {
  const up = m.altGoal > m.alt;
  const rate = up ? m.fight.fly?.climb ?? 5 : m.fallen ? 18 : 7;
  m.alt = up ? Math.min(m.altGoal, m.alt + rate * dt) : Math.max(m.altGoal, m.alt - rate * dt);
  m.y = S.groundY(m.x, m.z) + m.alt;
  m.air = m.alt > HEIGHT_REACH;
  if (m.fallen && m.alt === m.altGoal) {
    // Knocked out of the sky: it hits the ground hard.
    m.fallen = false;
    S.ev({ type: 'fall', id: m.id }, m.x, m.z);
    dealDamage(S, null, m, m.mhp * (m.script ? 0.03 : 0.1), 'earth', 'mob/fall', { dot: true, raw: true });
  }
}
function knockDown(S, m, sec) {
  const hover = m.fight.hover ?? 0;
  if (m.alt <= hover + 0.5) return;
  m.altGoal = hover; m.fallen = true;
  if (m.bs) m.bs.aloft = false;
  if (m.fl === 'air') { m.fl = 'ground'; m.flAt = S.t + (sec + (m.fight.fly?.ground ?? 4)) * 1000; }
}

/** Archetype fliers: ground -> air (circle, breathe) -> dive -> ground. Returns 0 on the ground, 1 when it acted, 2 aloft. */
function flightTick(S, m, t, d, dt) {
  const f = m.fight.fly;
  if (!m.fl) { m.fl = 'ground'; m.flAt = S.t + 2500; }
  if (m.fl === 'ground') {
    if (S.t < m.flAt || isRooted(m)) return 0;
    m.fl = 'air'; m.altGoal = f.alt; m.flAt = S.t + f.air * 1000;
  }
  if (S.t >= m.flAt && m.alt >= f.alt - 0.5 && d < 28) {
    const dive = m.fight.moves.find((mv) => mv.air === 'dive');
    face(m, t);
    startMove(S, m, dive, t);
    return 1;
  }
  // circle the target
  const a = Math.atan2(m.x - t.x, m.z - t.z) + (m.idn % 2 ? 0.5 : -0.5);
  moveToward(S, m, t.x + Math.sin(a) * f.orbit, t.z + Math.cos(a) * f.orbit, m.speed * 1.15, dt);
  m.anim = 'run';
  return 2;
}

// ------------------------------------------------------------------------------------------------ choosing
/** A guardian calls for nobody while this many of its helpers (per hero in the fight) still stand: a slow fight stays a fight. */
export const BROOD = 3;
const crowded = (S, m) => S.mobs.filter((x) => x.alive && !x.obj && x.encounterOwner === m.id).length >= BROOD * (m.bs.n ?? 1);

function pickMove(S, m, d) {
  const aloft = m.alt > (m.fight.hover ?? 0) + 1.5, used = (m.used ??= {});
  let a = null, b = null, again = null; // the two ready moves unused for longest, and the last one again
  for (const mv of m.moves) {
    if ((m.cds[mv.id] ?? 0) > S.t || mv.air === 'dive') continue;
    if (aloft ? !mv.air : mv.air === 'only') continue;
    if (mv.range && (d < mv.range[0] || d > mv.range[1])) continue;
    if (m.bs && (mv.op === 'takeoff' || mv.summon?.persist) && (m.bs.aloft || m.bs.obj)) continue;
    if (m.bs && mv.summon && crowded(S, m)) continue;
    if (mv.id === m.script?.signature) { a = mv; b = null; break; }
    if (mv.id === m.lastMove) { again = mv; continue; }
    const at = used[mv.id] ?? -1;
    if (!a || at < (used[a.id] ?? -1)) { b = a; a = mv; } else if (!b || at < (used[b.id] ?? -1)) b = mv;
  }
  // The signature comes when it is ready. Otherwise nothing repeats while something else will do, and a scripted
  // creature picks between two, so no fight is a fixed loop.
  const mv = m.script && b && S.rng() < 0.4 ? b : a ?? again;
  if (mv) { m.lastMove = mv.id; used[mv.id] = S.t; }
  return mv;
}

function basicRange(m, t) {
  const b = m.basic;
  if (b.shape === 'bolt') return b.ranged ?? 15;
  if (b.shape === 'line') return b.len - 1.2;
  return 1.4 + m.radius + (t.radius ?? 0.5);
}

function tryBasic(S, m, t) {
  const b = m.basic;
  if ((m.cds[b.id] ?? 0) > S.t) { if (m.anim === 'run') m.anim = 'idle'; return false; }
  if (b.shape === 'strike' && m.fight.pack) {
    // a second jaw on the same throat bites harder
    let mate = false;
    S.grid.forEachNear(t.x, t.z, 5, (e) => { if (e !== m && e.alive && e.k === 'm' && e.tgt === t.id && e.def?.archetype === m.def.archetype) mate = true; });
    m.dmgMul = mate ? m.fight.pack : 1;
  }
  startMove(S, m, b, t);
  const v = m.fight.vent;
  if (v && !m.script && ++m.vent >= v.after) {
    // Overheated: it stops to vent, armour open.
    m.vent = 0; m.ventUntil = S.t + (b.wind + v.sec) * 1000;
    schedule(S, b.wind + 0.05, { kind: 'call', fn: ventNow, src: m.id, team: TEAM_MOB, seq: m.castSeq });
  }
  if (m.fight.style === 'skirmish') m.backUntil = S.t + (b.wind + 1.3) * 1000;
  return true;
}
function ventNow(S, m, it) {
  if (!m || it.seq !== m.castSeq) return;
  const v = m.fight.vent;
  applyStatus(S, m, 'expose', v.sec, v.mag, null);
  m.strikeUntil = S.t + v.sec * 1000;
  S.ev({ type: 'cast', src: m.id, ability: 'mob/roar', move: 'vent', as: 'roar', wind: 0, slot: -1, castTime: 0, aim: { x: q2(m.x), y: q2(m.y), z: q2(m.z) }, dir: { x: 0, z: 1 }, element: m.element, sec: v.sec }, m.x, m.z);
}

/** Where the archetype wants to stand, and its basic attack when it gets there. */
function position(S, m, t, d, dt) {
  const f = m.fight, range = basicRange(m, t);
  const style = m.script && m.script.flight === 'script' ? 'melee' : f.style;
  if (m.alt > (f.hover ?? 0) + 1.5) {
    // aloft (a scripted boss): drift after its target, keep facing it
    if (d > 13) { moveToward(S, m, t.x, t.z, m.speed * 0.8, dt, 10); m.anim = 'run'; } else { face(m, t); m.anim = 'idle'; }
    if (m.basic.shape === 'bolt' && d <= range) tryBasic(S, m, t);
    return;
  }
  switch (style) {
    case 'kite': case 'orbit': case 'reach': {
      const [lo, hi] = f.band;
      if (f.rise && !m.noFly) m.altGoal = (m.cds[m.basic.id] ?? 0) - S.t < 1100 ? f.rise : f.hover;
      if (d > Math.min(hi, range)) { moveToward(S, m, t.x, t.z, m.speed, dt, lo + 1); m.anim = 'run'; return; }
      if (d < lo && !(m.backOff > S.t) && S.t >= (m.backCd ?? 0)) { m.backOff = S.t + 1400; m.backCd = S.t + 5000; }
      if (m.backOff > S.t && d < hi - 1) {
        // gives ground, but only in bursts: a hero who commits can catch it
        moveToward(S, m, m.x + (m.x - t.x), m.z + (m.z - t.z), m.speed * 0.75, dt);
        m.anim = 'run';
        return;
      }
      if (style === 'orbit' && (m.cds[m.basic.id] ?? 0) - S.t > 1200) {
        const a = Math.atan2(m.x - t.x, m.z - t.z) + (m.idn % 2 ? 0.4 : -0.4);
        moveToward(S, m, t.x + Math.sin(a) * d, t.z + Math.cos(a) * d, m.speed * 0.5, dt);
        m.anim = 'walk';
        return;
      }
      face(m, t);
      if (!f.rise || m.noFly || m.alt >= f.rise - 0.3 || (m.cds[m.basic.id] ?? 0) > S.t) tryBasic(S, m, t);
      return;
    }
    case 'slow': {
      if (d > range) { moveToward(S, m, t.x, t.z, m.speed, dt, range * 0.8); m.anim = 'run'; return; }
      if (turnToward(m, t, f.turn, dt) < 0.45) tryBasic(S, m, t); else m.anim = 'walk';
      return;
    }
    case 'charger': {
      // It backs off to make room, then charges: the wind-up is the warning.
      const rush = m.moves.find((mv) => mv.rush);
      if (rush && (m.cds[rush.id] ?? 0) <= S.t + 600 && d < rush.range[0] + 1 && !isRooted(m)) {
        moveToward(S, m, m.x + (m.x - t.x), m.z + (m.z - t.z), m.speed, dt); face(m, t); m.anim = 'run';
        m.gcd = Math.min(m.gcd, S.t + 400);
        return;
      }
      break;
    }
    case 'skirmish': {
      if (m.backUntil > S.t && d < 7) { moveToward(S, m, m.x + (m.x - t.x), m.z + (m.z - t.z), m.speed, dt); m.anim = 'run'; return; }
      break;
    }
    case 'flank': {
      // The lowest-numbered hound on a target holds its eye; the others come round behind.
      if (d > range && d < 14) {
        let lead = null;
        S.grid.forEachNear(t.x, t.z, 12, (e) => { if (e.alive && e.k === 'm' && e.tgt === t.id && e.def?.archetype === m.def.archetype && (!lead || e.idn < lead.idn)) lead = e; });
        if (lead && lead !== m) {
          const a = Math.atan2(t.x - lead.x, t.z - lead.z) + (m.idn % 2 ? 0.5 : -0.5);
          const gx = t.x + Math.sin(a) * range * 0.8, gz = t.z + Math.cos(a) * range * 0.8;
          if ((gx - m.x) ** 2 + (gz - m.z) ** 2 > 1.5) { moveToward(S, m, gx, gz, m.speed * 1.1, dt); m.anim = 'run'; return; }
        }
      }
      break;
    }
  }
  if (d > range) { moveToward(S, m, t.x, t.z, m.speed, dt, range * 0.8); m.anim = 'run'; }
  else { face(m, t); tryBasic(S, m, t); }
}

function affixTick(S, m) {
  if (m.afx.includes('frenzied') && !m.frenzy && m.hp < m.mhp / 3) {
    m.frenzy = true; m.pow *= 1.33; m.speed = m.speed0 * 1.15;
    S.ev({ type: 'affix', id: m.id, afx: 'frenzied' }, m.x, m.z);
  }
  if (m.afx.includes('shielded') && !hasStatus(m, 'shield')) {
    if (!m.wardAt) m.wardAt = S.t + 12000;
    else if (S.t >= m.wardAt) raiseWard(S, m);
  }
}

const isSettled = (S, m) => OWN_BY_ID[m.model]?.beastly && S.beasts?.realms[m.def.oath]?.h.rest > 0;
/** A prop an encounter put down (wardstone, pod, egg sac, anchor, mirror image): it stands, and may run out. */
function thinkProp(S, m) {
  if (m.popped) { popImage(S, m); return; }
  if (!m.expireAt || S.t < m.expireAt) return;
  const owner = S.ents.get(m.encounterOwner), ex = m.expire;
  m.expired = true;
  if (owner?.alive && ex) {
    if (ex.heal) heal(S, owner, owner, owner.mhp * ex.heal);
    if (ex.spawn) spawnAdds(S, owner, { ...ex.spawn, x: m.x, z: m.z });
    S.ev({ type: 'cast', src: m.id, ability: 'mob/summon', move: `${m.obj}-bloom`, as: 'summon', wind: 0, slot: -1, castTime: 0, aim: { x: q2(m.x), y: q2(m.y), z: q2(m.z) }, dir: { x: 0, z: 1 }, element: m.element }, m.x, m.z);
  }
  S.despawnMob(m);
}

export function thinkMob(S, m, dt) {
  if (!m.alive) {
    if (m.respawnAt && S.t >= m.respawnAt) { calm(S, m); m.alt = m.altGoal; if (m.air) m.air = false; S.respawnMob(m); m.y += m.alt; }
    return;
  }
  if (m.own) return thinkPet(S, m, dt);
  if (m.inert) return thinkProp(S, m);
  if (m.knock) slideKnock(S, m, dt);
  if (m.wild && m.wild(S, m, dt)) return; // game animals (wilds.js) graze and flee; a provoked one fights with the AI below
  if (m.state === 'idle') {
    if (m.mendAt && S.t >= m.mendAt) { m.mendAt = 0; m.hp = m.mhp; }
    if (S.t >= m.awakeCheck) {
      m.awakeCheck = S.t + 1000;
      m.awake = S.pgrid.any(m.x, m.z, 170);
      if (!m.awake && m.anim !== 'idle') m.anim = 'idle';
    }
    if (!m.awake && !m.roam) return;
    // idle AI (wander + aggro scan) runs at 5 Hz, staggered across mobs; combat AI runs every tick
    if ((S.tickN + m.idn) % 4 !== 0) return;
    dt *= 4;
  }
  if (m.alt !== m.altGoal && !m.casting?.glide) stepAlt(S, m, dt);
  if (isStunned(m)) {
    if (m.casting && !m.casting.done) cancelCast(S, m, 'stunned');
    knockDown(S, m, 0);
    m.anim = 'hit';
    return;
  }

  switch (m.state) {
    case 'idle': {
      const tutorialAmbush = m.camp?.storyEncounter === 'ambush';
      if (m.roam) { roam(S, m, dt); }
      else if (S.t >= m.nextWander) {
        m.nextWander = S.t + 4000 + S.rng() * 8000;
        const a = S.rng() * Math.PI * 2, r = S.rng() * 9;
        m.wander = { x: m.home.x + Math.cos(a) * r, z: m.home.z + Math.sin(a) * r };
      }
      if (m.wander && !m.roam) {
        const left = moveToward(S, m, m.wander.x, m.wander.z, m.speed * 0.3, dt);
        m.anim = left > 0.2 ? 'walk' : 'idle';
        if (left <= 0.2) m.wander = null;
      }
      if (S.t >= m.nextThink) {
        m.nextThink = S.t + 450 + S.rng() * 150;
        // Give the first fight a readable approach. Damage still engages the pair normally.
        // A changed animal picks no fight while its country has lately been mended; struck, or called by its pack, it still fights.
        if (isSettled(S, m)) break;
        const ar = tutorialAmbush ? 5 : m.led ? 9 : ROLE_STATS[m.role].aggro; // led: a guardian being turned aside (divert.js)
        let best = null, bd = Infinity;
        S.pgrid.forEachNear(m.x, m.z, ar + 4, (p) => {
          if (!p.alive || p.invis || (m.scope && !inScope(m.scope, p))) return;
          // The story sends a level-4 hero through country whose camps reach level 16, and a level-22 Herald can walk
          // the same road. Nothing that far above them looks up until they attack it or finish the story.
          // Nor does a passing pack join a story fight already under way: that fight is measured for the hero alone.
          const ambient = !m.camp?.storyEncounter && !m.saga && !m.rift && m.encounterOwner == null;
          if (ambient && (p.storyFightUntil > S.t || (p.campaignStep != null && !campaignFinished(p) && m.lvl > p.lvl + 6))) return;
          // much stronger players are ignored at range
          const r = p.lvl > m.lvl + 6 ? ar * 0.4 : ar;
          const d = (p.x - m.x) ** 2 + (p.z - m.z) ** 2;
          if (d < r * r && d < bd && Math.abs(p.y - m.y) < 14) { bd = d; best = p; }
        });
        if (best && !inSanctuary(S, best)) engage(S, m, best);
      }
      break;
    }
    case 'chase': {
      const t = topThreat(S, m);
      const hd = Math.hypot(m.x - m.home.x, m.z - m.home.z);
      // A lair boss, or its echo in a story, holds its arena instead of being walked off it: it resets only when its
      // target leaves, never for where its own moves (or a hero stepping out of them) carried it.
      const arena = m.script && (m.lair || m.echo);
      // An echo's hero may be driven a long way by its marks: staying near the echo itself also counts, out to twice the arena.
      const out = arena && t ? Math.hypot(t.x - m.home.x, t.z - m.home.z) : 0, off = t ? Math.hypot(t.x - m.x, t.z - m.z) : 0;
      const past = out - (ARENA + 35), drift = m.echo && past > 0 ? Math.max(off - 45, past - (ARENA + 35)) : past;
      if (arena && t?.k === 'p' && drift > -14 && !(m.warnedAt > S.t - 9000)) { m.warnedAt = S.t; S.sysTo(t, `${m.name} will not follow much farther. Go back, or the fight starts over.`); }
      // A Herald used to be tied to the spot on the road where it was struck, and turned its back on a fight that had drifted.
      if (!m.echo || !(drift > 0)) m.farAt = 0; else m.farAt ||= S.t;
      const far = arena ? drift > 0 && (!m.echo || drift > ECHO_EDGE || S.t - m.farAt >= ECHO_WAIT) : m.camp?.storyEncounter ? hd > OPENING.from || off > OPENING.target : m.roam ? hd > ROAD.from || off > ROAD.target : hd > m.leash || off > m.leash + 30;
      if (m.roam && t?.k === 'p' && (hd > ROAD.from - 25 || off > ROAD.target - 18) && !(m.warnedAt > S.t - 9000)) { m.warnedAt = S.t; S.sysTo(t, `${m.name} is turning back to its road. Stay close, or the fight starts over.`); }
      if (m.camp?.storyEncounter && t?.k === 'p' && !far && (hd > OPENING.from - 20 || off > OPENING.target - 12) && !(m.warnedAt > S.t - 9000)) { m.warnedAt = S.t; S.sysTo(t, `${m.name} is losing interest. Stay close to finish it.`); }
      const safe = t?.k === 'p' && inSanctuary(S, t);
      if (!t || far || safe) {
        // A guardian that gives up says so: its back, its mending and your blows doing nothing all have one reason.
        if (t?.k === 'p' && m.script) S.sysTo(t, `${m.name} breaks off${safe ? ' at the edge of the sanctuary' : ''}. It cannot be hurt until it has gone back.`);
        resetMob(S, m); break;
      }
      m.tgt = t.id;
      if (t.k === 'p' && m.camp?.storyEncounter) t.storyFightUntil = S.t + 2000;
      if (m.script) {
        if (!m.bs) { bossStart(S, m, t); break; }
        bossTick(S, m);
      }
      if (m.casting) { tickCast(S, m, dt); if (m.casting) break; }
      if (m.strikeUntil > S.t) { if (m.anim === 'run' || m.anim === 'attack' || m.anim === 'cast') m.anim = 'idle'; break; }
      if (m.afx) affixTick(S, m);
      const d = Math.hypot(t.x - m.x, t.z - m.z);
      if (m.bs?.forced.length) {
        const mv = m.bs.forced.shift();
        if (!mv.keepFacing) face(m, t);
        startMove(S, m, mv, t);
        m.gcd = Math.max(m.gcd, S.t + (mv.wind + (m.script.gap ?? 1.6)) * 1000);
        break;
      }
      let fl = 0;
      if (m.fight.fly && !m.noFly && m.script?.flight !== 'script') { fl = flightTick(S, m, t, d, dt); if (fl === 1) break; }
      if (S.t >= m.gcd) {
        const mv = pickMove(S, m, d);
        if (mv) {
          face(m, t);
          startMove(S, m, mv, t);
          m.gcd = S.t + (mv.wind + ((mv.repeat ?? 1) - 1) * (mv.every ?? 0) + (m.script?.gap ?? (gapOf(m.role, m.lvl) || 3))) * 1000 + S.rng() * 500;
          break;
        }
      }
      if (arena && hd > ARENA && (t.x - m.home.x) ** 2 + (t.z - m.home.z) ** 2 > hd * hd && d > 4) {
        // at the edge of its arena: it will not follow further, but everything with reach still answers
        face(m, t); if (m.anim === 'run') m.anim = 'idle';
        if (d <= basicRange(m, t)) tryBasic(S, m, t);
        break;
      }
      if (fl !== 2) position(S, m, t, d, dt);
      break;
    }
    case 'return': {
      const left = moveToward(S, m, m.home.x, m.home.z, m.speed * 1.4, dt);
      m.anim = 'run';
      if (left < 1) {
        m.state = 'idle'; m.invuln = false; m.anim = 'idle'; m.phase = 0; m.pow = 1;
        if (m.camp?.storyEncounter && m.hp < m.mhp) m.mendAt = S.t + OPENING.mend; else m.hp = m.mhp;
        m.y = S.groundY(m.x, m.z) + (m.alt || 0);
        if (m.temp) S.despawnMob(m);
      }
      break;
    }
  }
}

/** Roaming world boss: walks back and forth along a road path when not fighting. */
function roam(S, m, dt) {
  const r = m.roam;
  const tgt = r.path[r.i];
  const left = moveToward(S, m, tgt.x, tgt.z, m.speed * 0.35, dt);
  m.anim = 'walk';
  m.home.x = m.x; m.home.z = m.z; // leash follows the roam path
  if (left < 2) r.i = (r.i + 1) % r.path.length;
}

// ---------- pets ----------
/**
 * Summon a companion for `owner`. Its body is a creature the client can draw (petModel in shared/creatures.js);
 * `pub.ab` names the ability or weapon that called it. opts: { model: creature id, scale, life (s) }.
 */
export function spawnPet(S, owner, ab, dir, opts = {}) {
  owner.pets = (owner.pets || []).filter((p) => p.alive && S.ents.has(p.id));
  if (owner.pets.length >= 2) S.despawnMob(owner.pets.shift());
  const x = owner.x + dir.x * 2, z = owner.z + dir.z * 2;
  // A summoning ability gets a creature body. Anything else (a deployed weapon helper, armory.js) keeps its own id as its model.
  const mapped = opts.model || ab.shape === 'summon' || PET_MODELS[ab.id];
  const [body, sc] = opts.model ? [opts.model, opts.scale ?? 0.7] : mapped ? petModel(ab, owner.oath) : [null, 1];
  const def = body ? CREATURE_BY_ID[body] : undefined, fight = def ? FIGHT[def.archetype] : undefined;
  const alt = fight?.hover ?? 0;
  const pet = {
    id: S.nextId('pet'), k: 'm', team: TEAM_PLAYER, own: owner.id, ownerEnt: owner, name: `${owner.name}'s ${ab.name}`, oath: owner.oath, cls: null,
    model: def?.id ?? ab.id, ...(def && { def, fight, pub: { sc: opts.scale ?? sc, ab: ab.id } }), ab: ab.id, role: 'pet', lvl: owner.lvl, element: ab.element ?? owner.element,
    x, y: S.groundY(x, z) + alt, z, alt, altGoal: alt, ry: owner.ry, anim: 'idle', hp: 0, mhp: 0, alive: true, st: [], fxVer: 0, tgt: null,
    radius: 0.6, headY: 1.2, speed: 8.5, armor: owner.stats.armor, pow: owner.stats.power,
    dmg: Math.max(4, ab.damage * 0.35), atkReady: S.t + 500, expires: S.t + (opts.life ?? 25) * 1000, combatUntil: 0, stunImmune: 0, threat: new Map(), credit: new Map(),
  };
  pet.mhp = pet.hp = Math.round(owner.mhp * 0.5);
  S.addEnt(pet);
  S.mobs.push(pet);
  owner.pets.push(pet);
  return pet;
}

function thinkPet(S, p, dt) {
  const owner = S.ents.get(p.own);
  if (!owner || !owner.alive || S.t >= p.expires) { S.despawnMob(p); return; }
  if (isStunned(p)) return;
  let t = p.tgt ? S.ents.get(p.tgt) : null;
  const anchor = p.deploy ? p : owner;
  if (!t || !t.alive || !hostile(p, t) || Math.hypot(t.x - anchor.x, t.z - anchor.z) > (p.deploy ? 16 : 30)) {
    t = null;
    const ot = owner.tgt ? S.ents.get(owner.tgt) : null;
    if (ot && ot.alive && hostile(p, ot) && (!p.deploy || Math.hypot(ot.x - p.x, ot.z - p.z) <= 16)) t = ot;
    else if (S.tickN % 10 === p.idn % 10) {
      // defend the owner (a deployed helper: its own ground): nearest mob that is fighting them
      let bd = 225;
      S.grid.forEachNear(anchor.x, anchor.z, 15, (e) => {
        if (e.k !== 'm' || !e.alive || e.team !== TEAM_MOB || e.inert || (!p.deploy && e.tgt !== owner.id) || (p.deploy && e.state !== 'chase')) return;
        const d = (e.x - anchor.x) ** 2 + (e.z - anchor.z) ** 2; if (d < bd) { bd = d; t = e; }
      });
    }
  }
  p.tgt = t ? t.id : null;
  if (p.deploy) {
    // A deployed weapon helper holds the spot it was set down on and shoots.
    if (!t) { p.anim = 'idle'; return; }
    face(p, t);
    if (S.t >= p.atkReady) {
      p.atkReady = S.t + 1400; p.anim = 'attack';
      const dir = { x: Math.sin(p.ry), z: Math.cos(p.ry) }, d = Math.hypot(t.x - p.x, t.z - p.z);
      S.ev({ type: 'cast', src: p.id, ability: 'pet/strike', slot: -1, target: t.id, aim: { x: t.x, y: t.y, z: t.z }, dir, castTime: 0, element: p.element }, p.x, p.z);
      launchBolt(S, { src: p.id, team: p.team, x: p.x, z: p.z, dx: dir.x, dz: dir.z, speed: 26, left: d + 5, r: 0.35, amount: p.dmg, element: p.element, ability: 'pet/strike', home: t.id, lock: t.id, turn: BOLT_TURN.player, opts: { statusMul: 0.4 } });
    }
    return;
  }
  if (t) {
    const range = 1.6 + p.radius + (t.radius ?? 0.5);
    const d = Math.hypot(t.x - p.x, t.z - p.z);
    if (d > range) { moveToward(S, p, t.x, t.z, p.speed, dt, range * 0.8); p.anim = 'run'; }
    else {
      face(p, t);
      if (S.t >= p.atkReady) {
        p.atkReady = S.t + 1400; p.anim = 'attack';
        S.ev({ type: 'cast', src: p.id, ability: 'pet/strike', slot: -1, target: t.id, aim: { x: t.x, y: t.y, z: t.z }, dir: { x: Math.sin(p.ry), z: Math.cos(p.ry) }, castTime: 0, element: p.element }, p.x, p.z);
        if (!t.air) dealDamage(S, p, t, p.dmg, p.element, 'pet/strike', { statusMul: 0.4 });
      }
    }
  } else {
    const left = moveToward(S, p, owner.x - Math.sin(owner.ry) * 2.5, owner.z - Math.cos(owner.ry) * 2.5, p.speed, dt, 1.5);
    p.anim = left > 0.3 ? 'run' : 'idle';
  }
}

bindMobs({ createMob, engage, mobDmg });
export { clamp };
