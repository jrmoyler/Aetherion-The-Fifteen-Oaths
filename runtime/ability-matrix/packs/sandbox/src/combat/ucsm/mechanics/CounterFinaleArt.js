import { Shape, Path, CatmullRomCurve3, Color, MeshPhysicalMaterial, TubeGeometry, Vector3 } from 'three';
import { poolGeometry, poolMaterial } from './ConvergenceCounterStanceVfx.js';
import { inkMass, riftSlit, mirrorPane } from './ElementIdentityParts.js';

// The profile is a real casting aperture or a moving machine part. Its cutout,
// inlaid groove and movement describe the reply even in an unlit silhouette.
const tau = Math.PI * 2;
const part =
  (points, holes = []) =>
  () => {
    const trace = (path, points) => {
      path.moveTo(...points[0]);
      for (const point of points.slice(1)) {
        if (point.length === 4) path.quadraticCurveTo(...point);
        else path.lineTo(...point);
      }
      path.closePath();
      return path;
    };
    const shape = trace(new Shape(), points);
    for (const hole of holes) shape.holes.push(trace(new Path(), hole));
    return shape;
  };
const plate = (shape, core, edge, metal, solid, ground, count, pose, relief, engraving, travel) => ({
  shape,
  core,
  edge,
  metal,
  solid,
  ground,
  count,
  pose,
  relief,
  engraving,
  travel
});

