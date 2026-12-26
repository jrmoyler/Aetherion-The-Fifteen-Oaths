import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

// Vite builds the field, minimap and simulation as independent graphs.
// All three module entry points live in assets/ in the production build.
// Publish the generated, dependency-free ES module once under a content hash.
export function reliefAsset(publish = false) {
  const source = readFileSync(new URL('../shared/biome-relief.generated.js', import.meta.url));
  const hash = createHash('sha256').update(source).digest('hex').slice(0, 16);
  const name = 'relief-' + hash + '.js';
  return {
    name: 'shared-terrain-data',
    apply: 'build',
    enforce: 'pre',
    resolveId(id, importer) {
      if (id === './biome-relief.generated.js' && importer?.endsWith('/shared/terrain.js')) {
        return { id: './' + name, external: true };
      }
    },
    buildStart() {
      if (publish) this.emitFile({ type: 'asset', fileName: 'assets/' + name, source });
    },
    transformIndexHtml(_, ctx) {
      if (publish && ctx.path === '/index.html') {
        return [{ tag: 'link', attrs: { rel: 'modulepreload', href: './assets/' + name } }];
      }
    },
  };
}
