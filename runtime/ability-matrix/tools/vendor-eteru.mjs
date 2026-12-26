// Regenerate with npm ci && node tools/vendor-eteru.mjs ../Eteru-ThreeJS-VFX
// Upstream checkout must be clean at the catalog's pinned revision.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

const revision = '3b8ed653adbe334631e3e8b8bbf98122016b8641';
const checkout = resolve(process.argv[2] || '../Eteru-ThreeJS-VFX');
const git = (...args) => execFileSync('git', ['-C', checkout, ...args], { encoding: 'utf8' }).trim();
if (git('rev-parse', 'HEAD') !== revision || git('status', '--porcelain')) {
  throw Error(`Expected a clean SunneV/Eteru-ThreeJS-VFX checkout at ${revision}`);
}
const sandbox = fileURLToPath(new URL('../packs/sandbox/', import.meta.url));
const output = join(sandbox, 'src/vendor/eteru');
const notices = join(sandbox, 'public/licenses');
const read = path => readFileSync(join(checkout, path), 'utf8');

// Link only the procedural renderer. Three belongs to the host. Keep lazy
// loading by resolving the upstream runtime template to literal ESM imports.
const entry = join(checkout, 'src/arena.js');
const source = `
export { ensureKinds } from './loaders.js'
export { byId, keyOfId } from './catalog/collection.js'
export { stateFor } from './core/document/state.js'
export { createVFX } from './engine/engine.js'
export { planPaths } from './core/ballistics.js'
export { isKindLoaded } from './core/registry.js'
`;
const bundle = await rolldown({
  cwd: checkout, input: entry, external: ['three'], platform: 'browser',
  plugins: [{
    name: 'eteru-arena',
    resolveId(id) { if (id === entry) return id; },
    load(id) {
      if (id === entry) return source;
      if (id === join(checkout, 'src/kinds.js')) {
        return read('src/kinds.js').replace("import './blocks/index.js'", '');
      }
      if (id !== join(checkout, 'src/loaders.js')) return;
      const loaders = read('src/loaders.js');
      const packs = loaders.match(/const packList=\[([^\]]+)\]/)[1].match(/[a-z]+/g);
      const imports = packs.map(k =>
        `registerLoader('${k}',['${k}'],()=>import('./packs/${k}/runtime.js'))`
      );
      return loaders
        .replace(/^.*BLOCK_IDS.*$/gm, '')
        .replace(/const packList=[\s\S]*?for\(const key of packList\).*$/m, imports.join('\n'));
    }
  }],
  onLog(level, log, forward) {
    if (level === 'warn') throw Error(log.message);
    forward(level, log);
  }
});
const header = `/*! Eteru-ThreeJS-VFX by SunneV | ${revision} | Apache-2.0
 * Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
 * Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
 */`;
const { output: chunks } = await bundle.generate({
  format: 'esm', banner: header, entryFileNames: 'renderer.js',
  chunkFileNames: chunk => {
    const pack = chunk.facadeModuleId?.match(/\/packs\/([^/]+)\/runtime\.js$/)?.[1];
    return pack ? `pack-${pack}.js` : '[name].js';
  }
});
await bundle.close();
const credits = [header, 'https://github.com/SunneV/Eteru-ThreeJS-VFX/tree/' + revision,
  'The upstream NOTICE below covers the original distribution. Ability Matrix includes only ' +
  'the procedural renderer and catalog. The studio, fonts, game, music and audio are excluded.',
  read('NOTICE'), read('LICENSE'), read('vendor/watercolor-plants.LICENSE.txt'),
  read('vendor/three.LICENSE.txt'), read('vendor/nixie-fx.LICENSE.txt')].join('\n\n');
for (const chunk of chunks) {
  if (chunk.type !== 'chunk' || chunk.code.includes(checkout)) throw Error(chunk.fileName);
}
rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });
mkdirSync(notices, { recursive: true });
for (const chunk of chunks) {
  writeFileSync(join(output, chunk.fileName), chunk.code.replace(/^[ \t]+$/gm, ''));
}
writeFileSync(join(output, '.gitattributes'), '*.js linguist-generated=true\n');
writeFileSync(join(notices, 'eteru.txt'), credits);
console.log(`Wrote ${chunks.length} ESM chunks using ${revision}.`);
