/**
 * Volumetric layers per element.
 *
 * Every castable and mechanic in the sandbox belongs to one of the 23 elements
 * (`config/elements.js`). On top of whatever the ability draws itself, the
 * host adds raymarched volumes in that element's character: a breath of it at
 * the caster, a wake behind anything that travels, a stack of layers where it
 * lands, and a puff on whatever it hits (`effects/ElementVolumetrics.js`).
 *
 * Plain data, no three.js, so the tests can read it in node.
 *
 * ## A layer
 *
 *   kind     BILLOW  a cloud that boils outward (smoke, steam, dust, spores)
 *            COLUMN  a tall plume or a shaft of light, streaked vertically
 *            SLAB    a low fog bank hugging the floor, denser at the bottom
 *            VORTEX  a twisting ring of vapour (wind, gravity, cosmic)
 *            SHELL   a hollow pressure front that races outward (sound, force)
 *   size     [x, y, z] radii as multiples of the event's radius
 *   lift     where the centre sits, as a fraction of the y radius (1 = resting on the floor)
 *   grow     scale at the end of life relative to the start (< 1 collapses inward)
 *   life     seconds
 *   rise     metres per second the whole volume drifts up (negative sinks)
 *   density  optical thickness
 *   absorb   0 = pure glow (added light), 1 = opaque smoke that hides what is behind
 *   core / edge   colour where the volume is thick / thin
 *   noise    frequency of the billows
 *   flow     [x, y, z] how fast the noise scrolls through the volume (upward = rising wisps)
 *   swirl    radians per second of twist (VORTEX and BILLOW)
 *   fx       sparkle (glints), scan (scanlines), flicker (strobing charge), hue (iridescence)
 */

export const VOLUME_KIND = Object.freeze({ BILLOW: 0, COLUMN: 1, SLAB: 2, VORTEX: 3, SHELL: 4 });

/** Values a layer takes when neither it nor its element says otherwise. */
export const LAYER_DEFAULTS = Object.freeze({
  kind: VOLUME_KIND.BILLOW,
  size: [1, 1, 1],
  lift: 0.7,
  grow: 1.6,
  life: 1.6,
  rise: 0.3,
  density: 1,
  noise: 1.3,
  flow: [0, 0.6, 0],
  swirl: 0,
  fx: {}
});

/** Radius (m) of each kind of event the layers are sized against. */
export const EVENT_RADIUS = Object.freeze({ cast: 0.75, trail: 0.42, hit: 0.7, impact: 1.6, reaction: 2.2 });

const { BILLOW, COLUMN, SLAB, VORTEX, SHELL } = VOLUME_KIND;

/**
 * Element → { look shared by its layers, and the layers of each event }.
 * `impact` always has at least three layers: the thing that lands, the air it
 * displaces and what settles on the floor afterwards.
 */
