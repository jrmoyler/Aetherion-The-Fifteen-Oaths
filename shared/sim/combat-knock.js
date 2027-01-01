// Knock-back of creatures: a blow shoves what it hits away from whoever struck it. The shove is measured against the
// victim's own health, begins when the client's hit stop ends, and slides to rest over a fifth of a second. No dice are
// rolled here, so a fight plays the same with the same seed.
import { clamp } from './util.js';
import { statusKind } from './combat.js';
import { WORLD_HALF } from '../terrain.js';

/** How much of a shove each rank takes. A guardian stands through anything. */
export const KNOCK_GIVE = Object.freeze({ game: 1, common: 1, veteran: 0.8, elite: 0.45, boss: 0 });
/** chip: a smaller share of full health moves nobody. max: one blow. cap: all blows within a second, whoever lands them. */
export const KNOCK = Object.freeze({ chip: 0.015, base: 0.16, per: 2.8, max: 1.6, cap: 2, ms: 200, far: 6, shot: 0.6, hold: 150 });

/** Metres a blow worth `share` of full health moves a creature of this rank and girth. */
export function knockDistance(share, role = 'common', radius = 0.6) {
  if (!(share >= KNOCK.chip)) return 0;
  return Math.min(KNOCK.max, KNOCK.base + share * KNOCK.per) * (KNOCK_GIVE[role] ?? 1) * clamp(0.7 / Math.max(0.1, radius), 0.5, 1);
}

/** What holds its ground: pets, props, sentries, guardians and, for all but a gale, the helpers they call (that fight is measured around where they stand), the rooted,
 * the unhurtable, and whoever is mid-leap or committed to a marked blow. */
export function anchored(m, gale = 0) {
  if (m.k !== 'm' || !m.alive || m.own || m.inert || m.obj || m.script || (m.encounterOwner != null && !gale) || m.role === 'boss' || m.invuln || m.state === 'return' || !(m.speed0 > 0) || m.dash) return true;
  const c = m.casting;
  return !!(c && !c.done && (c.glide || c.mv !== m.basic)) || !!statusKind(m, 'root');
}

/** A blow landed. `least` is a shove the blow carries of its own (a gale), in metres. */
export function knock(S, src, m, amount, least = 0) {
  if (!src || !S.ents || anchored(m, least)) return 0;
  const dx = m.x - src.x, dz = m.z - src.z, d = Math.hypot(dx, dz);
  if (d < 1e-3) return 0;
  const near = d < KNOCK.far;
  const want = Math.max(knockDistance(amount / Math.max(1, m.mhp), m.role, m.radius) * (near ? 1 : KNOCK.shot), least);
  if (!(want > 0)) return 0;
  // Ten heroes on one wolf may not juggle it: what it was moved within the last second counts against the next shove.
  const spent = Math.max(0, (m.knocked ?? 0) - (S.t - (m.knockedAt ?? 0)) / 1000 * KNOCK.cap), room = Math.max(0, KNOCK.cap - spent);
  const go = least ? (room > 0 ? want : 0) : Math.min(want * (0.5 + 0.5 * room / KNOCK.cap), room);
  if (go < 0.04) return 0;
  m.knocked = spent + go; m.knockedAt = S.t;
  // A blade is seen to land a little after the blow is counted, and then both bodies hold still; a shot has neither wait.
  const k = m.knock, left = k ? 1 - ease(k.f) : 0, at = S.t + (near ? KNOCK.hold : 0);
  m.knock = { x: (k ? k.x * left : 0) + dx / d * go, z: (k ? k.z * left : 0) + dz / d * go, at: k && k.f === 0 ? Math.min(k.at, at) : at, f: 0, gale: least };
  return go;
}
const ease = (f) => 1 - (1 - f) * (1 - f);

/** One tick of the slide, before the creature thinks. It ends at the lip of a drop, at a bank, and at the end of the leash. */
export function slideKnock(S, m, dt) {
  const k = m.knock;
  if (S.t < k.at) return;
  if (anchored(m, k.gale)) { m.knock = null; return; }
  const was = ease(k.f); k.f = Math.min(1, k.f + dt * 1000 / KNOCK.ms);
  const part = ease(k.f) - was, dx = k.x * part, dz = k.z * part, x = m.x + dx, z = m.z + dz;
  if (k.f >= 1) m.knock = null;
  const from = S.groundY(m.x, m.z), rise = S.groundY(x, z) - from, len = Math.hypot(dx, dz);
  const out = m.home && Math.hypot(x - m.home.x, z - m.home.z), held = m.home && !m.roam && out > m.leash - 4 && out > Math.hypot(m.x - m.home.x, m.z - m.home.z);
  if (held || Math.abs(x) > WORLD_HALF - 2 || Math.abs(z) > WORLD_HALF - 2 || Math.abs(rise) > len * 1.3 + 0.12) { m.knock = null; return; }
  S.pushEnt(m, dx, dz);
  m.y += m.alt || 0;
}
