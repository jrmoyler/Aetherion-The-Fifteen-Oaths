// The move engine. Every hostile action other than walking is a move: plain data (see the field list above FIGHT in
// shared/creatures.js) that this file telegraphs, times and resolves. Archetype behaviours (mobs.js) and boss
// scripts (bosses.js) only decide which move to start. One path for all of them keeps three promises:
//   - every move emits a `cast` event carrying `move` and `wind`, and the hit lands `wind` seconds later;
//   - a stun, a death, a leash reset or a broken channel cancels everything still pending from that cast;
//   - what the paint on the ground shows is exactly what `teleHits` tests, so the shape is the truth.
import { MOVED_MAX } from './control.js';
import { TEAM_MOB, dealDamage, applyStatus, isStunned, schedule, launchBolt, BOLT_TURN, hostile, HEIGHT_REACH, LOW_REACH, heightOver } from './combat.js';

// mobs.js hands these over when it loads (it imports this file, so importing it back would make a cycle).
let createMob, engage, mobDmg;
export function bindMobs(fns) { ({ createMob, engage, mobDmg } = fns); }
import { CREATURES } from '../creatures.js';
import { segDist2, q2 } from './util.js';
import { smash, forceOf } from './property.js';

const rot = (x, z, a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c + z * s, z * c - x * s]; };

// ------------------------------------------------------------------------------------------------ telegraph shapes
/** True when the point (x, z) stands in the painted shape. `pad` widens outer edges only: a ring's hole stays exact. */
export function teleHits(t, x, z, pad = 0) {
  const dx = x - t.x, dz = z - t.z;
  switch (t.shape) {
    case 'circle': return dx * dx + dz * dz <= (t.r + pad) ** 2;
    case 'ring': { const d2 = dx * dx + dz * dz; return d2 <= (t.r + pad) ** 2 && d2 >= t.inner * t.inner; }
    case 'cone': {
      const d = Math.hypot(dx, dz);
      if (d > t.r + pad) return false;
      if (d < 0.6) return true;
      return (dx * t.dx + dz * t.dz) / d >= Math.cos(Math.min(Math.PI, t.angle + pad / d));
    }
    case 'line': return segDist2(x, z, t.x, t.z, t.x + t.dx * t.len, t.z + t.dz * t.len) <= (t.width / 2 + pad) ** 2;
  }
  return false;
}

/** Unit direction of the shortest walk out of the shape from (x, z), with the distance to its edge. */
export function teleEscape(t, x, z) {
  const dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz);
  const out = d > 0.01 ? { x: dx / d, z: dz / d } : { x: t.dx || 1, z: t.dz || 0 };
  switch (t.shape) {
    case 'circle': return { ...out, d: t.r - d };
    case 'ring': return t.inner > 1.5 && d - t.inner < t.r - d ? { x: -out.x, z: -out.z, d: d - t.inner } : { ...out, d: t.r - d };
    case 'cone': {
      const side = t.dx * dz - t.dz * dx >= 0 ? 1 : -1; // which side of the axis the point is on
      const off = Math.acos(Math.max(-1, Math.min(1, out.x * t.dx + out.z * t.dz)));
      const around = d * Math.tan(Math.min(1.45, Math.max(0, t.angle - off))); // along the tangent, so a little further than the arc
      if (t.r - d < around) return { ...out, d: t.r - d };
      return { x: -out.z * side, z: out.x * side, d: around };
    }
    case 'line': {
      const side = t.dx * dz - t.dz * dx >= 0 ? 1 : -1;
      const lateral = Math.abs(t.dx * dz - t.dz * dx);
      return { x: -t.dz * side, z: t.dx * side, d: t.width / 2 - lateral };
    }
  }
  return { ...out, d: 0 };
}

/** The shape a telegraphed `cast` event paints, for clients, bots and tests. Null for strikes and bolts. */
export function teleOf(e) {
  if (!e?.telegraph || !e.aim) return null;
  const shape = e.shape === 'zone' ? 'circle' : e.shape;
  return { shape, x: e.aim.x, z: e.aim.z, dx: e.dir?.x ?? 0, dz: e.dir?.z ?? 1, r: e.radius, inner: e.inner ?? 0, angle: e.angle ?? Math.PI, len: e.length ?? e.radius, width: e.width ?? 2 };
}

