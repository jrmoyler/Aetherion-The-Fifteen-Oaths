// Keyboard rebinding over core/input.js BINDINGS. That table stays plain data; what the player changed is kept
// apart (localStorage) and written into the table's arrays, which the input module reads on every key press.
export const KEY_STORE = 'aetherion.keyBindings.v1';
export const SLOTS = 2; // a main key and an alternate

export const ACTION_LABELS = {
  forward: 'Move forward', back: 'Move back', left: 'Move left', right: 'Move right', jump: 'Jump', sprint: 'Sprint', dodge: 'Dodge roll',
  walkToggle: 'Walk / run', glide: 'Glide', mount: 'Mount', interact: 'Interact / speak',
  slot0: 'Basic attack', slot1: 'Technique II', slot2: 'Technique III', slot3: 'Technique IV', slot4: 'Technique V', slot5: 'Signature technique', ult: 'Oath Ultimate',
  swap: 'Swap weapons', potion: 'Restorative Draught', ether: 'Focus Ether', target: 'Cycle target', guide: 'Face the objective',
  map: 'World map', inventory: 'Character & bag', quest: 'Journal', mastery: 'Oath Mastery', records: 'Records', spellbook: 'Spellbook', covenant: 'Covenant', wilds: 'Craft', camp: 'Camp',
  chat: 'Chat', menu: 'Menu / release cursor',
};
const GROUP_OF = [
  ['Movement', ['forward', 'back', 'left', 'right', 'jump', 'sprint', 'dodge', 'walkToggle', 'glide', 'mount', 'interact']],
  ['Combat', ['slot0', 'slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'ult', 'swap', 'potion', 'ether', 'target', 'guide']],
  ['Windows', ['map', 'inventory', 'quest', 'mastery', 'records', 'spellbook', 'covenant', 'wilds', 'camp', 'chat', 'menu']],
];
/** Escape always leaves a menu; it cannot be given away or replaced. */
export const LOCKED = new Set(['menu']);
const REFUSED = /^(Escape|F\d{1,2}|Meta(Left|Right)|OS(Left|Right)|ContextMenu|PrintScreen|CapsLock|NumLock|ScrollLock|Pause|Unidentified|)$/;

const NAMES = {
  Space: 'Space', Tab: 'Tab', Enter: 'Enter', Escape: 'Esc', Backspace: 'Backspace', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']',
  Backslash: '\\', Semicolon: ';', Quote: '\'', Comma: ',', Period: '.', Slash: '/', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Alt', AltRight: 'Right Alt',
  Insert: 'Ins', Delete: 'Del', Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn',
};
/** What is printed on the key. */
export function keyLabel(code) {
  if (!code) return '';
  if (NAMES[code]) return NAMES[code];
  let m;
  if ((m = /^Key([A-Z])$/.exec(code))) return m[1];
  if ((m = /^Digit(\d)$/.exec(code))) return m[1];
  if ((m = /^Numpad(.+)$/.exec(code))) return `Num ${m[1]}`;
  return code;
}
export const actionLabel = (action) => ACTION_LABELS[action] ?? action.replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
/** Keys of an action as one string: "I / B". */
export const keysOf = (bindings, action) => (bindings?.[action] ?? []).map(keyLabel).join(' / ');
export const firstKey = (bindings, action) => keyLabel(bindings?.[action]?.[0]);

export const snapshot = (bindings) => Object.fromEntries(Object.entries(bindings).map(([a, codes]) => [a, [...codes]]));
const clean = (codes) => (Array.isArray(codes) ? codes : []).filter((c, i, all) => typeof c === 'string' && c.length <= 24 && !REFUSED.test(c) && all.indexOf(c) === i).slice(0, SLOTS);

/** Stored overrides for the actions that exist today; anything else in storage is dropped. */
export function readOverrides(raw, defaults) {
  let value; try { value = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { value = null; }
  const out = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return out;
  for (const action of Object.keys(defaults)) {
    if (LOCKED.has(action) || !Array.isArray(value[action])) continue;
    out[action] = clean(value[action]);
  }
  // One key, one action: a stored key that now belongs to a default elsewhere is given up by the default's owner.
  const taken = new Set(Object.values(out).flat());
  for (const action of Object.keys(defaults)) {
    if (action in out || LOCKED.has(action)) continue;
    if (defaults[action].some((c) => taken.has(c))) out[action] = defaults[action].filter((c) => !taken.has(c));
  }
  const seen = new Set();
  for (const action of Object.keys(out)) out[action] = out[action].filter((c) => !seen.has(c) && seen.add(c));
  return out;
}

/** Write defaults plus overrides into the live table, keeping its arrays (the input module holds the table itself). */
export function applyOverrides(target, defaults, overrides = {}) {
  for (const action of Object.keys(defaults)) {
    const next = overrides[action] ?? defaults[action];
    const list = target[action];
    if (Array.isArray(list)) { try { list.length = 0; list.push(...next); continue; } catch { /* frozen: replace below */ } }
    try { target[action] = [...next]; } catch { /* a frozen table keeps its defaults */ }
  }
  return target;
}

/** Only what differs from the defaults is stored, so new defaults reach old players. */
export function diff(bindings, defaults) {
  const out = {};
  for (const action of Object.keys(defaults)) {
    const a = bindings[action] ?? [], b = defaults[action];
    if (a.length !== b.length || a.some((c, i) => c !== b[i])) out[action] = [...a];
  }
  return out;
}

/** Other actions already on this key. */
export const conflicts = (bindings, action, code) => Object.keys(bindings).filter((a) => a !== action && bindings[a].includes(code));

/**
 * Put `code` in `slot` of `action`. A key in use elsewhere is refused unless `replace` is set, in which case the
 * other action gives it up. -> {ok, reason?: 'reserved'|'locked'|'conflict', with?: [action]}
 */
export function assign(bindings, action, slot, code, { replace = false } = {}) {
  if (!(action in bindings) || LOCKED.has(action)) return { ok: false, reason: 'locked' };
  if (REFUSED.test(code ?? '')) return { ok: false, reason: 'reserved' };
  const others = conflicts(bindings, action, code);
  if (others.some((a) => LOCKED.has(a))) return { ok: false, reason: 'reserved' };
  if (others.length && !replace) return { ok: false, reason: 'conflict', with: others };
  for (const a of others) { const list = bindings[a]; list.splice(list.indexOf(code), 1); }
  const list = bindings[action], at = list.indexOf(code);
  if (at >= 0) list.splice(at, 1);
  list[Math.min(Math.max(0, slot), list.length, SLOTS - 1)] = code;
  return { ok: true, with: others };
}
export function clear(bindings, action, slot) {
  if (!(action in bindings) || LOCKED.has(action)) return false;
  return bindings[action].splice(slot, 1).length > 0;
}
/** Actions that no key reaches. */
export const unbound = (bindings) => Object.keys(bindings).filter((a) => !bindings[a].length);

/** Sections for the settings list; actions this file has never heard of land in "Other". */
export function groups(bindings) {
  const known = new Set(GROUP_OF.flatMap(([, list]) => list));
  const out = GROUP_OF.map(([title, list]) => [title, list.filter((a) => a in bindings)]);
  const other = Object.keys(bindings).filter((a) => !known.has(a));
  if (other.length) out.push(['Other', other]);
  return out.filter(([, list]) => list.length);
}

/** The live binder used by the settings screen and by anything that prints a key. */
export function createKeybinds(table, storage) {
  const defaults = snapshot(table);
  const load = () => { try { return storage?.getItem(KEY_STORE); } catch { return null; } };
  const store = () => { try { const d = diff(table, defaults); if (Object.keys(d).length) storage?.setItem(KEY_STORE, JSON.stringify(d)); else storage?.removeItem(KEY_STORE); } catch { /* private browsing */ } };
  const subs = new Set();
  const changed = () => { store(); for (const fn of subs) { try { fn(); } catch (e) { console.warn(e); } } };
  applyOverrides(table, defaults, readOverrides(load(), defaults));
  return {
    table, defaults,
    label: (action) => firstKey(table, action),
    keys: (action) => keysOf(table, action),
    actionOf: (code) => Object.keys(table).find((a) => table[a].includes(code)) ?? null,
    assign(action, slot, code, opts) { const r = assign(table, action, slot, code, opts); if (r.ok) changed(); return r; },
    clear(action, slot) { if (clear(table, action, slot)) changed(); },
    reset() { applyOverrides(table, defaults); changed(); },
    get customised() { return Object.keys(diff(table, defaults)).length > 0; },
    onChange(fn) { subs.add(fn); return () => subs.delete(fn); },
  };
}
