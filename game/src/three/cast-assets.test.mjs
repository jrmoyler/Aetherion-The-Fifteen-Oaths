import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CREATURE_BY_ID } from '../../../shared/creatures.js';

const root = new URL('../../public/assets/creatures/', import.meta.url), parts = new URL('../../../tools/creatures/bosses/sources.json', import.meta.url);
const roster = JSON.parse(readFileSync(new URL('manifest.json', root)));

test('every creature family ships whole: a full set of maps, skin data and its takes, from a named source', () => {
  assert.equal(roster.length, 14);
  for (const { id, bytes, clips, tris, of } of roster) {
    const glb = readFileSync(new URL(id + '.glb', root)), doc = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));
    assert.equal(glb.length, bytes, id); assert.equal(glb.readUInt32LE(8), bytes, id);
    for (const name of [of ?? []].flat()) assert.ok(CREATURE_BY_ID[name] || name === 'handcast/drone', `${id} is the body of ${name}`);
    assert.deepEqual(doc.animations.map((a) => a.name).sort(), [...clips].sort(), id);
    assert.equal(doc.meshes[0].primitives.length, 1, id); const [{ attributes: a, indices }] = doc.meshes[0].primitives, count = doc.accessors[a.POSITION].count;
    for (const name of ['NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0']) assert.equal(doc.accessors[a[name]].count, count, `${id} ${name}`);
    assert.equal(doc.accessors[indices].count / 3, tris, id); assert.ok(tris > 12_000, `${id} is modelled, not blocked out`);
    // The hollows of the body are in its maps: occlusion and relief, beside colour, roughness and what glows.
    const [m] = doc.materials; assert.equal(m.name, 'kin');
    assert.ok(m.pbrMetallicRoughness.baseColorTexture && m.pbrMetallicRoughness.metallicRoughnessTexture && m.normalTexture && m.occlusionTexture && m.emissiveTexture, id);
  }
  assert.ok(Object.values(JSON.parse(readFileSync(parts))).every((s) => s.license === 'CC0-1.0' && /^[0-9a-f]{64}$/.test(s.sha256)));
});
