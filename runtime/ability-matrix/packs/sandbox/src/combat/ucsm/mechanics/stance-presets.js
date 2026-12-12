/**
 * Elemental sovereignty forms.
 *
 * A stance is held, not fired: it follows the caster for up to `life`
 * seconds, scales their movement by `speed`, reduces incoming damage by
 * `reduction`, drains `drain` sovereignty per second and banks absorbed
 * impact up to `bankCap`. Selecting the held stance again releases the bank as
 * a radial finisher of `finisherRadius` metres. Each form adds one passive
 * (`passive`), resolved by `StanceManager`; `detail` is the player-facing
 * description. The presentation lives in `stance-presentation.js`,
 * `StanceHeroGeometry.js` and `StancePhaseGeometry.js`.
 *
 * All timing is in seconds, distances in metres.
 */
const stance = (slug, name, element, data) =>
  Object.freeze({
    uid: `mechanics/stance/${slug}`,
    family: 'stance',
    name,
    element,
    range: 18,
    cost: 14, // sovereignty to enter
    cooldown: 18,
    anticipation: 0.5,
    recovery: 0.5,
    castAnim: 'cast3',
    life: 15, // maximum hold
    drain: 5, // sovereignty per second while held
    bankCap: 2, // banked impact multiplier ceiling for the finisher
    ...data
  });

