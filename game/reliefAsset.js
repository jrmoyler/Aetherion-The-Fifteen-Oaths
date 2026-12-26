import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

// Vite builds the field, minimap and simulation as independent graphs.
// All three module entry points live in assets/ in the production build.
// Publish each generated, dependency-free ES module once under a content hash.
const SHARED = [
  // Terrain relief: needed by the title screen, so it is preloaded.
  { prefix: 'relief-', file: 'biome-relief.generated.js', id: './biome-relief.generated.js', from: '/shared/terrain.js', preload: true },
  // The Spellbook's rules table: page and simulation worker both read it. Precached, or an offline realm could not start.
  { prefix: 'casts-', file: 'eteru/rows.generated.js', id: './rows.generated.js', from: '/shared/eteru/index.js' },
].map((entry) => {
  const source = readFileSync(new URL('../shared/' + entry.file, import.meta.url));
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
