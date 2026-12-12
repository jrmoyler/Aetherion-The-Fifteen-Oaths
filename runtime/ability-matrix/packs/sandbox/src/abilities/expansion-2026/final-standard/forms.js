import {
  CatmullRomCurve3,
  Color,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  Shape,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';

import { finishMaterial } from './finishes.js';

const tau = Math.PI * 2;
function silhouette(outline, thickness = 0.16) {
  const shape = new Shape();
  outline.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.closePath();
  return new ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.045,
    bevelThickness: 0.04,
  });
}
function spindle(layers, sides, twist = 0) {
  const geometry = new LatheGeometry(
    layers.map(([r, y]) => new Vector2(r, y)),
    sides,
  );
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = twist * p.getY(i),
      x = p.getX(i),
      z = p.getZ(i);
    p.setXYZ(i, Math.cos(a) * x - Math.sin(a) * z, p.getY(i), Math.sin(a) * x + Math.cos(a) * z);
  }
  geometry.computeVertexNormals();
  return geometry;
}
function cord(points, thickness = 0.06) {
  return new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), 36, thickness, 6, false);
}
function arc(radius, sweep, y = 0, rise = 0, waves = 0) {
  return Array.from({ length: 23 }, (_, i) => {
    const u = i / 22,
      a = sweep * (u - 0.5);
    return [Math.sin(a) * radius, y + rise * Math.sin(u * Math.PI * (waves || 1)), Math.cos(a) * radius];
  });
}
const motifs = {
  lithicMomentum(add) {
    // A laminar wheel of interlocking basalt plates, cracked through its axle.
    for (let i = 0; i < 9; i++) {
      const blade = add(
        silhouette(
          [
            [-0.55, 0.65],
            [-0.78, 1.18],
            [-0.42, 1.55],
            [0.22, 1.64],
            [0.55, 1.28],
            [0.36, 0.8],
          ],
          0.85,
        ),
        i % 3 === 0 ? 1 : 0,
      );
      blade.userData.segment = i;
      blade.rotation.z = (i * tau) / 9;
      blade.position.z = -0.42;
    }
    const axle = add(
      spindle(
        [
          [0.04, -0.64],
          [0.41, -0.49],
          [0.52, -0.15],
          [0.48, 0.3],
          [0.27, 0.62],
          [0.04, 0.66],
        ],
        8,
      ),
      2,
    );
    axle.rotation.x = Math.PI / 2;
    for (const side of [-1, 1]) {
      const rim = add(cord(arc(1.04, tau * 0.995), 0.077), 1);
      rim.rotation.x = Math.PI / 2;
      rim.position.z = side * 0.57;
      for (let i = 0; i < 6; i++) {
        const pin = add(
          silhouette(
            [
              [-0.07, 0.41],
              [-0.13, 0.95],
              [0.08, 1.02],
              [0.12, 0.53],
            ],
            0.12,
          ),
          1,
        );
        pin.rotation.z = (i * tau) / 6;
        pin.position.z = side * 0.47;
      }
    }
  },
  diamondRemembrance(add) {
    for (let i = 0; i < 7; i++) {
      const a = (i * tau) / 7;
      const shard = add(
        spindle(
          [
            [0, -0.36],
            [0.33, 0],
            [0.46, 1.13],
            [0.27, 1.4],
            [0, 2.02],
          ],
          5,
          0.21,
        ),
        i % 2 ? 1 : 0,
      );
      shard.userData.facet = a;
      shard.position.set(1.18 * Math.sin(a), 0.3, 1.18 * Math.cos(a));
      shard.rotation.set(0.36 * Math.cos(a), a, -0.36 * Math.sin(a));
    }
    for (let i = 0; i < 7; i++) {
      const angle = (i * tau) / 7;
      const branch = add(
        cord(
          [
            [0, 0.45, 0],
            [0.25, 0.71, 0.07],
            [0.44, 0.88, -0.06],
            [0.68, 1.05, 0.03],
            [1.12, 1.38, 0],
          ],
          0.045,
        ),
        2,
      );
      branch.rotation.y = angle;
    }
    const diamond = add(
      spindle(
        [
          [0.01, -0.95],
          [0.81, 0.13],
          [0.59, 0.5],
          [0.24, 0.65],
          [0.01, 0.72],
        ],
        8,
      ),
      2,
    );
    diamond.position.y = 1.45;
    diamond.userData.gem = true;
  },
  antiphase(add) {
    for (const side of [-1, 1]) {
      const fork = add(
        silhouette(
          [
            [-0.72, 2.48],
            [-0.62, 0.94],
            [-0.18, 0.63],
            [-0.16, 0.02],
            [0.17, 0.02],
            [0.19, 0.64],
            [0.67, 0.96],
            [0.72, 2.48],
            [0.52, 2.48],
            [0.41, 1.14],
            [0, 0.94],
            [-0.41, 1.15],
            [-0.52, 2.48],
          ],
          0.25,
        ),
        0,
      );
      fork.userData.fork = side;
      fork.position.set(side * 0.96, 0, -0.13);
      fork.rotation.z = -side * 0.18;
      const wave = add(
        cord(
          Array.from({ length: 19 }, (_, i) => [
            (i - 9) * 0.13,
            1.5 + side * 0.25 * Math.sin(i * 0.78),
            side * 0.24,
          ]),
          0.061,
        ),
        2,
      );
      wave.position.z = 0.24;
      for (const t of [-1, 1]) {
        const cap = add(
          spindle(
            [
              [0.05, -0.22],
              [0.16, -0.17],
              [0.19, 0],
              [0.13, 0.19],
              [0.025, 0.3],
            ],
            8,
          ),
          1,
        );
        fork.add(cap);
        cap.position.set(t * 0.64, 2.47, 0.12);
      }
    }
  },
  daybreakExposure(add) {
    for (let i = 0; i < 12; i++) {
      const ray = add(
        silhouette(
          [
            [-0.14, 0.58],
            [-0.19, 0.87],
            [0.07, i % 2 ? 1.47 : 1.83],
            [0.19, 1.03],
            [0.12, 0.56],
          ],
          0.18,
        ),
        i % 2 ? 0 : 1,
      );
      ray.userData.ray = i;
      ray.rotation.z = (i * tau) / 12;
      ray.position.y = 1.74;
    }
    for (const rad of [0.67, 0.89]) {
      const rim = add(cord(arc(rad, tau * 0.996), 0.059), 1);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(0, 1.74, 0.26);
    }
    for (let i = 0; i < 6; i++) {
      const blade = add(
        silhouette(
          [
            [-0.16, 0.8],
            [0.42, 0.7],
            [0.52, 0.28],
            [0.1, 0.03],
            [-0.15, 0.15],
            [0.04, 0.39],
          ],
          0.065,
        ),
        i % 2 ? 0 : 1,
      );
      blade.userData.irisBlade = i;
      blade.position.y = 1.74;
      blade.position.z = 0.3;
    }
    const glint = add(
      spindle(
        [
          [0.01, -0.12],
          [0.13, -0.02],
          [0.15, 0.03],
          [0.01, 0.14],
        ],
        8,
      ),
      2,
    );
    glint.rotation.x = Math.PI / 2;
    glint.position.y = 1.74;
    glint.userData.sunCore = true;
  },
  absolution(add) {
    add(
      spindle(
        [
          [0.01, 0],
          [0.74, 0.05],
          [0.78, 0.18],
          [0.53, 0.25],
          [0.14, 0.4],
          [0.13, 1],
          [0.4, 1.15],
          [0.84, 1.37],
          [1.03, 1.89],
          [0.98, 2.04],
          [0.83, 1.98],
          [0.64, 1.57],
          [0.29, 1.38],
          [0.01, 1.37],
        ],
        16,
      ),
      0,
    );
    for (const side of [-1, 1]) {
      add(
        cord(
          [
            [side * 0.72, 1.5, 0],
            [side * 1.29, 1.62, 0.05],
            [side * 1.49, 2.25, 0],
            [side * 1.06, 2.06, 0],
            [side * 0.93, 1.94, 0],
          ],
          0.1,
        ),
        1,
      ).position.y = -0.03;
    }
    for (let i = 0; i < 4; i++) {
      const wisp = add(
        cord(
          Array.from({ length: 17 }, (_, j) => {
            const u = j / 16,
              angle = i * Math.PI * 0.5 + u * 3,
              spread = 0.55 * (1 - u) + 0.12;
            return [Math.cos(angle) * spread, 1.83 + u * 0.93, Math.sin(angle) * spread];
          }),
          0.035,
        ),
        2,
      );
      wisp.userData.incense = i;
    }
    for (let i = 0; i < 10; i++) {
      const rib = add(
        cord(
          [
            [0.21, 0.38, 0],
            [0.22, 0.88, 0],
            [0.46, 1.16, 0.11],
            [0.82, 1.5, 0.09],
            [1.02, 1.91, 0],
          ],
          0.048,
        ),
        1,
      );
      rib.rotation.y = (i * tau) / 10;
    }
    add(
      spindle(
        [
          [0.01, 1.32],
          [0.56, 1.63],
          [0.75, 1.9],
          [0.16, 1.98],
          [0.01, 2.35],
        ],
        12,
        0.7,
      ),
      2,
    );
  },
  lagrangeTrap(add) {
    for (let i = 0; i < 3; i++) {
      const track = add(cord(arc(1.55, tau * 0.91, 0), 0.085), i === 1 ? 1 : 0);
      track.position.y = 1.6;
      track.rotation.set(0.52 + i * 0.91, 0, 0.3 + i * 0.82);
      const weight = add(
        spindle(
          [
            [0, -0.42],
            [0.35, -0.12],
            [0.38, 0.11],
            [0, 0.4],
          ],
          6,
        ),
        2,
      );
      weight.userData.orbit = i;
      weight.position.set(
        1.25 * Math.sin((i * tau) / 3),
        1.54 + 0.55 * Math.cos((i * tau) / 3),
        1.2 * Math.cos((i * tau) / 3),
      );
    }
    const core = add(
      spindle(
        [
          [0, -0.67],
          [0.48, -0.2],
          [0.61, 0],
          [0.42, 0.31],
          [0, 0.67],
        ],
        9,
        0.65,
      ),
      1,
    );
    core.position.y = 1.6;
  },
  spatialExcision(add) {
    // Slivers shear in opposite directions along the cut, leaving an open
    // negative-space slot between the main shards.
    for (let i = 0; i < 10; i++) {
      const splinter = add(
        spindle(
          [
            [0.01, -0.18],
            [0.11, -0.11],
            [0.16, 0.07],
            [0.03, 0.23],
          ],
          4,
          0.65,
        ),
        i % 3 === 0 ? 2 : 1,
      );
      splinter.userData.sliver = i;
    }
    for (const side of [-1, 1]) {
      const blade = add(
        silhouette(
          [
            [0, 0],
            [-0.28, 0.58],
            [-0.22, 1.22],
            [-0.73, 1.82],
            [-0.48, 2.15],
            [-0.71, 2.61],
            [-0.17, 3.05],
            [-0.09, 2.18],
            [0.22, 1.63],
            [0.06, 1.01],
            [0.32, 0.42],
          ],
          0.34,
        ),
        0,
      );
      blade.userData.rift = side;
      blade.position.set(side * 0.49, 0, 0);
      // The lips peel away from the centre rather than intersecting
      // into one opaque plaque when viewed down the cast axis.
      blade.scale.x = -side;
      const cut = add(
        cord(
          [
            [0.27, 0.42, 0.36],
            [0.07, 1.01, 0.36],
            [0.22, 1.63, 0.36],
            [-0.09, 2.18, 0.36],
            [-0.17, 3.05, 0.36],
          ],
          0.061,
        ),
        2,
      );
      blade.add(cut);
    }
  },
  paradoxAudience(add) {
    for (let i = 0; i < 3; i++) {
      const a = (i * tau) / 3,
        root = new Group();
      const face = add(
        spindle(
          [
            [0.03, -0.46],
            [0.25, -0.28],
            [0.45, 0.05],
            [0.55, 0.58],
            [0.43, 0.8],
            [0.03, 0.87],
          ],
          10,
        ),
        0,
      );
      face.scale.z = 0.77;
      face.parent.add(root);
      root.add(face);
      root.userData.mask = i;
      root.position.set(1.24 * Math.sin(a), 1.55, 1.24 * Math.cos(a));
      root.rotation.y = a;
      const nose = add(
        spindle(
          [
            [0.01, -0.18],
            [0.13, -0.04],
            [0.09, 0.29],
            [0.025, 0.45],
          ],
          4,
        ),
        1,
      );
      nose.position.set(0, 0.11, 0.4);
      nose.scale.z = 1.8;
      root.add(nose);
      for (const side of [-1, 1]) {
        // Each cheek turns around the skull. The bronze rim and temple ring
        // remain visible when an orbiting witness turns its profile.
        const cheek = add(
          silhouette(
            [
              [-0.16, 0.17],
              [0.04, 0.03],
              [0.14, 0.16],
              [0.07, -0.15],
              [-0.09, -0.31],
            ],
            0.07,
          ),
          1,
        );
        cheek.position.set(side * 0.32, 0.05, 0.31);
        cheek.scale.x = side;
        cheek.rotation.y = side * 0.43;
        root.add(cheek);
        const brow = add(
          cord(
            [
              [side * 0.04, 0.48, 0.42],
              [side * 0.22, 0.58 + i * 0.045, 0.42],
              [side * 0.48, 0.59, 0.19],
              [side * 0.58, 0.49, -0.07],
            ],
            0.077,
          ),
          1,
        );
        root.add(brow);
        const eye = add(
          cord(
            [
              [side * 0.1, 0.38, 0.43],
              [side * 0.22, 0.37, 0.44],
              [side * 0.33, 0.42, 0.37],
            ],
            0.031,
          ),
          2,
        );
        root.add(eye);
        const band = add(
          cord(
            [
              [side * 0.4, 0.52, 0.17],
              [side * 0.52, 0.53, -0.08],
              [side * 0.5, 0.37, -0.25],
              [side * 0.36, 0.27, -0.3],
            ],
            0.076,
          ),
          1,
        );
        root.add(band);
        const crest = add(
          spindle(
            [
              [0.12, 0],
              [0.14, 0.16],
              [0.02, 0.34 + 0.13 * i],
            ],
            5,
          ),
          1,
        );
        crest.position.set(side * (0.26 + i * 0.04), 0.69, -0.04);
        crest.rotation.z = -side * (0.24 + i * 0.12);
        root.add(crest);
      }
      const veil = add(
        silhouette(
          [
            [-0.39, -0.06],
            [-0.57, -0.52],
            [-0.5, -1.28],
            [-0.15, -0.95],
            [0, -1.37],
            [0.27, -0.94],
            [0.41, -1.13],
            [0.49, -0.52],
            [0.26, -0.1],
          ],
          0.11,
        ),
        1,
      );
      root.add(veil);
    }
  },
  inertiaVerdict(add) {
    for (const side of [-1, 1]) {
      const rail = add(
        silhouette(
          [
            [-1.74, 0],
            [-1.86, 0.2],
            [-1.55, 0.4],
            [1.22, 0.4],
            [1.23, 0.68],
            [1.91, 0.28],
            [1.24, -0.12],
            [1.21, 0.02],
          ],
          0.2,
        ),
        0,
      );
      rail.position.x = side * 0.86;
      rail.rotation.y = Math.PI / 2;
      const rim = add(
        cord(
          [
            [side * 0.83, 0.44, -1.48],
            [side * 0.83, 0.44, 1.15],
            [side * 0.83, 0.58, 1.36],
          ],
          0.051,
        ),
        2,
      );
      rim.position.y = 0.02;
      for (const z of [-1.15, 0, 1.15]) {
        const cross = add(
          cord(
            [
              [0, 0.14, z + 0.17],
              [side * 0.41, 0.14, z],
              [side * 0.9, 0.15, z - 0.22],
            ],
            0.085,
          ),
          1,
        );
        cross.position.y = 0.04;
      }
      for (let i = 0; i < 4; i++) {
        const jaw = add(
          silhouette(
            [
              [-0.32, 0],
              [-0.29, 0.5],
              [-0.02, 0.91],
              [0.41, 1.21],
              [0.17, 0.58],
              [0.16, 0.06],
            ],
            0.18,
          ),
          i % 2 ? 1 : 0,
        );
        jaw.userData.jaw = side;
        jaw.position.set(side * 0.94, 0.16, (i - 1.5) * 0.76);
        jaw.scale.x = -side;
        const bevel = add(
          cord(
            [
              [-0.22, 0.45, 0.23],
              [-0.04, 0.71, 0.23],
              [0.28, 1.03, 0.23],
            ],
            0.034,
          ),
          2,
        );
        jaw.add(bevel);
      }
    }
  },
};

export function createForm(id, palette) {
  const group = new Group(),
    geometries = [];
  const materials = palette.map(
    (c, i) =>
      new MeshStandardMaterial({
        color: new Color(c),
        emissive: new Color(c),
        emissiveIntensity: [0.28, 0.62, 1.55][i],
        metalness: [0.52, 0.62, 0.18][i],
        roughness: [0.48, 0.26, 0.18][i],
        flatShading: true,
        side: DoubleSide,
      }),
  );
  materials.forEach((m, i) => finishMaterial(id, m, materials[1].color, i));
  const add = (geometry, i) => {
    geometries.push(geometry);
    const mesh = new Mesh(geometry, materials[i]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  motifs[id](add, group);
  return {
    group,
    materials,
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
