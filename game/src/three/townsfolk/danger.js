// What a street knows about trouble: where moves are about to land (marks), where somebody keeps practising (rings) and
// where blood is up (fights). Fixed pools, plain numbers, no scene: citizens.js feeds it events and asks where to stand.
import { ABILITY_BY_ID } from '../../../../shared/abilities.js';
import { ULTIMATE_BY_ID } from '../../../../shared/ultimates.js';

/** How far each move is heard: a plain strike, a technique, the fifth, an ultimate. */
export const EARSHOT = [0, 10, 15, 21, 32];
const HEAT = [0, .55, 1.2, 2.2, 4];
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** How deep a point stands in a mark, in metres (negative: outside, by about that much). */
export function depth(m, x, z) {
  const px = x - m.x, pz = z - m.z, d = Math.hypot(px, pz);
  if (m.shape === 'circle') return m.r - d;
  const along = px * m.dx + pz * m.dz, across = Math.abs(px * m.dz - pz * m.dx);
  if (m.shape === 'line') return Math.min(m.w / 2 - across, along + .6, m.r - along);
  const off = Math.abs(turn(Math.atan2(px, pz) - Math.atan2(m.dx, m.dz)));
  return Math.max(Math.min(m.r - d, (m.half - off) * Math.max(d, .4)), 1 - d);
}

/** The short way out of a mark, sideways to a line or a swing, outward from a circle. Writes {x, z, d} (unit direction, metres). */
export function wayOut(m, x, z, pad, side, out) {
  const px = x - m.x, pz = z - m.z, d = Math.hypot(px, pz);
  if (m.shape === 'circle' || (m.shape === 'cone' && m.half > 1.35)) {
    if (d < .05) { out.x = m.dz * side; out.z = -m.dx * side; } else { out.x = px / d; out.z = pz / d; }
    out.d = m.r + pad - d; return out;
  }
  const across = px * m.dz - pz * m.dx, s = Math.abs(across) < .08 ? side : Math.sign(across), along = px * m.dx + pz * m.dz;
  out.x = m.dz * s; out.z = -m.dx * s;
  out.d = (m.shape === 'line' ? m.w / 2 : Math.max(.8, along) * Math.tan(m.half)) + pad - Math.abs(across); return out;
}

