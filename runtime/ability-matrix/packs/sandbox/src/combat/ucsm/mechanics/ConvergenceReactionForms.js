import { WAVE_FORMS, WAVE_PALETTES } from './ConvergenceWaveForms.js';
import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Vector3
} from 'three';
import { poolGeometry, poolMaterial } from './ConvergenceCounterStanceVfx.js';

const TAU = Math.PI * 2;
const point = (x, y, z) => new Vector3(x, y, z);
const polar = (a, r, h) => point(Math.sin(a) * r, h, Math.cos(a) * r);

/** A tapered polygonal cross-section swept along each authored reaction path.
 * The cross-section's two radii distinguish thin flame vanes, ice needles,
 * round discharge filaments and broad plates. All paths share one draw. */
function reactionGeometry(author) {
  const positions = [],
    colors = [],
    uvs = [],
    indices = [];
  const tangent = new Vector3(),
    normal = new Vector3(),
    binormal = new Vector3(),
    vertex = new Vector3();
  const up = point(0, 1, 0),
    east = point(1, 0, 0);
  function sweep(steps, sides, path, section, shades) {
    const base = positions.length / 3;
    const centers = Array.from({ length: steps + 1 }, (_, i) => path(i / steps));
    const low = new Color(shades[0]),
      high = new Color(shades[1]),
      shade = new Color();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        [width, depth] = section(t);
      tangent.subVectors(centers[Math.min(i + 1, steps)], centers[Math.max(i - 1, 0)]).normalize();
      normal.crossVectors(tangent, Math.abs(tangent.y) < 0.94 ? up : east).normalize();
      binormal.crossVectors(tangent, normal);
      for (let j = 0; j < sides; j++) {
        const a = (TAU * j) / sides;
        vertex
          .copy(centers[i])
          .addScaledVector(normal, Math.cos(a) * width)
          .addScaledVector(binormal, Math.sin(a) * depth);
        positions.push(vertex.x, vertex.y, vertex.z);
        shade.copy(low).lerp(high, 0.7 * t + 0.3 * (0.5 + 0.5 * Math.cos(a)));
        colors.push(shade.r, shade.g, shade.b);
        uvs.push(t, j / sides);
        if (i < steps) {
          const left = base + i * sides + j,
            right = base + i * sides + ((j + 1) % sides);
          indices.push(left, right, left + sides, right, right + sides, left + sides);
        }
      }
    }
  }
  author(sweep);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

