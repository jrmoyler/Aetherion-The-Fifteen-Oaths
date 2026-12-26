/**
 * A row describes a directed contact with a resident material. Product identifiers
 * are stable, including when display names or presentation details change.
 */
import { ELEMENT_GROUPS } from '../config/elements.js';
import { STATUS_OF } from '../combat/ucsm/ontology.js';

const authored = {
  fire: [
    ['kiln-rib', 'Kiln Rib', 'earth', 'synthesis', 'earth', 'shield', 'stability', 0.24, 'fused buttress'],
    ['ash-shutter', 'Ash Shutter', 'light', 'inhibition', 'shadow', 'interruption', 'concentration', -0.32, 'carbon louvers'],
    ['wick-bridge', 'Wick Bridge', 'nature', 'cascade', 'fire', 'damage', 'temperature', 0.26, 'glowing wick braid'],
  ],
  frost: [
    ['needle-seam', 'Needle Seam', 'crystal', 'phase-transition', 'crystal', 'shield', 'density', 0.19, 'interlocking facets'],
    ['cold-bearing', 'Cold Bearing', 'motion', 'inhibition', 'frost', 'status', 'viscosity', 0.37, 'locked rollers'],
    ['hoar-ladder', 'Hoar Ladder', 'wind', 'propagation', 'frost', 'status', 'temperature', -0.21, 'rimed feather ladder'],
  ],
  storm: [
    ['coil-heart', 'Coil Heart', 'tech', 'catalysis', 'tech', 'shield', 'conductivity', 0.24, 'wound copper coil'],
    ['grounding-comb', 'Grounding Comb', 'arcane', 'neutralization', 'storm', 'interruption', 'resonance', -0.32, 'forked corona teeth'],
    ['stepping-arc', 'Stepping Arc', 'water', 'propagation', 'storm', 'damage', 'conductivity', 0.29, 'hopping leader filaments'],
  ],
  water: [
    ['tide-lens', 'Tide Lens', 'light', 'synthesis', 'light', 'status', 'concentration', 0.22, 'convex water lens'],
    ['brake-basin', 'Brake Basin', 'force', 'displacement', 'water', 'displacement', 'pressure', -0.31, 'folded hydraulic baffle'],
    ['capillary-stitch', 'Capillary Stitch', 'nature', 'propagation', 'water', 'status', 'moisture', 0.27, 'branching meniscus'],
  ],
  earth: [
    ['vault-keystone', 'Vault Keystone', 'force', 'synthesis', 'earth', 'shield', 'stability', 0.31, 'compression arch'],
    ['scree-brake', 'Scree Brake', 'motion', 'displacement', 'earth', 'displacement', 'density', 0.21, 'angled scree chute'],
    ['fault-zipper', 'Fault Zipper', 'sound', 'cascade', 'earth', 'damage', 'stability', -0.28, 'offset basalt teeth'],
  ],
  crystal: [
    ['facet-register', 'Facet Register', 'sound', 'resonance', 'crystal', 'shield', 'resonance', 0.31, 'tuned facet bank'],
    ['split-prism', 'Split Prism', 'light', 'decomposition', 'crystal', 'displacement', 'concentration', -0.24, 'cleaved triangular prisms'],
    ['seed-lattice', 'Seed Lattice', 'earth', 'propagation', 'crystal', 'status', 'density', 0.26, 'dendritic seed nodes'],
  ],
  wind: [
    ['lift-pocket', 'Lift Pocket', 'gravity', 'phase-transition', 'wind', 'displacement', 'pressure', 0.25, 'folded airfoil'],
    ['scent-shear', 'Scent Shear', 'poison', 'displacement', 'wind', 'displacement', 'contamination', -0.33, 'swept vapor sheets'],
    ['draft-stair', 'Draft Stair', 'motion', 'propagation', 'motion', 'displacement', 'pressure', 0.18, 'staggered pressure fins'],
  ],
  sound: [
    ['choir-lock', 'Choir Lock', 'holy', 'resonance', 'holy', 'shield', 'resonance', 0.27, 'paired organ reeds'],
    ['null-beat', 'Null Beat', 'storm', 'neutralization', 'sound', 'interruption', 'resonance', -0.28, 'opposed wave crests'],
    ['echo-bridge', 'Echo Bridge', 'crystal', 'cascade', 'sound', 'status', 'resonance', 0.21, 'struck tuning forks'],
  ],
  nature: [
    ['sap-splint', 'Sap Splint', 'blood', 'synthesis', 'nature', 'shield', 'stability', 0.32, 'vascular bark splint'],
    ['root-sieve', 'Root Sieve', 'poison', 'inhibition', 'nature', 'status', 'contamination', -0.3, 'woven root sieve'],
    ['burr-line', 'Burr Line', 'motion', 'propagation', 'nature', 'status', 'viscosity', 0.22, 'barbed seed chain'],
  ],
  poison: [
    ['venom-ink', 'Venom Ink', 'shadow', 'synthesis', 'poison', 'status', 'concentration', 0.28, 'ink sacs'],
    ['nerve-latch', 'Nerve Latch', 'blood', 'inhibition', 'poison', 'interruption', 'stability', -0.22, 'barbed toxin latch'],
    ['bloom-blister', 'Bloom Blister', 'water', 'saturation', 'poison', 'damage', 'contamination', 0.24, 'swelling membrane cells'],
  ],
  light: [
    ['sightline', 'Sightline', 'tech', 'catalysis', 'light', 'status', 'concentration', 0.31, 'parallel aperture slats'],
    ['truth-seam', 'Truth Seam', 'illusion', 'decomposition', 'light', 'interruption', 'stability', -0.31, 'separated spectral strips'],
    ['mirror-relay', 'Mirror Relay', 'crystal', 'propagation', 'light', 'damage', 'resonance', 0.2, 'pivoting mirror leaves'],
  ],
  holy: [
    ['oath-stitch', 'Oath Stitch', 'force', 'amplification', 'holy', 'shield', 'stability', 0.3, 'gilded sutures'],
    ['absolution', 'Absolution', 'poison', 'neutralization', 'holy', 'status', 'contamination', -0.36, 'peeling tarnish scales'],
    ['votive-chain', 'Votive Chain', 'light', 'cascade', 'holy', 'shield', 'stability', 0.18, 'successive votive flames'],
  ],
  cosmic: [
    ['binary-anchor', 'Binary Anchor', 'gravity', 'resonance', 'gravity', 'displacement', 'density', 0.27, 'binary orbit trails'],
    ['eclipse-shunt', 'Eclipse Shunt', 'light', 'inhibition', 'cosmic', 'interruption', 'concentration', -0.26, 'crossing occultation discs'],
    ['meteor-script', 'Meteor Script', 'fire', 'cascade', 'fire', 'damage', 'temperature', 0.22, 'staggered falling cinders'],
  ],
  gravity: [
    ['mass-collar', 'Mass Collar', 'earth', 'amplification', 'gravity', 'shield', 'density', 0.35, 'stacked compression collars'],
    ['vector-well', 'Vector Well', 'motion', 'displacement', 'gravity', 'displacement', 'pressure', 0.23, 'curved vector channels'],
    ['tidal-pinion', 'Tidal Pinion', 'cosmic', 'propagation', 'gravity', 'displacement', 'density', 0.19, 'rotating tidal lobes'],
  ],
  shadow: [
    ['penumbra-fold', 'Penumbra Fold', 'illusion', 'synthesis', 'shadow', 'status', 'stability', 0.22, 'pleated shadow curtain'],
    ['blind-contact', 'Blind Contact', 'tech', 'inhibition', 'shadow', 'interruption', 'concentration', -0.27, 'blacked sensor shutters'],
    ['ink-trellis', 'Ink Trellis', 'nature', 'propagation', 'shadow', 'status', 'concentration', 0.23, 'branching ink tendrils'],
  ],
  void: [
    ['hollow-rivet', 'Hollow Rivet', 'force', 'phase-transition', 'void', 'shield', 'pressure', -0.25, 'hollow pinned seams'],
    ['rune-erasure', 'Rune Erasure', 'arcane', 'neutralization', 'void', 'interruption', 'resonance', -0.34, 'missing glyph segments'],
    ['lacuna-train', 'Lacuna Train', 'gravity', 'cascade', 'void', 'displacement', 'density', -0.24, 'linked negative cavities'],
  ],
  blood: [
    ['marrow-braid', 'Marrow Braid', 'earth', 'synthesis', 'blood', 'shield', 'stability', 0.26, 'bone and vascular braid'],
    ['clot-gate', 'Clot Gate', 'water', 'inhibition', 'blood', 'status', 'viscosity', 0.34, 'thickening fibrin gate'],
    ['pulse-suture', 'Pulse Suture', 'sound', 'propagation', 'blood', 'status', 'resonance', 0.2, 'pulsing bifurcated vein'],
  ],
  arcane: [
    ['rune-doubler', 'Rune Doubler', 'crystal', 'amplification', 'arcane', 'shield', 'resonance', 0.33, 'nested crystal glyphs'],
    ['unbinding', 'Unbinding', 'holy', 'decomposition', 'arcane', 'interruption', 'stability', -0.25, 'unraveling ligatures'],
    ['relay-script', 'Relay Script', 'tech', 'cascade', 'arcane', 'damage', 'conductivity', 0.18, 'circuit runes'],
  ],
  illusion: [
    ['afterimage-loom', 'Afterimage Loom', 'time', 'synthesis', 'illusion', 'status', 'resonance', 0.22, 'offset woven profiles'],
    ['false-bearing', 'False Bearing', 'motion', 'displacement', 'illusion', 'displacement', 'stability', -0.2, 'reversed track impressions'],
    ['whisper-copy', 'Whisper Copy', 'sound', 'propagation', 'illusion', 'status', 'resonance', 0.17, 'repeating whisper masks'],
  ],
  time: [
    ['dwell-anchor', 'Dwell Anchor', 'earth', 'catalysis', 'earth', 'shield', 'stability', 0.29, 'sediment time bands'],
    ['interval-lock', 'Interval Lock', 'storm', 'inhibition', 'time', 'interruption', 'volatility', -0.3, 'stalled arc segments'],
    ['seconds-hand', 'Seconds Hand', 'motion', 'cascade', 'time', 'status', 'resonance', 0.19, 'stepped escapement teeth'],
  ],
  motion: [
    ['flywheel', 'Flywheel', 'tech', 'amplification', 'motion', 'displacement', 'pressure', 0.32, 'weighted flywheel spokes'],
    ['glancing-track', 'Glancing Track', 'force', 'displacement', 'motion', 'displacement', 'pressure', -0.29, 'banked deflection rails'],
    ['slipstream', 'Slipstream', 'wind', 'propagation', 'wind', 'displacement', 'pressure', -0.18, 'peeling wake ribbons'],
  ],
  tech: [
    ['bus-coupler', 'Bus Coupler', 'storm', 'catalysis', 'tech', 'shield', 'conductivity', 0.32, 'interleaved bus bars'],
    ['phase-scrambler', 'Phase Scrambler', 'illusion', 'inhibition', 'tech', 'interruption', 'resonance', -0.26, 'misaligned phase plates'],
    ['trace-via', 'Trace Via', 'crystal', 'propagation', 'tech', 'damage', 'conductivity', 0.2, 'etched conductor vias'],
  ],
  force: [
    ['rivet-plane', 'Rivet Plane', 'crystal', 'phase-transition', 'force', 'shield', 'density', 0.24, 'riveted force panels'],
    ['impulse-sink', 'Impulse Sink', 'gravity', 'neutralization', 'force', 'interruption', 'pressure', -0.35, 'telescoping dampers'],
    ['pressure-key', 'Pressure Key', 'earth', 'saturation', 'force', 'displacement', 'pressure', 0.24, 'depressed pressure keys'],
  ],
};

