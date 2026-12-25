import { inkMass } from './ElementIdentityParts.js';
import { CIRCUIT_PROFILES, buildCircuitSculpture } from './WeaveFinalArt.js';
import { buildWorldroot, carveEnamel } from './WeaveCarving.js';
import { ExtrudeGeometry, Group, MeshStandardMaterial, Shape } from 'three';
import { WEAVE_LOOK } from './WeaveLook.js';
import { WAVE_STYLE } from './weave-wave.js';

const TAU = Math.PI * 2;
const contours = {
  ...CIRCUIT_PROFILES,
  sound: [
    [-0.13, 0],
    [-0.18, 0.56],
    [-0.55, 0.84],
    [-0.57, 1.92],
    [-0.39, 2.04],
    [-0.34, 1.02],
    [-0.17, 0.86],
    [0.17, 0.86],
    [0.34, 1.02],
    [0.39, 2.04],
    [0.57, 1.92],
    [0.55, 0.84],
    [0.18, 0.56],
    [0.13, 0]
  ],
  nature: [
    [0, 0],
    [-0.53, 0.09],
    [-0.2, 0.25],
    [-0.12, 0.77],
    [-0.53, 1.1],
    [-0.69, 1.54],
    [-0.35, 1.46],
    [-0.15, 1.17],
    [0.04, 1.04],
    [0.32, 1.58],
    [0.27, 1.98],
    [0.52, 1.83],
    [0.53, 1.54],
    [0.28, 0.94],
    [0.31, 0.52],
    [0.18, 0.21],
    [0.44, 0.06]
  ],
  poison: [
    [0, 0],
    [-0.25, 0.18],
    [-0.46, 0.58],
    [-0.39, 1.03],
    [-0.63, 1.48],
    [-0.43, 1.41],
    [-0.22, 1.16],
    [-0.24, 0.85],
    [0.09, 0.57],
    [0.23, 0.25]
  ],
  light: [
    [-0.09, 0],
    [-0.17, 0.32],
    [-0.55, 0.65],
    [-0.74, 1.09],
    [-0.8, 1.66],
    [-0.57, 1.48],
    [-0.4, 1.06],
    [-0.11, 0.83],
    [0.15, 0.72],
    [0.35, 0.81],
    [0.55, 1.06],
    [0.68, 1.02],
    [0.55, 0.58],
    [0.18, 0.28],
    [0.1, 0]
  ],
  holy: [
    [-0.26, 0],
    [-0.39, 0.2],
    [-0.23, 0.35],
    [-0.2, 1.14],
    [-0.66, 1.02],
    [-0.68, 1.34],
    [-0.26, 1.48],
    [-0.25, 1.78],
    [0, 2.03],
    [0.25, 1.78],
    [0.26, 1.48],
    [0.68, 1.34],
    [0.66, 1.02],
    [0.2, 1.14],
    [0.23, 0.35],
    [0.39, 0.2],
    [0.26, 0]
  ],
  cosmic: [
    [0, 0],
    [-0.19, 0.55],
    [-0.69, 0.83],
    [-0.21, 0.93],
    [-0.42, 1.46],
    [-0.02, 1.2],
    [0.23, 1.81],
    [0.22, 1.13],
    [0.72, 1.23],
    [0.39, 0.86],
    [0.58, 0.52],
    [0.18, 0.66]
  ],
  gravity: [
    [-0.58, 0],
    [-0.73, 0.21],
    [-0.52, 0.61],
    [-0.23, 0.85],
    [-0.16, 1.25],
    [-0.43, 1.59],
    [-0.49, 1.92],
    [-0.21, 1.76],
    [0.09, 1.46],
    [0.22, 1.04],
    [0.12, 0.69],
    [-0.26, 0.36],
    [-0.34, 0.12]
  ],
  shadow: [
    [-0.13, 0],
    [-0.54, 0.13],
    [-0.72, 0.49],
    [-0.78, 1.09],
    [-0.59, 1.57],
    [-0.31, 1.85],
    [0.17, 2.12],
    [-0.2, 1.66],
    [-0.32, 1.19],
    [-0.2, 0.79],
    [0.1, 0.53],
    [0.44, 0.45],
    [0.26, 0.16]
  ]
};

function pool(v, style) {
  const key = 'etched-weave-' + style;
  if (!v.geo[key]) {
    const shape = new Shape();
    contours[style].forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
    shape.closePath();
    const geometry = new ExtrudeGeometry(shape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.055,
      bevelSize: 0.037,
      bevelSegments: 2,
      steps: 1
    });
    geometry.translate(0, 0, -0.08);
    geometry.computeBoundingSphere();
    geometry.name = key;
    v.geo[key] = geometry;
    // A satin body with milled edges carries the silhouette when the filaments pass behind it.
    const body = new MeshStandardMaterial({
      color: WEAVE_LOOK[style + 'C'],
      emissive: WEAVE_LOOK[style + 'D'],
      emissiveIntensity: 0.27,
      metalness: 0.55,
      roughness: 0.34
    });
    carveEnamel(body, contours[style], style);
    const rail = new MeshStandardMaterial({
      color: WEAVE_LOOK[style + 'A'],
      emissive: WEAVE_LOOK[style + 'B'],
      emissiveIntensity: 0.32,
      metalness: 0.33,
      roughness: 0.29
    });
    v.mat[key] = body;
    v.mat[key + '-rail'] = rail;
    v.resources.push(geometry, body, rail);
  }
  return key;
}

