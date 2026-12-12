// Time-element identity kit: a lit, solid brass clock dial (face, bezel, hour
// blocks, minute ticks, toothed escapement gear and two hands) that a cast can
// stand on the floor, upright in the air, or tilt in between. It is cast-local
// scenery for the Time element; it never touches hits, timing or settings. Built
// once, posed every frame without allocating.
import {
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Path,
  Shape,
  BoxGeometry
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAYER } from '../../../core/Layers.js';
import { surface, turned } from './Sculpture.js';
import { cutPlate } from './Profiles.js';

const DEEP = '#241f22';
const BRONZE = '#6e5a42';
const BRASS = '#b8935a';
const GOLD = '#e0bf7a';
const CREAM = '#f3e2bd';

const tau = Math.PI * 2;

function ring(inner, outer, y0, y1, color, sides = 64) {
  return surface(
    turned(
      [
        [inner, y0],
        [outer, y0],
        [outer, y1],
        [inner, y1],
        [inner, y0]
      ],
      sides
    ),
    color
  );
}

/** The dial plate: dark face, brass bezel, hour blocks, minute ticks, boss. Unit radius, in XZ, y up. */
function faceGeometry({ hourBlocks = 12, ticks = 48, face = true } = {}) {
  const parts = [];
  if (face) parts.push(surface(new CylinderGeometry(0.97, 0.97, 0.05, 64), DEEP, 0, 0.025, 0));
  else parts.push(ring(0.9, 0.97, 0, 0.05, DEEP));
  // bezel: a rolled brass lip
  parts.push(
    surface(
      turned(
        [
          [0.9, 0],
          [1.04, 0],
          [1.07, 0.05],
          [1.03, 0.14],
          [0.94, 0.12],
          [0.9, 0.07]
        ],
        64
      ),
      BRASS
    )
  );
  parts.push(ring(0.6, 0.625, 0.05, 0.085, BRONZE));
  parts.push(ring(0.4, 0.415, 0.05, 0.075, BRONZE));
  for (let i = 0; i < hourBlocks; i++) {
    const a = (i / hourBlocks) * tau;
    const quarter = i % 3 === 0;
    const w = quarter ? 0.12 : 0.075;
    const l = quarter ? 0.22 : 0.15;
    const h = quarter ? 0.1 : 0.075;
    parts.push(
      surface(new BoxGeometry(w, h, l), quarter ? GOLD : CREAM, Math.sin(a) * 0.76, 0.05 + h / 2, Math.cos(a) * 0.76, 0, a, 0)
    );
  }
  for (let i = 0; i < ticks; i++) {
    if (i % (ticks / hourBlocks) === 0) continue;
    const a = (i / ticks) * tau;
    parts.push(
      surface(new BoxGeometry(0.02, 0.04, 0.085), BRASS, Math.sin(a) * 0.885, 0.07, Math.cos(a) * 0.885, 0, a, 0)
    );
  }
  parts.push(surface(turned([[0, 0], [0.1, 0], [0.1, 0.16], [0.05, 0.2], [0, 0.2]], 20), GOLD));
  const merged = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return merged;
}

/** A toothed escapement wheel with spoke windows, thickness along +Y, unit outer radius. */
function gearGeometry(teeth = 16) {
  const shape = new Shape();
  const root = 0.78;
  const steps = teeth * 4;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * tau;
    const phase = i % 4;
    const r = phase === 1 || phase === 2 ? 1 : root;
    // a ratchet-style tooth: sharp leading face
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const spokes = 5;
  for (let s = 0; s < spokes; s++) {
    const a = (s / spokes) * tau;
    const hole = new Path();
    hole.absarc(Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0.18, 0, tau, true);
    shape.holes.push(hole);
  }
  const g = new ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 });
  g.rotateX(-Math.PI / 2);
  const flat = surface(g, BRASS);
  const hub = surface(turned([[0, 0], [0.22, 0], [0.22, 0.28], [0, 0.28]], 16), GOLD);
  const merged = mergeGeometries([flat, hub]);
  flat.dispose();
  hub.dispose();
  return merged;
}

