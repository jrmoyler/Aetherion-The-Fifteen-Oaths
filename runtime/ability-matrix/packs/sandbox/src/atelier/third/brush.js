import { forgedBlock } from '../stock.js';
import {
  AdditiveBlending, Color, ConeGeometry, CylinderGeometry, DoubleSide,
  DynamicDrawUsage, IcosahedronGeometry, InstancedMesh, Matrix4, NormalBlending,
  Object3D, OctahedronGeometry, Quaternion, ShaderMaterial, SphereGeometry,
  CircleGeometry, TorusGeometry, Vector3
} from 'three';

import {doorLeaf, houndBody, lunarPlate, lunaWing, sailPanel} from './forms.js';

import {opticalMaterial, opticalShapes} from './optics.js';

const geometry = new Map();
const make = {
  ...opticalShapes,
  crust0: () => lunarPlate(0), crust1: () => lunarPlate(1),
  crust2: () => lunarPlate(2), crust3: () => lunarPlate(3),
  panel: sailPanel,
  wing: lunaWing,
  // Shadow's own bodies: the same authored forms drawn in the brush's ink
  // shading (near-black, rim-lit) instead of the shared optical roles.
  shadeHound: houndBody,
  shadeWing: lunaWing,
  shadeDial: () => new CircleGeometry(1,64).rotateX(-Math.PI/2),
  door: doorLeaf,
  veil: () => new SphereGeometry(1,20,14),
  bar: () => new CylinderGeometry(1, 1, 1, 8),
  slab: () => forgedBlock(1, 1, 1),
  gem: () => new OctahedronGeometry(1),
  seed: () => new IcosahedronGeometry(1, 1),
  orb: () => new SphereGeometry(1, 16, 12),
  cone: () => new ConeGeometry(1, 1, 5),
  hoop: () => new TorusGeometry(1, 0.035, 6, 48),
  rim: () => new TorusGeometry(1, 0.13, 7, 40)
};

export const TAU = 2 * Math.PI;
export const sat = x => Math.max(0, Math.min(1, x));
export const smooth = x => { const a = sat(x); return a * a * (3 - 2 * a); };
export const sin = Math.sin, cos = Math.cos;
export const phase = (t, a, b) => smooth((t-a)/(b-a));
export const pulse = (t,a,b) => sin(Math.PI * sat((t-a)/(b-a)));
const up = new Vector3(0, 1, 0);
const spatial = new Vector3();
const pen = new Object3D();
const rot = new Quaternion();
const matrix = new Matrix4();
const scale = new Vector3();
const colors = new Map();
function ink(hex) {
  if (!colors.has(hex)) colors.set(hex, new Color(hex));
  return colors.get(hex);
}

