// Reaction products have a silhouette before they have a palette. Each recipe
// emits solid facets, folded ribbons or filaments into a single static mesh.
import {BufferGeometry, Float32BufferAttribute, Vector3} from 'three';

const TAU = Math.PI * 2;
const polar = (r, a, y) => [r * Math.cos(a), y, r * Math.sin(a)];
const path = (steps, sample) => Array.from({length: steps + 1}, (_, i) => sample(i / steps));
const arc = (r, height, start, sweep) => path(16, (t) => polar(r, start + sweep * t, height));
const spokes = (count, fn) => {
  for (let i = 0; i < count; i++) fn((i * TAU) / count, i);
};

const recipes = {
  frost(g) {
    spokes(6, (a) => {
      g.spike(polar(0.24, a, 0.1), polar(1.38, a, 0.35), 0.084, 5);
      for (const side of [-1, 1])
        for (const r of [0.51, 0.89]) {
          g.spike(polar(r, a, 0.14), polar(r + 0.37, a + side * 0.28, side > 0 ? 0.79 : 0.47), 0.066, 4);
        }
    });
  },
  storm(g) {
    spokes(5, (a, i) => {
      const p = path(9, (t) => polar(t * 1.45, a + Math.sin(t * 47 + i) * 0.23, 0.09 + (1 - t) * 1.55));
      g.trail(p, 0.075, 0.012, 4);
      g.trail([p[4], polar(0.88, a + 0.42, 0.58), polar(1.08, a + 0.32, 0.12)], 0.044, 0.01, 3);
    });
  },
  water(g) {
    for (let i = 0; i < 5; i++) {
      g.trail(
        path(24, (t) => [
          (t - 0.5) * 2.65,
          0.12 + (1 + Math.cos(t * TAU - i * 0.65)) * (i + 2) * 0.073,
          (i - 2) * 0.32 + Math.sin(t * TAU + i * 0.45) * 0.21,
        ]),
        0.19,
        0.13,
        7,
      );
    }
  },
  crystal(g) {
    for (let i = -3; i <= 3; i++) {
      const h = 1.92 - Math.abs(i) * 0.35;
      g.spike([i * 0.19, 0.06, Math.sin(i * 1.4) * 0.26], [i * 0.43, h, Math.cos(i * 0.9) * 0.22], 0.19, 5);
    }
  },
  wind(g) {
    for (let i = 0; i < 4; i++) {
      g.trail(
        path(24, (t) => [
          t * 2.85 - 1.45,
          0.22 + i * 0.2 + 0.44 * Math.sin(t * TAU - i * 0.6),
          (i - 1.5) * 0.31 + 0.4 * Math.cos(t * TAU),
        ]),
        0.135,
        0.009,
        3,
      );
    }
  },
  sound(g) {
    for (let i = -6; i <= 6; i++) {
      const x = i * 0.18,
        h = 0.34 + Math.abs(Math.cos(i * 0.71)) * 0.8;
      g.trail(
        [
          [x, 0.14, -0.32],
          [x, h, -0.16],
          [x + 0.06, h + 0.2, 0.18],
          [x + 0.08, 0.14, 0.36],
        ],
        0.056,
        0.05,
        4,
      );
    }
  },
  nature(g) {
    spokes(7, (a, i) => {
      const p = path(10, (t) =>
        polar(0.11 + 0.85 * t, a + 0.48 * Math.sin(t * Math.PI), 0.08 + t * (1.03 + (i % 2) * 0.3)),
      );
      g.trail(p, 0.1, 0.013, 5);
      for (const j of [3, 6, 9])
        g.spike(p[j], polar(0.53 + j * 0.09, a + (j % 2 ? 0.45 : -0.32), p[j][1] + 0.32), 0.105, 3);
    });
  },
  poison(g) {
    spokes(9, (a, i) => {
      const r = 0.38 + (i % 3) * 0.33,
        h = 0.38 + (i % 3) * 0.17;
      g.trail(
        path(10, (t) => polar(r, a + t * 0.22, 0.08 + t * h)),
        0.067,
        0.094,
        5,
      );
      g.blister(polar(r, a + 0.22, h), 0.23 + 0.05 * (i % 2));
    });
  },
  cosmic(g) {
    for (const sign of [-1, 1]) {
      g.blister([sign*.84, .79 + sign*.21, 0], .192);
      disc(g, sign*.84, .79 + sign*.21, 0, .268);
    }
    spokes(4, (a, i) => {
      const p = path(24, (t) =>
        polar(0.16 + t * 1.24, a + t * 2.5, 0.4 + 0.36 * Math.sin(t * Math.PI + i * 0.8)),
      );
      g.trail(p, 0.075, 0.012, 4);
      for (const j of [6, 14, 22]) g.blister(p[j], 0.079 + (j % 3) * 0.016);
    });
  },
  gravity(g) {
    for (let i = 0; i < 4; i++) {
      const r = 0.44 + i * 0.25;
      g.trail(
        path(28, (t) => polar(r, TAU * t + i * 0.45, 0.59 + (i - 1.5) * 0.19 + r * Math.sin(TAU * t) * 0.35)),
        0.068,
        0.068,
        4,
      );
    }
    g.crag([0, 0.31, 0], [0, 0.7, 0], 0.28, 6);
  },
  shadow(g) {
    for (let i = 0; i < 7; i++) {
      g.trail(
        path(14, (t) => [
          (i - 3) * 0.23 + Math.sin(i + t * 4) * 0.21,
          0.07 + t * (1 + 0.6 * Math.cos(i)),
          (t - 0.4) * 0.83 + Math.sin(i * 2) * 0.4,
        ]),
        0.22,
        0.007,
        3,
      );
    }
  },
  blood(g) {
    spokes(5, (a, i) => {
      const trunk = path(12, (t) =>
        polar(0.11 + t * 1.28, a + Math.sin(t * 7) * 0.14, 0.12 + Math.sin(t * Math.PI) * 0.28),
      );
      g.trail(trunk, 0.13, 0.015, 6);
      for (const j of [4, 8]) {
        const start = trunk[j],
          end = polar(0.6 + j * 0.08, a + 0.4 * (i % 2 ? 1 : -1), 0.4);
        g.trail([start, [(start[0] + end[0]) / 2, 0.5, (start[2] + end[2]) / 2], end], 0.061, 0.013, 5);
      }
    });
  },
  arcane(g) {
    for (let i = 0; i < 3; i++) {
      const p = path(3, (t) => polar(1.26 - i * 0.26, TAU * t + i * 0.67, 0.16 + i * 0.43));
      g.trail(p, 0.067, 0.067, 4);
      g.spike(p[0], [p[0][0], p[0][1] + 0.43, p[0][2]], 0.097, 4);
    }
  },
  illusion(g) {
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.46;
      g.trail(
        [
          [x - 0.22, 0.06, -0.4],
          [x - 0.35, 0.73, -0.15],
          [x + 0.05, 1.39, 0.11],
          [x + 0.26, 0.83, 0.36],
          [x - 0.22, 0.06, -0.4],
        ],
        0.088,
        0.09,
        3,
      );
    }
  },
  time(g) {
    spokes(12, (a, i) => {
      g.crag(polar(i % 3 ? 0.97 : 0.79, a, 0.08), polar(1.22, a, 0.17), 0.045, 4);
    });
    g.spike([0, 0.22, 0], [0.32, 1.52, -0.46], 0.13, 3);
    g.spike([0, 0.22, 0], [-0.7, 0.58, 0.12], 0.1, 3);
    g.trail(arc(0.98, 0.12, 0.48, 4.8), 0.034, 0.048, 5);
  },
  motion(g) {
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * 0.26;
      g.trail(
        [
          [x - 0.41, 0.12, -1.28],
          [x + 0.18, 0.36, -0.25],
          [x + 0.4, 0.42, 0.28],
          [x + 0.43, 0.34, 0.91],
        ],
        0.12,
        0.035,
        3,
      );
      g.spike([x + 0.43, 0.34, 0.6], [x + 0.43, 0.34, 1.32], 0.14, 3);
    }
  },
  tech(g) {
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.28,
        z = Math.abs(i) * 0.18;
      g.trail(
        [
          [x, 0.12, -1.15],
          [x, 0.12, -0.28],
          [x + 0.2, 0.26, -0.08],
          [x + 0.2, 0.26, 0.48 + z],
          [x + 0.38, 0.31, 0.66 + z],
        ],
        0.047,
        0.047,
        4,
      );
      g.crag([x + 0.38, 0.22, 0.66 + z], [x + 0.38, 0.41, 0.66 + z], 0.104, 4);
    }
  },
};

