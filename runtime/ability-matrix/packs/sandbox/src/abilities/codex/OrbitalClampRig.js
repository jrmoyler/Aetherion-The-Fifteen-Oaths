import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial
} from 'three';
import { LAYER } from '../../core/Layers.js';

/**
 * ORBITAL STRIKE — DESIGNATOR PYLONS (the tech silhouette).
 *
 * The reticle and the beam are light; the hardware that makes it a *strike
 * package* is four ground designators clamping the circle: bolted hex feet,
 * ribbed steel towers with a slotted inner face, and a canted lens head that
 * swings to track the spot. They bolt down while the circle is painted, run
 * from standby red to white as the lock closes, flare on the strike and fold
 * away on the cut. Presentation only.
 */

const TAU = Math.PI * 2;
const STEEL = 0x434b5a;
const STEEL_LIGHT = 0x7a8496;
const RED_DIM = new Color(0x4a0d0a);
const RED = new Color(0xff4034);
const HOT = new Color(0xfff2e4);

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function createClampRig(count = 4) {
  const root = new Group();
  root.name = 'OrbitalClampRig';
  root.visible = false;
  const geometries = [];
  const materials = [];
  const steel = new MeshStandardMaterial({ color: STEEL, metalness: 0.85, roughness: 0.4, transparent: true });
  const steelLight = new MeshStandardMaterial({ color: STEEL_LIGHT, metalness: 0.9, roughness: 0.3, transparent: true });
  const trim = new MeshBasicMaterial({ color: RED.clone(), toneMapped: false, transparent: true });
  materials.push(steel, steelLight, trim);

  const part = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    geometries.push(geometry);
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.layers.set(LAYER.VFX);
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    parent.add(mesh);
    return mesh;
  };

  const pylons = [];
  for (let i = 0; i < count; i++) {
    // Local +X points away from the circle's centre; the lens faces -X.
    const holder = new Group();
    const tower = new Group();
    holder.add(tower);
    part(holder, new CylinderGeometry(0.62, 0.74, 0.14, 6), steel, 0, 0.07, 0);
    part(holder, new CylinderGeometry(0.4, 0.5, 0.1, 6), steelLight, 0, 0.19, 0);
    part(tower, new BoxGeometry(0.42, 1.5, 0.42), steel, 0, 0.9, 0);
    // Cooling ribs and the slotted, lit inner face.
    for (let r = 0; r < 4; r++) part(tower, new BoxGeometry(0.5, 0.05, 0.5), steelLight, 0, 0.45 + r * 0.26, 0);
    part(tower, new BoxGeometry(0.03, 1.1, 0.07), trim, -0.22, 0.95, -0.09);
    part(tower, new BoxGeometry(0.03, 1.1, 0.07), trim, -0.22, 0.95, 0.09);
    // Splayed buttress fins.
    for (const s of [-1, 1]) {
      const fin = part(tower, new BoxGeometry(0.1, 0.9, 0.34), steelLight, 0.2, 0.55, s * 0.28);
      fin.rotation.x = s * 0.28;
      fin.rotation.z = -0.16;
    }
    // The lens head, canted down onto the circle.
    const head = new Group();
    head.position.set(0, 1.78, 0);
    tower.add(head);
    part(head, new BoxGeometry(0.5, 0.36, 0.5), steelLight, 0, 0, 0);
    part(head, new CylinderGeometry(0.2, 0.26, 0.26, 10), steel, -0.36, 0, 0).rotation.z = Math.PI / 2;
    const glassMaterial = new MeshBasicMaterial({ color: RED_DIM.clone(), toneMapped: false, transparent: true });
    materials.push(glassMaterial);
    const glass = part(head, new CylinderGeometry(0.22, 0.22, 0.05, 14), glassMaterial, -0.5, 0, 0);
    glass.rotation.z = Math.PI / 2;
    part(head, new CylinderGeometry(0.025, 0.025, 0.5, 5), steelLight, 0.12, 0.42, 0);
    // Five-segment charge gauge on the slotted face; fills as the lock closes.
    const gauge = [];
    for (let g = 0; g < 5; g++) {
      const gm = new MeshBasicMaterial({ color: RED_DIM.clone(), toneMapped: false, transparent: true });
      materials.push(gm);
      part(tower, new BoxGeometry(0.035, 0.12, 0.2), gm, -0.235, 0.55 + g * 0.2, 0);
      gauge.push(gm);
    }
    // Servo piston that rams the head's tilt.
    const piston = part(tower, new CylinderGeometry(0.035, 0.035, 0.5, 6), steelLight, 0.26, 1.55, 0);
    root.add(holder);
    pylons.push({ holder, tower, head, glass, glassMaterial, gauge, piston, phase: (i / count) * TAU });
  }

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  };
  return { root, pylons, steel, steelLight, trim, dispose };
}

