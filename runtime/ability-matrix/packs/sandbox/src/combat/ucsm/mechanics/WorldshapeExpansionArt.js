// Sculptures are baked into vertex-coloured meshes once per presentation.
// The foot stays on its collision disc; fine highlights live on the geometry.
import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  LatheGeometry,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  Euler,
} from 'three';
import { DOMAIN_PALETTES, sculptDomain, domainLines, addDomainDeck } from './WorldDomainArt.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildProvinceAir } from './WeaveWindAir.js';

const TAU = 2 * Math.PI;
export const FIELD_PALETTES = {
  'jetstream-province': ['#effffa', '#60d7ba', '#207b78', '#123845'],
  'resonant-amphitheater': ['#fff4dc', '#f3ac73', '#8c4f59', '#30223c'],
  'primeval-reclamation': ['#efffb4', '#97cd60', '#40804a', '#202e1e'],
  'blight-territory': ['#efffa0', '#a2d233', '#5d2a72', '#1a1124'],
  'solar-meridian': ['#ffffd8', '#ffce69', '#d18431', '#523124'],
  'consecrated-ground': ['#fffbe6', '#ffe08a', '#d99a2e', '#4a3010'],
  'celestial-fracture': ['#e8f0ff', '#c6a0ff', '#6264ad', '#211f49'],
  ...DOMAIN_PALETTES,
};

const rock = '#454155',
  copper = '#ad6840',
  brass = '#e3af55',
  jade = '#42816e';
const ivory = '#ded9c7',
  iron = '#333947';
