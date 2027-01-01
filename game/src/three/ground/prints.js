// What has pressed into soft ground around the player: boots, hooves, paws, claws, skids and craters, as a height map.
//
// The map wraps every `span` metres and is addressed by world position, so a print never moves when the player does: only
// the tiles that come into the window are wiped. Texels hold  r height (128 = untouched)  g when it was made  ba its slope.
// Age is read in the shader against one clock, so nothing is redrawn while prints grow soft; weather runs the clock faster.
import * as THREE from 'three';

/** Texels and metres per tier. Tiles are 128 texels. */
export const PRINT_TIERS = Object.freeze({ low: { size: 768, span: 24 }, medium: { size: 1024, span: 32 }, high: { size: 2048, span: 32 }, ultra: { size: 2048, span: 32 } });
/** Seconds a print stays as it was made, and when it is gone. The clock is a byte, so LIFE must leave room before 256. */
export const HOLD = 75, LIFE = 165;
const TILE = 128, RELIEF = .16, STEEP = 2, WRAP = 256;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const lumps = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j; return (hash(i, j) * (1 - f) + hash(i + 1, j) * f) * (1 - g) + (hash(i, j + 1) * (1 - f) + hash(i + 1, j + 1) * f) * g; };
/** What is left of a print `age` clock seconds old. The shader has the same curve. */
export const printFade = (age) => 1 - ease(HOLD, LIFE, age);
/** How fast prints fill: snow covers them, rain washes them out, a hard wind blows sand over them. */
export function wearRate(weather, wind = 0) { const k = weather?.intensity ?? 0; return 1 + (weather?.kind === 'snow' ? 2.2 * k : weather?.kind === 'rain' || weather?.kind === 'storm' ? 1.4 * k : 0) + clamp((wind - 5) / 6, 0, .6); }

// Each outline gives the distance inside it in metres (negative outside) at u across, v along, for a print `s` long.
const oval = (u, v, x, y, a, b) => { const p = (u - x) / a, q = (v - y) / b; return (1 - Math.sqrt(p * p + q * q)) * Math.min(a, b); };
const capsule = (u, v, x0, y0, x1, y1, r) => { const dx = x1 - x0, dy = y1 - y0, t = clamp(((u - x0) * dx + (v - y0) * dy) / (dx * dx + dy * dy), 0, 1); return r - Math.hypot(u - x0 - dx * t, v - y0 - dy * t); };
let weight = 1; // how deep this part of the outline goes
const OUTLINE = {
  // A boot: the ball broad and turned in, a waist that barely touches, the heel dug deepest.
  foot(u, v, s) {
    const ball = oval(u, v, .025 * s, .2 * s, .195 * s, .3 * s), heel = oval(u, v, -.01 * s, -.335 * s, .155 * s, .175 * s), waist = capsule(u, v, .025 * s, .05 * s, 0, -.3 * s, .125 * s);
    weight = heel > ball ? 1.1 : .8 + .28 * ease(.1, .45, v / s); if (waist > ball && waist > heel) { weight = .72; return waist; } return Math.max(ball, heel);
  },
  // Two toes of a cloven hoof, pointed ahead.
  hoof(u, v, s) { const w = Math.abs(u) - .2 * s, lean = .09 * s * (v / s + .2); weight = 1 + .15 * (v / s); return oval(w + lean, v, 0, 0, .165 * s, .5 * s); },
  paw(u, v, s) {
    weight = .85; let d = oval(u, v, 0, -.2 * s, .3 * s, .24 * s); const a = Math.abs(u);
    const toe = Math.max(oval(a, v, .13 * s, .3 * s, .1 * s, .16 * s), oval(a, v, .35 * s, .1 * s, .1 * s, .15 * s)); if (toe > d) { d = toe; weight = 1; }
    const nail = capsule(a, v, .15 * s, .44 * s, .17 * s, .52 * s, .025 * s); return nail > d ? nail : d;
  },
  claw(u, v, s) {
    weight = .8; const a = Math.abs(u); let d = oval(u, v, 0, -.08 * s, .14 * s, .16 * s);
    const toe = Math.max(capsule(u, v, 0, 0, 0, .44 * s, .06 * s), capsule(a, v, .04 * s, -.02 * s, .3 * s, .28 * s, .055 * s), capsule(u, v, 0, -.15 * s, 0, -.42 * s, .04 * s));
    if (toe > d) { d = toe; weight = 1 + .3 * ease(.2, .45, v / s); } return d;
  },
  // A heel dragged to a stop: deepest where it ends, with what it pushed heaped in front.
  skid(u, v, s) { weight = .35 + .65 * ease(-.5, .4, v / s); return capsule(u + .012 * Math.sin(v * 23), v, 0, -.5 * s + .05, 0, .5 * s - .05, .065 + .012 * lumps(v * 30, 3)); },
};
/** Across and along, how far the outline can reach from its centre for a length of 1, and how wide a margin it stirs up. */
const REACH = { foot: .6, hoof: .55, paw: .6, claw: .55, skid: .55, crater: 1.45 }, MARGIN = .07;

