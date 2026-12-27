// The Eteru catalogue (4,930 casts of the Ability Matrix) as game abilities.
// matrix-sync: docs/upgrades/ABILITY_MATRIX_SYNC.md. Pure data and functions: no three.js, no DOM, no Math.random.
//
// Every row carries `school` (one of the Matrix's 23) and `element` (the Oath force that school resolves to).
// A row is `playable` only when upstream's review gate and this game's own in-scene check both passed it;
// the rest are reference-only: the spellbook lists them, nothing can slot or cast them.
import { OATH_BY_ELEMENT, OATH_BY_ID, MAX_LEVEL } from '../oaths.js';
import { ABILITY_BY_ID } from '../abilities.js';
import { SLOT_BUDGET } from '../technique-tuning.js';
import { attuneTier } from '../covenant.js';
import { ETERU_TABLE, ETERU_PIN, ETERU_COUNT, ETERU_PLAYABLE } from './rows.generated.js';

export { ETERU_PIN, ETERU_COUNT, ETERU_PLAYABLE };

/** School -> Oath force. Same table as shared/ability-elements.js SCHOOL_ELEMENT (a test keeps them equal). */
export const ETERU_SCHOOL_ELEMENT = Object.freeze({
  fire: 'fire', frost: 'frost', storm: 'storm', water: 'water', earth: 'earth', crystal: 'earth', wind: 'wind', sound: 'wind',
  nature: 'nature', poison: 'poison', light: 'light', holy: 'light', cosmic: 'cosmic', gravity: 'cosmic', shadow: 'shadow',
  void: 'shadow', blood: 'blood', arcane: 'arcane', illusion: 'arcane', time: 'time', motion: 'time', tech: 'tech', force: 'tech',
});
export const ETERU_SCHOOLS = Object.freeze(Object.keys(ETERU_SCHOOL_ELEMENT));
const CAST = ['line', 'zone', 'self'], SCALE = ['small', 'medium', 'epic'], PLAY = ['once', 'loop', 'still'];
const CAST_ANIM = { line: 'cast3', zone: 'cast2', self: 'cast1' };

/** Tier of a cast: 0 small, 1 medium, 2 epic, 3 ultimate. Level, attunement and rift terms hang on it. */
export const ETERU_TIERS = Object.freeze([
  { id: 'small', label: 'Cantrip', level: 3, attune: 1, rifts: 0 },
  { id: 'medium', label: 'Working', level: 8, attune: 1, rifts: 0 },
  { id: 'epic', label: 'Great Working', level: 15, attune: 2, rifts: 1 },
  { id: 'ultimate', label: 'Ultimate', level: Math.min(25, MAX_LEVEL), attune: 4, rifts: 3 },
]);

let table = null, rows = null;
function load() {
  if (rows) return rows;
  table = JSON.parse(ETERU_TABLE);
  const f = Object.fromEntries(table.fields.map((k, i) => [k, i]));
  rows = table.rows.map((r) => {
    const school = table.schools[r[f.school]], cast = CAST[r[f.cast]];
    return Object.freeze({
      id: String(r[f.id]), uid: 'eteru/' + r[f.id], n: r[f.id], label: r[f.label], school, element: ETERU_SCHOOL_ELEMENT[school],
      cast, action: table.actions[r[f.action]], role: table.roles[r[f.role]], type: table.types[r[f.type]],
      scale: SCALE[r[f.scale]], playback: PLAY[r[f.playback]], ultimate: !!r[f.ultimate],
      range: r[f.range], minRange: r[f.minRange], zoneRadius: r[f.zoneRadius] || undefined, duration: r[f.duration],
      power: r[f.power], cooldown: r[f.cooldown], speed: r[f.speed] || undefined, contact: r[f.contact] < 0 ? undefined : r[f.contact],
      accent: table.accents[r[f.accent]], castAnim: CAST_ANIM[cast], playable: !!r[f.playable],
      tier: r[f.ultimate] ? 3 : r[f.scale],
    });
  });
  return rows;
}
/** Every row, in id order. Parses the table on first call. */
export const eteruRows = () => load();
export const isEteruId = (id) => typeof id === 'string' && id.startsWith('eteru/');
/** The upstream-shaped row behind 'eteru/<n>', or null. */
export function eteruRow(id) {
  if (!isEteruId(id)) return null;
  const n = Number(id.slice(6));
  return Number.isInteger(n) && n >= 1 && n <= ETERU_COUNT && String(n) === id.slice(6) ? load()[n - 1] : null;
}

// ---------- gameplay: upstream's eleven actions on the game's ability shapes
// Slot budgets are the game's own (shared/abilities.js); upstream power only leans a cast inside +-15%.
const SLOT_DAMAGE = SLOT_BUDGET.map((s) => s.damage);
const MEDIAN = { line: 37.1, zone: 42.9, ultimate: 77 };
const round = (v, p = 100) => Math.round(v * p) / p;
const DESC = {
  line: (a) => `Sweeps a ${a.range} m path with ${a.verb} force.`,
  zone: (a) => `Strikes a ${a.radius} m circle up to ${a.range} m away.`,
  dash: () => 'A burst of speed: haste for four seconds, with your element\'s boon.',
  haste: () => 'Quickens your stride for four seconds, with your element\'s boon.',
  ward: () => 'Raises your element\'s ward around you.',
  focus: () => 'Steadies the mind: other cooldowns run one second shorter.',
  heal: () => 'Restores a share of your health, then mends over three seconds.',
  empower: () => 'Calls your element\'s boon onto yourself.',
  sanctuary: () => 'Raises your element\'s ward around you.',
  debuff: (a) => `Lays ${a.verb} affliction over a ${a.radius} m circle; its status almost always takes hold.`,
  terrain: (a) => `Leaves a ${a.radius} m field that pulses three times.`,
};

