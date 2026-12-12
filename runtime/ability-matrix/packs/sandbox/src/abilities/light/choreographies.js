/**
 * Light-element radiance choreographies.
 *
 * One small painter per cast, called every frame between `radiance.begin()`
 * and `radiance.end()`. Each derives every position from the cast's settings
 * (zoneRadius, length, height, ...) and its live state, so dragging a slider
 * mid-cast keeps the light on target. Record state is only the cast's dice.
 *
 *   paint(r, cast, st, c, g)
 *     r     LightRadiance painter (ray / beam / spoke / flare)
 *     cast  the owning ability (age, u, phase, origin, direction, _seed ...)
 *     st    the cast's per-frame pose state
 *     c     settings[id]
 *     g     settings.global
 */
const TAU = Math.PI * 2;

const WHITE = '#fff8e6';
const GOLD = '#ffd36b';
const AMBER = '#ffa83a';
const SPECTRUM = ['#ff4a4a', '#ff9a3a', '#ffe35a', '#5af07a', '#4ad8ff', '#5a7bff', '#b05aff'];

const sat = (v) => Math.max(0, Math.min(1, v));
const hash = (seed, i) => {
  const s = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return s - Math.floor(s);
};

/** 0 in travel, easing to 1 over `t` seconds of impact, scaled by the cast's fade. */
function strength(cast, st, t = 0.25) {
  if (st.phrase === 0) return 0;
  const rise = sat((cast.impactTime + (st.phrase === 2 ? 1 : 0)) / t);
  return rise * st.fade;
}

/* ---------------------------------------------------------------- aureole */

/** The sun-star is thrown, lands, and its light stands as a crown of shafts. */
export function paintAureole(r, cast, st, c, g) {
  const R = Math.max(0.3, c.zoneRadius);
  const cx = st.center.x;
  const cz = st.center.z;
  const star = cast.star;
  const sy = star && star.visible ? star.position.y : c.height * 1.15;
  const sx = star && star.visible ? star.position.x : cx;
  const sz = star && star.visible ? star.position.z : cz;
  const live = cast.isActive ? 1 : 0;
  const k = strength(cast, st) * live;
  const flight = st.phrase === 0 ? 0.45 * sat(cast.u * 2) * live : 0;
  const lum = (k + flight) * g.glow;
  if (lum <= 0.01) return;
  // The sun: a lens flare riding the star.
  r.flare(sx, sy, sz, R * 0.42, GOLD, 1.8 * lum, cast.age * 0.35);
  r.flare(sx, sy, sz, R * 0.16, WHITE, 2.6 * lum, -cast.age * 0.6);
  if (k <= 0.01) return;
  // Shafts: the star's light falls through the gilt crown to the rim.
  const n = 16;
  const spin = cast.age * 0.16 + cast._seed;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + spin;
    const reach = R * (i % 2 ? 0.78 : 1.06);
    const breathe = 0.85 + 0.15 * Math.sin(cast.age * 2.1 + i * 1.7);
    r.ray(sx, sy, sz, cx + Math.cos(a) * reach, 0.05, cz + Math.sin(a) * reach, R * 0.1 * (i % 2 ? 0.75 : 1), i % 2 ? GOLD : AMBER, 0.95 * k * breathe);
  }
  // A pillar of white light under the sun.
  r.beam(cx, 0.02, cz, sx, sy, sz, R * 0.16, WHITE, 0.55 * k);
  // The sunburst on the floor: long and short spokes, turning slowly.
  const m = 28;
  for (let i = 0; i < m; i++) {
    const a = (i / m) * TAU - spin * 0.6;
    const reach = R * (i % 2 ? 0.72 : 1.18) * (0.9 + 0.1 * Math.sin(cast.age * 3 + i));
    r.spoke(cx, 0.045, cz, cx + Math.cos(a) * reach, 0.045, cz + Math.sin(a) * reach, R * 0.07, i % 2 ? GOLD : WHITE, 0.8 * k);
  }
}

/* ---------------------------------------------------------------- caustic */

