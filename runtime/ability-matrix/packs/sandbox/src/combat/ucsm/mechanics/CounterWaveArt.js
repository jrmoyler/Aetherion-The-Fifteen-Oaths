import { buildFinalCore, finalCounterArt } from './CounterFinaleArt.js';
import {
  CatmullRomCurve3,
  Color,
  ExtrudeGeometry,
  Group,
  MeshStandardMaterial,
  Shape,
  TubeGeometry,
  Vector3
} from 'three';
import { buildVacuumRiposteAir } from './CounterWindAir.js';
import { GROUND_PATTERN, MOTE_STYLE, poolGeometry, poolMaterial } from './ConvergenceCounterStanceVfx.js';

const TAU = Math.PI * 2;

// Local silhouettes are lit, bevelled solids. The guard, raised filigree and
// residue at contact all carry the same cut so that the reply reads as a parry.
function sickle() {
  const s = new Shape();
  s.moveTo(-0.76, -0.35);
  s.bezierCurveTo(-0.05, -0.32, 0.62, 0.13, 0.64, 0.86);
  s.bezierCurveTo(0.98, 0.23, 0.57, -0.5, -0.25, -0.55);
  s.lineTo(-0.5, -0.46);
  s.closePath();
  return s;
}
function diapason() {
  const s = new Shape();
  s.moveTo(-0.36, 0.9);
  s.lineTo(-0.18, 0.9);
  s.lineTo(-0.18, 0.06);
  s.bezierCurveTo(-0.16, -0.2, 0.16, -0.2, 0.18, 0.06);
  s.lineTo(0.18, 0.78);
  s.lineTo(0.37, 0.78);
  s.lineTo(0.36, 0.01);
  s.quadraticCurveTo(0.36, -0.29, 0.09, -0.36);
  s.lineTo(0.08, -0.73);
  s.lineTo(-0.08, -0.73);
  s.lineTo(-0.09, -0.36);
  s.quadraticCurveTo(-0.36, -0.29, -0.36, 0.01);
  s.closePath();
  return s;
}
function briar() {
  const s = new Shape();
  s.moveTo(-0.37, -0.75);
  s.quadraticCurveTo(-0.12, -0.19, -0.32, 0.07);
  s.lineTo(-0.69, 0.38);
  s.quadraticCurveTo(-0.3, 0.35, -0.17, 0.21);
  s.quadraticCurveTo(-0.1, 0.61, 0.37, 0.91);
  s.quadraticCurveTo(0.09, 0.42, 0.07, 0.18);
  s.lineTo(0.55, 0.39);
  s.quadraticCurveTo(0.45, 0.12, 0.03, -0.1);
  s.quadraticCurveTo(-0.05, -0.48, -0.37, -0.75);
  return s;
}
function fang() {
  // A slim recurved viper fang: socketed base, hooked taper, needle tip.
  const s = new Shape();
  s.moveTo(-0.2, 0.86);
  s.bezierCurveTo(0.12, 0.92, 0.38, 0.46, 0.3, -0.2);
  s.bezierCurveTo(0.25, -0.54, 0.12, -0.8, -0.04, -1.04);
  s.bezierCurveTo(-0.04, -0.5, -0.12, -0.1, -0.2, 0.3);
  s.closePath();
  return s;
}
function lens() {
  const s = new Shape();
  s.moveTo(-0.39, 0.05);
  s.lineTo(-0.15, 0.21);
  s.lineTo(0, 0.93);
  s.lineTo(0.16, 0.21);
  s.lineTo(0.41, 0.05);
  s.lineTo(0.13, -0.11);
  s.lineTo(0, -0.62);
  s.lineTo(-0.13, -0.11);
  s.closePath();
  return s;
}
function feather() {
  const s = new Shape();
  s.moveTo(-0.35, -0.68);
  s.quadraticCurveTo(-0.33, 0.04, -0.48, 0.32);
  s.lineTo(-0.19, 0.19);
  s.lineTo(-0.23, 0.53);
  s.lineTo(0.04, 0.38);
  s.lineTo(0.05, 0.73);
  s.lineTo(0.2, 0.62);
  s.lineTo(0.54, 0.94);
  s.bezierCurveTo(0.54, 0.34, 0.21, -0.33, -0.35, -0.68);
  return s;
}
function comet() {
  const s = new Shape();
  s.moveTo(-0.38, -0.04);
  s.lineTo(-0.24, 0.16);
  s.lineTo(-0.3, 0.52);
  s.lineTo(-0.04, 0.32);
  s.quadraticCurveTo(0.07, 0.82, 0.48, 1);
  s.quadraticCurveTo(0.27, 0.64, 0.29, 0.28);
  s.lineTo(0.51, 0.41);
  s.lineTo(0.3, -0.14);
  s.lineTo(0.1, -0.44);
  s.lineTo(-0.22, -0.42);
  s.closePath();
  return s;
}

