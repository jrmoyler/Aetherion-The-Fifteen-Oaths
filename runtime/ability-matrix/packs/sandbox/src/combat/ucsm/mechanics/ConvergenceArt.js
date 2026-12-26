import { inkMass, riftSlit, mirrorPane } from './ElementIdentityParts.js';
import { gravityTravel } from './ConvergenceFinale.js';
import { WAVE_FORMS, WAVE_PALETTES } from './ConvergenceWaveForms.js';
import {
  CatmullRomCurve3,
  DoubleSide,
  FrontSide,
  MeshStandardMaterial,
  PlaneGeometry,
  Group,
  LatheGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3
} from 'three';
import { CONVERGENCE_VARIANTS, convergenceStrikeShapes } from './ConvergenceVariants.js';
import { MECHANIC_PRESETS } from './presets.js';
import {
  addGround,
  addMotes,
  addShock,
  bindSolidExit,
  createGroundMaterial,
  createMoteGeometry,
  createMoteMaterial,
  createMoteRing,
  createShockMaterial,
  createWarpMaterial,
  GROUND_PATTERN,
  MOTE_STYLE,
  overlayMaterial,
  poolGeometry,
  poolMaterial,
  registerLook,
  registerRig
} from './ConvergenceCounterStanceVfx.js';
import { armBeat, buildFeedbackFolder } from './ConvergenceCounterStanceFeedback.js';
import { CONVERGENCE_HERO_COLORS } from './ConvergenceHeroGeometry.js';
import { addReactionForm, addReactionCharge, addFaultOutcrop, faultHeight } from './ConvergenceReactionForms.js';
import { LAYER } from '../../../core/Layers.js';

/**
 * CONVERGENCE — the presentation of the convergence moves.
 *
 * A convergence is two beats on the presentation's clock: the **charge**
 * (`anticipation` cue, the move's real anticipation time) and the **impact**
 * (`convergence` cue, `life` seconds). The reaction itself resolves on the
 * impact tick, so the impact frame must already show the full strike range —
 * the presentation pins the rig's scale to 1 and only the detail animates.
 *
 * Layers, charge:
 *
 *   1. **footprint overlay** — the reaction disc and an inner ring of shards in
 *      the element's overlay colour, drawn over raised terrain (no depth test)
 *      and turned slowly by the presentation.
 *   2. **gathering motes** — a ring of motes outside the footprint, pulled in
 *      to the core across the real anticipation time.
 *   3. **forming ground mark** — the element's floor mark spreading out from
 *      the cast point at low strength, so the impact mark is already there.
 *
 * Layers, impact:
 *
 *   1. **sculpture** — solid, shadow-casting authored forms (brazier and flame
 *      tongues, hexagonal crystal spires, curling wave crests, basalt
 *      columns, prism blades, a conductor coil), animated by the presentation's
 *      `convergenceMotion` kinds and sunk back into the floor over the exit.
 *   2. **hero surface + motes** — `ConvergenceHeroGeometry.js`: the energy
 *      ribbons bounded by the strike footprint, with a reveal on the way in and
 *      a burning dissolve on the way out.
 *   3. **ground mark** — scorch / rime / ripple / fracture / facet / arc,
 *      fitted to each strike shape (discs as discs, capsules as ellipses),
 *      cooling and fading over the exit.
 *   4. **impact overlay** — the exact strike boundaries (`impact-disc-*`,
 *      `impact-cap-*`, `impact-rail-*`), visible only on the hit itself (the
 *      presentation hides the `convergence-impact` group after half a second).
 *   5. **shockwave + distortion** — a ring front per strike shape easing out
 *      to the boundary, with its twin on `LAYER.DISTORTION`. They are children
 *      of the rig, not of the impact group, so a long `shockTime` runs its full
 *      course and fades instead of vanishing with the boundary overlay.
 *   6. **burst motes** — thrown out of the strike shapes once and decaying.
 *   7. **beat feedback** — camera shake, a screen flash in the move's edge
 *      colour and a point-light punch on the impact tick
 *      (`ConvergenceCounterStanceFeedback.js`), scaled by the look block and
 *      `settings.global`.
 *
 * Everything is pooled on the presentation (`v.geo` / `v.mat`) and released by
 * its `dispose`. Per-cast state is plain data in `userData`; timing reads the
 * fixed combat tick, so the whole cast is deterministic and pauses with the
 * simulation. Reduced motion freezes the clock-driven flourish (filaments,
 * orbiting motes, the charge spin) and the camera shake, and keeps the beats.
 */

/* ------------------------------------------------------------------------ */
/* Look — every value is sampled per draw, so edits land mid-cast          */
/* ------------------------------------------------------------------------ */

export const CONVERGENCE_LOOK = registerLook('convergence', {
  /* --- hero surface --- */
  glow: 1.55, // emissive multiplier on surfaces, shock and motes (× global.glow)
  opacity: 1.0, // master alpha (× global.opacity)
  fresnel: 1.35, // rim strength on the hero ribbons (× global.fresnel)
  filamentSpeed: 1.15, // how fast the filaments run along the ribbons
  noiseScale: 1.0, // filament / mark frequency (× global.noiseFrequency)
  noiseAmount: 1.05, // filament / breath strength (× global.noiseStrength)
  dissolveEdge: 0.09, // width of the burning line on the exit dissolve
  /* --- envelope (seconds) --- */
  introTime: 0.22, // reveal / spread time at the start of each layer
  outroTime: 0.6, // dissolve, cool-down and sink at the end of the impact
  /* --- motes --- */
  moteSize: 1.45, // × global.particleSize
  moteSpeed: 1.15, // × global.particleSpeed
  moteDensity: 1.0, // fraction of each layer's fixed capacity drawn (× global.particleCount)
  /* --- ground mark --- */
  groundOpacity: 0.95, // alpha of the char / frost / water bed
  groundGlow: 1.55, // emissive strength of the cracks, rime and rings
  /* --- shockwave --- */
  shockTime: 0.44, // seconds for the front to reach the boundary
  shockWidth: 0.18, // thickness of the front, in fractions of the radius
  warp: 1.25, // strength of the refraction ring (× global.distortion)
  /* --- beat feedback on the impact tick (× global.explosionIntensity) --- */
  shakeAmount: 0.34, // camera trauma (× global.cameraShake)
  shakeTime: 0.45, // seconds for the shake to settle
  flashStrength: 0.34, // screen flash in the move's edge colour
  lightIntensity: 11, // point-light punch (× global.lightIntensity)
  lightRadius: 13, // its reach in metres (× global.lightRadius)
  /* --- palette, per move: core and edge colours of every shader layer --- */
  palette: Object.fromEntries(
    Object.entries(CONVERGENCE_HERO_COLORS).map(([slug, [core, edge]]) => [slug, { core, edge }])
  )
});

