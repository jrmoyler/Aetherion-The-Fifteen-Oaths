// Mob strikes on the client: which performance a `move` plays, when the swing has to start for the blow to land
// `wind` seconds after the event, how bright the charge is on the way, and which ground shape warns of it.
// Pure data and arithmetic: no scene, no DOM. Contract: docs/upgrades/CONNECT_AND_PLAY.md, "Mob strikes".

/**
 * clip   which authored take carries the move (every creature GLB has attack and roar)
 * act    the procedural performance layered on the rig (see creature-motion.js `perform`)
 * shape  ground telegraph: arc (the sim's sector), line, cone, ring, shadow; null draws nothing
 * danger 0 ordinary, 1 worth a look, 2 leave now: scales the charge-up glow and the warning colour
 * lunge  how far the body follows the blow, as a multiple of the ordinary presentation lunge
 * throat lights the mouth while the breath gathers
 */
export const MOVES = Object.freeze({
  claw:   { clip: 'attack', act: 'lunge',  shape: 'arc',    danger: 0, lunge: 1 },
  bite:   { clip: 'attack', act: 'lunge',  shape: 'arc',    danger: 0, lunge: 1.2 },
  bolt:   { clip: 'attack', act: 'inhale', shape: 'line',   danger: 1, lunge: 0, throat: true },
  slam:   { clip: 'attack', act: 'rear',   shape: 'ring',   danger: 2, lunge: 0 },
  nova:   { clip: 'roar',   act: 'spread', shape: 'ring',   danger: 2, lunge: 0 },
  roar:   { clip: 'roar',   act: 'roar',   shape: null,     danger: 0, lunge: 0 },
  charge: { clip: 'attack', act: 'coil',   shape: 'line',   danger: 2, lunge: 2.4 },
  dive:   { clip: 'attack', act: 'dive',   shape: 'shadow', danger: 2, lunge: 0 },
  breath: { clip: 'roar',   act: 'inhale', shape: 'cone',   danger: 2, lunge: 0, throat: true },
  sweep:  { clip: 'attack', act: 'sweep',  shape: 'arc',    danger: 1, lunge: .5 },
  summon: { clip: 'roar',   act: 'summon', shape: null,     danger: 1, lunge: 0 },
  burrow: { clip: 'attack', act: 'burrow', shape: 'ring',   danger: 1, lunge: 0 },
  phase:  { clip: 'roar',   act: 'phase',  shape: null,     danger: 0, lunge: 0 },
});
export const MOVE_IDS = Object.freeze(Object.keys(MOVES));
/** An unknown move plays the attack take with the ordinary lunge, as the contract asks. */
export const UNKNOWN_MOVE = Object.freeze({ clip: 'attack', act: 'lunge', shape: 'arc', danger: 0, lunge: 1 });

// What a boss script calls its shapes, in whatever vocabulary the sim settles on.
const SCRIPT_SHAPE = { zone: 'slam', ring: 'nova', circle: 'slam', nova: 'nova', cone: 'breath', breath: 'breath', line: 'charge', beam: 'bolt', bolt: 'bolt', projectile: 'bolt', arc: 'sweep', sweep: 'sweep', dive: 'dive', summon: 'summon', self: 'roar', roar: 'roar' };
// Events from before `move` existed name the strike in `ability`.
const LEGACY = { 'mob/slam': 'slam', 'mob/nova': 'nova', 'mob/roar': 'roar', 'mob/phase': 'phase', 'mob/summon': 'summon', 'mob/bolt': 'bolt', 'mob/ranged': 'bolt', 'pet/strike': 'claw' };
const NATURAL = { hound: 'bite', boar: 'claw', stag: 'claw', raptor: 'bite', drake: 'bite', serpent: 'bite', spider: 'bite', golem: 'claw', construct: 'claw', treant: 'claw', wraith: 'claw', wisp: 'bolt' };

/**
 * Resolve a strike event to its performance. `script` is BOSS_SCRIPTS[creature.id] when the sim ships one.
 * Returns { id, wind, label, ...MOVES[x] }; `wind` 0 means "no timing given": play as the game always has.
 */
