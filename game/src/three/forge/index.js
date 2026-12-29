// Code-built elemental weapons: `buildProceduralWeapon(entry, { lod, rarity, quality })` returns a THREE.Group in
// the forged GLBs' frame (metres, origin at the grip, blade +Y, width X, thickness Z) with the same named nodes
// (grip.primary, grip.secondary, edge.base, edge.tip, vfx.muzzle), so everything that holds, measures or trails a
// forged weapon handles these unchanged. Loaded on demand; nothing here is in the title bundle.
import { Group, Mesh, Object3D } from 'three';
import { buildKind, resolveKind, KINDS } from './kinds.js';
import { shellGeometry } from './fx.js';
import { forgeSurface, forgeFx, tickForge } from './material.js';
import { rarityIndex, ELEMENTS } from './contract.js';

export { KINDS, resolveKind, tickForge };
const cache = new Map(); // `${kind}:${element}:${lod}` → { geometry, nodes, fx, style, users, triangles }
const shells = new Map(); // `${kind}:${element}:${lod}:${tier}` → { geometry, users }
const FX_STRENGTH = [0, .42, .72, .88, 1];

function acquire(entry, lod) {
  const element = ELEMENTS.includes(entry.build?.element) ? entry.build.element : 'arcane', kind = resolveKind(entry.build?.kind, entry.family);
  const key = `${kind}:${element}:${lod}`;
  let hit = cache.get(key);
  if (!hit) {
    const built = buildKind({ ...entry, build: { ...entry.build, kind, element } }, lod);
    const base = built.nodes['edge.base'] ?? [0, 0, 0], tip = built.nodes['edge.tip'] ?? [0, 1, 0];
    const dx = tip[0] - base[0], dy = tip[1] - base[1], dz = tip[2] - base[2], len2 = dx * dx + dy * dy + dz * dz || 1;
    const geometry = built.mesh.build((x, y, z) => ((x - base[0]) * dx + (y - base[1]) * dy + (z - base[2]) * dz) / len2);
    hit = { key, kind, element, geometry, nodes: built.nodes, fx: built.fx, style: built.style, users: 0, triangles: built.mesh.triangles };
    cache.set(key, hit);
  }
  hit.users++;
  return hit;
}
function release(map, key) {
  const hit = map.get(key);
  if (hit && --hit.users <= 0) { hit.geometry?.dispose(); map.delete(key); }
}
function acquireShell(part, tier, lod) {
  const key = `${part.key}:${tier}`;
  let hit = shells.get(key);
  if (!hit) { hit = { geometry: shellGeometry(part.fx, { tier, lod, key }), users: 0 }; shells.set(key, hit); }
  hit.users++;
  return { key, geometry: hit.geometry };
}

/**
 * @param entry  a procedural record: { family, build: { kind, element, school } }
 * @param o.lod 1 (held by you) | 2 (far, other players, icons); o.rarity id or 0..4; o.quality 'low' drops the shell
 * @returns THREE.Group; `userData.tick(dt, t)` advances the shared clock (optional when the scene already calls
 *          tickForge), `userData.dispose()` returns geometry to the cache and frees the materials
 */
export function buildProceduralWeapon(entry, { lod = 1, rarity = 0, quality = 'high' } = {}) {
  const level = lod === 1 ? 1 : 2, tier = typeof rarity === 'number' ? Math.max(0, Math.min(4, rarity | 0)) : rarityIndex(rarity);
  const part = acquire(entry, level), group = new Group();
  group.name = `forge:${part.element}-${part.kind}`;
  const withShell = quality !== 'low' && tier > 0;
  const shell = withShell ? acquireShell(part, tier, level) : null;
  const surface = forgeSurface({ element: part.element, tier, quality });
  const glow = shell?.geometry ? forgeFx({ element: part.element, strength: FX_STRENGTH[tier], quality }) : null;
  if (glow) glow.userData.baseOpacity = glow.opacity;
  const one = (name, mirror) => {
    const holder = new Group(); holder.name = name;
    const body = new Mesh(part.geometry, surface); body.name = 'forge.body'; body.castShadow = level === 1;
    holder.add(body);
    if (glow) { const fx = new Mesh(shell.geometry, glow); fx.name = 'forge.fx'; fx.renderOrder = 2; fx.userData.noShadow = true; fx.castShadow = false; holder.add(fx); }
    if (mirror) holder.scale.x = -1;
    return holder;
  };
  const pair = part.kind === 'daggers';
  if (pair) { const r = one('blade.right', false), l = one('blade.left', true); r.position.x = -.07; l.position.x = .07; group.add(r, l); }
  else group.add(one('blade', false));
  // Named points. A pair keeps its edge inside the right-hand blade, so the points follow that hand.
  const first = group.children[0];
  for (const [name, p] of Object.entries(part.nodes)) {
    const node = new Object3D(); node.name = name; node.position.set(p[0], p[1], p[2]);
    if (!pair) group.add(node);
    else if (name === 'grip.primary') { node.position.x = -.07; group.add(node); }
    else if (name === 'grip.secondary') { node.position.x = .07; group.add(node); }
    else first.add(node);
  }
  const shellTriangles = shell?.geometry ? shell.geometry.index.count / 3 : 0;
  group.userData = {
    forge: { kind: part.kind, element: part.element, tier, lod: level, pair },
    triangles: (part.triangles + shellTriangles) * (pair ? 2 : 1), drawCalls: (glow ? 2 : 1) * (pair ? 2 : 1),
    materials: glow ? [surface, glow] : [surface],
    tick: tickForge,
    setFade(v) {
      const a = Math.max(0, Math.min(1, v)); surface.transparent = a < 1; surface.opacity = a; surface.depthWrite = a >= 1;
      if (glow) glow.opacity = glow.userData.baseOpacity * a;
    },
    dispose() {
      if (group.userData.disposed) return; group.userData.disposed = true;
      release(cache, part.key); if (shell) release(shells, shell.key);
      surface.dispose(); glow?.dispose(); group.removeFromParent();
    },
  };
  return group;
}
/** Cache occupancy, for tests and leak hunts. */
export const forgeCacheSize = () => cache.size + shells.size;
