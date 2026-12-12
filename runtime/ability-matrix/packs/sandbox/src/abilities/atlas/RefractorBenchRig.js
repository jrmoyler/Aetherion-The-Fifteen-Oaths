import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  TorusGeometry,
  Vector3
} from 'three';
import { LAYER } from '../../core/Layers.js';

/**
 * PRISM REFRACTOR — OPTICAL BENCH (the tech silhouette).
 *
 * The crystal alone reads as light or crystal magic. This is the machine the
 * crystal is clamped into: a bolted hex plinth, a post and two clamps that
 * hold the prism, three braced struts up to a two-axis gimbal yoke, and three
 * machined aperture collars on the yoke that each flare when their beam
 * leaves. Presentation only: it follows the prism, never touches gameplay.
 */

const TAU = Math.PI * 2;
const UP = new Vector3(0, 1, 0);
const _a = new Vector3();
const _b = new Vector3();
const _d = new Vector3();
const _q = new Quaternion();

const STEEL = 0x2c3644;
const STEEL_LIGHT = 0x586678;
const TRIM = 0x62e4ff;
const TRIM_DIM = new Color(0x0b3a52);
const TRIM_HOT = new Color(0xd6fbff);

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function createBenchRig() {
  const root = new Group();
  root.name = 'RefractorBench';
  root.visible = false;

  const geometries = [];
  const materials = [];
  const geo = (g) => (geometries.push(g), g);
  const steel = new MeshStandardMaterial({ color: STEEL, metalness: 0.85, roughness: 0.36, transparent: true });
  const steelLight = new MeshStandardMaterial({ color: STEEL_LIGHT, metalness: 0.9, roughness: 0.28, transparent: true });
  const trim = new MeshBasicMaterial({ color: TRIM, toneMapped: false, transparent: true });
  materials.push(steel, steelLight, trim);

  const part = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new Mesh(geo(geometry), material);
    mesh.position.set(x, y, z);
    mesh.layers.set(LAYER.VFX);
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    parent.add(mesh);
    return mesh;
  };

  /* ---- the plinth: two stacked hex plates, a recessed insert, bolt lights ---- */
  const plinth = new Group();
  root.add(plinth);
  part(plinth, new CylinderGeometry(1.5, 1.68, 0.2, 6), steel, 0, 0.1, 0);
  part(plinth, new CylinderGeometry(1.18, 1.3, 0.14, 6), steelLight, 0, 0.27, 0);
  const insert = part(plinth, new CylinderGeometry(0.78, 0.86, 0.05, 6), trim, 0, 0.36, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6;
    const bolt = part(plinth, new BoxGeometry(0.12, 0.07, 0.12), trim, Math.cos(a) * 1.46, 0.23, Math.sin(a) * 1.46);
    bolt.rotation.y = -a;
  }

  /* ---- the post and the two clamps that hold the prism ---- */
  const post = new Group();
  root.add(post);
  part(post, new CylinderGeometry(0.2, 0.3, 0.62, 8), steel, 0, 0.67, 0);
  const lowerClamp = part(post, new CylinderGeometry(0.36, 0.24, 0.2, 8), steelLight, 0, 1.0, 0);
  const upperClamp = new Group();
  root.add(upperClamp);
  part(upperClamp, new CylinderGeometry(0.2, 0.38, 0.22, 8), steelLight, 0, 0, 0);
  part(upperClamp, new CylinderGeometry(0.1, 0.1, 0.36, 8), steel, 0, 0.26, 0);
  part(upperClamp, new BoxGeometry(0.46, 0.06, 0.1), trim, 0, 0.45, 0);

  /* ---- three braced struts: plinth edge to the yoke ---- */
  const struts = [];
  for (let i = 0; i < 3; i++) {
    const pivot = new Group();
    root.add(pivot);
    const a = (i / 3) * TAU + Math.PI / 2;
    // Mesh grows from the pivot along its own +Y; the pivot is aimed at the yoke.
    const rod = part(pivot, new BoxGeometry(0.13, 1, 0.13), steel, 0, 0.5, 0);
    const sleeve = part(pivot, new BoxGeometry(0.2, 0.34, 0.2), steelLight, 0, 0.3, 0);
    struts.push({ pivot, rod, sleeve, a });
  }

  /* ---- the gimbal yoke: a level ring and a tilted ring, with three collars ---- */
  const yoke = new Group();
  root.add(yoke);
  const outer = new Group();
  const inner = new Group();
  yoke.add(outer);
  outer.add(inner);
  part(outer, new TorusGeometry(1.42, 0.075, 10, 56), steelLight).rotation.x = Math.PI / 2;
  part(outer, new TorusGeometry(1.42, 0.02, 6, 56), trim, 0, 0.065, 0).rotation.x = Math.PI / 2;
  const tilt = new Group();
  tilt.rotation.z = 1.25;
  inner.add(tilt);
  part(tilt, new TorusGeometry(1.2, 0.06, 10, 48), steel).rotation.x = Math.PI / 2;
  // Axle pins where the inner ring is carried by the outer one.
  for (const s of [-1, 1]) part(outer, new CylinderGeometry(0.07, 0.07, 0.28, 8), steelLight, s * 1.42, 0, 0).rotation.z = Math.PI / 2;

  const collars = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    const holder = new Group();
    holder.rotation.y = -a;
    outer.add(holder);
    // Barrel pointing radially outward (+X in holder space): body, shroud, glass.
    const body = part(holder, new BoxGeometry(0.42, 0.3, 0.3), steel, 1.5, 0, 0);
    part(holder, new CylinderGeometry(0.2, 0.2, 0.2, 10), steelLight, 1.74, 0, 0).rotation.z = Math.PI / 2;
    const glassMaterial = new MeshBasicMaterial({ color: TRIM_DIM.clone(), toneMapped: false, transparent: true });
    materials.push(glassMaterial);
    const glass = part(holder, new CylinderGeometry(0.15, 0.15, 0.05, 10), glassMaterial, 1.86, 0, 0);
    glass.rotation.z = Math.PI / 2;
    collars.push({ holder, body, glass, glassMaterial, a });
  }

  // LED chase around the plinth insert and a scan ring that sweeps up the prism.
  const leds = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const m = new MeshBasicMaterial({ color: TRIM_DIM.clone(), toneMapped: false, transparent: true });
    materials.push(m);
    const led = part(plinth, new BoxGeometry(0.16, 0.04, 0.07), m, Math.cos(a) * 1.05, 0.31, Math.sin(a) * 1.05);
    led.rotation.y = -a;
    leds.push({ led, m, k: i / 12 });
  }
  const scanMat = new MeshBasicMaterial({ color: TRIM, toneMapped: false, transparent: true, opacity: 0.8 });
  materials.push(scanMat);
  const scanRing = part(root, new TorusGeometry(0.95, 0.012, 6, 64), scanMat);
  scanRing.rotation.x = Math.PI / 2;
  // Servo motors on the gimbal axle pins.
  const servos = [-1, 1].map((sgn) => {
    const g = new Group();
    outer.add(g);
    part(g, new CylinderGeometry(0.11, 0.11, 0.22, 8), steel, sgn * 1.62, 0, 0).rotation.z = Math.PI / 2;
    const horn = part(g, new BoxGeometry(0.05, 0.18, 0.04), trim, sgn * 1.76, 0, 0);
    return horn;
  });

  const parts = { plinth, post, upperClamp, yoke, outer, inner, tilt };
  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  };
  return { root, parts, struts, collars, insert, leds, scanRing, scanMat, servos, materials, steel, steelLight, trim, dispose, spin: 0 };
}

