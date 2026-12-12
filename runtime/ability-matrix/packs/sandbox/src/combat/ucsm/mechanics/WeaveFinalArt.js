// Cut profiles are the side elevations of the actual mechanisms. Bevels,
// machined inlay, and material sharing come from WeaveSculptures' plate pool.
export const CIRCUIT_PROFILES = {
  void: [
    [-0.5, 0],
    [-0.62, 0.28],
    [-0.31, 1.52],
    [-0.02, 2.1],
    [0.13, 2.12],
    [-0.05, 1.15],
    [0.28, 0.55],
    [0.07, 0.4],
    [-0.14, 0.73],
    [-0.12, 0.26],
    [0.15, 0.06]
  ],
  blood: [
    [-0.27, 0],
    [-0.42, 0.4],
    [-0.29, 0.78],
    [-0.61, 1.36],
    [-0.49, 1.68],
    [-0.18, 1.48],
    [-0.14, 1.9],
    [0.06, 2.08],
    [0.2, 1.71],
    [0.59, 1.48],
    [0.46, 1.06],
    [0.08, 0.84],
    [0.24, 0.39],
    [0.16, 0.05]
  ],
  arcane: [
    [-0.36, 0],
    [-0.43, 0.18],
    [-0.14, 0.4],
    [-0.19, 0.98],
    [-0.61, 1.32],
    [-0.58, 1.55],
    [-0.12, 1.34],
    [-0.04, 2.11],
    [0.16, 1.99],
    [0.21, 1.59],
    [0.52, 1.79],
    [0.63, 1.64],
    [0.19, 1.2],
    [0.22, 0.52],
    [0.48, 0.13],
    [0.31, 0.01]
  ],
  illusion: [
    [-0.68, 0],
    [-0.71, 1.62],
    [0.21, 2.12],
    [0.58, 1.93],
    [-0.44, 1.44],
    [-0.43, 0.42],
    [0.42, 0.8],
    [0.62, 0.61],
    [-0.53, 0.03]
  ],
  time: [
    [-0.49, 0],
    [-0.52, 0.21],
    [-0.35, 0.31],
    [-0.31, 0.91],
    [-0.08, 1.13],
    [-0.43, 1.54],
    [-0.52, 1.99],
    [-0.25, 2.04],
    [-0.19, 1.61],
    [0.09, 1.19],
    [0.11, 0.99],
    [-0.11, 0.78],
    [-0.08, 0.28],
    [0.31, 0.13],
    [0.31, 0.01]
  ],
  motion: [
    [-0.36, 0.05],
    [-0.55, 0.22],
    [-0.12, 0.63],
    [-0.38, 0.65],
    [0.07, 1.36],
    [-0.16, 1.31],
    [0.6, 2.09],
    [0.29, 1.39],
    [0.56, 1.5],
    [0.16, 0.75],
    [0.45, 0.91],
    [-0.04, 0.26]
  ],
  tech: [
    [-0.42, 0],
    [-0.42, 0.18],
    [-0.21, 0.28],
    [-0.21, 0.68],
    [-0.35, 0.68],
    [-0.35, 1.02],
    [-0.19, 1.02],
    [-0.19, 1.68],
    [-0.55, 1.78],
    [-0.55, 1.98],
    [0.38, 1.98],
    [0.52, 1.77],
    [0.13, 1.66],
    [0.13, 0.38],
    [0.37, 0.24],
    [0.37, 0.02]
  ],
  force: [
    [-0.67, 0],
    [-0.69, 0.25],
    [-0.45, 0.44],
    [-0.11, 1.59],
    [-0.43, 1.87],
    [-0.34, 2.03],
    [0.24, 1.66],
    [0.16, 1.36],
    [0.55, 0.29],
    [0.62, 0.08],
    [0.38, 0.04],
    [0.02, 1.18],
    [-0.28, 0.34],
    [-0.19, 0.11]
  ]
};

import { inkMass, riftSlit, mirrorPane } from './ElementIdentityParts.js';

