import { BufferAttribute, CanvasTexture, SRGBColorSpace } from 'three';

// A single cutout shared by the three pigments, with the same five lobes as
// the falling leaves. The centre vein runs from the petiole to the apex.
export function mapleBlade() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d');
  const tint = g.createLinearGradient(0, 6, 0, 116);
  tint.addColorStop(0, '#ffedbe');
  tint.addColorStop(.44, '#fff4ea');
  tint.addColorStop(1, '#aa6e63');
  const edge = [[63,127],[61,95],[45,99],[48,95],[24,99],[31,93],[12,86],[37,75],
    [24,70],[27,67],[2,63],[18,55],[15,49],[39,55],[34,49],[50,59],[40,33],[52,42],
    [48,27],[56,31],[64,1],[71,28],[76,22],[74,42],[85,33],[78,55],[95,43],[92,51],
    [111,48],[106,54],[126,63],[102,67],[107,71],[90,76],[116,88],[95,93],[102,98],
    [81,94],[85,98],[67,95],[66,127]];
  g.beginPath();
  for (const [x,y] of edge) g.lineTo(x,y);
  g.closePath();
  g.fillStyle = tint;
  g.fill();
  g.clip();
  for (const [x,y] of [[64,2],[4,62],[124,62],[19,88],[111,88],[64,126]]) {
    g.beginPath();
    g.moveTo(64,90);
    g.lineTo(x,y);
    g.lineWidth = 2;
    g.strokeStyle = '#ffdb91';
    g.stroke();
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

// Blender exports each blade as four independent vertices and two triangles.
// Widen at midrib height so the lobes occupy the original crown envelope.
export function mapBlades(geometry) {
  const pos = geometry.attributes.position;
  if (pos.count % 4 || geometry.index?.count !== pos.count * 1.5) return false;
  const uv = new Uint8Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 4) {
    uv.set([128,0, 0,128, 128,255, 255,128], i * 2);
    for (let axis = 0; axis < 3; axis++) {
      const a = pos.getComponent(i + 1, axis), b = pos.getComponent(i + 3, axis);
      pos.setComponent(i + 1, axis, a + (a - b) * .24);
      pos.setComponent(i + 3, axis, b + (b - a) * .24);
    }
  }
  geometry.setAttribute('uv', new BufferAttribute(uv, 2, true));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return true;
}
