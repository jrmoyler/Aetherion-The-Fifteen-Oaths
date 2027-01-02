// Zones of one caster laid over each other: the newest is the one to read. When it lands, the older ones under it step back to
// a third of their light and their solids dissolve, so hero and foe are never looked at through three spells at once. What
// an old zone still does to the ground stays drawn, faintly. Nothing of the simulation is touched.
import { keepOf } from './fight-clarity.js';

export const STEP_BACK = .3, FADE = .4, CLOSE = .75;
/** Do two circles share enough ground that one is seen through the other? */
export const overlaps = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < (a.r + b.r) * CLOSE;
const rootOf = (h) => h?.view ?? h?.instance?.group ?? null;

export function createZoneOverlap() {
  const list = [];
  function paint(z) {
    const root = rootOf(z.handle); if (!root) return;
    root.traverse((o) => { if (!o.material) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (m.isNodeMaterial) continue; keepOf(m).value = z.keep; } });
  }
  function drop(i) { const z = list[i]; if (z.keep < 1) { z.keep = 1; paint(z); } list.splice(i, 1); }   // pooled: the next cast gets it whole
  return {
    /** at: where it lands; lands: seconds until the older ones under it begin to go. */
    add(handle, ab, by, at, lands) {
      if (!handle || ab.shape !== 'zone' || !at) return;
      const z = { handle, by, x: at.x, z: at.z, r: Math.max(1.5, ab.radius ?? 3), lands: Math.max(0, lands), keep: 1, want: 1, down: false };
      for (let i = list.length - 1; i >= 0; i--) if (list[i].handle === handle) drop(i);
      list.push(z); if (list.length > 24) drop(0);
    },
    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const z = list[i]; if (z.handle.done) { drop(i); continue; }
        if (!z.down && (z.lands -= dt) <= 0) { z.down = true; for (let k = 0; k < i; k++) if (list[k].by === z.by && overlaps(list[k], z)) list[k].want = STEP_BACK; }
        if (z.keep === z.want && z.want === 1) continue;
        z.keep = Math.max(z.want, z.keep - dt / FADE * (1 - STEP_BACK)); paint(z);
      }
    },
    clear() { while (list.length) drop(list.length - 1); },
    get list() { return list; },
  };
}