/** A clock hand lying along +Z (tail toward -Z), flat in XZ, `length` in dial radii. */
function handGeometry(length, width, color, tail = 0.16) {
  const g = cutPlate(
    [
      [-width, -tail],
      [width, -tail],
      [width * 0.7, length * 0.62],
      [0, length],
      [-width * 0.7, length * 0.62]
    ],
    0.045,
    0.012
  );
  g.rotateX(Math.PI / 2);
  return surface(g, color);
}

// Geometry is identical for every dial of a given build, so casts share it for the
// life of the page (a few thousand vertices) and only the material is per dial.
const shared = new Map();
function geometries(options) {
  const key = `${options.hourBlocks ?? 12}|${options.ticks ?? 48}|${options.face !== false}|${options.gearTeeth ?? 16}`;
  let set = shared.get(key);
  if (!set) {
    set = {
      face: faceGeometry(options),
      gear: gearGeometry(options.gearTeeth ?? 16),
      minute: handGeometry(0.84, 0.05, CREAM),
      hour: handGeometry(0.55, 0.08, GOLD)
    };
    shared.set(key, set);
  }
  return set;
}

export function createTimeDial(options = {}) {
  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: options.roughness ?? 0.42,
    metalness: options.metalness ?? 0.55,
    emissive: options.emissive ?? '#ffb44a',
    emissiveIntensity: options.emissiveIntensity ?? 0.22,
    transparent: true
  });
  const { face: faceGeo, gear: gearGeo, minute: minuteGeo, hour: hourGeo } = geometries(options);

  const maxRelief = options.maxRelief ?? 0.7;
  const group = new Group();
  group.visible = false;
  group.matrixAutoUpdate = true;
  const mk = (geo) => {
    const m = new Mesh(geo, material);
    m.layers.set(LAYER.WORLD);
    m.frustumCulled = false;
    m.castShadow = options.castShadow ?? false;
    m.receiveShadow = true;
    return m;
  };
  const face = mk(faceGeo);
  const gear = mk(gearGeo);
  gear.scale.setScalar(0.3);
  gear.position.y = 0.16;
  const hub = new Group();
  const minute = mk(minuteGeo);
  const hour = mk(hourGeo);
  minute.position.y = 0.26;
  hour.position.y = 0.22;
  hub.add(minute, hour);
  group.add(face, gear, hub);
  // Spare transform parent for upright dials: the tilt spins the whole disc about X.

  return {
    group,
    material,
    /**
     * @param {number} x,y,z   dial centre in the group's space
     * @param {number} radius  metres
     * @param {number} tilt    0 flat on the floor … -π/2 standing upright (face toward -Z before yaw)
     * @param {number} yaw     rotation about Y (faces the direction an upright dial looks)
     * @param {number} minuteA minute-hand angle, radians clockwise from 12
     * @param {number} hourA   hour-hand angle
     * @param {number} gearA   escapement wheel angle
     * @param {number} alpha   0..1 presence (0 hides it)
     */
    pose(x, y, z, radius, tilt, yaw, minuteA, hourA, gearA, alpha) {
      group.visible = alpha > 0.02 && radius > 0.01;
      if (!group.visible) return;
      group.position.set(x, y, z);
      group.rotation.set(tilt, yaw, 0, 'YXZ');
      // The plate is thin: height (the dial's own Y) stays a few centimetres however wide the face is.
      group.scale.set(radius, Math.min(radius, maxRelief), radius);
      material.opacity = alpha > 1 ? 1 : alpha;
      // An upright dial is read from its front, where +X runs right-to-left: mirror the hands.
      const m = tilt < -0.7 ? -1 : 1;
      minute.rotation.y = minuteA * m;
      hour.rotation.y = hourA * m;
      gear.rotation.y = gearA;
    },
    hide() {
      group.visible = false;
    },
    dispose() {
      // geometry is shared across dials; only this dial's material is its own
      material.dispose();
    }
  };
}
