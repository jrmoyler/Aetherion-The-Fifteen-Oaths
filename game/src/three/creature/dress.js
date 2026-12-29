// Tier and Oath dress, built in code on the creature's own rig (see kit.js).
//
// The forge gave every archetype one body, and three Oaths their own. Everything else was told apart by tint, and a
// veteran from an elite by nothing at all. Here each Oath's element grows its own anatomy on whichever animal it
// claimed (ember spines, icicles, copper rods, coral fins, geode shards, feathers, leaves, venom sacs, gilt rays,
// orbiting stones, thorns, folded prisms, gears, bolted plate), and rank adds silhouette: a common beast carries a
// short ridge, a veteran a full ridge, brow horns and shoulder plates, an elite a crown, flank armour, a glowing
// spine and a tail blade. Rift Wardens and Heralds wear their office over that.
import { Vector3 } from 'three';
import { Kit, mix } from './kit.js';

/** Added triangles and draw calls allowed per creature, by tier. Tested in creature.test.mjs for every combination. */
export const BUDGET = Object.freeze({
  game: { tris: 0, draws: 0 }, pet: { tris: 700, draws: 3 }, common: { tris: 700, draws: 3 }, veteran: { tris: 1500, draws: 3 },
  elite: { tris: 2800, draws: 4 }, rank: { tris: 7000, draws: 4 }, boss: { tris: 45000, low: 20000, draws: 5 },
});
/** Visual size by tier over the def's own scale (the sim's collision radius is unchanged). */
export const TIER_SCALE = Object.freeze({ common: 1, veteran: 1.07, elite: 1.16, boss: 1, pet: 1, game: 1 });

export const FAMILY = Object.freeze({ hound: 'quad', boar: 'quad', stag: 'quad', drake: 'quad', raptor: 'raptor', golem: 'biped', construct: 'biped', treant: 'biped', wraith: 'wraith', serpent: 'serpent', spider: 'spider', wisp: 'wisp' });
const SPINE = { quad: ['hips', 'spine1', 'spine2', 'chest', 'neck1'], raptor: ['tail1', 'hips', 'spine1', 'chest', 'neck1'], biped: ['spine1', 'chest'], wraith: ['spine1', 'chest'], serpent: ['tail3', 'tail1', 'spine1', 'spine3', 'spine5', 'spine7'], spider: ['abdomen'], wisp: ['core'] };
const SHOULDER = { quad: ['scap_L', 'scap_R'], raptor: ['arm_L', 'arm_R'], biped: ['upperarm_L', 'upperarm_R'], wraith: ['upperarm_L', 'upperarm_R'], serpent: ['hood_L', 'hood_R'], spider: ['femur2_L', 'femur2_R'], wisp: [] };
const HAUNCH = { quad: ['thigh_L', 'thigh_R'], raptor: ['thigh_L', 'thigh_R'], biped: ['thigh_L', 'thigh_R'], wraith: [], serpent: [], spider: ['femur4_L', 'femur4_R'], wisp: [] };
const HEAD = { spider: 'hips', wisp: 'core' };
// Measured on the sculpted skull, in bind metres relative to the head joint.
// Using the joint's outermost vertices puts the crown on the tips of antlers,
// treetop branches, the wraith's hat or the flying raptor's swept crest.
const BROW = {
  hound: [.075, .045, .09], stag: [.064, .044, .092], boar: [.118, .061, .117],
  drake: [.175, .128, .14], raptor: [.101, .096, .112], serpent: [.142, .06, .173],
  golem: [.218, .158, .133], construct: [.116, .116, .064], treant: [.215, .236, .148],
  spider: [.09, .1, .33], wraith: [.089, .118, .084],
};
function brow(rig, arch, head, lateral) {
  const centre = rig.at(head), seat = BROW[arch];
  if (!centre || !seat) {
    const at = rig.on(head, 'up', .02);
    if (at) at.x += lateral * rig.girth(head) * .75;
    return at;
  }
  return centre.clone().add(v(lateral * seat[0], seat[1] - .018 * Math.abs(lateral), seat[2]));
}
const TAIL = { quad: ['tail4', 'tail6'], raptor: ['tail5'], serpent: ['tail7'] };