const reachOf = (t) => (t.shape === 'line' ? t.len + t.width : t.r);

// ------------------------------------------------------------------------------------------------ starting a move
/**
 * Where the danger is. A plain strike or bolt is a nuisance that cannot be stepped out of, so it carries little; a mark on
 * the ground can be, so it carries the fight, and more of it as the hero grows. Up to level 8, the first ten minutes, a mark is worth what it always was.
 */
export const CHIP = 0.6, MARK_FROM = 8, MARK_STEP = 1.2, MARK_MAX = 5, ECHO_DMG = 0.8;
const PLAIN = new Set(['strike', 'bolt']);
/** Past level nine creatures give a little less warning, never less than WARN_MIN seconds of it. Guardians and wardens keep their written pace, and so does everything on the story difficulty. */
export const WARN_MIN = 1, WARN_FROM = 9, WARN_STEP = 0.08, WARN_LEAST = 0.7;
const haste = (m, mv, t) => {
  if (m.script || PLAIN.has(mv.shape) || m.lvl <= WARN_FROM || mv.wind <= WARN_MIN || t?.records?.diff === 'story') return 1;
  return Math.max(WARN_MIN / mv.wind, WARN_LEAST, 1 - (m.lvl - WARN_FROM) * WARN_STEP);
};
export const sting = (lvl, shape, role) => (role === 'boss' ? 1 : PLAIN.has(shape) ? CHIP : Math.max(1, Math.min(MARK_MAX, 1 + (lvl - MARK_FROM) * MARK_STEP)));
export const moveDamage = (m, mv) => mobDmg(m.lvl, m.role) * (mv.dmg ?? 1) * (m.soft ?? 1) * (m.dmgMul ?? 1) * (m.script?.dmg ?? 1) * (m.echo ? (m.finale ? 0.55 : ECHO_DMG) : 1) * sting(m.lvl, mv.shape, m.role);

/** Hooks for moves that do more than paint a shape: { start, show, pre, hit, done, cancel }. Filled by mobs.js and bosses.js. */
export const OPS = {};

function teleFor(S, m, mv, cast, i) {
  const b = cast.base, tgt = S.ents.get(cast.tgt);
  const live = tgt?.alive && (i === 0 || mv.retarget);
  let tx = live ? tgt.x : b.tx, tz = live ? tgt.z : b.tz;
  if (live) { b.tx = tx; b.tz = tz; }
  let [dx, dz] = [b.dx, b.dz];
  if (mv.retarget && live) { const l = Math.hypot(tx - m.x, tz - m.z); if (l > 0.3) { dx = (tx - m.x) / l; dz = (tz - m.z) / l; } }
  const turn = (mv.rot ?? 0) + (cast.flip ? Math.PI : 0) + i * (mv.turn ?? 0);
  if (turn) [dx, dz] = rot(dx, dz, turn);
  const t = { shape: mv.shape, x: m.x, z: m.z, dx, dz, r: mv.r ?? 0, inner: mv.inner ?? 0, angle: mv.angle ?? Math.PI, len: mv.len ?? 0, width: mv.width ?? 0 };
  if (mv.grow) { t.inner = (mv.inner ?? 0) + i * mv.grow; t.r = t.inner + (mv.r ?? mv.grow); }
  if (mv.shape === 'circle' || mv.shape === 'ring') {
    if (mv.at === 'target') { t.x = tx; t.z = tz; }
    else if (mv.at === 'home') { t.x = m.home.x; t.z = m.home.z; }
    if (mv.scatter && i > 0) { const a = S.rng() * Math.PI * 2, d = Math.sqrt(S.rng()) * mv.scatter; t.x += Math.cos(a) * d; t.z += Math.sin(a) * d; }
  }
  return t;
}

