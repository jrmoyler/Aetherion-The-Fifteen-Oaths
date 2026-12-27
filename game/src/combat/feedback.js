// Combat feedback helpers: per-mesh hit flashes (overlay pass, no material mutation) and persistent
// status visuals attached to actors, synced from `status` events and snapshot/you `fx` lists.
import { Color } from 'three';

/** Server status id -> visual kind understood by vfx `status:<kind>`. */
export const STATUS_VISUAL = {
  burn: 'burning', chill: 'chilled', freeze: 'chilled', shock: 'shocked', stun: 'shocked', soak: 'soaked',
  root: 'rooted', poison: 'poisoned', gravity: 'gravity', weaken: 'cursed', bleed: 'bleeding', expose: 'hexed',
  slow: 'slowed', sunder: 'sundered', shield: 'shielded', invuln: 'shielded', haste: 'haste', regen: 'blessed', empower: 'empowered',
};
const IGNORE = new Set(['combat', 'stagger', 'radiant']);
const WHITE = new Color(0xffffff);
export const HERO_BLUSH = .22;

export class HitFlashes {
  constructor() { this.list = []; }
  // Private material clones prevent one hit from flashing every actor sharing a GLTF material.
  // `white`: the first third of the pulse is a white-hot emissive "pop" before it cools to the element tint.
  // A hero only blushes: the light is capped, so face, cloth and hands stay readable under any blow taken or warded.
  flash(actor, color = new Color(0xffffff), strength = 0.65, dur = 0.18, white = false) {
    const soft = actor?.kind === 'player'; if (soft) { strength = Math.min(strength, HERO_BLUSH); white = false; }
    actor?.root?.traverse?.((m) => {
      if (!m.isMesh || !m.material || m.isPoints || m.isSprite) return;
      const old = this.list.find((f) => f.m === m);
      if (old) { old.s = Math.max(strength, old.s * (1 - old.t / old.dur)); old.t = 0; old.dur = dur; old.c.copy(color); old.white = white; return; }
      const original = m.material;
      const list = Array.isArray(original) ? original : [original];
      if (!list.some((mat) => mat.emissive)) return; // unlit materials cannot pulse; skip the clone
      const materials = list.map((mat) => {
        // clone() drops the shader hooks: the body lost its rim light for the flash and a second program was compiled in mid-fight.
        const copy = mat.clone(); for (const hook of ['onBeforeCompile', 'customProgramCacheKey']) if (Object.hasOwn(mat, hook)) copy[hook] = mat[hook];
        return copy;
      });
      m.material = Array.isArray(original) ? materials : materials[0];
      this.list.push({ m, soft, t: 0, dur, s: strength, c: color.clone(), white, original, materials,
        base: materials.map((mat) => ({ color: mat.emissive?.clone(), intensity: mat.emissiveIntensity ?? 1 })) });
    });
  }
  /** Restore every flashed mesh immediately (teardown). */
  clear() { for (const f of this.list) { f.m.material = f.original; f.materials.forEach((m) => m.dispose()); } this.list.length = 0; }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const f = this.list[i]; f.t += dt;
      if (f.t >= f.dur || !f.m.parent) {
        f.m.material = f.original; f.materials.forEach((m) => m.dispose());
        this.list.splice(i, 1); continue;
      }
      const u = f.t / f.dur;
      const k = f.s * (1 - u) ** 2;
      const hot = f.white ? Math.max(0, 1 - u / 0.35) : 0;
      f.materials.forEach((mat, j) => {
        if (!mat.emissive) return;
        mat.emissive.copy(f.base[j].color).lerp(f.c, k);
        if (hot > 0) mat.emissive.lerp(WHITE, hot * 0.9);
        mat.emissiveIntensity = f.base[j].intensity + (f.soft ? 0 : k * 2 + hot * 1.5);
      });
    }
  }
}

export class StatusVisuals {
  constructor(ctx) { this.ctx = ctx; this.map = new Map(); }
  key(id, kind) { return `${id}|${kind}`; }
  /** Ensure a status visual on actor `id` for `dur` seconds (Infinity = until removed by sync). */
  ensure(id, statusId, dur) {
    if (IGNORE.has(statusId)) return;
    const kind = STATUS_VISUAL[statusId] ?? null; if (!kind) return;
    const actor = this.ctx.actors?.get?.(id); if (!actor || actor.alive === false) return;
    const k = this.key(id, kind); const now = performance.now() / 1000;
    const until = now + (Number.isFinite(dur) && dur > 0 ? dur : 9999);
    const cur = this.map.get(k);
    if (cur && !cur.h?.done) {
      // Snapshots refresh presence, not the effect clock. Restarting each snapshot
      // repeatedly rebuilds particles and prevents status animations progressing.
      cur.until = Math.max(cur.until, until); cur.seen = now; return;
    }
    const h = this.ctx.vfx?.status?.(actor, kind, Math.min(60, until - now)) ?? null;
    this.map.set(k, { id, kind, status: statusId, h, until, seen: now, born: now });
  }
  /** Sync from an authoritative list of status ids for an entity. */
  sync(id, list) {
    if (!Array.isArray(list)) return;
    const want = new Set(list.map((s) => STATUS_VISUAL[s]).filter(Boolean));
    for (const s of list) this.ensure(id, s, Infinity);
    const now = performance.now() / 1000;
    for (const [k, v] of this.map) if (v.id === id && !want.has(v.kind) && now - v.born > 0.6) { v.h?.stop?.(); this.map.delete(k); }
  }
  clear(id) { for (const [k, v] of this.map) if (v.id === id) { v.h?.stop?.(); this.map.delete(k); } }
  update() {
    const now = performance.now() / 1000;
    for (const [k, v] of this.map) if (now > v.until || v.h?.done) { if (!v.h?.done) v.h?.stop?.(); this.map.delete(k); }
  }
}
