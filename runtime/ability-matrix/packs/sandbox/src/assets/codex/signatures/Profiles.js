import { Shape, ExtrudeGeometry } from 'three';

// A cut plate, centred on its depth axis so a hinge or sweep stays on the face.
export function cutPlate(points, depth, bevel = 0.035) {
  const shape = new Shape();
  shape.moveTo(...points[0]);
  for (const [x, y] of points.slice(1)) shape.lineTo(x, y);
  shape.closePath();
  return new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2
  }).translate(0, 0, -depth / 2);
}

export const sinceImpact = (cast) => cast.impactTime + cast.fadeTime;
