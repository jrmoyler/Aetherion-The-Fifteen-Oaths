import {
  BoxGeometry,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial
} from 'three';
import { LAYER } from '../../core/Layers.js';

/**
 * RAILGUN LANCE — THE BARREL (the tech silhouette).
 *
 * The coils are rings of light; what makes them a *railgun* is the cradle
 * they sit in. A pair of machined conductor rails runs the length of the
 * coils with the slug between them, a breech block closes the back, cross
 * braces tie the rails, a bipod takes the weight, and the muzzle ends in two
 * brake blocks. The rails' inner faces are lit strips that heat to orange
 * after the shot. Presentation only: it follows the coils' own placement.
 */

const STEEL = 0x232a38;
const STEEL_LIGHT = 0x4c586c;
const COLD = new Color(0x2c8cff);
const WARM = new Color(0xff9a3a);
const HOT = new Color(0xeaffff);

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function createRailBarrel() {
  const root = new Group();
  root.name = 'RailBarrel';
  root.visible = false;
  const body = new Group();
  root.add(body);
  const geometries = [];
  const materials = [];
  const steel = new MeshStandardMaterial({ color: STEEL, metalness: 0.85, roughness: 0.38, transparent: true });
  const steelLight = new MeshStandardMaterial({ color: STEEL_LIGHT, metalness: 0.9, roughness: 0.28, transparent: true });
  const glow = new MeshBasicMaterial({ color: COLD.clone(), toneMapped: false, transparent: true });
  materials.push(steel, steelLight, glow);

  const part = (parent, w, h, d, material, x = 0, y = 0, z = 0) => {
    const geometry = new BoxGeometry(w, h, d);
    geometries.push(geometry);
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.layers.set(LAYER.VFX);
    mesh.frustumCulled = false;
    mesh.renderOrder = 8;
    parent.add(mesh);
    return mesh;
  };

  // Built unit-length along +Z (from the breech); the update stretches the
  // long parts to the real barrel and spaces the cross pieces.
  const rails = [];
  const strips = [];
  for (const s of [-1, 1]) {
    rails.push(part(body, 0.09, 0.14, 1, steel, s, 0, 0.5));
    strips.push(part(body, 0.014, 0.06, 1, glow, s, 0, 0.5));
  }
  const spine = part(body, 0.06, 0.06, 1, steelLight, 0, -0.25, 0.5);
  const braces = [];
  for (let i = 0; i < 4; i++) braces.push(part(body, 1, 0.07, 0.09, steelLight, 0, 0, 0));
  const legs = [part(body, 0.06, 1, 0.06, steel), part(body, 0.06, 1, 0.06, steel), part(body, 0.06, 1, 0.06, steel), part(body, 0.06, 1, 0.06, steel)];
  const feet = [part(body, 0.2, 0.05, 0.28, steelLight), part(body, 0.2, 0.05, 0.28, steelLight), part(body, 0.2, 0.05, 0.28, steelLight), part(body, 0.2, 0.05, 0.28, steelLight)];
  const breech = part(body, 1, 0.34, 0.34, steelLight);
  const breechLight = part(body, 0.5, 0.05, 0.02, glow);
  const brakes = [part(body, 0.12, 0.2, 0.16, steelLight), part(body, 0.12, 0.2, 0.16, steelLight)];
  // Status LED chase along both rail tops, plus a scanline bar that sweeps the breech plate.
  const leds = [];
  for (let i = 0; i < 12; i++) {
    const m = new MeshBasicMaterial({ color: COLD.clone(), toneMapped: false, transparent: true });
    materials.push(m);
    leds.push({ mesh: part(body, 0.07, 0.035, 0.12, m), material: m, side: i % 2 ? 1 : -1, k: (i >> 1) / 5.5 });
  }
  const scanMaterial = new MeshBasicMaterial({ color: HOT.clone(), toneMapped: false, transparent: true });
  materials.push(scanMaterial);
  const scan = part(body, 1, 0.018, 0.012, scanMaterial);
  // Muzzle servo collars that rotate the brake blocks open on the shot.
  const servos = [part(body, 0.05, 0.05, 0.05, steelLight), part(body, 0.05, 0.05, 0.05, steelLight)];

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  };
  return { root, body, rails, strips, spine, braces, legs, feet, breech, breechLight, brakes, leds, scan, scanMaterial, servos, clock: 0, steel, steelLight, glow, dispose };
}

/**
 * @param rig createRailBarrel()
 * @param s   { x, z, yaw, height, start, end, lateral, build, derez, heat, kick }
 *            start/end — metres along the line the barrel spans.
 */
