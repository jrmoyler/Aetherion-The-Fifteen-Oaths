import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Shallow rolled edges catch the key light without softening the broad faces.
// One segment retains a readable planar bevel even on small mechanical parts.
export function forgedBlock(w=1, h=1, d=1) {
  return new RoundedBoxGeometry(w,h,d,1,Math.min(w,h,d)*.09);
}
