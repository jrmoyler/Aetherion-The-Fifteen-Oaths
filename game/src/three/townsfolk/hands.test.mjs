import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { Quaternion } from 'three';
const dir = new URL('../../../public/assets/characters/folk/', import.meta.url);
function open(file) {
  const b = readFileSync(new URL(file, dir)), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), at = 28 + n;
  const read = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], w = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type]; const s = at + (v.byteOffset ?? 0) + (a.byteOffset ?? 0), T = a.componentType === 5122 ? Int16Array : Float32Array, raw = new T(b.buffer.slice(b.byteOffset + s, b.byteOffset + s + a.count * w * T.BYTES_PER_ELEMENT)); assert.ok(a.componentType === 5126 || (a.componentType === 5122 && a.normalized)); return T === Int16Array ? Array.from(raw, (x) => x / 32767) : raw; };
  return { j, read };
}
test('no townsperson breaks a wrist or an elbow in what they do with their hands', () => {
  const files = readdirSync(dir).filter((f) => f.endsWith('.glb')); assert.ok(files.length >= 84);
  let seen = 0; const worst = { hand: 0, forearm: 0 };
  for (const f of files) {
    const { j, read } = open(f), id = (n) => j.nodes.findIndex((x) => x.name === n), clips = (j.animations ?? []).filter((a) => ['interact', 'cast_buff', 'victory', 'emote_bow'].includes(a.name));
    for (const clip of clips) for (const side of ['L', 'R']) for (const part of ['hand', 'forearm']) {
      const bone = id(`${part}.${side}`), c = clip.channels.find((x) => x.target.node === bone && x.target.path === 'rotation'); if (!c) continue;
      const v = read(clip.samplers[c.sampler].output), rest = new Quaternion(...(j.nodes[bone].rotation ?? [0, 0, 0, 1])), q = new Quaternion();
      for (let i = 0; i < v.length; i += 4) { q.set(v[i], v[i + 1], v[i + 2], v[i + 3]); assert.ok(Math.abs(q.length() - 1) < .02, `${f} ${clip.name}`); const a = q.angleTo(rest) * 180 / Math.PI; if (a > worst[part]) { worst[part] = a; worst[part + 'At'] = `${f} ${clip.name}`; } }
      seen++;
    }
  }
  if (process.env.SHOW) console.log(worst, seen);
  assert.ok(seen > 300, `${seen} tracks`);
  assert.ok(worst.hand < 65, `a wrist turns ${worst.hand.toFixed()} degrees: ${worst.handAt}`); assert.ok(worst.forearm < 150, `an elbow turns ${worst.forearm.toFixed()} degrees: ${worst.forearmAt}`);
});
