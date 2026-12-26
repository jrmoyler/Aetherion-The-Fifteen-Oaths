import { DISTRICTS } from './districts.js';

// These small corridors are also sampled by the grass pass. Index once, so
// every blade on the rest of the continent costs just one empty cell lookup.
const grid = new Map();
const cell = v => Math.floor(v / 32);
const key = (i, j) => i * 1024 + j;
for (const {x,z,from,n} of DISTRICTS) {
  const dx = from[0]-x, dz = from[1]-z;
  const radius = n === 13 ? 6 : 12;
  const lane = {x,z,dx,dz,length2:dx*dx+dz*dz,radius2:radius*radius};
  for (let i=cell(Math.min(x,from[0])-radius); i<=cell(Math.max(x,from[0])+radius); i++) {
    for (let j=cell(Math.min(z,from[1])-radius); j<=cell(Math.max(z,from[1])+radius); j++) {
      const k = key(i,j);
      if (!grid.has(k)) grid.set(k,[]);
      grid.get(k).push(lane);
    }
  }
}

export function onApproach(x,z) {
  const lanes = grid.get(key(cell(x),cell(z)));
  if (!lanes) return false;
  for (const lane of lanes) {
    const u=x-lane.x, v=z-lane.z;
    if (u*u+v*v < lane.radius2) return true;
    const t = Math.max(0,Math.min(1,(u*lane.dx+v*lane.dz)/lane.length2));
    if ((u-t*lane.dx)**2+(v-t*lane.dz)**2 < 2.4**2) return true;
  }
  return false;
}

export const roadYaw = ({x,z,from}) => Math.atan2(from[0]-x,from[1]-z);
