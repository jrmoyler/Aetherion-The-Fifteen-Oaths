import { Vector3 } from 'three';
import { variantsFor, withPrimitiveIndices } from './primitive-geometry.js';

const casts = new WeakMap();

// The shipped meshes split vertices for the albedo UV atlas. On a cheek
// these splits also reset the normal, leaving triangular shadows under the
// eyes. Reconcile only co-located, similarly facing normals. Sharp armour
// edges and the two faces of a thin piece stay independent.
export function smoothPortrait(source) {
  const { position, normal } = source.attributes;
  if (!position || !normal || !source.index) return source;
  const variants = variantsFor(casts, source);
  if (variants.has('smooth')) return variants.get('smooth');
  if (!source.boundingBox) source.computeBoundingBox();
  const result = withPrimitiveIndices(source, source.index.array);
  const out = normal.clone(), adjacent = new Map(), n = new Vector3(), sum = new Vector3();
  const fromY = source.boundingBox.max.y - .50;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    if (y < fromY) continue;
    const key = position.getX(i) + ',' + y + ',' + position.getZ(i);
    let group = adjacent.get(key);
    if (!group) adjacent.set(key, group = []);
    group.push(i);
  }
  const next = new Vector3();
  for (const group of adjacent.values()) {
    if (group.length < 2) continue;
    for (const i of group) {
      n.fromBufferAttribute(normal, i);
      sum.copy(n);
      for (const j of group) {
        if (i !== j && n.dot(next.fromBufferAttribute(normal, j)) > .1) sum.add(next);
      }
      sum.normalize();
      out.setXYZ(i, sum.x, sum.y, sum.z);
    }
  }
  result.setAttribute('normal', out);
  variants.set('smooth', result);
  return result;
}