function fire(sweep) {
  // Six flame sheets screw upward towards the narrow furnace chimney.
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6;
    sweep(
      26,
      5,
      (t) =>
        polar(
          a + t * (1.75 + 0.18 * Math.sin(i)),
          0.25 + 0.93 * Math.sin(Math.PI * t) - 0.06 * t,
          0.38 + t * (2.5 + 0.38 * Math.cos(i * 2))
        ),
      (t) => [0.018 + 0.21 * Math.sin(Math.PI * t) ** 0.8, 0.012 + 0.055 * (1 - t)],
      ['#d43a13', '#ffc76b']
    );
  }
}
function frost(sweep) {
  // Fern crystals grow in pairs from the six crown spires; every daughter
  // branch grows toward the tip instead of radiating as another ring.
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6,
      x = Math.sin(a) * 3,
      z = Math.cos(a) * 3;
    for (const side of [-1, 1]) {
      const limb = (t) =>
        point(x + side * Math.cos(a) * t * 0.78, 0.62 + t * 1.26, z - side * Math.sin(a) * t * 0.78);
      sweep(8, 4, limb, (t) => [0.089 * (1 - t) + 0.008, 0.068 * (1 - t) + 0.003], ['#295570', '#b3edf2']);
      for (let j = 1; j <= 4; j++) {
        const start = limb(j / 6);
        sweep(
          3,
          4,
          (t) =>
            point(
              start.x + side * Math.cos(a) * t * 0.17,
              start.y + t * (0.39 - j * 0.035),
              start.z - side * Math.sin(a) * t * 0.17
            ),
          (t) => [0.049 * (1 - t) + 0.003, 0.031 * (1 - t) + 0.002],
          ['#4291b2', '#dcf7f3']
        );
      }
    }
  }
}
function storm(sweep) {
  for (let k = 0; k < 5; k++) {
    const a = (k * TAU) / 5,
      points = Array.from({ length: 13 }, (_, i) => {
        const t = i / 12,
          r = t * 2.65;
        return polar(
          a + Math.sin(i * 4.3 + k) * 0.19 * Math.sin(t * Math.PI),
          r,
          2.38 * (1 - t) +
            Math.sin(t * Math.PI) * 0.36 +
            Math.sin(i * 15 + k) * 0.21 * Math.sin(t * Math.PI) +
            0.1
        );
      });
    sweep(
      12,
      4,
      (t) => points[Math.round(t * 12)],
      (t) => [0.034 - 0.022 * t, 0.033 - 0.021 * t],
      ['#d6e9ff', '#835ccb']
    );
    const branch = points[6];
    sweep(
      8,
      4,
      (t) =>
        point(
          branch.x + Math.sin(a + 0.52) * 1.24 * t,
          branch.y * (1 - t) + 0.12 + 0.12 * Math.sin(t * Math.PI * 6),
          branch.z + Math.cos(a + 0.52) * 1.24 * t
        ),
      (t) => [0.023 - 0.018 * t, 0.023 - 0.018 * t],
      ['#cac3ff', '#48649e']
    );
  }
}
function water(sweep) {
  // Fine foam is a broken lip, leaving open windows into the dark wave.
  for (let j = 0; j < 3; j++) {
    const z = -0.68 + 2.25 * j,
      height = 0.77 + 0.16 * j;
    for (let k = 0; k < 6; k++) {
      const side = k % 2 ? 1 : -1;
      sweep(
        18,
        5,
        (t) =>
          point(
            side * (0.28 + 0.11 * k) + Math.sin(t * 3.4 + k) * 0.15,
            0.24 + Math.sin(t * Math.PI * 0.94) * (height + 0.1 * k),
            z - 0.63 + t * (1.45 + 0.1 * k)
          ),
        (t) => [0.015 + 0.039 * Math.sin(t * Math.PI), 0.008 + 0.017 * Math.sin(t * Math.PI)],
        ['#107c82', '#c3ede2']
      );
    }
  }
}
// Keep the aim point ankle-high and reserve the tall basalt for the far
// eruption. Solid rock, strata and luminous seams share the same profile.
export function faultHeight(station) {
  return station === 0 ? .27 : station < 0 ? .51 : 1.08;
}

function earth(sweep) {
  // Exposed fault surfaces run across the front of three heaved columns.
  for (let i = -1; i <= 1; i++) {
    const z = i * 2.5;
    for (let k = 0; k < 4; k++) {
      const h = 0.28 + k * 0.27,
        a = k * 0.73 + i;
      sweep(
        22,
        4,
        (t) => {
          const angle = a + t * 4.5,
            r = 0.52 - k * 0.026 + 0.035 * Math.sin(angle * 3);
          return point(
            Math.sin(angle) * r + 0.09 * h,
            faultHeight(i) * (h + 0.065 * Math.sin(angle * 3) + 0.22 * t),
            z + Math.cos(angle) * r
          );
        },
        (t) => [0.009 + 0.028 * Math.sin(Math.PI * t), 0.01 + 0.015 * Math.sin(Math.PI * t)],
        k % 2 ? ['#4f362b', '#c97f4d'] : ['#6d5c49', '#d9c39a']
      );
    }
  }
}
function crystal(sweep) {
  // A prism splits one incident ray into three diverging spectral paths.
  for (const [a, shade] of [
    [-0.48, '#4abfa7'],
    [0, '#aa77d6'],
    [0.48, '#df954d']
  ]) {
    for (let j = -1; j <= 1; j++)
      sweep(
        24,
        5,
        (t) => {
          const r = 0.14 + t * 5.68,
            off = j * 0.15 * Math.sin(t * Math.PI * 0.9);
          return point(
            Math.sin(a) * r + Math.cos(a) * off,
            0.9 + 0.12 * j + 0.08 * Math.sin(t * TAU + j),
            Math.cos(a) * r - Math.sin(a) * off
          );
        },
        (t) => [0.015 + 0.041 * Math.sin(Math.PI * t), 0.012 + 0.017 * Math.sin(Math.PI * t)],
        ['#f1e4df', shade]
      );
  }
}