/** The lens throws a white-hot beam, splits it into a spectral fan and nets the floor in caustics. */
export function paintCaustic(r, cast, st, c, g) {
  if (!cast.isActive) return;
  const k = (st.phrase === 0 ? 0.55 + 0.45 * cast.u : 1) * st.fade * g.glow;
  if (k <= 0.01) return;
  const ox = st.origin.x;
  const oz = st.origin.z;
  const dx = st.dir.x;
  const dz = st.dir.z;
  const sx = st.side.x;
  const sz = st.side.z;
  const head = Math.max(0.5, st.phrase === 0 ? cast.length * cast.u : cast.length);
  const hx = ox + dx * head;
  const hz = oz + dz * head;
  const hy = 1.1 + 0.25 * Math.sin(Math.min(1, cast.u) * Math.PI);
  // The focused beam: caster's hand into the lens.
  r.beam(ox + dx * 0.5, 1.3, oz + dz * 0.5, hx, hy, hz, 0.2, WHITE, 1.3 * k);
  r.beam(ox + dx * 0.5, 1.3, oz + dz * 0.5, hx, hy, hz, 0.55, GOLD, 0.35 * k);
  r.flare(hx, hy, hz, 0.95 + 0.25 * st.pulse, WHITE, 2.4 * k, cast.age * 0.8);
  // Dispersion: seven spectral rays fan from the lens, wider after the beat.
  const spread = (st.phrase === 0 ? 0.1 : 0.36) * (st.phrase === 2 ? 1.0 : 1);
  const fan = st.phrase === 0 ? 1.2 : 3.4;
  for (let i = 0; i < 7; i++) {
    const t = (i - 3) / 3;
    const ang = t * spread + Math.sin(cast.age * 1.6) * 0.03;
    const fx = dx * Math.cos(ang) - dz * Math.sin(ang);
    const fz = dx * Math.sin(ang) + dz * Math.cos(ang);
    r.ray(hx, hy, hz, hx + fx * fan, hy - 0.75 + 0.1 * Math.abs(t), hz + fz * fan, 0.16, SPECTRUM[i], 1.1 * k);
  }
  // The caustic net on the floor under the beam: bright crossing threads that crawl.
  const n = 18;
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n;
    const along = head * f;
    const wob = Math.sin(cast.age * 2.4 + i * 2.1) * 0.35;
    const w = 0.5 + 0.45 * Math.sin(i * 1.3 + cast.age * 1.4);
    const bx = ox + dx * along + sx * wob;
    const bz = oz + dz * along + sz * wob;
    const lean = (i % 2 ? 1 : -1) * (0.55 + 0.2 * Math.sin(i + cast.age));
    r.spoke(bx - dx * 0.25 - sx * lean, 0.05, bz - dz * 0.25 - sz * lean, bx + dx * 0.25 + sx * lean, 0.05, bz + dz * 0.25 + sz * lean, 0.07 + 0.03 * w, i % 3 ? GOLD : WHITE, 1.1 * k);
  }
  if (st.phrase > 0) r.flare(hx, 0.3, hz, 1.5 * k, GOLD, 1.2 * k, 0);
}

/* --------------------------------------------------------------- filament */

/** Filaments run white-hot between the hand and the planted tip, and the tip flares. */
export function paintFilament(r, cast, st, c, g) {
  if (!cast.isActive) return;
  const k = (st.phrase === 0 ? 0.5 + 0.5 * cast.u : 1) * st.fade * g.glow;
  if (k <= 0.01) return;
  const ox = st.origin.x;
  const oz = st.origin.z;
  const dx = st.dir.x;
  const dz = st.dir.z;
  const sx = st.side.x;
  const sz = st.side.z;
  const reach = Math.max(0.5, st.phrase === 0 ? cast.length * cast.u : cast.length);
  const lanes = 5;
  const tipX = ox + dx * reach;
  const tipZ = oz + dz * reach;
  for (let l = 0; l < lanes; l++) {
    const lane = (l - (lanes - 1) / 2) * 0.32;
    const seg = 7;
    let px = ox + dx * 0.5 + sx * lane * 0.2;
    let pz = oz + dz * 0.5 + sz * lane * 0.2;
    let py = 1.3;
    for (let s = 1; s <= seg; s++) {
      const f = s / seg;
      const d = 0.5 + (reach - 0.5) * f;
      const braid = Math.sin(f * 11 + cast.age * 5 + l * 1.3) * 0.16 * Math.min(1, f * 3) * (1 - 0.6 * f);
      const nx = ox + dx * d + sx * (lane * (1 - 0.75 * f) + braid);
      const nz = oz + dz * d + sz * (lane * (1 - 0.75 * f) + braid);
      const ny = 1.3 - 0.95 * f + 0.1 * Math.sin(f * 9 + l);
      r.beam(px, py, pz, nx, ny, nz, 0.085, l % 2 ? WHITE : GOLD, 1.5 * k);
      px = nx;
      py = ny;
      pz = nz;
    }
    r.flare(px, py, pz, 0.28, WHITE, 1.3 * k, l);
  }
  // The planted end flares like a struck filament.
  r.flare(tipX, 0.4, tipZ, 1.1 + 0.2 * st.pulse, AMBER, 1.6 * k, cast.age * 0.9);
  r.flare(tipX, 0.4, tipZ, 0.5, WHITE, 2.4 * k, -cast.age);
  if (st.phrase > 0) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + cast._seed;
      const len = (i % 2 ? 1.2 : 2.1) * (0.8 + 0.2 * Math.sin(cast.age * 4 + i));
      r.spoke(tipX, 0.05, tipZ, tipX + Math.cos(a) * len, 0.05, tipZ + Math.sin(a) * len, 0.08, i % 2 ? GOLD : WHITE, 1 * k);
    }
  }
}

