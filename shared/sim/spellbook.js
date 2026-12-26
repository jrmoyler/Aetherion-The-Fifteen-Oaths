// matrix-sync: the Eteru spellbook inside the simulation. It keeps no state of its own: what a character may
// slot follows from level, Oath, attunement and rifts closed (shared/eteru/index.js), so old saves need nothing.
import { applyStatus } from './combat.js';
import { restoreLoadout } from './loadout.js';
import { eteruRider, isEteruId } from '../eteru/index.js';

export const id = 'spellbook';

/** A saved hotbar that carries Eteru casts is rebuilt once the character's standing is known. */
export function join(S, p, saved) {
  if (Array.isArray(saved?.loadout) && saved.loadout.some(isEteruId)) p.hotbar = [p.hotbar[0], ...restoreLoadout(p.oath, p.cls, saved.loadout, p).slice(1)];
}

/** Utility riders: haste for movement casts, a one-second trim of the other cooldowns for focus casts. */
export function cast(S, p, ab, slot) {
  const rider = eteruRider(ab);
  if (!rider) return;
  if (rider.status) applyStatus(S, p, rider.status, rider.dur, rider.mag, p);
  if (rider.trim && p.cds) {
    for (let i = 1; i < p.cds.length; i++) if (i !== slot) p.cds[i] = Math.max(S.t, p.cds[i] - rider.trim);
    p.youDirty = true;
  }
}