export function buildCircuitSculpture(style, { v, frame, plate, gem, hoop, key, rail }) {
  const box = (x, y, z, sx, sy, sz, mat = rail) => v.mesh('box', mat, frame, x, y, z, sx, sy, sz);
  const ball = (x, y, z, sx, sy = sx, sz = sx, mat = rail) => v.mesh('sphere', mat, frame, x, y, z, sx, sy, sz);
  const vane = (x, y, z, yaw, sx, sy, sz, material) => {
    const section = plate(frame, x, y, z, sx, sy, sz, material);
    section.rotation.y = yaw;
    return section;
  };
  if (style === 'void') {
    for (const side of [-1, 1]) {
      vane(side * 0.15, 0.14, 0, side > 0 ? 0 : Math.PI, 1, 1.03, 1.6);
      const blade = vane(side * 0.3, 0.36, -0.13, side > 0 ? 0 : Math.PI, 0.67, 0.78, 0.8, 'steel');
      blade.rotation.z = side * 0.17;
    }
    ball(0, 1.45, 0.03, 0.23, 0.35, 0.12, 'iron');
    hoop(0.36, 1.45, Math.PI / 2);
    // The node is a tear: a tall black slit with a pale lip between the blades, with a black mass pooled in it.
    riftSlit(v, frame, 0, 1.45, 0.08, 0.72, 0.1);
    inkMass(v, frame, 0, 0.55, 0, 0.2, 3, 9);
  } else if (style === 'blood') {
    for (let i = 0; i < 3; i++) vane(0, 0.11, 0, (i * Math.PI * 2) / 3, 0.72, 0.94, 1.2);
    const heart = ball(0.03, 1.14, 0, 0.37, 0.45, 0.27);
    heart.rotation.z = -0.31;
    heart.userData.weavePulse = { phase: 0, base: heart.scale.clone(), amount: 0.16 };
    for (let i = 0; i < 4; i++) {
      const x = 0.35 * (i % 2 ? 1 : -1);
      ball(x, 1.31 + i * 0.13, 0, 0.09, 0.18, 0.09, 'bronze');
    }
  } else if (style === 'arcane') {
    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI * 2) / 3;
      vane(0, 0.1, 0, angle, 0.84, 0.79 + i * 0.16, 1.1);
      const stone = gem(frame, Math.sin(angle) * 0.47, 1.36 + i * 0.22, Math.cos(angle) * 0.47, 0.13, 0.22);
      stone.rotation.z = 0.785;
      box(0, 0.24 + i * 0.19, 0, 0.31 - i * 0.03, 0.04, 0.31 - i * 0.03, 'bronze').rotation.y = angle;
    }
  } else if (style === 'illusion') {
    for (let i = 0; i < 3; i++)
      vane(
        i * 0.12 - 0.13,
        0.14 + i * 0.12,
        i * -0.13,
        0,
        1 - i * 0.14,
        1 - i * 0.13,
        1,
        i === 1 ? 'bronze' : key
      );
    for (const x of [-0.43, 0.38]) {
      const beam = box(x, 1.01, 0.2, 0.05, 1.14, 0.05);
      beam.rotation.z = x;
    }
    gem(frame, 0, 1.16, 0.15, 0.14, 0.23);
    // Glass the node twice: a framed pane stands in the doorway the beams pass through.
    mirrorPane(v, frame, 0, 1.0, 0.3, 0.5, 1.0, 0.25, 0);
    mirrorPane(v, frame, 0.34, 0.86, -0.1, 0.36, 0.78, -0.4, 0.1);
  } else if (style === 'time') {
    for (const sign of [-1, 1]) vane(sign * 0.1, 0.12, 0, sign > 0 ? 0 : Math.PI, 0.95, 0.98, 1.35);
    for (const sign of [-1, 1]) {
      const bulb = v.mesh('shard', rail, frame, 0, 1.1 + sign * 0.26, 0, 0.31, 0.35, 0.31);
      bulb.rotation.y = 0.5;
    }
    for (let i = 0; i < 4; i++) ball(0, 0.99 + i * 0.07, 0.05, 0.03);
    hoop(0.37, 1.97, 0.18, 'bronze');
    hoop(0.42, 0.35, 0.08, 'bronze');
  } else if (style === 'motion') {
    for (let i = 0; i < 3; i++)
      vane(
        -0.15 + i * 0.13,
        0.11 + i * 0.14,
        -i * 0.15,
        0.17,
        1 - i * 0.09,
        1 - i * 0.12,
        1.5,
        i === 1 ? 'steel' : key
      );
    for (let i = 0; i < 3; i++) {
      const fin = box(0.04 + i * 0.14, 0.6 + i * 0.35, 0.23, 0.39, 0.07, 0.05);
      fin.rotation.z = 0.62;
    }
    ball(-0.27, 0.43, 0.2, 0.16, 0.16, 0.07);
  } else if (style === 'tech') {
    vane(0, 0.12, 0, 0, 0.81, 0.98, 1.5);
    vane(0.14, 0.13, -0.16, Math.PI, 0.65, 0.7, 1.1, 'steel');
    for (const x of [-0.28, 0.28]) {
      box(x, 1.65, 0.16, 0.26, 0.3, 0.23, 'iron');
      ball(x, 1.66, 0.29, 0.11, 0.11, 0.065);
      for (let i = 0; i < 3; i++) box(x, 0.64 + i * 0.14, 0.14, 0.31, 0.04, 0.07, 'bronze');
    }
  } else if (style === 'force') {
    for (let i = 0; i < 3; i++) vane(0, 0.1, 0, (i * Math.PI * 2) / 3, 0.85, 1, 1.58);
    for (let i = 0; i < 4; i++) hoop(0.37 - i * 0.025, 0.78 + i * 0.14, 0.03, i % 2 ? 'iron' : rail);
    ball(0, 1.68, 0, 0.22, 0.28, 0.22);
  } else return false;
  return true;
}

