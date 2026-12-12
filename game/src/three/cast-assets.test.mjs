import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../../public/assets/creatures/', import.meta.url);
const roster = JSON.parse(readFileSync(new URL('manifest.json', root)));

test('all creature layers carry usable cavity colors without losing animation or skin data', () => {
  assert.equal(roster.length, 23);
  for (const {id, bytes, clips} of roster) {
    const glb = readFileSync(new URL(id+'.glb',root));
    assert.equal(glb.length, bytes, id);
    assert.equal(glb.readUInt32LE(8), bytes, id);
    const end = 20 + glb.readUInt32LE(12);
    const doc = JSON.parse(glb.toString('utf8',20,end));
    assert.deepEqual(doc.animations.map(a=>a.name).sort(), [...clips].sort(), id);
    for (const {attributes:a, material} of doc.meshes[0].primitives) {
      if (doc.materials[material].name === 'glow') continue;
      const count = doc.accessors[a.POSITION].count;
      for (const name of ['JOINTS_0','WEIGHTS_0','COLOR_0']) {
        assert.equal(doc.accessors[a[name]].count,count,id+' '+name);
      }
      const color = doc.accessors[a.COLOR_0];
      const view = doc.bufferViews[color.bufferView];
      const offset = end + 8 + view.byteOffset + (color.byteOffset || 0);
      const isByte = color.componentType === 5121;
      assert.ok(isByte ? color.normalized : color.componentType === 5126);
      const stride = color.type === 'VEC4' ? 4 : 3;
      let low = Infinity, high = -Infinity;
      for (let i=0; i<count; i++) {
        const red = isByte ? glb[offset+i*stride]/255 : glb.readFloatLE(offset+i*stride*4);
        low = Math.min(low,red);
        high = Math.max(high,red);
      }
      assert.ok(low >= 0 && high <= 1 && high > low, id+' '+low+' .. '+high);
    }
  }
});
