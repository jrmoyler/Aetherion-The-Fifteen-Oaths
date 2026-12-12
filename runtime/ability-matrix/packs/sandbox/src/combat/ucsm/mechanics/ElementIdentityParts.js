import {
  BackSide,
  CatmullRomCurve3,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  TubeGeometry,
  Vector3
} from 'three';

/**
 * Small solid parts that make the Shadow, Void and Illusion mechanics read as
 * their element by silhouette and material rather than by tint alone:
 *
 *   shadow   — `inkMass`: a light-eating black mass with a violet rim light and
 *              ink tendrils that crawl out of it.
 *   void     — `riftSlit`: a tall black tear with a hard pale lip, the absence
 *              of the scene rather than a coloured shape in it.
 *   illusion — `mirrorPane`: a framed glass pane that returns a bright sheen,
 *              and `maskFace` for porcelain masks.
 *
 * Everything is pooled on the presentation (`v.mat`, `v.geo`, `v.resources`)
 * so it is built once and disposed with the rest.
 */

const mat = (v, key, make) => {
  if (!v.mat[key]) {
    const m = make();
    m.name = key;
    v.mat[key] = m;
    v.resources.push(m);
  }
  return key;
};
const geo = (v, key, make) => {
  if (!v.geo[key]) {
    const g = make();
    g.name = key;
    v.geo[key] = g;
    v.resources.push(g);
  }
  return key;
};
const hash = (i, s) => {
  const x = Math.sin((i + 1) * 91.7 + s * 33.1) * 43758.5453;
  return x - Math.floor(x);
};

const ink = (v) => mat(v, 'identity:ink', () => new MeshBasicMaterial({ color: 0x020106 }));
const violetRim = (v) =>
  mat(v, 'identity:violetRim', () => new MeshBasicMaterial({ color: 0x8a68ff, side: BackSide, transparent: true, opacity: 0.6 }));
const paleRim = (v) =>
  mat(v, 'identity:paleRim', () => new MeshBasicMaterial({ color: 0xe6dcff, side: BackSide, transparent: true, opacity: 0.92 }));
const glass = (v) =>
  mat(
    v,
    'identity:mirror',
    () =>
      new MeshPhysicalMaterial({
        color: 0xe4f0ff,
        metalness: 0.85,
        roughness: 0.05,
        clearcoat: 1,
        clearcoatRoughness: 0.03,
        emissive: 0x6ea6e8,
        emissiveIntensity: 0.42
      })
  );
const gilt = (v) =>
  mat(
    v,
    'identity:gilt',
    () => new MeshPhysicalMaterial({ color: 0xd9b36a, metalness: 0.85, roughness: 0.28, emissive: 0x4a3008, emissiveIntensity: 0.5 })
  );
const porcelain = (v) =>
  mat(
    v,
    'identity:porcelain',
    () => new MeshPhysicalMaterial({ color: 0xf1e6df, metalness: 0.05, roughness: 0.22, clearcoat: 1, emissive: 0x6a4a60, emissiveIntensity: 0.25 })
  );

const tendrilGeo = (v, seed) =>
  geo(v, `identity:tendril:${seed}`, () => {
    const pts = [];
    const bend = (hash(seed, 1) - 0.5) * 2;
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      pts.push(new Vector3(Math.sin(t * 3.1 + seed) * 0.35 * bend, t * 1.0, t * (0.6 + 0.6 * hash(seed, 2))));
    }
    return new TubeGeometry(new CatmullRomCurve3(pts), 18, 0.05, 5, false);
  });

/** A black sphere with a violet rim shell and ink tendrils that rise and curl off it. */
export function inkMass(v, parent, x, y, z, r, tendrils = 5, seed = 0) {
  const core = v.mesh('sphere', ink(v), parent, x, y, z, r, r * 1.08, r);
  const rim = v.mesh('sphere', violetRim(v), parent, x, y, z, r * 1.12, r * 1.2, r * 1.12);
  core.castShadow = rim.castShadow = false;
  rim.renderOrder = 1;
  for (let i = 0; i < tendrils; i++) {
    const a = (i / tendrils) * Math.PI * 2 + hash(i, seed) * 0.8;
    const t = v.mesh(tendrilGeo(v, seed * 7 + i), ink(v), parent, x + Math.cos(a) * r * 0.5, y - r * 0.2, z + Math.sin(a) * r * 0.5, r * 1.6, r * (1.2 + hash(i, seed + 3)), r * 1.6);
    t.rotation.y = -a + Math.PI / 2;
    t.castShadow = false;
  }
  return core;
}

/** A tall black tear with a pale lip. `h` is half the height of the slit. */
export function riftSlit(v, parent, x, y, z, h, w = 0.12) {
  const hole = v.mesh('sphere', ink(v), parent, x, y, z, w, h, w * 0.4);
  const lip = v.mesh('sphere', paleRim(v), parent, x, y, z, w * 1.55, h * 1.05, w * 0.75);
  hole.castShadow = lip.castShadow = false;
  lip.renderOrder = 1;
  return hole;
}

/** A framed glass pane. */
export function mirrorPane(v, parent, x, y, z, w, h, yaw = 0, roll = 0) {
  const pane = v.mesh('box', glass(v), parent, x, y, z, w, h, 0.03);
  const frame = v.mesh('box', gilt(v), parent, x, y, z - 0.022, w + 0.1, h + 0.1, 0.025);
  for (const n of [pane, frame]) {
    n.rotation.y = yaw;
    n.rotation.z = roll;
  }
  return pane;
}

/** A porcelain mask: pale oval, two black eye slits, a brow ridge and a thin smile. */
export function maskFace(v, parent, x, y, z, s, yaw = 0) {
  const face = v.mesh('sphere', porcelain(v), parent, x, y, z, 0.42 * s, 0.58 * s, 0.17 * s);
  const bits = [
    v.mesh('sphere', ink(v), parent, x - 0.16 * s, y + 0.12 * s, z + 0.15 * s, 0.12 * s, 0.032 * s, 0.03 * s),
    v.mesh('sphere', ink(v), parent, x + 0.16 * s, y + 0.12 * s, z + 0.15 * s, 0.12 * s, 0.032 * s, 0.03 * s),
    v.mesh('sphere', ink(v), parent, x, y - 0.27 * s, z + 0.14 * s, 0.14 * s, 0.018 * s, 0.03 * s),
    v.mesh('box', gilt(v), parent, x, y + 0.27 * s, z + 0.12 * s, 0.34 * s, 0.03 * s, 0.05 * s)
  ];
  for (const n of [face, ...bits]) n.rotation.y = yaw;
  return face;
}
