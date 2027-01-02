// Who speaks, when, and which line: the pacing of the road companion, with no clock, page or chance of its own.
// Times are seconds. `hear` takes what happened; `tick` answers with a line or null and must run a few times a second.

/** p = how much it matters (0..4), chance = how often it is remarked on at all, wait = seconds before the same kind again. */
export const EVENTS = {
  hello: { p: 4, chance: 1, wait: 0 },
  boss: { p: 4, chance: 1, wait: 30 }, victory: { p: 4, chance: 1, wait: 30 }, back: { p: 4, chance: 1, wait: 30 },
  low: { p: 3, chance: .8, wait: 75 }, outmatched: { p: 3, chance: 1, wait: 120 }, flee: { p: 3, chance: .8, wait: 90 },
  fall: { p: 2, chance: .7, wait: 45 }, splash: { p: 2, chance: .5, wait: 90 }, caught: { p: 2, chance: .4, wait: 60 }, slip: { p: 2, chance: .45, wait: 60 }, finisher: { p: 2, chance: .4, wait: 60 },
  call: { p: 1, chance: 1, wait: 600 }, memory: { p: 0, chance: 1, wait: 420 }, // his own business, and what was decided with him (companion-memory.js)
  guard: { p: 1, chance: .2, wait: 120 }, ride: { p: 0, chance: .5, wait: 200 }, glide: { p: 0, chance: .5, wait: 200 }, idle: { p: 0, chance: 1, wait: 170 },
};
export const REPEAT = 300;    // no line twice within five minutes
export const LATE = .45;      // a remark that cannot be made by then is not made
/** Silence after a line, by how much the next one matters. */
const GAP = [45, 30, 20, 12, 5];
const MODES = { on: { chance: 1, gap: 1 }, rare: { chance: .4, gap: 2.5 } };

/** How long a line stays: time to find it, then to read it. */
export const readingTime = (text) => Math.round(Math.min(5200, Math.max(2400, 1300 + text.length * 52)));

export function createPicker({ lines, rng, mode = () => 'on' }) {
  const said = new Map(), next = new Map(); // text -> when; kind -> when it may be remarked on again
  let heard = null, until = -Infinity, showing = -1;

  function choose(kind, now) {
    const all = lines[kind] ?? [], fresh = all.filter((t) => !said.has(t)), able = fresh.length ? fresh : all.filter((t) => now - said.get(t) >= REPEAT);
    return able.length ? able[Math.min(able.length - 1, Math.floor(rng() * able.length))] : null;
  }

  return {
    /** Something happened. Kept only until `LATE`, and only when nothing weightier is waiting. */
    hear(kind, now) {
      const e = EVENTS[kind], m = MODES[mode()]; if (!e || !m) return false;
      if (now < (next.get(kind) ?? -Infinity)) return false;
      if (heard && now - heard.at <= LATE && EVENTS[heard.kind].p >= e.p) return false;
      // One roll for a run of the same thing, or the tenth parry would always be remarked on.
      if (rng() >= (e.p > 3 ? 1 : e.chance * m.chance)) { next.set(kind, now + 6); return false; }
      heard = { kind, at: now }; return true;
    },
    /** -> {kind, text, ms} to show now, or null. `quiet` = the moment belongs to somebody else. */
    tick(now, quiet = false) {
      if (!heard) return null;
      if (now - heard.at > LATE) { heard = null; return null; }
      const { kind } = heard, e = EVENTS[kind], m = MODES[mode()]; if (!m) { heard = null; return null; }
      if (quiet || now < until) return null;
      if (now < until + GAP[e.p] * m.gap) { heard = null; return null; }
      const text = choose(kind, now); heard = null; if (!text) return null;
      const ms = readingTime(text); said.set(text, now); next.set(kind, now + e.wait * m.gap); showing = now; until = now + ms / 1000;
      return { kind, text, ms };
    },
    /** The line was taken down early. */
    cut(now) { if (now < until) until = now; },
    get speaking() { return showing; },
  };
}

/** What the hero is doing that no event says: reads a plain snapshot a few times a second and returns the kinds that have just begun. */
export function createWatch() {
  let low = false, still = 0, fast = 0, high = 0, crowd = 0, last = null, fight = null, marks = new Map();
  const FAR = 24;
  return {
    /** A marked blow was announced; it lands `wind` seconds from now. */
    marked(src, now, wind) { marks.set(src, now + wind); if (marks.size > 24) marks.delete(marks.keys().next().value); },
    /** Is this hit that blow? */
    wasMarked(src, now) { const at = marks.get(src); const yes = at != null && now > at - .35 && now < at + .7; if (yes) marks.delete(src); return yes; },
    /** Blows were exchanged with `foe` here. */
    exchange(foe, x, z, now) { fight = { foe, x, z, t: now }; },
    over(foe) { if (!foe || fight?.foe === foe) fight = null; marks.delete(foe); },
    /** s = {alive, hp 0..1, x, z, level, riding, gliding, foes:[{level, d}], foeAlive(id)} */
    step(s, now) {
      const out = [], dt = last ? Math.min(1, now - last.t) : 0, moved = last ? Math.hypot(s.x - last.x, s.z - last.z) : 0, v = dt > 0 ? moved / dt : 0;
      last = { x: s.x, z: s.z, t: now };
      if (!s.alive || v > 60) { still = fast = high = 0; low = false; fight = null; return out; } // fallen, or set down elsewhere
      if (!low && s.hp < .2) { low = true; out.push('low'); } else if (low && s.hp > .4) low = false;
      if (fight && now - fight.t > 12) fight = null;
      if (fight && now - fight.t > 1.5 && v > 3 && Math.hypot(s.x - fight.x, s.z - fight.z) > FAR) { const on = s.foeAlive(fight.foe); fight = null; if (on) out.push('flee'); }
      still = moved > .05 || fight ? 0 : still + dt; if (still > 50) { still = -120; out.push('idle'); }
      fast = s.riding && v > 12 ? fast + dt : 0; if (fast > 4) { fast = -1e3; out.push('ride'); }
      high = s.gliding ? high + dt : 0; if (high > 3.5) { high = -1e3; out.push('glide'); }
      const wall = s.foes.filter((f) => f.d < 24 && f.level >= s.level + 5).length;
      if (wall >= 3 && !crowd) out.push('outmatched'); crowd = wall >= 3 ? 1 : wall ? crowd : 0;
      return out;
    },
  };
}

/**
 * Where a line of w x h may stand without touching anything in `taken` ([{l,t,r,b}], CSS px). Columns are tried in order, each
 * from its lowest place up; the nearest free place to `keep` wins if the line is already up. -> {x, y} or null.
 */
export function placeLine({ w, h, columns, taken, keep = null, pad = 6 }) {
  const free = (x, y) => !taken.some((o) => x < o.r + pad && x + w > o.l - pad && y < o.b + pad && y + h > o.t - pad);
  if (keep && free(keep.x, keep.y)) return keep;
  for (const c of columns) for (let y = c.bottom - h; y >= c.top; y -= 8) if (free(c.x, y)) return { x: c.x, y };
  return null;
}