/**
 * One row per Oath element. part: the ridge piece; a → b: base to tip colour; lean: how far it rakes back;
 * mat: hide|metal|glow; accent: a second piece set between (glow unless accentMat says otherwise);
 * sway / spin: life in the vertex shader; float: lifted clear of the hide (orbiting, hovering).
 */
export const ELEMENT_STYLE = Object.freeze({
  fire:   { part: 'spike', a: '#2a2321', b: '#8a3a1c', lean: -.55, accent: 'shard', thin: .9, crown: 'diadem' },
  frost:  { part: 'shard', a: '#8fc4e6', b: '#f2fbff', lean: -.2, accent: 'shard', mat: 'hide', thin: 1.1, gloss: true, crown: 'tiara' },
  storm:  { part: 'rod', a: '#8a5a2c', b: '#d6a05a', lean: 0, mat: 'metal', accent: 'orb', thin: .5, tipGlow: true, crown: 'crest' },
  water:  { part: 'fin', a: '#1f5d70', b: '#9fe8de', lean: -.35, accent: 'orb', thin: 2.2, sway: .12, crown: 'laurel' },
  earth:  { part: 'rock', a: '#5c5046', b: '#8a7868', lean: -.1, accent: 'shard', thin: 1.5, crown: 'laurel' },
  wind:   { part: 'petal', a: '#b9c8d6', b: '#ffffff', lean: -.9, accent: null, thin: 1.7, sway: .22, crown: 'laurel' },
  nature: { part: 'petal', a: '#3f6a2c', b: '#b6d860', lean: -.5, accent: 'orb', thin: 1.9, sway: .16, crown: 'laurel' },
  poison: { part: 'spike', a: '#2c3a1e', b: '#7c9a3a', lean: -.3, accent: 'orb', thin: .8, sacs: true, crown: 'diadem' },
  light:  { part: 'petal', a: '#b88a3a', b: '#ffe9a8', lean: -.15, mat: 'metal', accent: 'shard', thin: 1.2, crown: 'laurel' },
  cosmic: { part: 'rock', a: '#26263a', b: '#5a4f8a', lean: 0, accent: 'orb', thin: 1.2, float: .55, spin: .5, crown: 'tiara' },
  shadow: { part: 'horn', a: '#121018', b: '#3b2a5e', lean: -.7, accent: 'shard', thin: .8, crown: 'diadem' },
  blood:  { part: 'horn', a: '#2c0a0e', b: '#c22a36', lean: -.45, accent: 'shard', thin: .75, crown: 'diadem' },
  arcane: { part: 'plate', a: '#d9d0c4', b: '#f6f0ea', lean: -.2, accent: 'shard', thin: .22, float: .3, spin: .7, flat: true, crown: 'tiara' },
  time:   { part: 'gear', a: '#8a6a34', b: '#d8b46a', lean: 0, mat: 'metal', accent: 'orb', thin: 1, spin: .9, gear: true, crown: 'crest' },
  tech:   { part: 'plate', a: '#4c525a', b: '#8a929c', lean: -.1, mat: 'metal', accent: 'box', thin: .5, bolt: true, crown: 'crest' },
});
export const ELEMENTS = Object.freeze(Object.keys(ELEMENT_STYLE));

const v = (x, y, z) => new Vector3(x, y, z);
const lerp3 = (a, b, t) => a.clone().lerp(b, t);
function hash(seed, i) { const x = Math.sin(seed * 127.1 + i * 311.7) * 43758.5453; return x - Math.floor(x); }

/** Points along the back, tail to neck: { at, bone, t }. A single anchor (spider, wisp) is spread along its own hull. */
export function ridge(rig, family, n) {
  const names = SPINE[family].filter((b) => rig.has(b)), back = family === 'biped' || family === 'wraith';
  if (!names.length) return [];
  const pts = names.map((b) => ({ bone: b, at: rig.on(b, back ? 'back' : 'up', .01) }));
  if (pts.length === 1) {
    const b = rig.bones.get(names[0]), out = [];
    for (let i = 0; i < n; i++) { const t = n === 1 ? .5 : i / (n - 1), at = pts[0].at.clone(); at.z += (b.min.z + (b.max.z - b.min.z) * (.15 + .7 * t)); at.y -= Math.abs(t - .5) * b.max.y * .5; out.push({ bone: names[0], at, t }); }
    return out;
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? .5 : i / (n - 1), f = t * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(f)), u = f - k;
    out.push({ bone: u < .5 ? pts[k].bone : pts[k + 1].bone, at: lerp3(pts[k].at, pts[k + 1].at, u), t });
  }
  return out;
}
/** Outward point and direction on a paired joint. */
export function flank(rig, bone, raise = .5) {
  const b = rig.bones.get(bone); if (!b) return null;
  const s = b.pos.x >= 0 ? 1 : -1;
  return { at: rig.on(bone, s > 0 ? 'left' : 'right', .01), dir: [s, raise, -.15], s };
}

