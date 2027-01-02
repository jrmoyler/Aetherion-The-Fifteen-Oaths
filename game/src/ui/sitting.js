// What one sitting came to: kept as it happens, read back as "Last time" when the hero is picked up again (recap.js) and as
// one line in the menu. Counting is pure; the small store at the end belongs to this browser and is only ever a memory aid.
import { MATERIALS, STRUCTURES } from '../../../shared/crafting.js';

const KEYS = ['gathered', 'made', 'felled', 'mended', 'watches', 'minutes'];
const count = (v) => (Number.isFinite(v) && v > 0 ? Math.min(1e6, Math.floor(v)) : 0);
export const fresh = () => ({ ...Object.fromEntries(KEYS.map((k) => [k, 0])), from: 0, level: 0, raised: [] });
/** A tally read back from anywhere, whatever it holds. */
export function readTally(v) {
  const s = v && typeof v === 'object' ? v : {};
  return { ...Object.fromEntries(KEYS.map((k) => [k, count(s[k])])), from: count(s.from), level: count(s.level), raised: (Array.isArray(s.raised) ? s.raised : []).filter((k) => Object.hasOwn(STRUCTURES, k)).slice(0, 12) };
}
/** One event of the realm. `self(id)` tells whether it is about this hero. */
export function tally(t, e, self) {
  if (e.type === 'loot' && self(e.id)) for (const i of e.items ?? []) { if (Object.hasOwn(MATERIALS, i.id)) t.gathered += count(i.qty ?? 1); }
  else if (e.type === 'death' && self(e.killer) && !self(e.id)) t.felled++;
  else if (e.type === 'watch' && self(e.id)) t.watches++;
  else if (e.type === 'prop' && e.op === 'mend' && self(e.src)) t.mended++;
  else if (e.type === 'system' && /^Made: /.test(e.text ?? '')) t.made++;
  return t;
}
const some = (n, one, many = `${one}s`) => (n ? `${n} ${n === 1 ? one : many}` : '');
export const isEmpty = (t) => !(t.gathered || t.made || t.felled || t.mended || t.watches || t.raised.length || t.level > t.from);
/** One sentence, most visible results first. '' when nothing came of it. */
export function sentence(t) {
  if (isEmpty(t)) return '';
  const names = [...new Set(t.raised)].map((k) => STRUCTURES[k].name);
  const parts = [
    t.from && t.level > t.from ? `level ${t.from} to ${t.level}` : '',
    names.length > 3 ? `${names.slice(0, 2).join(', ')} and ${names.length - 2} more raised` : names.length ? `${names.join(', ')} raised` : '',
    t.mended ? `${some(t.mended, 'broken thing')} set right` : '', some(t.watches, 'night watch', 'night watches'), t.made ? `${some(t.made, 'thing')} made` : '', some(t.gathered, 'material') && `${some(t.gathered, 'material')} brought in`, t.felled ? `${some(t.felled, 'foe')} felled` : '',
  ].filter(Boolean).slice(0, 5);
  return `${t.minutes ? `${some(t.minutes, 'minute')}: ` : ''}${parts.join(', ')}.`.replace(/^./, (c) => c.toUpperCase());
}

const KEY = (c) => `aeth.last.${c.name}|${c.oath}|${c.cls}`;
/** Counts while the hero is in the world. {last: the sitting before this one, line(): this one so far}. */
export function createSitting(ui) {
  const { ctx, gs } = ui, self = (id) => gs.isSelf(id);
  let now = fresh(), seconds = 0, saved = 0, parts = null, who = null;
  const api = { last: '', line: () => sentence({ ...now, minutes: Math.round(seconds / 60) }) };
  function begin() {
    if (!gs.character || who === KEY(gs.character)) return;
    who = KEY(gs.character); now = fresh(); seconds = 0; parts = null;
    try { api.last = sentence(readTally(JSON.parse(localStorage.getItem(who) ?? 'null'))); } catch { api.last = ''; }
  }
  function keep() {
    if (!who) return;
    now.minutes = Math.round(seconds / 60);
    if (!isEmpty(now)) try { localStorage.setItem(who, JSON.stringify(now)); } catch { /* a full store only costs the reminder */ }
  }
  const offs = [
    ctx.bus.on('net:ev', (p) => { begin(); tally(now, p?.e ?? p, self); }),
    ctx.bus.on('net:you', () => {
      begin();
      const level = gs.level; if (level) { now.from ||= level; now.level = Math.max(now.level, level); }
      const mine = new Map((gs.you?.camp?.camps ?? []).filter((c) => c.mine).map((c) => [c.id, c.parts ?? []]));
      if (parts) for (const [id, list] of mine) { if (!parts.has(id)) now.raised.push('camp'); for (const k of list) if (!parts.get(id)?.includes(k)) now.raised.push(k); }
      if (gs.you?.camp) parts = new Map([...mine].map(([id, l]) => [id, [...l]]));
    }),
    ctx.addUpdate?.((dt) => { if (!gs.inGame || !(dt > 0)) return; seconds += Math.min(dt, 1); if (seconds - saved > 15) { saved = seconds; keep(); } }, 62),
  ];
  addEventListener('pagehide', keep);
  begin();
  api.dispose = () => { keep(); removeEventListener('pagehide', keep); for (const off of offs) off?.(); };
  return api;
}