export const finalCounterArt = {
  // A stack of unequal orbital collars collapses into a dense equatorial belt.
  'mass-reversal': plate(
    part(
      [
        [-0.88, 0],
        [-0.83, 0.35, 0, 0.39],
        [0.83, 0.35, 0.88, 0],
        [0.8, -0.32, 0, -0.37],
        [-0.83, -0.31, -0.88, 0]
      ],
      [
        [
          [-0.63, 0],
          [0, -0.31, 0.63, 0],
          [0, 0.22, -0.63, 0]
        ]
      ]
    ),
    '#503386',
    '#e6baff',
    '#44345c',
    'storm',
    'RIPPLE',
    5,
    (i, n, impact) => [
      0,
      impact ? 0.23 + i * 0.105 : 0.5 + i * 0.25,
      impact ? 0.09 - i * 0.045 : -0.34 + i * 0.16,
      1.18 - Math.abs(i - 2) * 0.18
    ],
    (x, y) => 0.55 * y + 0.22 * x * x,
    'abs(p.x)*0.12 + abs(p.y)-0.26',
    (t, e) => [Math.sin(t * tau) * e * 0.28, -e * (1.44 - t)]
  ),
  // Opposed feathers fold toward an empty face and fan open behind the victim.
  'nocturne-riposte': plate(
    part([
      [-0.16, -0.7],
      [-0.11, 0.17, 0.46, 0.87],
      [0.57, 0.35, 0.29, 0.03],
      [0.48, 0.18],
      [0.27, -0.21, 0.11, -0.25],
      [0.18, -0.19],
      [0.05, -0.51, -0.16, -0.7]
    ]),
    '#0e0719',
    '#7a5cff',
    '#1f1633',
    'iron',
    'SCORCH',
    8,
    (i, n, impact) => {
      const side = i % 2 ? 1 : -1,
        k = i >> 1;
      return [
        side * ((impact ? 0.86 : 0.24) + k * 0.18),
        0.69 + k * 0.24,
        side * (impact ? -0.8 + k * 0.12 : -0.52 + k * 0.11),
        0.92 - k * 0.08
      ];
    },
    (x, y) => 0.32 * y * y + 0.39 * x,
    'abs(p.x-0.21*p.y)-0.20*fract(4.1*p.y+0.6*p.x)',
    (t, e) => [(t < 0.5 ? -1 : 1) * e * 0.45, e * (0.62 - 0.6 * t)]
  ),
  // A fractured, polygonal aperture closes into a diamond-shaped guillotine.
  'null-verdict': plate(
    part([
      [-0.71, -0.34],
      [-0.13, -0.34],
      [0.52, 0.18],
      [0.77, 0.64],
      [0.18, 0.46],
      [-0.33, 0.02],
      [-0.59, -0.04]
    ]),
    '#07050c',
    '#b08cff',
    '#1b1228',
    'iron',
    'FACET',
    4,
    (i, n, impact) => {
      const a = (i * tau) / 4 + Math.PI / 4;
      return [Math.sin(a) * 0.58, 1 + Math.cos(a) * 0.58, -a + (impact ? 0.76 : 0.25), 1.12];
    },
    (x, y) => 0.36 * Math.abs(x + y),
    'abs(p.y-0.69*p.x)-0.10',
    (t, e) => [(1 - Math.abs(2 * t - 1)) * 0.82, -e * 0.33]
  ),
  // Blood drops hang in two paired curtains either side of a living heart. Each
  // drop is a teardrop with a vein down its length; on the counter the curtains
  // part and the drops whip outward with the beat. Deep arterial red, clotted
  // metal, a hot vein inlay rather than a pale edge.
  'heartbeat-reversal': plate(
    part([
      [0, 0.82],
      [0.07, 0.4, 0.34, 0.1],
      [0.64, -0.22, 0.4, -0.55],
      [0.24, -0.82, 0, -0.82],
      [-0.24, -0.82, -0.4, -0.55],
      [-0.64, -0.22, -0.34, 0.1],
      [-0.07, 0.4, 0, 0.82]
    ]),
    '#4a0713',
    '#ff3550',
    '#6e0e1f',
    'bronze',
    'RIPPLE',
    6,
    (i, n, impact) => {
      const side = i % 2 ? 1 : -1,
        k = i >> 1;
      const offset = impact ? 0.62 + 0.21 * k : 0.24 + 0.24 * k;
      return [
        side * offset,
        1.1 - 0.07 * k,
        Math.PI + side * (0.1 + 0.07 * k) * (impact ? 2.4 : 1),
        0.9 - 0.12 * k
      ];
    },
    (x, y) => 0.38 * Math.cos(Math.PI * y) * (0.65 - x),
    'p.x - 0.07*sin(5.0*p.y)',
    (t, e) => [e * Math.sin(t * tau) * 0.2, e * Math.sin(t * tau * 2) * 0.68]
  ),
  // Linked brass types spell out a five-stroke seal with a hollow die.
  'sigil-interception': plate(
    part([
      [-0.38, -0.62],
      [0.28, -0.62],
      [0.28, -0.42],
      [0.06, -0.4],
      [0.06, 0.14],
      [0.43, 0.36],
      [0.43, 0.62],
      [0.03, 0.41],
      [-0.31, 0.65],
      [-0.31, 0.37],
      [-0.11, 0.21],
      [-0.12, -0.4],
      [-0.38, -0.4]
    ]),
    '#63457e',
    '#ffda9e',
    '#8a674e',
    'gold',
    'ARCANE',
    5,
    (i, n, impact) => {
      const a = (i * tau) / n;
      return [0.7 * Math.sin(a), 1 + 0.7 * Math.cos(a), -a + (impact ? 0.28 : 0), 0.85];
    },
    (x, y) => 0.08 * Math.cos(12 * y) + 0.12 * x,
    'min(abs(p.x+0.04),abs(abs(p.y)-0.50))-0.035',
    (t, e) => [e * Math.sin(3 * t * Math.PI) * 0.49, e * 0.33]
  ),
  // The mirror leaves swing out after the swap, framing the two fighters.
  'false-opening': plate(
    part([
      [-0.42, -0.58],
      [0.08, -0.66],
      [0.39, -0.15],
      [0.17, 0.75],
      [-0.4, 0.47],
      [-0.18, 0.11]
    ]),
    '#366186',
    '#f7bafa',
    '#63738d',
    'crystal',
    'FACET',
    6,
    (i, n, impact) => {
      const side = i % 2 ? 1 : -1,
        k = i >> 1;
      return [
        side * (impact ? 1.1 + 0.26 * k : 0.69 + 0.1 * k),
        0.53 + k * 0.44,
        side * (0.17 + k * 0.12),
        impact ? 0.46 + k * 0.04 : 0.73 + k * 0.05
      ];
    },
    (x, y) => 0.41 * Math.abs(x + 0.24 * y),
    'abs(abs(p.x+0.28*p.y)-0.16) - 0.08*abs(p.y)',
    (t, e) => [e * Math.sin(t * tau) * 0.88, -e * 0.17]
  ),
  // Clock hands of unequal length cross a broken dial, marking the delayed blow.
  'causality-riposte': plate(
    part([
      [-0.14, -0.25],
      [-0.2, -0.42, 0, -0.49],
      [0.24, -0.41, 0.14, -0.25],
      [0.065, -0.17],
      [0.06, 0.49],
      [0.17, 0.52],
      [0.01, 0.93],
      [-0.15, 0.51],
      [-0.06, 0.49],
      [-0.055, -0.17]
    ]),
    '#8a6535',
    '#a9f7e1',
    '#9e784c',
    'gold',
    'ARC',
    8,
    // Two hands share one pivot like a clock at ten past ten (the second
    // dial piece of the guard); six short arrow ticks ring the dial. On the
    // return the hands are wound backward and meet, the dial opening around them.
    (i, n, impact) => {
      if (i === 0) return [0, 1.05, impact ? 2.1 : -1.05, 0.8];
      if (i === 1) return [0, 1.05, impact ? 2.4 : 1.05, 0.5];
      const a = ((i - 2) * tau) / 6;
      return [0.6 * Math.sin(a), 1.05 + 0.6 * Math.cos(a), -a, i % 3 === 2 ? 0.26 : 0.19];
    },
    (x, y) => 0.21 * y * y + 0.1 * x,
    'min(abs(p.x),abs(length(p.xy-vec2(0.,-0.34))-0.085))',
    (t, e) => [Math.sin(t * Math.PI * 1.5) * e * 0.53, e * (1.35 - t)]
  ),
  // A narrow, stepped railhead drives forward through the rear rank.
  'trajectory-reversal': plate(
    part([
      [-0.7, -0.31],
      [-0.24, -0.19],
      [0.1, -0.08],
      [-0.24, 0.05],
      [0.64, 0.38],
      [0.44, -0.21],
      [0.24, -0.11],
      [-0.17, -0.31]
    ]),
    '#187b82',
    '#daff9c',
    '#407d7e',
    'wind',
    'ARC',
    5,
    (i, n, impact) => [
      (i - 2) * 0.29,
      1.05 + (i - 2) * (impact ? 0.29 : 0.15),
      (impact ? 0.1 : 0.42) + (i - 2) * 0.045,
      1.07 - Math.abs(i - 2) * 0.11
    ],
    (x, y) => 0.25 * Math.abs(y - 0.25 * x),
    'p.y - 0.29*p.x + 0.095',
    (t, e) => [e * 0.12, e * 0.06]
  ),
  // Nested corner brackets index an incoming sample across a ceramic sensor.
  'adaptive-countermeasure': plate(
    part([
      [-0.47, -0.39],
      [-0.21, -0.39],
      [-0.21, 0.11],
      [0.23, 0.11],
      [0.23, -0.07],
      [0.48, -0.07],
      [0.48, 0.39],
      [-0.47, 0.39]
    ]),
    '#246377',
    '#ffbc73',
    '#48616a',
    'steel',
    'WARD',
    8,
    (i, n, impact) => {
      const a = ((i >> 1) * Math.PI) / 2,
        k = i % 2;
      return [
        Math.sin(a + 0.76) * (0.51 + k * 0.36),
        1 + Math.cos(a + 0.76) * (0.51 + k * 0.36),
        -a,
        0.63 + k * 0.18
      ];
    },
    (x, y) => 0.09 * Math.round(y * 4) + 0.12 * x,
    'min(abs(abs(p.y)-0.25),abs(p.x+0.34))',
    (t, e) => [e * (Math.round(4 * t) / 4 - t) * 2.7, e * 0.41]
  ),
  // Equal opposing load arms open into the shock front of a pendulum cradle.
  'newtonian-judgment': plate(
    part([
      [-0.09, 0.81],
      [0.09, 0.81],
      [0.075, -0.08],
      [0.32, -0.26],
      [0.34, -0.5],
      [0.12, -0.68],
      [-0.13, -0.68],
      [-0.33, -0.5],
      [-0.33, -0.26],
      [-0.075, -0.08]
    ]),
    '#425b7c',
    '#ffdf87',
    '#786d55',
    'steel',
    'FRACTURE',
    5,
    (i, n, impact) => [
      (i - 2) * 0.37,
      1.13 + 0.08 * Math.abs(i - 2),
      -(i - 2) * (impact ? 0.44 : 0.14),
      0.84 + 0.04 * Math.abs(i - 2)
    ],
    (x, y) => 0.3 * Math.max(0, -y) + 0.16 * Math.abs(x),
    'min(abs(p.x),abs(length((p.xy+vec2(0.,0.47))*vec2(1.,1.2))-0.165))',
    (t, e) => [-Math.sin(t * Math.PI) * 0.19, e * Math.cos(t * Math.PI) * 0.91]
  )
};