/** Four element-family elite crown motifs seated via BROW so they never clip antlers, canopy, or swept crests. */
function addEliteCrown(kit, rig, spec, st, head, u, K, A, B, glow) {
  const motif = st.crown ?? 'laurel', gilt = mix(A, '#e8d9b0', .52);
  const seat = (lat) => brow(rig, spec.archetype, head, lat);
  if (motif === 'diadem') {
    // Swept horned diadem (fire, blood, shadow, poison)
    const c = seat(0);
    if (c) kit.add('shard', head, c, [0, 1, -.18], [.032 * u * K, .23 * u * K], { color: glow, tip: glow, mat: 'glow' });
    for (const s of [-1, 1]) {
      const inner = seat(s * .44), outer = seat(s * .9);
      if (inner) kit.add('spike', head, inner, [s * .42, 1, -.3], [.026 * u * K, .175 * u * K], { color: gilt, tip: B, mat: 'metal' });
      if (outer) kit.add('horn', head, outer, [s * .82, .95, -.46], [.026 * u * K, .195 * u * K], { color: A, tip: B, mat: 'metal', roll: s > 0 ? Math.PI : 0 });
    }
  } else if (motif === 'tiara') {
    // Floating prism tiara (frost, arcane, cosmic)
    for (let i = 0; i < 5; i++) {
      const a = (i - 2) / 2, at = seat(a * .9);
      if (!at) continue;
      const lit = i === 2 || i % 2 === 0;
      const len = (i === 2 ? .22 : Math.abs(a) < .7 ? .165 : .13) * u * K;
      kit.add('shard', head, at, [a * .58, 1, -.16], [.028 * u * K, len, .028 * u * K], { color: lit ? glow : B, tip: glow, mat: lit ? 'glow' : 'hide', kind: lit ? 'energy' : 'ice', pivot: at, sway: .08, spin: [0, 1, 0, 1.4 + .3 * i] });
    }
    const c = seat(0);
    if (c) kit.add('orb', head, c, [0, 1, .1], [.024 * u * K, .048 * u * K, .024 * u * K], { color: glow, mat: 'glow', pivot: c });
  } else if (motif === 'crest') {
    // Interlocking gear/fin crest (time, tech, storm)
    const c = seat(0);
    if (c) {
      kit.add('plate', head, c, [0, 1, -.12], [.048 * u * K, .19 * u * K, .016 * u * K], { color: gilt, tip: B, mat: 'metal' });
      kit.add('orb', head, c, [0, .85, .35], [.026 * u * K, .046 * u * K, .026 * u * K], { color: glow, mat: 'glow', pivot: c });
      if (spec.element === 'time' && !spec.low) kit.add('gear', head, c, [0, .15, 1], [.072 * u * K, .072 * u * K, .072 * u * K], { color: gilt, tip: B, mat: 'metal', pivot: c, spin: [0, .15, 1, .9] });
    }
    for (const s of [-1, 1]) {
      const mid = seat(s * .48), out = seat(s * .88);
      if (mid) kit.add('fin', head, mid, [s * .52, 1, -.22], [.042 * u * K, .17 * u * K, .014 * u * K], { color: gilt, tip: glow, mat: 'metal' });
      if (out) kit.add(spec.element === 'storm' ? 'rod' : 'plate', head, out, [s * .85, .92, -.28], [.022 * u * K, .145 * u * K, .014 * u * K], { color: A, tip: B, mat: 'metal' });
    }
  } else {
    // Sunburst / antler laurel (light, nature, wind, water, earth)
    const c = seat(0);
    if (c) kit.add('shard', head, c, [0, 1, -.16], [.03 * u * K, .21 * u * K], { color: glow, tip: glow, mat: 'glow' });
    for (const s of [-1, 1]) for (let j = 0; j < 3; j++) {
      const lat = s * (.34 + j * .31), at = seat(lat);
      if (!at) continue;
      const isLit = spec.element === 'light' && j === 1;
      kit.add('petal', head, at, [s * (.32 + j * .34), 1 - .14 * j, -.22 - .06 * j], [.038 * u * K, (.185 - .025 * j) * u * K, .014 * u * K], { color: isLit ? glow : gilt, tip: B, mat: isLit ? 'glow' : 'metal' });
    }
  }
}

