// node tools/creatures/beasts/bake.mjs [id ...]   bakes the beasts into game/public/assets/creatures/beasts/, and the changed
// animals and tending machines that fight (one mesh each: the fight's own rules thin them) into .../creatures/altered/
import { mkdirSync, writeFileSync } from 'node:fs';
import { forge } from './forge.mjs';
import { NATURAL } from './natural.mjs';
import { MOUNTS } from './mounts.mjs';
import { MORPHS } from './morphs.mjs';
import { ALTERED } from './altered.mjs';
import { GUARDIANS } from './guardians.mjs';
const out = process.env.OUT ?? new URL('../../../game/public/assets/creatures/', import.meta.url).pathname, want = process.argv.slice(2); let all = 0;
for (const [folder, list, size] of [['beasts', { ...NATURAL, ...MOUNTS, ...MORPHS }], ['altered', { ...ALTERED, ...GUARDIANS }, { near: 4600, far: 0 }]]) {
  mkdirSync(`${out}/${folder}`, { recursive: true });
  for (const [id, make] of Object.entries(list)) {
    if (want.length && !want.includes(id)) continue;
    const t = Date.now(), spec = make(), b = await forge(spec, size); writeFileSync(`${out}/${folder}/${id}.glb`, b.glb); all += b.glb.length;
    console.log(id.padEnd(24), `${(b.glb.length / 1024).toFixed(0)} KB`.padStart(7), `near ${b.near} far ${b.far} bones ${Object.keys(spec.bones).length} ${Date.now() - t} ms`);
  }
}
console.log((all / 1048576).toFixed(2), 'MB');