const moves = {
  ...finalCounterArt,
  'vacuum-riposte': {
    shape: sickle,
    core: '#206378',
    edge: '#86f7ef',
    metal: '#285763',
    solid: 'wind',
    ground: 'RIPPLE',
    count: 5
  },
  'dissonance-break': {
    shape: diapason,
    core: '#1f5a66',
    edge: '#d4fff4',
    metal: '#c9a45c',
    solid: 'bronze',
    ground: 'RIPPLE',
    count: 4
  },
  'briar-retribution': {
    shape: briar,
    core: '#29622e',
    edge: '#b5e67a',
    metal: '#376b35',
    solid: 'rock',
    ground: 'FRACTURE',
    count: 7
  },
  'antivenom-paradox': {
    shape: fang,
    core: '#5c246d',
    edge: '#c8fa62',
    metal: '#f0e3a0',
    solid: 'crystal',
    ground: 'SCORCH',
    count: 4
  },
  'flashpoint-riposte': {
    shape: lens,
    core: '#d48c29',
    edge: '#fff5ae',
    metal: '#af6b29',
    solid: 'gold',
    ground: 'FACET',
    count: 8
  },
  'divine-intercession': {
    shape: feather,
    core: '#5275a8',
    edge: '#ffe5a3',
    metal: '#a17c47',
    solid: 'steel',
    ground: 'WARD',
    count: 8
  },
  'stellar-return': {
    shape: comet,
    core: '#3a286d',
    edge: '#ff9d9c',
    metal: '#5b4395',
    solid: 'storm',
    ground: 'ARC',
    count: 6
  }
};

export const counterPalettes = Object.fromEntries(
  Object.entries(moves).map(([k, v]) => [k, { core: v.core, edge: v.edge }])
);
export const counterStyles = Object.fromEntries(
  Object.entries(moves).map(([k, v]) => [
    k,
    {
      solid: v.solid,
      ground: GROUND_PATTERN[v.ground],
      motes: k === 'stellar-return' || k === 'vacuum-riposte' ? MOTE_STYLE.ORBIT : MOTE_STYLE.RISE
    }
  ])
);

// Guard centreline describes the open space a player sees through. Impact
// uses the same profile expanded and pitched toward the struck body.
function pose(slug, i, n, impact = false) {
  if (finalCounterArt[slug]) return finalCounterArt[slug].pose(i, n, impact);
  const t = i / Math.max(1, n - 1),
    a = (TAU * i) / n,
    side = i % 2 ? 1 : -1,
    lane = Math.floor(i / 2);
  switch (slug) {
    case 'vacuum-riposte':
      return [0.58 * Math.cos(a), 1.1 + 0.52 * Math.sin(a), a - 0.6, 0.83];
    case 'dissonance-break':
      return [(t - 0.5) * 1.83, 0.86 + 0.34 * Math.cos(t * TAU), (0.5 - t) * 0.57, 0.75 + 0.12 * (i % 2)];
    case 'briar-retribution':
      // Leave the struck body framed between thorn banks. The keystone
      // thorn stays above the vine arch even when animation is disabled.
      if (impact) {
        const branch = i - (n - 1) / 2;
        if (!branch) return [0, 1.86, 0, 0.49];
        const rank = Math.abs(branch) - 1;
        return [Math.sign(branch) * (0.64 + rank * 0.21), 1.14 - rank * 0.29,
          -Math.sign(branch) * (0.16 + rank * 0.16), 0.57 + rank * 0.05];
      }
      return [(t - 0.5) * 1.8, 0.58 + 0.66 * Math.sin(Math.PI * t), (t - 0.5) * 1.5, 0.85];
    case 'antivenom-paradox':
      return [side * (0.5 + lane * 0.5), 1.3 - lane * 0.3, side * (0.34 + lane * 0.16), 0.98 - lane * 0.2];
    case 'flashpoint-riposte':
      return [0.6 * Math.sin(a), 1.03 + 0.6 * Math.cos(a), -a, i % 2 ? 0.67 : 0.95];
    case 'divine-intercession':
      return [side * (0.26 + lane * 0.2), 0.56 + lane * 0.28, -side * (0.64 - lane * 0.12), 1.04 - lane * 0.09];
    case 'stellar-return':
      return [0.86 * Math.cos(a), 1 + 0.46 * Math.sin(a) + 0.25 * Math.cos(a), a - 0.95, 0.9 - i * 0.076];
  }
}