/**
 * Build the dress for one creature.
 * spec: { archetype, element, tier: common|veteran|elite|boss|pet, rank: null|'warden'|'herald', palette: { body, accent, glow },
 *         sculpted: bool (a finished animal, kin.py: it wears no growths and no armour, only its office), low: bool, seed }
 * Returns Kit.build() output; tris 0 when the creature wears nothing extra.
 */
export function buildDress(rig, spec) {
  const plain = spec.sculpted;
  const kit = new Kit(rig), family = FAMILY[spec.archetype] ?? 'quad', st = ELEMENT_STYLE[spec.element] ?? ELEMENT_STYLE.earth;
  const tier = spec.tier === 'boss' ? 'elite' : spec.tier, u = rig.unit, seed = spec.seed ?? 1;
  const glow = spec.palette?.glow ?? '#ffffff', accent = spec.palette?.accent ?? st.b;
  const A = mix(st.a, spec.palette?.body ?? st.a, .25), B = mix(st.b, accent, .2);
  const head = HEAD[spec.archetype] ?? 'head', upright = family === 'biped' || family === 'wraith';
  const K = tier === 'elite' ? 1.55 : tier === 'veteran' ? 1.22 : tier === 'pet' ? .8 : .9;
  const hideKind = ['drake', 'serpent', 'raptor'].includes(spec.archetype) ? 'scale' : spec.archetype === 'spider' ? 'chitin' : undefined;
  // --- the ridge: the Oath's element growing down the back ---------------------------------------------------
  const count = plain || spec.tier === 'boss' ? 0 : tier === 'elite' ? 8 : tier === 'veteran' ? 6 : 4;
  const pts = ridge(rig, family, Math.ceil(count * (spec.low ? .6 : 1) * (st.gear ? .5 : 1)));
  pts.forEach((p, i) => {
    const swell = .6 + .8 * Math.sin(Math.PI * (.12 + .8 * p.t)), jitter = .85 + .3 * hash(seed, i);
    const len = .2 * u * K * swell * jitter, r = .05 * u * K * st.thin * (st.part === 'spike' || st.part === 'horn' ? 1 : .9);
    const dir = upright ? [.25 * (hash(seed, i + 9) - .5), .55 + .5 * p.t, -1] : [.3 * (hash(seed, i + 9) - .5), 1, st.lean];
    const at = p.at.clone(); let opts = { color: A, tip: B, mat: st.mat ?? 'hide', sway: st.sway ?? 0, roll: hash(seed, i + 3) * 6.28 };
    // Seat the root in the moving hide. Raked spines rise during a wind-up,
    // with the longer vanes near the shoulders opening furthest.
    if (!st.float && !st.gear) {
      at.addScaledVector(v(...dir).normalize(), -.035 * u);
      if (st.part === 'spike' || st.part === 'shard' || st.part === 'horn') {
        opts.sway = -(.16 + .22 * p.t);
        opts.spin = [1, 0, 0, 0];
        if (st.part === 'spike') opts.roll *= .045;
      }
    }
    if (st.float) { at.addScaledVector(v(dir[0], dir[1], dir[2]).normalize(), st.float * u * .5 * K); opts = { ...opts, pivot: p.at, spin: [0, 1, .2, st.spin * (i % 2 ? 1 : -1) * (.6 + .5 * hash(seed, i))] }; }
    if (st.gear) opts = { ...opts, spin: [dir[0], dir[1], dir[2], st.spin * (i % 2 ? 1 : -1)], roll: 0 };
    if (st.sway) opts.spin = [1, 0, 0, 1.6 + hash(seed, i)];
    const size = st.part === 'gear' ? [len * .62, len * .62, len * .62] : st.flat ? [len * .5, len * .9, r] : st.part === 'rock' ? [len * .55, len, len * .5] : st.part === 'fin' || st.part === 'petal' ? [len * .42, len * 1.25, r * .5] : [r, len];
    kit.add(st.part, p.bone, at, st.gear ? [dir[0] + (i % 2 ? .9 : -.9), .25, 0] : dir, size, opts);
    // Between the big pieces, the element's light: embers, crystal cores, charged tips, fruit, sacs.
    if (st.accent && (tier !== 'common' || i % 2 === 0) && !spec.low) {
      const gs = st.sacs ? .055 * u * K : .032 * u * K;
      // The orb's origin is its base. Sink it a radius into the rod and grow
      // both around the foot, so the two cannot separate during materialisation.
      const tipAt = st.tipGlow ? at.clone().addScaledVector(v(...dir).normalize(), len - gs)
        : st.gear ? at : at.clone().add(v((hash(seed, i + 20) - .5) * .12 * u, 0, .05 * u));
      kit.add(st.accent, p.bone, tipAt, dir, st.accent === 'orb' ? [gs, gs * 2, gs] : st.accent === 'box' ? [gs * .7, gs, gs * .7] : [gs * .9, len * .55, gs * .9], { color: glow, mat: st.accentMat ?? 'glow', pivot: st.tipGlow ? at : opts.pivot, spin: opts.pivot ? opts.spin : undefined });
    }
  });
  // --- rank: veteran -----------------------------------------------------------------------------------------
  if (!plain && (tier === 'veteran' || tier === 'elite')) {
    const trim = st.mat === 'metal' || spec.archetype === 'construct' ? 'metal' : 'hide';
    for (const bone of SHOULDER[family]) {
      const f = flank(rig, bone, upright ? 1.1 : .7); if (!f) continue;
      const w = (upright ? .1 : .09) * u * K;
      kit.add('pauldron', bone, f.at.clone().add(v(-f.s * w * .3, 0, 0)), f.dir, [w * 1.7, w * .95, w * 1.45], { color: mix(A, accent, .45), tip: B, mat: trim, kind: trim === 'hide' ? hideKind : undefined, flip: f.s < 0 });
      kit.add(st.part === 'gear' || st.part === 'plate' || st.part === 'rock' ? 'spike' : st.part, bone, f.at.clone().add(v(f.s * .02 * u, w * .6, 0)), [f.s * .8, 1, -.3], [.045 * u * K, .2 * u * K, .02 * u], { color: A, tip: B, mat: trim });
    }
    // brow horns
    for (const s of [-1, 1]) {
      const at = brow(rig, spec.archetype, head, s * .74); if (!at) break;
      kit.add('horn', head, at, [s * .55, 1, -.5], [.034 * u * K, .22 * u * K], { color: mix(A, '#d8c9a8', .35), tip: B, roll: s > 0 ? Math.PI : 0 });
    }
    // Archetype-specific anatomical detailing (veteran & elite, within tier budgets)
    const elite = tier === 'elite';
    if (spec.archetype === 'serpent') {
      // Serpent cobra hood ribs fanning along hood_L / hood_R
      const ribN = elite ? 3 : 2;
      for (const bone of ['hood_L', 'hood_R']) {
        const b = rig.bones.get(bone); if (!b) continue;
        const s = bone.endsWith('_L') ? -1 : 1;
        for (let i = 0; i < ribN; i++) {
          const frac = ribN === 1 ? .5 : i / (ribN - 1);
          const at = b.pos.clone().add(v(s * (.06 + .04 * i) * u, (.06 - .09 * frac) * u, -.02 * u));
          kit.add('fin', bone, at, [s * (1.05 - .12 * i), .38 - .46 * frac, -.24], [.055 * u * K, (.18 + .05 * (1 - Math.abs(frac - .5))) * u * K, .016 * u], { color: A, tip: elite && i === 1 ? glow : B, mat: 'hide', kind: 'scale', sway: .06, spin: [0, 1, 0, 1.6 + .25 * i] });
        }
      }
    } else if (spec.archetype === 'drake') {
      // Drake wing-spar spur blades at wing2 (veteran+) and wing1 (elite)
      for (const bone of elite ? ['wing2_L', 'wing2_R', 'wing1_L', 'wing1_R'] : ['wing2_L', 'wing2_R']) {
        const b = rig.bones.get(bone); if (!b) continue;
        const s = bone.endsWith('_L') ? -1 : 1, isW2 = bone.startsWith('wing2');
        const at = b.pos.clone().add(v(s * .04 * u, .03 * u, .02 * u));
        kit.add('spike', bone, at, [s * (isW2 ? .95 : .55), isW2 ? .72 : .95, isW2 ? .32 : -.18], [.032 * u * K, (isW2 ? .22 : .17) * u * K], { color: mix(A, '#d8c9a8', .3), tip: B, kind: 'horn' });
        if (elite && isW2) kit.add('shard', bone, at.clone().add(v(s * .05 * u, .04 * u, .02 * u)), [s * .95, .72, .32], [.018 * u * K, .11 * u * K], { color: glow, mat: 'glow' });
      }
    } else if (spec.archetype === 'spider' && rig.has('abdomen')) {
      // Spider lacquered carapace chevrons arched down the dorsal abdomen
      const ab = rig.bones.get('abdomen'), n = elite ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const t = (i + .5) / n, z = ab.pos.z + ab.min.z * (.22 + .58 * t);
        const y = ab.pos.y + ab.max.y * (.82 - .18 * t);
        kit.add('plate', 'abdomen', v(ab.pos.x, y, z), [0, .55 - .22 * t, -1], [.14 * u * (1 - .14 * i), .16 * u, .032 * u], { color: mix(A, accent, .32), tip: B, mat: 'hide', kind: 'chitin' });
      }
      if (elite) kit.add('shard', 'abdomen', v(ab.pos.x, ab.pos.y + ab.max.y * .45, ab.pos.z + ab.min.z * .92), [0, .35, -1], [.032 * u * K, .17 * u * K], { color: glow, mat: 'glow' });
    } else if (spec.archetype === 'golem' || spec.archetype === 'construct') {
      // Riveted collarbone gorgets across clav_L / clav_R (and sternum keystone on elite)
      const gMat = spec.archetype === 'construct' ? 'metal' : (st.mat === 'metal' ? 'metal' : 'hide');
      const gKind = spec.archetype === 'construct' ? 'iron' : 'stone';
      for (const bone of ['clav_L', 'clav_R']) {
        const b = rig.bones.get(bone); if (!b) continue;
        const s = bone.endsWith('_L') ? -1 : 1;
        const at = b.pos.clone().add(v(s * .14 * u, .02 * u, .14 * u));
        kit.add('plate', bone, at, [s * .45, .85, .55], [.085 * u * K, .14 * u * K, .028 * u], { color: mix(A, '#a8adb6', .38), tip: B, mat: gMat, kind: gKind });
      }
      if (elite && rig.has('chest')) {
        const front = rig.on('chest', 'front', .02);
        if (front) {
          front.y += .06 * u;
          kit.add('plate', 'chest', front, [0, .95, .28], [.085 * u * K, .15 * u * K, .03 * u], { color: mix(A, accent, .45), tip: B, mat: 'metal', kind: gKind });
          kit.add('orb', 'chest', front.clone().add(v(0, .06 * u, .035 * u)), [0, .3, 1], [.03 * u * K, .055 * u * K, .03 * u * K], { color: glow, mat: 'glow' });
        }
      }
    }
  }
  // --- rank: elite -------------------------------------------------------------------------------------------
  if (!plain && tier === 'elite') {
    const top = rig.at(head);
    if (top && spec.tier !== 'boss') addEliteCrown(kit, rig, spec, st, head, u, K, A, B, glow);
    for (const bone of HAUNCH[family]) {
      const f = flank(rig, bone, .35); if (!f) continue;
      const w = .085 * u * K;
      kit.add('pauldron', bone, f.at.clone().add(v(-f.s * w * .3, 0, 0)), f.dir, [w * 1.8, w * .9, w * 1.5], { color: mix(A, accent, .5), tip: B, mat: 'metal', flip: f.s < 0 });
      kit.add('orb', bone, f.at.clone().addScaledVector(v(...f.dir).normalize(), w * .5), f.dir, [w * .26, w * .4, w * .26], { color: glow, mat: 'glow' });
    }
    for (const bone of TAIL[family] ?? []) {
      const at = rig.at(bone); if (!at) continue;
      kit.add('fin', bone, at.clone(), [0, .9, -1], [.1 * u * K, .34 * u * K, .012 * u], { color: A, tip: glow, mat: 'hide', kind: hideKind, sway: .1, spin: [1, 0, 0, 2.2] });
      break;
    }
  }
  // Spirits carry rank as light: a wraith a nimbus of rays behind the hood, a wisp a turning ring of shards.
  if (!plain && (family === 'wraith' || family === 'wisp') && (tier === 'veteran' || tier === 'elite')) {
    const elite = tier === 'elite', c = rig.at(head);
    if (c && family === 'wraith') {
      const at = c.clone().add(v(0, .1 * u, -.14 * u)), n = elite ? 9 : 5;
      for (let i = 0; i < n; i++) { const a = (i / (n - 1) * 2 - 1) * (elite ? 1.9 : 1.2); kit.add(st.part === 'gear' || st.part === 'rock' || st.part === 'plate' ? 'shard' : st.part, head, at.clone().add(v(Math.sin(a) * .2 * u, Math.cos(a) * .2 * u, 0)), [Math.sin(a), Math.cos(a), -.15], [.035 * u, (.36 - .08 * Math.abs(a) / 2) * u * (elite ? 1.2 : 1), .012 * u], { color: i % 2 ? glow : A, tip: i % 2 ? glow : B, mat: i % 2 ? 'glow' : 'metal' }); }
      if (elite) kit.add('ring', head, at, [0, 0, 1], [.24 * u, .24 * u, .24 * u], { color: glow, mat: 'glow', spin: [0, 0, 1, .6] });
    }
    if (c && family === 'wisp') {
      const n = elite ? 8 : 4, r = (elite ? .62 : .5) * u;
      for (let i = 0; i < n; i++) { const a = i / n * 6.283; kit.add('shard', head, c.clone().add(v(Math.cos(a) * r, 0, Math.sin(a) * r)), [Math.cos(a) * .3, 1, Math.sin(a) * .3], [.05 * u, (.26 + .1 * (i % 2)) * u], { color: i % 2 ? glow : A, tip: B, mat: i % 2 ? 'glow' : 'hide', pivot: c, spin: [.15, 1, 0, .9] }); }
      if (elite) kit.add('ring', head, c, [.15, 1, 0], [r, r, r], { color: glow, mat: 'glow', spin: [.15, 1, 0, -.6] });
    }
  }
  // --- office ------------------------------------------------------------------------------------------------
  const crown = rig.on(head, 'up', -.12 * u);
  if (spec.rank === 'warden' || spec.rank === 'herald') {
    // Sculpted gorget/mantle armor plates & Oath dorsal sigil ring for Rift Wardens and Heralds
    const isWarden = spec.rank === 'warden';
    const regCol = isWarden ? '#b79cff' : '#ffe9a8', regMetal = isWarden ? '#4c4668' : '#b8944a';
    const chest = SPINE[family].includes('chest') ? 'chest' : (SPINE[family].at(-1) ?? head);
    const front = rig.on(chest, upright ? 'front' : 'up', .01);
    if (front) {
      for (let i = -1; i <= 1; i++) {
        const gAt = front.clone().add(v(i * .12 * u, (upright ? .08 : .02) * u - .02 * Math.abs(i) * u, upright ? .02 * u : .1 * u));
        kit.add('plate', chest, gAt, [i * .42, .92, upright ? .35 : .65], [.082 * u, .16 * u, .026 * u], { color: regMetal, tip: regCol, mat: 'metal', kind: isWarden ? 'iron' : 'gilt' });
      }
      kit.add('shard', chest, front.clone().add(v(0, (upright ? .11 : .05) * u, upright ? .05 * u : .12 * u)), [0, 1, .3], [.032 * u, .14 * u], { color: isWarden ? regCol : glow, mat: 'glow' });
    }
    for (const bone of SHOULDER[family]) {
      const f = flank(rig, bone, upright ? 1.25 : .88); if (!f) continue;
      const w = .145 * u;
      kit.add('pauldron', bone, f.at.clone().add(v(-f.s * w * .15, .05 * u, 0)), f.dir, [w * 1.85, w * 1.05, w * 1.5], { color: regMetal, tip: regCol, mat: 'metal', kind: isWarden ? 'iron' : 'gilt', flip: f.s < 0 });
    }
    const backAnchor = rig.on(chest, upright ? 'back' : 'up', -.18 * u);
    if (backAnchor) {
      const sigC = backAnchor.clone().add(v(0, upright ? .16 * u : .24 * u, upright ? -.14 * u : -.06 * u));
      const axis = upright ? [0, .18, 1] : [0, 1, -.35];
      const sigR = .38 * u;
      kit.add('ring', chest, sigC, axis, [sigR, sigR, sigR], { color: isWarden ? regCol : glow, mat: 'glow', spin: [...axis, isWarden ? -.65 : .55] });
      const sigPart = st.part === 'gear' || st.part === 'plate' || st.part === 'rock' ? 'shard' : st.part;
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * 6.283;
        const off = upright ? v(Math.cos(a) * sigR, Math.sin(a) * sigR, 0) : v(Math.cos(a) * sigR, 0, Math.sin(a) * sigR);
        const dir = upright ? [Math.cos(a), Math.sin(a), -.15] : [Math.cos(a), .6, Math.sin(a)];
        kit.add(sigPart, chest, sigC.clone().add(off), dir, [.038 * u, (.17 + .06 * (i % 2)) * u, .016 * u], { color: i % 2 ? (isWarden ? regCol : glow) : regMetal, tip: regCol, mat: i % 2 ? 'glow' : 'metal', pivot: sigC, spin: [...axis, isWarden ? -.65 : .55] });
      }
    }
  }
  if (spec.rank === 'warden' && crown) {
    // A broken halo of rift glass turning over the head.
    const c = crown.clone(); c.y += .12 * u;
    kit.add('ring', head, c, [0, 1, .12], [.3 * u, .3 * u, .3 * u], { color: '#b79cff', mat: 'glow', spin: [0, 1, .12, .8] });
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, at = c.clone().add(v(Math.cos(a) * .3 * u, 0, Math.sin(a) * .3 * u)); kit.add('shard', head, at, [Math.cos(a) * .4, 1, Math.sin(a) * .4], [.035 * u, (.16 + .08 * (i % 2)) * u], { color: '#d9c8ff', mat: i % 2 ? 'glow' : 'metal', pivot: c, spin: [0, 1, .12, .8] }); }
  }
  if (spec.rank === 'herald' && crown) {
    // Two standards on the back and a crown of rays: it walks the road to be seen.
    const chest = SPINE[family].at(-1) ?? head, base = rig.on(chest, upright ? 'back' : 'up', .02) ?? crown;
    for (const s of [-1, 1]) {
      const at = base.clone(); at.x += s * rig.girth(chest) * .7;
      kit.add('rod', chest, at, [s * .12, 1, -.18], [.02 * u, .95 * u], { color: '#5a4630', tip: '#c9a45a', mat: 'metal' });
      const top = at.clone().add(v(s * .11 * u, .9 * u, -.16 * u));
      kit.add('petal', chest, top, [s * .05, -1, -.12], [.16 * u, .52 * u, .01 * u], { color: accent, tip: glow, sway: .16, spin: [0, 0, 1, 1.5], pivot: top });
      kit.add('shard', chest, top, [0, 1, 0], [.03 * u, .13 * u], { color: glow, mat: 'glow' });
    }
    for (let i = 0; i < 7; i++) { const a = (i - 3) / 3 * 1.25; kit.add('petal', head, crown.clone(), [Math.sin(a), Math.cos(a), -.2], [.035 * u, (.34 - .05 * Math.abs(i - 3)) * u, .012 * u], { color: '#ffe9a8', mat: 'glow' }); }
  }
  // Raptors that fly get the feathers to do it with: a fan down each forearm.
  if (!plain && spec.archetype === 'raptor') for (const bone of ['forearm_L', 'forearm_R', 'arm_L', 'arm_R']) {
    const b = rig.bones.get(bone); if (!b) continue;
    const s = b.pos.x >= 0 ? 1 : -1, n = spec.low || bone.startsWith('arm') ? 2 : 3;
    for (let i = 0; i < n; i++) kit.add('feather', bone, b.pos.clone().add(v(0, -.02 * u * i, -.03 * u * i)), [s * (.9 - .12 * i), -.25 - .12 * i, -.55 - .1 * i], [.05 * u, (.34 - .04 * i) * u * (bone.startsWith('arm') ? .8 : 1), .008 * u], { color: mix(spec.palette?.body ?? A, A, .5), tip: B });
  }
  return kit.build();
}

/** How an actor's state names its office: Rift Wardens by name, Heralds by name (both come from the sim). */
export function rankOf(name) { return /^Rift Warden\b/.test(name ?? '') ? 'warden' : /^Herald of\b/.test(name ?? '') ? 'herald' : null; }
