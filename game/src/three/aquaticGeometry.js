// Original, world-scale reef miniatures. The fish swim along local +Z.
import * as THREE from 'three';

function sculpture() {
  const positions = [], colors = [], pigment = new THREE.Color();
  function triangle(a, b, c, paint) {
    positions.push(...a, ...b, ...c);
    pigment.setHex(paint);
    for (let i = 0; i < 3; i++) colors.push(pigment.r, pigment.g, pigment.b);
  }
  function quad(a, b, c, d, paint) {
    triangle(a, b, c, paint);
    triangle(c, d, a, paint);
  }
  function geometry() {
    const mesh = new THREE.BufferGeometry();
    mesh.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    mesh.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    mesh.computeVertexNormals();
    return mesh;
  }
  return { triangle, quad, geometry };
}

export function reefFish(discus) {
  const { triangle, quad, geometry } = sculpture();
  const h = discus ? .27 : .095, w = discus ? .1 : .065;
  const cardinal = [0x41ffff, 0x008fff, 0x0956ae, 0x0956ae, 0x008fff, 0x41ffff,
    0xff1847, 0xe01034, 0xff7960, 0xff7960, 0xe01034, 0xff1847];
  const profile = discus ? [.12, .54, .85, .97, 1, .96, .8, .53, .16] : [.22, .55, .88, 1, .85, .15];
  const ring = (i, j) => {
    const angle = j * Math.PI / 6;
    return [w * profile[i] * Math.cos(angle), h * profile[i] * Math.sin(angle), -.26 + .61 * i / (profile.length - 1)];
  };
  for (let i = 0; i < profile.length - 1; i++) {
    for (let j = 0; j < 12; j++) {
      const band = i % 2 ? 0xffbb33 : 0xd85222;
      const gold = j === 2 || j === 3 || j === 8 || j === 9 ? 0x18dfcb : band;
      quad(ring(i,j), ring(i,j+1), ring(i+1,j+1), ring(i+1,j), discus ? gold : cardinal[j]);
    }
  }
  const fin = discus ? 0xff6c38 : 0x00bfae;
  for (const sign of [-1, 1]) {
    const tip = [0, sign * (discus ? .14 : .115), -.48];
    triangle([0, sign * .034, -.24], tip, [0, 0, -.39], fin);
    triangle([0, 0, -.39], [0, 0, -.23], [0, sign * .034, -.24], 0xffca79);
    triangle([0, sign*h*.65, -.22], [0, sign*(h+.062), -.135], [0, sign*h*.83, .15], fin);
    triangle([sign*w*.84, 0, .155], [sign*(w+.095), -.065, -.09], [sign*w*.95, -.04, .025], 0xffdc9f);
    const eye = (x, radius, color) => {
      const dot = (a, r) => [sign * x, h*.18 + r*Math.sin(a), .222 + r*Math.cos(a)];
      for (let i = 0; i < 8; i++) triangle(dot(0,0), dot(i*Math.PI/4,radius), dot((i+1)*Math.PI/4,radius), color);
    };
    eye(w*.85, .036, 0xfff6ae);
    eye(w*.86, .024, 0x082233);
    const last = profile.length - 1;
    for (let j = 0; j < 12; j++) {
      const end = sign > 0 ? last : 0;
      triangle([0, 0, sign > 0 ? .37 : -.28], ring(end,j), ring(end,j+1), fin);
    }
  }
  return geometry();
}

// One instanced clump combines the river stones, a forked snag and ribbon plants.
export function reefGarden() {
  const { triangle, quad, geometry } = sculpture();
  function branch(a, b, radius, end, paint) {
    const axis = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize();
    const u = new THREE.Vector3(0,0,1).cross(axis).normalize(), v = axis.clone().cross(u);
    const point = (p,r,i) => new THREE.Vector3(...p).addScaledVector(u, r*Math.sin(i*Math.PI/3))
      .addScaledVector(v, r*Math.cos(i*Math.PI/3)).toArray();
    for (let i = 0; i < 6; i++) quad(point(a,radius,i),point(a,radius,i+1),point(b,end,i+1),point(b,end,i),paint);
  }
  branch([-.62,0,.15], [.28,.4,.13], .13, .073, 0x623828);
  branch([.28,.4,.13], [.84,.48,-.08], .074, 0, 0x946451);
  branch([.05,.31,.13], [.34,.74,.23], .053, 0, 0x633a2a);
  for (let i = 0; i < 10; i++) {
    const x = .54*Math.cos(i*2.4), z = .33*Math.sin(i*2.4), r = .15 + .11*Math.sin(i)**2;
    const edge = j => [x + r*Math.cos(j*Math.PI/3), .08, z + r*Math.sin(j*Math.PI/3)];
    for (let j = 0; j < 6; j++) {
      triangle(edge(j), edge(j+1), [x,r*1.4,z], i%2 ? 0x83aba3 : 0x526d83);
      triangle(edge(j), edge(j+1), [x,-.16,z], 0x314559);
    }
    for (let k = 0; k < 3; k++) {
      const a = k*2.094 + i;
      const leaf = (t,side) => {
        const width = .065*side*(1-t*t);
        return [x + .36*t*Math.sin(a) + width*Math.cos(a) + .14*t*t,
          t*(.63 + .48*Math.sin(i+3*k)**2), z + .36*t*Math.cos(a) - width*Math.sin(a)];
      };
      quad(leaf(0,-1), leaf(0,1), leaf(.58,1), leaf(.58,-1), 0x14846a);
      triangle(leaf(.58,-1), leaf(.58,1), leaf(1,0), k%2 ? 0x6ce88a : 0xd0df58);
    }
  }
  return geometry();
}
