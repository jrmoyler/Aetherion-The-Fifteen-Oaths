// The one place that says what an ability's element is.
//
// Two notions, both kept:
//   element  one of the fifteen Oath forces (shared/oaths.js). The simulation uses it: the status a hit
//            applies (ELEMENT_STATUS), the reactions it can trigger (REACTIONS), innate modifiers (ELEMENT_MOD).
//   school   one of the 23 Ability Matrix elements. Presentation and grouping use it (FX_PALETTE, the grimoire),
//            and so do Matrix catalysts. Fifteen schools share their name with an Oath force; the eight newer
//            ones each belong to the Oath that already names them ("Earth & Crystal", "Wind & Sound", ...).
//
// Rule every ability obeys (checked by tests and by the catalog generator): its school belongs to its element's
// family. A "crystal" cast is always an Earth cast in the simulation; nothing is filed under an Oath whose
// family does not contain its school.
//
// Pure data and functions: no three.js, no DOM, no simulation state.

/** The fifteen Oath forces, in Oath order. */
export const ELEMENTS = Object.freeze([
  'fire', 'frost', 'storm', 'water', 'earth', 'wind', 'nature', 'poison', 'light', 'cosmic', 'shadow', 'blood', 'arcane', 'time', 'tech',
]);

const school = (id, label, element, color, verb, glyph) => Object.freeze({
  id, label, element, primary: id === element, color, verb, icon: id, glyph,
});