export const STANCE_VARIANTS = Object.freeze([
  stance('crown-of-the-first-ember', 'Crown of the First Ember', 'fire', {
    speed: 1.05, reduction: 0.20, finisherRadius: 4.3, damage: 1.3,
    passive: 'ember', detail: 'Every third cast ignites a close fire burst.'
  }),
  stance('the-pale-monarch', 'The Pale Monarch', 'frost', {
    speed: 0.88, reduction: 0.50, finisherRadius: 4.5, damage: 0.8,
    passive: 'retaliate', detail: 'Blocking a nearby attacker returns a chilling shard.'
  }),
  stance('thundergod-conduction', 'Thundergod Conduction', 'storm', {
    speed: 1.20, reduction: 0.15, finisherRadius: 3.8, damage: 1,
    passive: 'chain', detail: 'Every second standard cast knockdown or freeze arcs to a nearby enemy.'
  }),
  stance('leviathans-mantle', "Leviathan's Mantle", 'water', {
    speed: 1.00, reduction: 0.35, finisherRadius: 5.4, damage: 0.9,
    passive: 'tide', detail: 'Every second cast sends a wet pulse around the caster.'
  }),
  stance('titan-of-the-deep-strata', 'Titan of the Deep Strata', 'earth', {
    speed: 0.62, reduction: 0.70, finisherRadius: 5.8, damage: 1.15,
    drain: 6, bankCap: 3, passive: 'quakes', detail: 'Absorbing impact periodically releases a close tremor.'
  }),
  stance('diamond-sovereign', 'Diamond Sovereign', 'crystal', {
    speed: 0.80, reduction: 0.48, finisherRadius: 4.8, damage: 0.95,
    passive: 'facet', detail: 'Blocks unfold three blade facets. Every second block adds 0.35 shield, up to one shield.'
  }),
  stance('skybreaker-form', 'Skybreaker Form', 'wind', {
    speed: 1.32, reduction: 0.17, finisherRadius: 5.2, damage: 0.85,
    passive: 'slipstream', detail: 'Every three metres raises an aerial step and banks 0.3 power. Standard hits during the step juggle a target. Release for a cyclone dive.'
  }),
  stance('maestro-of-ruin', 'Maestro of Ruin', 'sound', {
    speed: 1.08, reduction: 0.25, finisherRadius: 4.9, damage: 1,
    passive: 'cadence', detail: 'Land three distinct casts 0.3–1.25 s apart to bank 0.85 power.'
  }),
  stance('the-elderwild-avatar', 'The Elderwild Avatar', 'nature', {
    speed: 0.84, reduction: 0.42, finisherRadius: 5.3, damage: 0.84,
    passive: 'regrowth', detail: 'A block plants a 2.2 m living root bed that lasts two seconds. Bark can sprout once every 1.5 s.'
  }),
  stance('venom-regent', 'Venom Regent', 'poison', {
    speed: 1.10, reduction: 0.24, finisherRadius: 4.1, damage: 0.95,
    passive: 'venom', detail: 'Link distinct casts within two seconds to evolve three venom stages. Poisoned foes feed the bank. Stage three lands a toxic bite.'
  }),
  stance('solar-ascendant', 'Solar Ascendant', 'light', {
    speed: 1.14, reduction: 0.22, finisherRadius: 4.6, damage: 1.05,
    passive: 'horizon', detail: 'Cross two cast trails within 2.5 seconds to strike foes within 1.35 m of the crossing and bank 0.45 power.'
  }),
  stance('seraphic-judgment', 'Seraphic Judgment', 'holy', {
    speed: 0.93, reduction: 0.45, finisherRadius: 5.1, damage: 1,
    passive: 'intercession', detail: 'A block wards the most injured visible ally within six metres with 75% of the blocked damage, up to one shield.'
  }),
  stance('astral-imperator', 'Astral Imperator', 'cosmic', {
    speed: 1.06, reduction: .32, finisherRadius: 5.3, damage: .95,
    passive: 'orrery', detail: 'Click near to rotate the three orbiting bodies forward, or far to reverse their order. The leading body changes strike radius and weight.'
  }),
  stance('singularity-sovereign', 'Singularity Sovereign', 'gravity', {
    speed: .72, reduction: .51, finisherRadius: 4.7, damage: 1.08,
    passive: 'mass', detail: 'Click to shift mass. Heavy mode crushes a wide area and braces against damage. Light mode sidesteps and restores running speed.'
  }),
  stance('king-of-the-last-night', 'King of the Last Night', 'shadow', {
    speed: 1.17, reduction: .28, finisherRadius: 4.4, damage: .92,
    passive: 'umbral', detail: 'Click to evade sideways. Your shadow stays behind and slashes the targeted lane a quarter-second later.'
  }),
  stance('the-unwritten-form', 'The Unwritten Form', 'void', {
    speed: 1.04, reduction: .36, finisherRadius: 4.9, damage: 1.03,
    passive: 'phase', detail: 'Click to phase a cut through shields. Three phased cuts build instability; the fourth strike vents it and obeys shields.'
  }),
  stance('crimson-archon', 'Crimson Archon', 'blood', {
    speed: .97, reduction: .38, finisherRadius: 4.3, damage: 1.04,
    passive: 'sanguine', detail: 'Click near to forge a blood sabre or far to forge a lance. Forging spends vitality on armor. Aim within 0.58 m of an enemy to reclaim 65% of the cost.'
  }),
  stance('archmage-unbound', 'Archmage Unbound', 'arcane', {
    speed: 1.03, reduction: .29, finisherRadius: 5.6, damage: .88,
    passive: 'rune', detail: 'Click near for a ward rune and far for a bolt rune. Release weaves the last three runes into a spell. Wards widen it, bolts strengthen it, and the last rune selects its element.'
  }),
  stance('the-thousand-faced-sovereign', 'The Thousand-Faced Sovereign', 'illusion', {
    speed: 1.21, reduction: .19, finisherRadius: 4.6, damage: .93,
    passive: 'double', detail: 'Click to sidestep behind a double. Your next incoming standard hit in the following 1.4 seconds strikes the false body instead.'
  }),
  stance('eternal-second', 'Eternal Second', 'time', {
    speed: 1.09, reduction: .34, finisherRadius: 4.8, damage: .94,
    passive: 'replay', detail: 'Click for rapid strikes at 0.18-second intervals. Release replays your last two confirmed impact sites. Enemies can escape by moving.'
  }),
  stance('vector-ascendant', 'Vector Ascendant', 'motion', {
    speed: 1.28, reduction: .23, finisherRadius: 5.0, damage: .97,
    passive: 'ricochet', detail: 'Click to dash through an attack line. Chain dashes within 1.6 seconds, reverse direction for a rebound, and convert distance into damage and banked power.'
  }),
  stance('warframe-overdrive', 'Warframe Overdrive', 'tech', {
    speed: .94, reduction: .39, finisherRadius: 5.2, damage: 1.01,
    passive: 'servos', detail: 'Click near to deploy piston arms for a forward crushing thrust. Click far for braced rail arms, a backward thrust and a precision shot.'
  })
]);