export function moveOf(event, archetype, script) {
  const e = event ?? {};
  let id = typeof e.move === 'string' ? e.move : LEGACY[e.ability] ?? (e.strike ? NATURAL[archetype] ?? 'claw' : e.shape === 'zone' ? 'slam' : e.ability && /bolt|shot|spit|ranged/.test(e.ability) ? 'bolt' : NATURAL[archetype] ?? 'claw');
  const scripted = script?.moves?.[id];
  let base = MOVES[id] ?? MOVES[e.as];   // a scripted move names its performance in `as`
  if (!base && scripted) base = MOVES[SCRIPT_SHAPE[scripted.shape] ?? scripted.act] ?? UNKNOWN_MOVE;
  if (!base) base = UNKNOWN_MOVE;
  const wind = [e.wind, scripted?.wind, e.castTime].find((v) => Number.isFinite(v) && v >= 0) ?? 0;
  return { ...base, id, wind, label: e.label ?? scripted?.label ?? null, scripted: !!scripted };
}

/** Normalised contact frame of each archetype's attack take, as the forge keyed it (creature-motion MOTION). */
export const ATTACK_CONTACT = Object.freeze({ hound: .38, stag: .38, boar: .38, drake: .38, raptor: .43, spider: .44, treant: .48, golem: .48, construct: .48, serpent: .46, wraith: .44, wisp: .46 });
/** A roar peaks where the head is thrown furthest; measured on the takes, it sits near a third in. */
export const ROAR_PEAK = .34;

const RATE = [.6, 1.7];   // how far a take may be slowed or hurried before it stops reading as the same animal
/**
 * When to start a take, and how fast, so that its contact frame is on screen `wind` seconds from now.
 *   contact  seconds into the take at which the blow lands at rate 1
 * Returns { delay, speed, time, after }: wait `delay`, start at `time` seconds in, play at `speed` until contact,
 * then at `after`. The anticipation pose covers the delay. With no wind the take plays from the top at rate 1.
 */
export function strikePlan(wind, contact, duration) {
  if (!(wind > 0) || !(contact > 0)) return { delay: 0, speed: 1, time: 0, after: 1, lands: contact > 0 ? contact : 0 };
  const speed = Math.min(RATE[1], Math.max(RATE[0], contact / wind));
  const lead = contact / speed;
  const delay = Math.max(0, wind - lead);
  // A wind-up shorter than the quickest take: join the take part-way, so the frame of contact is still on time.
  const time = lead > wind ? Math.min(contact, contact - wind * speed) : 0;
  return { delay, speed, time, after: Math.min(1.15, Math.max(.85, duration ? (duration - contact) / Math.max(.25, duration - contact) : 1)), lands: delay + (contact - time) / speed };
}

/**
 * Contact frame from the clip itself: the end of the fastest sweep of the striking joints. Sums quaternion travel
 * per key over head, neck, jaw, chest and forelimbs. Returns seconds, or null when the clip has nothing to read.
 */
export function clipContact(clip) {
  const tracks = clip?.tracks?.filter((t) => /\.quaternion$/.test(t.name) && /^(head|jaw|neck|chest|spine|hand|fore|upper|arm|fang|palp|orbit|core|abdomen|scap|carp)/i.test(t.name)) ?? [];
  if (!tracks.length || !(clip.duration > 0)) return null;
  const N = 60, speed = new Float32Array(N + 1);
  for (const track of tracks) {
    const { times, values } = track; if (times.length < 2) continue;
    let k = 0;
    const at = (t, out) => { while (k < times.length - 2 && times[k + 1] < t) k++; const a = k * 4, b = (k + 1) * 4, u = Math.min(1, Math.max(0, (t - times[k]) / Math.max(1e-5, times[k + 1] - times[k]))); let dot = 0; for (let i = 0; i < 4; i++) dot += values[a + i] * values[b + i]; const s = dot < 0 ? -1 : 1; let n = 0; for (let i = 0; i < 4; i++) { out[i] = values[a + i] * (1 - u) + values[b + i] * s * u; n += out[i] * out[i]; } n = Math.sqrt(n) || 1; for (let i = 0; i < 4; i++) out[i] /= n; };
    const p = [0, 0, 0, 1], q = [0, 0, 0, 1]; at(0, p);
    for (let i = 1; i <= N; i++) { k = 0; at(clip.duration * i / N, q); const d = Math.min(1, Math.abs(p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3])); speed[i] += 2 * Math.acos(d); p[0] = q[0]; p[1] = q[1]; p[2] = q[2]; p[3] = q[3]; }
  }
  let best = 0, peak = 0;
  for (let i = 2; i < N; i++) { const s = (speed[i - 1] + speed[i] * 2 + speed[i + 1]) / 4; if (s > peak) { peak = s; best = i; } }
  if (peak < 1e-4) return null;
  // The blow lands as the sweep ends: walk on until the travel falls under half its peak.
  let end = best; while (end < N && speed[end + 1] > peak * .5) end++;
  return clip.duration * Math.min(N, end + .5) / N;
}

