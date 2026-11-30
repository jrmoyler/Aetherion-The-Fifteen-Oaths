// Fixed-size pools for the action-FX layer. Pure (typed arrays, no three.js) so allocation-free
// behaviour, eviction and integration are unit tested. A brawl never allocates: every emitter writes
// into one of a handful of preallocated stores, the oldest particle is overwritten when full.

/** Struct-of-arrays particle store with ballistic integration. */
export class ParticleStore {
  constructor(max) {
    this.max = Math.max(1, max | 0);
    const n = this.max;
    this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3);
    this.c = new Float32Array(n * 3);          // linear RGB at full life (already HDR-capped)
    this.age = new Float32Array(n); this.life = new Float32Array(n);
    this.size0 = new Float32Array(n); this.size1 = new Float32Array(n);
    this.gravity = new Float32Array(n); this.drag = new Float32Array(n);
    this.shape = new Float32Array(n); this.seed = new Float32Array(n);
    this.flicker = new Float32Array(n); this.swirl = new Float32Array(n);
    this.alpha = new Float32Array(n);          // peak opacity (used by the soft/alpha-blended store)
    this.cursor = 0; this.alive = 0;
    this.life.fill(0); this.age.fill(1);
  }
  isAlive(i) { return this.age[i] < this.life[i]; }
  /** Write one particle, overwriting the oldest slot when the store is full. Returns its index. */
  spawn(x, y, z, vx, vy, vz, o = {}) {
    let i = this.cursor;
    // prefer a free slot near the cursor; fall back to overwriting the cursor (oldest written)
    for (let k = 0; k < 8; k++) { const j = (this.cursor + k) % this.max; if (!this.isAlive(j)) { i = j; break; } }
    this.cursor = (i + 1) % this.max;
    if (!this.isAlive(i)) this.alive++;
    const j = i * 3;
    this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z;
    this.v[j] = vx; this.v[j + 1] = vy; this.v[j + 2] = vz;
    const c = o.color ?? [1, 1, 1];
    this.c[j] = c[0]; this.c[j + 1] = c[1]; this.c[j + 2] = c[2];
    this.age[i] = 0; this.life[i] = Math.max(1e-3, o.life ?? 0.5);
    this.size0[i] = o.size ?? 0.1; this.size1[i] = o.sizeEnd ?? this.size0[i];
    this.gravity[i] = o.gravity ?? 0; this.drag[i] = o.drag ?? 0;
    this.shape[i] = o.shape ?? 0; this.seed[i] = o.seed ?? Math.random();
    this.flicker[i] = o.flicker ?? 0; this.swirl[i] = o.swirl ?? 0;
    this.alpha[i] = o.alpha ?? 1;
    return i;
  }
  /** Advance every live particle. Returns the live count. */
  step(dt) {
    if (!(dt > 0) || !this.alive) return this.alive;
    let alive = 0;
    for (let i = 0; i < this.max; i++) {
      if (this.age[i] >= this.life[i]) continue;
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) continue;
      alive++;
      const j = i * 3, k = Math.exp(-this.drag[i] * dt);
      let vx = this.v[j] * k, vy = this.v[j + 1] * k - this.gravity[i] * dt, vz = this.v[j + 2] * k;
      const w = this.swirl[i];
      if (w) { const cs = Math.cos(w * dt), sn = Math.sin(w * dt); const x = vx * cs - vz * sn; vz = vx * sn + vz * cs; vx = x; }
      this.v[j] = vx; this.v[j + 1] = vy; this.v[j + 2] = vz;
      this.p[j] += vx * dt; this.p[j + 1] += vy * dt; this.p[j + 2] += vz * dt;
    }
    this.alive = alive;
    return alive;
  }
  /** 0 at birth .. 1 at death (1 for dead slots). */
  progress(i) { return this.life[i] > 0 ? Math.min(1, this.age[i] / this.life[i]) : 1; }
  clear() { this.age.fill(1); this.life.fill(0); this.alive = 0; this.cursor = 0; }
}

/**
 * Pool of reusable objects (meshes, emitters). `acquire()` returns a free item or, when every item is
 * busy, evicts the one acquired longest ago (calling `onEvict`) so a burst can never grow the pool.
 */
export class ObjectPool {
  constructor(create, max, { onEvict = null } = {}) {
    this.create = create; this.max = Math.max(1, max | 0); this.onEvict = onEvict;
    this.items = []; this.busy = new Map(); this.serial = 0;
  }
  acquire() {
    let item = this.items.find(it => !this.busy.has(it));
    if (!item && this.items.length < this.max) { item = this.create(this.items.length); this.items.push(item); }
    if (!item) {
      let oldest = null, at = Infinity;
      for (const [it, n] of this.busy) if (n < at) { at = n; oldest = it; }
      item = oldest; this.onEvict?.(item);
    }
    this.busy.set(item, ++this.serial);
    return item;
  }
  release(item) { this.busy.delete(item); }
  get inUse() { return this.busy.size; }
  forEach(fn) { this.items.forEach(fn); }
  releaseAll() { for (const it of [...this.busy.keys()]) { this.onEvict?.(it); this.busy.delete(it); } }
}

/** Fractional emission accumulator: `take(rate, dt)` returns whole particles due this frame. */
export class Emission {
  constructor() { this.acc = 0; }
  take(rate, dt) { this.acc += Math.max(0, rate) * Math.max(0, dt); const n = Math.floor(this.acc); this.acc -= n; return Math.min(n, 64); }
}