/** Mounts every key above as a live control, in the house editor style. */
export function buildConvergenceEditor(gui, Editor, c = CONVERGENCE_LOOK) {
  const root = gui.addFolder('✺  Convergence mechanics');
  const hero = root.addFolder('Hero surface');
  Editor.range(hero, c, 'glow', 0, 4, 0.01, 'glow');
  Editor.range(hero, c, 'opacity', 0, 2, 0.01, 'opacity');
  Editor.range(hero, c, 'fresnel', 0, 3, 0.01, 'fresnel');
  Editor.range(hero, c, 'filamentSpeed', 0, 4, 0.01, 'filament speed');
  Editor.range(hero, c, 'noiseScale', 0.2, 4, 0.01, 'noise scale');
  Editor.range(hero, c, 'noiseAmount', 0, 3, 0.01, 'noise amount');
  Editor.range(hero, c, 'dissolveEdge', 0.005, 0.4, 0.005, 'burn edge');
  const env = root.addFolder('Envelope');
  Editor.range(env, c, 'introTime', 0.02, 1, 0.01, 'intro (s)');
  Editor.range(env, c, 'outroTime', 0.05, 1.5, 0.01, 'exit (s)');
  const motes = root.addFolder('Motes');
  Editor.range(motes, c, 'moteSize', 0.1, 4, 0.01, 'size');
  Editor.range(motes, c, 'moteSpeed', 0, 4, 0.01, 'speed');
  Editor.range(motes, c, 'moteDensity', 0, 1, 0.01, 'density');
  const ground = root.addFolder('Ground mark');
  Editor.range(ground, c, 'groundOpacity', 0, 1, 0.01, 'bed opacity');
  Editor.range(ground, c, 'groundGlow', 0, 4, 0.01, 'glow');
  const shock = root.addFolder('Shockwave');
  Editor.range(shock, c, 'shockTime', 0.05, 1.5, 0.01, 'time (s)');
  Editor.range(shock, c, 'shockWidth', 0.01, 0.5, 0.005, 'width');
  Editor.range(shock, c, 'warp', 0, 3, 0.01, 'distortion');
  buildFeedbackFolder(root, Editor, c, 'Impact feedback');
  const palette = root.addFolder('Palette');
  for (const [slug, colors] of Object.entries(c.palette)) {
    const move = palette.addFolder(slug.replace(/-/g, ' '));
    move.addColor(colors, 'core');
    move.addColor(colors, 'edge');
  }
  root.close();
  return root;
}

/* ------------------------------------------------------------------------ */
/* Move data                                                                */
/* ------------------------------------------------------------------------ */

const TAU = Math.PI * 2;
const UP = new Vector3(0, 1, 0);
const _dir = new Vector3();

/** The authored variants plus the canonical Storm Catalyst preset. */
function profileOf(uid) {
  if (!uid) return null;
  return CONVERGENCE_VARIANTS.find((entry) => entry.uid === uid)
    ?? (uid === MECHANIC_PRESETS.convergence.uid ? MECHANIC_PRESETS.convergence : null);
}

/** Strike shapes in local cast space; Storm Catalyst strikes its reaction disc. */
function localShapes(p) {
  const shapes = convergenceStrikeShapes(p, { position: [0, 0, 0], direction: [0, 0, 1] });
  return shapes.length ? shapes : [{ kind: 'disc', x: 0, z: 0, r: p.radius }];
}

const GROUND = {
  gravity: GROUND_PATTERN.RIPPLE, shadow: GROUND_PATTERN.RIME, void: GROUND_PATTERN.FRACTURE,
  blood: GROUND_PATTERN.RIPPLE, arcane: GROUND_PATTERN.ARCANE, illusion: GROUND_PATTERN.FACET,
  time: GROUND_PATTERN.WARD, motion: GROUND_PATTERN.ARC, tech: GROUND_PATTERN.ARC, force: GROUND_PATTERN.FRACTURE,
  wind:GROUND_PATTERN.RIPPLE, sound:GROUND_PATTERN.ARC, nature:GROUND_PATTERN.RIME, poison:GROUND_PATTERN.SCORCH,
  light:GROUND_PATTERN.FACET, holy:GROUND_PATTERN.WARD, cosmic:GROUND_PATTERN.FRACTURE,
  fire: GROUND_PATTERN.SCORCH,
  frost: GROUND_PATTERN.RIME,
  water: GROUND_PATTERN.RIPPLE,
  earth: GROUND_PATTERN.FRACTURE,
  crystal: GROUND_PATTERN.FACET,
  storm: GROUND_PATTERN.ARC
};

/** Overlay colours for the elements the presentation has no overlay for. */
const EXTRA_OVERLAY = { storm: '#c9b8ff', ...Object.fromEntries(Object.entries(WAVE_PALETTES).map(([element,pair])=>[element,pair[1]])) };

/* ------------------------------------------------------------------------ */
/* Authored solid forms (pooled, built once per presentation)               */
/* ------------------------------------------------------------------------ */

const lathe = (profile, segments) => new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), segments);