const cache = new Map();
/** The catalogue entry for an Eteru id (what ABILITY_BY_ID holds), or null. Not yet tuned for a slot. */
export function eteruAbility(id) {
  if (cache.has(id)) return cache.get(id);
  const row = eteruRow(id);
  if (!row) return null;
  const oath = OATH_BY_ELEMENT[row.element] ?? Object.values(OATH_BY_ID).find((o) => o.element === row.element);
  const a = {
    id: row.uid, name: row.label, element: row.element, school: row.school, kind: 'ability', source: 'eteru', oath: oath.id,
    sourceCommit: ETERU_PIN, action: row.action, tier: row.tier, ultimate: row.ultimate, playable: row.playable,
    accent: row.accent, castAnim: row.castAnim, sourceShape: row.cast, sourceCooldown: row.cooldown, sourcePower: row.power,
    shape: row.cast, range: row.cast === 'self' ? 0 : row.range, radius: row.cast === 'zone' ? row.zoneRadius : row.cast === 'self' ? 4 : 1.2,
  };
  if (row.speed) a.speed = row.speed;
  if (row.action === 'heal') a.healing = true;
  if (row.action === 'terrain') { a.repeat = 3; a.interval = 1; }
  if (row.action === 'debuff') a.statusMul = 3;
  a.hint = a.desc = DESC[row.action]({ ...a, verb: row.school === 'storm' ? 'lightning' : row.school });
  cache.set(id, Object.freeze(a));
  return cache.get(id);
}

/** Damage of an Eteru cast in a slot (1..5). */
function slotDamage(row, slot) {
  if (row.cast === 'self') return 0;
  const lean = row.role === 'attack' ? Math.max(0.85, Math.min(1.15, row.power / (row.ultimate ? MEDIAN.ultimate : MEDIAN[row.cast]))) : 1;
  const share = row.action === 'debuff' ? 0.4 : row.action === 'terrain' ? 0.5 : 1;
  return Math.round(SLOT_DAMAGE[slot - 1] * (row.cast === 'zone' ? 0.85 : 1) * lean * share);
}

/** Why `p` ({oath, lvl, covenant, riftClears}) cannot use this cast yet: [] when it is open. Plain sentences. */
export function eteruLocks(p, row) {
  const out = [];
  if (!row.playable) return ['This cast is recorded for reference; it has not passed the in-world check yet.'];
  const tier = ETERU_TIERS[row.tier], own = OATH_BY_ID[p.oath]?.element === row.element;
  const home = OATH_BY_ELEMENT[row.element] ?? Object.values(OATH_BY_ID).find((o) => o.element === row.element);
  if ((p.lvl ?? 1) < tier.level) out.push(`Reach level ${tier.level}.`);
  const known = p.covenant?.attune?.[home.id]; // the simulation keeps xp; the client's view keeps {xp, tier}
  if (!own && (typeof known === 'object' && known ? known.tier ?? 0 : attuneTier(known ?? 0)) < tier.attune) {
    out.push(`Become ${['', 'acquainted with', 'practised in', 'versed in', 'a master of'][tier.attune]} ${home.name}'s element.`);
  }
  if ((p.riftClears ?? 0) < tier.rifts) out.push(`Close ${tier.rifts} rift${tier.rifts === 1 ? '' : 's'}.`);
  return out;
}
export const eteruUnlocked = (p, row) => eteruLocks(p, row).length === 0;

/**
 * An Eteru cast tuned for a hotbar slot (1..5), or null when it may not sit there. Ultimates take slot 5 only and
 * nothing else does. A cast outside the character's own element counts as foreign, so the covenant's limits apply.
 */
export function eteruForSlot(p, slot, id) {
  const row = eteruRow(id);
  if (!row || !p || !Number.isInteger(slot) || slot < 1 || slot > 5 || row.ultimate !== (slot === 5)) return null;
  const tuning = SLOT_BUDGET[slot - 1];
  if (!tuning || !eteruUnlocked(p, row)) return null;
  const a = eteruAbility(id), foreign = a.oath !== p.oath;
  return {
    ...a, ...(foreign && { foreign: a.oath }), slot: slot - 1, mana: tuning.mana, cooldown: tuning.cooldown,
    damage: slotDamage(row, slot), castTime: slot === 5 ? 0.9 : row.cast === 'zone' ? 0.45 : 0.25,
  };
}

/** Utility riders the cast adds on top of the native self boon. Called from the simulation's cast hook. */
export function eteruRider(ab) {
  if (ab?.source !== 'eteru') return null;
  if (ab.action === 'haste' || ab.action === 'dash') return { status: 'haste', dur: 4, mag: round(Math.max(0.2, Math.min(0.35, ab.sourcePower))) };
  if (ab.action === 'focus') return { trim: 1000 };
  return null;
}

// Other code looks casts up by id (remote casts, combat log, matrix contacts). Getters keep the 607-entry
// enumeration unchanged and build an entry only when someone asks for it.
let installed = false;
export function installEteru() {
  if (installed) return; installed = true;
  for (let n = 1; n <= ETERU_COUNT; n++) {
    const id = 'eteru/' + n;
    if (Object.hasOwn(ABILITY_BY_ID, id)) continue;
    Object.defineProperty(ABILITY_BY_ID, id, { get: () => eteruAbility(id), enumerable: false, configurable: true });
  }
}
installEteru();
