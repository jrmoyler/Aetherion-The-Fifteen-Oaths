import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

import { BIOME_RELIEF, BIOME_RELIEF_CELLS, BIOME_RELIEF_COMMIT, BIOME_RELIEF_SPAN } from '../shared/biome-relief.generated.js';

// Heights vary smoothly in both directions. Store the signed difference
// between adjacent rows' slopes. Most differences fit in one byte.
function packGrid(data, width) {
  const src = Buffer.from(data, 'base64'), bytes = [];
  if (src.length !== width * width * 2) throw new Error('Invalid terrain dimensions');
  const at = i => i < 0 ? 0 : src.readInt16LE(i * 2);
  for (let i = 0; i < width * width; i++) {
    const d = at(i) - at(i - 1) - at(i - width) + at(i - width - 1);
    let word = (d << 1) ^ (d >> 31);
    while (word >= 128) { bytes.push(128 | (word & 127)); word >>>= 7; }
    bytes.push(word);
  }
  return Buffer.from(bytes).toString('base64');
}

// Shipped once, shared by the title, renderer and workers. Keep the original
// base64 little-endian interface so every consumer reads identical heights.
function expandGrid(data, width) {
  const src = atob(data), buf = new ArrayBuffer(width * width * 2), view = new DataView(buf);
  const at = i => i < 0 ? 0 : view.getInt16(i * 2, true);
  let pos = 0;
  for (let i = 0; i < width * width; i++) {
    let word = 0, shift = 0, byte;
    do {
      byte = src.charCodeAt(pos++);
      word |= (byte & 127) << shift;
      shift += 7;
    } while (byte & 128);
    const d = (word >>> 1) ^ -(word & 1);
    view.setInt16(i * 2, d + at(i - 1) + at(i - width) - at(i - width - 1), true);
  }
  return btoa(String.fromCharCode(...new Uint8Array(buf)));
}

function packedTerrain() {
  const tables = structuredClone(BIOME_RELIEF);
  for (const table of Object.values(tables)) table.data = packGrid(table.data, BIOME_RELIEF_CELLS);
  return Buffer.from(`
export const BIOME_RELIEF_COMMIT = ${JSON.stringify(BIOME_RELIEF_COMMIT)};
export const BIOME_RELIEF_CELLS = ${BIOME_RELIEF_CELLS};
export const BIOME_RELIEF_SPAN = ${BIOME_RELIEF_SPAN};
export const BIOME_RELIEF = ${JSON.stringify(tables)};
const unpack = ${expandGrid};
for (const table of Object.values(BIOME_RELIEF)) table.data = unpack(table.data, BIOME_RELIEF_CELLS);
`);
}

// Vite builds the field, minimap and simulation as independent graphs.
// All three module entry points live in assets/ in the production build.
// Publish each generated, dependency-free ES module once under a content hash.
const SHARED = [
  // Terrain relief: needed by the title screen, so it is preloaded.
  { prefix: 'relief-', file: 'biome-relief.generated.js', id: './biome-relief.generated.js', from: '/shared/terrain.js', preload: true },
  // The Spellbook's rules table: page and simulation worker both read it. Precached, or an offline realm could not start.
  { prefix: 'casts-', file: 'eteru/rows.generated.js', id: './rows.generated.js', from: '/shared/eteru/index.js' },
].map((entry) => {
  const source = entry.file === 'biome-relief.generated.js' ? packedTerrain() : readFileSync(new URL('../shared/' + entry.file, import.meta.url));
  return { ...entry, source, name: entry.prefix + createHash('sha256').update(source).digest('hex').slice(0, 16) + '.js' };
});

export function reliefAsset(publish = false) {
  return {
    name: 'shared-generated-data',
    apply: 'build',
    enforce: 'pre',
    resolveId(id, importer) {
      const hit = SHARED.find((entry) => id === entry.id && importer?.replaceAll('\\', '/').endsWith(entry.from));
      if (hit) return { id: './' + hit.name, external: true };
    },
    buildStart() {
      if (publish) for (const { name, source } of SHARED) this.emitFile({ type: 'asset', fileName: 'assets/' + name, source });
    },
    transformIndexHtml(_, ctx) {
      if (publish && ctx.path === '/index.html') {
        return SHARED.filter((entry) => entry.preload).map(({ name }) => ({ tag: 'link', attrs: { rel: 'modulepreload', href: './assets/' + name } }));
      }
    },
  };
}