// glyph: one 24x24 SVG path, drawn with a 2 px round stroke and no fill (see game/src/ui/abilities/element-badge.js).
// color: the badge colour in sRGB. It is the `mid` tone of the same school in game/src/three/fx-palette.js;
// a client test keeps the two in step.
/** The 23 schools. `element` is the Oath force a school resolves to in the simulation. */
export const SCHOOLS = Object.freeze({
  fire: school('fire', 'Fire', 'fire', '#ff8a2a', 'searing', 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z'),
  frost: school('frost', 'Frost', 'frost', '#8fe0ff', 'freezing', 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M12 6l-2-2M12 6l2-2M12 18l-2 2M12 18l2 2'),
  storm: school('storm', 'Lightning', 'storm', '#9aa6ff', 'crackling', 'M13 3L6 13h5l-1 8 8-11h-5z'),
  water: school('water', 'Water', 'water', '#3fd0e0', 'surging', 'M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11zM9 15a3 3 0 0 0 3 3'),
  earth: school('earth', 'Earth', 'earth', '#d7a25e', 'grinding', 'M3 19l5-9 3 4 3-7 7 12zM8 10l1 4M14 7l1 6'),
  crystal: school('crystal', 'Crystal', 'earth', '#d28cff', 'faceted', 'M12 3l6 6-6 12-6-12zM6 9h12M12 3l-2 6 2 12 2-12z'),
  wind: school('wind', 'Wind', 'wind', '#b8f0da', 'howling', 'M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h7'),
  sound: school('sound', 'Sound', 'wind', '#f0c890', 'resonant', 'M5 10v4M9 7v10M13 4v16M17 8v8M21 11v2'),
  nature: school('nature', 'Nature', 'nature', '#86d655', 'living', 'M5 20c0-9 5-15 15-16-1 10-6 15-15 16zM5 20l9-10'),
  poison: school('poison', 'Poison', 'poison', '#a8e03a', 'corrosive', 'M9 3h6M10 3v5l-5 9a3 3 0 0 0 3 4h8a3 3 0 0 0 3-4l-5-9V3M7 15h10'),
  light: school('light', 'Light', 'light', '#ffd77a', 'radiant', 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2'),
  holy: school('holy', 'Holy', 'light', '#ffe9a8', 'consecrated', 'M12 3v18M7 8h10M12 21c-4-2-6-5-6-9M12 21c4-2 6-5 6-9'),
  cosmic: school('cosmic', 'Cosmic', 'cosmic', '#9a72f4', 'astral', 'M12 3l2 6 6 1-5 4 2 7-5-4-5 4 2-7-5-4 6-1z'),
  gravity: school('gravity', 'Gravity', 'cosmic', '#7a62d8', 'gravitic', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM3 12c0-3 4-6 9-6M21 12c0 3-4 6-9 6M12 3v3M12 18v3'),
  shadow: school('shadow', 'Shadow', 'shadow', '#8a64c0', 'umbral', 'M15 3a9 9 0 1 0 6 13A7 7 0 0 1 15 3z'),
  void: school('void', 'Void', 'shadow', '#6a3aa8', 'hollow', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z'),
  blood: school('blood', 'Blood', 'blood', '#e0384e', 'sanguine', 'M12 3c3 5 5 7 5 11a5 5 0 0 1-10 0c0-4 2-6 5-11zM4 20h16'),
  arcane: school('arcane', 'Arcane', 'arcane', '#d080f0', 'shimmering', 'M12 3l8 5v8l-8 5-8-5V8zM12 3v18M4 8l16 8M20 8L4 16'),
  illusion: school('illusion', 'Illusion', 'arcane', '#f0a0e0', 'mirrored', 'M3 12c3-5 6-7 9-7s6 2 9 7c-3 5-6 7-9 7s-6-2-9-7zM12 9v6M9 12h6'),
  time: school('time', 'Time', 'time', '#e8c278', 'temporal', 'M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9'),
  motion: school('motion', 'Motion', 'time', '#a6d8ff', 'hurtling', 'M3 8h9M3 12h13M3 16h9M14 6l6 6-6 6'),
  tech: school('tech', 'Tech', 'tech', '#4fe6ea', 'kinetic', 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3'),
  force: school('force', 'Force', 'tech', '#ff9a5a', 'concussive', 'M4 12h10M10 6l6 6-6 6M19 5v14'),
});
export const SCHOOL_IDS = Object.freeze(Object.keys(SCHOOLS));

/** School -> Oath force. */
export const SCHOOL_ELEMENT = Object.freeze(Object.fromEntries(SCHOOL_IDS.map((id) => [id, SCHOOLS[id].element])));
/** Oath force -> its schools, the primary one first. */
export const ELEMENT_SCHOOLS = Object.freeze(Object.fromEntries(ELEMENTS.map((el) => [
  el, Object.freeze(SCHOOL_IDS.filter((id) => SCHOOLS[id].element === el).sort((a, b) => (b === el) - (a === el))),
])));

/** Element shown to players: the Oath's own label ("Earth & Crystal") is in oaths.js; this is the single force. */
export const ELEMENT_LABEL = Object.freeze(Object.fromEntries(ELEMENTS.map((el) => [el, SCHOOLS[el].label])));

export const isElement = (v) => typeof v === 'string' && Object.hasOwn(SCHOOL_ELEMENT, v) && SCHOOL_ELEMENT[v] === v;
export const isSchool = (v) => typeof v === 'string' && Object.hasOwn(SCHOOLS, v);
/** True when `school` belongs to the family of `element`. */
export const schoolFits = (element, school) => isSchool(school) && SCHOOL_ELEMENT[school] === element;

// Damage that carries an id but no catalog entry (status ticks, world hazards).
const STATUS_ELEMENT = { burn: 'fire', poison: 'poison', bleed: 'blood' };
const LOOSE_ELEMENT = { lava: 'fire' };

/**
 * The Oath force of an ability. Accepts a catalog entry, a hotbar entry, an ultimate definition or a bare id.
 * `caster` (anything with `element`) answers for abilities that take the wielder's force: basic attacks, pets.
 * Returns one of ELEMENTS, or null when nothing decides it.
 */
export function elementOf(ability, caster = null) {
  const a = typeof ability === 'string' ? { id: ability } : ability;
  if (a) {
    if (isElement(a.element)) return a.element;
    if (isSchool(a.school)) return SCHOOL_ELEMENT[a.school];
    if (isSchool(a.element)) return SCHOOL_ELEMENT[a.element]; // a school name written into `element`
    const id = typeof a.id === 'string' ? a.id : '';
    if (id.startsWith('status/')) return STATUS_ELEMENT[id.slice(7)] ?? null;
    if (LOOSE_ELEMENT[id]) return LOOSE_ELEMENT[id];
  }
  return isElement(caster?.element) ? caster.element : isSchool(caster?.element) ? SCHOOL_ELEMENT[caster.element] : null;
}

/**
 * The school of an ability: its own, or the primary school of its element. A basic attack takes the
 * caster's force. Returns one of SCHOOL_IDS, or null.
 */
export function schoolOf(ability, caster = null) {
  const a = typeof ability === 'string' ? { id: ability } : ability;
  if (isSchool(a?.school)) return a.school;
  return elementOf(a, caster);
}

/** Everything a badge or a filter needs for one ability. */
export function categoryOf(ability, caster = null) {
  const element = elementOf(ability, caster), sch = schoolOf(ability, caster);
  if (!element || !sch) return null;
  const s = SCHOOLS[sch];
  return { element, school: sch, label: s.label, elementLabel: ELEMENT_LABEL[element], color: s.color, icon: s.icon, glyph: s.glyph, primary: s.primary };
}

/** Problems with one catalog entry's categorisation: [] when it is sound. `homeElement` is its Oath's force. */
export function categoryProblems(ability, homeElement = null) {
  const out = [];
  if (!isElement(ability?.element)) out.push('no element');
  if (!isSchool(ability?.school)) out.push('no school');
  if (out.length) return out;
  if (!schoolFits(ability.element, ability.school)) out.push(`school ${ability.school} is outside the ${ability.element} family`);
  if (homeElement && ability.element !== homeElement) out.push(`element ${ability.element} differs from its Oath (${homeElement})`);
  return out;
}

/** Filter a list of abilities by element and/or school (either may be null). */
export function filterByCategory(list, { element = null, school = null } = {}, caster = null) {
  return list.filter((a) => (!element || elementOf(a, caster) === element) && (!school || schoolOf(a, caster) === school));
}

/** Counts per element and per school for a list, for filter chips: {elements:{fire:3,…}, schools:{…}}. */
export function categoryCounts(list, caster = null) {
  const elements = {}, schools = {};
  for (const a of list) {
    const e = elementOf(a, caster), s = schoolOf(a, caster);
    if (e) elements[e] = (elements[e] ?? 0) + 1;
    if (s) schools[s] = (schools[s] ?? 0) + 1;
  }
  return { elements, schools };
}