function sculpture(style, variation) {
  const parts = [];
  function add(geometry, color, position = [0, 0, 0], scale = [1, 1, 1], rotation = [0, 0, 0]) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (g !== geometry) geometry.dispose();
    g.deleteAttribute('uv');
    g.computeVertexNormals();
    const hue = new Color(color),
      values = [];
    const vertices = g.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const tint = 0.89 + 0.11 * Math.sin(vertices.getY(i) * 8 + vertices.getX(i) * 2.5 + variation * 0.9);
      values.push(hue.r * tint, hue.g * tint, hue.b * tint);
    }
    g.setAttribute('color', new Float32BufferAttribute(values, 3));
    g.applyMatrix4(
      new Matrix4().compose(
        new Vector3(...position),
        new Quaternion().setFromEuler(new Euler(...rotation)),
        new Vector3(...scale),
      ),
    );
    parts.push(g);
  }
  const pipe = (points, r, c) =>
    add(new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), 16, r, 5, false), c);
  const lathe = (section, c, pos = [0, 0, 0], scale = [1, 1, 1]) =>
    add(
      new LatheGeometry(
        section.map((p) => new Vector2(...p)),
        24,
      ),
      c,
      pos,
      scale,
    );
  const hoop = (r, t, c, p, rotation) => add(new TorusGeometry(r, t, 6, 40), c, p, [1, 1, 1], rotation);
  // A cambered, pointed blade rather than a flat triangle; the central rib catches light.
  function blade(path, width, c, roll = 0) {
    const curve = new CatmullRomCurve3(path.map((p) => new Vector3(...p))),
      points = [];
    let last;
    for (let k = 0; k <= 14; k++) {
      const t = k / 14,
        center = curve.getPoint(t),
        tangent = curve.getTangent(t);
      const side = new Vector3(tangent.y, -tangent.x, 0);
      if (side.lengthSq() < 0.00001) side.set(1, 0, 0);
      side.normalize().applyAxisAngle(tangent, roll + t * 0.6);
      const normal = new Vector3().crossVectors(tangent, side).normalize();
      const w = 0.006 + width * Math.pow(Math.sin(Math.PI * t), 0.72);
      const row = [
        center.clone().addScaledVector(side, -w),
        center.clone().addScaledVector(normal, w * 0.31),
        center.clone().addScaledVector(side, w),
      ];
      if (last)
        for (let i = 0; i < 2; i++)
          for (const v of [last[i], row[i], last[i + 1], last[i + 1], row[i], row[i + 1]])
            points.push(...v.toArray());
      last = row;
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(points, 3));
    add(g, c);
  }

  if (DOMAIN_PALETTES[style]) {
    sculptDomain(style, variation, {add,pipe,lathe,hoop,blade});
  } else if (style === 'jetstream-province') {
    lathe(
      [
        [0.64, 0],
        [0.85, 0.12],
        [0.67, 0.24],
        [0.37, 0.34],
        [0.22, 0.75],
        [0.17, 1.16],
      ],
      iron,
    );
    const bladeCount = variation === 0 ? 6 : 4;
    for (let bladeIndex = 0; bladeIndex < bladeCount; bladeIndex++) {
      const arc = Array.from({ length: 9 }, (_, i) => {
        const t = i / 8,
          a = (bladeIndex * TAU) / bladeCount + t * (variation ? -2.1 : 1.9) + variation * 0.6,
          r = variation ? 0.85 - 0.64 * t : 0.37 + 0.63 * t;
        return [Math.cos(a) * r, 0.28 + (variation ? 1.45 : 2.05) * t, Math.sin(a) * r];
      });
      blade(arc, 0.52, bladeIndex % 2 ? jade : '#73c5ac', 0.9);
      pipe(arc, 0.025, '#c6ddbd');
    }
    lathe(
      [
        [0.26, 0.41],
        [0.46, 0.46],
        [0.47, 0.66],
        [0.3, 0.75],
        [0.24, 1.14],
        [0.4, 1.21],
        [0.4, 1.32],
        [0.23, 1.4],
        [0.11, 1.95],
      ],
      '#54837e',
    );
    for (const [r, y] of [
      [0.51, 0.49],
      [0.49, 0.68],
      [0.43, 1.22],
      [0.81, 1.65],
    ]) {
      hoop(r, 0.048, brass, [0, y, 0], [Math.PI / 2, 0, 0]);
    }
  } else if (style === 'resonant-amphitheater') {
    lathe(
      [
        [0.86, 0],
        [1, 0.12],
        [0.82, 0.3],
        [0.61, 0.34],
        [0.56, 0.56],
        [0.39, 0.6],
      ],
      '#574e57',
    );
    for (let i = 0; i < 5; i++) {
      const a = (TAU * i) / 5 + 0.35 * variation,
        r = 0.52,
        h = 1.45 + 0.38 * Math.cos(a + variation);
      const x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      lathe(
        [
          [0.16, 0],
          [0.19, 0.12],
          [0.12, 0.28],
          [0.11, h - 0.42],
          [0.13, h - 0.23],
          [0.24, h - 0.08],
          [0.32, h],
          [0.26, h + 0.03],
          [0.2, h - 0.06],
          [0.09, h - 0.24],
        ],
        i % 2 ? copper : brass,
        [x, 0.42, z],
      );
      hoop(0.145, 0.026, ivory, [x, 0.81, z], [Math.PI / 2, 0, 0]);
    }
  } else if (style === 'primeval-reclamation' && variation === 1) {
    // Fern crown with unfurling croziers and paired leaflets on a bent rachis.
    for (let k = 0; k < 7; k++) {
      const a = (k * TAU) / 7,
        ca = Math.cos(a),
        sa = Math.sin(a),
        h = 1.45 + 0.35 * Math.sin(a);
      const path = [
        [0.75 * ca, 0.03, 0.75 * sa],
        [0.15 * ca, 0.45, 0.15 * sa],
        [0.28 * ca, 0.92, 0.28 * sa],
        [0.57 * ca, h, 0.57 * sa],
        [0.97 * ca, h + 0.08, 0.97 * sa],
        [1.05 * ca, h - 0.18, 1.05 * sa],
      ];
      pipe(path, 0.064, '#7f9051');
      for (let j = 0; j < 4; j++)
        for (const side of [-1, 1]) {
          const r = 0.34 + j * 0.16,
            y = 0.98 + j * 0.16,
            spread = (4 - j) * 0.11 * side;
          blade(
            [
              [ca * r, y, sa * r],
              [ca * (r + 0.11) - sa * spread, y + 0.15, sa * (r + 0.11) + ca * spread],
              [ca * (r + 0.16) - sa * spread * 1.55, y + 0.05, sa * (r + 0.16) + ca * spread * 1.55],
            ],
            0.1,
            k % 2 ? '#80ad54' : '#579b62',
            a,
          );
        }
    }
    lathe(
      [
        [0.72, 0],
        [0.6, 0.12],
        [0.37, 0.25],
        [0.23, 0.66],
        [0.15, 1.04],
      ],
      '#6c5943',
    );
  } else if (style === 'primeval-reclamation') {
    for (let i = 0; i < 7; i++) {
      const a = (TAU * i) / 7,
        r = 1.0,
        ca = Math.cos(a),
        sa = Math.sin(a);
      const path = [
        [r * ca, 0.025, r * sa],
        [ca * 0.48, 0.21, sa * 0.46],
        [-sa * 0.18, 0.9, ca * 0.25],
        [ca * 0.47, 1.48, sa * 0.47],
        [ca * 0.77, 1.72 + 0.18 * Math.sin(a), sa * 0.77],
      ];
      pipe(path, i % 2 ? 0.095 : 0.145, i % 2 ? '#714f39' : '#513c30');
      blade([path[2], path[3], [ca * 1.18, 1.95, sa * 1.15]], 0.31, i % 2 ? '#639653' : '#93bd5a', a);
      blade(
        [
          [ca * 0.32, 0.7, sa * 0.32],
          [ca * 0.75, 0.93, sa * 0.75],
          [ca * 1.12, 0.98, sa * 1.12],
        ],
        0.18,
        '#347346',
        a,
      );
    }
  } else if (style === 'blight-territory') {
    // Toxic bloat-glands rather than forest mushrooms: a necrotic violet stalk carries an
    // acid-green bulb armoured in ivory thorns and pustules; ropes of slime hang from its
    // rim and gather in a black glossy pool at the foot.
    for (let i = 0; i < 6; i++) {
      const a = i * 2.399,
        r = i ? 0.67 : 0,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        h = i ? 0.51 + 0.39 * ((i + variation) % 3) : 1.85,
        w = i ? 0.46 : 0.83,
        acid = i % 2 ? '#74a82c' : '#98c734';
      lathe(
        [
          [0.0, 0.0],
          [0.9, 0.012],
          [1.06, 0.035],
          [1.1, 0.075],
          [0.74, 0.1],
          [0.0, 0.11],
        ],
        '#16210f',
        [x, 0, z],
        [w * 1.35, 1, w * 1.35],
      );
      lathe(
        [
          [0.3, 0],
          [0.34, 0.1],
          [0.19, 0.5 * h],
          [0.14, 0.82 * h],
          [0.2, h],
        ],
        '#352044',
        [x, 0, z],
      );
      lathe(
        [
          [0.08, 0],
          [0.5, 0.1],
          [0.92, 0.4],
          [1.0, 0.78],
          [0.8, 1.16],
          [0.42, 1.44],
          [0.12, 1.56],
          [0, 1.6],
        ],
        acid,
        [x, h - 0.04, z],
        [w * 0.92, w * 0.92, w * 0.92],
      );
      lathe(
        [
          [0.0, 0],
          [0.4, 0.05],
          [0.55, 0.3],
          [0.3, 0.62],
          [0.0, 0.72],
        ],
        '#d6f067',
        [x, h + 1.12 * w, z],
        [w * 0.62, w * 0.62, w * 0.62],
      );
      for (let j = 0; j < 9; j++) {
        const b = (TAU * j) / 9 + i,
          cb = Math.cos(b),
          sb = Math.sin(b),
          y = h + w * (0.4 + 0.5 * ((j * 0.37) % 1)),
          rr = w * (0.95 - 0.28 * ((y - h) / (1.4 * w)));
        blade(
          [
            [x + rr * 0.9 * cb, y, z + rr * 0.9 * sb],
            [x + (rr + 0.2 * w) * cb, y + 0.1 * w, z + (rr + 0.2 * w) * sb],
            [x + (rr + 0.5 * w) * cb, y + 0.42 * w, z + (rr + 0.5 * w) * sb],
          ],
          0.06 * (0.5 + w),
          '#ece6aa',
          b,
        );
      }
      for (let j = 0; j < 4; j++) {
        const b = (TAU * j) / 4 + 0.7 * i,
          cb = Math.cos(b),
          sb = Math.sin(b),
          rim = w * 0.86,
          end = 0.2 * h + 0.14 * ((i + j) % 3),
          px = x + (rim + 0.08) * cb,
          pz = z + (rim + 0.08) * sb;
        pipe(
          [
            [x + rim * cb, h + 0.18 * w, z + rim * sb],
            [px, h * 0.72, pz],
            [px, end + 0.24, pz],
          ],
          0.03,
          '#a9d93c',
        );
        lathe(
          [
            [0, -0.12],
            [0.08, -0.07],
            [0.115, 0.02],
            [0.07, 0.14],
            [0.0, 0.3],
          ],
          '#dff56b',
          [px, end, pz],
          [1.1, 1.1, 1.1],
        );
      }
    }
  } else if (style === 'solar-meridian') {
    lathe(
      [
        [0.78, 0],
        [0.88, 0.09],
        [0.7, 0.17],
        [0.51, 0.22],
        [0.45, 0.38],
        [0.23, 0.45],
        [0.17, 1.2],
      ],
      '#f0dfb2',
    );
    for (let i = 0; i < 16; i++) {
      const a = (TAU * i) / 16,
        ca = Math.cos(a),
        sa = Math.sin(a);
      blade(
        [
          [0.6 * ca, 1.52 + 0.6 * sa, 0],
          [0.88 * ca, 1.52 + 0.88 * sa, 0],
          [1.03 * ca, 1.52 + 1.03 * sa, 0.08],
        ],
        0.09,
        brass,
        0.5,
      );
    }
    hoop(0.63, 0.073, brass, [0, 1.52, 0], [0, 0, 0]);
    hoop(0.45, 0.043, ivory, [0, 1.52, 0], [0, 0.77, 0]);
    add(new IcosahedronGeometry(0.34, 1), '#fff4bd', [0, 1.52, 0]);
    hoop(0.86, 0.034, ivory, [0, 1.52, 0], [0, 0, 0]);
    hoop(1.08, 0.026, brass, [0, 1.52, 0], [0, 0, 0]);
    blade(
      [
        [-0.58, 0.28, 0.1],
        [0.08, 0.93, 0.04],
        [0.21, 1.63, 0],
      ],
      0.14,
      ivory,
    );
  } else if (style === 'consecrated-ground') {
    lathe(
      [
        [0.9, 0],
        [0.83, 0.2],
        [0.68, 0.25],
        [0.62, 0.45],
        [0.48, 0.48],
      ],
      '#cdb98a',
    );
    for (const axis of [0, Math.PI / 2])
      for (const side of [-1, 1]) {
        const arch = [
          [0.62 * side, 0.4],
          [0.6 * side, 1.32],
          [0.5 * side, 1.78],
          [0.23 * side, 2.03],
          [0, 2.24],
        ].map(([x, y]) => [x * Math.cos(axis), y, x * Math.sin(axis)]);
        pipe(arch, 0.12, ivory);
        pipe(
          arch.map(([x, y, z]) => [x * 0.84, y - 0.09, z * 0.84]),
          0.025,
          brass,
        );
      }
    add(new IcosahedronGeometry(0.27, 1), '#ffe9ad', [0, 1.34, 0], [0.68, 1.7, 0.68]);
    // A nimbus over the lancet and a small cross finial: reverence before ornament.
    hoop(0.5, 0.035, '#ffe9ad', [0, 2.62, 0], [Math.PI / 2, 0, 0]);
    hoop(0.42, 0.02, brass, [0, 2.62, 0], [Math.PI / 2, 0, 0]);
    add(new IcosahedronGeometry(0.1, 0), '#fff6d0', [0, 2.34, 0], [0.55, 2.4, 0.55]);
    add(new IcosahedronGeometry(0.1, 0), '#fff6d0', [0, 2.42, 0], [1.6, 0.5, 0.55]);
    hoop(0.74, 0.046, brass, [0, 0.62, 0], [Math.PI / 2, 0, 0]);
    const jewels = variation ? ['#ffd47a', '#f0a8a0'] : ['#ffcf66', '#fff0b8'];
    for (let i = 0; i < 8; i++) {
      const angle = (TAU * i) / 8,
        x = 0.35 * Math.cos(angle),
        y = 0.35 * Math.sin(angle) + 1.44;
      add(new IcosahedronGeometry(0.21, 0), jewels[i % 2], [x, y, 0.02], [0.76, 1.04, 0.27], [0, 0, angle]);
    }
    lathe(
      [
        [0.18, 0.42],
        [0.15, 0.7],
        [0.26, 0.71],
        [0.44, 0.84],
        [0.46, 0.96],
        [0.39, 0.98],
        [0.25, 0.87],
        [0.14, 0.84],
      ],
      variation ? brass : copper,
      [0, 0, 0.04],
    );
  } else {
    // Weathered meteor remnants with a mineral vein exposed through each break.
    for (let i = 0; i < 6; i++) {
      const a = i * 2.399 + variation,
        r = i ? 0.67 : 0,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      const h = i ? 0.12 + 0.2 * ((i + variation) % 4) : 1.42;
      const w = i ? 0.24 + 0.17 * (i % 2) : 0.64;
      add(
        new IcosahedronGeometry(1, 0),
        i % 2 ? '#9589a6' : '#766d89',
        [x, h, z],
        [w, w * (i ? 1 : 1.32), w * 0.81],
        [0.44, a, 0.26],
      );
      add(
        new IcosahedronGeometry(1, 0),
        '#d3a9e8',
        [x - 0.08, h + 0.12, z + 0.08],
        [w * 0.55, w * 0.88, w * 0.6],
        [0.4, a + 0.33, 0.23],
      );
    }
    for (let i = 0; i < 5; i++) {
      const a = (TAU * i) / 5,
        ca = Math.cos(a),
        sa = Math.sin(a);
      blade(
        [
          [ca * 0.26, 0.89, sa * 0.26],
          [ca * 0.65, 1.42, sa * 0.65],
          [ca * 0.46, 1.86, sa * 0.46],
        ],
        0.15,
        '#d4b3ef',
        a,
      );
    }
    hoop(0.89, 0.04, '#b4a4db', [0, 1.42, 0], [1.06, 0.24, 0.52]);
    hoop(0.92, 0.018, brass, [0, 1.42, 0], [1.42, 0.38, -0.46]);
  }
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  merged.computeBoundingSphere();
  return merged;
}