const FORMS = {
  rim: () => new TorusGeometry(1, 0.014, 6, 96),
  /** A footed iron bowl: foot, waist, flared lip turned back in. */
  brazier: () =>
    lathe([[0, 0], [0.9, 0], [1, 0.08], [0.72, 0.18], [0.52, 0.36], [0.7, 0.55], [0.96, 0.62], [0.9, 0.7], [0.5, 0.52], [0, 0.46]], 14),
  /** A flame tongue: a teardrop lathe twisted and bent as it climbs. */
  tongue: () => {
    const g = lathe([[0, 0], [0.34, 0.12], [0.42, 0.36], [0.3, 0.72], [0.12, 1.0], [0, 1.15]], 7);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const a = y * 1.1, c = Math.cos(a), s = Math.sin(a);
      p.setXYZ(i, x * c - z * s + y * y * 0.14, y, x * s + z * c);
    }
    g.computeVertexNormals();
    return g;
  },
  /** Hexagonal bipyramid crystal, flat-shaded so every facet catches light. */
  spire: () => {
    const g = lathe([[0, -0.15], [0.32, 0.05], [0.27, 1.25], [0, 1.75]], 6).toNonIndexed();
    g.computeVertexNormals();
    return g;
  },
  /** Stepped basalt strata fractured on an oblique joint. */
  column: () => {
    const g = lathe([[0,-0.5],[0.51,-0.5],[0.51,-0.32],[0.45,-0.29],[0.46,-0.11],
      [0.50,-0.08],[0.45,0.08],[0.39,0.11],[0.41,0.25],[0.36,0.28],[0.33,0.49],[0,0.49]], 7).toNonIndexed();
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const tilt = y * (0.25 * x + 0.15 * z);
      p.setXYZ(i, x + y * 0.13, y + tilt, z + y * y * 0.16);
    }
    g.computeVertexNormals();
    return g;
  },
  /** An open wave face curling along the aim. */
  crest: () => {
    // A folded sheet with a hollow barrel and a ragged lip. The root spans
    // the channel; the lip draws inward as it curls over the open water.
    const g = new PlaneGeometry(1, 1, 18, 24), pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const across = 2 * pos.getX(i), t = pos.getY(i) + 0.5;
      const angle = t * 4.25 + 0.14 * across;
      const crest = 1.25 - 0.45 * across * across;
      pos.setXYZ(i, across * (1.1 - t * 0.36),
        0.08 + crest * (1 - Math.cos(angle)) * 0.78 + Math.sin(11 * across + t * 5) * t * 0.1,
        0.24 * across * across + t * 0.88 - Math.sin(angle) * 0.8);
    }
    g.computeVertexNormals();
    return g;
  },
  /** A conductor coil wound around the storm mast. */
  coil: () => {
    const points = [];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48, a = t * TAU * 4;
      points.push(new Vector3(Math.cos(a) * (0.3 - t * 0.1), 0.3 + t * 2.0, Math.sin(a) * (0.3 - t * 0.1)));
    }
    return new TubeGeometry(new CatmullRomCurve3(points), 160, 0.035, 6, false);
  },
  /** A five-sided gem with a canted, asymmetric crown and pavilion. */
  prism: () => {
    const g = lathe([[0,-0.75],[0.25,-0.24],[0.29,0.02],[0.18,0.31],[0,0.85]], 5).toNonIndexed();
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      pos.setXYZ(i, pos.getX(i) + y * 0.16, y, pos.getZ(i) * 0.72);
    }
    g.computeVertexNormals();
    return g;
  }
};

function form(v, name) {
  return poolGeometry(v, `convergenceForm:${name}`, FORMS[name]);
}

/* ------------------------------------------------------------------------ */
/* Sculptures                                                               */
/* ------------------------------------------------------------------------ */

/** Record the base pose of a node for the presentation's motion kinds. */
function animate(mesh, kind, phase = 0) {
  mesh.userData.convergenceMotion = { kind, phase, scale: mesh.scale.clone(), position: mesh.position.clone() };
  return mesh;
}

// Opaque facets take scene light. Emission stays on the narrow reaction seams.
const BODY = {
  glacial: [0x285d85, 0x04172b, 0.24, 0.19],
  brine: [0x146777, 0x031a25, 0.27, 0.21],
  basalt: [0x555258, 0x050404, 0.11, 0.87],
  shale: [0x827468, 0x080604, 0.15, 0.81],
  amethyst: [0xaa78b9, 0x140e21, 0.25, 0.26],
  tourmaline: [0x54a69d, 0x071818, 0.25, 0.23],
  amber: [0xbb9174, 0x210e06, 0.31, 0.23]
};
function body(v, key) {
  const [color, emissive, metalness, roughness] = BODY[key];
  return poolMaterial(v, `convergenceBody:${key}`, () => {
    const water = key === 'brine', rock = key === 'basalt' || key === 'shale';
    const mat = new MeshStandardMaterial({
      color, emissive, metalness, roughness, flatShading: !water, side: water ? DoubleSide : FrontSide
    });
    // The curling sheet's UV follows its root up to the folding lip. Irregular
    // foam rides the lip; the darker trough retains its own reflected light.
    const pattern = water ? `
      float eddy = sin(vFold.x * 23.0 + vFold.z * 4.0 + uFlowClock * 1.4) * 0.035
                + sin(vFold.x * 51.0 - uFlowClock * 1.8) * 0.019;
      float cells = sin(vFold.x*17.0 + sin(vFoldUv.y*19.0) + uFlowClock*1.5)
                  * sin(vFoldUv.y*31.0 + vFold.x*6.5 - uFlowClock*1.1);
      float foam = smoothstep(.64,.82,vFoldUv.y + eddy + cells*.12) *
                   (.28 + .72*smoothstep(-.23,.38,cells));
      float streak = abs(sin(vFold.x*18.0 + sin(vFoldUv.y*7.0)*2.7 + uFlowClock*1.15));
      diffuseColor.rgb *= .69 + .31*smoothstep(.16,.88,streak);
      float lace = smoothstep(0.90, 0.99, sin(vFoldUv.y*23.0 + vFold.x*2.2 + eddy*19.0 - uFlowClock));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.24,.65,.62), .5*lace*vFoldUv.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.69,.91,.85), foam);
    ` : rock ? `
      float seam = sin(vFold.y * 59.0 + vFold.x * 9.0 + sin(vFold.z * 8.0) * 1.7);
      float grain = fract(sin(dot(floor(vFold*58.0),vec3(31.3,57.1,71.9)))*1534.37);
      diffuseColor.rgb *= .84 + .16*grain + .20*smoothstep(.54,.98,seam);
    ` : `
      float cleavage = abs(fract(vFold.y*2.4 + vFold.z*.45 + vFold.x*.7)-.5);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.37,.60,.67), .23*(1.0-smoothstep(.008,.038,cleavage)));
    `;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uFlowClock = v.terrainTime;
      shader.vertexShader = shader.vertexShader.replace('#include <common>',
        '#include <common>\nvarying vec3 vFold; varying vec2 vFoldUv;').replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvFold = position; vFoldUv = uv;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>',
        '#include <common>\nvarying vec3 vFold; varying vec2 vFoldUv; uniform float uFlowClock;')
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + pattern);
    };
    mat.customProgramCacheKey = () => `convergence-body-${key}`;
    return mat;
  });
}

/** Fire nova: brazier, ribs, a core of tongues and a ring of flames. */
function sculptPromethean(v, g) {
  const m = (...a) => v.mesh(...a);
  m(form(v, 'brazier'), 'iron', g, 0, 0.02, 0, 1.15, 0.9, 1.15);
  v.ring(g, 'bronze', 1.1, 0.35);
  m(form(v, 'rim'), 'bronze', g, 0, 0.08, 0, 2.5).rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3;
    animate(m(form(v, 'tongue'), 'fire', g, Math.sin(a) * 0.18, 0.5, Math.cos(a) * 0.18, 0.55, 1.05 - i * 0.1, 0.55), 'flame', i * 2.1).rotation.y = a;
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8, x = Math.sin(a), z = Math.cos(a);
    const rib = m('shaft', 'bronze', g, x * 0.65, 0.7, z * 0.65, 0.45, 0.98, 0.45);
    rib.rotation.z = x * 0.5;
    rib.rotation.x = -z * 0.5;
    const flame = animate(m(form(v, 'tongue'), 'fire', g, x * 1.2, 0.05, z * 1.2, 0.32, 0.75 + (i % 3) * 0.12, 0.32), 'flame', i);
    flame.rotation.set(-z * 0.35, a, x * 0.35);
    m('box', 'gold', g, x * 2.5, 0.1, z * 2.5, 0.14, 0.07, 0.45).rotation.y = a;
  }
}

