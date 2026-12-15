// Run from the repository root with two local checkouts. WeedsJS needs Three.js.
// node tools/bake-realm-vegetation.mjs /path/to/living-trees /path/to/WeedsJS
import { execFileSync } from 'node:child_process';
import { copyFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [, , trees, weeds] = process.argv;
function source(path, commit, entry) {
  if (!path || execFileSync('git', ['-C', path, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim() !== commit)
    throw new Error(`Expected ${entry} at ${commit}`);
  return import(pathToFileURL(resolve(path, entry)));
}
const treeCommit = '8c3b9762c6897098f8768daa1062ee6c2430f416';
const weedCommit = '704aac7d9fa04771bf28b0c0fba6de7f88a00934';
const { TreeSimulation } = await source(trees, treeCommit, 'lib/tree.js');

// Record horizontal leader movement in parts per million of tree height.
// One second to settle under gravity, then record a gust and its release at 10 Hz.
const leaders = {};
for (const species of ['oak', 'birch', 'maple', 'willow']) {
  const model = new TreeSimulation({ species, seed: 32, wind: 4, heading: 0, turbulence: 0 });
  const tip = model.branches[0].at(-1);
  for (let frame = 0; frame < 60; frame++) model.step();
  leaders[species] = [];
  model.gust(14);
  for (let frame = 0; frame < 180; frame++) {
    if (frame % 6 === 0) leaders[species].push(Math.round((tip.end.x - tip.rest.x) / model.height * 1e6));
    model.step();
  }
}
const { getPlantData } = await source(weeds, weedCommit, 'src/geometry.js');
const plants = {};
for (const species of ['cornflower', 'chamomile', 'flax', 'barley', 'rye', 'dryStems', 'yellowIris', 'nettle', 'poppy', 'hay']) {
  const { index, attributes: { position, normal, color, joint, organ } } = getPlantData(species, { lod: 'far', seed: 35 });
  if (!index.length || position.length / 3 > 256) throw new Error(`Index overflow in ${species}`);
  // Signed millimetres, signed normal bytes and sqrt-encoded linear colour.
  const vertices = Buffer.alloc(position.length * 4);
  for (let i = 0; i < position.length; i++) {
    // At gameplay distance, life-size petals and seed heads are subpixel.
    // Widen each plant horizontally, then open blooms about their own attachment.
    const petal = organ[Math.floor(i / 3)] === 3;
    const width = species === 'yellowIris' ? 1.16 : 1.82;
    const open = petal && species !== 'yellowIris' ? 1.85 : 1;
    const coordinate = (joint[i] + open * (position[i] - joint[i])) * (i % 3 === 1 ? 1 : width);
    vertices.writeInt16LE(Math.round(coordinate * 1000), 4 * i);
    vertices.writeInt8(Math.round(normal[i] * 127), 4 * i + 2);
    vertices.writeUInt8(Math.round(Math.sqrt(Math.min(1, color[i] * (petal ? 1.9 : 1.23))) * 255), 4 * i + 3);
  }
  plants[species] = [vertices.toString('base64'), Buffer.from(index).toString('base64')];
}
copyFileSync(resolve(weeds, 'LICENSE'), 'game/public/licenses/WeedsJS.txt');
writeFileSync('game/src/three/vegetation.generated.js', [
  '// Generated with tools/bake-realm-vegetation.mjs',
  `// Measured leader offsets from https://github.com/lovisdotio/living-trees/tree/${treeCommit}`,
  `export const LEADERS = ${JSON.stringify(leaders, null, 0)};`,
  `// Instanced plant meshes from https://github.com/maxliebscher/WeedsJS/tree/${weedCommit}`,
  '// Copyright (c) 2026 maxliebscher (MIT, see public/licenses/WeedsJS.txt)',
  `export const PLANTS = ${JSON.stringify(plants, null, 2)};`,
  '',
].join('\n'));
