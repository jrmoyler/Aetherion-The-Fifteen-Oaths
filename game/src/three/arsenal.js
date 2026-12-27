// Arsenal weapons on character bodies: forged GLBs and code-built elemental pieces alike.
//
// The weapon a character has equipped is carried the way its family is carried (forge/holds.js): in the right hand
// at its authored `grip.primary`, in both hands, strapped to the left arm, worn on the forearm or shoulder, or as a
// folded device on the belt. Out of combat it can be stowed across the back. Each carry owns its materials, so a
// body's fade and its disposal never touch another character's weapon, and nothing is left behind on a swap.
import { Color, Group, Box3, BufferGeometry, Vector3, Quaternion, Euler, Matrix4, Object3D } from 'three';
import { loadModel } from './models.js';
import { arsenalWeaponMaterial } from './char-material-forge.js';
import { canonWeapon, arsenalForGear } from '../../../shared/arsenal.js';
import { weaponEntry, weaponClassOf, rarityIndex, lookElement, readGear } from './forge/contract.js';
import { BASIS, holdPlan, loaderName, gripPoint } from './forge/holds.js';
import { cloneSurface } from './forge/clone.js';
import { carryRest, carriesRest } from './anim-carry.js';
import { backDepth, gripHand, heldScale } from './grip.js';

export { cloneSurface };

const base = () => `${import.meta.env?.BASE_URL ?? '/'}assets/arsenal/`;
const AXES = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
// How each family sits on the back, as a lean from vertical (radians) in the wearer's own frame.
const LEAN = { polearms: .2, archery: .16, casting_implements: .2, shields: 0, ritual: 0, deployables: 0, integrated: 0, martial: 0, thrown: .5 };
const UP = new Vector3(0, 1, 0);
const _m = new Matrix4(), _v = new Vector3(), _q = new Quaternion(), _q2 = new Quaternion(), _s = new Vector3();

/** Arsenal id for the weapon an actor should show: the equipped item if known, else the canon piece. */
export function arsenalWeaponOf(item, oath, cls) {
  if (item?.arsenal && weaponEntry(item.arsenal)) return item.arsenal;
  if (item?.slot === 'weapon') return arsenalForGear({ slot: 'weapon', oath: item.oath ?? oath, cls, rarity: item.rarity, seed: item.id ?? '' });
  return canonWeapon(oath, cls);
}
/** Everything a carry needs from an item (or from another player's public gear): `{ id, rarity, element }`. */
export function weaponLook(item, oath, cls) {
  return { id: arsenalWeaponOf(item, oath, cls), rarity: rarityIndex(item), element: lookElement(item, oath) };
}

const namedNode = (model, name) => model.getObjectByName(loaderName(name)) ?? model.getObjectByName(name) ?? null;
function socketsOf(model) {
  const out = {};
  for (const name of ['grip.primary', 'grip.secondary', 'edge.base', 'edge.tip', 'vfx.muzzle']) { const node = namedNode(model, name); if (node) out[name] = node.position.toArray(); }
  return out;
}
/** Seat a holder on a hand socket with the weapon's axes mapped by `basis`, at `size` whatever the socket's scale. */
function seat(holder, socket, basisName, size = [1, 1, 1]) {
  const b = BASIS[basisName] ?? BASIS.edge;
  _m.makeBasis(_v.fromArray(b[0]), new Vector3().fromArray(b[1]), new Vector3().fromArray(b[2]));
  holder.quaternion.setFromRotationMatrix(_m);
  socket.updateWorldMatrix(true, false); socket.getWorldScale(_s);
  // The hand sockets' scale is uniform, so a size per weapon axis survives the turn into the socket.
  holder.scale.set(size[0] / _s.x, size[1] / _s.x, size[2] / _s.x);
  socket.add(holder);
}
/** Mount a holder on a bone but oriented in the actor's own frame, so it reads the same on every rig. */
function mountUpright(holder, bone, actorRoot, euler, offset, size = 1) {
  actorRoot.updateWorldMatrix(true, false); bone.updateWorldMatrix(true, false);
  const desired = actorRoot.getWorldQuaternion(_q).multiply(_q2.setFromEuler(euler));
  const inverse = bone.getWorldQuaternion(new Quaternion()).invert();
  const scale = bone.getWorldScale(_s);
  holder.quaternion.copy(inverse).multiply(desired);
  holder.position.copy(offset).applyQuaternion(actorRoot.getWorldQuaternion(_q)).applyQuaternion(inverse).divide(scale);
  holder.scale.set(size / scale.x, size / scale.y, size / scale.z);
  bone.add(holder);
}