/** Frost crown: a core spire, six steel-footed satellites, struts between. */
function sculptCrystallization(v, g) {
  const m = (...a) => v.mesh(...a);
  m(form(v, 'rim'), body(v, 'glacial'), g, 0, 0.1, 0, 3).rotation.x = Math.PI / 2;
  animate(m(form(v, 'spire'), body(v, 'glacial'), g, 0, 0.1, 0, 1.25, 1.1, 1.25), 'crystal', 0);
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3 + 0.5;
    const s = animate(m(form(v, 'spire'), body(v, 'glacial'), g, Math.sin(a) * 0.45, 0, Math.cos(a) * 0.45, 0.6, 0.55, 0.6), 'crystal', 1 + i);
    s.rotation.set(Math.cos(a) * 0.3, a, -Math.sin(a) * 0.3);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6, x = Math.sin(a), z = Math.cos(a);
    m('base', 'steel', g, x * 3, 0.1, z * 3, 0.5, 0.5, 0.5);
    animate(m(form(v, 'spire'), body(v, 'glacial'), g, x * 3, 0.15, z * 3, 0.85, 0.8, 0.85), 'crystal', i + 4).rotation.y = a;
    const lean = m(form(v, 'spire'), body(v, 'glacial'), g, x * 2.5, 0.05, z * 2.5, 0.38, 0.4, 0.38);
    lean.rotation.set(-z * 0.55, a, x * 0.55);
    m('box', 'steel', g, x * 2.15, 0.14, z * 2.15, 0.08, 0.08, 1).rotation.y = a;
  }
}

/** Three traveling breakers and detached drops along the aimed channel. */
function sculptHydrodynamic(v, g) {
  const m = (...a) => v.mesh(...a);
  for (let i = 0; i < 3; i++) {
    const z = -1.3 + i * 3.1;
    const r = 0.7 + i * 0.15;
    const lipHeight = 0.35 + i * 0.2;
    for (let j = 0; j < 5; j++) {
      const a = (j * Math.PI) / 4;
      animate(m('sphere', 'water', g, Math.cos(a) * r, lipHeight + Math.sin(a) * r, z, 0.05 + (j % 2) * 0.03), 'droplet', i * 6 + j);
    }
  }
  for (let c = 0; c < 3; c++) {
    animate(m(form(v, 'crest'), body(v, 'brine'), g, (c - 1) * 0.14, 0, -0.66 + c * 2.25, c === 1 ? 1.06 : 0.84, [0.63,1.30,0.95][c], 0.72 + c * 0.13), 'breaker', c)
      .rotation.z = [-0.12,0.12,-0.15][c];
  }
}

/** Earth eruptions: a basalt column cluster per disc, strata and a seam. */
function sculptLithification(v, g) {
  const m = (...a) => v.mesh(...a);
  for (let i = -1; i <= 1; i++) {
    const z = i * 2.5;
    const height = faultHeight(i);
    for (const lip of addFaultOutcrop(v, g, i)) animate(lip, 'eruption', i + 1);
    for (let j = 0; j < 5; j++) {
      const a = (j * TAU) / 5 + i;
      const col = animate(m(form(v, 'column'), body(v, j % 2 ? 'shale' : 'basalt'), g, Math.sin(a) * 0.72, 0.45 * height, z + Math.cos(a) * 0.72, 0.55, (0.9 + (j % 3) * 0.2) * height, 0.55), 'eruption', i + 1 + j * 0.3);
      col.rotation.set(Math.cos(a) * 0.2, a, -Math.sin(a) * 0.2);
    }
    for (let j = 0; j < 4; j++) {
      const a = (j * TAU) / 4;
      const chip = m(form(v, 'column'), body(v, 'shale'), g, Math.sin(a) * 0.89, 0.11, z + Math.cos(a) * 0.89, 0.39, 0.22, 0.34);
      animate(chip, 'spall', (i + 1) * 0.85 + j * 0.14);
      chip.rotation.set(Math.sin(a) * 0.5, a, Math.cos(a) * 0.4);
    }
    m(form(v, 'rim'), body(v, 'shale'), g, 0, 0.12, z, 1.15).rotation.x = Math.PI / 2;
  }
}

/** Crystal fan: a central prism, three beams with blades riding them. */
function sculptPrismatic(v, g) {
  const m = (...a) => v.mesh(...a);
  v.ring(g, 'gold', 0.8, 0.1);
  animate(m(form(v, 'prism'), body(v, 'amethyst'), g, 0, 1, 0, 1.4, 1.5, 1.4), 'prism', 0);
  for (const a of [-0.48, 0, 0.48]) {
    const x = Math.sin(a), z = Math.cos(a);
    const glass = body(v, a < 0 ? 'tourmaline' : a > 0 ? 'amber' : 'amethyst');
    const beam = m('shaft', glass, g, x * 3, 0.8, z * 3, 0.12, 6, 0.12);
    beam.quaternion.setFromUnitVectors(UP, _dir.set(x, 0, z));
    for (let j = 1; j <= 4; j++) {
      const blade = animate(m(form(v, 'prism'), glass, g, x * j * 1.3, 0.8, z * j * 1.3, 0.49, 0.7, 0.49), 'facet', j);
      blade.rotation.set(0, a + Math.PI / 2, a);
    }
    m(form(v, 'prism'), glass, g, x * 6, 0.8, z * 6, 0.9, 1.1, 0.9).rotation.set(0, a, a);
  }
}

