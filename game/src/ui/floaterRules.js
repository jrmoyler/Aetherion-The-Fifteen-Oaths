// What the damage numbers do with each other: blows that land together are counted in one number, and there are never
// so many on the screen that they hide the fight. Pure (floaterRules.test.mjs); floaters.js draws.
export const MERGE_WINDOW = 0.2, MERGE_SPAN = 1.6, MAX_FLOATERS = 14, MAX_FLOATERS_SMALL = 8;
const counts = (k) => k === 'damage' || k === 'crit' || k === 'heal';
const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < 0.9;

/** The live number this blow belongs to: same body, same side of the fight, and struck within the window. A beam that never
 *  pauses starts a new number every MERGE_SPAN seconds, or its sum would never leave. */
export function mergeInto(live, f) {
  if (!counts(f.kind) || !(f.amount > 0)) return null;
  for (let i = live.length - 1; i >= 0; i--) {
    const o = live[i];
    if (o.t > MERGE_WINDOW || o.age > MERGE_SPAN || !counts(o.f.kind) || (o.f.kind === 'heal') !== (f.kind === 'heal')) continue;
    if (!!o.f.taken !== !!f.taken || !!o.f.own !== !!f.own) continue;
    if (f.id != null && o.f.id != null ? o.f.id === f.id : near(o.f, f)) return o;
  }
  return null;
}
/** Two blows as one: the sum, the stronger look, and how many it counts (each one makes it a little larger). */
export function sumOf(a, b) {
  const amount = a.amount + b.amount, hits = (a.hits ?? 1) + 1;
  return { ...a, amount, hits, kind: a.kind === 'crit' || b.kind === 'crit' ? 'crit' : a.kind, dot: !!(a.dot && b.dot), weight: Math.max(a.weight ?? 1, b.weight ?? 1), mhp: b.mhp ?? a.mhp, combo: b.combo ?? a.combo };
}
export const growth = (hits = 1) => 1 + Math.min(hits - 1, 8) * 0.05;
/** Words for a number: what you lose carries a minus, what you gain a plus. */
export function floaterText(f) {
  if (!counts(f.kind) || !(f.amount > 0)) return f.text ?? '';
  return (f.kind === 'heal' ? '+' : f.taken ? '\u2212' : '') + Math.round(f.amount);
}
/** Which number makes room for another: strangers' first, then ticks, then the oldest. What you take and your criticals go last. */
export function evict(live) {
  let at = 0, worst = -Infinity;
  for (let i = 0; i < live.length; i++) {
    const { f, t } = live[i], keep = (f.taken ? 4 : f.own ? 2 : 0) + (f.kind === 'crit' || f.kind === 'kill' ? 2 : 0) - (f.dot ? 1 : 0);
    if (t - keep * 10 > worst) { worst = t - keep * 10; at = i; }
  }
  return at;
}
