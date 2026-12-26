// What people carry. Each prop is one small merged mesh in vertex colours, and says where the hands go; the arms are then
// solved onto it (person.js), so a crate is held by its sides on a tall body and a short one alike.
// Chest space: x to the person's left, y up from the breastbone, z forward, in metres on a 1.8 m body.
import { BoxGeometry, Color, ConeGeometry, CylinderGeometry, Float32BufferAttribute, Matrix4, MeshStandardMaterial, Euler, Quaternion, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const wood = 0x7a5230, dark = 0x46301f, brass = 0xc0924a, linen = 0xc9b48a, crust = 0xc27f3b, paper = 0xd8c79e, lamp = [4.2, 2.5, .95];
const put = (g, colour, [x, y, z] = [0, 0, 0], [a, b, c] = [0, 0, 0], [sx, sy, sz] = [1, 1, 1]) => {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv');
  g.applyMatrix4(new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(a, b, c)), new Vector3(sx, sy, sz)));
  const c3 = Array.isArray(colour) ? colour : new Color(colour).toArray(), data = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < data.length; i++) data[i] = c3[i % 3];
  g.setAttribute('color', new Float32BufferAttribute(data, 3)); return g;
};
const box = (w, h, d) => new BoxGeometry(w, h, d), rod = (r, h, r2 = r, n = 8) => new CylinderGeometry(r2, r, h, n), ball = (r) => new SphereGeometry(r, 10, 7);

const crate = () => { const parts = [put(box(.42, .3, .3), wood)]; for (const y of [-.13, .13]) for (const z of [-.155, .155]) parts.push(put(box(.45, .045, .02), dark, [0, y, z])); for (const x of [-.2, .2]) for (const z of [-.158, .158]) parts.push(put(box(.045, .3, .024), dark, [x, 0, z])); parts.push(put(ball(.09), 0x9c3d2e, [-.09, .17, .03]), put(ball(.09), 0xb8862f, [.08, .17, -.04]), put(ball(.08), 0x6d7f3a, [.1, .165, .09])); return parts; };
const lute = () => { const parts = [put(ball(.17), wood, [0, 0, -.02], [0, 0, 0], [1, 1.22, .5]), put(new CylinderGeometry(.165, .165, .012, 18), 0xb98645, [0, 0, .055], [Math.PI / 2, 0, 0], [1, 1, 1.2]), put(new CylinderGeometry(.045, .045, .014, 14), dark, [0, .05, .06], [Math.PI / 2, 0, 0]), put(box(.045, .42, .025), dark, [0, .4, .05]), put(box(.06, .1, .025), wood, [0, .63, .025], [-.5, 0, 0])]; for (const x of [-.012, 0, .012]) parts.push(put(box(.0025, .6, .003), linen, [x, .27, .07])); return parts; };
const book = () => [put(box(.17, .012, .23), 0x5b2430, [-.085, 0, 0], [0, 0, -.18]), put(box(.17, .012, .23), 0x5b2430, [.085, 0, 0], [0, 0, .18]), put(box(.155, .02, .21), paper, [-.08, .016, 0], [0, 0, -.14]), put(box(.155, .02, .21), paper, [.08, .016, 0], [0, 0, .14])];
const quill = () => [put(new ConeGeometry(.016, .2, 5), linen, [0, .13, 0], [0, 0, 0], [1, 1, .3]), put(rod(.004, .08, .002, 5), dark, [0, .02, 0])];
const tray = () => { const parts = [put(box(.46, .02, .28), wood), put(box(.48, .035, .02), dark, [0, .01, .14]), put(box(.48, .035, .02), dark, [0, .01, -.14])]; [[-.14, -.05], [0, .04], [.14, -.04], [-.07, .07], [.1, .08]].forEach(([x, z], i) => parts.push(put(ball(.062), i % 2 ? crust : 0xd49a55, [x, .045, z], [0, i, 0], [1.35, .72, .9]))); return parts; };
const staff = () => [put(rod(.017, 1.75, .014), wood, [0, 0, 0]), put(new TorusGeometry(.085, .012, 6, 14, 4.4), wood, [0, .94, 0], [0, 0, -.6]), put(rod(.045, .1, .045, 6), lamp, [0, .9, .0]), put(new ConeGeometry(.07, .05, 6), brass, [0, .975, 0]), put(rod(.055, .015, .055, 6), brass, [0, .845, 0])];
const broom = () => [put(rod(.014, 1.25), wood, [0, .1, 0]), put(new ConeGeometry(.13, .34, 9), 0xa8843f, [0, -.65, 0], [0, 0, 0], [1, 1, .6]), put(rod(.04, .05), 0x8a3a34, [0, -.5, 0], [0, 0, 0], [1.2, 1, .8])];
const parcel = () => [put(box(.26, .2, .16), linen), put(box(.27, .024, .17), 0x9c3d2e), put(box(.024, .21, .17), 0x9c3d2e), put(ball(.022), 0x9c3d2e, [0, .11, 0])];

/** at/turn: rest pose in chest space. R/L: grips in chest space. ground: the prop stands on the floor. */
export const PROPS = {
  porter: { make: crate, at: [0, -.16, .36], R: [-.23, -.2, .34], L: [.23, -.2, .34], sway: .012 },
  minstrel: { make: lute, at: [-.1, -.2, .23], turn: [.05, .1, -1.12], R: [-.1, -.2, .33], L: [.36, .02, .3], play: true },
  scribe: { make: book, at: [.07, -.1, .37], turn: [.6, 0, 0], L: [.09, -.17, .37], R: [-.02, -.02, .4], write: quill },
  baker: { make: tray, at: [0, -.17, .37], R: [-.24, -.2, .33], L: [.24, -.2, .33], sway: .008 },
  pilgrim: { make: staff, at: [-.33, -.12, .24], R: [-.33, -.06, .24], ground: .88 },
  sweeper: { make: broom, at: [-.02, -.28, .4], turn: [-.42, 0, .2], R: [-.12, .04, .24], L: [.05, -.22, .33], sweep: true },
  courier: { make: parcel, at: [.27, -.2, .13], turn: [0, -.3, 0], L: [.25, -.3, .2] },
};

const cache = new Map(); let material;
export function propGeometry(make) { if (!cache.has(make)) cache.set(make, mergeGeometries(make(), false)); return cache.get(make); }
/** Vertex colour alone looks like plastic: long grain, stains and worn high spots come from the object's own space. */
export function propMaterial() {
  if (material) return material;
  material = new MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: .04 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vProp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvProp = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vProp;
      float pHash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float pNoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(pHash(i), pHash(i + vec3(1,0,0)), f.x), mix(pHash(i + vec3(0,1,0)), pHash(i + vec3(1,1,0)), f.x), f.y), mix(mix(pHash(i + vec3(0,0,1)), pHash(i + vec3(1,0,1)), f.x), mix(pHash(i + vec3(0,1,1)), pHash(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float lit = step(1.2, diffuseColor.r); float grain = pNoise(vProp * vec3(22., 150., 110.)), stain = pNoise(vProp * 13.);
        diffuseColor.rgb *= mix(.62 + .34 * grain + .3 * stain, 1., lit); }`);
  };
  material.customProgramCacheKey = () => 'town-prop-1';
  return material;
}
