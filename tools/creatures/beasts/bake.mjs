// node tools/creatures/beasts/bake.mjs [id ...]   bakes the beasts into game/public/assets/creatures/beasts/
import { mkdirSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { forge } from './forge.mjs';
import { NATURAL } from './natural.mjs';
const more = async (f, k) => (existsSync(new URL(f, import.meta.url)) ? (await import(f))[k] : {});
const ALL = { ...NATURAL, ...await more('./mounts.mjs', 'MOUNTS'), ...await more('./morphs.mjs', 'MORPHS') };
const dir = process.env.OUT ?? new URL('../../../game/public/assets/creatures/beasts/', import.meta.url).pathname; mkdirSync(dir, { recursive: true });
const want = process.argv.slice(2); let all = 0;
for (const [id, make] of Object.entries(ALL)) {
  if (want.length && !want.includes(id)) continue;
  const t = Date.now(), b = await forge(make()); writeFileSync(`${dir}/${id}.glb`, b.glb); all += b.glb.length;
  console.log(id.padEnd(22), `${(b.glb.length / 1024).toFixed(0)} KB`.padStart(7), `near ${b.near} far ${b.far} bones ${Object.keys(make().bones).length} ${Date.now() - t} ms`);
}
console.log((all / 1048576).toFixed(2), 'MB');
void readdirSync; void statSync;