export const counterHeroAuthors = Object.fromEntries(
  Object.entries(moves).map(([slug, m]) => [
    slug,
    (builder) => {
      const outline = m.shape().getPoints(8);
      for (let i = 0; i < m.count; i++) {
        const [x, y, roll, k] = pose(slug, i, m.count),
          c = Math.cos(roll),
          s = Math.sin(roll);
        const profile = outline.map((p) => [
          x + k * (p.x * c - p.y * s),
          y + k * (p.x * s + p.y * c),
          0.07 * Math.sin(i)
        ]);
        builder.ribbon(profile, 0.037, 'xy', 0.1);
      }
    }
  ])
);

// Relief is modelled into the profile before it is reused by guard and impact.
// Engravings on both faces remain legible from the opposing shoulder camera.
const relief = {
  'vacuum-riposte': (x, y) => 0.28 * x * y + 0.19 * x * x,
  'dissonance-break': (x, y) => 0.11 * Math.cos(9 * x) + 0.08 * y * y,
  'briar-retribution': (x, y) => 0.29 * Math.sin(2.9 * y) - 0.23 * Math.abs(x),
  'antivenom-paradox': (x, y) => 0.43 * y * y + 0.16 * Math.sin(4 * x),
  'flashpoint-riposte': (x, y) => 0.21 - 0.52 * Math.abs(x) - 0.13 * Math.abs(y),
  'divine-intercession': (x, y) => 0.25 * y * y - 0.2 * Math.abs(x - 0.28 * y),
  'stellar-return': (x, y) => 0.21 * Math.sin(3 * x + 1.5 * y) + 0.21 * y * y
};

const engravings = {
  'vacuum-riposte': 'p.y + 0.48 - 0.31 * p.x - 0.56 * p.x * p.x',
  'dissonance-break': 'abs(abs(p.x)-0.26) + 0.03 * sin(p.y*18.0)',
  'briar-retribution': 'abs(p.x - 0.29 * p.y) - 0.33 * fract(2.8*p.y-abs(p.x)*1.85)',
  'antivenom-paradox': 'p.x + 0.09 - 0.27 * cos(3.5 * p.y)',
  'flashpoint-riposte': 'abs(p.x) + 0.19 * abs(p.y) - 0.14',
  'divine-intercession': 'abs(p.x-0.30*p.y) - 0.31 * fract(p.y*3.7-abs(p.x-0.30*p.y)*2.0)',
  'stellar-return': 'length((p.xy-vec2(-0.035,-0.11))*vec2(1.0,0.8))-0.21'
};

