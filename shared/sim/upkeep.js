// The running cost of an Oath (shared/oath-costs.js): a small measure that techniques draw on, and a small price when it is
// gone. Kept in play only: every visit begins full, and a save knows nothing of it. Wanderers pay as players do.
import { COSTS, DRY } from '../oath-costs.js';

export const id = 'cost';
const held = (p) => (p.cost ??= { n: COSTS[p.oath].max, at: -1e9, bare: 0, x: p.x, z: p.z, dodge: p.mo?.iAt ?? -1e9 });

/** A technique is released: draws one measure and returns what the blow is worth. */
export function pay(S, p, ab, slot) {
  const c = COSTS[p.oath]; if (!c) return 1;
  const v = held(p); v.at = S.t; p.youDirty = true;
  if (v.n >= 1) { v.n--; return 1; }
  if (c.dry === 'weak') return 1 - DRY.weak;
  if (c.dry === 'bare') v.bare = S.t + 4000;
  else if (c.dry === 'dear') p.mp = Math.max(0, p.mp - (ab.mana ?? 0) * DRY.dear);
  else if (c.dry === 'own') { if (p.hp > p.mhp * .25) p.hp -= p.mhp * DRY.own; } else if (p.cds?.[slot] > S.t) p.cds[slot] += (p.cds[slot] - S.t) * DRY.slow;
  return 1;
}
const add = (p, v, c, n) => { const was = Math.floor(v.n); v.n = Math.min(c.max, v.n + n); if (Math.floor(v.n) !== was) p.youDirty = true; };
/** A plain strike landed. */
export function fed(p) { const c = COSTS[p.oath]; if (c?.back === 'cut') add(p, held(p), c, .5); }
/** What a hero who has run dry takes on top. */
export const exposed = (S, p) => (p.cost?.bare > S.t ? 1 + DRY.bare : 1);

export function tick(S, dt) {
  for (const p of S.players.values()) {
    const c = COSTS[p.oath]; if (!c || !p.hotbar) continue;
    const v = held(p), far = Math.hypot(p.x - v.x, p.z - v.z); v.x = p.x; v.z = p.z;
    if (c.back === 'step' && p.mo?.iAt > v.dodge) { v.dodge = p.mo.iAt; add(p, v, c, 1); }
    if (v.n >= c.max) continue;
    const fast = c.back === 'rest' ? S.t - v.at > 3000 : c.back === 'still' ? far < dt * .5 : c.back === 'move' ? far > dt * 2 : false;
    add(p, v, c, dt / c.every * (fast ? 2.5 : 1));
  }
}
export const sig = (p) => Math.floor(p.cost?.n ?? -1);
export function view(p) { const c = COSTS[p.oath]; return c ? { label: c.name, n: Math.floor(held(p).n), max: c.max } : null; }
