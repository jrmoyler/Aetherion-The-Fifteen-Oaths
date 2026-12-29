// Bodies for summoned companions. The sim spawns a pet with `model: <ability id>`, which names no creature, so pets
// had no body at all. Until the sim sends an archetype (anything `creatureUrl` resolves is used as it is), this
// table gives each summoning technique an animal, and `petBody` falls back on the caster's element for any other.
export const PET_BODIES = Object.freeze({
  'foundry/crown-nursery': 'treant',     // a sapling of the grafted orchard
  'foundry/masque-of-doors': 'wraith',   // the masque: a small masked spirit
  'handcast/monowheel': 'construct',     // the wheel bot
  'handcast/drone': 'wisp',              // the sentinel drone: a floating core
  'foundry/court-of-eaves': 'raptor',    // the court that roosts under the eaves
});
const BY_ELEMENT = { fire: 'hound', frost: 'stag', storm: 'raptor', water: 'serpent', earth: 'boar', wind: 'raptor', nature: 'treant', poison: 'spider', light: 'wisp', cosmic: 'wisp', shadow: 'wraith', blood: 'hound', arcane: 'wisp', time: 'construct', tech: 'construct' };
export const PET_ARCHETYPES = Object.freeze(['hound', 'boar', 'stag', 'raptor', 'drake', 'golem', 'wraith', 'spider', 'serpent', 'construct', 'treant', 'wisp']);
/** Friendly colours: the body pale, the light a calm green, so a pet is never mistaken for a target. */
export const PET_TINT = Object.freeze({ body: '#cfd8d2', secondary: '#9fb4aa', accent: '#5fae8a', glow: '#8dffc0' });
export const PET_SCALE = .62;
// Authored standing height of each archetype in metres; a pet is scaled to stand a little over a metre.
const NATIVE = { hound: 1.12, boar: 1.32, stag: 2.1, raptor: 1.72, drake: 2.75, golem: 3.2, wraith: 2.75, spider: .95, serpent: 1.65, construct: 2.5, treant: 3.6, wisp: 1.9 };
export const petScale = (archetype) => Math.min(.8, Math.max(.3, 1.15 / (NATIVE[archetype] ?? 2)));

/** A summoned creature: the simulation names a real one, which then wears friendly colours and a companion's rank. */
export const petOf = (creature) => ({ ...creature, id: 'pet:' + creature.id, role: 'pet', tint: PET_TINT, pet: true });

/** → { archetype, creature } for a pet's `model`, or null when it is not a pet model we can dress. */
export function petBody(model, oath = 'oath-01', element) {
  const key = String(model ?? '');
  const archetype = PET_ARCHETYPES.includes(key) ? key : PET_BODIES[key] ?? BY_ELEMENT[element] ?? (key ? 'wisp' : null);
  if (!archetype) return null;
  return { archetype, creature: { id: 'pet:' + key, name: 'Companion', archetype, oath, role: 'pet', tint: PET_TINT, scale: petScale(archetype), pet: true } };
}