const FORMS = {
  ...Object.fromEntries(Object.entries(WAVE_FORMS).map(([key,fn])=>[key,[fn,0.42,0.29]])),
  fire: [fire, 0.26, 0.31],
  frost: [frost, 0.29, 0.21],
  storm: [storm, 0.34, 0.24],
  water: [water, 0.2, 0.16],
  earth: [earth, 0.22, 0.68],
  crystal: [crystal, 0.38, 0.19]
};

export function addReactionForm(v, root, p) {
  const [author, metalness, roughness] = FORMS[p.element];
  const key = 'reaction-form:' + p.element;
  const geometry = poolGeometry(v, key, () => reactionGeometry(author));
  const material = poolMaterial(
    v,
    key,
    () =>
      new MeshStandardMaterial({
        vertexColors: true,
        metalness,
        roughness,
        side: DoubleSide,
        emissive: { fire: 0x611502, storm: 0x35336a, water: 0x072d32 }[p.element] ?? 0x07090b
      })
  );
  const mesh = v.mesh(geometry, material, root);
  mesh.name = key;
  return mesh;
}

// Anticipation describes how the reaction will move within the ingredient
// circle. Directional marks remain locked to aim throughout the charge.
export function addReactionCharge(v, root, p) {
  const colors = WAVE_PALETTES[p.element] ?? {
    fire: ['#903b27', '#ffc77e'],
    frost: ['#326286', '#b8eaf6'],
    storm: ['#635596', '#c8c2f1'],
    water: ['#176b75', '#99dcce'],
    earth: ['#78533b', '#d5ae78'],
    crystal: ['#6c5897', '#d8bdeb']
  }[p.element];
  const key = 'reaction-charge:' + p.element;
  const geo = poolGeometry(v, key, () =>
    reactionGeometry((sweep) => {
      const stroke = (count, path, width = 0.055) =>
        sweep(count, 4, path, (t) => [width * (0.2 + 0.8 * Math.sin(Math.PI * t)), 0.018], colors);
      if (WAVE_FORMS[p.element]) {
        let index=0;
        WAVE_FORMS[p.element]((n,sides,path)=>{
          if(index++%3) return;
          stroke(20,t=>{const q=path(t);q.y=0.1+0.04*q.y;return q},0.065);
        });
      } else if (p.element === 'fire') {
        for (let i = 0; i < 5; i++)
          stroke(20, (t) => polar((i * TAU) / 5 + t * 1.75, 2.75 - 2.25 * t, 0.1 + t * 0.45));
      } else if (p.element === 'frost') {
        for (let i = 0; i < 6; i++) {
          const a = (i * TAU) / 6;
          stroke(9, (t) => polar(a, 0.38 + 2.62 * t, 0.12 + t * 0.13));
          for (const side of [-1, 1]) stroke(5, (t) => polar(a + side * t * 0.12, 2.1 + 0.5 * t, 0.14));
        }
      } else if (p.element === 'water') {
        for (let i = 0; i < 5; i++)
          for (const side of [-1, 1]) {
            stroke(7, (t) => point(side * (1 - t) * 0.75, 0.12, -1.6 + i * 1.56 + t * 0.61), 0.069);
          }
      } else if (p.element === 'earth') {
        for (let i = -1; i <= 1; i++)
          for (const side of [-1, 1]) {
            stroke(
              10,
              (t) =>
                point(
                  side * (0.16 + t * 0.76),
                  0.1,
                  2.5 * i + 0.52 * Math.sin(Math.PI * t) + 0.08 * Math.sin(19 * t)
                ),
              0.074
            );
          }
      } else if (p.element === 'crystal') {
        for (const a of [-0.48, 0, 0.48])
          for (const side of [-1, 1])
            stroke(12, (t) => {
              const r = 0.3 + 5.4 * t,
                off = side * 0.17 * Math.sin(Math.PI * t);
              return point(r * Math.sin(a) + off * Math.cos(a), 0.14, r * Math.cos(a) - off * Math.sin(a));
            });
      } else {
        for (let i = 0; i < 5; i++)
          stroke(
            15,
            (t) => polar((i * TAU) / 5 + 0.1 * Math.sin(25 * t), 2.85 - 2.55 * t, 0.11 + 0.46 * t),
            0.045
          );
      }
    })
  );
  const mat = poolMaterial(
    v,
    'convergence-charge-filaments',
    () =>
      new MeshBasicMaterial({
        vertexColors: true,
        depthWrite: false,
        depthTest: false,
        transparent: true,
        opacity: 0.84,
        side: DoubleSide
      })
  );
  const mesh = v.mesh(geo, mat, root);
  mesh.name = key;
  return mesh;
}