/** Size and centre of a part in its own frame (measured before it is parented anywhere). */
function measure(part) {
  const at = part.position.clone(); part.position.set(0, 0, 0); part.updateMatrixWorld(true);
  const box = new Box3().setFromObject(part);
  part.position.copy(at);
  return { size: box.getSize(new Vector3()).toArray(), centre: box.getCenter(new Vector3()) };
}
/**
 * The pose a part takes slung across the back: holder `{ quaternion, position, scale }` in the back socket's frame.
 * `inset` is where the part sits inside its holder (its grip offset), which the pose takes out again.
 */
function backPose(bounds, inset, entry, socket, actorRoot, depth = 0) {
  // Lay the weapon's longest measured side along the carry line and keep its thinnest side against the back.
  const { size, centre } = bounds;
  const long = size.indexOf(Math.max(...size)), thin = size.indexOf(Math.min(...size));
  const fit = new Quaternion();
  if (long !== 1) fit.setFromUnitVectors(AXES[long], UP);
  const thinAxis = AXES[thin].clone().applyQuaternion(fit);
  if (Math.abs(thinAxis.z) < .9 && long !== thin) fit.premultiply(new Quaternion().setFromUnitVectors(thinAxis.setY(0).normalize(), AXES[2]));
  // Orient in the actor's frame (upright, facing +Z) so the carry reads the same on every rig, then express that
  // in the socket's local space. The socket follows the spine from there.
  actorRoot.updateWorldMatrix(true, false); socket.updateWorldMatrix(true, false);
  const lean = LEAN[entry.family] ?? .62;
  const desired = actorRoot.getWorldQuaternion(new Quaternion()).multiply(new Quaternion().setFromEuler(new Euler(0, 0, lean)));
  const inverse = socket.getWorldQuaternion(new Quaternion()).invert();
  // Stand the piece off the back by half its own thickness so plates and cloaks do not swallow it.
  // Long hafts ride a little high so the butt clears the ground; broad shields ride low so they clear the head.
  const lift = entry.family === 'shields' ? -.22 : size[long] > 1.5 ? .12 : 0;
  const world = socket.getWorldScale(new Vector3()), scale = new Vector3(1 / world.x, 1 / world.y, 1 / world.z);
  const quaternion = inverse.clone().multiply(desired).multiply(fit);
  const position = new Vector3(0, lift, -(Math.min(...size) / 2 + .012 + depth)).applyQuaternion(desired).applyQuaternion(inverse).multiply(scale)
    .sub(centre.clone().add(inset).applyQuaternion(quaternion).multiply(scale));
  return { quaternion, position, scale };
}

/** Pale raw stocks read as toys beside the forged pieces: stained to walnut. */
const STAIN = { 'arsenal:archery/repeating-crossbow': new Color(.42, .34, .3) };

async function loadForged(id, entry, lod, quality) {
  const gltf = await loadModel(base() + (entry.lods[lod] ?? entry.lods[2] ?? entry.lods[1]).path);
  const model = gltf.scene.clone(true), own = [];
  model.traverse((node) => {
    if (!node.isMesh) return;
    // The blade and stock carry the silhouette. Pins, wrapped cord and
    // micro-bevels are smaller than a medium shadow texel but stay visible.
    const fitting = /^(peened pin|cord|edge|pin|stitch|rivet)/i;
    node.castShadow = quality !== 'medium' || !fitting.test(node.material?.name ?? '');
    node.receiveShadow = false;
    // Forged metal response (brushed/hammered detail, worn edges, rim). The upgraded twin is shared per source
    // material and tier; this carry draws with its own copy so a fade or a rarity finish stays on this weapon.
    const one = (m) => { const twin = cloneSurface(arsenalWeaponMaterial(m, quality)); if (STAIN[id] && /^wood/.test(m.name)) twin.color.multiply(STAIN[id]); own.push(twin); return twin; };
    node.material = Array.isArray(node.material) ? node.material.map(one) : one(node.material);
  });
  if (SIDE_BARREL.has(id)) layBarrel(model);
  return { model, materials: own, tick: null, release: null };
}