/**
 * @param rig       createBenchRig()
 * @param s         { x, z, centreY, form 0..1, shatter 0..1, dt, time, beams: [{ fired, age }] }
 */
export function updateBenchRig(rig, s) {
  const { root, parts, struts, collars } = rig;
  const visible = s.form > 0.003 && s.shatter < 0.999;
  root.visible = visible;
  if (!visible) return;

  rig.spin += s.dt * 0.9;
  const drop = s.shatter * s.shatter;
  root.position.set(s.x, -0.55 * drop, s.z);
  root.rotation.y = 0.08 * drop;

  const fade = 1 - smooth(0.55, 1, s.shatter);
  rig.steel.opacity = fade;
  rig.steelLight.opacity = fade;
  rig.trim.opacity = fade;

  const plinthK = smooth(0, 0.3, s.form);
  const postK = smooth(0.15, 0.5, s.form);
  const strutK = smooth(0.35, 0.8, s.form);
  const yokeK = smooth(0.55, 1, s.form);
  parts.plinth.scale.set(plinthK, 1, plinthK);
  parts.plinth.visible = plinthK > 0.003;
  parts.post.scale.set(1, postK, 1);
  parts.post.visible = postK > 0.003;
  const top = s.centreY + 1.25;
  parts.upperClamp.position.y = top + (1 - yokeK) * 0.8;
  parts.upperClamp.visible = yokeK > 0.003;

  // Yoke sits at the prism's centre; the rings counter-rotate like a gimbal.
  parts.yoke.position.y = s.centreY;
  parts.yoke.scale.setScalar(Math.max(0.001, yokeK));
  parts.yoke.visible = yokeK > 0.003;
  parts.outer.rotation.y = rig.spin * 0.6;
  parts.outer.rotation.x = 0.07 * Math.sin(rig.spin * 1.3);
  parts.inner.rotation.y = -rig.spin * 1.7;
  parts.tilt.rotation.z = 1.25 + 0.35 * Math.sin(rig.spin * 0.8);

  // Struts: pivot on the plinth edge, aimed at the matching point on the yoke.
  for (let i = 0; i < struts.length; i++) {
    const st = struts[i];
    _a.set(Math.cos(st.a) * 1.3, 0.3, Math.sin(st.a) * 1.3);
    _b.set(Math.cos(st.a) * 1.42, s.centreY - 0.12, Math.sin(st.a) * 1.42);
    _d.subVectors(_b, _a);
    const len = _d.length();
    _q.setFromUnitVectors(UP, _d.normalize());
    st.pivot.position.copy(_a);
    st.pivot.quaternion.copy(_q);
    st.pivot.scale.set(1, Math.max(0.001, len * strutK), 1);
    // The sleeve keeps its own proportions as the pivot stretches.
    st.sleeve.scale.set(1, 1 / Math.max(0.2, len * strutK), 1);
    st.pivot.visible = strutK > 0.003;
  }

  // LED chase + scan ring + servo horns.
  const lt = s.time || rig.spin;
  const head = (lt * 1.4) % 1;
  for (const l of rig.leds) {
    const d = Math.min(Math.abs(l.k - head), 1 - Math.abs(l.k - head));
    const lit = Math.max(0, 1 - d * 6) + (s.armed ? 0.25 : 0);
    l.m.color.copy(TRIM_DIM).lerp(TRIM_HOT, Math.min(1, lit));
    l.m.opacity = fade;
  }
  const sweep = (lt * 0.7) % 1;
  rig.scanRing.position.y = 0.4 + sweep * Math.max(0.5, s.centreY + 1.0);
  rig.scanRing.scale.setScalar(0.6 + 0.4 * Math.sin(sweep * Math.PI));
  rig.scanRing.visible = yokeK > 0.2;
  rig.scanMat.opacity = fade * 0.8 * Math.sin(sweep * Math.PI);
  for (let i = 0; i < rig.servos.length; i++) rig.servos[i].rotation.x = Math.sin(rig.spin * 2.2 + i * 1.7) * 0.9;

  // Collars: dim glass until their beam leaves, then a white flare that cools.
  for (let i = 0; i < collars.length; i++) {
    const c = collars[i];
    const beam = s.beams[i];
    let heat = 0;
    if (beam && beam.fired) heat = Math.exp(-2.6 * Math.max(0, s.strikeAge - beam.fireAge));
    else if (s.armed) heat = 0.22 + 0.14 * Math.sin(s.time * 7 + i * 2.1);
    c.glassMaterial.color.copy(TRIM_DIM).lerp(TRIM_HOT, Math.min(1, heat * 1.15));
    const kick = 1 + 0.45 * heat;
    c.glass.scale.set(kick, 1 + heat, kick);
  }
}
