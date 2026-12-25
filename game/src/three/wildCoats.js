import { Color, Vector3 } from 'three';

const originalCoats = new WeakMap();

// Paint on realm entry from the unmodified coat. Keep the original
// wing/leg shader, instance data and draw count. Several caribou share a hide.
export function paintWildCoats(group, palette) {
  const seen = new Set();
  const ink = new Color(palette.primary);
  const gold = new Color('#dbb579').lerp(new Color(palette.secondary), .32);
  const light = new Color(palette.glow);
  const p = new Vector3(), dye = new Color();
  group.traverse(node => {
    const geo = node.geometry;
    if (!node.isMesh || !geo?.attributes.color || seen.has(geo)) return;
    seen.add(geo);
    geo.computeBoundingBox();
    const { position, color } = geo.attributes;
    if (!originalCoats.has(color)) originalCoats.set(color, color.clone());
    const base = originalCoats.get(color);
    const size = geo.boundingBox.getSize(new Vector3());
    const wing = size.x > size.y * 1.6;
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).sub(geo.boundingBox.min).divide(size);
      const x = Math.abs(2 * p.x - 1), y = p.y, z = p.z;
      if (!Number.isFinite(x + y + z)) continue;
      dye.fromBufferAttribute(base, i);
      // The lifted taiga painter indexes a scalar for unpatterned horn,
      // leaving NaN in all three channels on both caribou and moose.
      if (!Number.isFinite(dye.r + dye.g + dye.b)) dye.setRGB(.36, .27, .16);
      if (geo.userData.herd) {
        // Keep the source coat, dark eyes, pale antlers and white socks. The
        // Oath pattern belongs only along the haunch and shoulder.
        const flank = x > .36 && y > .27 && y < .69 && z > .09 && z < .57;
        const stripe = Math.cos(31 * z + 5 * y + 2 * x);
        if (flank && stripe > .59) dye.lerp(gold, (stripe - .59) * .38);
        if (flank && stripe < -.55) dye.lerp(ink, (-stripe - .55) * .3);
      } else if (wing) {
        // Dark primaries with a pale bar and a narrow elemental tip.
        if (x > .94) dye.lerp(light, .77);
        else if (x > .72) dye.lerp(ink, .81);
        else if (x > .59) dye.lerp(gold, .67);
      } else {
        const stripe = Math.cos(31 * z + 5 * y + 2 * x);
        const flank = x > .39 && y > .38 && z > .12 && z < .72;
        if (flank && stripe > .68) dye.lerp(gold, .62);
        else if (flank && stripe < -.44) dye.lerp(ink, .55);
        if (y > .84) dye.lerp(light, (y - .84) * 4);
        if (y < .24) dye.lerp(ink, .52);
      }
      color.setXYZ(i, dye.r, dye.g, dye.b);
    }
    color.needsUpdate = true;
  });
}
