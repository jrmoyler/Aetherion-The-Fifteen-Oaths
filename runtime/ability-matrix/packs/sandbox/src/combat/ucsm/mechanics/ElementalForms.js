import {
  InstancedBufferGeometry,
  InstancedBufferAttribute,
  Float32BufferAttribute,
  Vector3
} from 'three';

// Cross sections are a raised ridge with two bevels and a narrow back. Every
// stroke of a form is baked into one indexed mesh, including its accent metal.
const TAU = 2 * Math.PI;
const wave = Math.sin;
const cos = Math.cos;
const point = (angle, x, y = x, z = 0) => [cos(angle) * x, wave(angle) * y, z];

const FORMS = {
  fire(s) {
    for (let i = -2; i <= 2; i++)
      s.curve(
        (t) => [
          i * (0.22 + 0.09 * t) + 0.19 * wave(5 * t + i) * t,
          -0.8 + (1.91 - 0.18 * Math.abs(i)) * t,
          0.18 * cos(i + t * 4)
        ],
        0.22,
        i === 0
      );
  },
  frost(s) {
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6;
      s.line([[0, 0, 0], point(a, 1)], 0.073, true);
      for (const d of [-1, 1])
        for (const r of [0.42, 0.68]) {
          const [x, y] = point(a, r);
          s.line(
            [
              [x, y, 0],
              [x + 0.28 * cos(a + d * 0.74), y + 0.28 * wave(a + d * 0.74), 0.05]
            ],
            0.058
          );
        }
    }
  },
  storm(s) {
    s.line(
      [
        [-0.4, 1, 0.1],
        [0.32, 0.44, 0],
        [-0.08, 0.26, 0.08],
        [0.49, -0.06, 0],
        [0.16, -0.13, 0.06],
        [0.6, -0.96, 0]
      ],
      0.19,
      true
    );
    s.line(
      [
        [0.21, 0.42, 0],
        [-0.43, 0.36, 0],
        [-0.39, 0.09, 0.06],
        [-0.86, -0.18, 0]
      ],
      0.073
    );
    s.line(
      [
        [0.44, -0.07, 0],
        [0.78, 0.04, 0.06],
        [0.92, -0.3, 0]
      ],
      0.067
    );
  },
  water(s) {
    for (let i = 0; i < 3; i++)
      s.curve(
        (t) => {
          const a = -2.55 + 5.5 * t,
            r = (0.99 - 0.7 * t) * (1 - 0.14 * i);
          return [r * cos(a) + 0.1 * i, r * wave(a) - 0.13 * i, 0.18 * i + 0.08 * wave(4 * t)];
        },
        0.22 - i * 0.042,
        i === 0
      );
  },
  earth(s) {
    for (let i = 0; i < 4; i++) {
      const y = -0.67 + i * 0.28,
        w = 1 - i * 0.16;
      s.line(
        [
          [-w, y - 0.12, 0.05],
          [-0.48 * w, y + 0.12, -0.08],
          [-0.2 * w, y + 0.07, 0.24],
          [0.25 * w, y + 0.38, 0.05],
          [0.49 * w, y + 0.23, 0.14],
          [w, y + 0.28, -0.13]
        ],
        0.145,
        i === 3
      );
    }
  },
  crystal(s) {
    for (const [x, y, h, b] of [
      [0, -0.76, 1.82, 0],
      [-0.18, -0.69, 1.26, -0.48],
      [0.23, -0.69, 1.39, 0.53]
    ]) {
      const tip = [x + b, y + h, 0],
        foot = [x, y, 0];
      for (const d of [-1, 1])
        s.line([foot, [x + b * 0.65 + d * 0.19, y + h * 0.72, 0.08], tip], 0.082, d === 1);
      s.line([foot, [x + b * 0.61, y + h * 0.72, 0.31], tip], 0.095, true);
    }
  },
  wind(s) {
    for (let i = 0; i < 4; i++)
      s.curve(
        (t) => [
          -1 + 1.94 * t,
          0.6 - i * 0.36 + 0.38 * wave(t * 4.1 + i * 0.24),
          0.24 * wave(t * 4.3 + i * 0.7)
        ],
        0.13 - i * 0.018,
        i === 0
      );
  },
  sound(s) {
    s.line(
      [
        [-0.7, 0.8, 0],
        [-0.64, -0.21, 0.09],
        [-0.25, -0.63, 0.13],
        [0.25, -0.63, 0.13],
        [0.64, -0.21, 0.09],
        [0.7, 0.8, 0]
      ],
      0.121
    );
    s.line(
      [
        [0, -0.97, 0],
        [0, -0.56, 0.12]
      ],
      0.142,
      true
    );
    for (let i = -1; i <= 1; i++)
      s.curve(
        (t) => [i * 0.21, -0.3 + t * (1.19 - 0.27 * Math.abs(i)), 0.13 + 0.07 * wave(6 * t + i)],
        0.078,
        true
      );
  },
  nature(s) {
    s.curve((t) => [0.24 * wave(4 * t), -1 + 1.93 * t, 0.13 * wave(3 * t)], 0.083, true);
    for (const [x, y, dx, dy] of [
      [0.1, -0.48, -0.82, 0.69],
      [0.2, -0.27, 0.67, 0.62],
      [0.19, 0.02, -0.54, 0.6],
      [0.08, 0.33, 0.48, 0.58]
    ]) {
      s.curve((t) => [x + dx * t, y + dy * t, 0.2 * wave(Math.PI * t)], 0.21);
    }
  },
  poison(s) {
    for (let i = 0; i < 5; i++) {
      const a = (i * TAU) / 5;
      s.curve(
        (t) => [
          (0.19 + 0.42 * wave(Math.PI * t)) * cos(a),
          -0.88 + 1.58 * t,
          (0.19 + 0.42 * wave(Math.PI * t)) * wave(a)
        ],
        0.19,
        i === 0
      );
    }
    for (const d of [-1, 1])
      s.curve((t) => [d * (0.1 + 0.3 * wave(t * 2)), 0.6 + 0.44 * t, 0.1], 0.071, true);
  },
  light(s) {
    s.loop(0.44, 0.44, 0.09, true);
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12;
      s.line(
        [point(a, 0.52, 0.52, 0.04), point(a + 0.055, i % 2 ? 0.75 : 1.06, i % 2 ? 0.75 : 1.06, -0.09)],
        i % 2 ? 0.06 : 0.093,
        i % 2 === 0
      );
    }
  },
  holy(s) {
    for (const d of [-1, 1]) {
      s.curve((t) => [d * (0.08 + 0.95 * t), -0.5 + 1.32 * t, 0.16 * wave(Math.PI * t)], 0.126, true);
      for (let i = 0; i < 5; i++) {
        const x = 0.2 + i * 0.15,
          y = -0.37 + i * 0.21;
        s.curve(
          (t) => [d * (x + 0.3 * t), y + 0.05 * t - 0.38 * t * t, 0.13 * wave(Math.PI * t)],
          0.113
        );
      }
    }
  },
  cosmic(s) {
    for (const a of [0.24, 2.21])
      s.curve(
        (t) => {
          const u = t * TAU;
          return [
            cos(u) * cos(a) - 0.32 * wave(u) * wave(a),
            cos(u) * wave(a) + 0.32 * wave(u) * cos(a),
            0.42 * wave(u)
          ];
        },
        0.063,
        true
      );
    for (let i = 0; i < 4; i++) s.line([[0, 0, 0.21], point((i * TAU) / 4, 0.49, 0.49, 0.22)], 0.124);
  },
  gravity(s) {
    for (let i = 0; i < 3; i++)
      s.curve(
        (t) => {
          const a = (i * TAU) / 3 + t * 4.7,
            r = 1.05 - 0.83 * t;
          return [r * cos(a), r * wave(a) * 0.69, -0.55 * t + 0.27 * wave(a)];
        },
        0.18 - i * 0.02,
        i === 0
      );
  },
  shadow(s) {
    for (let i = -2; i <= 2; i++)
      s.curve(
        (t) => [
          i * 0.16 * (0.36 + t) + 0.3 * wave(5 * t + 0.23 * i) * t,
          0.95 - 1.88 * t + 0.09 * Math.abs(i),
          0.17 * cos(i + t * 2)
        ],
        0.21,
        i === -2
      );
  },
  void(s) {
    for (const d of [-1, 1])
      s.line(
        [
          [d * 0.16, 1, 0],
          [d * 0.54, 0.66, 0.1],
          [d * 0.34, 0.56, -0.1],
          [d * 0.65, 0.18, 0],
          [d * 0.43, -0.05, -0.18],
          [d * 0.52, -0.4, 0],
          [d * 0.09, -0.95, 0.08]
        ],
        0.135,
        d === -1
      );
  },
  blood(s) {
    s.curve((t) => [0.18 * wave(t * 7), -0.98 + 1.89 * t, 0.18 * wave(3 * t)], 0.15, true);
    for (const [d, y] of [
      [-1, -0.55],
      [1, -0.35],
      [-1, 0.05],
      [1, 0.28]
    ]) {
      s.curve(
        (t) => [d * (0.1 + 0.77 * t), y + 0.48 * t + 0.09 * wave(t * 7), 0.13 * wave(4 * t)],
        0.085
      );
      s.line(
        [
          [d * 0.5, y + 0.25, 0.1],
          [d * 0.62, y + 0.55, 0.03]
        ],
        0.046,
        true
      );
    }
  },
  arcane(s) {
    for (const a of [0, Math.PI])
      s.line(
        Array.from({ length: 4 }, (_, i) =>
          point(Math.PI / 2 + a + (i * TAU) / 3, 0.91, 0.91, 0.12 * cos(a))
        ),
        0.079,
        a === 0
      );
    s.loop(0.34, 0.34, 0.086, true);
  },
  illusion(s) {
    for (const d of [-1, 1])
      s.curve(
        (t) => [
          -1 + 2 * t,
          d * 0.43 * wave(Math.PI * t) + 0.12 * cos(Math.PI * t),
          d * 0.17 * wave(Math.PI * t)
        ],
        0.1,
        d === 1
      );
    s.loop(0.21, 0.38, 0.1, true);
    s.curve((t) => [-0.76 + 1.55 * t, 0.4 + 0.33 * wave(Math.PI * t), -0.22], 0.068);
  },
  time(s) {
    for (const d of [-1, 1]) {
      s.line(
        [
          [d * 0.67, 0.85, 0],
          [d * 0.6, 0.55, 0.12],
          [d * 0.075, 0.04, 0],
          [d * 0.12, -0.18, 0.09],
          [d * 0.58, -0.66, 0.12],
          [d * 0.67, -0.85, 0]
        ],
        0.085,
        true
      );
      s.line(
        [
          [-0.74, d * 0.84, 0.03],
          [0, d * 0.9, 0.19],
          [0.74, d * 0.84, 0.03]
        ],
        0.09
      );
    }
    s.line(
      [
        [-0.39, -0.7, 0.08],
        [0.02, -0.39, 0.2],
        [0.39, -0.7, 0.08]
      ],
      0.095
    );
  },
  motion(s) {
    for (let i = 0; i < 3; i++) {
      const x = 0.87 - 0.58 * i;
      s.line(
        [
          [x - 0.48, 0.68 - 0.1 * i, -0.1 * i],
          [x, 0.09, 0.16],
          [x - 0.65, -0.68 + 0.09 * i, -0.1 * i]
        ],
        0.135 - i * 0.018,
        i === 0
      );
    }
  },
  tech(s) {
    for (const d of [-1, 1])
      for (const n of [-1, 1]) {
        s.line(
          [
            [d * 0.12, n * 0.18, 0.13],
            [d * 0.37, n * 0.18, 0.13],
            [d * 0.58, n * 0.42, 0.13],
            [d * 0.58, n * 0.71, 0],
            [d * 0.89, n * 0.71, 0]
          ],
          0.057,
          true
        );
      }
    s.line(
      [
        [-0.32, -0.3, 0],
        [0.32, -0.3, 0.03],
        [0.32, 0.3, 0],
        [-0.32, 0.3, 0.03],
        [-0.32, -0.3, 0]
      ],
      0.105
    );
    s.line(
      [
        [0, -0.16, 0.17],
        [0, 0.16, 0.17]
      ],
      0.13,
      true
    );
  },
  force(s) {
    for (let i = 0; i < 3; i++)
      s.curve(
        (t) => {
          const a = (-0.85 + 1.7 * t) * Math.PI;
          return [cos(a) * (0.85 - 0.22 * i), wave(a) * (0.91 - 0.18 * i), 0.24 * i + 0.12 * cos(a)];
        },
        0.116 - i * 0.016,
        i === 2
      );
  }
};