export function ensureTerrainPaint(v, style) {
  const key = 'terrainAccent:' + style;
  if (!v.mat[key]) {
    v.mat[key] = new MeshStandardMaterial({
      color: FIELD_PALETTES[style][1],
      emissive: FIELD_PALETTES[style][2],
      emissiveIntensity: 0.47,
      roughness: 0.32,
      metalness: 0.38,
    });
    v.resources.push(v.mat[key]);
  }
  return key;
}

// Clip a patch to the perpendicular bisector between two seeds. A jittered
// seed bed produces irregular clods with joins that match from edge to edge.
function clipSoilCell(vertices, keep, other) {
  if (!vertices.length) return [];
  const out = [],
    dx = other[0] - keep[0],
    dz = other[1] - keep[1];
  const threshold = (other[0] ** 2 + other[1] ** 2 - keep[0] ** 2 - keep[1] ** 2) / 2;
  const side = (p) => p[0] * dx + p[1] * dz - threshold;
  let prior = vertices.at(-1),
    from = side(prior);
  for (const point of vertices) {
    const to = side(point);
    if (from > 0 !== to > 0) {
      const t = from / (from - to);
      out.push([prior[0] + t * (point[0] - prior[0]), prior[1] + t * (point[1] - prior[1])]);
    }
    if (to <= 0) out.push(point);
    prior = point;
    from = to;
  }
  return out;
}