/** Paired basalt lips expose a shared fault plane. Quartz and iron seams run
 * obliquely through both sides. The tops shear apart along opposite slopes. */
export function addFaultOutcrop(v, root, station) {
  const faceMaterial = poolMaterial(
    v,
    'convergence-fault-rock',
    () =>
      new MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.84,
        metalness: 0.12,
        flatShading: true,
        side: DoubleSide
      })
  );
  return [-1, 1].map((side) => {
    const geometry = poolGeometry(v, 'convergence-fault-lip:' + station + ':' + side, () => {
      const perimeter = [
        [0, -0.56],
        [0.39, -0.46],
        [0.64, -0.1],
        [0.55, 0.29],
        [0.23, 0.55],
        [0, 0.45]
      ];
      const levels = [0, 0.19, 0.23, 0.41, 0.48, 0.51, 0.7, 0.74, 0.88, 1];
      const xyz = [],
        rgb = [];
      function corner(j, l) {
        const [x, z] = perimeter[j],
          t = levels[l],
          width = 1 - 0.27 * t;
        const offset = 0.1 * Math.sin(l * 0.84 + station) * t;
        const fracture = 0.035 + 0.12 * t + 0.05 * Math.sin(t * 7 + z * 3);
        const slope = 0.27 * z + 0.12 * x + 0.13 * Math.cos(j * 1.9 + station) * t * t;
        return [
          side * (fracture + width * x) + 0.17 * t + offset,
          t * (1.88 + slope) - 0.11 + x * 0.13,
          z * width + t * 0.14
        ];
      }
      function triangle(a, b, c, color) {
        xyz.push(...a, ...b, ...c);
        const shade = new Color(color);
        for (let i = 0; i < 3; i++) rgb.push(shade.r, shade.g, shade.b);
      }
      for (let l = 0; l < levels.length - 1; l++)
        for (let j = 0; j < perimeter.length; j++) {
          const k = (j + 1) % perimeter.length;
          const a = corner(j, l),
            b = corner(k, l),
            c = corner(k, l + 1),
            d = corner(j, l + 1);
          const seam = l === 1 || l === 4 || l === 6,
            splitFace = k === 0;
          const palette = seam
            ? ['#b79a75', '#a77c55', '#d9bd90']
            : splitFace
              ? ['#905e40', '#a67e57', '#866d58']
              : ['#55515b', '#625b61', '#706861'];
          const color = palette[(j + l + station + 3) % 3];
          if (side > 0) {
            triangle(a, d, c, color);
            triangle(a, c, b, color);
          } else {
            triangle(a, c, d, color);
            triangle(a, b, c, color);
          }
        }
      const top = levels.length - 1,
        peak = [side * 0.24 + 0.21, 1.94 + 0.09 * station, 0.08];
      for (let j = 0; j < perimeter.length; j++) {
        const a = corner(j, top),
          b = corner((j + 1) % perimeter.length, top);
        triangle(a, side > 0 ? peak : b, side > 0 ? b : peak, j % 2 ? '#8f8174' : '#a19790');
      }
      const geo = new BufferGeometry();
      geo.setAttribute('position', new Float32BufferAttribute(xyz, 3));
      geo.setAttribute('color', new Float32BufferAttribute(rgb, 3));
      geo.computeVertexNormals();
      return geo;
    });
    const mesh = v.mesh(
      geometry,
      faceMaterial,
      root,
      side * (station === 0 ? .42 : .028),
      0.06,
      station * 2.5,
      station === 0 ? .72 : .93,
      faultHeight(station),
      1.05
    );
    mesh.rotation.y = station * 0.51 - 0.42;
    mesh.rotation.z = side * 0.075;
    return mesh;
  });
}