function show(S, m, mv, t, wind, cast, extra) {
  const e = {
    type: 'cast', src: m.id, ability: `mob/${mv.as}`, move: mv.id, as: mv.as, wind: q2(wind), slot: -1, castTime: q2(wind),
    target: cast.tgt ?? null, aim: { x: q2(t.x), y: q2(S.groundY(t.x, t.z)), z: q2(t.z) }, dir: { x: q2(t.dx), z: q2(t.dz) }, element: mv.element ?? m.element,
  };
  if (mv.label) e.label = mv.label; // the move's display name
  if (t.shape === 'circle' || t.shape === 'ring' || t.shape === 'cone' || t.shape === 'line') {
    e.telegraph = true;
    e.shape = t.shape === 'circle' ? 'zone' : t.shape;
    e.radius = q2(t.shape === 'line' ? t.len : t.r);
    if (t.shape === 'ring') e.inner = q2(t.inner);
    if (t.shape === 'cone') e.angle = q2(t.angle);
    if (t.shape === 'line') { e.length = q2(t.len); e.width = q2(t.width); }
    if (mv.h) e.h = mv.h;
    if (mv.linger) e.linger = mv.linger.sec;
  } else if (t.shape === 'strike') e.strike = extra;
  if (mv.follow && !extra?.locked) e.follow = cast.tgt;
  if (extra?.locked) e.locked = true;
  if (mv.break) e.breakable = mv.break.frac;
  if (cast.n > 1) { e.i = extra?.i ?? 0; e.n = cast.n; }
  S.ev(e, m.x, m.z);
}

/**
 * Begin `mv` against target `t`. The creature commits: it holds its facing and place until the move resolves.
 * Returns the cast record (also at m.casting).
 */
export function startMove(S, m, mv, t) {
  const seq = ++m.castSeq;
  const l = Math.hypot(t.x - m.x, t.z - m.z);
  if (l > 0.05 && !mv.keepFacing) m.ry = Math.atan2(t.x - m.x, t.z - m.z);
  const n = mv.repeat ?? 1, every = mv.every ?? 0;
  const wind = mv.wind * (m.windMul ?? 1) * haste(m, mv, t);
  const cast = {
    mv, seq, tgt: t.id, n, left: n, hits: 0, startHp: m.hp, t0: S.t, wind,
    base: { dx: Math.sin(m.ry), dz: Math.cos(m.ry), tx: t.x, tz: t.z },
    until: S.t + (wind + (n - 1) * every + 30) * 1000, // closed by finish(); the margin only guards against a lost instance
  };
  if (mv.flip) { m.flipN = (m.flipN ?? 0) + 1; cast.flip = m.flipN % 2 === 0; }
  m.casting = cast;
  m.anim = 'cast';
  m.cds[mv.id] = S.t + (mv.cd ?? 0) * (m.cdMul ?? 1) * 1000 + (wind + (n - 1) * every) * 1000;
  OPS[mv.op]?.start?.(S, m, cast, t);
  if (mv.summon && mv.summon.when !== 'hit') cast.adds = spawnAdds(S, m, mv.summon);
  if (mv.leap) {
    // It jumps (or stoops) to land just short of the mark, arriving as the mark resolves.
    const short = Math.min(l, 1.1 + m.radius);
    const ux = l > 0.05 ? (t.x - m.x) / l : 0, uz = l > 0.05 ? (t.z - m.z) / l : 0;
    cast.glide = { x0: m.x, z0: m.z, x1: t.x - ux * short, z1: t.z - uz * short, t0: S.t + wind * 300, t1: S.t + wind * 1000, a0: m.alt, peak: m.alt > 1 ? 0 : 2.2 };
  }
  for (let i = 0; i < n; i++) {
    const showAt = mv.fan ? 0 : i * every, hitAt = wind + i * every;
    const inst = { kind: 'call', fn: showInst, src: m.id, team: TEAM_MOB, seq, cast, i, hitAt: S.t + hitAt * 1000 };
    if (showAt <= 0) showInst(S, m, inst); else schedule(S, showAt, inst);
  }
  return cast;
}