export function updateRailBarrel(rig, s) {
  const visible = s.build > 0.003 && s.derez < 0.999;
  rig.root.visible = visible;
  if (!visible) return;
  const fade = 1 - smooth(0.2, 1, s.derez);
  rig.steel.opacity = fade;
  rig.steelLight.opacity = fade;
  rig.glow.opacity = fade;
  rig.glow.color.copy(COLD).lerp(WARM, smooth(0, 0.6, s.heat)).lerp(HOT, smooth(0.7, 1, s.heat));

  rig.root.position.set(s.x, s.height, s.z);
  rig.root.rotation.y = s.yaw;

  const lat = s.lateral;
  const len = Math.max(0.3, s.end - s.start) * (0.35 + 0.65 * smooth(0, 0.7, s.build));
  const kick = s.kick;
  // Everything is positioned along +Z in metres; the barrel's origin is its breech.
  rig.body.position.z = s.start;
  rig.body.position.y = 0;
  for (let i = 0; i < 2; i++) {
    const x = (i === 0 ? -1 : 1) * lat;
    rig.rails[i].position.set(x, 0, len * 0.5);
    rig.rails[i].scale.set(1, 1, len);
    rig.strips[i].position.set(x * 0.9, 0, len * 0.5);
    rig.strips[i].scale.set(1, 1, len * 0.98);
  }
  rig.spine.position.set(0, -lat * 0.62, len * 0.5);
  rig.spine.scale.set(1, 1, len);
  for (let i = 0; i < rig.braces.length; i++) {
    const z = (len * (i + 0.5)) / rig.braces.length;
    rig.braces[i].position.set(0, -lat * 0.31, z);
    rig.braces[i].scale.set(lat * 2 + 0.1, 1, 1);
  }
  // Bipod: two splayed legs under the front third, a short monopod under the breech.
  const legTops = [len * 0.55, len * 0.55, len * 0.06, len * 0.06];
  for (let i = 0; i < 4; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const rear = i >= 2;
    rig.legs[i].visible = !rear || side > 0;
    rig.feet[i].visible = rig.legs[i].visible;
    const h = s.height - 0.03;
    const splay = rear ? 0.05 : 0.42;
    const top = rear ? 0 : side * (lat + 0.04);
    const reach = Math.hypot(h, h * Math.tan(splay));
    rig.legs[i].scale.y = reach;
    rig.legs[i].position.set(top + side * (h * Math.tan(splay)) * 0.5, -h / 2, legTops[i]);
    rig.legs[i].rotation.z = -side * splay;
    rig.feet[i].position.set(top + side * h * Math.tan(splay), -s.height + 0.03, legTops[i]);
  }
  rig.breech.position.set(0, 0, -0.17 - kick * 0.8);
  rig.breech.scale.set(lat * 2 + 0.3, 1, 1);
  rig.breechLight.position.set(0, 0.1, -0.35 - kick * 0.8);
  rig.clock += 1 / 60;
  const t = rig.clock;
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    // Servo: the brake blocks swing outward as the heat comes up (the slug has left).
    rig.brakes[i].position.set(side * (lat + 0.06 + 0.12 * smooth(0.1, 0.8, s.heat)), 0, len + 0.04);
    rig.brakes[i].rotation.y = side * 0.55 * smooth(0.1, 0.8, s.heat);
    rig.servos[i].position.set(side * (lat + 0.02), 0.13, len - 0.08);
    rig.servos[i].rotation.set(t * 6 * side, 0, t * 4);
  }
  // LED chase: a lit window travels breech -> muzzle; after the shot it floods orange/white.
  const chase = (t * 1.6) % 1.2;
  for (const led of rig.leds) {
    const d = Math.abs(led.k - chase);
    const lit = Math.max(Math.max(0, 1 - d * 4.5), s.heat * 0.9);
    led.mesh.position.set(led.side * (lat + 0.02), 0.095, 0.1 + led.k * (len - 0.2));
    led.material.opacity = fade * (0.18 + 0.82 * lit);
    led.material.color.copy(COLD).lerp(WARM, smooth(0, 0.6, s.heat)).lerp(HOT, Math.max(smooth(0.7, 1, s.heat), lit * 0.55));
  }
  // Scanline bar sweeping up and down the breech block.
  rig.scan.scale.set(lat * 2 + 0.26, 1, 1);
  rig.scan.position.set(0, -0.13 + 0.26 * (0.5 + 0.5 * Math.sin(t * 5)), -0.35 - kick * 0.8);
  rig.scanMaterial.opacity = fade * 0.9;
}
