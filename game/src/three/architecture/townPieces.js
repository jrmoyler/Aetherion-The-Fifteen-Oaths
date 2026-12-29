// The furniture the fifteen towns share: statues, urns, troughs, crates, barrels, benches, tripods and lamp posts.
// The plans (kit.js) say where each stands and what the town makes it of; the modelled piece from assets/sanctuary/town.bin
// (tools/blender/sanctuary/town.py) takes the place of the plan's plain shape, dyed with that town's stone, timber and metal.
import * as THREE from 'three';
import { gather, readPieces } from './plazaKit.js';

const KINDS = { statue: ['knight', 'maiden', 'saint'], urn: ['urn'], planter: ['planter'], crate: ['crate'], crates: ['crates'], barrel: ['barrel'], bench: ['bench'], brazier: ['brazier'], lanternPost: null };
const LIVE = /^(emissive|foliage|liquid)\./;              // flames, lit glass and leaves stay the plan's own
const family = (key, surface) => /^(wood|bark)\./.test(key) ? 'wood' : /^metal\./.test(key) ? 'metal' : /^(stone|paving|concrete|ashlar|ice|crystal|marble)\./.test(key) ? 'stone' : surface;

export async function loadTown(base) {
  const response = await fetch(`${base}town.bin`); if (!response.ok) throw Error(`town pieces ${response.status}`);
  return readPieces(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

/** Which modelled pieces stand for a plan's prototype, or null when it has none. */
export function piecesFor(proto) {
  const kind = proto.slice(0, proto.indexOf(':'));
  if (kind === 'lanternPost') return { '3.4': ['lamp34'], '3.6': ['lamp36'] }[proto.slice(proto.lastIndexOf(':') + 1)] ?? null;
  return KINDS[kind] ?? null;
}

/**
 * swap(proto, matrices, parts) -> { meshes, rest } for builder.js: `meshes` are the modelled pieces, `rest` the parts of the
 * plan still to be drawn. `colour(id)` is what the town's own material is tinted.
 */
export function createTownPieces(pieces, materials, { low, colour, key }) {
  const shapes = new Map();
  const shape = (name, surface) => {
    const at = `${name}:${surface}`; if (shapes.has(at)) return shapes.get(at);
    const g = gather(pieces, [{ name, x: 0, z: 0, ry: 0 }], surface, low);
    if (g) { g.translate(0, -.16, 0); g.computeBoundingSphere(); }
    shapes.set(at, g); return g;
  };
  return function swap(proto, matrices, parts, label) {
    const names = piecesFor(proto); if (!names) return null;
    const own = parts.filter((p) => !LIVE.test(key(p.mat))), rest = parts.filter((p) => LIVE.test(key(p.mat))); if (!own.length) return null;
    const metalOnly = /^(brazier|lanternPost):/.test(proto), body = metalOnly ? null : own[0].mat, trim = metalOnly ? own[0].mat : own[1]?.mat ?? own[0].mat;
    const count = matrices.length / 16, sets = names.map(() => []), meshes = [];
    // Neighbours differ: the figure is chosen by where the pedestal stands, so it is the same one on every visit.
    for (let i = 0; i < count; i++) sets[names.length > 1 ? Math.abs(Math.round(matrices[i * 16 + 12] * 3.7 + matrices[i * 16 + 14] * 1.3) + i) % names.length : 0].push(i);
    names.forEach((name, n) => {
      const list = sets[n]; if (!list.length) return;
      for (const surface of ['stone', 'metal', 'wood']) {
        const geometry = shape(name, surface); if (!geometry) continue;
        const id = surface === 'metal' ? trim : body, fixed = !id || (name === 'planter' && surface === 'wood');
        const mesh = new THREE.InstancedMesh(geometry, materials[fixed ? surface : family(key(id), surface)], list.length);
        // Vertex colours are square roots (plazaKit.js), so the dye is too. Dark dyes are lifted: the grain darkens them again.
        const dye = new THREE.Color('#ffffff'); if (!fixed) { dye.set(colour(id)); for (const c of ['r', 'g', 'b']) dye[c] = Math.sqrt(dye[c] * .94 + (surface === 'wood' ? .05 : .012)); }
        list.forEach((i, k) => {
          const m = matrices.slice(i * 16, i * 16 + 16);
          // A figure looks into the town, and so does whoever sits down: the front is -Z, the town's middle the origin.
          if (/^(statue|bench):/.test(proto) && m[8] * m[12] + m[10] * m[14] < 0) for (const c of [0, 2, 8, 10]) m[c] = -m[c];
          mesh.instanceMatrix.array.set(m, k * 16); mesh.setColorAt(k, dye);
        });
        mesh.name = `${label}:town:${name}:${surface}`; mesh.computeBoundingSphere(); meshes.push(mesh);
      }
    });
    return meshes.length ? { meshes, rest } : null;
  };
}