function showInst(S, m, it) {
  if (!m || it.seq !== m.castSeq) return;
  const { cast, i } = it, mv = cast.mv;
  const wind = Math.max(0, (it.hitAt - S.t) / 1000);
  const tgt = S.ents.get(cast.tgt);
  if (mv.shape === 'strike') {
    // One target in a frontal arc: the existing claw path (processDelayed 'hit' with `strike`), so a step out of the
    // sector still opens a counter.
    const reach = (mv.reach ?? 1.4 + m.radius + (tgt?.radius ?? 0.5)) + 0.65;
    const strike = { x: m.x, z: m.z, reach, halfAngle: mv.arc ?? Math.PI / 3 };
    const dir = { x: cast.base.dx, z: cast.base.dz };
    show(S, m, mv, { shape: 'strike', x: tgt?.x ?? m.x, z: tgt?.z ?? m.z, dx: dir.x, dz: dir.z }, wind, cast, strike);
    const opts = { statusMul: m.role === 'common' ? 0.3 : 0.6 };
    if (mv.status) opts.inflict = mv.status;
    schedule(S, wind, { kind: 'hit', src: m.id, team: m.team, dst: cast.tgt, amount: moveDamage(m, mv) * (cast.bonus ?? 1), element: mv.element ?? m.element, ability: `mob/${mv.as}`, strike, dir, opts });
    schedule(S, wind, { kind: 'call', fn: finishInst, src: m.id, team: TEAM_MOB, seq: it.seq, cast });
    return;
  }
  const t = teleFor(S, m, mv, cast, i);
  OPS[mv.op]?.show?.(S, m, cast, t, i);
  if (!(mv.quiet && i > 0)) show(S, m, mv, t, wind, cast, { i });
  if (mv.follow && mv.lock && wind > mv.lock) schedule(S, wind - mv.lock, { kind: 'call', fn: lockInst, src: m.id, team: TEAM_MOB, seq: it.seq, cast, tele: t });
  schedule(S, wind, { kind: 'call', fn: hitInst, src: m.id, team: TEAM_MOB, seq: it.seq, cast, tele: t, i });
}

/** A following mark stops following: from here the painted circle is where it will land. */
function lockInst(S, m, it) {
  if (!m || it.seq !== m.castSeq) return;
  const tgt = S.ents.get(it.cast.tgt), t = it.tele;
  if (tgt?.alive) { t.x = tgt.x; t.z = tgt.z; }
  t.locked = true;
  show(S, m, it.cast.mv, t, it.cast.mv.lock, it.cast, { locked: true });
}

/** Default shove in metres for a heavy blow that names none. */
export const HEAVY_KB = { slam: 3, charge: 4, nova: 3 };
const kbOf = (t, e, f) => {
  let dx = e.x - t.x, dz = e.z - t.z;
  if (t.shape === 'line') { dx = t.dx; dz = t.dz; }
  const l = Math.hypot(dx, dz) || 1, far = Math.min(MOVED_MAX, f);
  return { x: q2(dx / l * far), z: q2(dz / l * far), up: q2(Math.min(6, 2 + f * 0.4)) };
};

// Scale the first, avoidable impact per recipient. Two players sharing a
// mark can have different difficulty settings. Never scale its pool ticks,
// repeated volleys, opening fights or a scripted boss's authored damage.
export function markedImpact(m, mv, target, amount) {
  if (target.k !== 'p' || target.records?.diff === 'story' || m.lvl <= MARK_FROM ||
      m.role === 'boss' || m.script || m.own || m.encounterOwner || (mv.repeat ?? 1) > 1 ||
      !['circle', 'line', 'cone', 'ring'].includes(mv.shape)) return amount;
  const weight = sting(m.lvl, mv.shape, m.role);
  const later = Math.min(8, 1 + (m.lvl - MARK_FROM) * 2.4);
  return amount * (later / weight);
}