function engravedMetal(slug, m) {
  const material = new MeshStandardMaterial({
    color: m.metal,
    metalness: 0.45,
    roughness: 0.33,
    emissive: new Color(m.core),
    emissiveIntensity: 0.1
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.counterInlay = { value: new Color(m.edge) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCounterCut;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCounterCut = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCounterCut; uniform vec3 counterInlay;')
      .replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 p = vCounterCut;
      float groove = abs(${m.engraving ?? engravings[slug]});
      float rim = 1.0-smoothstep(0.014,0.028+fwidth(groove),groove);
      float recess = 1.0-smoothstep(0.026,0.07+fwidth(groove),groove);
      diffuseColor.rgb *= 0.64+0.22*sin(4.0*p.y+1.6*p.x)+0.16*cos(3.0*p.x-1.2*p.y);
      diffuseColor.rgb = mix(diffuseColor.rgb*(1.0-0.58*recess),counterInlay,rim*0.90);
    `
      );
  };
  material.customProgramCacheKey = () => 'counter-engraving-' + slug;
  return material;
}

function addInterior(v, root, slug, metal, inlay, impact) {
  const origin = new Group();
  origin.position.set(0, impact ? 1.28 : 1.04, impact ? 0 : 0.98);
  origin.scale.setScalar(impact ? 1.42 : 1);
  // Separate the pulse and the falling weight from the receiver's chest.
  // Only the return changes. Guard timings and shared meshes stay intact.
  if (impact && slug === 'nocturne-riposte') {
    // The defender reappears a metre behind the feathers. Leave the
    // body-height opening clear of the opaque beak and ink tendrils.
    origin.position.y = 2.64;
    origin.scale.setScalar(0.87);
  } else if (impact && slug === 'heartbeat-reversal') {
    origin.position.y = 2.36;
    origin.scale.setScalar(0.78);
  } else if (impact && slug === 'mass-reversal') {
    origin.position.y = 0.51;
    origin.scale.setScalar(0.78);
  }
  root.add(origin);
  buildFinalCore(v, origin, slug, metal, inlay, impact);
  function filament(name, points, r, material) {
    const geometry = poolGeometry(
      v,
      'counter-filament:' + slug + name,
      () => new TubeGeometry(new CatmullRomCurve3(points.map((point) => new Vector3(...point))), 20, r, 6, false)
    );
    return v.mesh(geometry, material, origin);
  }
  switch (slug) {
    case 'briar-retribution':
      for (const side of [-1, 1]) {
        filament(
          'vine' + side,
          [
            [side * 0.92, -0.8, 0.05],
            [side * 0.69, -0.24, -0.13],
            [side * 0.54, 0.06, 0.18],
            [side * 0.25, 0.36, -0.12],
            [0, 0.5, 0.1]
          ],
          0.068,
          'bronze'
        );
        const barb = v.mesh('shard', inlay, origin, side * 0.58, -0.06, -0.08, 0.048, 0.26, 0.065);
        barb.rotation.z = side * 0.89;
      }
      break;
    case 'antivenom-paradox':
      // The hollow venom channel runs down the fang and ends in two hanging beads.
      filament(
        'channel',
        [
          [-0.14, 0.78, -0.3],
          [0.22, 0.58, -0.28],
          [0.36, 0.12, -0.24],
          [0.24, -0.42, -0.2],
          [0.06, -0.92, -0.16]
        ],
        0.042,
        inlay
      );
      v.mesh('sphere', inlay, origin, 0.04, -1.2, -0.12, 0.085, 0.17, 0.085);
      v.mesh('sphere', inlay, origin, 0.03, -1.52, -0.1, 0.055, 0.1, 0.055);
      v.mesh('sphere', inlay, origin, -0.2, 0.52, -0.3, 0.1, 0.1, 0.07);
      break;
    case 'flashpoint-riposte': {
      v.mesh('sphere', 'iron', origin, 0, 0, 0, 0.44, 0.44, 0.24);
      v.mesh('sphere', inlay, origin, 0, 0, 0, 0.18, 0.18, 0.36);
      v.mesh('ring', inlay, origin, 0, 0, -0.02, 0.49, 0.49, 1.0);
      const optic = v.mesh('ring', metal, origin, 0, 0, 0, 0.4, 0.4, 0.95);
      optic.rotation.y = 0.81;
      break;
    }
    case 'stellar-return': {
      v.mesh('shard', inlay, origin, -0.23, 0.03, 0, 0.31, 0.37, 0.41);
      const orbit = v.mesh('ring', inlay, origin, -0.23, 0.03, 0, 0.57, 0.22, 1);
      orbit.rotation.set(0.31, -0.4, 0.6);
      filament(
        'tail',
        [
          [-0.23, 0.03, 0],
          [0.13, 0.31, 0.12],
          [0.49, 0.42, 0.05],
          [0.78, 0.24, -0.15],
          [1.06, -0.12, -0.32]
        ],
        0.057,
        inlay
      );
      filament(
        'tail2',
        [
          [-0.19, 0.01, 0.04],
          [0.14, 0.16, -0.16],
          [0.6, 0.24, -0.22],
          [1.16, -0.25, -0.19]
        ],
        0.031,
        'storm'
      );
      break;
    }
  }
}

function pieces(v, root, slug, mark, impact) {
  const m = moves[slug];
  if (!m) return false;
  if (slug === 'vacuum-riposte') return buildVacuumRiposteAir(v, root, impact, mark);
  const geometry = poolGeometry(v, 'counter-cut:' + slug, () => {
    const g = new ExtrudeGeometry(m.shape(), {
      depth: 0.14,
      bevelSize: 0.035,
      bevelThickness: 0.04,
      bevelSegments: 2,
      curveSegments: 10
    });
    g.translate(0, 0, -0.07);
    const positions = g.getAttribute('position');
    for (let i = 0; i < positions.count; i++) {
      positions.setZ(i, positions.getZ(i) + (m.relief ?? relief[slug])(positions.getX(i), positions.getY(i)));
    }
    g.computeVertexNormals();
    return g;
  });
  const mirrorReturn = impact && slug === 'false-opening';
  const body = poolMaterial(v, (mirrorReturn ? 'counter-mirror:' : 'counter-metal:') + slug, () => {
    const surface = engravedMetal(slug, m);
    if (mirrorReturn) {
      surface.transparent = true;
      surface.opacity = 0.48;
      surface.depthWrite = false;
    }
    return surface;
  });
  const edge = poolMaterial(
    v,
    'counter-inlay:' + slug,
    () =>
      new MeshStandardMaterial({
        color: m.edge,
        metalness: 0.32,
        roughness: 0.21,
        emissive: new Color(m.edge),
        emissiveIntensity: 0.16
      })
  );
  for (let i = 0; i < m.count; i++) {
    const [x, y, roll, k] = pose(slug, i, m.count, impact),
      phase = i / m.count;
    const plate = v.mesh(
      geometry,
      body,
      root,
      x * (impact ? 1.58 : 1),
      y * (impact ? 1.32 : 1),
      impact ? 0.45 * Math.cos(phase * TAU) : 0.98,
      k * (impact ? 1.42 : 1),
      k * (impact ? 1.45 : 1),
      1
    );
    if (impact && slug === 'mass-reversal') {
      // Low, nearly horizontal orbital bands collapse onto the footprint.
      plate.scale.y *= 0.42;
      plate.scale.z *= 0.55;
    }
    if (impact && slug === 'heartbeat-reversal') {
      plate.scale.x *= 0.57;
      plate.scale.y *= 0.77;
    }
    plate.rotation.set(impact ? 0.13 : 0.04, Math.sin(i) * 0.21, roll);
    const ridge = v.mesh(geometry, edge, plate, 0.01, 0.005, -0.012, 0.32, 0.78, 1.24);
    if (impact) {
      const slam = slug === 'mass-reversal';
      mark(plate, { spread: slam ? .70 : 0.18 + phase * 0.29,
        rise: slam ? -0.15 - phase * 0.42 : 0.45 + phase * 0.2, roll: Math.sin(i + 1) * (slam ? 0.045 : 0.38) });
      mark(ridge, { pitch: phase * 0.26, rise: 0.06 });
    } else {
      mark(plate, 'facet', i);
      mark(ridge, 'swell', i);
    }
  }
  addInterior(v, root, slug, body, edge, impact);
  return true;
}
export const buildWaveGuard = (v, root, slug, mark) => pieces(v, root, slug, mark, false);
export const buildWaveImpact = (v, root, slug, mark) => pieces(v, root, slug, mark, true);
