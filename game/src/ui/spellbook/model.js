// matrix-sync: the spellbook's pure half. No DOM here, so node can test it.

/** Rows visible in a fixed-height virtual list: [first, last) with overscan, and the spacer heights around them. */
export function windowRange(scrollTop, viewport, rowHeight, count, overscan = 6) {
  const first = Math.max(0, Math.min(count, Math.floor(scrollTop / rowHeight) - overscan));
  const last = Math.max(first, Math.min(count, Math.ceil((scrollTop + viewport) / rowHeight) + overscan));
  return { first, last, before: first * rowHeight, after: (count - last) * rowHeight };
}

/** Thumbnail cell on upstream's 20 x 20 sheets (400 casts a sheet): {sheet, x, y} with x/y in percent. */
export function artCell(n) {
  const i = (n - 1) % 400;
  return { sheet: Math.floor((n - 1) / 400), x: (i % 20) / 19 * 100, y: Math.floor(i / 20) / 19 * 100 };
}

const hays = new WeakMap();
const norm = (s) => String(s ?? '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9#]+/g, ' ').trim();

/**
 * Indices of the rows that pass a filter, in id order.
 * filter: {text, element, school, shape, action, tier, playable, open}; `isOpen(row)` answers the last one.
 * A text of "#123" finds that cast; other text must match every word in the name, school or action.
 */
export function filterRows(rows, filter = {}, isOpen = () => true) {
  const text = norm(filter.text), id = /^#?(\d+)$/.exec(text)?.[1], words = id ? [] : text.split(' ').filter(Boolean), out = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (id && r.id !== id) continue;
    if (filter.element && r.element !== filter.element) continue;
    if (filter.school && r.school !== filter.school) continue;
    if (filter.shape && r.cast !== filter.shape) continue;
    if (filter.action && r.action !== filter.action) continue;
    if (filter.tier != null && filter.tier !== '' && r.tier !== Number(filter.tier)) continue;
    if (filter.playable && !r.playable) continue;
    if (filter.open && !(r.playable && isOpen(r))) continue;
    if (words.length) { let hay = hays.get(r); if (!hay) hays.set(r, hay = norm(`${r.label} ${r.school === 'storm' ? 'lightning storm' : r.school} ${r.element} ${r.action} ${r.type}`)); if (!words.every((w) => hay.includes(w))) continue; }
    out.push(i);
  }
  return out;
}

/** What you carry, then what you can slot now, then your own element by tier, then the rest. Book order within each. */
export function orderRows(rows, shown, { carried = [], isOpen = () => true, element = null } = {}) {
  const rank = new Map(shown.map((i) => { const r = rows[i], slot = carried.indexOf(r.uid); return [i, slot >= 0 ? slot - 10 : isOpen(r) ? 0 : (r.element === element ? 1 : 2) * 10 + (r.kind === 'mechanic' || r.kind === 'foundry' ? 9 : r.tier ?? 0)]; }));
  return [...shown].sort((a, b) => rank.get(a) - rank.get(b) || a - b);
}

/** A lock sentence cut down for the end of a row. */
export function shortLock(text = '') {
  const level = /^Reach level (\d+)/.exec(text), rifts = /^Close (\d+ rifts?)/.exec(text);
  return level ? `Level ${level[1]}` : rifts ? rifts[1] : /Foundry/.test(text) ? 'Foundry' : /acquainted|Learn it/.test(text) ? 'Covenant' : 'Locked';
}

/** Counts per school for the rows that pass everything except the school filter (for the chips). */
export function schoolCounts(rows, filter, isOpen) {
  const counts = {};
  for (const i of filterRows(rows, { ...filter, school: null }, isOpen)) counts[rows[i].school] = (counts[rows[i].school] ?? 0) + 1;
  return counts;
}

export const SCHOOL_LABEL = (s) => (s === 'storm' ? 'Lightning' : s[0].toUpperCase() + s.slice(1));
export const SHAPE_LABEL = { line: 'Path', zone: 'Circle', self: 'Self' };
export const ACTION_LABEL = { line: 'Strike along a path', zone: 'Strike a circle', dash: 'Dash', haste: 'Haste', ward: 'Ward', focus: 'Focus', heal: 'Heal', empower: 'Empower', sanctuary: 'Sanctuary', debuff: 'Affliction', terrain: 'Field' };