/** Strike everything hostile to `m` standing in `t`. Returns the number of bodies struck. */
export function strikeShape(S, m, mv, t, amount, hitSet) {
  const cx = t.shape === 'line' ? t.x + t.dx * t.len / 2 : t.x, cz = t.shape === 'line' ? t.z + t.dz * t.len / 2 : t.z;
  const list = S.grid.query(cx, cz, reachOf(t) + 3, [], (e) => e.alive && e.k !== 'n' && e.k !== 'o' && hostile(m, e));
  const reach = mv.h === 'tall' ? Infinity : mv.h === 'low' ? LOW_REACH : HEIGHT_REACH;
  smash(S, m, cx, cz, reachOf(t), forceOf(m, amount) * (mv.shape ? 1 : .4), mv.element ?? m.element, (e, pad) => teleHits(t, e.x, e.z, pad), `mob/${mv.as}`, hitSet); // lingering ground gnaws
  let n = 0;
  for (const e of list) {
    if (hitSet?.has(e.id) || !teleHits(t, e.x, e.z, 0.25) || heightOver(S, e) > reach) continue;
    hitSet?.add(e.id);
    const opts = { statusMul: 0.6 };
    const kb = mv.kb ?? (mv.shape === 'strike' ? 0 : HEAVY_KB[mv.as] ?? 0); // heavy blows shove (slam, charge, nova) unless the move says kb: 0
    if (kb && e.k === 'p') opts.kb = kbOf(t, e, kb);
    if (mv.status) opts.inflict = mv.status;
    dealDamage(S, m, e, markedImpact(m, mv, e, amount), mv.element ?? m.element, `mob/${mv.as}`, opts);
    if (++n >= 16) break;
  }
  if (n && m.script?.leech && m.alive && !mv.noLeech) { const back = m.mhp * m.script.leech * n; m.hp = Math.min(m.mhp, m.hp + back); S.ev({ type: 'heal', src: m.id, dst: m.id, amount: Math.round(back) }, m.x, m.z); }
  return n;
}

function hitInst(S, m, it) {
  if (!m || it.seq !== m.castSeq) return;
  const { cast, tele: t } = it, mv = cast.mv;
  if (isStunned(m)) { cancelCast(S, m, 'stunned'); return; }
  const tgt = S.ents.get(cast.tgt);
  if (mv.follow && !t.locked && tgt?.alive) { t.x = tgt.x; t.z = tgt.z; }
  if (mv.scaleByAdds && cast.adds) cast.scale = Math.max(0.34, cast.adds.filter((a) => a.alive).length / cast.adds.length);
  it.amount = moveDamage(m, mv) * (cast.scale ?? 1);
  if (tgt?.alive && t.shape !== 'self' && t.shape !== 'summon' && Math.hypot(tgt.x - t.x, tgt.z - t.z) <= reachOf(t) + 6) cast.near = true;
  OPS[mv.op]?.pre?.(S, m, it, tgt);
  m.anim = 'attack';
  if (cast.glide) { m.x = cast.glide.x1; m.z = cast.glide.z1; m.alt = 0; m.y = S.groundY(m.x, m.z); m.air = false; S.grid.move(m); cast.glide = null; }
  if (mv.shape === 'bolt') {
    const count = mv.count ?? 1, spread = mv.spread ?? 0;
    const aim = tgt?.alive ? tgt : { x: cast.base.tx, z: cast.base.tz };
    const l = Math.hypot(aim.x - m.x, aim.z - m.z) || 1;
    const opts = { statusMul: m.role === 'common' ? 0.3 : 0.6 };
    if (mv.status) opts.inflict = mv.status;
    for (let k = 0; k < count; k++) {
      const [dx, dz] = rot((aim.x - m.x) / l, (aim.z - m.z) / l, (k - (count - 1) / 2) * spread);
      launchBolt(S, { src: m.id, team: m.team, x: m.x, z: m.z, dx, dz, speed: mv.speed ?? 22, left: Math.max(l + 5, mv.reach ?? 0), r: 0.35,
        amount: it.amount, element: mv.element ?? m.element, ability: `mob/${mv.as}`,
        home: count === 1 && tgt?.alive ? tgt.id : null, lock: count === 1 && tgt?.alive ? tgt.id : null, turn: BOLT_TURN.mob, opts });
    }
  } else if (mv.rush && t.shape === 'line') {
    // It runs the line; whoever is still in the corridor when it arrives is struck (once).
    m.dash = { x1: t.x + t.dx * t.len, z1: t.z + t.dz * t.len, speed: mv.speed ?? 20, mv, cast, amount: it.amount, hit: new Set(), width: t.width };
    return; // the dash finishes the cast (stepDash)
  } else if (t.shape !== 'self' && t.shape !== 'summon') {
    const n = strikeShape(S, m, mv, t, it.amount);
    cast.hits += n;
    if (mv.linger) startPool(S, m, mv, t);
  }
  if (mv.summon?.when === 'hit') cast.adds = spawnAdds(S, m, mv.summon);
  OPS[mv.op]?.hit?.(S, m, it, tgt);
  finishInst(S, m, it);
}