export function makeDanger() {
  const pool = (n, make) => Array.from({ length: n }, make);
  const marks = pool(20, () => ({ shape: 'circle', x: 0, z: 0, dx: 0, dz: 1, r: 0, w: 0, half: 0, loud: 0, until: -1, src: null, foe: false }));
  const rings = pool(5, () => ({ shape: 'circle', x: 0, z: 0, dx: 0, dz: 1, r: 0, heat: 0, at: -99 }));
  const fights = pool(4, () => ({ x: 0, z: 0, r: 0, until: -1, on: false, won: false, ended: -99 }));
  const noise = { x: 0, z: 0, loud: 0, reach: 0, element: null, src: null, foe: false };
  const stalest = (list, key) => { let best = list[0]; for (const e of list) if (e[key] < best[key]) best = e; return best; };

  function mark(now, src, shape, x, z, r, secs, loud, foe, dx = 0, dz = 1, w = 0, half = 0) {
    let m = src != null ? marks.find((e) => e.src === src && e.until > now && e.shape === shape && Math.hypot(e.x - x, e.z - z) < 1.5) : null;
    m ??= stalest(marks, 'until');
    m.shape = shape; m.x = x; m.z = z; m.r = r; m.dx = dx; m.dz = dz; m.w = w; m.half = half; m.src = src; m.until = now + secs; m.loud = loud; m.foe = foe; return m;
  }
  /** Moves used again and again in one place push the crowd back a step at a time. */
  function warm(now, x, z, loud) {
    let ring = null; for (const e of rings) if (e.heat > 0 && Math.hypot(e.x - x, e.z - z) < 6) { ring = e; break; }
    if (!ring) { ring = stalest(rings, 'heat'); ring.x = x; ring.z = z; ring.heat = 0; }
    ring.x += (x - ring.x) * .35; ring.z += (z - ring.z) * .35; ring.heat = Math.min(8, ring.heat + HEAT[loud]); ring.at = now; return ring;
  }
  function fight(now, x, z, r, secs = 4.5) {
    let f = null; for (const e of fights) if (e.on && Math.hypot(e.x - x, e.z - z) < Math.max(14, e.r)) { f = e; break; }
    if (!f) { f = stalest(fights, 'until'); f.x = x; f.z = z; f.r = 0; f.won = false; }
    f.on = true; f.x += (x - f.x) * .4; f.z += (z - f.z) * .4; f.r = Math.max(f.r, r); f.until = Math.max(f.until, now + secs); return f;
  }
  return {
    marks, rings, fights, noise, mark, warm, fight,
    /** One cast or ultimate. `src` is where the caster stands (null: from the sky). Returns the noise it makes, or null. */
    cast(now, e, src, foe, great) {
      const ult = e.type === 'ult', a = ult ? ULTIMATE_BY_ID[e.id] : ABILITY_BY_ID[e.ability], own = !foe && String(e.ability ?? '');
      if (own && /^item\//.test(own)) return null;
      const loud = ult ? 4 : foe ? (great ? 3 : 2) : e.slot === 5 ? 3 : e.slot === 0 || /^(basic|pet)\//.test(own) ? 1 : 2;
      const ax = e.aim?.x ?? e.x ?? src?.x, az = e.aim?.z ?? e.z ?? src?.z, x = src?.x ?? ax, z = src?.z ?? az; if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
      let dx = e.dir?.x ?? e.dx ?? 0, dz = e.dir?.z ?? e.dz ?? 0; const l = Math.hypot(dx, dz); if (l > .01) { dx /= l; dz /= l; } else { dx = 0; dz = 1; }
      const shape = e.shape ?? a?.shape ?? (src ? 'self' : 'zone'), secs = (e.castTime ?? 0) + (ult ? a?.duration ?? 2 : 1) + (e.linger ?? 0) + (loud > 2 ? .6 : 0), range = a?.range || 0, wide = e.radius || a?.radius || 0;
      if (shape === 'line' || shape === 'projectile') mark(now, e.src, 'line', x, z, e.length ?? (foe && shape === 'line' ? wide || 8 : range || 14), secs, loud, foe, dx, dz, e.width ?? Math.max(1.4, Math.min(4, foe ? 1.4 : wide * 2)));
      else if (shape === 'cone' || shape === 'melee') mark(now, e.src, 'cone', x, z, Math.max(2.6, shape === 'cone' ? wide || range || 5 : range || 3), secs, loud, foe, dx, dz, 0, Math.min(1.5, e.angle ? e.angle / 2 : 1));
      else if (shape === 'zone' || shape === 'ring') mark(now, e.src, 'circle', ax, az, wide || 3, secs, loud, foe, dx, dz);
      else if (shape === 'self') mark(now, e.src, 'circle', x, z, Math.max(2, wide), secs, loud, foe, dx, dz);
      else mark(now, e.src, 'circle', ax, az, wide || 2.2, secs, loud, foe, dx, dz);
      if (!foe && src) warm(now, x, z, loud);
      noise.x = x; noise.z = z; noise.loud = loud; noise.reach = EARSHOT[loud]; noise.element = e.element ?? a?.element ?? null; noise.src = e.src ?? null; noise.foe = foe; return noise;
    },
    /** Let circles close and fights go cold. Calls ended(fight) once for each. */
    settle(now, dt, ended) {
      for (const r of rings) { if (now - r.at > 2.6) r.heat = Math.max(0, r.heat - dt * .6); const want = r.heat > .9 ? 1.7 + r.heat * .85 : 0; r.r += Math.max(-dt * 1.5, Math.min(dt * 2.2, want - r.r)); if (want === 0 && r.heat === 0) r.r = 0; }
      for (const f of fights) if (f.on && now > f.until) { f.on = false; f.ended = now; ended?.(f); }
    },
    /** The mark a body at (x, z) should leave, the deepest first. */
    under(now, x, z, pad) { let best = null, most = -pad; for (const m of marks) if (m.until > now) { const d = depth(m, x, z); if (d > most) { most = d; best = m; } } return best; },
    ring(x, z, k = 1) { for (const r of rings) if (r.r > .5 && Math.hypot(x - r.x, z - r.z) < r.r * k) return r; return null; },
    war(x, z, k = 1) { let best = null, near = Infinity; for (const f of fights) if (f.on) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r * k && d < near) { near = d; best = f; } } return best; },
  };
}