// Parallel-transported polygonal sections keep paths faceted without creating
// caps at each joint. The arclength coordinate drives the reaction front.
function builder() {
  const positions = [],
    coordinates = [],
    layers = [],
    centers = [];
  let component = 0,
    center = [0, 0, 0];
  function triangle(a, b, c, ta, tb, tc) {
    positions.push(...a, ...b, ...c);
    coordinates.push(ta, tb, tc);
    layers.push(component, component, component);
    centers.push(...center, ...center, ...center);
  }
  const point = new Vector3(),
    tangent = new Vector3(),
    normal = new Vector3(),
    binormal = new Vector3();
  function sweep(points, radius, sides) {
    component = (component + 0.381966) % 1;
    center = points[Math.floor((points.length - 1) / 2)];
    let previous;
    const guide = new Vector3();
    for (let k = 0; k < points.length; k++) {
      const t = k / (points.length - 1);
      point.fromArray(points[k]);
      tangent
        .fromArray(points[Math.min(k + 1, points.length - 1)])
        .sub(binormal.fromArray(points[Math.max(k - 1, 0)]))
        .normalize();
      if (!k) guide.set(Math.abs(tangent.y) > 0.85 ? 1 : 0, Math.abs(tangent.y) > 0.85 ? 0 : 1, 0);
      normal.crossVectors(tangent, guide).normalize();
      binormal.crossVectors(normal, tangent).normalize();
      guide.copy(binormal);
      const ring = [];
      for (let j = 0; j < sides; j++) {
        const a = (j * TAU) / sides,
          r = radius(t);
        ring.push(
          point
            .clone()
            .addScaledVector(normal, Math.cos(a) * r)
            .addScaledVector(binormal, Math.sin(a) * r)
            .toArray(),
        );
      }
      if (previous) {
        const p = (k - 1) / (points.length - 1);
        for (let j = 0; j < sides; j++) {
          const n = (j + 1) % sides;
          triangle(previous[j], ring[j], previous[n], p, t, p);
          triangle(previous[n], ring[j], ring[n], p, t, t);
        }
      }
      if (!k || k === points.length - 1)
        for (let j = 1; j + 1 < sides; j++) {
          if (!k) triangle(ring[0], ring[j], ring[j + 1], t, t, t);
          else triangle(ring[0], ring[j + 1], ring[j], t, t, t);
        }
      previous = ring;
    }
  }
  return {
    // A continuous sweep keeps the tip and rail on one animated hinge.
    pointedRail(points) {
      sweep(points, t => t < .84 ? .084 : .144 * (1.005-t)/.16, 5);
    },
    trail: (p, r, end, sides) => sweep(p, (t) => r + (end - r) * t, sides),
    spike(a, b, r, sides) {
      const p = path(4, (t) => a.map((v, i) => v + t * (b[i] - v)));
      sweep(p, (t) => r * [0.38, 1, 0.86, 0.67, 0.008][Math.round(t * 4)], sides);
    },
    crag(a, b, r, sides) {
      sweep([a, b], (t) => r * (1 - 0.26 * t), sides);
    },
    blister([x, y, z], r) {
      sweep(
        path(6, (t) => [x, y + (2 * t - 1) * r, z]),
        (t) => r * Math.max(0.004, Math.sin(Math.PI * t)),
        8,
      );
    },
    plate([x, y, z], w, h, d, lean = 0) {
      component = (component + 0.381966) % 1;
      center = [x, y + h * 0.5, z + lean * 0.5];
      const v = [
        [-1, 0, -1],
        [1, 0, -1],
        [-1, 1, -1],
        [1, 1, -1],
        [-1, 0, 1],
        [1, 0, 1],
        [-1, 1, 1],
        [1, 1, 1],
      ].map(([a, b, c]) => [x + a * w * 0.5, y + b * h, z + c * d * 0.5 + lean * b]);
      for (const [a, b, c, e] of [
        [0, 2, 3, 1],
        [4, 5, 7, 6],
        [0, 4, 6, 2],
        [1, 3, 7, 5],
        [2, 6, 7, 3],
        [0, 1, 5, 4],
      ]) {
        triangle(v[a], v[b], v[c], (a % 4) / 3, (b % 4) / 3, (c % 4) / 3);
        triangle(v[c], v[e], v[a], (c % 4) / 3, (e % 4) / 3, (a % 4) / 3);
      }
    },
    finish() {
      const g = new BufferGeometry();
      g.setAttribute('position', new Float32BufferAttribute(positions, 3));
      g.setAttribute('aCenter', new Float32BufferAttribute(centers, 3));
      g.setAttribute('aLayer', new Float32BufferAttribute(layers, 1));
      g.setAttribute('aFront', new Float32BufferAttribute(coordinates, 1));
      g.computeVertexNormals();
      g.computeBoundingSphere();
      return g;
    },
  };
}

