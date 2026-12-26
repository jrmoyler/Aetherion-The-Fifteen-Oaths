import {
  AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial,
  BoxGeometry, ConeGeometry, CylinderGeometry, DynamicDrawUsage, IcosahedronGeometry,
  InstancedMesh, MeshStandardMaterial, Object3D, OctahedronGeometry, Vector3
} from 'three';
import { lookOf } from '../combat/ucsm/comboPlan.js';
import { LAYER } from '../core/Layers.js';

// Each reagent keeps its own silhouette, proportions and movement, even
// when both normally share the same primary form. Local Y follows the path.
const profiles = {
  // shape, width, length, drift, cycles
  fire: ['thorn', .055, .32, 'rise', 3],
  frost: ['facet', .065, .36, 'fall', 6],
  storm: ['bar', .022, .36, 'zigzag', 9],
  water: ['drop', .07, .15, 'wave', 3],
  earth: ['rock', .14, .21, 'ground', 5],
  crystal: ['facet', .10, .42, 'ridge', 4],
  wind: ['bar', .018, .47, 'wave', 2],
  sound: ['bar', .035, .19, 'pulse', 7],
  nature: ['thorn', .082, .41, 'ridge', 3],
  poison: ['drop', .085, .16, 'rise', 5],
  light: ['bar', .018, .52, 'pulse', 4],
  holy: ['plate', .085, .19, 'wave', 1],
  cosmic: ['facet', .095, .19, 'wave', 5],
  gravity: ['rock', .09, .16, 'sink', 2],
  shadow: ['thorn', .085, .36, 'sink', 6],
  void: ['plate', .11, .12, 'sink', 3],
  blood: ['drop', .06, .20, 'fall', 3],
  arcane: ['facet', .078, .23, 'pulse', 3],
  illusion: ['plate', .068, .30, 'wave', 4],
  time: ['bar', .04, .18, 'tick', 12],
  motion: ['bar', .028, .56, 'dash', 3],
  tech: ['plate', .072, .22, 'tick', 8],
  force: ['plate', .11, .24, 'pulse', 2]
};
const geometries = {
  thorn: new ConeGeometry(1, 1, 5),
  facet: new OctahedronGeometry(1).scale(1, .5, 1),
  bar: new BoxGeometry(1, 1, 1),
  drop: new IcosahedronGeometry(1, 1).scale(1, .5, 1),
  rock: new IcosahedronGeometry(1).scale(1, .5, 1),
  plate: new CylinderGeometry(1, 1, 1, 6).scale(1, 1, .35)
};
const TAU = 2 * Math.PI;
const dummy = new Object3D(), up = new Vector3(0, 1, 0), axis = new Vector3();

// A tapered luminous ribbon through adjacent samples. Break the strip at
// discontinuities rather than drawing a chord across the play area.
function trail(count, ink) {
  const geometry = new BufferGeometry();
  const coords = new Float32BufferAttribute(new Float32Array(count * 6), 3);
  coords.setUsage(DynamicDrawUsage);
  geometry.setAttribute('position', coords);
  const uv = [];
  for (let i = 0; i < count; i++) uv.push(i/(count-1), -1, i/(count-1), 1);
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(Array((count - 1) * 6).fill(0));
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
    uniforms: { tint: { value: new Color(ink.mid) }, edge: { value: new Color(ink.hot) },
      phase: { value: 0 }, gain: { value: 0 } },
    vertexShader: `varying vec2 v;
      void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 v;
      uniform vec3 tint,edge;
      uniform float phase,gain;
      void main(){
        float d=abs(v.y);
        float spine=exp(-18.*d);
        float wave=.65+.35*cos(18.85*v.x-12.*phase);
        float a=(spine+.5*pow(1.-d,2.))*smoothstep(0.,.12,min(v.x,1.-v.x));
        gl_FragColor=vec4(mix(tint,edge,spine),a*gain*wave);
      }`
  });
  const ribbon = new Mesh(geometry, material);
  ribbon.frustumCulled = false;
  ribbon.layers.set(LAYER.VFX);
  return ribbon;
}

