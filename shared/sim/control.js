// The shared ceiling on being held (AETHERION_CANON/07 HYBRID_COMBAT): everything that stuns, freezes or roots one body, from
// whatever element or hand, draws on one budget. When it is spent the body stands firm for a while and cannot be held at all.
// Guardians are not in this table: combat.js turns every hold on them into a short slow.
/** cap: seconds held at most within any `window` seconds; firm: seconds of standing firm once the cap is reached. */
export const CONTROL = Object.freeze({
  hero: Object.freeze({ cap: 2, window: 8, firm: 3 }),
  creature: Object.freeze({ cap: 5, window: 8, firm: 3 }), // an authored profile: several heroes may still pin one wolf together, but never for good
});
const LEAST = 500; // ms
/** No one blow, pull or gust moves a body further than this, in metres. */
export const MOVED_MAX = 6;

/** What is left of a hold of `sec` seconds on this body. Nought: it stands firm. */
export function controlled(S, dst, sec, src = null) {
  // A guardian's fight is its own authored profile: each of its holds is painted or thrown where it can be stepped out of, none
  // is longer than the cap, and they neither spend the shared budget nor wait for it.
  if (dst.k === 'p' && (src?.lair || src?.encounterOwner)) return Math.min(sec, CONTROL.hero.cap);
  const rule = dst.k === 'p' ? CONTROL.hero : CONTROL.creature, c = (dst.ctl ??= { from: [], to: [], firm: 0 });
  if (S.t < c.firm) return 0;
  const since = S.t - rule.window * 1000, last = c.to.length - 1;
  while (c.to.length && c.to[0] <= since) { c.from.shift(); c.to.shift(); }
  let spent = 0; for (let i = 0; i < c.to.length; i++) spent += c.to[i] - Math.max(since, c.from[i]);
  // A second hold over one still running only adds what it adds.
  const end = last >= 0 && c.to.length ? Math.max(S.t, c.to[c.to.length - 1]) : S.t, room = rule.cap * 1000 - spent, want = S.t + sec * 1000 - end;
  if (want <= 0) return sec;
  const add = Math.min(want, room);
  // What would be left of it is a hiccup and not a hold: the body shrugs it off, and stands firm from here.
  if (add < want && add < LEAST) { c.firm = S.t + rule.firm * 1000; return 0; }
  if (end > S.t) c.to[c.to.length - 1] = end + add; else { c.from.push(S.t); c.to.push(S.t + add); }
  if (add >= room - 1) c.firm = end + add + rule.firm * 1000;
  return (end + add - S.t) / 1000;
}
/** A shove of (dx, dz), no longer than the ceiling allows. */
export function moved(dx, dz) { const l = Math.hypot(dx, dz), k = l > MOVED_MAX ? MOVED_MAX / l : 1; return [dx * k, dz * k]; }
