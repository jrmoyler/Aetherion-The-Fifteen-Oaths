import { BufferAttribute, BufferGeometry } from 'three';

// GLTFLoader gives each primitive its own geometry. Share the immutable
// vertex buffers and give the filtered primitive a separate index buffer.
export function withPrimitiveIndices(source, indices) {
  const geometry = new BufferGeometry();
  geometry.name = source.name;
  geometry.attributes = { ...source.attributes };
  geometry.morphAttributes = { ...source.morphAttributes };
  geometry.morphTargetsRelative = source.morphTargetsRelative;
  geometry.boundingBox = source.boundingBox;
  geometry.boundingSphere = source.boundingSphere;
  geometry.userData = { ...source.userData };
  return geometry.setIndex(new BufferAttribute(indices, 1));
}

// Variants share the source's lifetime. A weak key alone frees JS references
// but cannot retire the renderer's buffers when the mobile model queue evicts.
export function variantsFor(cache, source) {
  let variants = cache.get(source);
  if (!variants) {
    variants = new Map();
    cache.set(source, variants);
    source.addEventListener('dispose', function retire() {
      source.removeEventListener('dispose', retire);
      cache.delete(source);
      for (const geometry of variants.values()) geometry.dispose();
    });
  }
  return variants;
}