/** Storm catalyst: an insulated conductor mast, energised coil and ground rods. */
function sculptStorm(v, g) {
  const m = (...a) => v.mesh(...a);
  m('base', 'iron', g, 0, 0.4, 0, 0.7);
  m('shaft', 'steel', g, 0, 1.3, 0, 1.52, 2, 1.52);
  m(form(v, 'coil'), 'storm', g, 0, 0, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3;
    animate(m('shard', 'storm', g, Math.sin(a) * 0.7, 1.7, Math.cos(a) * 0.7, 0.18, 0.75, 0.18), 'prism', i);
    const hoop = m(form(v, 'rim'), 'bronze', g, 0, 0.28 + i * 0.32, 0, 0.58 + i * 0.11);
    hoop.rotation.x = Math.PI / 2;
  }
  m('sphere', 'storm', g, 0, 2.45, 0, 0.3);
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12, r = 1.2 + (i % 3) * 0.8;
    const rod = m('shaft', i % 3 === 0 ? 'storm' : 'steel', g, Math.sin(a) * r, 0.38, Math.cos(a) * r, 0.43, 0.87, 0.43);
    rod.rotation.z = -Math.sin(a) * 0.42;
    rod.rotation.x = Math.cos(a) * 0.42;
  }
}

// The moving piece is distinct from the pooled field. Its clock matches the
// order and timing of the secondary strikes in ConvergenceWave.
function sculptWaveInstruments(v, group, preset) {
  const mesh = (shape, material, x, y, z, sx, sy = sx, sz = sx) =>
    v.mesh(shape, material, group, x, y, z, sx, sy, sz);
  const moving = (node, kind, beat) => animate(node, kind, beat);
  if (preset.beats) {
    const part=(geometry,material,x,y,z,sx,sy,sz,kind,phase=0)=>{
      const node=mesh(geometry,material,x,y,z,sx,sy,sz);
      return moving(node,kind,phase);
    };
    switch (preset.element) {
      case 'gravity':
        part('sphere','iron',0,2.03,0,0.52,0.5,0.51,'moving-core');
        break;
      case 'shadow':
        for (const side of [-1,1]) part('shard','weaveAmethyst',side*1.25,1.44,1.39,0.14,0.37,0.11,'shadow-eye');
        break;
      case 'void':
        for (const side of [-1,1]) {
          const jaw=part('shard','steel',side*1.1,1.42,0,0.58,0.95,0.09,'closing-jaw',side);
          jaw.rotation.z=-side*0.62;
        }
        // The interface is a rift: a black tear between the jaws with a pale lip, plus a black mass hanging in it.
        riftSlit(v,group,0,1.5,0,1.35,0.15);
        inkMass(v,group,0,1.42,0.02,0.28,3,5);
        break;
      case 'blood':
        for(const side of [-1,1]) part('sphere','fire',side*1.91,0.67,1.38,0.13,0.16,0.13,'return-pulse',side);
        break;
      case 'arcane': {
        const head=part('box','bronze',0.14,2.85,-0.1,0.63,0.32,0.39,'stamp');
        head.rotation.z=0.22;
        part('shaft','steel',0.16,3.21,-0.1,0.6,0.85,0.59,'stamp');
        break;
      }
      case 'illusion':
        for(const [x,z,k,phase] of [[0,0,1,0],[-2.15,1.25,0.68,0.37],[1.65,2.1,0.81,0.79]])
        {
          for(const side of [-1,1]) part('shard','ice',x+side*k*0.37,0.3+k*1.55,z+0.42,k*0.14,k*0.07,k*0.10,'mask-eye',phase);
          // A pane of mirror glass behind each double: the synthesis is the same figure refracted.
          mirrorPane(v,group,x,0.3+k*1.0,z+0.1,k*0.95,k*1.5,0.3*(phase-0.4),0);
        }
        break;
      case 'time':
        part('sphere','bronze',0,0.48,0.29,0.23,0.27,0.09,'clock-bob');
        break;
      case 'motion': {
        const tracer=part('shard','ice',0,0.88,-1.3,0.21,0.13,0.5,'moving-front');
        tracer.userData.rails=preset.localShapes;
        break;
      }
      case 'tech':
        for(const [x,z,t] of [[0,0,0.22],[-2.25,-0.8,0.49],[2.25,0.8,0.79]])
          part('sphere','force',x,1.57,z,0.17,0.18,0.17,'mask-eye',t);
        break;
      case 'force':
        for(const [z,k,t] of [[0,1,0.33],[2.25,0.76,0.64],[4.55,1.18,0.97]])
          part('box','bronze',0,k*1.50,z,0.8*k,0.49*k,0.64*k,'hammer-drop',t);
        break;
    }
    return;
  }
  if (preset.element === 'light') {
    for (const [i,z] of [-0.3,2.2,4.9].entries()) {
      mesh('base','bronze',0,0.13,z,0.64,1.15,0.62);
      mesh('shaft','steel',0,0.38,z,0.6,0.68,0.6);
      const lens = mesh('sphere','ice',0,1.12,z,0.36,0.52,0.075);
      lens.rotation.y = -0.29 + i*0.17;
    }
    // A small bright core travels down the optical axis.
    moving(mesh('shard','gold',0,1.14,-1.15,0.09,0.09,0.38),'wave-photon',0);
  } else if (preset.element === 'sound') {
    for (const [i,side] of [-1,1].entries()) {
      const hammer = moving(mesh('shaft','bronze',side*0.92,1.0,1.22,0.55,1.45,0.55),'wave-hammer',i);
      hammer.rotation.z = -side*0.37;
      moving(mesh('sphere','steel',side*1.17,1.58,1.22,0.27,0.32,0.27),'wave-hammer',i);
      const bell=mesh('ring','bronze',side*1.16,0.64,0.76,0.39);
      bell.rotation.x=Math.PI/2;
    }
  } else if (preset.element === 'holy') {
    for(const side of [-1,1]) for(const z of [-0.7,0.7]) {
      mesh('base','iron',side*2,0.11,z,0.44,0.9,0.52);
      mesh('shaft','bronze',side*2,0.32,z,0.87,0.48,0.87);
    }
    const center=mesh('shard','gold',0,2.46,0,0.17,0.38,0.17);
    moving(center,'wave-votive',0);
  } else {
    preset.localShapes.forEach((area,i)=>{
      const { x,z,r }=area;
      if (preset.element==='nature') {
        const seed=mesh('sphere','gold',x,0.88*r,z,0.23*r,0.33*r,0.23*r);
        moving(seed,'wave-kernel',i);
      } else if (preset.element==='poison') {
        for(let j=0;j<3;j++) {
          const angle=j*TAU/3+i;
          moving(mesh('sphere','weaveAmethyst',x+0.42*r*Math.sin(angle),1.12*r,z+0.42*r*Math.cos(angle),
            0.16*r,0.25*r,0.16*r),'wave-spore',i+j*0.17);
        }
      } else if (preset.element==='cosmic') {
        const moon=mesh('sphere','ice',x,1.0,z,0.12*r);
        moon.userData.orbitRadius=0.59*r;
        moving(moon,'wave-moon',i);
      } else if (preset.element==='wind') {
        const cap=mesh('ring','weaveVane',x,0.33,z,0.43*r,0.43*r,0.43*r);
        cap.rotation.x=Math.PI/2;
        moving(cap,'wave-votive',i);
      }
    });
  }
}