export class PrintField {
  constructor({ size, span }) {
    this.size = size; this.span = span; this.texel = span / size; this.tiles = size / TILE;
    this.data = new Uint8Array(size * size * 4); for (let i = 0; i < this.data.length; i += 4) { this.data[i] = this.data[i + 2] = this.data[i + 3] = 128; }
    this.used = new Uint8Array(this.tiles * this.tiles); this.clock = 1; this.tx = null; this.tz = null; this.jobs = []; this.at = 0;
    this.onRow = null; // (first texel, count) whenever texels change
  }
  get rect() { const t = this.texel * TILE; return [(this.tx ?? 0) * t, (this.tz ?? 0) * t, this.span]; }
  /** Keep the window over the player. What the new tiles held belonged to somewhere else. */
  centre(x, z) {
    const n = this.tiles, t = this.texel * TILE, tx = Math.round(x / t) - n / 2, tz = Math.round(z / t) - n / 2;
    if (tx === this.tx && tz === this.tz) return false;
    const ox = this.tx, oz = this.tz; this.tx = tx; this.tz = tz;
    if (ox != null) for (let j = tz; j < tz + n; j++) for (let i = tx; i < tx + n; i++) if (i < ox || j < oz || i >= ox + n || j >= oz + n) this.wipe(((j % n) + n) % n * n + ((i % n) + n) % n);
    return true;
  }
  wipe(tile) {
    if (!this.used[tile]) return; this.used[tile] = 0;
    const N = this.size, x = tile % this.tiles * TILE, y = (tile / this.tiles | 0) * TILE, d = this.data;
    for (let j = 0; j < TILE; j++) { const row = (y + j) * N + x; for (let i = row * 4, end = i + TILE * 4; i < end; i += 4) { d[i] = d[i + 2] = d[i + 3] = 128; d[i + 1] = 0; } this.onRow?.(row, TILE); }
  }
  inside(x, z, r = 0) { if (this.tx == null) return false; const [a, b, s] = this.rect; return x - r >= a && z - r >= b && x + r < a + s && z + r < b + s; }
  /** size: metres long (a crater's radius). depth: metres. side: 1 or -1 for the left and right of a pair. Returns false if out of reach. */
  stamp({ x, z, yaw = 0, kind = 'foot', size = .3, depth = .03, side = 1, rim = .4 }) {
    if (!REACH[kind] || ![x, z, yaw, size, depth].every(Number.isFinite) || size <= 0) return false;
    size = Math.min(size, kind === 'crater' ? 3.2 : 3.2); const r = size * REACH[kind] + MARGIN;
    if (!this.inside(x, z, r) || this.jobs.length > 96) return false;
    const t = this.texel, x0 = Math.floor((x - r) / t), z0 = Math.floor((z - r) / t), w = Math.ceil(2 * r / t) + 1;
    this.jobs.push({ x, z, sin: Math.sin(yaw), cos: Math.cos(yaw), kind, size, depth: Math.min(depth, RELIEF * .95), side: side < 0 ? -1 : 1, rim, x0, z0, w, row: 0, seed: hash(x, z) * 90 });
    return true;
  }
  /** Draw waiting prints, at most `budget` texels: a footprint is a few hundred, a crater is spread over several frames. */
  pump(budget = 30000) {
    while (budget > 0 && this.jobs.length) {
      const job = this.jobs[0], [a, b, s] = this.rect;
      // The window may have moved on while a crater waited.
      if (job.x0 * this.texel < a - 1e-6 || job.z0 * this.texel < b - 1e-6 || (job.x0 + job.w) * this.texel > a + s + 1e-6 || (job.z0 + job.w) * this.texel > b + s + 1e-6) { this.jobs.shift(); continue; }
      if (job.row < job.w) this.press(job, job.row); else this.lean(job, job.row - job.w);
      budget -= job.w; if (++job.row >= job.w * 2) this.jobs.shift();
    }
  }
  press(job, row) {
    const N = this.size, t = this.texel, d = this.data, now = Math.floor(this.clock) % WRAP, gz = job.z0 + row, sz = ((gz % N) + N) % N, { sin, cos, size, depth, kind, side, rim, seed } = job, n = this.tiles;
    const outline = OUTLINE[kind], wall = kind === 'skid' ? .035 : Math.min(.03, .009 + size * .02), lip = kind === 'foot' || kind === 'skid' ? .03 : .024 + size * .02;
    for (let i = 0; i < job.w; i++) {
      const gx = job.x0 + i, dx = (gx + .5) * t - job.x, dz = (gz + .5) * t - job.z, v = dx * sin + dz * cos, u = (dx * cos - dz * sin) * side;
      let h, near;
      if (kind === 'crater') {
        // A bowl, its lip thrown out further in some directions than in others.
        const r = Math.hypot(dx, dz) / size, throwN = lumps(Math.atan2(dz, dx) * 3.2 + seed, seed), ragged = r * (.9 + .22 * lumps(dx / size * 5 + seed, dz / size * 5));
        if (r > 1.42) continue; const bowl = ragged < 1 ? -(1 - ragged * ragged) * (.82 + .3 * lumps(dx * 9 + seed, dz * 9)) : 0;
        h = depth * (bowl + rim * (.5 + .9 * throwN) * Math.exp(-(((ragged - 1.04) / .13) ** 2)) + rim * .35 * (lumps(dx * 14, dz * 14 + seed) - .35) * ease(1.42, 1.05, r) * ease(.8, 1, r)); near = 1;
      } else {
        // A frayed edge: soft ground crumbles where it breaks.
        const inside = outline(u, v, size) + (lumps(dx * 60 + seed, dz * 60) - .5) * .008; near = ease(-MARGIN, -.02, inside); if (near <= 0) continue;
        const heap = kind === 'skid' ? .5 + 1.8 * ease(.25, .5, v / size) : .7 + .5 * lumps(u * 25 + seed, v * 25) + (v < 0 ? .25 : 0);
        h = inside > 0 ? -depth * weight * ease(0, wall, inside) : depth * rim * heap * ease(0, -.012, inside) * Math.exp(-((inside / lip) ** 2));
      }
      const sx = ((gx % N) + N) % N, k = (sz * N + sx) * 4, age = (now - d[k + 1] + WRAP) % WRAP, was = d[k] === 128 && !d[k + 1] ? 0 : (d[k] - 128) / 127 * RELIEF * printFade(age);
      // A later step flattens the lip of an earlier one; its own lip partly fills the older hollow.
      const next = h < 0 ? Math.min(h, was * .5 + h * .6) : was + h * (was < 0 ? .6 : 1 - clamp(was / RELIEF, 0, 1));
      d[k] = clamp(Math.round(128 + next / RELIEF * 127), 1, 255); d[k + 1] = now; this.used[(sz / TILE | 0) * n + (sx / TILE | 0)] = 1;
    }
  }
  lean(job, row) {
    const N = this.size, d = this.data, sz = (((job.z0 + row) % N) + N) % N, up = ((sz + N - 1) % N) * N, down = ((sz + 1) % N) * N, here = sz * N, k = RELIEF / 127 / (2 * this.texel) / STEEP * 127;
    for (let i = 0; i < job.w; i++) { const sx = (((job.x0 + i) % N) + N) % N, at = (here + sx) * 4; d[at + 2] = clamp(Math.round(128 + (d[(here + (sx + 1) % N) * 4] - d[(here + (sx + N - 1) % N) * 4]) * k), 1, 255); d[at + 3] = clamp(Math.round(128 + (d[(down + sx) * 4] - d[(up + sx) * 4]) * k), 1, 255); }
    const x = ((job.x0 % N) + N) % N, first = Math.min(job.w, N - x); this.onRow?.(here + x, first); if (first < job.w) this.onRow?.(here, job.w - first);
  }
  /** Let time pass, and clear away prints that have faded before their age comes round again. */
  tick(dt, rate = 1) {
    this.clock = (this.clock + dt * rate) % (WRAP * 4096);
    const all = this.used.length, n = Math.min(8, Math.ceil(all * dt / 10)); for (let i = 0; i < n; i++) { this.at = (this.at + 1) % all; if (this.used[this.at]) this.sweep(this.at); }
  }
  sweep(tile) {
    const N = this.size, x = tile % this.tiles * TILE, y = (tile / this.tiles | 0) * TILE, d = this.data, now = Math.floor(this.clock) % WRAP; let left = false;
    for (let j = 0; j < TILE; j++) { const row = (y + j) * N + x; let a = -1, b = 0; for (let i = 0; i < TILE; i++) { const k = (row + i) * 4; if (d[k] === 128 && !d[k + 1]) continue; if ((now - d[k + 1] + WRAP) % WRAP > LIFE) { d[k] = d[k + 2] = d[k + 3] = 128; d[k + 1] = 0; if (a < 0) a = i; b = i; } else left = true; } if (a >= 0) this.onRow?.(row + a, b - a + 1); }
    if (!left) this.used[tile] = 0;
  }
  /** Height of a print at a point, metres (tests and dust). */
  heightAt(x, z) { const N = this.size, sx = ((Math.floor(x / this.texel) % N) + N) % N, sz = ((Math.floor(z / this.texel) % N) + N) % N, k = (sz * N + sx) * 4; return d2h(this.data[k]) * printFade((Math.floor(this.clock) % WRAP - this.data[k + 1] + WRAP) % WRAP); }
}
const d2h = (b) => (b - 128) / 127 * RELIEF;