function createMaterial(element, mist = false) {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide,
    blending: mist && element!=='shadow' ? AdditiveBlending : NormalBlending, toneMapped: false,
    uniforms: { t: {value: 0}, alpha: {value: 1}, dark: {value: element==='shadow' ? 1 : element==='gravity' ? .67 : 0} },
    vertexShader: `
      varying vec3 hue;
      varying vec3 n;
      varying vec3 sight;
      varying vec3 uvw;
      void main(){
        hue=instanceColor; uvw=position;
        mat4 mv=modelViewMatrix*instanceMatrix;
        vec4 p=mv*vec4(position,1.);
        mat3 basis=mat3(instanceMatrix);
        vec3 inverseScale=1./max(vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])),vec3(.00001));
        n=normalize(normalMatrix*basis*(normal*inverseScale));
        sight=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: mist ? `
      uniform float t, alpha, dark;
      varying vec3 hue,n,sight,uvw;
      void main(){
        float facing=abs(dot(normalize(n),normalize(sight)));
        float filaments=.5+.5*sin(uvw.y*16.+sin(uvw.x*9.+uvw.z*5.-t*6.)*2.+t*4.);
        float density=pow(facing,1.6)*(.09+.23*pow(filaments,3.));
        // Shadow's mist is smoke, not light: ink drawn over the scene, not added to it.
        float ink=step(.95,dark);
        gl_FragColor=vec4(hue*mix(2.,.8,ink),alpha*density*mix(1.,3.2,ink));
      }` : `
      uniform float t, alpha, dark;
      varying vec3 hue,n,sight,uvw;
      void main(){
        vec3 N=normalize(n), V=normalize(sight);
        float edge=pow(max(0.,1.-abs(dot(N,V))),2.4);
        vec3 L=normalize(vec3(-.42,.85,.59));
        float light=.5+.5*dot(N,L);
        float shine=pow(abs(dot(reflect(-L,N),V)),15.);
        float silk=.5+.5*sin(uvw.y*23.+sin(uvw.x*12.)*1.4+uvw.z*8.);
        float glint=pow(.5+.5*sin(uvw.y*12.-uvw.x*7.-t*5.),12.);
        float ink=step(.95,dark);
        vec3 body=hue*mix(.12+.64*light,.03+.24*light,ink)+mix(vec3(.055,.025,.012),vec3(.072,.043,.13),dark)*(1.-.6*ink);
        body+=hue*(.07*silk+.09*glint);
        vec3 rim=mix(vec3(1.1,.88,.65),vec3(.68,.47,1.),dark);
        vec3 finished=body+rim*(shine*mix(.64,.25,ink)+edge*mix(.82+.2*glint,.62+.2*glint,ink));
        gl_FragColor=vec4(finished,alpha);
      }`
  });
}

// Lazy shape batches give every figure its own silhouette while bounding draw calls.
class Brush {
  constructor(group, tints, element) {
    this.group = group;
    this.tints = tints;
    this.batches = new Map();
    this.material = createMaterial(element);
    this.element = element;
    this.mistMaterial = null;
    this.poseMatrix=new Matrix4();
    this.posedMatrix=new Matrix4();
    this.hasPose=false;
  }
  pose(x,z,yaw) {
    this.poseMatrix.makeRotationY(yaw).setPosition(x,0,z);
    this.hasPose=true;
  }
  start(t) {
    this.hasPose=false;
    this.material.uniforms.t.value = t;
    this.material.uniforms.alpha.value = phase(t+.012,0,.075)*(1-phase(t,.82,1));
    if(this.mistMaterial) this.mistMaterial.uniforms=this.material.uniforms;
    for (const batch of this.batches.values()) batch.count = 0;
  }
  batch(shape) {
    let batch = this.batches.get(shape);
    if (!batch) {
      if (!geometry.has(shape)) geometry.set(shape, make[shape]());
      let material = this.material;
      if(opticalShapes[shape]) material=opticalMaterial(shape,this.material.uniforms);
      if(shape==='veil') {
        this.mistMaterial ??= createMaterial(this.element,true);
        this.mistMaterial.uniforms=this.material.uniforms;
        material=this.mistMaterial;
      }
      batch = new InstancedMesh(geometry.get(shape),material,96);
      batch.userData.sharedAtelierGeometry = true;
      batch.instanceMatrix.setUsage(DynamicDrawUsage);
      batch.count=0;
      batch.frustumCulled=false;
      batch.layers.mask=this.group.layers.mask;
      this.group.add(batch);
      this.batches.set(shape,batch);
    }
    return batch;
  }
  write(shape,m,color) {
    const batch=this.batch(shape);
    if(batch.count>=96) return;
    const i=batch.count++;
    batch.setMatrixAt(i,this.hasPose ? this.posedMatrix.multiplyMatrices(this.poseMatrix,m) : m);
    batch.setColorAt(i, ink(this.tints[color] || this.tints[0]));
  }
  put(shape,x,y,z,sx,sy,sz,c=0,rx=0,ry=0,rz=0) {
    pen.position.set(x,y,z);
    pen.scale.set(sx,sy,sz);
    pen.rotation.set(rx,ry,rz);
    pen.updateMatrix();
    this.write(shape,pen.matrix,c);
  }
  stick(x,y,z,X,Y,Z,width,c=0) {
    spatial.set(X-x,Y-y,Z-z);
    const len=spatial.length();
    if(len<.001) return;
    rot.setFromUnitVectors(up,spatial.multiplyScalar(1/len));
    matrix.compose(spatial.set((x+X)/2,(y+Y)/2,(z+Z)/2),rot,scale.set(width,len,width));
    this.write('bar',matrix,c);
  }
  segment(shape,x,y,z,X,Y,Z,width,depth,c=0) {
    spatial.set(X-x,Y-y,Z-z);
    const len=spatial.length();
    if(len<.001)return;
    rot.setFromUnitVectors(up,spatial.multiplyScalar(1/len));
    matrix.compose(spatial.set((x+X)/2,(y+Y)/2,(z+Z)/2),rot,scale.set(width*2,len,depth*2));
    this.write(shape,matrix,c);
  }
  ring(x,y,z,r,c=1,tilt=Math.PI/2,roll=0) {
    this.put('hoop',x,y,z,r,r,r,c,tilt,roll);
  }
  star(x,y,z,r,c=1) {
    this.put('gem',x,y,z,r*.25,r,r*.25,c);
    this.put('gem',x,y,z,r,r*.18,r*.18,c);
  }
  end() {
    for (const batch of this.batches.values()) {
      batch.instanceMatrix.needsUpdate=true;
      if (batch.instanceColor) batch.instanceColor.needsUpdate=true;
    }
  }
}

export function spell(meta,tints,paint) {
  return {
    ...meta, accent: tints[0],
    build(group) { return new Brush(group,meta.inkTints||tints,meta.element); },
    update(b,t,reach,strike) {
      b.start(t);
      paint(b,t,reach,strike);
      b.end();
    }
  };
}