/* ----------------------------------------------------------- lattice flare */

/** Each terminal of the lattice is a lens flare; threads of light run between neighbours. */
export function paintLatticeFlare(r, cast, st, c, g) {
  const k = strength(cast, st, 0.35) * (cast.isActive ? 1 : 0) * g.glow;
  const posts = cast._foot;
  const n = Math.max(0, Math.min(posts?.length ?? 0, Math.round(c.latticeColumns)));
  if (k <= 0.01 || n < 2) return;
  const cx = st.center.x;
  const cz = st.center.z;
  const R = Math.max(0.2, c.zoneRadius);
  const ang = (i) => (i / n) * TAU + cast._seed;
  const tx = [];
  const ty = [];
  const tz = [];
  for (let i = 0; i < n; i++) {
    const f = cast._foot[i];
    const h = cast._tall[i] * 1.02;
    const ax = cast._axis[i];
    tx.push(f.x + ax.x * h);
    ty.push(Math.max(0.2, f.y + ax.y * h));
    tz.push(f.z + ax.z * h);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const pulse = 0.8 + 0.2 * Math.sin(cast.age * 3 + i * 1.9);
    r.flare(tx[i], ty[i], tz[i], R * 0.2, i % 2 ? GOLD : WHITE, 1.7 * k * pulse, cast.age * 0.5 + i);
    // Threads of light along the top ring, and a brace to the far post.
    r.beam(tx[i], ty[i], tz[i], tx[j], ty[j], tz[j], 0.09, WHITE, 1.2 * k);
    const far = (i + Math.floor(n / 2)) % n;
    r.beam(tx[i], ty[i], tz[i], tx[far], ty[far], tz[far], 0.05, GOLD, 0.75 * k);
    // Light spilling down each post to the floor.
    r.ray(tx[i], ty[i], tz[i], cx + Math.cos(ang(i)) * R * 0.5, 0.05, cz + Math.sin(ang(i)) * R * 0.5, 0.2, GOLD, 0.7 * k);
  }
  r.flare(cx, Math.max(...ty) * 0.92, cz, R * 0.34, WHITE, 2.2 * k, -cast.age * 0.4);
  const m = 20;
  for (let i = 0; i < m; i++) {
    const a = (i / m) * TAU + cast._seed + cast.age * 0.1;
    r.spoke(cx, 0.045, cz, cx + Math.cos(a) * R * (i % 2 ? 0.8 : 1.1), 0.045, cz + Math.sin(a) * R * (i % 2 ? 0.8 : 1.1), R * 0.045, i % 2 ? GOLD : AMBER, 0.85 * k);
  }
}

/* -------------------------------------------------------------- noon blade */