/** Sleeves whose barrel was modelled square to the arm: it is laid along the sleeve, so it points where the fist does. */
const SIDE_BARREL = new Set(['arsenal:integrated/wrist-emitter', 'arsenal:integrated/exo-arm']), laidGeometry = new WeakMap();
function layBarrel(model) {
  const muzzle = namedNode(model, 'vfx.muzzle'); if (!muzzle) return;
  const y0 = muzzle.position.y, PROUD = .11, SEAT = .118;
  const turn = (v) => v.set(v.x, y0 + v.z - .1, SEAT - (v.y - y0));
  model.traverse((node) => {
    if (!node.isMesh) return;
    let laid = laidGeometry.get(node.geometry);
    if (!laid) { laid = turnProud(node.geometry, PROUD, turn); laidGeometry.set(node.geometry, laid); }
    node.geometry = laid;
  });
  for (const name of ['vfx.muzzle', 'edge.base', 'edge.tip']) {
    const node = namedNode(model, name);
    if (node && node.position.z > PROUD) { turn(node.position); node.updateMatrix(); }
  }
}
/** A copy of `source` with every separate piece that reaches past z = `proud` moved by `turn` (+Z becomes +Y). */
function turnProud(source, proud, turn) {
  const g = source.clone(), at = g.attributes.position, n = at.count, root = Int32Array.from({ length: n }, (_, i) => i), welded = new Map();
  const find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  const join = (a, b) => { root[find(a)] = find(b); };
  for (let i = 0; i < n; i++) { const key = [at.getX(i), at.getY(i), at.getZ(i)].map((x) => Math.round(x * 1e4)).join(); if (welded.has(key)) join(i, welded.get(key)); else welded.set(key, i); }
  const count = g.index?.count ?? n, vertex = (i) => (g.index ? g.index.getX(i) : i);
  for (let i = 0; i + 2 < count; i += 3) { join(vertex(i), vertex(i + 1)); join(vertex(i), vertex(i + 2)); }
  const top = new Float32Array(n).fill(-Infinity);
  for (let i = 0; i < n; i++) { const r = find(i); top[r] = Math.max(top[r], at.getZ(i)); }
  const v = new Vector3();
  for (let i = 0; i < n; i++) {
    if (top[find(i)] <= proud) continue;
    turn(v.fromBufferAttribute(at, i)); at.setXYZ(i, v.x, v.y, v.z);
    for (const name of ['normal', 'tangent']) { const a = g.attributes[name]; if (a) { const y = a.getY(i), z = a.getZ(i); a.setY(i, z); a.setZ(i, -y); } }
  }
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}
async function loadBuilt(entry, lod, quality, rarity) {
  const { buildProceduralWeapon } = await import('./forge/index.js');
  const model = buildProceduralWeapon(entry, { lod, rarity, quality });
  const own = [];
  model.traverse((node) => { if (node.isMesh) own.push(...[node.material].flat()); });
  return { model, materials: own, tick: model.userData.tick ?? null, release: model.userData.dispose ?? null };
}

/** Keep one half of a pair that was modelled side by side (`side` -1: weapon -X, +1: weapon +X). */
function halfOf(model, side) {
  const half = model.clone(true), sided = [];
  half.traverse((node) => { if (node.isMesh) sided.push(node); });
  // The forge merges meshes by material, so one mesh holds the steel of both blades: cut it by triangle, not by mesh.
  for (const mesh of sided) { const geometry = sideOf(mesh.geometry, side); if (geometry) mesh.geometry = geometry; else mesh.removeFromParent(); }
  return half;
}
/** The triangles of `source` on one side of x = 0 (shared vertices, own index), or null when there are none. */
const sidedGeometry = new WeakMap();
function sideOf(source, side) {
  let pair = sidedGeometry.get(source); if (!pair) sidedGeometry.set(source, pair = {});
  if (side in pair) return pair[side];
  const at = source.attributes.position, count = source.index?.count ?? at.count, vertex = (i) => (source.index ? source.index.getX(i) : i), keep = [];
  for (let i = 0; i + 2 < count; i += 3) { const a = vertex(i), b = vertex(i + 1), c = vertex(i + 2); if ((at.getX(a) + at.getX(b) + at.getX(c)) * side >= 0) keep.push(a, b, c); }
  if (!keep.length) return (pair[side] = null);
  if (keep.length === count) return (pair[side] = source);
  const cut = new BufferGeometry(); for (const [name, attribute] of Object.entries(source.attributes)) cut.setAttribute(name, attribute);
  cut.setIndex(keep); cut.boundingSphere = source.boundingSphere; return (pair[side] = cut);
}