const blank = new THREE.DataTexture(new Uint8Array([128, 0, 128, 128]), 1, 1, THREE.RGBAFormat); blank.needsUpdate = true;
/** Shared by every ground material; safe to bind before anything has walked. */
export const printUniforms = { uPrintMap: { value: blank }, uPrintRect: { value: new THREE.Vector4(0, 0, 0, 0) }, uPrintClock: { value: 0 } };
/** printAt(world xz): height in metres (below zero is pressed), slope in x and z, and how much of it is left. */
export const PRINT_GLSL = /* glsl */`
uniform sampler2D uPrintMap; uniform vec4 uPrintRect; uniform float uPrintClock;
vec4 printAt(vec2 at) {
  vec2 q = at - uPrintRect.xy, edge = min(q, uPrintRect.z - q); float hem = smoothstep(.05, 1.6, min(edge.x, edge.y)) * uPrintRect.w;
  if (hem <= 0.) return vec4(0.);
  vec4 t = textureLod(uPrintMap, at / uPrintRect.z, 0.) * 255.; float age = mod(uPrintClock - t.g, ${WRAP}.), left = hem * (1. - smoothstep(${HOLD}., ${LIFE}., age));
  if (age > ${WRAP - 3}.) left = hem; // made within the second the clock is in
  return vec4((t.r - 128.) * ${(RELIEF / 127).toFixed(7)}, (t.ba - 128.) * ${(STEEP / 127).toFixed(7)}, 1.) * left;
}`;

/** The field as a texture that sends only the rows that changed. */
export function createPrintMap(tier) {
  const field = new PrintField(PRINT_TIERS[tier] ?? PRINT_TIERS.medium), map = new THREE.DataTexture(field.data, field.size, field.size, THREE.RGBAFormat); let whole = true;
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = map.minFilter = THREE.LinearFilter; map.generateMipmaps = false; map.needsUpdate = true;
  map.onUpdate = () => { whole = false; }; // the first upload carries everything
  field.onRow = (first, count) => { if (!whole) map.addUpdateRange(first * 4, count * 4); map.needsUpdate = true; };
  printUniforms.uPrintMap.value = map;
  return { field, map,
    sync() { const [x, z, s] = field.rect; printUniforms.uPrintRect.value.set(x, z, s, 1); printUniforms.uPrintClock.value = field.clock % WRAP; },
    restore() { whole = true; map.clearUpdateRanges(); map.needsUpdate = true; },
    dispose() { map.dispose(); printUniforms.uPrintMap.value = blank; printUniforms.uPrintRect.value.set(0, 0, 0, 0); } };
}