/** Noon: the sun stands overhead, drops a shaft onto the blade, and the edge burns white. */
export function paintNoonBlade(r, cast, st, c, g) {
  if (!cast.isActive) return;
  const ox = st.origin.x;
  const oz = st.origin.z;
  const dx = st.dir.x;
  const dz = st.dir.z;
  const sx = st.side.x;
  const sz = st.side.z;
  const reach = Math.max(0.5, cast.length * (st.phrase === 0 ? Math.max(0.15, cast.u) : 1));
  const k = (st.phrase === 0 ? 0.35 + 0.65 * cast.u : 1) * st.fade * g.glow;
  if (k <= 0.01) return;
  const px = ox + dx * reach;
  const pz = oz + dz * reach;
  // The zenith sun and the shaft it drops.
  const sky = 9;
  r.flare(px, sky, pz, 2.4, WHITE, 2.2 * k, cast.age * 0.2);
  r.beam(px, 0.02, pz, px, sky, pz, 0.85, GOLD, 0.55 * k);
  r.beam(px, 0.02, pz, px, sky, pz, 0.25, WHITE, 1.2 * k);
  // The edge: a white-hot cutting line along the sweep, the swing's arc on the floor.
  const sweep = Math.max(1.2, c.sweep);
  const swing = st.phrase === 0 ? 0.3 : 1 - 0.3 * sat(cast.impactTime);
  const seg = 9;
  let ax = px + sx * -sweep;
  let az = pz + sz * -sweep;
  let ay = 0.9;
  for (let s = 1; s <= seg; s++) {
    const f = s / seg;
    const lat = -sweep + 2 * sweep * f;
    const bx = px + sx * lat - dx * (1 - (2 * f - 1) * (2 * f - 1)) * sweep * 0.6;
    const bz = pz + sz * lat - dz * (1 - (2 * f - 1) * (2 * f - 1)) * sweep * 0.6;
    const by = 0.9 + 1.5 * Math.sin(f * Math.PI) * swing;
    r.beam(ax, ay, az, bx, by, bz, 0.13, WHITE, 1.6 * k);
    ax = bx;
    ay = by;
    az = bz;
  }
  // Hour-mark rays on the floor at the strike, a sundial of the noon cut.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const len = (i % 3 === 0 ? 3.1 : 1.9) * (0.9 + 0.1 * Math.sin(cast.age * 3 + i));
    r.spoke(px, 0.05, pz, px + Math.cos(a) * len, 0.05, pz + Math.sin(a) * len, 0.1, i % 3 === 0 ? WHITE : GOLD, 0.9 * k);
  }
  r.flare(px, 0.5, pz, 1.4, AMBER, 1.3 * k, 0);
}

/* ------------------------------------------------------------ photon well */

/** Photons stream in toward the bowl, then the well gives them back as a rising column of light. */
export function paintPhotonWell(r, cast, st, c, g) {
  if (!cast.isActive) return;
  const R = Math.max(0.3, c.zoneRadius);
  const cx = st.center.x;
  const cz = st.center.z;
  const n = 18;
  const k = st.fade * g.glow;
  if (k <= 0.01) return;
  if (st.phrase === 0) {
    // Drain: rays converge on the point from the rim.
    const e = sat(cast.u);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + cast._seed;
      const from = R * (1.15 - 0.4 * e);
      r.ray(cx + Math.cos(a) * from, 0.35, cz + Math.sin(a) * from, cx, 0.45, cz, 0.12, i % 2 ? GOLD : WHITE, 0.8 * e * k);
    }
    r.flare(cx, 0.5, cz, 0.3 + 0.8 * e, WHITE, 1.8 * e * k, cast.age);
    return;
  }
  const t = cast.impactTime + (st.phrase === 2 ? 1 : 0);
  const give = sat(t / 0.35);
  // Return: a column of white light and a spiral of rays leaving the bowl.
  r.beam(cx, 0.1, cz, cx, 2.5 + 5.5 * give, cz, R * 0.12, WHITE, 1.1 * give * k);
  r.beam(cx, 0.1, cz, cx, 2.5 + 5.5 * give, cz, R * 0.34, GOLD, 0.3 * give * k);
  r.flare(cx, 0.55, cz, R * 0.5, WHITE, 2.6 * give * k, cast.age * 0.5);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + cast.age * 0.5 + cast._seed;
    const lift = 0.9 + 1.1 * hash(cast._seed, i) + 0.25 * Math.sin(cast.age * 2.3 + i);
    r.ray(cx, 0.5, cz, cx + Math.cos(a) * R * 1.05, lift * give, cz + Math.sin(a) * R * 1.05, R * 0.07, i % 2 ? AMBER : GOLD, 0.9 * give * k);
  }
  const m = 24;
  for (let i = 0; i < m; i++) {
    const a = (i / m) * TAU - cast.age * 0.15;
    r.spoke(cx, 0.045, cz, cx + Math.cos(a) * R * (i % 2 ? 0.8 : 1.15), 0.045, cz + Math.sin(a) * R * (i % 2 ? 0.8 : 1.15), R * 0.045, i % 2 ? GOLD : WHITE, 0.8 * give * k);
  }
}