// Transfer is the available fraction of incoming energy. Consumption is the
// fraction of a full material dose spent at unit intensity. Decay is per tick.
export const familyProfiles = {
  synthesis:        { threshold: 0.25, transfer: 0.84, consumption: 0.72, durationTicks: 48 },
  decomposition:    { threshold: 0.30, transfer: 0.72, consumption: 0.82, durationTicks: 18 },
  catalysis:        { threshold: 0.18, transfer: 0.78, consumption: 0,    durationTicks: 40 },
  inhibition:       { threshold: 0.20, transfer: 0.64, consumption: 0.40, durationTicks: 27 },
  amplification:    { threshold: 0.34, transfer: 0.85, consumption: 0.80, durationTicks: 36 },
  neutralization:   { threshold: 0.22, transfer: 0.45, consumption: 0.92, durationTicks: 15 },
  'phase-transition': { threshold: 0.28, transfer: 0.81, consumption: 0.76, durationTicks: 60 },
  propagation:      { threshold: 0.12, transfer: 0.90, consumption: 0.48, durationTicks: 33 },
  saturation:       { threshold: 0.15, transfer: 0.86, consumption: 0.62, durationTicks: 63 },
  resonance:        { threshold: 0.25, transfer: 0.85, consumption: 0.46, durationTicks: 45 },
  displacement:     { threshold: 0.24, transfer: 0.80, consumption: 0.55, durationTicks: 21 },
  cascade:          { threshold: 0.12, transfer: 0.88, consumption: 0.66, durationTicks: 30 },
};
export const counter = {
  fire: 'water', frost: 'fire', storm: 'earth', water: 'frost', earth: 'wind',
  crystal: 'force', wind: 'earth', sound: 'void', nature: 'fire', poison: 'holy',
  light: 'shadow', holy: 'void', cosmic: 'time', gravity: 'force', shadow: 'light',
  void: 'holy', blood: 'frost', arcane: 'void', illusion: 'light', time: 'arcane',
  motion: 'gravity', tech: 'water', force: 'void',
};
// Only contacts that physically depend on an existing surface state declare a gate.
// Genesis supplies these normalized channels through the world adapter.
const prerequisites = {
  'capillary-stitch': { moisture: 0.18 },
  'facet-register': { resonance: 0.22 },
  'nerve-latch': { concentration: 0.20 },
  'echo-bridge': { resonance: 0.18 },
  'choir-lock': { resonance: 0.20 },
  'votive-chain': { stability: 0.22 },
  'meteor-script': { temperature: 0.18 },
  'pulse-suture': { resonance: 0.18 },
  'rune-doubler': { resonance: 0.20 },
  'bus-coupler': { conductivity: 0.25 },
  'trace-via': { conductivity: 0.20 },
};
const roles = ['constructive', 'suppressive', 'cascading'];
function freezeDeep(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const field of Object.values(value)) freezeDeep(field);
    Object.freeze(value);
  }
  return value;
}