export class ReactionTraces {
  constructor(ctx, S, form) {
    this.form = form;
    this.ctx = ctx;
    this.t0 = S.age;
    this.total = form === 'refusal' ? .58 : form === 'parallel' ? 1.55 : 2.3;
    this.parts = [];
    this.retarget(S);
  }

  retarget(S) {
    this.dispose(S);
    this.done = false;
    const count = this.ctx.reduced ? 12 : 32;
    for (const element of S.orderedElements) {
      const profile = profiles[element];
      const ink = lookOf(element);
      const mesh = new InstancedMesh(geometries[profile[0]], new MeshStandardMaterial({
        color: ink.mid, emissive: ink.mid, emissiveIntensity: .52,
        metalness: element === 'tech' ? .75 : .12, roughness: .34, flatShading: true
      }), count);
      mesh.name = this.form + '/' + element;
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.layers.set(LAYER.WORLD);
      S.group.add(mesh);
      const ribbon = trail(count, ink);
      S.group.add(ribbon);
      this.parts.push({ mesh, profile, ribbon });
    }
    this.update(0, S);
  }

  update(dt, S) {
    const age = (S.age - this.t0) / this.total;
    this.done = age >= 1;
    if (this.done) return;
    const t = this.ctx.reduced ? .45 : age;
    const fade = Math.min(1, age * 9, (1 - age) * 4);
    const R = S.radius;
    for (let j = 0; j < this.parts.length; j++) {
      const { mesh, ribbon, profile: [, width, length, drift, cycles] } = this.parts[j];
      const coords = ribbon.geometry.attributes.position;
      const indices = ribbon.geometry.index;
      ribbon.material.uniforms.phase.value = t;
      ribbon.material.uniforms.gain.value = fade * (this.ctx.reduced ? .48 : .92);
      const side = j % 2 ? 1 : -1;
      const phase = j / this.parts.length;
      for (let i = 0; i < mesh.count; i++) {
        const u = i / mesh.count;
        const q = (u + phase + t * .38) % 1;
        let a = TAU * (u + phase + t * side * .15);
        let r = .8, y = .18, x, z;
        const wave = Math.sin(TAU * (cycles * u + t));
        switch (this.form) {
          case 'parallel':
            // Opposing banks never cross, so no false combined centre.
            a = side * Math.PI / 2 + (u - .5) * 2.68;
            r = .74 + .05 * wave;
            // Place each material inside its own half of the field.
            if (drift === 'dash' || drift === 'zigzag' || drift === 'tick') {
              x = (u - .5) * 1.75;
              z = side * (.36 + (drift === 'zigzag' ? .14 * (i % 2) : .05 * wave));
            } else if (drift === 'sink') {
              a = TAU * (u * 1.6 + t);
              x = .45 * u * Math.cos(a);
              z = side * .49 + .39 * u * Math.sin(a);
            } else if (drift === 'rise' || drift === 'fall') {
              x = (u - .5) * 1.46;
              z = side * (.32 + .25 * Math.sin(Math.PI * u));
              y += .53 * Math.sin(Math.PI * u);
            } else if (drift === 'ground' || drift === 'ridge') {
              r = .7 + .17 * Math.sin(5 * a);
            } else if (drift === 'wave') {
              y += .4 * Math.sin(Math.PI * u);
              r += .14 * wave;
            } else if (drift === 'pulse') r += .2 * Math.sin(7*t);
            break;
          case 'refusal': r = .18 + .85 * t; a = side * Math.PI / 2 + (u - .5) * 2; break;
          case 'sweep':
            x = 2 * ((u + t * 1.4) % 1) - 1;
            z = side * (.16 + .16 * (i % 4)) + .12 * Math.sin(x * 4);
            y = .18 + .17 * (i % 3);
            break;
          case 'fracture':
            a = TAU * (Math.floor(i / 4) / 8 + phase * .11);
            r = (.28 + (i % 4) * .27) * Math.min(1, t * 3);
            y = .08 + Math.sin(Math.PI * t) * (.16 + .23 * (i % 4));
            break;
          case 'implosion': r = 1.05 - .97 * q; y = .07 + r * r; a += TAU * q; break;
          case 'orbit':
            a += TAU * t * .65;
            r = .78 + side * .14;
            y = .83 + side * .56 * Math.sin(a);
            break;
          case 'ward': r = .86; y = .17 + .74 * Math.abs(Math.sin(a * 3)) + phase * .5; break;
          case 'pulse': r = .16 + .87 * ((t * 2 + phase) % 1); break;
          case 'bind': r = .46 + .23 * Math.cos(2 * a); y = .38 + .23 * Math.sin(2 * a); break;
          case 'echo':
            x = (u - .5) * 1.65;
            z = side * .4 + .13 * Math.sin(7 * x - 4 * t);
            y = .23 + .62 * Math.abs(Math.cos(5 * x - 3 * t));
            break;
          case 'amplify': r = .64 + phase * .5 + .12 * Math.cos(6 * a); y = .29 + .15 * wave; break;
        }
        const lift = (u * 7 + t * 2) % 1;
        let vertical = .04;
        switch (drift) {
          case 'rise': y += lift * .58; vertical = 2; break;
          case 'fall': y += (1 - lift) * .55; vertical = -2; break;
          case 'ground': y *= .32; break;
          case 'ridge': y += .15 * (1 + wave); vertical = 3; break;
          case 'wave': y += .14 * wave; break;
          case 'zigzag': y += i % 2 ? .23 : 0; vertical = i % 2 ? 1 : -1; break;
          case 'sink': y *= 1 - .8 * lift; vertical = -.45; break;
          case 'tick': vertical = 1.6; y += .1 * Math.floor(3 * lift); break;
          case 'pulse': y += .09 * wave; vertical = wave; break;
          case 'dash': y += .08 * (i % 3); break;
        }
        dummy.position.set(S.x + R * (x ?? Math.cos(a) * r), Math.max(.06, y), S.z + R * (z ?? Math.sin(a) * r));
        const p = dummy.position;
        const span = (.13 + width) * fade;
        coords.setXYZ(2*i, p.x, p.y - span, p.z - .42*span);
        coords.setXYZ(2*i+1, p.x, p.y + span, p.z + .42*span);
        if (i) {
          const k = 2*i-2;
          const gap = Math.hypot(p.x-coords.getX(k), p.z-coords.getZ(k));
          const offset = 6*(i-1);
          if (gap > R*.65 || (this.form === 'fracture' && i%4 === 0)) {
            indices.array.fill(0, offset, offset+6);
          } else {
            const data = indices.array;
            data[offset]=k; data[offset+1]=k+1; data[offset+2]=k+2;
            data[offset+3]=k+2; data[offset+4]=k+1; data[offset+5]=k+3;
          }
        }
        if (x !== undefined) axis.set(1, vertical, 0);
        else if (this.form === 'fracture' || this.form === 'pulse') axis.set(Math.cos(a), vertical, Math.sin(a));
        else axis.set(-Math.sin(a), vertical, Math.cos(a));
        dummy.quaternion.setFromUnitVectors(up, axis.normalize());
        const size = fade * (.82 + .18 * wave) * Math.min(1.35, R / 2);
        dummy.scale.set(width, length, width).multiplyScalar(size);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      coords.needsUpdate = true;
      indices.needsUpdate = true;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(S) {
    for (const { mesh, ribbon } of this.parts) {
      S.group.remove(ribbon);
      ribbon.geometry.dispose();
      ribbon.material.dispose();
      S.group.remove(mesh);
      mesh.material.dispose();
      mesh.dispose();
    }
    this.parts.length = 0;
  }
}
