/** All signatures are plain authoring data. Every operation comes from the shared registry. */
import { deepFreeze } from '../metamorphosis/schema.js';
import { ELEMENT_IDS } from '../combat/ucsm/ontology.js';
export { FAMILIES } from './rules.js';

const ally = (channel, value) => ({ channel, value, target: 'ally' });
const enemy = (channel, value) => ({ channel, value, target: 'enemy' });
const all = (channel, value) => ({ channel, value, target: 'all' });
const affinity = (element, value) => ({ ...ally('elementalAmplification', value), element });
const bisect = (x, z) => ({ kind: 'cylinder', r: 2.7, offset: [x, 0, z] });

// Tuple fields after conflict are cost, upkeep/tick, active ticks, integrity and anchor.
function domain(element, name, family, boundary, conflict, cost, maintenance, duration, integrity, anchor, rules, counterplay) {
  return {
    id: 'domain/' + element, element, name, family, boundary: { motion: 'static', height: 5, ...boundary },
    conflict, priority: Math.floor(cost / 4), intensity: 1, cost, maintenance, budget: duration * maintenance,
    duration, formation: Math.ceil(cost / 2), integrity, contestable: true, anchor, rules,
    counterplay, presentation: element
  };
}

const entries = [
  domain('fire', 'Kiln of the Second Sun', 'elemental', { kind: 'cone', r: 6, angle: 2.4 }, 'reinforce',
    32, 2, 420, 85, true, [
      affinity('fire', 1.36), all('reactionThreshold', .78), all('environmentalDeposition', .22), enemy('movementSpeed', .92)
    ], 'Flank the narrow end and break the kiln. Rival reactions can exploit the same heat.'),
  domain('frost', 'Whitewater Lock', 'environmental', { kind: 'terrain', r: 4.6, motion: 'expand', rate: .25 }, 'contest',
    29, 1, 480, 75, true, [
      enemy('acceleration', .59), enemy('movementSpeed', .72), all('environmentalDeposition', .19), ally('damageMitigation', .1)
    ], 'Press the lock before the ice spreads. Keep acceleration in reserve.'),
  domain('storm', 'The Return Circuit', 'reaction', { kind: 'corridor', r: 4, width: 4.8, length: 9, motion: 'rotate', rate: .43 }, 'reinforce',
    36, 2, 360, 72, true, [
      all('reactionThreshold', .55), ally('projectileVelocity', 1.34), affinity('storm', 1.25), ally('movementSpeed', 1.12)
    ], 'Cut across the short axis after the conductor sweeps by.'),
  domain('water', 'Tide Exchange', 'kinetic', { kind: 'capsule', r: 2.8, length: 6, yaw: 1.2 }, 'coexist',
    26, 1, 540, 92, false, [
      ally('movementSpeed', 1.23), enemy('projectileVelocity', .72), ally('resourceConsumption', .89)
    ], 'Approach across the current and contest on foot.'),
  domain('earth', 'Palisade of Strata', 'sanctuary', { kind: 'box', r: 4, width: 9, length: 4 }, 'suppress',
    40, 2, 480, 155, true, [
      ally('damageMitigation', .31), all('movementSpeed', .86), ally('elementalResistance', .83)
    ], 'Withdraw to make defenders leave cover or attack the exposed central support.'),
  domain('crystal', 'Prism Parliament', 'refraction', { kind: 'polygon', r: 5, points: [[-4,-3],[1,-4],[4,-2],[3,3],[-2,4]] }, 'contest',
    34, 2, 420, 65, true, [
      enemy('projectileSteering', .9), ally('damageMitigation', .16), ally('visibility', 1.2)
    ], 'Close to contact distance so incoming fire has less time to bend.'),
  domain('wind', 'Leeward Passage', 'kinetic', { kind: 'corridor', r: 3.5, width: 4, length: 10 }, 'reinforce',
    24, 1, 330, 66, false, [
      all('acceleration', 1.4), ally('movementSpeed', 1.34), all('projectileVelocity', 1.24)
    ], 'Use the shared acceleration and fire down the passage.'),
  domain('sound', 'Chamber of Unison', 'resonance', { kind: 'hemisphere', r: 4.3, motion: 'follow' }, 'reinforce',
    28, 2, 360, 77, false, [
      ally('resourceRegeneration', 1.37), affinity('sound', 1.31), ally('movementSpeed', 1.11)
    ], 'Separate the chorus by drawing its moving center away.'),
  domain('nature', 'Rainroot Covenant', 'environmental', { kind: 'terrain', r: 5 }, 'reinforce',
    37, 2, 570, 116, true, [
      ally('resourceRegeneration', 1.24), all('environmentalDeposition', .26), ally('damageMitigation', .18), enemy('movementSpeed', .88)
    ], 'Uproot the stationary well before support arrives.'),
  domain('poison', 'The Narrowing Lung', 'entropy', { kind: 'cylinder', r: 6, motion: 'contract', rate: .47 }, 'contest',
    31, 2, 450, 73, false, [
      enemy('resourceRegeneration', .62), enemy('mutationStability', .7), enemy('statusDuration', 1.28), enemy('movementSpeed', .86)
    ], 'Retreat with the shrinking edge and delay long transformations.'),
  domain('light', 'Dawn Aperture', 'amplification', { kind: 'cone', r: 7.5, angle: 1.28, motion: 'rotate', rate: .62 }, 'suppress',
    33, 2, 420, 80, true, [
      ally('targetAcquisition', 1.38), ally('visibility', 1.5), affinity('light', 1.43), ally('movementSpeed', 1.08)
    ], 'Shadow the moving blind side and strike the aperture.'),
  domain('holy', 'House of Reprieve', 'sanctuary', { kind: 'ring', r: 5.8, inner: 2.3 }, 'neutralize',
    42, 3, 360, 110, true, [
      ally('damageMitigation', .27), ally('statusDuration', .63), ally('healingEligibility', true)
    ], 'Enter the unprotected central court to challenge the anchor.'),
  domain('cosmic', 'Twin Horizons', 'spatial-fold', { kind: 'composite', r: 6.4, parts: [bisect(-3.6,0), bisect(3.6,0)] }, 'coexist',
    45, 3, 330, 82, true, [
      ally('spatialTraversal', true), ally('movementSpeed', 1.19), all('gravityVector', [0, 2, 0])
    ], 'Control the far shore or hold the gap between shores.'),
  domain('gravity', 'Oblique Meridian', 'gravitational', { kind: 'sphere', r: 5.2 }, 'contest',
    39, 3, 420, 98, true, [
      all('gravityVector', [3,-4,0]), enemy('projectileVelocity', .58), enemy('movementSpeed', .78)
    ], 'Fight from the upfield edge and use the lateral drift to exit.'),
  domain('shadow', 'Wandering Blind', 'suppression', { kind: 'capsule', r: 2.4, length: 5, motion: 'follow' }, 'suppress',
    32, 2, 360, 71, false, [
      enemy('visibility', .52), enemy('targetAcquisition', .65), ally('damageMitigation', .12), ally('movementSpeed', 1.18)
    ], 'Disengage from the carrier before reacquiring targets.'),
  domain('void', 'The Unwritten Interval', 'suppression', { kind: 'ring', r: 6.5, inner: 3.1 }, 'suppress',
    48, 3, 300, 70, true, [
      all('reactionInhibition', true), enemy('mutationEligibility', false), enemy('movementSpeed', .82), enemy('elementalSuppression', .71)
    ], 'Cross the dead band with an unmodified cast and break the core.'),
  domain('blood', 'Vein Toll', 'entropy', { kind: 'polygon', r: 5, points: [[-4,0],[-1,-4],[4,0],[1,4]] }, 'contest',
    30, 2, 390, 96, false, [
      enemy('healingEligibility', false), enemy('resourceConsumption', 1.28), enemy('movementSpeed', .89)
    ], 'Exit through a side before spending recovery resources.'),
  domain('arcane', 'Chrysalis Archive', 'mutation', { kind: 'hemisphere', r: 3.7 }, 'reinforce',
    38, 2, 510, 83, true, [
      ally('mutationStability', 1.34), ally('mutationEligibility', true), ally('resourceConsumption', .83), ally('damageMitigation', .14)
    ], 'Contest the archive before the next mutation window.'),
  domain('illusion', 'Hall of the False Bearing', 'refraction', { kind: 'box', r: 4, width: 4, length: 10, motion: 'rotate', rate: -.37 }, 'neutralize',
    35, 2, 390, 75, false, [
      enemy('projectileSteering', -1.24), enemy('targetAcquisition', .57), ally('movementSpeed', 1.16)
    ], 'Attack along the short face to minimize bearing error.'),
  domain('time', 'Minute Escrow', 'temporal', { kind: 'cylinder', r: 4.2, motion: 'follow' }, 'contest',
    43, 3, 330, 81, false, [
      enemy('localTime', .68), ally('localTime', 1.19), enemy('movementSpeed', .77), ally('resourceConsumption', 1.14)
    ], 'Force the carrier to pay the surcharge until the escrow ends.'),
  domain('motion', 'Relay of Footfalls', 'amplification', { kind: 'capsule', r: 2.3, length: 7, motion: 'expand', rate: .24 }, 'reinforce',
    26, 1, 390, 72, false, [
      ally('movementSpeed', 1.29), ally('acceleration', 1.45), enemy('elementalExposure', 1.13)
    ], 'Cross perpendicular to the relay before the lanes widen.'),
  domain('tech', 'Interlock Bastion', 'sovereign', { kind: 'box', r: 4, width: 6, length: 6 }, 'suppress',
    46, 3, 360, 123, true, [
      { ...enemy('abilityEligibility', false), element: 'tech' }, ally('damageMitigation', .22), ally('resourceRegeneration', 1.16), enemy('movementSpeed', .81)
    ], 'Switch away from tech and assault the controller.'),
  domain('force', 'Pressure Senate', 'sovereign', { kind: 'polygon', r: 6, points: [[-5,-2],[0,-5],[5,-2],[5,2],[0,5],[-5,2]], motion: 'rotate', rate: .22 }, 'contest',
    47, 3, 390, 135, true, [
      enemy('gravityVector', [0,-3,-2]), ally('damageMitigation', .24), enemy('movementSpeed', .85), ally('projectileVelocity', 1.21)
    ], 'Enter between rotating corners and take control before firing.')
];

export const DOMAINS = deepFreeze(ELEMENT_IDS.map(element => entries.find(entry => entry.element === element)));
