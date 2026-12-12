import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh,
  MeshStandardMaterial, MeshBasicMaterial, ExtrudeGeometry, Shape, TorusGeometry,
  CatmullRomCurve3, TubeGeometry, Vector3, SphereGeometry, LatheGeometry, Vector2
} from 'three';

export function enamel(body, trim) {
  return new MeshStandardMaterial({
    color: body, roughness: 0.31, metalness: 0.48, side: DoubleSide,
    emissive: new Color(trim), emissiveIntensity: 0.16
  });
}
export function luminous(color) {
  return new MeshBasicMaterial({color: new Color(color).multiplyScalar(1.65), side: DoubleSide, toneMapped: false});
}
export function piece(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x,y,z);
  mesh.castShadow = material.isMeshStandardMaterial === true;
  mesh.receiveShadow = mesh.castShadow;
  parent.add(mesh);
  return mesh;
}
export function joint(parent, x=0, y=0, z=0) {
  const g = new Group();
  g.position.set(x,y,z);
  parent.add(g);
  return g;
}
// A shallow bevel catches grazing light when these silhouette plates turn edge-on.
export function plate(points, depth=0.08) {
  const shape = new Shape(points.map(([x,y])=>new Vector2(x,y)));
  shape.closePath();
  const geo = new ExtrudeGeometry(shape,{depth, bevelEnabled:true, bevelSegments:1, bevelSize:0.025, bevelThickness:0.024, curveSegments:5});
  return geo.translate(0,0,-depth/2);
}
export function hoop(radius, thickness=0.04, arc=Math.PI*2) {
  return new TorusGeometry(radius,thickness,5,36,arc);
}
export function wire(points,radius=0.04) {
  const path = new CatmullRomCurve3(points.map(([x,y,z=0])=>new Vector3(x,y,z)));
  return new TubeGeometry(path,Math.max(10,points.length*4),radius,5,false);
}
export function turned(profile, sides=18) {
  return new LatheGeometry(profile.map(([r,y])=>new Vector2(r,y)), sides);
}
export function bead() {return new SphereGeometry(1,12,8);}
export function ribbon(edgeA,edgeB) {
  const vertices=[];
  for(let i=1;i<edgeA.length;i++) {
    vertices.push(...edgeA[i-1],...edgeB[i-1],...edgeA[i], ...edgeB[i-1],...edgeB[i],...edgeA[i]);
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geo.computeVertexNormals();
  return geo;
}

export const tau = Math.PI*2;
export const clamp = n => Math.max(0,Math.min(1,n));
export function ease(a,b,t) {
  const u=clamp((t-a)/(b-a));
  return u*u*(3-2*u);
}
export const breathe = t => Math.min(ease(0,0.09,t),1-ease(0.84,1,t));
export function motif(parent,count,make) { return Array.from({length:count},(_,i)=>make(joint(parent),i,count)); }