// The face plates read at long range. The free-standing pieces inside and
// behind them reveal depth as the camera moves, and enact the actual return.
export function buildFinalCore(v, origin, slug, metal, edge, impact) {
  if (!finalCounterArt[slug]) return;
  const part = (g, m, x, y, z, sx, sy, sz) => v.mesh(g, m, origin, x, y, z, sx, sy, sz);
  const ring = (m, x, y, z, rx, ry, rz) => part('ring', m, x, y, z, rx, ry, rz);
  switch (slug) {
    case 'mass-reversal': {
      const core = part('sphere', 'iron', 0, 0.04, 0.06, 0.48, 0.47, 0.42);
      const band = ring(edge, 0, 0.08, 0.07, 0.66, 0.55, 0.6);
      band.rotation.set(1.09, 0.3, -0.2);
      const back = ring(metal, 0, 0.04, 0.07, 0.63, 0.62, 1);
      back.rotation.set(0.44, 0.95, 0.48);
      if (impact) {
        core.userData.counterImpactMotion = {
          position: core.position.clone(),
          rotation: core.rotation.clone(),
          rise: -0.42
        };
        for (const side of [-1, 1]) {
          const fracture = part('shard', edge, side * 0.46, -0.64, 0, 0.14, 0.45, 0.12);
          fracture.rotation.z = -side * 0.7;
        }
      }
      break;
    }
    case 'nocturne-riposte': {
      const beak = part('shard', metal, 0, 0.09, -0.26, 0.23, 0.6, 0.43);
      beak.rotation.x = -0.32;
      for (const side of [-1, 1]) {
        const eye = part('shard', edge, side * 0.17, 0.15, -0.49, 0.15, 0.046, 0.08);
        eye.rotation.z = side * 0.39;
      }
      // Shadow: the riposte carries a mass of ink behind the feathers, black with only a violet rim.
      inkMass(v, origin, 0, 0.05, -0.3, impact ? 0.34 : 0.27, 6, 3);
      break;
    }
    case 'null-verdict': {
      part('sphere', 'iron', 0, 0, 0.05, 0.35, 0.37, 0.3);
      const sweep = ring(edge, 0, 0, 0.07, 0.5, 0.49, 0.6);
      sweep.rotation.set(0.53, -0.55, 0.85);
      const blade = part('shard', metal, 0, 0.04, -0.1, 0.16, 0.98, 0.12);
      blade.rotation.z = impact ? -0.85 : -0.23;
      // Void: the verdict is a tear in the world, a black slit with a pale lip, not a coloured blade.
      riftSlit(v, origin, 0, 0.05, -0.2, impact ? 1.15 : 0.95, impact ? 0.16 : 0.1);
      break;
    }
    case 'heartbeat-reversal': {
      // An anatomical heart: two glossy ventricles, an aortic arch, a pulmonary
      // trunk, a vena cava and coronary veins running over the muscle, with a
      // bead of blood swelling at the apex. Wet clear-coat, not bronze.
      const wet = poolMaterial(v, 'counter:blood-wet', () =>
        new MeshPhysicalMaterial({
          color: '#6b0c1c', roughness: 0.16, metalness: 0.04, clearcoat: 1, clearcoatRoughness: 0.05,
          emissive: new Color('#a0102a'), emissiveIntensity: 0.24
        })
      );
      const clot = poolMaterial(v, 'counter:blood-clot', () =>
        new MeshPhysicalMaterial({
          color: '#2e060d', roughness: 0.28, metalness: 0.02, clearcoat: 0.8, clearcoatRoughness: 0.1,
          emissive: new Color('#5a0a18'), emissiveIntensity: 0.2
        })
      );
      const vessel = (key, points, radius, material) =>
        part(
          poolGeometry(v, 'counter-heart:' + key, () =>
            new TubeGeometry(new CatmullRomCurve3(points.map((q) => new Vector3(...q))), 24, radius, 8, false)
          ),
          material, 0, 0, 0, 1, 1, 1
        );
      for (const side of [-1, 1]) {
        const lobe = part('sphere', wet, side * 0.17, -0.04, 0.03, 0.3, 0.46, 0.32);
        lobe.rotation.z = -side * 0.3;
      }
      // One coronary vein bridges both ventricles; the aorta arches over them.
      vessel('vein', [[-0.3, -0.3, 0.27], [-0.3, 0.1, 0.3], [-0.05, 0.3, 0.27], [0.3, 0.1, 0.3], [0.3, -0.3, 0.27]], 0.024, edge);
      vessel('aorta', [[-0.06, 0.34, 0.02], [-0.07, 0.68, 0.0], [0.1, 0.9, 0.0], [0.34, 0.78, 0.02], [0.4, 0.48, 0.0]], 0.085, clot);
      break;
    }
    case 'sigil-interception': {
      const die = part('shard', metal, 0, 0, 0.04, 0.4, 0.47, 0.38);
      die.rotation.y = Math.PI / 4;
      ring(edge, 0, 0, -0.11, 0.5, 0.5, 1);
      const script = ring('bronze', 0, 0, 0.06, 0.64, 0.64, 1);
      script.rotation.y = 0.63;
      break;
    }
    case 'false-opening':
      // Illusion: the opening is a pair of mirrors, the swapped fighters seen in glass.
      for (const side of [-1, 1]) {
        const m = mirrorPane(v, origin, side * (impact ? 1.16 : 0.36), 0.05, -0.28, 0.46, 0.92, side * (impact ? 0.5 : 0.22), -side * 0.12);
        m.castShadow = false;
      }
      for (const side of [-1, 1]) {
        const offset = impact ? 1.46 : 0.29;
        const cheek = part('shard', metal, side * offset, -0.08, -0.08, impact ? 0.19 : 0.35, 0.66, 0.2);
        cheek.rotation.z = -side * 0.38;
        const eye = part('shard', edge, side * (offset - 0.01), 0.12, -0.21, 0.17, 0.054, 0.12);
        eye.rotation.z = side * 0.28;
      }
      break;
    case 'causality-riposte': {
      ring('bronze', 0, 0, 0.08, 0.76, 0.76, 1);
      const bevel = ring(edge, 0, 0, 0.12, 0.85, 0.85, 1);
      bevel.rotation.y = 0.16;
      part('sphere', metal, 0, 0, -0.1, 0.13, 0.13, 0.21);
      break;
    }
    case 'trajectory-reversal':
      for (const side of [-1, 1]) {
        const rail = part('box', metal, side * 0.29, -0.07, 0.13, 0.085, 0.94, 0.55);
        rail.rotation.z = -0.58;
        const railTip = part('shard', edge, side * 0.29 + 0.33, 0.34, 0.12, 0.11, 0.3, 0.2);
        railTip.rotation.z = -0.58;
      }
      break;
    case 'adaptive-countermeasure': {
      part('box', metal, 0, 0, 0.12, 0.68, 0.42, 0.38);
      part('sphere', edge, 0, 0, -0.09, 0.21, 0.21, 0.28);
      const track = ring('steel', 0, 0, -0.07, 0.34, 0.34, 0.7);
      track.rotation.y = 0.21;
      break;
    }
    case 'newtonian-judgment': {
      part('box', metal, 0, 0.66, 0.1, 1.57, 0.09, 0.17);
      for (const side of [-1, 1]) {
        const brace = part('box', 'bronze', side * 0.71, 0.01, 0.17, 0.075, 1.3, 0.1);
        brace.rotation.z = side * 0.1;
      }
      break;
    }
  }
}

export function buildAdaptiveModule(v, group, element) {
  const metal =
    {
      fire: 'fire',
      frost: 'ice',
      storm: 'storm',
      water: 'water',
      earth: 'rock',
      crystal: 'crystal',
      wind: 'wind',
      nature: 'weaveGlacier',
      poison: 'weaveAmethyst',
      shadow: 'iron',
      holy: 'gold',
      gravity: 'storm',
      tech: 'force',
      blood: 'fire',
      light: 'gold',
      time: 'bronze',
      void: 'iron'
    }[element] ?? 'force';
  const body = v.mesh('box', 'iron', group, 0, 0, 0, 0.4, 0.29, 0.34);
  body.rotation.z = 0.16;
  v.mesh('sphere', metal, body, 0, 0.1, -0.5, 0.48, 0.44, 0.61);
  for (const side of [-1, 1]) {
    const wing = v.mesh('shield', 'steel', group, side * 0.29, 0.07, 0.02, 0.35, 0.54, 0.55);
    wing.rotation.set(0.24, side * 0.35, -side * 0.68);
    v.mesh('ring', metal, group, side * 0.37, 0.01, -0.06, 0.15, 0.15, 0.28);
  }
}