export function sculptMaterial(v, uid) {
  const style = WAVE_STYLE[uid];
  return style ? pool(v, style) : null;
}

export function buildNetworkSculpture(v, g, uid, ownerId) {
  const style = WAVE_STYLE[uid];
  if (!style) return false;
  const key = pool(v, style),
    rail = key + '-rail';
  const plate = (parent, x, y, z, sx = 1, sy = 1, sz = 1, mat = key) =>
    v.mesh(key, mat, parent, x, y, z, sx, sy, sz);
  const gem = (parent, x, y, z, r, h = r) => v.mesh('shard', rail, parent, x, y, z, r, h, r);
  const hoop = (r, y, tilt, mat = rail) => {
    const n = v.ring(g, mat, r, y);
    n.rotation.x = tilt;
    return n;
  };
  const spinner = (parent, y, rate) => {
    const n = new Group();
    n.position.y = y;
    n.userData.weaveSpin = { axis: 'y', rate, base: 0 };
    parent.add(n);
    return n;
  };
  const socket = v.mesh('base', 'iron', g, 0, 0.05, 0, 0.62, 0.85, 0.62);
  socket.rotation.y = 0.3;
  v.ring(g, 'bronze', 0.43, 0.14);
  const frame = new Group();
  frame.rotation.y = 0.37;
  g.add(frame);
  if (buildCircuitSculpture(style, {v, frame, plate, gem, hoop, key, rail})) return true;
  if (style === 'sound') {
    // Two staggered tuning forks with a freely suspended mallet between the tines.
    plate(frame, -0.13, 0.15, 0, 1, 1.12, 1.3);
    const fork = plate(frame, 0.14, 0.21, -0.18, 0.68, 0.8, 0.8, 'bronze');
    fork.rotation.y = 1.08;
    for (const x of [-0.48, 0.48]) {
      for (const side of [-1, 1]) {
        v.mesh('box', rail, frame, x - 0.13, 1.76, side * 0.19, 0.053, 0.73, 0.025);
        for (let n = 0; n < 3; n++) {
          const band = v.mesh('box', 'bronze', frame, x - 0.13, 1.32 + n * 0.127, 0, 0.24, 0.037, 0.43);
          band.rotation.z = 0.07 * Math.sign(x);
        }
        v.mesh('sphere', 'steel', frame, x - 0.13, 2.13, side * 0.18, 0.055);
      }
    }
    v.mesh('sphere', 'bronze', frame, -0.12, 1.52, 0, 0.21);
    for (let i = 0; i < 3; i++) hoop(0.35 + i * 0.09, 0.4 + i * 0.13, Math.PI / 2);
  } else if (style === 'nature') {
    // The first and last trees often line up in the shoulder camera.
    // Occupy a vacant canopy level without resizing surviving anchors.
    const used = new Set();
    for (const item of v.items.values()) {
      if (item.kind === 'anchor' && item.data.uid === uid && item.data.ownerId === ownerId)
        used.add(item.g.userData.crownHeight);
    }
    const height = [.76, .94, 1.16].find(h => !used.has(h)) ?? 1;
    g.userData.crownHeight = height;
    frame.scale.y = height;
    buildWorldroot(v, frame);
  } else if (style === 'poison') {
    // Valved alembic with five thorny sepals and a suspended ampoule.
    for (let i = 0; i < 3; i++) {
      const sepal = plate(frame, 0, 0.1, 0, 1.2, 0.69, 0.8, 'weaveInsulator');
      sepal.rotation.y = (i * TAU) / 3;
    }
    if (!v.mat.plagueVial) {
      v.mat.plagueVial = new MeshStandardMaterial({
        color: 0xa3ce92,
        transparent: true,
        opacity: 0.28,
        roughness: 0.17,
        metalness: 0.15,
        depthWrite: false
      });
      v.resources.push(v.mat.plagueVial);
    }
    v.mesh('sphere', 'plagueVial', frame, 0, 1.1, 0, 0.49, 0.76, 0.49);
    const bulb = v.mesh('sphere', key, frame, 0, 0.98, 0, 0.405, 0.47, 0.405);
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3;
      v.mesh('sphere', rail, bulb, Math.sin(a) * 0.38, 0.65 + i * 0.18, Math.cos(a) * 0.42, 0.16);
    }
    v.ring(g, 'bronze', 0.44, 1.02);
    v.ring(g, 'iron', 0.38, 0.68);
    v.mesh('base', 'bronze', frame, 0, 1.83, 0, 0.41, 0.52, 0.41);
    v.mesh('sphere', rail, frame, 0, 1.31, 0.03, 0.14, 0.21, 0.14);
    hoop(0.25, 1.64, Math.PI / 2, 'bronze');
    for (let i = 0; i < 3; i++)
      gem(frame, Math.sin((i * TAU) / 3) * 0.24, 1.88, Math.cos((i * TAU) / 3) * 0.24, 0.07, 0.24);
  } else if (style === 'light') {
    // Collector petals converge on a single lens. The small rear mirror stays separate from the sun disk.
    const turn = spinner(frame, 0.14, 0.32);
    for (let i = 0; i < 3; i++) {
      const mirror = plate(turn, 0, 0, 0, 0.96, 1.08, 1.3);
      mirror.rotation.y = (i * TAU) / 3;
    }
    hoop(0.59, 1.77, 0.32, 'bronze');
    v.mesh('sphere', rail, frame, 0, 1.77, 0, 0.48, 0.48, 0.16);
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      const ray = gem(frame, Math.sin(a) * 0.55, 1.77 + Math.cos(a) * 0.55, 0, 0.05, 0.17);
      ray.rotation.z = -a;
    }
  } else if (style === 'holy') {
    // Engraved reliquary and folded wings around a halo, supported by three separate feet.
    plate(frame, 0, 0.14, 0, 1, 1.06, 1.45);
    plate(frame, 0, 0.21, 0.124, 0.73, 0.94, 0.52, 'bronze');
    gem(frame, 0, 1.56, 0.19, 0.17, 0.27);
    hoop(0.49, 1.88, 0.12);
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const feather = gem(frame, sign * (0.34 + i * 0.16), 0.85 + i * 0.16, 0, 0.115, 0.36);
        feather.rotation.z = -sign * (0.6 + i * 0.13);
      }
    }
  } else if (style === 'cosmic') {
    // Celestial sextant: the cut star is suspended between an inclined rail and its brass carriage.
    const arm = spinner(frame, 0.35, 0.34);
    plate(arm, 0, 0.26, 0, 1, 1.03, 1);
    plate(arm, 0, 0.28, 0.1, 0.65, 0.96, 0.55, 'bronze');
    hoop(0.69, 1.47, 0.32, 'bronze').rotation.z = 0.38;
    hoop(0.51, 1.50, 1.17, rail).rotation.y = 0.57;
    const stars = [
      [0.66, 1.82, 0.1],
      [-0.65, 1.49, -0.28],
      [0.28, 2.13, -0.13],
      [-0.38, 0.58, 0.42]
    ];
    for (const [x, y, z] of stars) gem(arm, x, y, z, 0.1, 0.16);
  } else if (style === 'gravity') {
    // Counterweighted opposed yokes; two unequal masses visibly orbit the equilibrium point.
    for (let i = 0; i < 2; i++) plate(frame, 0, 0.09, 0, 1, 1.06, 1.7).rotation.y = i * Math.PI;
    const orbit = spinner(frame, 1.3, 1.12);
    v.mesh('sphere', 'iron', orbit, 0.43, 0.27, 0, 0.29);
    v.mesh('sphere', rail, orbit, -0.48, -0.19, 0, 0.16);
    hoop(0.56, 1.28, 0.54, 'bronze').rotation.y = 0.6;
    gem(frame, 0, 1.3, 0, 0.12, 0.23);
    for (let i = 0; i < 3; i++) v.ring(g, i % 2 ? rail : 'bronze', 0.46 - 0.085 * i, 0.23 + 0.11 * i);
  } else if (style === 'shadow') {
    // A web of ink: a black mass hung between thorned posts, strands of darkness running to the floor.
    plate(frame, -0.04, 0.12, 0, 1, 1.05, 1.36);
    inkMass(v, frame, 0, 1.22, 0, 0.42, 7, 4);
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6 + 0.3;
      const strand = v.mesh('box', 'iron', frame, Math.sin(a) * 0.5, 0.75, Math.cos(a) * 0.5, 0.025, 1.05, 0.025);
      strand.rotation.set(Math.cos(a) * 0.42, 0, -Math.sin(a) * 0.42);
    }
    hoop(0.62, 0.9, 0.05);
  } else {
    // Offset crescent blades carve a passage of negative space between the two gate posts.
    plate(frame, -0.04, 0.12, 0, 1, 1.05, 1.36);
    const back = plate(frame, 0.14, 0.08, -0.13, 0.81, 0.78, 0.95, 'weaveInsulator');
    back.rotation.y = Math.PI;
    for (let i = 0; i < 3; i++) {
      const tooth = gem(frame, -0.43 + i * 0.12, 0.79 + i * 0.33, 0.12, 0.065, 0.19);
      tooth.rotation.z = -0.57;
    }
    const moon = hoop(0.29, 1.45, 0.1);
    moon.scale.x *= 0.57;
    gem(frame, 0.16, 1.41, 0.07, 0.08, 0.22);
  }
  return true;
}