export function buildCircuitBeat(v, g, data, material, beam, energise) {
  const style = data.uid.split('/').at(-1);
  const phase = data.circuitPhase;
  const start = data.position;
  const relative = (p, y) => [p[0] - start[0], y, p[2] - start[2]];
  const ring = (r, y, tilt = 0) => {
    const n = v.ring(g, material, r, y);
    n.rotation.z = tilt;
    energise(n);
    return n;
  };
  const rays = data.rays ?? [];
  const solid = (shape, mat, pos, size) => v.mesh(shape, mat, g, ...pos, ...size);
  const rod = (a, b, r, mat = rail) => {
    const d = v.vector(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      len = d.length();
    if (len < 0.001) return;
    const mesh = solid(
      'box',
      mat,
      a.map((x, i) => (x + b[i]) / 2),
      [r, r, len]
    );
    mesh.quaternion.setFromUnitVectors(v.vector(0, 0, 1), d.normalize());
    return mesh;
  };
  const rail = material + '-rail';
  const mark = (p, r, height, mat = rail) => solid('shard', mat, p, [r, height, r]);
  const gold = 'bronze';
  const trace = (a, b, lift, mat = rail) => {
    const points = Array.from({ length: 8 }, (_, i) => {
      const u = i / 7;
      return [
        a[0] + (b[0] - a[0]) * u,
        a[1] + (b[1] - a[1]) * u + Math.sin(u * Math.PI) * lift,
        a[2] + (b[2] - a[2]) * u
      ];
    });
    for (let i = 1; i < points.length; i++) rod(points[i - 1], points[i], 0.075, mat);
    return points;
  };
  // The incoming drill uses the real hostile source. A faceted bolt is whole
  // before contact; the two outer halves fly apart perpendicular to its path.
  if (style === 'nullspace-topology' && data.source) {
    const from = relative(data.source, 2.35),
      end = [0, 2.06, 0];
    const dx = from[0],
      dz = from[2],
      len = Math.max(0.01, Math.hypot(dx, dz));
    const along = [dx / len, 0, dz / len],
      side = [-along[2], 0, along[0]];
    const spot = (u, v, y) => [u * along[0] + v * side[0], y, u * along[2] + v * side[2]];
    if (phase === 'trigger') {
      const rear = spot(2.3, 0, 2.48),
        nose = spot(0.53, 0, 2.14);
      rod(rear, nose, 0.24, 'steel');
      for (const sign of [-1, 1]) {
        rod(spot(2.42, 0.38 * sign, 2.58), spot(1.19, 0, 2.25), 0.18, rail);
        rod(spot(3.0, 0.32 * sign, 2.69), spot(2.05, 0.26 * sign, 2.46), 0.09, rail);
      }
      mark(nose, 0.24, 0.31, rail);
      beam(from, rear, 0.5);
    } else {
      for (const sign of [-1, 1]) {
        rod(spot(0.42, 0.59 * sign, 2.05), spot(1.56, 1.08 * sign, 2.64), 0.31, 'steel');
        rod(spot(0.53, 0.67 * sign, 2.23), spot(1.76, 1.27 * sign, 2.88), 0.16, rail);
        for (let i = 0; i < 4; i++)
          mark(spot(0.43 + i * 0.18, sign * (1.0 + i * 0.22), 1.38 + (i % 2) * 0.45), 0.1, 0.16, rail);
      }
      rod(spot(0.3, -1.12, 1.04), spot(0.3, 1.08, 3.26), 0.13, rail);
      beam(spot(0.3, -1.35, 0.85), spot(0.3, 1.31, 3.47), 0.8);
    }
    return;
  }
  if (phase === 'trigger') {
    for (const p of rays) beam(relative(p, 1.65), [0, 1.01, 0], 0.34);
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3,
        x = 0.78 * Math.cos(a),
        z = 0.78 * Math.sin(a);
      rod([x, 0.17, z], [x + 0.22 * Math.cos(a), 0.78, z + 0.22 * Math.sin(a)], 0.11);
    }
    return;
  }
  if (style === 'hemodynamic-conduit') {
    const points = trace([0, 1, 0], relative(rays.at(-1), 1.22), 1.56, material);
    for (let i = 1; i < points.length - 1; i++)
      solid('sphere', i % 2 ? rail : material, points[i], [0.16, 0.22, 0.16]);
    for (const sign of [-1, 1]) trace([0.23 * sign, 0.55, 0], [0, 2.1, 0.12], 0.32);
  } else if (style === 'runic-compiler') {
    const tint =
      { time: 'gold', frost: 'ice', storm: 'storm', force: 'force', fire: 'fire', arcane: 'crystal' }[
        data.element
      ] ?? rail;
    const stroke = (points) => {
      for (let i = 1; i < points.length; i++) rod([...points[i - 1], 0.12], [...points[i], 0.12], 0.14, tint);
    };
    if (data.element === 'storm') {
      stroke([
        [0.44, 3.1],
        [-0.52, 2.19],
        [0.28, 2.16],
        [-0.53, 1.1]
      ]);
      stroke([
        [-0.25, 2.46],
        [-0.75, 2.43],
        [-1.12, 1.93]
      ]);
      stroke([
        [0.04, 1.83],
        [0.51, 1.75],
        [0.84, 1.39]
      ]);
    } else if (data.element === 'time') {
      const ring = v.ring(g, tint, 0.83, 2.08);
      ring.rotation.x = 0;
      stroke([
        [-0.07, 2.78],
        [-0.07, 2.02],
        [0.51, 1.83]
      ]);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        stroke([
          [Math.cos(a) * 0.94, 2.08 + Math.sin(a) * 0.94],
          [Math.cos(a) * 0.7, 2.08 + Math.sin(a) * 0.7]
        ]);
      }
    } else if (data.element === 'frost') {
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3,
          x = Math.cos(a),
          y = Math.sin(a);
        stroke([
          [0, 2.05],
          [x, 2.05 + y]
        ]);
        stroke([
          [x * 0.56 - y * 0.18, 2.05 + y * 0.56 + x * 0.18],
          [x * 0.71, 2.05 + y * 0.71],
          [x * 0.56 + y * 0.18, 2.05 + y * 0.56 - x * 0.18]
        ]);
      }
    } else if (data.element === 'fire') {
      stroke([
        [-0.58, 1.24],
        [-0.7, 1.79],
        [-0.29, 2.26],
        [-0.44, 2.75],
        [0.13, 2.49],
        [0.35, 3.13],
        [0.68, 2.12],
        [0.39, 1.3],
        [-0.58, 1.24]
      ]);
    } else if (data.element === 'force') {
      stroke([
        [-0.69, 2.72],
        [0, 2.91],
        [0.69, 2.72],
        [0.55, 1.89],
        [0, 1.24],
        [-0.55, 1.89],
        [-0.69, 2.72]
      ]);
      stroke([
        [-0.32, 2.24],
        [0.32, 2.24]
      ]);
    } else {
      stroke([
        [-0.86, 2.05],
        [0, 2.85],
        [0.78, 2.06],
        [0.25, 1.81],
        [0.04, 1.01],
        [-0.23, 1.79],
        [-0.86, 2.05]
      ]);
    }
    for (const p of data.terminals) trace(relative(p, 1.57), [0, 1.8, 0], 0.45, tint);
  } else if (style === 'impossible-geometry') {
    const path = [
      [-0.68, 0.09, 0],
      [-0.68, 2.23, 0],
      [0.06, 2.63, 0],
      [0.77, 2.2, 0],
      [0.77, 0.09, 0]
    ];
    for (const depth of [0, 0.6])
      for (let i = 1; i < path.length; i++) {
        const offset = (p) => [p[0] + depth * 0.22, p[1], p[2] + depth];
        rod(offset(path[i - 1]), offset(path[i]), 0.13, depth ? material : rail);
      }
    // A faceted apparition occupies the false doorway the attacker chose.
    solid('shard', rail, [0, 1.05, 0.12], [0.25, 0.57, 0.16]);
    solid('sphere', rail, [0, 1.73, 0.12], [0.16, 0.19, 0.16]);
    for (const sign of [-1, 1]) {
      rod([sign * 0.16, 1.28, 0.1], [sign * 0.38, 0.93, 0.03], 0.11);
      rod([sign * 0.13, 0.77, 0.1], [sign * 0.23, 0.21, 0.18], 0.14);
    }
  } else if (style === 'chronometric-lattice') {
    const before = relative(rays[0], 1.45),
      after = relative(rays.at(-1), 1.45);
    trace(before, after, 1.16);
    const center = [0, 1.68, 0],
      r = 1.0;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      rod(
        [Math.cos(a) * r, center[1] + Math.sin(a) * r, 0],
        [Math.cos(a) * r * 0.81, center[1] + Math.sin(a) * r * 0.81, 0],
        i % 3 ? 0.065 : 0.12
      );
    }
    rod(center, [0.59, 2.18, 0], 0.13);
    rod(center, [-0.18, 2.44, 0], 0.1, gold);
    const dial = v.ring(g, rail, 1.03, 1.68);
    dial.rotation.x = 0;
  } else if (style === 'vector-rail') {
    const a = relative(rays[0], 0.53),
      b = relative(rays.at(-1), 0.53);
    const len = Math.max(0.01, Math.hypot(b[0] - a[0], b[2] - a[2])),
      dx = (b[0] - a[0]) / len,
      dz = (b[2] - a[2]) / len;
    for (const side of [-1, 1])
      rod(
        [a[0] - dz * 0.45 * side, 0.52, a[2] + dx * 0.45 * side],
        [b[0] - dz * 0.45 * side, 0.52, b[2] + dx * 0.45 * side],
        0.15
      );
    for (let i = 0; i < 4; i++) {
      const x = a[0] + ((b[0] - a[0]) * i) / 3,
        z = a[2] + ((b[2] - a[2]) * i) / 3;
      for (const sign of [-1, 1])
        rod([x - dz * 0.5 * sign, 0.78, z + dx * 0.5 * sign], [x + dx * 0.4, 0.98, z + dz * 0.4], 0.12);
    }
  } else if (style === 'distributed-combat-network') {
    for (const point of rays) {
      const antenna = relative(point, 1.95);
      trace(antenna, [0, 1.71, 0], 1.17);
      solid('sphere', rail, antenna, [0.19, 0.19, 0.19]);
    }
    for (const x of [-0.51, 0.51])
      for (const z of [-0.51, 0.51]) {
        rod([x * 0.42, 1.71, z], [x, 1.71, z], 0.13);
        rod([x, 1.71, z], [x, 2.18, z], 0.13);
      }
  } else {
    for (const point of data.terminals) {
      const brace = relative(point, 1.67);
      trace(brace, [0, 1.08, 0], 0.72, gold);
      beam(brace, [0, 1.08, 0], 0.88);
    }
    for (let i = 0; i < 3; i++) {
      const n = v.ring(g, rail, 0.53 + i * 0.24, 0.47 + i * 0.43);
      n.rotation.z = 0.28 + i * 0.19;
    }
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      mark([Math.cos(a) * 1.12, 0.74, Math.sin(a) * 1.12], 0.16, 0.36, material);
    }
  }
}
