// The parts of the prowess HUD that need no page: which finisher is at hand, and what the rank meter reads. Tested in node.
import { RANKS, STYLE, rankIndex } from '../../../shared/sim/prowess-rules.js';

export const SHOWN_WITHIN = 20; // metres from it at which the prompt already says to close in
/** What raised or cut the rank, in the player's words. */
export const WHY = { variety: 'Fresh technique', perfect: 'Perfect dodge', sidestep: 'Sidestepped', counter: 'Counterstrike', reaction: 'Reaction', heavy: 'Heavy strike', broke: 'Stance broken', finisher: 'Finisher', hurt: 'Hit taken' };

const gap = (p, a) => Math.hypot(a.position.x - p.position.x, a.position.z - p.position.z);
/** Inside the server's own limit, a little short of it: the hero has moved on by the time the press arrives. */
export const inReach = (p, o) => gap(p, o.actor) <= o.reach - 0.2 && Math.abs(o.actor.position.y - p.position.y) <= 3.5;

/** The nearest broken creature still open at `t` (seconds), or null; forgets the ones whose time ran out. */
export function openFor(open, at, p, t) {
  let best = null, bd = SHOWN_WITHIN;
  for (const [id, o] of open) {
    if (t >= o.until) { open.delete(id); continue; }
    const a = at(id); if (!a?.position || a.alive === false) continue;
    const d = gap(p, a); if (d < bd) { bd = d; best = { id, actor: a, ...o }; }
  }
  return best;
}
/** The letter for a meter value, and how far it stands towards the next one. */
export function STAGED(v) {
  const i = rankIndex(v), lo = STYLE.at[i], hi = STYLE.at[i + 1] ?? 100;
  return { rank: RANKS[i], frac: Math.max(0, Math.min(1, (v - lo) / (hi - lo))) };
}