export const VOLUME_PROFILES = Object.freeze({
  fire: {
    core: '#ffd27a', edge: '#ff4a12', absorb: 0.08, density: 1.4, noise: 1.5, flow: [0, 1.6, 0],
    cast: [{ kind: BILLOW, size: [0.8, 1.1, 0.8], life: 0.9, rise: 1.2 }],
    trail: [{ kind: BILLOW, life: 0.7, rise: 0.9, grow: 1.9 }],
    hit: [{ kind: BILLOW, life: 0.8, rise: 1.4 }],
    impact: [
      { kind: BILLOW, size: [1.1, 1.0, 1.1], life: 1.3, rise: 1.4, grow: 1.7, density: 1.25 },
      { kind: COLUMN, size: [0.9, 2.4, 0.9], lift: 0.9, life: 3.2, rise: 0.9, grow: 1.5, absorb: 0.82, core: '#3a2c25', edge: '#17110e', density: 1.1, flow: [0.2, 1.1, 0] },
      { kind: SLAB, size: [2.0, 0.45, 2.0], lift: 0.5, life: 2.2, rise: 0.15, grow: 1.3, density: 0.7, core: '#ff8a3a', edge: '#9a2a0a' }
    ]
  },
  frost: {
    core: '#d8f1ff', edge: '#4f9ad8', absorb: 0.5, density: 0.75, noise: 1.2, flow: [0, -0.25, 0],
    cast: [{ kind: BILLOW, life: 1.1, rise: -0.1 }],
    trail: [{ kind: BILLOW, life: 1.0, rise: -0.25, grow: 2.0, density: 0.7 }],
    hit: [{ kind: BILLOW, life: 1.2, rise: -0.1 }],
    impact: [
      { kind: BILLOW, size: [1.1, 0.9, 1.1], life: 1.8, rise: 0.05, grow: 1.6 },
      { kind: SLAB, size: [2.6, 0.38, 2.6], lift: 0.45, life: 4.0, rise: -0.02, grow: 1.4, density: 1.3, flow: [0.25, 0, 0.1] },
      { kind: SHELL, size: [1.4, 0.7, 1.4], lift: 0.4, life: 0.7, grow: 2.6, absorb: 0.1, density: 0.9, fx: { sparkle: 1 } }
    ],
    fx: { sparkle: 0.6 }
  },
  storm: {
    core: '#dfe8ff', edge: '#4f72ff', absorb: 0.18, density: 0.9, noise: 1.6, flow: [0, 0.4, 0],
    cast: [{ kind: BILLOW, life: 0.6, grow: 2.0 }],
    trail: [{ kind: BILLOW, life: 0.45, grow: 2.2, density: 0.8 }],
    hit: [{ kind: SHELL, life: 0.5, grow: 2.4 }],
    impact: [
      { kind: BILLOW, size: [1.2, 1.0, 1.2], lift: 1.6, life: 2.2, rise: 0.2, grow: 1.4, absorb: 0.55, core: '#9aa6c8', edge: '#2a3050', density: 1.2 },
      { kind: COLUMN, size: [0.45, 2.8, 0.45], lift: 0.95, life: 0.6, grow: 1.3, density: 1.6 },
      { kind: SHELL, size: [1.5, 0.6, 1.5], lift: 0.3, life: 0.55, grow: 2.8, density: 1.0 },
      { kind: SLAB, size: [2.2, 0.35, 2.2], lift: 0.4, life: 1.8, grow: 1.3, density: 0.6, absorb: 0.25 }
    ],
    fx: { flicker: 1 }
  },
  water: {
    core: '#c4e8ff', edge: '#2f8ae0', absorb: 0.32, density: 0.8, noise: 1.4, flow: [0, 0.35, 0],
    cast: [{ kind: BILLOW, life: 0.9 }],
    trail: [{ kind: BILLOW, life: 0.8, grow: 2.0, density: 0.7 }],
    hit: [{ kind: BILLOW, life: 1.0 }],
    impact: [
      { kind: BILLOW, size: [1.2, 1.1, 1.2], life: 1.4, rise: 0.4, grow: 1.8, density: 1.1 },
      { kind: SHELL, size: [1.3, 0.5, 1.3], lift: 0.25, life: 0.8, grow: 2.6, density: 1.0 },
      { kind: SLAB, size: [2.4, 0.4, 2.4], lift: 0.45, life: 3.2, grow: 1.3, density: 0.9, flow: [0.2, 0.05, 0.1] }
    ],
    fx: { sparkle: 0.4 }
  },
  earth: {
    core: '#c9a06a', edge: '#5a3d22', absorb: 0.88, density: 1.3, noise: 1.2, flow: [0, 0.45, 0],
    cast: [{ kind: SLAB, size: [1.4, 0.5, 1.4], lift: 0.4, life: 1.2, rise: 0.1 }],
    trail: [{ kind: BILLOW, life: 1.0, rise: 0.15, grow: 1.8, density: 0.9 }],
    hit: [{ kind: BILLOW, life: 1.3, rise: 0.2 }],
    impact: [
      { kind: BILLOW, size: [1.3, 1.0, 1.3], life: 2.4, rise: 0.35, grow: 1.9, density: 1.5 },
      { kind: SLAB, size: [2.8, 0.45, 2.8], lift: 0.4, life: 4.2, rise: 0.04, grow: 1.4, density: 1.1, flow: [0.3, 0.1, 0.2] },
      { kind: SHELL, size: [1.4, 0.45, 1.4], lift: 0.2, life: 0.9, grow: 2.5, density: 1.2 }
    ]
  },
  crystal: {
    core: '#efe6ff', edge: '#8f74e8', absorb: 0.12, density: 0.65, noise: 1.7, flow: [0, 0.3, 0],
    cast: [{ kind: BILLOW, life: 1.0, fx: { sparkle: 1.4 } }],
    trail: [{ kind: BILLOW, life: 0.8, grow: 1.8, density: 0.6 }],
    hit: [{ kind: SHELL, life: 0.6, grow: 2.2 }],
    impact: [
      { kind: BILLOW, size: [1.1, 1.1, 1.1], life: 2.0, rise: 0.2, grow: 1.5, density: 0.9 },
      { kind: SHELL, size: [1.4, 1.0, 1.4], lift: 0.5, life: 0.9, grow: 2.4, density: 1.1 },
      { kind: COLUMN, size: [0.6, 2.2, 0.6], lift: 0.9, life: 1.6, grow: 1.2, density: 0.7 }
    ],
    fx: { sparkle: 1.4, hue: 0.25 }
  },
  wind: {
    core: '#e4f6f0', edge: '#7fb8a8', absorb: 0.35, density: 0.5, noise: 1.6, flow: [0.9, 0.3, 0],
    cast: [{ kind: VORTEX, life: 1.0, swirl: 5 }],
    trail: [{ kind: BILLOW, size: [1.4, 0.8, 0.8], life: 0.6, grow: 2.2, density: 0.55 }],
    hit: [{ kind: VORTEX, life: 0.8, swirl: 6 }],
    impact: [
      { kind: VORTEX, size: [1.3, 1.8, 1.3], lift: 0.95, life: 2.4, grow: 1.4, swirl: 5.5, density: 1.0 },
      { kind: SHELL, size: [1.5, 0.5, 1.5], lift: 0.25, life: 0.7, grow: 2.8, density: 0.8 },
      { kind: SLAB, size: [2.6, 0.35, 2.6], lift: 0.4, life: 2.4, grow: 1.5, density: 0.6, flow: [1.2, 0, 0.4], absorb: 0.45, core: '#d8cbb0', edge: '#8a7a60' }
    ]
  },
  sound: {
    core: '#f4ffd8', edge: '#a8c878', absorb: 0.06, density: 0.8, noise: 1.1, flow: [0, 0.2, 0],
    cast: [{ kind: SHELL, size: [1.0, 0.2, 1.0], lift: 0.45, life: 0.55, grow: 2.3, rise: 0, density: 0.5 }],
    trail: [{ kind: SHELL, life: 0.5, grow: 2.2, density: 0.6 }],
    hit: [{ kind: SHELL, life: 0.5, grow: 2.4 }],
    impact: [
      { kind: SHELL, size: [1.2, 0.8, 1.2], lift: 0.4, life: 0.7, grow: 2.4, density: 1.1 },
      { kind: SHELL, size: [1.0, 0.6, 1.0], lift: 0.3, life: 1.1, grow: 3.2, density: 0.8 },
      { kind: SLAB, size: [2.2, 0.3, 2.2], lift: 0.4, life: 1.8, grow: 1.4, density: 0.55, absorb: 0.5, core: '#cfc4a8', edge: '#6e6650' }
    ]
  },
  nature: {
    core: '#d8f8a0', edge: '#3f9a3a', absorb: 0.4, density: 0.7, noise: 1.5, flow: [0.1, 0.5, 0],
    cast: [{ kind: BILLOW, life: 1.2, rise: 0.4 }],
    trail: [{ kind: BILLOW, life: 1.0, grow: 1.7, density: 0.6 }],
    hit: [{ kind: BILLOW, life: 1.2 }],
    impact: [
      { kind: BILLOW, size: [1.2, 1.0, 1.2], life: 2.4, rise: 0.45, grow: 1.6, density: 0.9 },
      { kind: SLAB, size: [2.5, 0.42, 2.5], lift: 0.45, life: 4.0, grow: 1.3, density: 0.8 },
      { kind: COLUMN, size: [0.9, 2.0, 0.9], lift: 0.9, life: 3.0, rise: 0.4, grow: 1.4, density: 0.5, absorb: 0.15, core: '#fff3a0', edge: '#8ac850' }
    ],
    fx: { sparkle: 0.9 }
  },
  poison: {
    core: '#d6ff7a', edge: '#2f4a0c', absorb: 0.62, density: 1.2, noise: 1.3, flow: [0.15, 0.2, 0],
    cast: [{ kind: BILLOW, life: 1.3, rise: 0.05 }],
    trail: [{ kind: BILLOW, life: 1.3, rise: -0.05, grow: 1.9, density: 0.8 }],
    hit: [{ kind: BILLOW, life: 1.6, rise: 0.05 }],
    impact: [
      { kind: BILLOW, size: [1.3, 1.0, 1.3], life: 3.0, rise: 0.2, grow: 1.7, density: 1.3 },
      { kind: SLAB, size: [3.0, 0.5, 3.0], lift: 0.45, life: 5.0, rise: -0.02, grow: 1.35, density: 1.4, flow: [0.2, 0.05, 0.15] },
      { kind: COLUMN, size: [0.8, 1.8, 0.8], lift: 0.9, life: 2.6, rise: 0.3, grow: 1.6, density: 0.7, absorb: 0.25, core: '#eaff9a', edge: '#6aa020' }
    ]
  },
  light: {
    core: '#fff0c0', edge: '#ffb040', absorb: 0.02, density: 0.6, noise: 1.0, flow: [0, 0.4, 0],
    cast: [{ kind: COLUMN, size: [0.5, 1.6, 0.5], lift: 0.9, life: 0.8 }],
    trail: [{ kind: BILLOW, life: 0.5, grow: 2.0, density: 0.6 }],
    hit: [{ kind: BILLOW, life: 0.6, grow: 2.0 }],
    impact: [
      { kind: COLUMN, size: [0.8, 3.6, 0.8], lift: 0.95, life: 1.6, rise: 0, grow: 1.25, density: 1.2 },
      { kind: BILLOW, size: [1.1, 1.0, 1.1], life: 1.1, grow: 1.6, density: 1.0 },
      { kind: SLAB, size: [2.4, 0.3, 2.4], lift: 0.4, life: 2.2, grow: 1.3, density: 0.55 }
    ],
    fx: { sparkle: 0.5 }
  },
  holy: {
    core: '#fff6dc', edge: '#ffd27a', absorb: 0.03, density: 0.6, noise: 1.0, flow: [0, 0.7, 0],
    cast: [{ kind: COLUMN, size: [0.6, 1.8, 0.6], lift: 0.9, life: 1.0 }],
    trail: [{ kind: BILLOW, life: 0.7, grow: 1.8, density: 0.6 }],
    hit: [{ kind: COLUMN, size: [0.5, 1.4, 0.5], lift: 0.9, life: 0.8 }],
    impact: [
      { kind: COLUMN, size: [1.0, 4.2, 1.0], lift: 0.95, life: 2.2, grow: 1.2, density: 1.1 },
      { kind: SHELL, size: [1.4, 0.9, 1.4], lift: 0.5, life: 0.9, grow: 2.4, density: 0.9 },
      { kind: SLAB, size: [2.6, 0.32, 2.6], lift: 0.4, life: 3.0, grow: 1.3, density: 0.65 }
    ],
    fx: { sparkle: 0.8 }
  },
  cosmic: {
    core: '#d8b8ff', edge: '#3a2a9a', absorb: 0.3, density: 0.8, noise: 1.5, flow: [0, 0.2, 0],
    cast: [{ kind: VORTEX, life: 1.2, swirl: 3 }],
    trail: [{ kind: BILLOW, life: 1.0, grow: 1.8, density: 0.7 }],
    hit: [{ kind: BILLOW, life: 1.0 }],
    impact: [
      { kind: BILLOW, size: [1.3, 1.1, 1.3], life: 2.6, rise: 0.15, grow: 1.6, density: 1.1, swirl: 0.8 },
      { kind: VORTEX, size: [1.8, 0.6, 1.8], lift: 0.6, life: 2.4, grow: 1.3, swirl: 2.6, density: 0.9, core: '#9ff0ff', edge: '#5a3acf' },
      { kind: SLAB, size: [2.4, 0.35, 2.4], lift: 0.4, life: 3.0, grow: 1.3, density: 0.6 }
    ],
    fx: { sparkle: 1.6, hue: 0.3 }
  },
  gravity: {
    core: '#efe4d4', edge: '#3a3028', absorb: 0.75, density: 1.2, noise: 1.3, flow: [0, -0.5, 0],
    cast: [{ kind: VORTEX, life: 1.0, grow: 0.6, swirl: -4 }],
    trail: [{ kind: BILLOW, life: 0.8, grow: 0.7, density: 0.8 }],
    hit: [{ kind: BILLOW, life: 0.9, grow: 0.5 }],
    impact: [
      { kind: VORTEX, size: [1.9, 0.8, 1.9], lift: 0.6, life: 2.2, grow: 0.45, swirl: -4.5, density: 1.2 },
      { kind: BILLOW, size: [1.0, 1.0, 1.0], life: 1.8, rise: -0.2, grow: 0.5, density: 1.4 },
      { kind: SLAB, size: [3.0, 0.35, 3.0], lift: 0.4, life: 3.0, grow: 0.8, density: 0.9 }
    ]
  },
  shadow: {
    core: '#3b2a6e', edge: '#06040c', absorb: 0.92, density: 1.3, noise: 1.4, flow: [0, 0.35, 0],
    cast: [{ kind: BILLOW, life: 1.2 }],
    trail: [{ kind: BILLOW, life: 1.1, grow: 1.9, density: 0.9 }],
    hit: [{ kind: BILLOW, life: 1.3 }],
    impact: [
      { kind: BILLOW, size: [1.3, 1.2, 1.3], life: 2.8, rise: 0.3, grow: 1.8, density: 1.5 },
      { kind: SLAB, size: [3.0, 0.48, 3.0], lift: 0.45, life: 4.5, grow: 1.3, density: 1.3, flow: [0.15, 0.05, 0.1] },
      { kind: SHELL, size: [1.3, 0.8, 1.3], lift: 0.5, life: 1.0, grow: 2.2, absorb: 0.05, core: '#b49cff', edge: '#5a3acf', density: 0.8 }
    ]
  },
  void: {
    core: '#120a2a', edge: '#000000', absorb: 1.0, density: 1.6, noise: 1.2, flow: [0, -0.3, 0],
    cast: [{ kind: BILLOW, life: 1.0, grow: 0.7 }],
    trail: [{ kind: BILLOW, life: 0.9, grow: 0.8, density: 1.0 }],
    hit: [{ kind: BILLOW, life: 1.0, grow: 0.6 }],
    impact: [
      { kind: BILLOW, size: [1.1, 1.1, 1.1], lift: 0.9, life: 2.4, grow: 0.55, density: 2.0 },
      { kind: VORTEX, size: [2.0, 0.7, 2.0], lift: 0.6, life: 2.4, grow: 0.5, swirl: -3.5, absorb: 0.1, core: '#a89cff', edge: '#3a2cff', density: 0.9 },
      { kind: SLAB, size: [2.8, 0.4, 2.8], lift: 0.45, life: 3.6, grow: 0.85, density: 1.2 }
    ]
  },
  blood: {
    core: '#ff6a78', edge: '#4a020c', absorb: 0.68, density: 1.2, noise: 1.4, flow: [0, -0.15, 0],
    cast: [{ kind: BILLOW, life: 1.0 }],
    trail: [{ kind: BILLOW, life: 1.0, rise: -0.1, grow: 1.8, density: 0.8 }],
    hit: [{ kind: BILLOW, life: 1.2, rise: -0.1 }],
    impact: [
      { kind: BILLOW, size: [1.2, 1.0, 1.2], life: 2.2, rise: 0.05, grow: 1.7, density: 1.3 },
      { kind: SLAB, size: [2.6, 0.42, 2.6], lift: 0.45, life: 4.0, grow: 1.3, density: 1.2 },
      { kind: SHELL, size: [1.3, 0.6, 1.3], lift: 0.35, life: 0.8, grow: 2.4, absorb: 0.1, core: '#ff9aa6', edge: '#c0102a', density: 0.9 }
    ]
  },
  arcane: {
    core: '#c8d0ff', edge: '#4a4cf0', absorb: 0.08, density: 0.75, noise: 1.6, flow: [0, 0.6, 0],
    cast: [{ kind: VORTEX, life: 1.0, swirl: 4 }],
    trail: [{ kind: BILLOW, life: 0.8, grow: 1.9, density: 0.7 }],
    hit: [{ kind: SHELL, life: 0.6, grow: 2.2 }],
    impact: [
      { kind: VORTEX, size: [1.4, 1.6, 1.4], lift: 0.9, life: 2.2, grow: 1.3, swirl: 3.5, density: 1.0 },
      { kind: COLUMN, size: [0.7, 3.0, 0.7], lift: 0.95, life: 1.6, grow: 1.2, density: 1.0 },
      { kind: SLAB, size: [2.4, 0.32, 2.4], lift: 0.4, life: 3.0, grow: 1.3, density: 0.6 }
    ],
    fx: { sparkle: 1.0 }
  },
  illusion: {
    core: '#ffc8ea', edge: '#6ac0ff', absorb: 0.15, density: 0.7, noise: 1.5, flow: [0.2, 0.3, 0],
    cast: [{ kind: BILLOW, size: [0.85, 0.32, 0.85], lift: 0.25, life: 0.65, grow: 1.3, rise: 0.1, density: 0.5 }],
    trail: [{ kind: BILLOW, life: 0.9, grow: 1.9, density: 0.6 }],
    hit: [{ kind: BILLOW, life: 1.0 }],
    impact: [
      { kind: BILLOW, size: [1.2, 1.1, 1.2], life: 2.4, rise: 0.25, grow: 1.6, density: 1.0 },
      { kind: VORTEX, size: [1.6, 0.9, 1.6], lift: 0.7, life: 2.2, grow: 1.4, swirl: 2.2, density: 0.8 },
      { kind: SLAB, size: [2.5, 0.36, 2.5], lift: 0.4, life: 3.0, grow: 1.3, density: 0.6 }
    ],
    fx: { hue: 1, sparkle: 0.6 }
  },
  time: {
    core: '#ffd890', edge: '#a8701a', absorb: 0.14, density: 0.65, noise: 1.1, flow: [0, 0.12, 0],
    cast: [{ kind: VORTEX, size: [1.45, 0.4, 1.45], lift: 0.35, life: 0.72, grow: 0.35, rise: 0, swirl: -3, density: 0.6 }],
    trail: [{ kind: BILLOW, life: 1.4, rise: 0.05, grow: 1.5, density: 0.6 }],
    hit: [{ kind: SHELL, life: 1.0, grow: 1.8 }],
    impact: [
      { kind: SHELL, size: [1.5, 1.0, 1.5], lift: 0.5, life: 2.0, grow: 1.6, density: 1.0 },
      { kind: BILLOW, size: [1.1, 1.0, 1.1], life: 3.2, rise: 0.06, grow: 1.4, density: 0.55 },
      { kind: SLAB, size: [2.6, 0.32, 2.6], lift: 0.4, life: 3.6, grow: 1.2, density: 0.6 }
    ],
    fx: { sparkle: 1.2 }
  },
  motion: {
    core: '#fff0e0', edge: '#ff7a3a', absorb: 0.22, density: 0.9, noise: 1.6, flow: [1.6, 0.2, 0],
    // A low copper pressure wave keeps the caster and the motion rig readable.
    cast: [{ kind: SHELL, size: [1.15, 0.22, 1.15], lift: 0.2, life: 0.36, grow: 1.65, density: 0.42, core: '#ec8e53', edge: '#ce4929' }],
    trail: [{ kind: BILLOW, size: [1.8, 0.6, 0.7], life: 0.5, grow: 2.4, density: 0.7 }],
    hit: [{ kind: SHELL, life: 0.5, grow: 2.6 }],
    impact: [
      { kind: BILLOW, size: [1.8, 0.8, 1.0], life: 1.3, grow: 1.9, density: 1.1 },
      { kind: SHELL, size: [1.4, 0.5, 1.4], lift: 0.25, life: 0.6, grow: 2.8, density: 1.0 },
      { kind: SLAB, size: [2.8, 0.35, 2.0], lift: 0.4, life: 2.2, grow: 1.5, density: 0.8, absorb: 0.6, core: '#d8c0a0', edge: '#6a5038', flow: [1.4, 0.05, 0] }
    ]
  },
  tech: {
    core: '#c8faff', edge: '#1ab8d8', absorb: 0.1, density: 0.75, noise: 1.3, flow: [0, 0.5, 0],
    cast: [{ kind: COLUMN, size: [0.5, 1.5, 0.5], lift: 0.9, life: 0.8 }],
    trail: [{ kind: BILLOW, life: 0.6, grow: 1.6, density: 0.6 }],
    hit: [{ kind: SHELL, life: 0.5, grow: 2.2 }],
    impact: [
      { kind: COLUMN, size: [0.9, 2.6, 0.9], lift: 0.95, life: 1.8, grow: 1.2, density: 1.0 },
      { kind: SHELL, size: [1.4, 0.7, 1.4], lift: 0.4, life: 0.8, grow: 2.4, density: 0.9 },
      { kind: SLAB, size: [2.4, 0.32, 2.4], lift: 0.4, life: 2.6, grow: 1.3, density: 0.65 }
    ],
    fx: { scan: 1, sparkle: 0.5 }
  },
  force: {
    core: '#fff4e2', edge: '#ffae5a', absorb: 0.1, density: 0.9, noise: 1.2, flow: [0, 0.3, 0],
    cast: [{ kind: SLAB, size: [1.4, 0.31, 1.4], life: 0.42, lift: 0.25, rise: 0.04, grow: 1.55, density: 0.58, core: '#efa855', edge: '#9f552d' }],
    trail: [{ kind: BILLOW, life: 0.5, grow: 2.0, density: 0.6 }],
    hit: [{ kind: SHELL, life: 0.5, grow: 2.4 }],
    impact: [
      { kind: SHELL, size: [1.3, 0.9, 1.3], lift: 0.45, life: 0.7, grow: 2.8, density: 1.2 },
      { kind: BILLOW, size: [1.2, 0.9, 1.2], life: 1.6, grow: 1.8, density: 0.9, absorb: 0.7, core: '#c8b8a0', edge: '#5a4a38' },
      { kind: SLAB, size: [2.6, 0.34, 2.6], lift: 0.4, life: 2.4, grow: 1.4, density: 0.8, absorb: 0.6, core: '#d0c0a8', edge: '#6a5a48' }
    ]
  }
});

/**
 * The fully resolved layers of one event: element look, then the layer's own
 * overrides, over the defaults. Unknown elements fall back to Force.
 */
export function volumeLayers(element, event) {
  const profile = VOLUME_PROFILES[element] ?? VOLUME_PROFILES.force;
  const list = profile[event] ?? profile.hit;
  return list.map((layer) => ({
    ...LAYER_DEFAULTS,
    core: profile.core,
    edge: profile.edge,
    absorb: profile.absorb,
    density: profile.density,
    noise: profile.noise,
    flow: profile.flow,
    ...layer,
    density: (layer.density ?? 1) * (profile.density ?? 1),
    fx: { ...(profile.fx ?? {}), ...(layer.fx ?? {}) }
  }));
}
