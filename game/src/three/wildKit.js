// The finished pieces of the wilds, fetched once when the first landmark is near: the carved ones (wilds.bin, from
// tools/blender/sanctuary/wilds.py) and the rock, ice and wood (shapes.bin, from tools/world/wild-shapes.mjs).
import * as THREE from 'three';
import { gather, readPieces } from './architecture/plazaKit.js';

/** Bytes of wildShapes.js `packShapes` → { name: [BufferGeometry] }, each unpacked when it is first asked for. */
export function readShapes(buffer) {
  const start = 4 + new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, start - 4))), out = {};
  for (const [name, list] of Object.entries(head)) {
    let made = null; Object.defineProperty(out, name, { enumerable: true, get: () => made ??= list.map(({ n, lo, span, p, N, c, uv, i, t }) => {
      const g = new THREE.BufferGeometry(), P = new Uint16Array(buffer, start + p, n * 3), S = new Int8Array(buffer, start + N, n * 3), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
      for (let k = 0; k < n * 3; k++) { pos[k] = lo[k % 3] + P[k] / 65535 * span[k % 3]; nor[k] = S[k] / 127; }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      if (c >= 0) { const C = new Uint8Array(buffer, start + c, n * 3), col = new Float32Array(n * 3); for (let k = 0; k < n * 3; k++) col[k] = (C[k] / 255) ** 2 * 1.5; g.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
      if (uv >= 0) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buffer, start + uv, n * 2), 2));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(buffer, start + i, t), 1)); g.computeBoundingSphere(); return g;
    }) });
  }
  return out;
}

export function createWildKit({ low = false } = {}) {
  const base = `${import.meta.env?.BASE_URL ?? '/'}assets/sanctuary/`, carvings = new Map(); let shapes, pieces, asked = null;
  async function bytes(name) { const response = await fetch(base + name); if (!response.ok) throw Error(`${name} ${response.status}`); return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
  const lost = (what) => (error) => { console.warn(`[landmarks] ${what}`, error); return null; };
  function ask() { asked ??= Promise.all([bytes('shapes.bin').then(readShapes).catch(lost('shapes')), bytes('wilds.bin').then(readPieces).catch(lost('carvings'))]).then((got) => { [shapes, pieces] = got; }); }
  return {
    /** Both answer undefined while the pieces are on their way and null when they cannot be had. */
    shaped(name) { if (shapes === undefined) { ask(); return undefined; } return shapes?.[name] ?? null; },
    carved(name) {
      if (pieces === undefined) { ask(); return undefined; } if (!pieces?.[name]) return null; let g = carvings.get(name);
      if (!g) { g = gather(pieces, [{ name, x: 0, z: 0, ry: 0 }], name === 'canoe' ? 'wood' : 'stone', low); g.translate(0, -.16, 0); carvings.set(name, g); } return g;
    },
  };
}
