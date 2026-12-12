import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, MeshStandardMaterial, NoColorSpace, SRGBColorSpace } from 'three';
import { applyFinish } from './denizenSurfaces.js';

test('socketed and skinned finishes use mapped normals and independent reflectance', () => {
  for (const kind of ['weave', 'ormolu', 'inlay', 'iron', 'horn', 'crystal', 'wood', 'rock']) {
    const m = new MeshStandardMaterial();
    applyFinish(m, kind, new Color('#954578'));
    assert.equal(m.map.colorSpace, SRGBColorSpace, kind);
    assert.equal(m.normalMap.colorSpace, NoColorSpace, kind);
    assert.equal(m.roughnessMap.colorSpace, NoColorSpace, kind);
    const n = m.normalMap.image.data, r = m.roughnessMap.image.data;
    let lo = 255, hi = 0, relief = 0;
    for (let i = 0; i < n.length; i += 4) {
      const x = n[i] / 127.5 - 1, y = n[i + 1] / 127.5 - 1, z = n[i + 2] / 127.5 - 1;
      assert.ok(z > 0 && Math.abs(Math.hypot(x, y, z) - 1) < .015, kind);
      relief = Math.max(relief, Math.abs(x), Math.abs(y));
      lo = Math.min(lo, r[i + 1]);
      hi = Math.max(hi, r[i + 1]);
    }
    assert.ok(relief > .01, kind);
    if (m.metalnessMap) {
      assert.ok(hi > lo, kind);
      assert.equal(m.metalnessMap, m.roughnessMap);
      assert.equal(m.aoMap, m.roughnessMap);
    }
    if (kind === 'inlay') assert.equal(m.emissiveMap, m.map);
    const other = new MeshStandardMaterial();
    applyFinish(other, kind, new Color('#003332'));
    m.dispose();
    assert.equal(other.map, m.map);
    assert.notEqual(other.color.getHex(), m.color.getHex());
    other.dispose();
  }
});
