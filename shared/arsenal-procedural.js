// Code-built elemental weapons: one of each kind for every Oath element. Pure data. The client builds the mesh
// from `build.kind` and `build.element` (game/src/three/forge), the simulation reads `family` and the element.
// A piece carried in another Oath's hand brings its own element to basic attacks, which is what makes it worth chasing.
import { OATHS } from './oaths.js';

const BLADE = ['grip.primary', 'edge.base', 'edge.tip'];
/**
 * PROCEDURAL_KINDS[kind] = how one kind is laid out, in metres. Origin at the grip, length along +Y, width X, thickness Z.
 *   family  arsenal family it belongs to (labels, weapon class)      hit   strike type, as in the Arsenal registry
 *   slot    gear slot it fills                                       hand  'right' | 'both' | 'off'
 *   dims    [x, y, z] overall size                                   grip  metres of the piece that lie below the grip (-Y)
 *   edge    [base, tip] heights of the striking part above the grip  muzzle  [x, y, z] where a shot leaves, if it shoots
 *   pair    true when a mirrored twin rides the other hand (grip.secondary)
 */
export const PROCEDURAL_KINDS = Object.freeze({
  blade: { label: 'Blade', family: 'swords', hit: 'slash', slot: 'weapon', hand: 'right', dims: [0.16, 1.05, 0.05], grip: 0.17, edge: [0.1, 0.88], sockets: BLADE },
  greatblade: { label: 'Greatblade', family: 'swords', hit: 'slash', slot: 'weapon', hand: 'both', dims: [0.34, 1.7, 0.07], grip: 0.36, edge: [0.14, 1.34], sockets: [...BLADE, 'grip.secondary'] },
  spear: { label: 'Spear', family: 'polearms', hit: 'thrust', slot: 'weapon', hand: 'both', dims: [0.14, 2.1, 0.08], grip: 0.85, edge: [0.86, 1.25], sockets: [...BLADE, 'grip.secondary'] },
  hammer: { label: 'Hammer', family: 'heavy_impact', hit: 'crush', slot: 'weapon', hand: 'right', dims: [0.36, 1.1, 0.2], grip: 0.2, edge: [0.62, 0.9], sockets: BLADE },
  bow: { label: 'Bow', family: 'archery', hit: 'piercing-projectile', slot: 'weapon', hand: 'both', dims: [0.16, 1.5, 0.05], grip: 0.75, edge: [-0.72, 0.72], muzzle: [0, 0, 0.12], sockets: [...BLADE, 'grip.secondary', 'vfx.muzzle'] },
  staff: { label: 'Staff', family: 'casting_implements', hit: 'focus', slot: 'weapon', hand: 'right', dims: [0.14, 1.75, 0.14], grip: 0.8, edge: [0.7, 0.95], muzzle: [0, 0.86, 0], sockets: [...BLADE, 'vfx.muzzle'] },
  focus: { label: 'Catalyst', family: 'ritual', hit: 'channel', slot: 'weapon', hand: 'right', dims: [0.28, 0.36, 0.28], grip: 0.08, edge: [0.06, 0.28], muzzle: [0, 0.2, 0], sockets: [...BLADE, 'vfx.muzzle'] },
  daggers: { label: 'Twin Daggers', family: 'short_blades', hit: 'pierce', slot: 'weapon', hand: 'both', pair: true, dims: [0.12, 0.44, 0.04], grip: 0.12, edge: [0.04, 0.32], sockets: [...BLADE, 'grip.secondary'] },
  whip: { label: 'Whip', family: 'flexible', hit: 'sweep', slot: 'weapon', hand: 'right', dims: [0.9, 1.0, 0.06], grip: 0.14, edge: [0.2, 0.86], sockets: BLADE },
  shield: { label: 'Aegis', family: 'shields', hit: 'block', slot: 'offhand', hand: 'off', dims: [0.62, 0.86, 0.14], grip: 0.43, edge: [-0.43, 0.43], sockets: ['grip.primary', 'edge.base', 'edge.tip'] },
});
/** Kinds that fill the weapon slot, and the one that fills the off hand. */
export const WEAPON_KINDS = Object.freeze(Object.keys(PROCEDURAL_KINDS).filter((k) => PROCEDURAL_KINDS[k].slot === 'weapon'));
export const OFFHAND_KINDS = Object.freeze(Object.keys(PROCEDURAL_KINDS).filter((k) => PROCEDURAL_KINDS[k].slot === 'offhand'));

// What each element's work is called, after the Oath that keeps it, and the Ability Matrix school its look follows
// (docs/upgrades/MATRIX_BIOME_ARSENAL.md: the eight newer schools join the Oath that already carries them).
const ELEMENT_WORK = {
  fire: ['Kilnfire', 'fire'], frost: ['Rime', 'frost'], storm: ['Stormrelay', 'storm'], water: ['Tidal', 'water'], earth: ['Faultstone', 'crystal'],
  wind: ['Reedsong', 'sound'], nature: ['Graftwood', 'nature'], poison: ['Bitterglass', 'poison'], light: ['Daybreak', 'holy'], cosmic: ['Starfall', 'gravity'],
  shadow: ['Voidcourt', 'void'], blood: ['Sanguine', 'blood'], arcane: ['Mirrorfold', 'illusion'], time: ['Escapement', 'motion'], tech: ['Impulse', 'force'],
};
/** The fifteen Oath elements, in Oath order. */
export const ELEMENTS = Object.freeze(OATHS.map((o) => o.element));
export const elementalKey = (element, kind) => `arsenal:elemental/${element}-${kind}`;

/**
 * PROCEDURAL_WEAPONS['arsenal:elemental/<element>-<kind>'] = the Arsenal record shape without `lods`:
 * { name, family, hit, dims, sockets, build: { kind, element, school, oath }, preview: null }.
 */
export const PROCEDURAL_WEAPONS = Object.freeze(Object.fromEntries(OATHS.flatMap((o) => Object.entries(PROCEDURAL_KINDS).map(([kind, k]) => [
  elementalKey(o.element, kind),
  Object.freeze({
    name: `${ELEMENT_WORK[o.element][0]} ${k.label}`, family: k.family, hit: k.hit, dims: k.dims, sockets: k.sockets,
    build: Object.freeze({ kind, element: o.element, school: ELEMENT_WORK[o.element][1], oath: o.id }), preview: null,
  }),
]))));
