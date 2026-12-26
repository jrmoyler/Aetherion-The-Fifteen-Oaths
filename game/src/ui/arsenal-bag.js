// Bag logic for the character window: ordering, filtering, weapon comparison and the record of what has been found.
// Pure (no DOM), so it is tested in node; the window and the codex tab draw from it.
import { weaponRating, weaponClassOf, allWeaponIds, weaponEntry, lookElement, RARITY_IDS } from '../three/forge/contract.js';
import { FAMILY_LABEL } from '../../../shared/arsenal.js';

export const BAG_SLOTS = 40; // the simulation's pack size
export const FILTERS = Object.freeze([['all', 'All'], ['weapon', 'Weapons'], ['armor', 'Armour'], ['use', 'Supplies'], ['other', 'Materials']]);
export const SORTS = Object.freeze([['pack', 'Pack order'], ['rarity', 'Rarity'], ['level', 'Level'], ['kind', 'Kind']]);
const rank = (item) => RARITY_IDS.indexOf(String(item?.rarity ?? 'common').toLowerCase());
const group = (item) => (item.kind === 'gear' ? (item.slot === 'weapon' || item.slot === 'offhand' ? 'weapon' : 'armor') : item.kind === 'consumable' ? 'use' : 'other');

/** The bag as shown: filtered, then ordered. Never changes what the simulation holds. */
export function bagView(items, { filter = 'all', sort = 'pack' } = {}) {
  let list = (items ?? []).filter(Boolean);
  if (filter !== 'all') list = list.filter((item) => group(item) === filter);
  if (sort === 'pack') return list;
  const by = { rarity: (a, b) => rank(b) - rank(a) || (b.lvl ?? 0) - (a.lvl ?? 0), level: (a, b) => (b.lvl ?? 0) - (a.lvl ?? 0) || rank(b) - rank(a), kind: (a, b) => `${group(a)}${a.slot ?? ''}${a.name}`.localeCompare(`${group(b)}${b.slot ?? ''}${b.name}`) }[sort];
  return [...list].sort(by);
}

const FORM = { melee: 'swing', thrust: 'thrust', sweep: 'sweep', projectile: 'shot', thrown: 'throw', deploy: 'deployed helper' };
const HAND = { right: 'one hand', both: 'two hands', off: 'off hand', worn: 'worn', placed: 'placed' };
const title = (text) => String(text ?? '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
/**
 * What a weapon does and how it compares with the one in hand.
 * @returns {{ lines: string[], dps: number, delta: number|null }} or null when the item is not a weapon
 */
export function weaponSummary(item, cls, oath, equipped = null) {
  const now = weaponRating(item, cls);
  if (!now) return null;
  const held = equipped && equipped.id !== item.id ? weaponRating(equipped, cls) : null;
  const entry = weaponEntry(item.arsenal), element = item.element ?? entry?.build?.element ?? null;
  const lines = [
    `${title(now.classId ?? weaponClassOf(item, cls).id)} · ${HAND[now.hand] ?? now.hand} · ${FORM[now.form] ?? now.form}`,
    `Reach ${now.range} m · every ${now.cooldown} s · ${now.damage} a hit`,
  ];
  if (element) lines.push(`Strikes with ${title(element)}`);
  return { lines, dps: now.dps, delta: held ? +(now.dps - held.dps).toFixed(1) : null, element: element ?? lookElement(item, oath) };
}

// ---------------------------------------------------------------- codex
const KEY = 'aetherion.arsenal.found';
/** Arsenal keys this player has held, kept on this device (the simulation does not record it). */
export function loadFound(storage = globalThis.localStorage) {
  try { return new Set(JSON.parse(storage?.getItem(KEY) ?? '[]')); } catch { return new Set(); }
}
/** Note every arsenal piece in the given items. Returns the keys that are new. */
export function noteFound(found, items, storage = globalThis.localStorage) {
  const fresh = [];
  for (const item of items) { const key = item?.arsenal; if (key && weaponEntry(key) && !found.has(key)) { found.add(key); fresh.push(key); } }
  if (fresh.length) try { storage?.setItem(KEY, JSON.stringify([...found])); } catch { /* private mode: the session still remembers */ }
  return fresh;
}
/** Every weapon in the game in codex order: `[{ label, entries: [{ key, name, built, element, found }] }]`. */
export function codexSections(found) {
  const sections = new Map();
  for (const key of allWeaponIds()) {
    const entry = weaponEntry(key), label = entry.build ? `Elemental · ${title(entry.build.element)}` : FAMILY_LABEL[entry.family] ?? title(entry.family);
    if (!sections.has(label)) sections.set(label, []);
    sections.get(label).push({ key, name: entry.name, built: !!entry.build, element: entry.build?.element ?? null, kind: entry.build?.kind ?? null, preview: entry.preview ?? null, found: found.has(key) });
  }
  return [...sections].map(([label, entries]) => ({ label, entries }));
}

// ---- the parts of the character window that arrive with this module (h is ui/dom.js's element builder)

/** Filter buttons and the order button's behaviour. Returns [[filter id, button]] so the window can mark the pressed one. */
export function bagToolbar({ h, toolbar, sortBtn, view, changed }) {
  const buttons = FILTERS.map(([id, label]) => { const b = h('button', { type: 'button', class: 'ae-btn', 'aria-pressed': String(id === view.filter) }, label); b.onclick = () => { view.filter = id; changed(); }; return [id, b]; });
  toolbar.prepend(...buttons.map(([, b]) => b));
  sortBtn.onclick = () => { view.sort = SORTS[(SORTS.findIndex(([id]) => id === view.sort) + 1) % SORTS.length][0]; changed(); };
  return buttons;
}

/** Under the studied piece: what a weapon does in this hero's hands, and what can be done with the piece. */
export function studyExtras({ h, study, item, equippedSlot, worn, character, send, confirm }) {
  const sum = weaponSummary(item, character.cls, character.oath, equippedSlot === 'weapon' ? null : worn.weapon), txt = study.querySelector('.txt');
  if (sum && txt) {
    txt.append(h('p', { class: 'dps' }, `${sum.dps} damage a second`, sum.delta ? h('em', { class: sum.delta > 0 ? 'up' : 'down' }, `${sum.delta > 0 ? '+' : '−'}${Math.abs(sum.delta)}`) : null));
    for (const line of sum.lines) txt.append(h('p', null, line));
  }
  // Buttons stay under the piece so touch and gamepad reach them without a hover.
  const acts = h('div', { class: 'acts' });
  const act = (label, run) => { const b = h('button', { type: 'button', class: 'ae-btn' }, label); b.onclick = run; acts.append(b); };
  if (equippedSlot) act('Unequip', () => send({ t: 'unequip', slot: equippedSlot }));
  else if (item.kind === 'gear') {
    act('Equip', () => send({ t: 'equip', item: item.id }));
    if (item.slot === 'weapon') act('Stow as second', () => send({ t: 'equip', item: item.id, slot: 'weapon2' }));
  } else if (item.kind === 'consumable') act('Use', () => send({ t: 'use', item: item.id }));
  if (!equippedSlot && item.id != null) act('Drop', async () => {
    const yes = confirm ? await confirm(`Drop ${item.name}?`, 'It is left on the ground here and may be gone when you return.', 'Drop it', 'Keep it') : true;
    if (yes) send({ t: 'drop', item: item.id });
  });
  if (acts.childElementCount) study.append(acts);
}
