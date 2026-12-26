// The things a boss puts down to be broken: wardstone, seed pod, egg sac, pact anchor, sentry node. Each is a
// small built object with a lit core, never a shrunken creature, so what to hit reads at a glance. Two draw
// calls. actors.js skips the creature GLB for an actor whose public state carries `prop`; the runtime calls
// propFrame() instead of creatureFrame()'s body work.
import { BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, Mesh, MeshStandardMaterial, OctahedronGeometry, SphereGeometry, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const around = (n, make) => Array.from({ length: n }, (_, i) => make(i / n * Math.PI * 2, i));
const slab = (w, h, d, taper) => new CylinderGeometry(w * taper, w, h, 4, 1).rotateY(Math.PI / 4).scale(1, 1, d / w);

/** Metres, standing on y = 0. `solid` is the body, `lit` the part that glows and beats. `motion`: how the whole moves. */
const BUILD = {
  wardstone: { height: 2.7, body: '#59606c', rough: .85, metal: .05, motion: 'still', make: () => ({
    solid: [at(slab(.62, 2.3, .4, .62), 0, 1.3, 0), at(slab(.95, .3, .8, .85), 0, .15, 0), at(new ConeGeometry(.4, .42, 4).rotateY(Math.PI / 4).scale(1, 1, .65), 0, 2.64, 0),
      ...around(4, (a) => at(new BoxGeometry(.2, .5, .2), Math.cos(a) * .85, .2, Math.sin(a) * .85, .2, a, .25))],
    lit: [...[.75, 1.25, 1.75].flatMap((y) => [at(new TorusGeometry(.17, .035, 4, 12), 0, y, .33 - y * .045), at(new TorusGeometry(.17, .035, 4, 12), 0, y, -.33 + y * .045)]), at(new BoxGeometry(.05, 1.4, .05), 0, 1.25, .33), at(new BoxGeometry(.05, 1.4, .05), 0, 1.25, -.33)] }) },
  pod: { height: 1.9, body: '#4c5a2e', rough: .8, metal: 0, motion: 'breathe', make: () => ({
    solid: [...around(6, (a) => at(new SphereGeometry(.5, 6, 8, 0, 1.0).scale(1, 1.75, 1), Math.cos(a) * .1, .95, Math.sin(a) * .1, 0, -a, 0)), ...around(5, (a) => at(new ConeGeometry(.12, 1.1, 5), Math.cos(a) * .6, .12, Math.sin(a) * .6, 0, 0, 0).scale(1, 1, 1)), at(new ConeGeometry(.16, .5, 6), 0, 1.95, 0)],
    lit: [at(new SphereGeometry(.44, 10, 8).scale(1, 1.7, 1), 0, .95, 0)] }) },
  sac: { height: 1.5, body: '#d6cdb4', rough: .45, metal: 0, motion: 'breathe', make: () => ({
    solid: around(9, (a, i) => at(new CylinderGeometry(.018, .03, 1.5, 4), Math.cos(a) * .62, .5, Math.sin(a) * .62, Math.sin(a) * .75, 0, Math.cos(a) * -.75 + (i % 2) * .1)),
    lit: [at(new IcosahedronGeometry(.46, 2), 0, .62, 0), at(new IcosahedronGeometry(.34, 2), .38, .44, .1), at(new IcosahedronGeometry(.32, 2), -.32, .4, .22), at(new IcosahedronGeometry(.3, 2), .02, .36, -.42), at(new IcosahedronGeometry(.27, 2), .12, 1.08, .05)] }) },
  anchor: { height: 2.4, body: '#3a1a1e', rough: .4, metal: .75, motion: 'float', make: () => ({
    solid: [at(new CylinderGeometry(.08, .11, 1.7, 8), 0, 1.35, 0), at(new TorusGeometry(.2, .06, 6, 14), 0, 2.35, 0), at(new CylinderGeometry(.06, .06, .9, 6), 0, 1.95, 0, 0, 0, Math.PI / 2), at(new TorusGeometry(.62, .09, 6, 16, Math.PI), 0, 1.05, 0, 0, 0, Math.PI),
      at(new ConeGeometry(.17, .42, 4), .62, 1.2, 0), at(new ConeGeometry(.17, .42, 4), -.62, 1.2, 0)],
    lit: [at(new OctahedronGeometry(.24, 0).scale(1, 1.5, 1), 0, 1.35, 0), at(new TorusGeometry(.95, .03, 4, 28), 0, .06, 0, Math.PI / 2)] }) },
  sentry: { height: 1.9, body: '#4a4d52', rough: .38, metal: .8, motion: 'spin', make: () => ({
    solid: [...around(3, (a) => at(new CylinderGeometry(.045, .08, 1.15, 6), Math.cos(a) * .42, .52, Math.sin(a) * .42, Math.sin(a) * -.5, 0, Math.cos(a) * .5)), at(new CylinderGeometry(.3, .22, .26, 8), 0, 1.1, 0), at(new CylinderGeometry(.09, .12, .75, 8), 0, 1.45, .4, Math.PI / 2)],
    lit: [at(new IcosahedronGeometry(.24, 1), 0, 1.45, 0), at(new TorusGeometry(.44, .035, 5, 24), 0, 1.45, 0, .5), at(new TorusGeometry(.1, .03, 5, 12), 0, 1.45, .79)] }) },
};
export const PROP_IDS = Object.freeze(Object.keys(BUILD));

const cache = new Map();   // the built geometry is tiny and shared for the life of the page
function geometry(kind) {
  let g = cache.get(kind);
  if (!g) {
    const parts = BUILD[kind].make(), merge = (list) => mergeGeometries(list.map((p) => { const n = p.index ? p.toNonIndexed() : p, out = new BufferGeometry(); out.setAttribute('position', n.attributes.position); out.computeVertexNormals(); return out; }));
    cache.set(kind, g = { solid: merge(parts.solid), lit: merge(parts.lit) });
  }
  return g;
}

const live = new WeakMap();
/** Build the object an actor is. Unknown kinds become a wardstone, so a new one is never invisible. */
export function buildProp(kind, glow = '#ffffff', shadows = true) {
  const spec = BUILD[kind] ?? BUILD.wardstone, g = geometry(BUILD[kind] ? kind : 'wardstone'), group = new Group();
  const solid = new Mesh(g.solid, new MeshStandardMaterial({ color: spec.body, roughness: spec.rough, metalness: spec.metal, transparent: true }));
  const lit = new Mesh(g.lit, new MeshStandardMaterial({ color: new Color(glow).multiplyScalar(.35), emissive: glow, emissiveIntensity: 1, roughness: .5, transparent: true }));
  solid.castShadow = solid.receiveShadow = shadows;
  // Nothing in the world is picked by ray through a creature; the sim owns targeting.
  solid.raycast = lit.raycast = () => {};
  group.add(solid, lit); group.name = `prop:${kind}`;
  return { group, solid, lit, spec, t: 0, k: 0, hurt: 0, hp: null, dispose() { group.removeFromParent(); solid.material.dispose(); lit.material.dispose(); } };
}
/** `glow`: the colour of its lit parts, asked for once. */
export function propFrame(actor, dt, env, glow) {
  let P = live.get(actor);
  if (!P) {
    P = buildProp(actor.prop, glow(), (env.quality?.name ?? 'high') !== 'low');
    // The object has its own size: the scale the actor carries belongs to the creature it stands in for.
    actor.root.scale.setScalar(1); actor.root.add(P.group); actor.propHeight = P.spec.height; live.set(actor, P);
  }
  P.t += dt;
  const dead = actor.alive === false, fade = Math.max(0, actor.fade ?? 1);
  P.k = Math.max(0, Math.min(1, P.k + (dead ? -3.5 : 2.6) * dt));
  if (P.hp != null && actor.hp < P.hp) P.hurt = 1;
  P.hp = actor.hp; P.hurt = Math.max(0, P.hurt - dt * 4);
  const worn = 1 - Math.max(0, Math.min(1, actor.hp / (actor.mhp || 1))), beat = .5 + .5 * Math.sin(P.t * (2.4 + worn * 7));
  const rise = 1 - (1 - P.k) ** 3, over = dead ? 1 + (1 - P.k) * .25 : 1, breathe = P.spec.motion === 'breathe' ? 1 + (.03 + .05 * worn) * beat : 1;
  P.group.visible = actor.visible !== false && P.k > .01;
  P.group.scale.set(over * breathe * (1 + P.hurt * .07), Math.max(.02, rise) * (2 - breathe) * (1 - P.hurt * .05), over * breathe * (1 + P.hurt * .07));
  P.group.rotation.y = P.spec.motion === 'spin' ? P.t * .9 : P.spec.motion === 'float' ? P.t * .5 : 0;
  P.group.position.y = P.spec.motion === 'float' ? .16 + .1 * Math.sin(P.t * 1.7) : 0;
  P.lit.material.emissiveIntensity = .7 + .7 * beat + P.hurt * 1.4 + (dead ? 1.2 : 0);
  P.solid.material.opacity = P.lit.material.opacity = fade * Math.min(1, P.k * 2.5);
}
export function dropProp(actor) { const P = live.get(actor); if (P) { P.dispose(); live.delete(actor); } }
