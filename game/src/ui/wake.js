// Where the fallen wake, worked out the way the simulation does it (shared/sim/index.js respawn, camp.js respawnAt):
// the nearest shrine they have attuned, or the camp where they last slept when that is nearer still.
import { OATHS, OATH_BY_ID } from '@shared/oaths.js';

/** -> {kind:'camp'|'shrine', name, label, distance, oath?} */
export function wakePlace({ pos, shrines, home, camps = [], duel = false }) {
  let best = null, bd = Infinity;
  for (const o of OATHS) {
    if (!shrines?.has?.(o.id)) continue;
    const d = Math.hypot(o.center[0] - pos.x, o.center[1] - pos.z);
    if (d < bd) { bd = d; best = o; }
  }
  if (!best) { best = OATH_BY_ID[home] ?? OATHS[0]; bd = Math.hypot(best.center[0] - pos.x, best.center[1] - pos.z); }
  const camp = duel ? null : camps.find((c) => c.wake);
  const cd = camp ? Math.hypot(camp.x - pos.x, camp.z - pos.z) : Infinity;
  if (camp && cd < bd) return { kind: 'camp', name: 'your camp', label: 'Wake at your camp', distance: cd };
  return { kind: 'shrine', oath: best.id, name: `the ${best.name} shrine`, label: `Return to the ${best.name} shrine`, distance: bd };
}