/**
 * Put an arsenal weapon on a body. Resolves to a handle, or null when the record is unknown, the body has nowhere
 * to carry it, or the model cannot load (the character simply carries nothing extra).
 * @param opts.lod 1 | 2; opts.rarity 0..4 or id; opts.element element of the finish; opts.stowed start on the back
 */
/**
 * What an adventurer carries, as parts for carryArsenal. `equipment`: your own (drawn weapon, off hand, stowed second
 * weapon). `gear`: another adventurer's public gear. With neither, the discipline's canon piece.
 * @returns {{ id, rarity, element, stowed }[]}
 */
export function loadoutParts({ equipment = null, gear = null, oath, cls, thin = false } = {}) {
  const parts = [], away = (hand) => hand === 'both' || hand === 'placed';
  if (equipment) {
    const main = equipment.weapon, off = equipment.offhand, second = equipment.weapon2;
    if (main) parts.push({ ...weaponLook(main, oath, cls), stowed: false });
    const hand = main ? weaponClassOf(parts[0].id, cls).hand : 'right';
    if (off?.arsenal) parts.push({ id: off.arsenal, rarity: rarityIndex(off), element: lookElement(off, oath), stowed: away(hand) });
    if (second?.arsenal) parts.push({ id: second.arsenal, rarity: rarityIndex(second), element: lookElement(second, oath), stowed: true });
    return parts;
  }
  const seen = readGear(gear);
  if (seen && (seen.weapon || seen.offhand || seen.stowed)) {
    if (seen.weapon) parts.push({ id: seen.weapon, rarity: seen.rarity, element: seen.element ?? lookElement(null, oath), stowed: false });
    const hand = seen.weapon ? weaponClassOf(seen.weapon, cls).hand : 'right';
    if (seen.offhand) parts.push({ id: seen.offhand, rarity: 0, element: null, stowed: away(hand) });
    if (seen.stowed && !thin) parts.push({ id: seen.stowed, rarity: 0, element: null, stowed: true });
    return parts;
  }
  return [{ ...weaponLook(null, oath, cls), rarity: 0, stowed: false }];
}