/**
 * @param rig createClampRig()
 * @param s   { cx, cz, radius, rise, heat, flare, exit, time, spin, trackX, trackZ }
 */
export function updateClampRig(rig, s) {
  const visible = s.rise > 0.003 && s.exit < 0.999;
  rig.root.visible = visible;
  if (!visible) return;
  const fade = 1 - smooth(0.5, 1, s.exit);
  rig.steel.opacity = fade;
  rig.steelLight.opacity = fade;
  rig.trim.opacity = fade;
  const n = rig.pylons.length;
  for (let i = 0; i < n; i++) {
    const p = rig.pylons[i];
    const a = (i / n) * TAU + Math.PI / n;
    const x = s.cx + Math.cos(a) * s.radius;
    const z = s.cz + Math.sin(a) * s.radius;
    p.holder.position.set(x, 0, z);
    // Local +X points outward.
    p.holder.rotation.y = -a;
    // Bolt down: the tower slams up out of the foot with a small overshoot.
    const k = smooth(0.0 + i * 0.07, 0.55 + i * 0.07, s.rise);
    const over = 1 + 0.06 * Math.sin(Math.min(1, k) * Math.PI);
    p.tower.scale.set(1, Math.max(0.001, k * over), 1);
    p.tower.visible = k > 0.003;
    // The head swings to track the spot (in the holder's frame).
    const dx = s.trackX - x;
    const dz = s.trackZ - z;
    const local = Math.atan2(dz, dx) - a; // angle in holder space
    let yaw = Math.PI - local;
    yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    p.head.rotation.y = Math.max(-1.1, Math.min(1.1, yaw));
    p.head.rotation.z = 0.3 + 0.2 * Math.sin(s.time * 3 + p.phase) * (1 - s.heat);
    const heat = Math.min(1, s.heat + s.flare);
    for (let g = 0; g < p.gauge.length; g++) {
      const on = Math.min(1, Math.max(0, heat * 5.2 - g));
      const blink = g === Math.floor(heat * 5.2) ? 0.6 + 0.4 * Math.sin(s.time * 18 + p.phase) : 1;
      p.gauge[g].color.copy(RED_DIM).lerp(RED, on * blink).lerp(HOT, Math.min(1, s.flare * on));
      p.gauge[g].opacity = fade;
    }
    p.piston.rotation.z = -(p.head.rotation.z - 0.3) * 0.9 + 0.18;
    p.piston.position.y = 1.5 + 0.06 * Math.sin(p.head.rotation.z * 4);
    p.glassMaterial.color.copy(RED_DIM).lerp(RED, Math.min(1, s.heat * 1.4)).lerp(HOT, Math.min(1, s.flare * 0.9 + (s.heat > 0.95 ? 0.3 : 0)));
    const kick = 1 + 0.7 * s.flare + 0.12 * Math.sin(s.time * 12 + p.phase) * heat;
    p.glass.scale.set(kick, 1 + s.flare * 1.4, kick);
  }
  rig.trim.color.copy(RED_DIM).lerp(RED, Math.min(1, 0.35 + s.heat)).lerp(HOT, Math.min(1, s.flare * 0.8));
}