const SCULPTORS = {
  'promethean-ignition': sculptPromethean,
  'absolute-crystallization': sculptCrystallization,
  'hydrodynamic-synthesis': sculptHydrodynamic,
  'elemental-lithification': sculptLithification,
  'prismatic-multiplication': sculptPrismatic,
  'storm-catalyst': sculptStorm
};

/* ------------------------------------------------------------------------ */
/* Shader layers                                                            */
/* ------------------------------------------------------------------------ */

/** Pool the ground / shock / warp / burst / gather resources of one move. */
function moveResources(v, p, slug) {
  const [core, edge] = CONVERGENCE_HERO_COLORS[slug];
  const clock = v.terrainTime;
  const shapes = localShapes(p);
  const keys = {
    ground: poolMaterial(v, `convergenceGround:${slug}`, () =>
      createGroundMaterial({ clock, tint: core, tintB: edge, pattern: GROUND[p.element], paletteKey: slug })),
    shock: poolMaterial(v, `convergenceShock:${slug}`, () =>
      createShockMaterial({ clock, tint: edge, tintB: core, paletteKey: slug, depthTest: false })),
    warp: poolMaterial(v, 'convergenceWarp', () => createWarpMaterial({ clock, tint: '#ffffff' })),
    burstMat: poolMaterial(v, `convergenceBurstMaterial:${slug}`, () =>
      createMoteMaterial({ clock, tint: edge, tintB: core, style: MOTE_STYLE.BURST, paletteKey: slug })),
    gatherMat: poolMaterial(v, `convergenceGatherMaterial:${slug}`, () =>
      createMoteMaterial({ clock, tint: edge, tintB: core, style: MOTE_STYLE.GATHER, paletteKey: slug, depthTest: false })),
    // Burst anchors are scattered inside the strike shapes themselves.
    burst: poolGeometry(v, `convergenceBurst:${slug}`, () => createMoteGeometry(burstAnchors(shapes), 72)),
    gather: poolGeometry(v, `convergenceGather:${slug}`, () => createMoteRing(64, p.radius * 0.85, 0.15, 0.12))
  };
  return { keys, shapes };
}

/** A deterministic scatter of points inside the strike shapes (an attribute-like accessor). */
function burstAnchors(shapes) {
  const points = [];
  for (let i = 0; i < 72; i++) {
    const s = shapes[i % shapes.length];
    const h = (i * 0.618034) % 1;
    const a = i * 2.39996323;
    if (s.kind === 'disc') {
      const r = s.r * Math.sqrt(h) * 0.9;
      points.push([s.x + Math.cos(a) * r, 0.2 + h * 0.4, s.z + Math.sin(a) * r]);
    } else {
      const t = h;
      const side = Math.sin(a) * s.r * 0.8;
      const dx = s.bx - s.ax, dz = s.bz - s.az, len = Math.hypot(dx, dz) || 1;
      points.push([s.ax + dx * t - (dz / len) * side, 0.2 + ((i * 0.37) % 1) * 0.4, s.az + dz * t + (dx / len) * side]);
    }
  }
  return { count: points.length, getX: (i) => points[i][0], getY: (i) => points[i][1], getZ: (i) => points[i][2] };
}

/** Fit a unit-disc layer to a strike shape: a disc, or an ellipse over a capsule. */
function fitToShape(mesh, s, pad) {
  if (s.kind === 'disc') {
    mesh.position.x = s.x;
    mesh.position.z = s.z;
    mesh.scale.set(s.r * pad, 1, s.r * pad);
    return mesh;
  }
  const dx = s.bx - s.ax, dz = s.bz - s.az, len = Math.hypot(dx, dz);
  mesh.position.x = (s.ax + s.bx) / 2;
  mesh.position.z = (s.az + s.bz) / 2;
  mesh.rotation.y = Math.atan2(dx, dz);
  mesh.scale.set(s.r * pad, 1, (len / 2 + s.r) * pad);
  return mesh;
}

/** Put an overlay subtree on the VFX layer, above terrain, out of the shadow pass. */
function overlayLayer(root) {
  root.traverse((n) => {
    if (!n.isMesh && !n.isPoints) return;
    n.renderOrder = Math.max(100, n.renderOrder);
    n.castShadow = false;
    n.receiveShadow = false;
    if (n.layers.mask === 1 << LAYER.WORLD) n.layers.set(LAYER.VFX);
  });
}

/* ------------------------------------------------------------------------ */
/* Entry points used by MechanicPresentation                                */
/* ------------------------------------------------------------------------ */

