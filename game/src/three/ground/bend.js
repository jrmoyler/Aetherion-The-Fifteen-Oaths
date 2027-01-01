// What has pushed the grass over around the player: everybody who wades through it, landings and blows. A small map of
// bend vectors, wrapped over the world like the prints (prints.js) and read by grass blades, flowers and ferns.
//
// A body parts the grass outward; what it has trodden stays down for a moment, rises over some seconds, swings a little
// past upright and is still. Ages are kept here and only the vector goes to the graphics card, so a blade needs one read.
import * as THREE from 'three';

/** Texels across and metres across, per tier. */
export const BEND_TIERS = Object.freeze({ low: { size: 72, span: 24 }, medium: { size: 128, span: 32 }, high: { size: 192, span: 32 }, ultra: { size: 192, span: 32 } });
/** Seconds trodden grass lies still, and when it stands again. A blast lies `stay` times as long. */
export const LIE = 1.3, RISE = 6.5;
const STEP = 8; // the window moves in steps of this many texels
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** How much of its bend is left in grass let go `age` seconds ago: below zero while it swings past upright. */
export function spring(age, stay = 1) {
  const u = (age / stay - LIE) / (RISE - LIE); if (u <= 0) return 1; if (u >= 1) return 0;
  return 1 - ease(0, .74, u) - (u > .62 ? .07 * Math.sin((u - .62) / .38 * Math.PI) : 0);
}
/** How hard a body of reach `r` pushes at distance `d`: all of it underfoot, nothing at the edge. */
export const pushAt = (d, r) => 1 - ease(.18 * r, r, d);
/** The shape of a blade, as the shader bends it: a tilt at the root and an even curve above it, so its length never
 * changes. Returns [how far along, how high] at t for a blade one metre long. */
export function bladeArc(t, tilt, curl) { const c = Math.max(curl, .02), a = tilt + c * t; return [(Math.cos(tilt) - Math.cos(a)) / c, (Math.sin(a) - Math.sin(tilt)) / c]; }

export class BendField {
  constructor({ size, span }) {
    const n = size * size; this.size = size; this.span = span; this.texel = span / size; this.data = new Uint8Array(n * 4).fill(128);
    this.x = new Float32Array(n); this.z = new Float32Array(n); this.age = new Float32Array(n); this.stay = new Float32Array(n).fill(1);
    this.rows = new Uint8Array(size); this.dirty = new Uint8Array(size); this.tx = null; this.tz = null;
  }
  get rect() { return [(this.tx ?? 0) * this.texel, (this.tz ?? 0) * this.texel, this.span]; }
  /** Keep the window over the player; what slides into it belonged to somewhere else. */
  centre(x, z) {
    const N = this.size, tx = (Math.round(x / this.texel / STEP) - N / STEP / 2) * STEP, tz = (Math.round(z / this.texel / STEP) - N / STEP / 2) * STEP;
    if (tx === this.tx && tz === this.tz) return; const ox = this.tx, oz = this.tz; this.tx = tx; this.tz = tz; if (ox === null) return;
    for (let row = 0; row < N; row++) {
      if (!this.rows[row]) continue; const gz = tz + ((row - tz) % N + N) % N, whole = gz < oz || gz >= oz + N;
      for (let col = 0; col < N; col++) { const gx = tx + ((col - tx) % N + N) % N; if (whole || gx < ox || gx >= ox + N) this.put(row * N + col, 0, 0); }
      this.dirty[row] = 1;
    }
  }
  put(k, x, z) { this.x[k] = x; this.z[k] = z; this.age[k] = 0; this.stay[k] = 1; this.data[k * 4] = 128.5 + x * 127; this.data[k * 4 + 1] = 128.5 + z * 127; }
  /**
   * Push outward from x, z within `r` metres. `power` 0..1; `dt` lets it give way over a few frames (omit for a blow, which
   * is at once). Grass already trodden keeps the way it lies: that is what makes a trail.
   */
  push(x, z, r, power = 1, dt = null, stay = 1) {
    if (this.tx === null || !(r > 0) || !(power > 0) || !Number.isFinite(x + z)) return false; r = Math.min(r, this.span * .3);
    const N = this.size, t = this.texel, x0 = Math.max(this.tx, Math.floor((x - r) / t)), x1 = Math.min(this.tx + N - 1, Math.floor((x + r) / t)), z0 = Math.max(this.tz, Math.floor((z - r) / t)), z1 = Math.min(this.tz + N - 1, Math.floor((z + r) / t)), k = dt === null ? 1 : 1 - Math.exp(-dt * 16);
    for (let j = z0; j <= z1; j++) {
      const row = (j % N + N) % N, dz = (j + .5) * t - z;
      for (let i = x0; i <= x1; i++) {
        const dx = (i + .5) * t - x, d = Math.hypot(dx, dz); if (d >= r) continue;
        const at = row * N + (i % N + N) % N, want = pushAt(d, r) * Math.min(1, power), left = spring(this.age[at], this.stay[at]); let px = this.x[at] * left, pz = this.z[at] * left; const have = Math.hypot(px, pz);
        if (want < have && want < .2) continue;
        if (want > have) {
          const size = have + (want - have) * k, ux = d > 1e-3 ? dx / d : 1, uz = d > 1e-3 ? dz / d : 0;
          if (have < .35 || dt === null) { px += (ux * want - px) * k; pz += (uz * want - pz) * k; }
          const now = Math.hypot(px, pz) || 1; px *= size / now; pz *= size / now;
        }
        const was = this.stay[at]; this.put(at, clamp(px, -1, 1), clamp(pz, -1, 1)); this.stay[at] = Math.max(stay, have > want ? was : 1);
        this.rows[row] = this.dirty[row] = 1;
      }
    }
    return true;
  }
  tick(dt) {
    const N = this.size;
    for (let row = 0; row < N; row++) {
      if (!this.rows[row]) continue; let left = false;
      for (let k = row * N, end = k + N; k < end; k++) {
        if (this.x[k] === 0 && this.z[k] === 0) continue; const age = this.age[k] += dt, stay = this.stay[k]; left = true; if (age < LIE * stay) continue;
        this.dirty[row] = 1; if (age >= RISE * stay) { this.put(k, 0, 0); continue; }
        const s = spring(age, stay); this.data[k * 4] = 128.5 + this.x[k] * s * 127; this.data[k * 4 + 1] = 128.5 + this.z[k] * s * 127;
      }
      if (!left) this.rows[row] = 0;
    }
  }
  /** The bend at a point (tests): [x, z]. */
  at(x, z) { const N = this.size, k = ((Math.floor(z / this.texel) % N + N) % N * N + (Math.floor(x / this.texel) % N + N) % N) * 4; return [(this.data[k] - 128) / 127, (this.data[k + 1] - 128) / 127]; }
}