function finishInst(S, m, it) {
  if (!m || it.seq !== m.castSeq) return;
  if (--it.cast.left > 0) return;
  finish(S, m, it.cast);
}

/** The last instance of a cast has resolved: recovery, counter opening, vulnerability, follow-up. */
export function finish(S, m, cast) {
  const mv = cast.mv;
  const rest = (mv.tired ?? 0) * 1000;
  cast.until = S.t + Math.max(rest, (mv.recover ?? 0.25) * 1000);
  cast.done = true;
  if (cast.adds && mv.summon && !mv.summon.persist && mv.summon.inert) for (const a of cast.adds) if (a.alive) S.despawnMob(a);
  if (rest) m.strikeUntil = S.t + rest;
  const tgt = S.ents.get(cast.tgt);
  if (cast.hits === 0 && mv.tired && tgt?.alive && tgt.k === 'p' && mv.shape !== 'strike' && mv.shape !== 'self') {
    m.counterOpening = { player: tgt.id, until: S.t + Math.max(1600, rest) };
    S.ev({ type: 'opening', src: m.id, dst: tgt.id }, m.x, m.z);
  }
  if (m.fight?.fly && mv.air === 'dive') { m.fl = 'ground'; m.flAt = S.t + m.fight.fly.ground * 1000; m.altGoal = m.fight.hover ?? 0; }
  OPS[mv.op]?.done?.(S, m, cast);
  m.onMoveDone?.(S, m, cast);
}

/** Stop a cast: nothing pending from it will land. Clients drop its telegraphs on the `interrupt` event. */
export function cancelCast(S, m, reason = 'cancelled') {
  const cast = m.casting;
  m.castSeq++;
  m.casting = null; m.dash = null;
  if (!cast) return;
  OPS[cast.mv.op]?.cancel?.(S, m, cast, reason);
  if (cast.adds && cast.mv.summon && !cast.mv.summon.persist && cast.mv.summon.inert) for (const a of cast.adds) if (a.alive) S.despawnMob(a);
  if (cast.glide && m.alt > (m.fight?.hover ?? 0)) m.altGoal = m.fight?.hover ?? 0;
  S.ev({ type: 'interrupt', id: m.id, slot: -1, reason, move: cast.mv.id }, m.x, m.z);
}

/** Per tick while a cast is open: the jump or dash it carries, a break bar, and its end. */
export function tickCast(S, m, dt) {
  const c = m.casting;
  if (c.glide && S.t >= c.glide.t0) {
    const g = c.glide, u = Math.min(1, (S.t - g.t0) / Math.max(1, g.t1 - g.t0));
    m.x = g.x0 + (g.x1 - g.x0) * u; m.z = g.z0 + (g.z1 - g.z0) * u;
    m.alt = g.a0 * (1 - u) + g.peak * 4 * u * (1 - u);
    m.y = S.groundY(m.x, m.z) + m.alt; m.air = m.alt > HEIGHT_REACH;
    S.grid.move(m);
  }
  if (m.dash) stepDash(S, m, dt);
  if (c.mv.break && !c.done && c.startHp - m.hp >= c.mv.break.frac * m.mhp) {
    cancelCast(S, m, 'broken');
    m.onBroken?.(S, m, c);
    return;
  }
  if (c.adds && c.mv.summon?.clear && !c.done && c.adds.every((a) => !a.alive)) {
    cancelCast(S, m, 'cleared');
    m.onBroken?.(S, m, c);
    return;
  }
  OPS[c.mv.op]?.tick?.(S, m, c, dt);
  if (S.t >= c.until && m.casting === c) m.casting = null;
}

function stepDash(S, m, dt) {
  const d = m.dash, dx = d.x1 - m.x, dz = d.z1 - m.z, left = Math.hypot(dx, dz);
  const step = Math.min(left, d.speed * dt);
  const ux = left > 0.01 ? dx / left : 0, uz = left > 0.01 ? dz / left : 0;
  const seg = { shape: 'line', x: m.x, z: m.z, dx: ux, dz: uz, len: step + m.radius, width: d.width };
  d.cast.hits += strikeShape(S, m, d.mv, seg, d.amount, d.hit);
  m.x += ux * step; m.z += uz * step; m.y = S.groundY(m.x, m.z) + (m.alt || 0);
  if (left > 0.01) m.ry = Math.atan2(ux, uz);
  m.anim = 'run';
  S.grid.move(m);
  if (left - step <= 0.05) { m.dash = null; finish(S, m, d.cast); }
}