/** Impact rig for a convergence cue. Returns false for an unknown uid. */
export function drawConvergenceArt(v, g, uid) {
  const p = profileOf(uid);
  if (!p) return false;
  const slug = uid.split('/').at(-1);
  const sculpt = SCULPTORS[slug];
  if (!sculpt && !WAVE_FORMS[p.element]) return false;
  const life = p.life ?? 1.8;
  g.userData.convergenceLife = life;
  g.userData.convergenceStrength = 1;
  registerRig(v, g);
  // 7. Shake / flash / light punch, fired when the rig lands in the scene.
  const beat = { storm: .54, crystal: .58, earth: .72, force: .65, fire: .77, water: .74 };
  armBeat(g, 'convergence', slug, beat[p.element] ?? 1);

  // 1. Solid sculpture. Everything built so far is solid and sinks out.
  sculpt?.(v, g);
  if (p.localShapes) sculptWaveInstruments(v,g,p);
  const signature = addReactionForm(v, g, p);
  animate(signature, p.element === 'crystal' ? 'crystal-beams' : p.element, 0);
  for (const n of g.children) if (n.isMesh) bindSolidExit(v, n, 'convergence', life);

  // These layered impacts already have bright perimeter and ground art.
  const shockStrength = ({
    'promethean-ignition': 0.3, 'storm-catalyst': 0.22,
    'hydrodynamic-synthesis': 0.28, 'elemental-lithification': 0.17,
    'prismatic-multiplication': 0.22
  })[slug] ?? 0.82;
  // 3 + 6. Full-zone ground field + strike-shape marks; burst motes out of them.
  const { keys, shapes } = moveResources(v, p, slug);
  if (p.radius > 0) {
    addGround(v, g, 'convergence', keys.ground, p.radius * 1.04, { name: 'convergence-ground-zone', life, seed: 9.3, strength: 0.92 });
  }
  shapes.forEach((s, i) => {
    fitToShape(addGround(v, g, 'convergence', keys.ground, 1, { name: `convergence-ground-${i}`, life, seed: i * 1.7, strength: p.pattern === 'fan' ? 0.65 : p.element === 'storm' ? 0.72 : 0.88 }), s, 1.06);
  });
  addMotes(v, g, 'convergence', keys.burst, keys.burstMat, { name: `convergenceBurst:${slug}`, life, seed: 3 });

  // 4 + 5. The impact layer: exact boundaries, plus shock and warp per shape.
  const impact = new Group();
  impact.name = 'convergence-impact';
  impact.userData.convergenceLayer = 'impact';
  g.add(impact);
  const mat = EXTRA_OVERLAY[p.element]
    ? overlayMaterial(v, p.element, EXTRA_OVERLAY[p.element])
    : `convergenceOverlay-${p.element}`;
  for (const [i, shape] of shapes.entries()) {
    if (shape.kind === 'disc') {
      const halo = v.mesh(form(v, 'rim'), mat, impact, 0, 0.09, 0, shape.r);
      halo.rotation.x = Math.PI / 2;
      halo.name = `impact-disc-${i}`;
      halo.position.x = shape.x;
      halo.position.z = shape.z;
      for (let j = 0; j < 6; j++) {
        const a = (j * TAU) / 6;
        v.mesh('shard', mat, impact, shape.x + Math.sin(a) * shape.r * 0.82, 0.16, shape.z + Math.cos(a) * shape.r * 0.82, 0.08, 0.2, 0.08);
      }
    } else {
      const dx = shape.bx - shape.ax, dz = shape.bz - shape.az, len = Math.hypot(dx, dz);
      const ux = dx / len, uz = dz / len, px = -uz, pz = ux;
      for (const [end, point] of [[shape.ax, shape.az], [shape.bx, shape.bz]].entries()) {
        const halo = v.mesh(form(v, 'rim'), mat, impact, 0, 0.09, 0, shape.r);
      halo.rotation.x = Math.PI / 2;
        halo.name = `impact-cap-${i}-${end}`;
        halo.position.x = point[0];
        halo.position.z = point[1];
      }
      for (const side of [-1, 1]) {
        const rail = v.mesh('shaft', mat, impact, (shape.ax + shape.bx) / 2 + px * shape.r * side, 0.1, (shape.az + shape.bz) / 2 + pz * shape.r * side, 0.26, len, 0.26);
        rail.name = `impact-rail-${i}-${side}`;
        rail.quaternion.setFromUnitVectors(UP, _dir.set(ux, 0, uz));
      }
    }
    // 5. Parented to the rig: the front outlives the half-second boundary flash.
    // Drawn over raised terrain like the overlay (the material skips the depth test).
    const shock = fitToShape(addShock(v, g, 'convergence', keys.shock, keys.warp, 1, { name: `impact-shock-${i}`, life, seed: i, strength: shockStrength, renderOrder: 101 }), shape, 1);
    const warp = g.getObjectByName(`impact-shock-${i}-warp`);
    if (warp) fitToShape(warp, shape, 1);
    shock.userData.convergenceShock = i;
  }
  overlayLayer(impact);
  return true;
}

/** Pre-impact charge, shown for the move's real anticipation time. */
export function drawConvergenceCharge(v, g, uid) {
  const p = profileOf(uid);
  if (!p) return false;
  const slug = uid.split('/').at(-1);
  const material = EXTRA_OVERLAY[p.element]
    ? overlayMaterial(v, p.element, EXTRA_OVERLAY[p.element])
    : `convergenceOverlay-${p.element}`;
  const charge = new Group();
  charge.name = 'convergence-charge';
  charge.userData.convergenceLayer = 'charge';
  g.add(charge);
  const edge = v.mesh(form(v, 'rim'), material, charge, 0, 0.08, 0, p.radius);
  edge.rotation.x = Math.PI / 2;
  addReactionCharge(v, charge, p);
  charge.userData.radialCharge = p.element === 'fire' || p.element === 'storm';
  // 2. Motes pulled in to the core over the anticipation time.
  if (CONVERGENCE_HERO_COLORS[slug]) {
    const { keys } = moveResources(v, p, slug);
    addMotes(v, charge, 'convergence', keys.gather, keys.gatherMat, { name: `convergenceGather:${slug}`, life: p.anticipation, outro: false });
    // 3. The forming floor mark, at low strength, under the rig (depth-tested).
    // A short exit of its own hands it over to the impact mark without a cut.
    addGround(v, g, 'convergence', keys.ground, p.radius, { name: 'convergence-charge-ground', life: p.anticipation, strength: 0.45, outroTime: 0.15, seed: 5 });
  }
  overlayLayer(charge);
  return true;
}

/** Sample each sculptural beat from cast age, including while stepping back
 * through a capture. Reduced-motion changes restore the authored rest pose. */
