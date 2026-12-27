// Silhouette locks on the painted turnaround rigs. All control points are
// millimetres in the GLB bind frame. Keep the underlying paint for coverage
// and use tapered solid locks only where they actually change the contour.
import { BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { withRim } from '../char-material-rim.js';

function kiln(lock) {
  // The part sits over the right eye, with the longer forelock swept left.
  lock(4, [19,1780,57], [-16,1788,84], [-44,1762,108], [-66,1711,101]);
  lock(3, [12,1772,79], [-10,1772,107], [-19,1734,117], [-37,1696,95]);
  lock(3, [19,1766,77], [9,1751,103], [-8,1726,105], [-10,1697,89]);
  lock(3, [22,1766,45], [50,1769,74], [72,1746,78], [82,1701,78]);
  lock(4, [32,1750,58], [51,1732,98], [56,1703,83], [68,1683,68]);
  for (const s of [-1,1]) {
    for (let i=0; i<6; i++) {
      const x = -7 + s*(77 - 1.6*i), y = 1760 - i*12 + s*4, z = 54 - i*23;
      lock(4 + i%3, [x-s*21,y-20,z], [x+s*5,y+2,z-16],
        [x+s*11,y-5,z-30], [x+s*(i%2 ? 24 : 17),y-19+i*3,z-39]);
    }
    for (let i=0; i<4; i++) {
      const x = s*(12 + 13*i) - 7, y = 1818 - i*9;
      lock(6, [x,y-38,28], [x+s*9,y,-13], [x+s*12,y-8,-58],
        [x+s*22,y-11+(i%2)*9,-82-i*4]);
    }
  }
}

// Repeated coils turn around the knot instead of radiating from a point.
// Bitterglass wears a wide braided chignon, Daybreak a looser low knot.
function knot(lock, wide) {
  const x = 3, y = wide ? 1581 : 1685, z = wide ? -143 : -153;
  const rx = wide ? 46 : 36, ry = wide ? 37 : 34, rz = wide ? 40 : 32;
  for (let i=0; i<24; i++) {
    // Sweep each lock through an oblique slice of the bun. Vary the
    // parting and depth so the ends tuck back into the painted core.
    const h = (i%12 - 5.5)/6, angle = (wide ? .6 : 1.48) + .11*Math.sin(i*2.4);
    const points = [];
    for (let j=0; j<=7; j++) {
      const t = j/7, a = t*5.5 - 1.22;
      const span = Math.sqrt(1-h*h)*(.84+.09*Math.sin(i*3.7+t*4));
      const v = h*.95 + .12*Math.sin(7*t+i*.15);
      const u = span*Math.cos(a);
      points.push([x + rx*(u*Math.cos(angle)-v*Math.sin(angle)),
        y + ry*(u*Math.sin(angle)+v*Math.cos(angle)), z - rz*span*Math.sin(a)]);
    }
    lock(1.1 + (i%4)*.45, ...points);
  }
  for (const s of [-1,1]) {
    for (let i=0; i<3; i++) {
      const w = s*(rx+i*3), length = wide ? 38 : 52;
      lock(1.9-i*.5, [x+w*.38,y+12,z+12], [x+w,y-7,z-17],
        [x+w*.78,y-34,z-7-i*6], [x+w*(1.12-i*.14),y-length+i*7,z-12]);
    }
    if (wide) {
      lock(1.9, [s*61,1634,25], [s*82,1601,47], [s*71,1560,44], [s*79,1524+8*s,25]);
      lock(1.1, [s*68,1625,20], [s*84,1603,36], [s*78,1569,39], [s*76,1549,34]);
    } else {
      lock(3, [s*70,1776,4], [s*89,1747,8], [s*85,1712,4], [s*91,1694,-9]);
      lock(2, [s*76,1735,-64], [s*91,1704,-68], [s*76,1668,-78], [s*81,1643,-62]);
    }
  }
}

const styles = {
  'oath-01-ninja': [kiln, '#282321'],
  'oath-08-sorcerer': [lock => knot(lock, true), '#686364'],
  'oath-09-sorcerer': [lock => knot(lock, false), '#a29c95'],
};

function sculpt([build, shade], compact) {
  const positions = [], colors = [], indices = [], base = new Color(shade);
  const steps = compact ? 7 : 14, sides = compact ? 4 : 6;
  let number = 0;
  build((width, ...points) => {
    const i = number++;
    if (compact && width < 1.6) return;
    const path = new CatmullRomCurve3(points.map(p => new Vector3(...p)));
    const { normals, binormals } = path.computeFrenetFrames(steps, false);
    const tone = .72 + .31*Math.sin(i*2.4);
    for (let j=0; j<=steps; j++) {
      const t = j/steps, center = path.getPointAt(t);
      const r = width * (.018 + Math.sin(Math.PI*t)**.65 * (1.1-.62*t));
      const start = positions.length/3;
      for (let k=0; k<sides; k++) {
        const theta = k*2*Math.PI/sides;
        const point = center.clone().addScaledVector(normals[j],r*Math.cos(theta))
          .addScaledVector(binormals[j],.76*r*Math.sin(theta));
        point.multiplyScalar(.001).toArray(positions,positions.length);
        base.clone().multiplyScalar(tone*(k%2 ? .84 : 1.12)).toArray(colors,colors.length);
        const a = start+k, b = start+(k+1)%sides;
        if (j) indices.push(a-sides,b-sides,a, a,b-sides,b);
      }
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions,3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function fitSilhouetteHair(body, compact) {
  const rig = body.meshes.find(m => m.isSkinnedMesh && Object.hasOwn(styles,m.material?.name));
  const skull = body.sockets?.head;
  const i = rig?.skeleton?.bones.indexOf(skull);
  if (!skull || !(i >= 0) || body.silhouetteHair) return;
  const geometry = sculpt(styles[rig.material.name],compact);
  // Bind inverse, never the inverse of the currently animated pose. This
  // also works when the live inspection stage has already advanced a clip.
  geometry.applyMatrix4(rig.skeleton.boneInverses[i].clone().multiply(rig.bindMatrix));
  const material = withRim(new MeshStandardMaterial({ name:'hair-locks', vertexColors:true, roughness:.55 }));
  material.addEventListener('dispose', () => geometry.dispose());
  const hair = new Mesh(geometry, material);
  hair.name = rig.material.name + '-locks';
  hair.receiveShadow = true;
  hair.userData.noShadow = true;
  // A replacement helmet can be bound before the old one is retired.
  // Each handle releases only its own claim on the silhouette.
  let covers = 0, visible;
  body.coverHair = () => {
    if (!covers++) visible = hair.visible;
    hair.visible = false;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      if (!--covers) hair.visible = visible;
    };
  };
  skull.add(hair);
  body.meshes.push(hair);
  body.silhouetteHair = hair;
}