// ------------------------------------------------------------------------------------------------ lingering ground
function startPool(S, m, mv, t) {
  const p = mv.linger;
  schedule(S, 1, { kind: 'call', fn: poolTick, src: m.id, team: TEAM_MOB, mv, tele: { ...t }, left: p.sec, amount: moveDamage(m, mv) * (p.dmg ?? 0.25) });
}
function poolTick(S, m, it) {
  if (!m) return;
  const mv = it.mv;
  strikeShape(S, m, { as: mv.as, element: mv.element, status: mv.linger.status, h: mv.h }, it.tele, it.amount);
  if (--it.left > 0) schedule(S, 1, it);
}

// ------------------------------------------------------------------------------------------------ adds
/**
 * Spawn the creatures or props a move calls for. spec: { def: 'common'|'veteran'|'elite'|<creature id>, n, per (extra per
 * additional player), hp (multiple of its own health) | hpFrac (share of the summoner's), lvl (offset), ring (m), at,
 * inert (a prop: stands, never fights), prop (what the client should draw), name, obj (objective tag), scale, speed0 }.
 */
export function spawnAdds(S, m, spec) {
  const party = m.bs?.n ?? 1;
  let n = Math.round(spec.n + (spec.per ?? 0) * (party - 1));
  if (m.echo) n = Math.max(1, Math.ceil(n / 2));
  const def = CREATURES.find((c) => c.id === spec.def) ?? CREATURES.find((c) => c.oath === m.oath && c.role === (spec.def ?? 'common'));
  const cx = spec.x ?? (spec.at === 'home' ? m.home.x : m.x), cz = spec.z ?? (spec.at === 'home' ? m.home.z : m.z);
  const a0 = S.rng() * Math.PI * 2, ring = spec.ring ?? 6;
  const out = [];
  const top = [...m.threat.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => S.ents.get(id)).find((e) => e?.alive);
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * Math.PI * 2;
    const pub = {};
    if (spec.prop) pub.prop = spec.prop;
    const ad = createMob(S, def.id, cx + Math.cos(a) * ring, cz + Math.sin(a) * ring, Math.max(1, m.lvl + (spec.lvl ?? -3)), {
      hpMul: (spec.hp ?? 1) * (m.echo ? 0.45 : 1), name: spec.name, scale: spec.scale, plain: true,
      fields: { temp: true, respawnMs: 0, encounterOwner: m.id, scope: m.scope, obj: spec.obj ?? null, inert: !!spec.inert, leash: 90, ...spec.fields },
    });
    if (spec.hpFrac) ad.mhp = ad.hp = Math.max(1, Math.round(m.mhp * spec.hpFrac * (m.echo ? 0.6 : 1)));
    if (spec.speed0) ad.speed = 0;
    if (spec.life) { ad.expireAt = S.t + spec.life * 1000; ad.expire = spec.expire; }
    if (spec.prop) ad.pub = { ...ad.pub, ...pub };
    ad.home = { x: ad.x, z: ad.z };
    if (top && !spec.inert) engage(S, ad, top);
    out.push(ad);
  }
  return out;
}

/** Step a creature through the dark: it reappears 9 to 11 m from its target, on the far side. */
OPS.blink = {
  hit(S, m, it, tgt) {
    if (!tgt?.alive) return;
    const away = Math.atan2(tgt.x - m.x, tgt.z - m.z) + (S.rng() - 0.5) * 1.8;
    const d = 9 + S.rng() * 2;
    m.x = tgt.x + Math.sin(away) * d; m.z = tgt.z + Math.cos(away) * d;
    m.y = S.groundY(m.x, m.z) + (m.alt || 0);
    m.ry = Math.atan2(tgt.x - m.x, tgt.z - m.z);
    S.grid.move(m);
  },
};