function soilGeometry(spec) {
  const jitter = (i) => {
    const x = Math.sin(i * 17.47 + 0.47) * 4133.17;
    return x - Math.floor(x) - 0.5;
  };
  const seeds = [];
  for (let z = -3; z <= 3; z++)
    for (let x = -3; x <= 3; x++) {
      const i = x + 3 + (z + 3) * 7;
      const seed = [(x + 0.76 * jitter(i * 3)) / 3.4, (z + 0.76 * jitter(i * 9 + 2)) / 3.4];
      if (Math.hypot(...seed) < 1.08) seeds.push(seed);
    }
  const outline = Array.from({ length: 60 }, (_, i) => {
    const a = (i * TAU) / 60,
      r = 0.976 + 0.016 * Math.sin(a * 7 + 0.5) + 0.007 * Math.cos(a * 13);
    return [r * Math.cos(a), r * Math.sin(a)];
  });
  const positions = [],
    colors = [],
    swatch = new Color();
  const palette = ['#5e563e', '#5a523b', '#655b40', '#575139', '#676048', '#69654a', '#526347'];
  function vertex(p, offset) {
    return [p[0] * spec.radius, spec.height * (1 - Math.hypot(...p)) + offset, p[1] * spec.radius];
  }
  function face(a, b, c, tone, intensity) {
    positions.push(...a, ...b, ...c);
    swatch.set(tone).multiplyScalar(intensity);
    for (let i = 0; i < 3; i++) colors.push(swatch.r, swatch.g, swatch.b);
  }
  for (const [index, seed] of seeds.entries()) {
    let polygon = outline;
    for (const other of seeds) if (other !== seed) polygon = clipSoilCell(polygon, seed, other);
    if (polygon.length < 3) continue;
    const center = [0, 0];
    for (const p of polygon) {
      center[0] += p[0] / polygon.length;
      center[1] += p[1] / polygon.length;
    }
    const top = vertex(center, 0.016);
    const ring = polygon.map((p) => [
      center[0] + (p[0] - center[0]) * 0.925,
      center[1] + (p[1] - center[1]) * 0.925,
    ]);
    for (let j = 0; j < ring.length; j++) {
      const k = (j + 1) % ring.length;
      const a = vertex(ring[j], 0.004),
        b = vertex(ring[k], 0.004),
        c = vertex(polygon[j], -0.024),
        d = vertex(polygon[k], -0.024);
      face(top, b, a, palette[index % palette.length], 0.95 + jitter(index + j) * 0.13);
      face(a, b, d, '#584a35', 0.88);
      face(a, d, c, '#514633', 0.86);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

// Each wedge has raised bevels and an inset face. Their walking surface follows
// the same height cone as the movement probe; narrow seams expose the floor.
function terraceGeometry(spec) {
  const wind = spec.element === 'wind';
  const positions = [],
    colors = [];
  const palette = wind
    ? ['#263e43', '#30494b', '#435d5c', '#526867', '#73908b']
    : ['#3d4935', '#51563a', '#575c45', '#495237', '#64724e'];
  const swatch = new Color();
  function point(r, a, y = 0) {
    return [Math.cos(a) * r * spec.radius, (1 - r) * spec.height + y, Math.sin(a) * r * spec.radius];
  }
  function face(a, b, c, color) {
    positions.push(...a, ...b, ...c);
    swatch.set(color);
    for (let i = 0; i < 3; i++) colors.push(swatch.r, swatch.g, swatch.b);
  }
  const layers = wind ? 7 : 6;
  for (let j = 0; j < layers; j++) {
    const sectors = wind ? 10 + j * 2 : 7 + j * 2;
    for (let i = 0; i < sectors; i++) {
      const radius = (j + 0.24) / layers,
        outer = (j + 0.99) / layers;
      const bearing = ((i + (j % 2) * 0.51) * TAU) / sectors;
      const drift = wind ? 0.14 : 0.062 * Math.sin(i * 2 + j);
      const innerA = bearing + 0.019,
        innerB = bearing + TAU / sectors - 0.019;
      const outerA = innerA + drift,
        outerB = innerB + drift;
      const top = [point(radius, innerA), point(radius, innerB), point(outer, outerB), point(outer, outerA)];
      const rim = [
        point(radius - 0.012, innerA - 0.009, -0.026),
        point(radius - 0.012, innerB + 0.009, -0.026),
        point(outer + 0.003, outerB + 0.008, -0.026),
        point(outer + 0.003, outerA - 0.008, -0.026),
      ];
      const tone = palette[(i * 7 + j * 11) % palette.length];
      face(top[0], top[2], top[1], tone);
      face(top[0], top[3], top[2], tone);
      for (let side = 0; side < 4; side++) {
        const next = (side + 1) % 4;
        const trim = wind && side === 0 && (i + j) % 3 === 0 ? '#ad8862' : palette[(i + j + 2) % palette.length];
        face(rim[side], top[next], top[side], trim);
        face(rim[side], rim[next], top[next], trim);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function buildExpandedTerrain(v, g, data, spec, ridges) {
  const material = 'expedition-sculpture';
  if (!v.mat[material]) {
    v.mat[material] = new MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.5,
      metalness: 0.22,
      side: DoubleSide,
    });
    v.resources.push(v.mat[material]);
  }
  const accent = ensureTerrainPaint(v, spec.style);
  if (spec.height) {
    const key = 'walkable-terrace:' + spec.style;
    if (!v.geo[key]) {
      v.geo[key] = spec.element === 'nature' ? soilGeometry(spec) : terraceGeometry(spec);
      v.resources.push(v.geo[key]);
    }
    let surfaceMaterial = material;
    if (spec.element === 'nature') {
      surfaceMaterial = 'primeval-loam';
      if (!v.mat[surfaceMaterial]) {
        const soil = new MeshStandardMaterial({
          vertexColors: true,
          side: DoubleSide,
          roughness: 1,
          metalness: 0,
        });
        soil.onBeforeCompile = (shader) => {
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vLoam;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoam=position;');
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vLoam;')
            .replace(
              '#include <color_fragment>',
              `#include <color_fragment>
              float strata=sin(vLoam.x*12. + sin(vLoam.z*9.)*.8) * sin(vLoam.z*17. + vLoam.x*3.);
              float grain=fract(sin(dot(floor(vLoam.xz*109.),vec2(18.71,43.05)))*4271.);
              diffuseColor.rgb*=.8+.15*strata+.32*grain;
              diffuseColor.rgb=mix(diffuseColor.rgb, vec3(.08,.145,.036),smoothstep(.23,.82,strata)*.59);`,
            );
        };
        v.mat[surfaceMaterial] = soil;
        v.resources.push(soil);
      }
    }
    const surface = v.mesh(key, surfaceMaterial, g);
    surface.name = key;
    surface.rotation.y = Math.atan2(data.direction[0], data.direction[2]);
    if (spec.element === 'wind') {
      const gusts = new Group();
      g.add(gusts);
      gusts.rotation.y = surface.rotation.y;
      for (let i = 0; i < 12; i++) {
        const phase = (i * 0.617) % 1,
          x = ((i % 3) - 1) * 0.89,
          span = spec.radius * 1.54;
        const z = (phase - 0.5) * span;
        const carrier = new Group();
        gusts.add(carrier);
        carrier.position.set(x, spec.height * (1 - Math.hypot(x, z) / spec.radius) + 0.18, z);
        v.mesh('shard', accent, carrier, 0, 0, 0, 0.038, 0.026, 0.29);
        carrier.userData.worldshapeMotion = {
          type: 'spillway',
          phase,
          x,
          span,
          height: spec.height,
          radius: spec.radius,
        };
      }
    }
  }
  if (spec.domain) addDomainDeck(v,g,data,spec,accent);
  if (spec.apparitions) {
    const [dx,,dz] = data.direction;
    ridges = spec.apparitions.map(([side,fore,r]) => [dz*side+dx*fore,-dx*side+dz*fore,r]);
  }
  ridges.forEach(([x, z, r], i) => {
    const key = 'expedition:' + spec.style + ':' + i;
    if (!v.geo[key]) {
      v.geo[key] = sculpture(spec.style, i);
      v.resources.push(v.geo[key]);
    }
    const h = spec.height * Math.max(0, 1 - Math.hypot(x, z) / spec.radius);
    const node = v.mesh(key, material, g, x, h, z, r, 1, r);
    node.name = key;
    node.rotation.y = Math.atan2(data.direction[0], data.direction[2]) + i * 0.51;
    node.userData.worldshapeMotion = { type: 'uplift', phase: i * 0.04, style: spec.style, yaw: node.rotation.y };
  });
  if (spec.style === 'jetstream-province') buildProvinceAir(v, g, data, spec, ridges);
  if (spec.element === 'nature') {
    // Veins follow the walkable cone from each actual trunk to exposed soil.
    const rootBed = new Group();
    const angle = Math.atan2(data.direction[0], data.direction[2]);
    rootBed.rotation.y = angle;
    g.add(rootBed);
    for (const [index, [x, z]] of spec.ridges.entries()) {
      const key = 'surface-roots:' + index;
      if (!v.geo[key]) {
        const branches = [];
        for (let k = 0; k < 7; k++) {
          const a = (k * TAU) / 7 + index * 0.7,
            extent = 1.2 + (k % 3) * 0.35,
            path = [];
          for (let j = 0; j <= 8; j++) {
            const t = j / 8,
              side = 0.23 * Math.sin(t * 6 + k) * t;
            const px = x + Math.cos(a) * extent * t - Math.sin(a) * side,
              pz = z + Math.sin(a) * extent * t + Math.cos(a) * side;
            if (Math.hypot(px, pz) > spec.radius * 0.94) break;
            path.push(new Vector3(px, spec.height * (1 - Math.hypot(px, pz) / spec.radius) + 0.037, pz));
          }
          if (path.length > 1) branches.push(new TubeGeometry(new CatmullRomCurve3(path), 12, 0.062, 5, false));
        }
        v.geo[key] = mergeGeometries(branches);
        for (const b of branches) b.dispose();
        v.resources.push(v.geo[key]);
      }
      // Cached in the field's local frame. Orientation varies by cast.
      const model = v.mesh(key, 'strata', rootBed);
      model.name = key;
    }
  }
  if (spec.element === 'poison') {
    // The infectious core is readable at ground level before it reaches a host.
    for (let i = 0; i < 10; i++) {
      const a = i * 2.399,
        d = 0.51 + 0.12 * (i % 5),
        x = Math.cos(a) * d,
        z = Math.sin(a) * d,
        h = 0.12 + 0.055 * (i % 3);
      v.mesh('shard', 'bronze', g, x, h * 0.51, z, 0.055, h, 0.055);
      v.mesh('shard', accent, g, x, h, z, 0.14 + 0.035 * (i % 3), 0.053, 0.15);
    }
  }
  if (spec.element === 'light') {
    const lane = new Group();
    g.add(lane);
    lane.name = 'solar-sweep';
    lane.rotation.y = Math.atan2(data.direction[0], data.direction[2]);
    lane.userData.worldshapeMotion = { type: 'meridian', direction: data.direction };
    for (const side of [-1, 1]) {
      v.mesh('box', accent, lane, 0.48 * side, 0.075, 0, 0.045, 0.023, spec.radius * 1.88);
      for (let i = -3; i <= 3; i++) v.mesh('box', accent, lane, 0.38 * side, 0.08, i, 0.18, 0.04, 0.036);
    }
  }
}

export function fieldLines(slug, ribbon) {
  if (domainLines(slug,ribbon)) return true;
  // Wind corridors, interference wavefronts, tributary roots, mycelial
  // spokes, dial graduations, quatrefoil paving and a jagged sky-fault.
  const sample = (count, fn) => Array.from({ length: count }, (_, i) => fn(i / (count - 1)));
  if (slug === 'jetstream-province') {
    for (let k = -2; k <= 2; k++)
      ribbon(
        sample(32, (t) => [k * 0.18 + 0.072 * Math.sin(t * 7 + k * 0.4), (t - 0.5) * 1.56]),
        0.018,
      );
  } else if (slug === 'resonant-amphitheater') {
    for (let k = 0; k < 4; k++)
      for (let j = 0; j < 3; j++)
        ribbon(
          sample(21, (t) => {
            const a = (j * TAU) / 3 + (t - 0.5) * 1.68,
              r = 0.44 + k * 0.13;
            return [r * Math.cos(a), r * Math.sin(a)];
          }),
          0.016,
        );
  } else if (slug === 'primeval-reclamation' || slug === 'blight-territory') {
    const blight = slug === 'blight-territory';
    for (let k = 0; k < (blight ? 9 : 6); k++) {
      const a = (k * TAU) / (blight ? 9 : 6);
      const path = (t) => {
        const b = a + (blight ? 0.18 * Math.sin(t * 12 + k) : t * 0.8);
        return [(t * 0.78 + 0.07) * Math.cos(b), (t * 0.78 + 0.07) * Math.sin(b)];
      };
      ribbon(sample(17, path), blight ? 0.012 : 0.024);
      for (const side of [-1, 1]) {
        const [x, z] = path(0.47);
        ribbon(
          sample(7, (t) => [x + t * 0.24 * Math.cos(a + side * 0.82), z + t * 0.24 * Math.sin(a + side * 0.82)]),
          0.014,
        );
      }
    }
  } else if (slug === 'solar-meridian') {
    for (let k = 0; k < 24; k++) {
      const a = (TAU * k) / 24;
      ribbon(
        sample(3, (t) => {
          const r = 0.82 - (k % 3 ? 0.09 : 0.24) * t;
          return [r * Math.cos(a), r * Math.sin(a)];
        }),
        0.011,
      );
    }
  } else if (slug === 'consecrated-ground') {
    for (const layer of [0.56, 0.82])
      ribbon(
        sample(125, (t) => {
          const a = t * TAU,
            r = layer * (0.82 + 0.18 * Math.cos(4 * a));
          return [r * Math.cos(a), r * Math.sin(a)];
        }),
        0.018,
      );
  } else if (slug === 'celestial-fracture') {
    for (let k = -1; k <= 1; k++)
      ribbon(
        sample(32, (t) => [k * 0.13 + Math.sin(t * 30) * 0.05 + (Math.floor(t * 8) % 2) * 0.06, (t - 0.5) * 1.67]),
        0.016,
      );
    for (let j = 0; j < 7; j++)
      ribbon(
        sample(9, (t) => [(j % 2 ? 1 : -1) * t * 0.38, -0.59 + j * 0.19 + t * 0.17 + 0.02 * Math.sin(8 * t)]),
        0.012,
      );
  } else return false;
  return true;
}