/** Charge 0..1 for the glow: gathers through the wind-up, peaks on contact, is gone .22 s later. */
export function chargeAt(elapsed, wind) {
  if (!(wind > 0)) return 0;
  if (elapsed <= wind) { const u = Math.max(0, elapsed / wind); return u * u * (3 - 2 * u) * (.55 + .45 * u); }
  const d = (elapsed - wind) / .22; return d >= 1 ? 0 : (1 - d) * (1 - d);
}
/** Emissive gain at full charge, by danger and tier. Kept under the bloom threshold for everything but a boss peak. */
export const chargeGain = (danger, boss) => (boss ? 1.65 : .9) + .45 * danger;

/** Anticipation 0..1 (eases in over the wind-up, held at contact) and release 0..1 (the .3 s after contact). */
export function beats(elapsed, wind) {
  const w = Math.max(.12, wind);
  const u = Math.min(1, Math.max(0, elapsed / w));
  const gather = elapsed <= w ? 1 - (1 - u) * (1 - u) : Math.max(0, 1 - (elapsed - w) / .12);
  const r = (elapsed - w) / .3, release = r <= 0 ? 0 : r >= 1 ? 0 : Math.sin(Math.PI * Math.min(1, r * 1.15)) ** .8;
  return { gather, release, done: elapsed > w + .45 };
}

/**
 * Ground telegraph for an event: null, or { shape, x, z, heading, reach, halfAngle, width, duration }.
 * Reads the sim's own geometry when it sends one (`strike`, `radius`, `aim`, `dir`, `len`, `width`).
 */
export function telegraphOf(event, move, source) {
  const shape = move?.shape; if (!shape) return null;
  const e = event ?? {}, duration = move.wind || e.castTime || 0;
  if (!(duration > 0)) return null;
  const sx = e.strike?.x ?? source?.x ?? e.aim?.x, sz = e.strike?.z ?? source?.z ?? e.aim?.z;
  const heading = Number.isFinite(e.dir?.x) && Number.isFinite(e.dir?.z) && (e.dir.x || e.dir.z) ? Math.atan2(e.dir.x, e.dir.z) : source?.ry ?? 0;
  const y = e.aim?.y ?? source?.y ?? 0;
  if (shape === 'ring' || shape === 'shadow') {
    const atAim = e.shape === 'zone' || shape === 'shadow' || move.id === 'burrow';
    const x = atAim ? e.aim?.x ?? sx : sx, z = atAim ? e.aim?.z ?? sz : sz, reach = e.radius ?? e.strike?.reach ?? 3;
    return [x, z, reach].every(Number.isFinite) ? { shape, x, z, y, heading: 0, reach, halfAngle: Math.PI, width: 0, duration } : null;
  }
  if (shape === 'line') {
    const reach = e.len ?? e.range ?? e.strike?.reach ?? (e.aim && Number.isFinite(sx) ? Math.hypot(e.aim.x - sx, e.aim.z - sz) + 1 : 8);
    return [sx, sz, reach].every(Number.isFinite) ? { shape, x: sx, z: sz, y, heading, reach, halfAngle: 0, width: e.width ?? (move.id === 'charge' ? 1.6 : .7), duration } : null;
  }
  const reach = e.strike?.reach ?? e.range ?? e.radius ?? 4, halfAngle = e.strike?.halfAngle ?? e.halfAngle ?? (shape === 'cone' ? .52 : .9);
  return [sx, sz, reach, halfAngle].every(Number.isFinite) ? { shape, x: sx, z: sz, y, heading, reach, halfAngle, width: 0, duration } : null;
}

/** Is the point inside the telegraph? Same test the warning meter uses. */
export function insideTelegraph(t, px, pz, pad = .45) {
  const dx = px - t.x, dz = pz - t.z, d = Math.hypot(dx, dz);
  if (t.shape === 'line') { const s = Math.sin(t.heading), c = Math.cos(t.heading), along = dx * s + dz * c, across = Math.abs(dx * c - dz * s); return along >= -pad && along <= t.reach + pad && across <= t.width / 2 + pad; }
  if (d > t.reach + pad) return false;
  return t.halfAngle >= Math.PI || d < 1e-3 || dx * Math.sin(t.heading) + dz * Math.cos(t.heading) >= d * Math.cos(t.halfAngle);
}
