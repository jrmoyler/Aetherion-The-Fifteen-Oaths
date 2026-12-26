import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { transformWithEsbuild } from 'vite';

// The field, minimap and simulation have independent Rollup graphs. Publish
// each dependency-free table once. Workers and game chunks all live in assets/.
// Keep story text lazy and the tables needed by the title in its preload.
const tables = [
  ['biome-relief.generated.js', 'relief', true],
  ['abilities.generated.js', 'ability-data', true],
  ['districts.js', 'district-gates', true],
  ['district-stories.js', 'district-text', false],
];
export function reliefAsset(publish = false) {
  const assets = new Map();
  return {
    name: 'shared-terrain-data',
    apply: 'build',
    enforce: 'pre',
    async buildStart() {
      for (const [file, label, preload] of tables) {
        const path = fileURLToPath(new URL('../shared/' + file, import.meta.url));
        const raw = readFileSync(path, 'utf8');
        // The relief file is already packed and carries a stable byte signature.
        const source = label === 'relief' ? raw : (await transformWithEsbuild(raw, path, {
          loader: 'js', format: 'esm', target: 'es2022', minify: true, sourcemap: false,
        })).code;
        const hash = createHash('sha256').update(source).digest('hex').slice(0, 16);
        const name = label + '-' + hash + '.js';
        assets.set(path, { name, preload });
        if (publish) this.emitFile({ type: 'asset', fileName: 'assets/' + name, source });
      }
    },
    resolveId(id, importer) {
      if (!importer || !id.endsWith('.js')) return;
      const path = id.startsWith('@shared/')
        ? fileURLToPath(new URL('../shared/' + id.slice(8), import.meta.url))
        : resolve(dirname(importer), id);
      const asset = assets.get(path);
      if (asset) return { id: './' + asset.name, external: true };
    },
    transformIndexHtml(_, ctx) {
      if (publish && ctx.path === '/index.html') {
        return [...assets.values()].filter(a => a.preload).map(({ name }) =>
          ({ tag: 'link', attrs: { rel: 'modulepreload', href: './assets/' + name } }));
      }
    },
  };
}