export function poseConvergence(rig, age, reduced) {
  const clamp = (n) => Math.max(0, Math.min(1, n));
  rig.traverse((node) => {
    const layer = node.userData.convergenceLayer;
    if (layer === 'impact') {
      node.visible = age < 0.5;
      node.scale.y = reduced ? 1 : Math.max(0.1, Math.min(1, age / 0.2));
    }
    if (layer === 'charge') node.rotation.y = reduced || !node.userData.radialCharge ? 0 : age * 0.7;
    const motion = node.userData.convergenceMotion;
    if (!motion) return;
    const { kind, phase, scale, position } = motion;
    motion.rotation ??= node.rotation.clone(); // authors tilt the solid after tagging it
    node.rotation.copy(motion.rotation);
    if (kind === 'shadow') node.visible = reduced || age > 0.52;
    node.position.copy(position);
    node.scale.copy(scale);
    if (reduced) return;
    switch (kind) {
      case 'moving-core':
        node.position.z += gravityTravel(age);
        node.scale.multiplyScalar(1+0.10*Math.sin(age*10));
        break;
      case 'shadow-eye':
        node.scale.multiplyScalar(Math.max(0.01,clamp((age-0.52)/0.23)));
        break;
      case 'closing-jaw':
        node.position.x -= phase*0.83*Math.exp(-((age-0.56)**2)/0.026);
        break;
      case 'return-pulse': {
        const t=clamp((age-(phase<0?0.37:0.61))/0.34);
        node.position.multiplyScalar(1-t);
        node.position.y+=1.48*t+0.64*Math.sin(t*Math.PI);
        break;
      }
      case 'stamp':
        node.position.y -= 0.95*Math.exp(-((age-0.50)**2)/0.022);
        break;
      case 'mask-eye':
        node.scale.multiplyScalar(0.66+1.35*Math.exp(-((age-phase)**2)/0.023));
        break;
      case 'clock-bob':
        node.position.x+=0.82*Math.sin(age*4.8);
        node.position.y+=0.24*Math.sin(age*4.8)**2;
        break;
      case 'moving-front': {
        const rails=node.userData.rails, k=Math.min(2.999,age/0.25);
        const section=rails[Math.floor(k)], t=k%1;
        node.position.x=section.ax+(section.bx-section.ax)*t;
        node.position.z=section.az+(section.bz-section.az)*t;
        node.rotation.y=Math.atan2(section.bx-section.ax,section.bz-section.az);
        break;
      }
      case 'hammer-drop':
        node.position.y -= 0.85*Math.exp(-((age-phase)**2)/0.015);
        break;
      case 'gravity':
        node.position.z += gravityTravel(age);
        node.rotation.y += 1.18*age;
        node.scale.y *= 0.85 + 0.20*Math.cos(age*7);
        break;
      case 'shadow':
        node.visible = age > 0.52;
        node.scale.y *= 0.24+0.76*clamp((age-0.52)/0.22);
        break;
      case 'void':
        node.scale.x *= 0.62 + 0.38*clamp(age/0.26) + 0.10*Math.sin(age*9);
        break;
      case 'blood':
        node.scale.multiplyScalar(1+0.12*Math.sin(age*12)*Math.exp(-age*0.8));
        break;
      case 'arcane':
      case 'motion':
        node.scale.z *= 0.52 + 0.48*clamp(age/0.38);
        break;
      case 'illusion':
        node.position.y += 0.19*Math.sin(age*5);
        node.rotation.y += 0.05*Math.sin(age*6);
        break;
      case 'time':
        node.position.y += 0.06*Math.cos(age*7);
        node.rotation.z += 0.09*Math.sin(age*7);
        break;
      case 'tech':
        node.scale.y *= 0.4+0.6*clamp(age/0.25)+0.02*Math.sin(age*17);
        break;
      case 'force':
        node.scale.y *= 1-0.18*Math.abs(Math.sin(age*10));
        break;
      case 'wave-photon':
        node.position.z += (age*0.94 % 1)*7;
        break;
      case 'wave-hammer': {
        const strike=Math.max(0,1-Math.abs(age-(phase+1)*0.30)/0.15);
        node.position.x += (phase ? 1 : -1)*0.28*strike;
        node.position.y += 0.07*strike;
        break;
      }
      case 'wave-votive':
        node.position.y += 0.16*Math.sin(age*4+phase);
        break;
      case 'wave-kernel':
      case 'wave-spore': {
        const t=clamp((age-0.39*(phase+1))/0.56);
        node.position.y += (kind==='wave-spore'?1.18:0.63)*Math.sin(Math.PI*t);
        node.scale.multiplyScalar(1+0.35*Math.sin(Math.PI*t));
        break;
      }
      case 'wave-moon': {
        const angle=phase+age*3.8;
        const r=node.userData.orbitRadius;
        node.position.x+=r*Math.cos(angle);
        node.position.z+=r*Math.sin(angle)*0.62;
        node.position.y+=r*Math.sin(angle)*0.44;
        break;
      }
      case 'wind':
        node.scale.y *= 0.55+0.45*clamp(age/0.4)+0.035*Math.sin(age*6);
        break;
      case 'sound':
        node.scale.y *= 1+0.19*Math.sin(age*21)*Math.exp(-1.3*age);
        break;
      case 'nature':
      case 'poison':
        node.scale.y *= 0.25+0.75*clamp(age/(kind==='nature'?0.46:0.32))+0.045*Math.sin(age*7);
        break;
      case 'light':
        node.scale.x *= 0.6+0.4*clamp(age/0.28);
        break;
      case 'holy':
        node.scale.y *= 0.5+0.5*clamp(age/0.37);
        break;
      case 'cosmic':
        node.position.y += 0.21*Math.sin(age*3);
        break;
      case 'flame':
        node.scale.y *= 0.84 + 0.18*Math.sin(age*11+phase);
        node.rotation.z += 0.12*Math.sin(age*8+phase);
        break;
      case 'fire':
        node.rotation.y += age*0.90;
        node.scale.y *= (0.64+0.36*clamp(age/0.22))*(1+0.07*Math.sin(age*9));
        break;
      case 'crystal':
        node.scale.y *= Math.max(0.02,clamp((age-phase*0.038)/0.29));
        break;
      case 'frost':
        node.scale.y *= Math.max(0.03,clamp((age-0.18)/0.41));
        break;
      case 'droplet': {
        const t = (age*1.25 + phase*0.137)%1;
        node.position.y += 0.43*4*t*(1-t);
        node.position.z += (t-0.5)*0.68;
        node.scale.y *= 1.24-0.37*t;
        break;
      }
      case 'breaker': {
        const t = clamp((age-phase*0.085)/0.98);
        node.position.z += 0.73*t-0.22;
        node.scale.y *= 0.73+0.42*Math.sin(t*Math.PI*0.93);
        node.rotation.x += 0.15-0.38*t;
        break;
      }
      case 'water':
        node.position.z += 0.63*clamp(age/1.05)-0.19;
        node.scale.y *= 0.88+0.20*Math.sin(clamp(age/1.05)*Math.PI);
        break;
      case 'eruption': {
        const t = clamp((age-phase*0.115)/0.34);
        const lift = 1-(1-t)**3 + 0.07*Math.sin(t*Math.PI);
        node.scale.y *= Math.max(0.02,lift);
        node.position.y *= lift;
        node.rotation.z += 0.12*Math.sin(t*Math.PI)*(phase%2 ? 1 : -1);
        break;
      }
      case 'spall': {
        const t = clamp((age-phase*0.13-0.04)/0.54), arc=4*t*(1-t);
        node.position.y += (0.35+phase*0.09)*arc;
        node.rotation.x += 1.4*t;
        node.rotation.z += 0.53*t;
        break;
      }
      case 'earth':
        node.scale.y *= Math.max(0.025,clamp((age-0.06)/0.50));
        break;
      case 'prism':
        node.scale.multiplyScalar(0.88+0.12*Math.sin(age*7-phase));
        break;
      case 'facet': {
        const t=clamp((age-phase*0.048)/0.35);
        node.scale.multiplyScalar(0.4+0.6*t);
        node.rotation.y += (1-t)*1.15;
        break;
      }
      case 'crystal-beams': {
        const reveal = 0.12+0.88*clamp(age/0.25);
        node.scale.x *= reveal;
        node.scale.z *= reveal;
        break;
      }
      case 'storm':
        node.scale.y *= 0.88+0.12*Math.cos(age*13);
        node.rotation.y += 0.08*Math.sin(age*9);
        break;
    }
  });
}