const blank = new THREE.DataTexture(new Uint8Array([128, 128, 128, 128]), 1, 1, THREE.RGBAFormat); blank.needsUpdate = true;
/** Shared by all that bends; safe to bind before anybody has walked. */
export const bendUniforms = { uBendMap: { value: blank }, uBendRect: { value: new THREE.Vector4(0, 0, 1, 0) } };
/** bendAt(world xz): which way growth is pushed there, and how far over (length 0..1). */
export const BEND_GLSL = /* glsl */`
uniform sampler2D uBendMap; uniform vec4 uBendRect;
vec2 bendAt(vec2 at) {
  vec2 q = at - uBendRect.xy, e = min(q, uBendRect.z - q); float hem = smoothstep(0., 1.5, min(e.x, e.y)) * uBendRect.w; if (hem <= 0.) return vec2(0.);
  return (textureLod(uBendMap, at / uBendRect.z, 0.).rg * 255. - 128.) / 127. * hem;
}`;
/** For a plant that is one instance: lays the whole of it over at its root. Needs transformed, instanceMatrix and BEND_GLSL. */
export const PLANT_BEND = /* glsl */`
  { vec2 over = bendAt(instanceMatrix[3].xz); float far_ = length(over);
    if (far_ > .004) {
      mat2 turn = mat2(instanceMatrix[0].xz, instanceMatrix[2].xz); float tall = max(position.y, 0.), lie = min(far_, 1.) * 1.22 * mix(.55, 1., smoothstep(0., .3, tall));
      transformed.y -= tall * (1. - cos(lie)); transformed.xz += (over / far_ * turn) * (tall * sin(lie) * length(instanceMatrix[1].xyz) / dot(turn[0], turn[0]));
    } }`;

/** The field as a texture that sends only the rows that changed. */
export function createBendMap(tier) {
  const field = new BendField(BEND_TIERS[tier] ?? BEND_TIERS.medium), N = field.size, map = new THREE.DataTexture(field.data, N, N, THREE.RGBAFormat), waiting = new Uint8Array(N); let whole = true;
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = map.minFilter = THREE.LinearFilter; map.generateMipmaps = false; map.needsUpdate = true;
  map.onUpdate = () => { whole = false; waiting.fill(0); };
  bendUniforms.uBendMap.value = map;
  return { field, map,
    sync(still) {
      const [x, z, s] = field.rect; bendUniforms.uBendRect.value.set(x, z, s, still ? 0 : 1);
      for (let row = 0; row < N; row++) if (field.dirty[row]) { field.dirty[row] = 0; if (!whole && !waiting[row]) { waiting[row] = 1; map.addUpdateRange(row * N * 4, N * 4); } map.needsUpdate = true; }
    },
    restore() { whole = true; map.clearUpdateRanges(); waiting.fill(0); map.needsUpdate = true; },
    dispose() { map.dispose(); bendUniforms.uBendMap.value = blank; bendUniforms.uBendRect.value.set(0, 0, 1, 0); } };
}