function declare({ id: element, accent }, row, index) {
  const [product, name, partner, family, output, kind, parameter, delta, form] = row;
  const profile = familyProfiles[family];
  const secondary = family === 'cascade' || family === 'propagation';
  const conditions = prerequisites[product] ?? {};
  const products = [{ id: product, element: output }];
  if (family === 'decomposition') products.push({ id: product + '-residue', element: partner });
  return {
    id: 'catalyst:' + element + ':' + product, version: 1, name, element, family,
    role: roles[index], inputs: [element, partner], ordered: true,
    conditions, priority: [30, 40, 20][index], catalysts: [], inhibitors: [counter[element]],
    ...profile, decay: 1 / profile.durationTicks,
    product, products, secondary, propagation: {
      depth: secondary ? (family === 'cascade' ? 2 : 4) : 0,
      delayTicks: family === 'cascade' ? 3 : 1,
    },
    combat: { kind, magnitude: Math.abs(delta), status: STATUS_OF[output] },
    environment: { parameter, delta },
    presentation: { form, accent, audio: 'reaction/' + element + '/' + family },
    policy: { reducedMotion: 'static', maxInstances: 4 },
  };
}

export const SIGNATURE_REACTIONS = freezeDeep(ELEMENT_GROUPS.flatMap(group =>
  (authored[group.id] ?? []).map((row, index) => declare(group, row, index))
));
export const SIGNATURES = SIGNATURE_REACTIONS;
