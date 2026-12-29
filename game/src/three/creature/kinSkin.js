// The coat of an ordinary creature. One sculpted body serves every Oath that has the animal (tools/creatures/bosses/kin.py),
// so its maps carry no colours but measures: the base map is the animal's own markings with the pigment taken out, the
// emissive map says what is lit (r), what is horn, metal or bark (g) and what is belly, mane, wing or cloth (b). The three
// are dyed here with the creature's own tint. What glows follows `emissive`, so a wind-up charges it like any other light.
import { Color } from 'three';
import { probeRim, withRim } from '../char-material-rim.js';
import { bodyBox, grainFor, withCreatureSkin } from '../creatureSkin.js';
import { NOISE } from './surface.js';

const MEAN = .3;   // what an average texel of the base map holds (kin.py)
/** How the second dye is mixed when the creature names none: [toward the accent, toward a colour, how far]. */
const SECOND = {
  hound: [.12, '#000000', .3], boar: [.2, '#000000', .3], stag: [.1, '#1a120c', .55], raptor: [.4, '#e8dcc4', .2], drake: [.55, '#000000', .12], serpent: [.15, '#d8c8a0', .5],
  golem: [.45, '#2c3a1c', .3], treant: [.6, '#2f4a1c', .35], wraith: [.5, '#000000', .1], spider: [.35, '#d8cbb0', .25], wisp: [.3, '#ffffff', .1], construct: null,
};
/** What stands out in the hand-made ones. geode: how much of the body is broken open and shows the accent. */
const FINISH = {
  'slag-golem': { geode: .5 }, 'frost-golem': { gloss: .42, geode: .35 }, 'amethyst-golem': { geode: 1, gloss: .8 }, 'orbit-golem': { geode: .5 }, 'faceless-sentinel': { gloss: .55 },
  'hourglass-golem': { geode: .7, metal: .5 }, 'rime-wolf': { gloss: .8 }, 'clockwork-raptor': { metal: .85, gloss: .55 }, 'gilded-stag': { gild: 1 }, 'mirror-spider': { metal: .7, gloss: .3 },
  'tideshell-skitterer': { gloss: .6 }, 'covenant-drake': { gild: .8 }, 'dawn-construct': { gild: 1 },
};
/** The elk's flanks were sculpted smooth: strands and sheen, by length of the hair. Wolf and boar carry their own. */
const FUR = { stag: .5 };
const MACHINE = new Set(['impulse-drone', 'pet:impulse-drone', 'pet:handcast/drone']);
const VEIN = { veteran: .34, elite: .85, pet: .1 };

// The darkest coats are raised a little, or a shade hound is a hole in the night.
const lift = (c) => { const dark = Math.max(0, 1 - Math.max(c.r, c.g, c.b)); return c.multiplyScalar(1 + .1 * dark / Math.sqrt(.012 + 1 - dark)).addScalar(.01 * dark); };

export const isKin = (body) => body.meshes.some((mesh) => mesh.material.name === 'kin');

export function dressKin(body, creature, palette, wet = { value: 0 }) {
  const arch = creature.archetype, tint = creature.tint ?? {}, finish = FINISH[creature.id] ?? {}, blend = SECOND[arch];
  const bodyDye = new Color(tint.body ?? palette.stone ?? '#808080'), accent = new Color(tint.accent ?? palette.accent ?? '#c8a060');
  // Antler and tusk are horn first; the Oath only stains them.
  if ((arch === 'stag' || arch === 'boar') && !finish.gild) accent.lerp(new Color('#cbb896'), creature.role === 'game' ? .72 : .5);
  const second = tint.secondary ? new Color(tint.secondary) : blend ? bodyDye.clone().lerp(accent, blend[0]).lerp(new Color(blend[1]), blend[2]) : new Color(palette.secondary ?? '#5a2a2a').multiplyScalar(.42);
  const glow = new Color(tint.glow ?? palette.glow ?? '#ffffff'), machine = MACHINE.has(creature.id), spirit = arch === 'wisp' && !machine;
  if (machine) accent.lerp(new Color('#23262b'), .86);   // its fittings are gunmetal, its lamps carry the colour
  const uniforms = {
    uKinBody: { value: lift(bodyDye) }, uKinSecond: { value: lift(second) }, uKinAccent: { value: lift(accent) }, uKinWet: wet,
    uKinHow: { value: [creature.role === 'game' ? 0 : VEIN[creature.role] ?? 0, finish.geode ?? 0, finish.metal ?? 0, finish.gild ?? 0] }, uKinGloss: { value: finish.gloss ?? 1 }, uKinSpirit: { value: spirit ? 1 : 0 },
  };
  probeRim(body.meshes[0]);
  for (const { material: m } of body.meshes) {
    if (m.name !== 'kin') continue;
    m.emissive.copy(glow); m.emissiveIntensity = creature.role === 'game' ? .12 : spirit ? .9 : 1.25;
    m.onBeforeCompile = (shader) => { Object.assign(shader.uniforms, uniforms); patchKin(shader); };
    m.customProgramCacheKey = () => 'kin1';
    withRim(m);
    if (FUR[arch]) withCreatureSkin(m, 'fur', { grain: grainFor(arch), box: bodyBox(body.meshes), wet, creature: { id: creature.id }, long: FUR[arch] });
    m.needsUpdate = true;
  }
}

