// The ladder in words. Pure: what the window, the strip in Character and the card of a new unlock say.
import { UNLOCKS, ladder, nextUnlocks, openedBetween, spoken } from '../../../shared/unlocks.js';
import { MAX_LEVEL, OATH_BY_ID } from '../../../shared/oaths.js';

export const KINDS = { power: 'Power', companion: 'Companion', space: 'A place of your own', road: 'The roads', mode: 'A new mode', place: 'Hidden' };
const levels = (n) => `${n} level${n === 1 ? '' : 's'} to go`;
/** Rows for the window. A hidden entry says so and no more. */
export const ladderRows = (level) => ladder(level).map((u) => ({
  id: u.id, level: u.level, state: u.state, name: u.name, what: u.what, kind: KINDS[u.kind], how: u.state === 'open' ? u.how : '', go: u.state === 'open' && u.go.window !== 'ladder' ? u.go : null,
  tag: u.state === 'open' ? 'Yours' : levels(u.togo),
}));
/** The short form: what was opened last and the next two steps. */
export function ladderStrip(level) {
  const rows = ladderRows(level), at = rows.findIndex((r) => r.state !== 'open');
  return at < 0 ? rows.slice(-3) : rows.slice(Math.max(0, at - 1), at + 2);
}
/** The card for everything opened after `told`: one thing in full, or several by name. null when there is nothing to tell. */
export function unlockCard(told, level) {
  const list = openedBetween(told, level); if (!list.length) return null;
  const top = list.at(-1), next = nextUnlocks(level)[0], then = next ? `Next: ${spoken(next, level).name}, level ${next.level}.` : 'That was the last of them.';
  if (list.length === 1) return { kicker: top.id === 'old-camp' ? 'Something is waiting' : 'Now yours', title: top.name, what: top.what, how: top.how, go: top.go, then };
  if (list.length === 2) return { kicker: 'Now yours', title: list.map((u) => u.name).join(' and '), what: list[0].what, how: list[0].how, go: list[0].go, then };
  return { kicker: 'Now yours', title: `${list.length} things`, what: `${list.slice(-3).map((u) => u.name).join(', ')}${list.length > 3 ? ' and more' : ''}.`, how: 'They stay with you. The road ahead says how to use each.', go: { label: 'See the road ahead', window: 'ladder' }, then };
}
/** What can be said of the familiar, from `you.ladder`. */
export function familiarView(you, level, oath, shrines = new Set()) {
  const f = you?.ladder?.familiar, can = (id) => UNLOCKS.some((u) => u.id === id && u.level <= level);
  if (!f || !can('familiar')) return null;
  const shapes = can('shapes') ? [oath, ...[...shrines].filter((o) => o !== oath && OATH_BY_ID[o])].map((o) => ({ oath: o, name: OATH_BY_ID[o]?.name ?? o, chosen: o === (f.oath ?? oath) })) : [];
  return { home: !!f.home, text: f.home ? 'It waits at home until you call it.' : can('grown') ? 'It walks with you. Stand still in the wilds and it goes to what can be gathered.' : 'It walks with you, and keeps out of fights.', label: f.home ? 'Call it to you' : 'Send it home', option: f.home ? 'walk' : 'home', shapes };
}
export const levelLine = (level, xp, next) => (level >= MAX_LEVEL ? 'The highest level there is.' : next > 0 ? `${Math.max(0, Math.round(next - xp)).toLocaleString('en-US')} experience to level ${level + 1}` : '');