export async function carryArsenal(body, id, { lod = 1, actorRoot = body.root, rarity = 0, element = null, stowed = false } = {}) {
  const entry = weaponEntry(id), sockets = body.sockets ?? {};
  if (!entry) return null;
  const quality = body.materialQuality ?? 'high', tier = rarityIndex(rarity);
  let made;
  try { made = entry.build ? await loadBuilt(entry, lod, quality, tier) : await loadForged(id, entry, lod, quality); }
  catch (error) { console.warn('[arsenal] Weapon unavailable', id, error); return null; }
  if (!(sockets['socket.back'] ?? sockets['socket.hand.R'])?.parent) { made.release?.(); for (const m of made.materials) m.dispose(); return null; } // body was replaced meanwhile
  const { model } = made;
  const plan = holdPlan(id, entry, weaponClassOf(id).hand);
  const points = socketsOf(model), grip = gripPoint(plan, points);
  const right = sockets['socket.hand.R'], left = sockets['socket.hand.L'], back = sockets['socket.back'];
  const holders = [], ticks = made.tick ? [made.tick] : [], releases = made.release ? [made.release] : [];
  const holder = new Group(); holder.name = `arsenal:${id}`;
  let primary = model, mode = plan.mode, inHand = false;
  // A body with its canon weapon baked into the mesh keeps its hands as authored: everything rides the back.
  const hands = !!body.emptyHands && !!right;
  const bounds = new Map(), grips = [];
  const place = (socket, basis, part, at) => {
    const h = holders.length ? new Group() : holder; h.name = holder.name;
    bounds.set(h, measure(part));
    part.position.set(-at[0], -at[1], -at[2]); h.add(part); seat(h, socket, basis, heldScale(entry, mode)); holders.push(h);
    // One owner per job: `carryRest` points the weapon, so the hand only closes on it and leaves the wrist to the clip.
    const side = socket === left ? 'L' : 'R', held = mode, turn = !carriesRest(entry, plan, held), close = () => gripHand(body, side, entry, held, turn);
    grips.push({ close, open: close() }); return h;
  };
  if (hands && mode === 'dual' && left) {
    const pair = [namedNode(model, 'blade.right'), namedNode(model, 'blade.left')];
    if (pair[0] && pair[1]) { // code-built pairs come as two named halves, each with its grip at its own origin
      primary = pair[0]; pair[0].removeFromParent(); pair[1].removeFromParent();
      place(right, plan.basis, pair[0], [0, 0, 0]); place(left, plan.basis, pair[1], [0, 0, 0]);
    } else {
      const second = points['grip.secondary'] ?? grip;
      primary = halfOf(model, Math.sign(grip[0]) || -1);
      place(right, plan.basis, primary, grip); place(left, plan.basis, halfOf(model, -(Math.sign(grip[0]) || -1)), second);
    }
    inHand = true;
  } else if (hands && mode === 'fists' && left) {
    place(right, 'wornR', model, grip); place(left, 'wornL', model.clone(true), grip); inHand = true;
  } else if (hands && mode === 'forearm') {
    place(right, 'wornR', model, grip); inHand = true;
  } else if (hands && mode === 'shield' && left) {
    place(left, plan.basis, model, grip); inHand = true;
  } else if (hands && mode === 'left' && left) {
    place(left, plan.basis, model, grip); inHand = true;
  } else if (hands && (mode === 'right' || mode === 'dual' || mode === 'fists' || mode === 'left' || mode === 'shield')) {
    place(right, plan.basis === 'shield' ? 'muzzle' : plan.basis, model, grip); mode = 'right'; inHand = true;
  } else if (mode === 'shoulder' && (sockets['upperarm.R'] ?? back)) {
    // Stands on the right shoulder: seat the middle of its base on the joint.
    const size = new Box3().setFromObject(model), centre = size.getCenter(new Vector3());
    holder.add(model); model.position.set(-centre.x, -size.min.y, -centre.z);
    const arm = sockets['upperarm.R'];
    if (arm) mountUpright(holder, arm, actorRoot, new Euler(0, 0, 0), new Vector3(-.015, -.005, -.05), .62);
    else mountUpright(holder, back, actorRoot, new Euler(0, 0, 0), new Vector3(-.2, .1, 0), .62);
    holders.push(holder);
  } else if (mode === 'belt' && (sockets.hips ?? back)) {
    // A deployable is not held: it rides folded on the belt, at a third of the size it unfolds to.
    const size = new Box3().setFromObject(model), span = size.getSize(new Vector3()), centre = size.getCenter(new Vector3());
    const folded = Math.min(1, .24 / Math.max(span.x, span.y, span.z));
    holder.add(model); model.position.set(-centre.x, -size.min.y, -centre.z);
    const hips = sockets.hips;
    if (hips) mountUpright(holder, hips, actorRoot, new Euler(.12, Math.PI, 0), new Vector3(.19, -.04, -.1), folded);
    else mountUpright(holder, back, actorRoot, new Euler(.12, Math.PI, 0), new Vector3(.13, -.42, -.1), folded);
    holders.push(holder);
  } else if (back) {
    mode = 'back'; model.position.set(0, 0, 0); holder.add(model); back.add(holder); holders.push(holder);
    const pose = backPose(measure(model), model.position, entry, back, actorRoot, backDepth(body, back));
    holder.quaternion.copy(pose.quaternion); holder.position.copy(pose.position); holder.scale.copy(pose.scale);
  } else { made.release?.(); for (const m of made.materials) m.dispose(); return null; }

  // Rarity you can see: a finish on the metal for every tier, an aura from epic, a signature from legendary.
  const meshes = [];
  for (const h of holders) h.traverse((node) => { if (node.isMesh) meshes.push(node); });
  const materials = new Set(); for (const mesh of meshes) for (const m of [mesh.material].flat()) materials.add(m);
  const edge = { base: namedNode(primary, 'edge.base'), tip: namedNode(primary, 'edge.tip'), muzzle: namedNode(primary, 'vfx.muzzle') ?? namedNode(primary, 'edge.tip') };
  if (!entry.build && (tier > 0 || element) && lod <= 2) {
    try {
      const { finishForged } = await import('./forge/rarity.js');
      for (const h of holders) {
        const finish = finishForged(h, { rarity: tier, element, quality, lod });
        if (finish.tick) ticks.push(finish.tick);
        if (finish.release) releases.push(finish.release);
        for (const mesh of finish.meshes) { meshes.push(mesh); for (const m of [mesh.material].flat()) materials.add(m); }
      }
    } catch (error) { console.warn('[arsenal] Rarity finish unavailable', id, error); }
  } else if (entry.build && tier > 1) {
    const { rarityHalo } = await import('./forge/halo.js');
    for (const h of holders) {
      const a = namedNode(h, 'edge.base'), b = namedNode(h, 'edge.tip'); if (!a || !b) continue;
      const halo = rarityHalo(a.position.toArray(), b.position.toArray(), tier, element ?? entry.element); a.parent.add(halo); meshes.push(halo); materials.add(halo.material);
    }
  }

  // Fade and disposal follow the body without sharing its material list: each carry remembers its own authored state.
  const authored = new Map();
  for (const m of materials) authored.set(m, { opacity: m.opacity, transparent: m.transparent, depthWrite: m.depthWrite });
  let disposed = false, isStowed = false, restore = null;
  const handle = {
    id, entry, plan, mode, holder, holders, meshes, held: inHand, edge, tier, element,
    /** Blade length in metres, as authored: edge base to edge tip. */
    reach: edge.base && edge.tip ? edge.base.position.distanceTo(edge.tip.position) : 0,
    tick: ticks.length ? (dt, t) => { for (const tick of ticks) tick(dt, t); } : null,
    setFade(value) {
      const fade = Math.max(0, Math.min(1, value));
      for (const [m, was] of authored) {
        const transparent = was.transparent || fade < .99;
        if (m.transparent !== transparent) { m.transparent = transparent; m.needsUpdate = true; }
        m.opacity = was.opacity * fade; m.depthWrite = was.depthWrite && fade > .02;
      }
    },
    get stowed() { return isStowed; },
    /** Sling a hand-held weapon across the back, or take it in hand again. Worn and mounted pieces stay put. */
    setStowed(on) {
      on = !!on && inHand && !!back && (mode === 'right' || mode === 'left' || mode === 'shield' || mode === 'dual');
      if (on === isStowed || disposed) return isStowed;
      if (on) {
        restore = holders.map((h) => ({ h, parent: h.parent, q: h.quaternion.clone(), p: h.position.clone(), s: h.scale.clone() }));
        holders.forEach((h, i) => {
          const pose = backPose(bounds.get(h), h.children[0].position, entry, back, actorRoot, backDepth(body, back));
          back.add(h); h.quaternion.copy(pose.quaternion); h.scale.copy(pose.scale); h.position.copy(pose.position);
          if (holders.length > 1) h.position.x += (i ? -.07 : .07) * pose.scale.x; // a pair rides side by side
        });
      } else if (restore) {
        for (const r of restore) { r.parent?.add(r.h); r.h.quaternion.copy(r.q); r.h.position.copy(r.p); r.h.scale.copy(r.s); }
        restore = null;
      }
      for (const g of grips) { if (on) { g.open?.(); g.open = null; } else g.open ??= g.close(); } // an empty hand opens
      isStowed = on;
      return isStowed;
    },
    dispose() {
      if (disposed) return; disposed = true;
      for (const h of holders) h.removeFromParent();
      for (const g of grips) g.open?.();
      for (const release of releases) release();
      for (const m of materials) m.dispose();
      const list = body.carried; if (list) { const at = list.indexOf(handle); if (at >= 0) list.splice(at, 1); }
      if (body.arsenalWeapon === id && !list?.some((other) => other.id === id)) body.arsenalWeapon = null;
    },
  };
  /** `rest(dt, animator)`: how the weapon rides between actions (anim-carry.js); null for worn and aimed pieces. */
  handle.rest = carryRest(handle, actorRoot);
  follow(body);
  body.carried.push(handle); body.arsenalWeapon = id;
  handle.setFade(body.carriedFade ?? 1);
  if (stowed) handle.setStowed(true);
  return handle;
}
/** Make a body's own fade and disposal reach whatever it carries (once per body). */
function follow(body) {
  if (body.carried) return;
  body.carried = []; body.carriedFade = 1;
  const fade = body.setFade?.bind(body), dispose = body.dispose?.bind(body);
  if (fade) body.setFade = (value) => { fade(value); body.carriedFade = value; for (const handle of body.carried) handle.setFade(value); };
  if (dispose) body.dispose = () => { for (const handle of [...body.carried]) handle.dispose(); dispose(); };
}
/** Advance every animated weapon a body carries (element shaders share one clock; this is for per-weapon parts). */
export function tickCarried(body, dt, t) {
  const list = body?.carried; if (!list) return;
  for (let i = 0; i < list.length; i++) list[i].tick?.(dt, t);
}

/** Older name, kept for the character window and the inspector. */
export const slingWeapon = carryArsenal;
// A probe so tools can see the same node other modules read.
export const _nodeForTest = (model, name) => namedNode(model, name) ?? new Object3D();