export function patchKin(shader) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vKinP;')
    .replace('#include <skinning_vertex>', '#include <skinning_vertex>\nvKinP = position;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nuniform vec3 uKinBody, uKinSecond, uKinAccent; uniform float uKinHow[4], uKinGloss, uKinWet, uKinSpirit; varying vec3 vKinP;\n${NOISE}`)
    .replace('#include <map_fragment>', `
vec4 kinT = texture2D(map, vMapUv);
vec3 kinM = pow(texture2D(emissiveMap, vEmissiveMapUv).rgb, vec3(.4545));   // measures, stored like a picture
vec3 kinFacet = vec3(0.); float kinGem = 0., kinLip = 0., kinCut = 0.;
if (uKinHow[1] > 0.) {   // split open: crystal, slag or brass in the break, with a dark lip round it
  // Straight-sided cells: whole facets are stone or crystal, each cut to its own angle.
  vec3 q = vKinP * vec3(6.5, 4.2, 6.5), c0 = floor(q), f0 = q - c0, who = vec3(0.); float d1 = 9., d2 = 9.;
  for (int i = 0; i < 27; i++) { vec3 o = vec3(i % 3, (i / 3) % 3, i / 9) - 1., c = c0 + o, r = o + vec3(kHash(c), kHash(c + 17.), kHash(c + 31.)) - f0; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; who = c; } else d2 = min(d2, d); }
  float grow = kNoise(who / vec3(6.5, 4.2, 6.5) * 2.2 + 9.), edge = sqrt(d2) - sqrt(d1);
  grow -= .3 * smoothstep(2.4, 2.6, vKinP.y) * smoothstep(.5, .3, abs(vKinP.x));   // the face stays stone
  kinGem = step(.76 - .24 * uKinHow[1], grow); kinCut = kHash(who + 5.); kinLip = (1. - smoothstep(.0, .09, edge)) * kinGem; kinM.g = max(kinM.g, kinGem);
  kinFacet = kinGem * (vec3(kHash(who + 41.), kHash(who + 53.), kHash(who + 67.)) - .5);
}
vec3 kinDye = mix(mix(uKinBody, uKinSecond, kinM.b), uKinAccent, kinM.g), kinD = kinT.rgb / ${MEAN.toFixed(2)};
kinD /= .72 + .28 * max(kinD.r, max(kinD.g, kinD.b));   // pale flanks keep their dye
diffuseColor.rgb = min(kinDye * kinD, vec3(.86)) * mix(1., .72, uKinWet) * (1. - .6 * kinLip) * mix(1., .3 + 1.1 * kinCut, kinGem);`)
    .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
metalnessFactor = max(metalnessFactor, max(uKinHow[2] * (1. - kinM.b), uKinHow[3] * kinM.g * .9));
roughnessFactor = clamp(roughnessFactor * mix(uKinGloss, 1., kinM.b * .5) * mix(1., .5, uKinWet) * (1. - .55 * uKinHow[3] * kinM.g) * mix(1., .3, kinGem), .06, 1.);`)
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (uKinHow[1] > 0.) normal = normalize(normal + kinFacet * 1.1);')
    .replace('#include <emissivemap_fragment>', `
float kinVein = 0.;
if (uKinHow[0] > 0.) {   // rank shows as light under the skin: broken, branching threads, never a closed net
  vec3 q = vKinP * 2.3 + .55 * vec3(kNoise(vKinP * 3.7), kNoise(vKinP * 3.7 + 20.), kNoise(vKinP * 3.7 + 40.));
  float gate = smoothstep(.5, .74, kNoise(vKinP * 2.1 + 5.)), fork = smoothstep(.55, .8, kNoise(vKinP * 4.2 + 11.));
  kinVein = uKinHow[0] * (kRidge(q + 3., 46.) * gate + .7 * kRidge(q * 2.3, 40.) * fork * gate) * (1. - .8 * kinM.b);
}
kinM.r = max(kinM.r, kinGem * kinCut * kinCut * .22);
float kinEdge = uKinSpirit * pow(1. - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0., 1.), 2.);
kinM.r += .85 * kinEdge + .16 * uKinSpirit;
totalEmissiveRadiance *= min(kinM.r + kinVein, 1.5);`);
}