export function makeElementalForm(element) {
  const positions = [],
    uvs = [],
    indices = [],
    facets = [],
    sectors = [];
  const side = new Vector3(),
    normal = new Vector3(),
    tangent = new Vector3(),
    p = new Vector3();
  function stroke(points, width, accent = false) {
    const first = positions.length / 3,
      last = points.length - 1;
    // An entire metal rib travels together. Splitting on per-vertex angles
    // pulls triangles across the open sectors and forms a screen-wide band.
    const center = points.reduce((sum, point) => [sum[0] + point[0], sum[1] + point[1]], [0, 0]);
    const sector = Math.floor(((Math.atan2(center[1], center[0]) + Math.PI) * 3) / TAU) % 3;
    for (let i = 0; i <= last; i++) {
      const t = i / last;
      tangent
        .fromArray(points[Math.min(i + 1, last)])
        .sub(p.fromArray(points[Math.max(0, i - 1)]))
        .normalize();
      side.set(-tangent.y, tangent.x, 0);
      if (side.lengthSq() < 0.001) side.set(1, 0, 0);
      side.normalize();
      normal.crossVectors(tangent, side).normalize();
      const w = width * (0.15 + 0.85 * Math.pow(wave(t * Math.PI), 0.64));
      for (const [a, b, face] of [
        [-1, 0, 0.12],
        [0, 0.72, 1],
        [1, 0, 0.28],
        [0, -0.44, 0.07]
      ]) {
        p.fromArray(points[i])
          .addScaledVector(side, a * w)
          .addScaledVector(normal, b * w);
        positions.push(p.x, p.y, p.z);
        uvs.push(t, a);
        facets.push(face, accent ? 1 : 0);
        sectors.push(sector);
      }
      if (i === last) continue;
      for (let f = 0; f < 4; f++) {
        const u = first + i * 4 + f,
          v = first + i * 4 + ((f + 1) % 4);
        indices.push(u, u + 4, v, v, u + 4, v + 4);
      }
    }
  }
  function curve(fn, width, accent = false) {
    stroke(
      Array.from({ length: 33 }, (_, i) => fn(i / 32)),
      width,
      accent
    );
  }
  function line(points, width, accent = false) {
    const sampled = [points[0]];
    for (let i = 1; i < points.length; i++)
      for (let k = 1; k <= 4; k++)
        sampled.push(points[i].map((end, j) => points[i - 1][j] + ((end - points[i - 1][j]) * k) / 4));
    stroke(sampled, width, accent);
  }
  FORMS[element]({
    curve,
    line,
    loop: (x, y, width, accent) => curve((t) => point(t * TAU, x, y, 0.1), width, accent)
  });
  // Three tapered rails share the form's draw call. Their real endpoints are
  // only known at casting time; the vertex shader supplies those in world space.
  for (let strand = 0; strand < 3; strand++) {
    const start = positions.length / 3;
    for (let j = 0; j <= 24; j++) {
      for (const side of [-1, 1]) {
        positions.push(0, 0, 0);
        uvs.push(j / 24, side);
        facets.push(1, -1 - strand);
        sectors.push(0);
      }
      if (j < 24) {
        const n = start + j * 2;
        indices.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
      }
    }
  }
  const geometry = new InstancedBufferGeometry();
  geometry.instanceCount = 2;
  geometry.setAttribute('crestSide', new InstancedBufferAttribute(new Float32Array([-1, 1]), 1));
  geometry.setAttribute('sector', new Float32BufferAttribute(sectors, 1));
  geometry.name = 'elemental-form:' + element;
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('facet', new Float32BufferAttribute(facets, 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}