// Local building blocks for the product, in metres. All geometry is baked
// once; no curves, tubes or transient geometries are built inside a frame.
function panel(g, x, y, z, w, h, slope = 0) {
  g.trail(
    [
      [x - w / 2, y, z],
      [x + w / 2, y + h, z + slope],
    ],
    Math.min(0.2, w / 4),
    0.08,
    4,
  );
}
function comb(g, n, w, h, tilt) {
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1) - 0.5) * w;
    g.spike([x, 0.16, -0.35], [x + tilt, h * (0.8 + 0.2 * Math.cos(i)), 0.34], 0.12, 4);
  }
  g.trail(
    [
      [-w / 2, 0.16, -0.35],
      [w / 2, 0.16, -0.35],
    ],
    0.1,
    0.1,
    5,
  );
}
function plates(g, n, slope, offset) {
  for (let i = 0; i < n; i++)
    panel(g, (i - (n - 1) / 2) * offset, 0.27 + i * 0.11, (i - (n - 1) / 2) * 0.23, 2.1, slope, 0.22);
}
function braid(g, strands, turns) {
  for (let i = 0; i < strands; i++)
    g.trail(
      path(32, (t) => [
        (t - 0.5) * 2.6,
        0.39 + 0.23 * Math.sin(t * TAU * turns + (i * TAU) / strands),
        0.27 * Math.cos(t * TAU * turns + (i * TAU) / strands),
      ]),
      0.1,
      0.065,
      5,
    );
}
function dendrite(g, a, r, h, depth) {
  const tip = polar(r, a, h);
  if (!depth) {
    g.blister(tip, 0.115);
    return;
  }
  for (const side of [-1, 1]) {
    const angle = a + side * 0.32;
    g.spike(tip, polar(r + 0.36, angle, h + 0.27), 0.089, 4);
    dendrite(g, angle, r + 0.36, h + 0.27, depth - 1);
  }
}
function cells(g, n) {
  spokes(n, (a, i) =>
    g.blister(polar(0.45 + (i % 2) * 0.45, a, 0.23 + (i % 2) * 0.11), 0.23 + (i % 3) * 0.064),
  );
}
function coil(g, n) {
  g.trail(
    path(52, (t) => [(t - 0.5) * 2.07, 0.63 + 0.47 * Math.sin(n * t * TAU), 0.47 * Math.cos(n * t * TAU)]),
    0.094,
    0.094,
    7,
  );
}
function canals(g, n) {
  for (let i = 0; i < n; i++)
    g.trail(
      path(18, (t) => polar(0.29 + t * 1.1, (i * TAU) / n + t * 1.43, 0.28 + (1 - t) * 0.39)),
      0.12,
      0.045,
      4,
    );
}
function disc(g, x, y, z, r) {
  g.trail(
    path(20, (t) => [x + r * Math.cos(TAU * t), y + r * Math.sin(TAU * t), z]),
    0.095,
    0.095,
    6,
  );
}
function struts(g, n) {
  for (let i = 0; i < n; i++) {
    const a = (i / (n - 1)) * Math.PI;
    g.crag(
      [1.22 * Math.cos(a), 0.11 + 1.22 * Math.sin(a), -0.24],
      [1.22 * Math.cos(a), 0.11 + 1.22 * Math.sin(a), 0.24],
      0.235,
      5,
    );
  }
}
function pods(g, n) {
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.36;
    g.crag([x, 0.06, 0], [x, 0.23, 0], 0.16, 5);
    g.spike([x, 0.2, 0], [x + 0.065, 0.77 + 0.28 * Math.cos(i * 1.5), 0.12], 0.12, 4);
  }
}
function slopes(g, n) {
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.31;
    g.trail(
      path(10, (t) => [x + 0.38 * Math.sin(t * 2.7), 0.09 + 0.7 * t * t, t * 1.8 - 0.9]),
      0.117,
      0.075,
      4,
    );
  }
}
function masks(g, n) {
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.72,
      y = 0.51 + i * 0.1;
    g.trail(
      [
        [x - 0.27, y + 0.4, 0],
        [x + 0.27, y + 0.4, 0],
        [x + 0.18, y - 0.15, 0.07],
        [x, y - 0.32, 0.16],
        [x - 0.18, y - 0.15, 0.07],
        [x - 0.27, y + 0.4, 0],
      ],
      0.076,
      0.076,
      3,
    );
    panel(g, x, y + 0.12, 0.08, 0.39, -0.025);
  }
}
function dampers(g, n) {
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.46;
    for (let j = 0; j < 3; j++)
      g.crag([x, 0.12 + j * 0.35, j * 0.08], [x, 0.47 + j * 0.35, (j + 1) * 0.08], 0.19 - j * 0.039, 8);
  }
}
const productForms = {
  // fire
  'fused buttress': (g) => {
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++) {
        g.crag(
          [side * (1.04 - i * 0.17), 0.07, -0.55 + i * 0.5],
          [side * (0.28 + i * 0.12), 1.32 - i * 0.17, -0.38 + i * 0.54],
          0.21,
          6,
        );
        g.spike([side * 0.82, 0.22, -0.5 + i * 0.5], [side * 0.43, 1.28 - i * 0.12, -0.36 + i * 0.5], 0.086, 4);
      }
    braid(g, 2, 0.6);
  },
  'carbon louvers': (g) => {
    for (let i = 0; i < 5; i++)
      g.plate([-0.02, 0.15 + 0.19 * i, 0.22 - 0.1 * i], 1.5 - i * 0.08, 0.145, 0.13, 0.15);
    for (const side of [-1, 1]) g.crag([side * 0.85, 0.09, 0.22], [side * 0.72, 1.21, -0.24], 0.11, 6);
  },
  'glowing wick braid': (g) => braid(g, 3, 2),
  // frost
  'interlocking facets': recipes.frost,
  'locked rollers': (g) => {
    coil(g, 3);
    comb(g, 6, 1.7, 0.59, 0);
  },
  'rimed feather ladder': (g) => {
    comb(g, 7, 2.28, 1.23, 0.13);
    g.trail(
      [
        [-1.1, 0.67, 0.03],
        [1.20, 0.76, 0.15],
      ],
      0.061,
      0.04,
      5,
    );
  },
  // storm
  'wound copper coil': (g) => {
    coil(g, 5);
    g.spike([-1.27,.61,0],[1.44,.61,0],.131,6);
    for (const s of [-1,1]) g.blister([s*1.11,.61,0],.18);
  },
  'forked corona teeth': (g) => {
    g.crag([-1.21,.11,0],[1.21,.11,0],.105,6);
    for (let i=-3;i<=3;i++) {
      const x=i*.36, h=1.6-.18*Math.abs(i);
      g.crag([x,.11,0],[x,h*.78,0],.078,5);
      for (const s of [-1,1]) g.spike([x,h*.74,0],[x+s*.115,h,s*.13],.056,4);
      g.blister([x,.13,0],.125);
    }
  },
  'hopping leader filaments': recipes.storm,
  // water
  'convex water lens': (g) => {
    g.blister([0, 0.59, 0], 0.58);
    canals(g, 5);
    for (const h of [.22, .65]) g.trail(arc(.78, h, .4 + h, 4.7), .054, .012, 5);
  },
  'folded hydraulic baffle': recipes.water,
  'branching meniscus': (g) => spokes(5, (a) => {
    const stream = path(16, t => polar(.24 + t, a + .52*t*t, .12 + .64*Math.sin(2.52*t)));
    g.trail(stream, .103, .038, 5);
    g.blister(stream[16], .093);
    for (const side of [-1, 1])
      g.trail(path(8, t => polar(.74 + .29*t, a + .13 + side*.32*t, .73 + .22*t - .47*t*t)), .056, .014, 4);
  }),
  // earth
  'compression arch': (g) => struts(g, 9),
  'angled scree chute': (g) => {
    slopes(g, 5);
    for (const s of [-1,1]) for(let i=0;i<4;i++) {
      const z=-.83+i*.5;
      g.crag([s*.86,.07,z],[s*.94,.39+.095*i*i,z+.1],.2,5);
    }
  },
  'offset basalt teeth': (g) => {
    for(const s of [-1,1]) for(let i=-3;i<=3;i++) {
      const x=i*.37+s*.095;
      g.crag([x,.035,s*.29],[x+.05,.71+.36*Math.cos(i*2+s),s*.65],.143,5);
    }
  },
  // crystal
  'tuned facet bank': recipes.crystal,
  'cleaved triangular prisms': (g) => {
    for (const s of [-1, 1]) g.spike([s * 0.23, 0.08, 0], [s * 0.87, 1.37, 0.28], 0.41, 3);
  },
  'dendritic seed nodes': (g) => spokes(4, (a) => {
    dendrite(g, a, .23, .16, 2);
    g.spike(polar(.38,a,.23), polar(.78,a,1.16), .152, 4);
  }),
  // wind
  'folded airfoil': (g) => {
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
      g.trail(path(15, t => [side*(.18 + t*1.19), .18 + i*.36 + .38*t*t, .36*Math.sin(t*3) - i*.21]), .113, .022, 4);
    }
  },
  'swept vapor sheets': recipes.wind,
  'staggered pressure fins': (g) => {
    for(let i=0;i<6;i++)
      g.trail(path(12,t=>[(t-.5)*1.64+.15*(i-2.5),.11+.30*i+.14*Math.sin(t*Math.PI),i*.28-.71+.14*t]),.083,.027,4);
  },
  // sound
  'paired organ reeds': recipes.sound,
  'opposed wave crests': (g) => {
    for (const s of [-1, 1])
      g.trail(
        path(28, (t) => [(t - 0.5) * 2.27, 0.59 + s * 0.32 * Math.cos(t * TAU * 2), s * 0.24]),
        0.092,
        0.07,
        6,
      );
  },
  'struck tuning forks': (g) => {
    for (let i = -1; i <= 1; i++) {
      g.trail(
        [
          [i * 0.74 - 0.2, 1.05, 0],
          [i * 0.74 - 0.2, 0.51, 0],
          [i * 0.74 + 0.2, 0.51, 0],
          [i * 0.74 + 0.2, 1.05, 0],
        ],
        0.066,
        0.066,
        5,
      );
      g.crag([i * 0.74, 0.08, 0], [i * 0.74, 0.51, 0], 0.094, 5);
      g.blister([i*.74, .14, 0], .115);
    }
  },
  // nature
  'vascular bark splint': recipes.nature,
  'woven root sieve': (g) => {
    for(let i=-2;i<=2;i++) {
      g.trail(path(18,t=>[i*.46+.11*Math.sin(6*t),.06+1.15*t,.11*Math.cos(9*t+i)]),.086,.036,5);
      g.trail(path(18,t=>[(t-.5)*2.28,.65+i*.23+.08*Math.sin(8*t),.11*Math.cos(14*t+i)]),.064,.049,5);
    }
  },
  'barbed seed chain': (g) => {
    braid(g, 2, 1);
    for (const side of [-1, 1]) for (const r of [.58, 1.04]) {
      const hook = [side*(r+.24), 1.26 - .28*r, -.03];
      g.trail([[side*r,.32,0], [side*(r+.19),.77,.08], hook], .109, .061, 5);
      g.spike(hook, [side*(r-.04),hook[1]-.15,.02], .083, 4);
    }
  },
  // poison
  'ink sacs': recipes.poison,
  'barbed toxin latch': (g) => {
    disc(g, 0, .57, 0, .49);
    for (const s of [-1,1]) {
      const elbow=[s*1.02,.93,0];
      g.trail([[s*.66,.08,0],elbow,[s*.75,1.23,0],[s*.34,.8,0]],.14,.017,6);
      g.blister(elbow,.154);
      g.spike([s*.8,.46,0],[s*.39,.36,.1],.09,4);
    }
  },
  'swelling membrane cells': (g) => cells(g, 9),
  // light
  'parallel aperture slats': (g) => {
    for (let i = -3; i <= 3; i++) {
      g.spike(
        [-0.61, 0.21 + i * 0.042, i * 0.2],
        [0.82 + 0.15 * Math.cos(i), 0.59 + i * 0.082, i * 0.2],
        0.074,
        3,
      );
      g.plate([-0.6, 0.12, i * 0.2], 0.14, 0.45, 0.11, 0.15);
    }
    disc(g, 0.46, 0.69, 0.12, 0.39);
  },
  'separated spectral strips': (g) => {
    for (let i = -2; i <= 2; i++) g.spike([i * 0.18, 0.08, 0], [i * 0.55, 1.15, 0.3], 0.12, 3);
  },
  'pivoting mirror leaves': (g) =>
    spokes(6, (a) => g.spike(polar(0.42, a, 0.28), polar(1.32, a + 0.24, 0.99 + .26*Math.cos(3*a)), 0.169, 4)),
  // holy
  'gilded sutures': (g) => braid(g, 2, 3.25),
  'peeling tarnish scales': (g) => {
    // Lift a broken layer away from an intact inner leaf.
    for (const s of [-1,1]) {
      g.trail(path(16,t=>[s*.38*Math.sin(t*Math.PI),.08+t*1.58,0]),.087,.032,5);
      for(let i=0;i<4;i++) {
        const y=.17+i*.24;
        g.spike([s*.43,y,0],[s*(1.28-.14*i),y+.69,.21],.13,4);
      }
    }
  },
  'successive votive flames': (g) => pods(g, 6),
  // cosmic
  'binary orbit trails': recipes.cosmic,
  'crossing occultation discs': (g) => {
    disc(g, -0.27, 0.73, -0.12, 0.54);
    disc(g, 0.34, 0.61, 0.16, 0.48);
  },
  'staggered falling cinders': (g) => {
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.48;
      g.spike([x, 0.18, 0], [x + 0.48, 1.03 + i*.1 + .29*Math.cos(i*2.41), -0.41 + .19*Math.sin(i*2)], 0.12, 4);
      g.blister([x, 0.18, 0], 0.13);
    }
  },
  // gravity
  'stacked compression collars': recipes.gravity,
  'curved vector channels': (g) => canals(g, 7),
  'rotating tidal lobes': (g) => {
    spokes(4, (a) => g.crag(polar(0.39, a, 0.26), polar(1.28, a + 0.63, 0.76), 0.20, 6));
    g.crag([0, 0.15, 0], [0, 0.81, 0], 0.24, 7);
  },
  // shadow
  'pleated shadow curtain': recipes.shadow,
  'blacked sensor shutters': (g) => {
    for (const side of [-1, 1]) {
      g.trail(
        path(18, (t) => [
          side * (0.13 + 0.72 * Math.sin(t * Math.PI)),
          0.18 + 1.01 * t,
          0.16 * Math.cos(t * Math.PI),
        ]),
        0.13,
        0.02,
        3,
      );
      for (let j = 0; j < 3; j++)
        g.plate(
          [side * (0.23 + j * 0.15), 0.34 + j * 0.08, 0.1 - j * 0.09],
          0.17,
          0.37 - j * 0.05,
          0.09,
          side * 0.25,
        );
    }
  },
  'branching ink tendrils': (g) => {
    for (let i = -1; i <= 1; i++)
      g.trail(
        path(18, (t) => [i * 0.61 + 0.19 * Math.sin(t * 8), 0.09 + t * 1.42, 0.18 * Math.cos(t * 8)]),
        0.092,
        0.009,
        5,
      );
    braid(g, 2, 1);
  },
  // void
  'hollow pinned seams': (g) => {
    for (const s of [-1,1]) {
      g.trail(path(22,t=>[(t-.5)*2.58,.64+s*.54*Math.sin(Math.PI*t),0]),.11,.08,5);
      for (let i=-1;i<=1;i++) g.spike([i*.55,.64+s*.35,0],[i*.55,.64+s*(.82-.22*Math.abs(i)),.09],.1,5);
    }
  },
  'missing glyph segments': (g) => {
    for (let i=0;i<12;i++) {
      const a=i*TAU/12;
      g.trail(arc(1.08,.61,a,.413),.1,.072,5);
      g.spike(polar(.93,a,.61),polar(i%3?.66:.36,a+.15,.61),.078,4);
    }
  },
  'linked negative cavities': (g) => {
    for (let i = -1; i <= 1; i++) disc(g, i * 0.84, 0.68, 0.12 * i, 0.435);
  },
  // blood
  'bone and vascular braid': (g) => braid(g, 3, 2.8),
  'thickening fibrin gate': (g) => {
    for(let i=-3;i<=3;i++) {
      const x=i*.35;
      g.trail([[x,.08,-.29],[x,1.23+.23*Math.cos(i*2),0],[x,.08,.29]],.058,.043,5);
    }
    braid(g, 2, 2);
  },
  'pulsing bifurcated vein': recipes.blood,
  // arcane
  'nested crystal glyphs': recipes.arcane,
  'unraveling ligatures': (g) => {
    coil(g, 1.6);
    g.trail(arc(0.94, 0.28, -0.5, 3.8), 0.09, 0.009, 4);
  },
  'circuit runes': (g) => {
    for (const side of [-1, 1]) {
      disc(g, side*.88, .73, 0, .32);
      g.spike([side*.88, .12, 0], [side*.88, 1.36, 0], .079, 4);
      g.trail([[0,.51,0], [side*.48,.51,0], [side*.88,.73,0]], .062, .046, 4);
    }
    g.trail(
      path(3, (t) => polar(0.64, TAU * t, 0.51)),
      0.061,
      0.06,
      4,
    );
  },
  // illusion
  'offset woven profiles': recipes.illusion,
  'reversed track impressions': (g) => {
    for (const s of [-1,1]) {
      for(let i=-1;i<=1;i++) {
        const x=i*.76,z=s*.42,h=.19+(i*s+1)*.19;
        g.trail([[x-s*.26,h-.09,z-.21],[x+s*.21,h+.12,z],[x-s*.26,h-.09,z+.21]],.11,.061,4);
      }
    }
  },
  'repeating whisper masks': (g) => masks(g, 3),
  // time
  'sediment time bands': (g) => {
    for(let i=0;i<4;i++) {
      const r=.91-i*.14;
      g.trail(arc(r,.13+i*.25,i*.4,TAU),.098,.098,6);
    }
    g.spike([0,.05,0],[0,1.38,0],.155,5);
    spokes(12,a=>g.crag(polar(.98,a,.12),polar(1.14,a,.12),.04,4));
  },
  'stalled arc segments': (g) => {
    for (let i = 0; i < 6; i++) g.trail(arc(0.88, 0.51, (i * TAU) / 6, 0.62), 0.107, 0.04, 4);
  },
  'stepped escapement teeth': recipes.time,
  // motion
  'weighted flywheel spokes': (g) => {
    g.trail(arc(0.99, 0.46, 0, TAU), 0.14, 0.14, 6);
    spokes(7, (a) => g.crag([0, 0.41, 0], polar(0.97, a, 0.46), 0.09, 4));
  },
  'banked deflection rails': (g) => {
    for (const side of [-1,1]) for (let j=0;j<2;j++) {
      g.pointedRail(path(26, t => [side*.77 + .94*t*t, .16 + j*.48 + t*t*.94, t*2.03-.96]));
    }
  },
  'peeling wake ribbons': recipes.motion,
  // tech
  'interleaved bus bars': (g) => {
    for (const side of [-1, 1]) {
      g.plate([side * 0.83, 0.12, 0], 0.31, 0.43, 1.26);
      for (let j = 0; j < 5; j++)
        g.plate([side * 0.29, 0.19 + j * 0.035, (j - 2) * 0.23 + side * 0.075], 0.97, 0.095, 0.087);
    }
  },
  'misaligned phase plates': (g) => {
    for (let j = -1; j <= 1; j++) {
      g.plate([j * 0.62, 0.17, j * 0.18], 0.36, 0.76 + 0.31 * Math.cos(j), 0.13, j * 0.24);
      g.trail(
        path(8, (t) => [j * 0.62 + 0.12 * Math.sin(t * 5), 0.27 + t * 0.51, j * 0.13 + 0.1 + j * t * 0.24]),
        0.036,
        0.032,
        4,
      );
    }
  },
  'etched conductor vias': (g) => {
    recipes.tech(g);
    for (let i=-3; i<=3; i++) {
      g.plate([i*.28,.12,-1.15], .15, i%2 ? .21 : .42, .15);
    }
  },
  // force
  'riveted force panels': (g) => {
    for(let i=-2;i<=2;i++) {
      const x=i*.47,z=-.08*i*i,h=1.4-.12*i*i;
      g.plate([x,.09,z],.41,h,.105,.16);
      for(const s of [-1,1]) g.blister([x,.09+h*(.5+s*.33),z+.16],.077);
    }
  },
  'telescoping dampers': (g) => dampers(g, 5),
  'depressed pressure keys': (g) => {
    for (let i = -2; i <= 2; i++)
      {
        const x=i*.47;
        g.crag([x,.06,0],[x,.76,0],.105,6);
        g.plate([x,.71,0],.4,.16,.58);
      }
  },
  reed: recipes.sound,
  curtain: (g) => plates(g, 8, 0.4, 0.05),
};

export function createReactionForms() {
  const forms = new Map();
  for (const [form, recipe] of Object.entries(productForms)) {
    const geometry = builder();
    recipe(geometry);
    forms.set(form, geometry.finish());
  }
  return forms;
}
