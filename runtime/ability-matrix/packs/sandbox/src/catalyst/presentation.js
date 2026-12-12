import {Color, DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial} from 'three';
import {LOOK} from '../combat/ucsm/comboPlan.js';
import {SIGNATURE_REACTIONS} from './signatures.js';
import {createReactionForms} from './reactionForms.js';

import {createReactionAccentGeometry, createReactionAccent, setReactionAccent} from './reactionMotion.js';

const vertexShader = /* glsl */ `
  attribute float aFront, aLayer;
  attribute vec3 aCenter;
  uniform float uAge, uRole, uStill, uEnergy, uClass;
  varying vec3 vNormal, vView, vLocal;
  varying float vFront;
  void main() {
    vec3 p = position;
    float spread = smoothstep(0., .42, uAge);
    float termination = smoothstep(.75, 1., uAge);
    float birth = mix(.42 + .58 * spread, 1., uStill);
    float live = (1. - uStill) * uEnergy;
    if (uRole < .5) {
      p.y *= birth;
      p.xz *= 1. + live * .028 * sin(aFront * 4. - uAge * 7.);
    } else if (uRole < 1.5) {
      p.xz *= 1. + .19 * (1. - birth);
      p.y *= 1. - .19 * spread * (1. - uStill);
    } else {
      p.z += live * .22 * (spread - .5) * aFront;
      p.y *= birth;
    }
    // Each material has its own growth/settling law. Diffusion and motion
    // stop immediately when the user requests a still presentation.
    float assemble = smoothstep(aLayer*.18,aLayer*.18+.32,uAge);
    float retire = smoothstep(.65+aLayer*.16,.98,uAge);
    if(uRole < .5) {
      p = mix(p, aCenter + (p-aCenter)*(.46+.54*assemble), live);
      p.y += live*(1.-assemble)*.32*aLayer;
    } else if(uRole < 1.5) {
      // Shutters close in sequence at contact, then unlatch independently.
      vec2 arm = p.yz-aCenter.yz;
      float turn=(1.-assemble+retire*.65)*(.65+aLayer*.68)*live;
      p.yz = aCenter.yz + mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*arm;
      p.x += live*(1.-assemble)*(.5-aLayer)*.67;
    } else {
      p.z -= live*(1.-assemble)*(.23+aLayer*.51);
      p.y += live*(1.-assemble)*sin(aLayer*6.)*.21;
    }
    float phase = uAge * 8.0 - 3.5 * aFront;
    float flow = live * sin(3.14159 * uAge);
    float tooth = floor(position.x*4. + position.z*3.);
    if (uClass < .5) { // incandescent and viscous
      p.xz += flow * .065 * sin(vec2(phase, phase + 2.) + position.y * 3.);
      p.y += flow * .13 * sin(phase + 2. * position.z) * aFront;
    } else if (uClass < 1.5) { // shattered and seed-grown minerals
      p.y *= 1. - live * (1. - smoothstep(.05,.46,uAge + .06*sin(tooth))) * .8;
      p.xz += normalize(p.xz + vec2(.001)) * .09 * flow * aFront;
    } else if (uClass < 2.5) { // charged traces and wave guides
      p.y += live * (.13 * sin(phase*1.5 + tooth) * (1.-spread) + .04 * sin(phase));
    } else if (uClass < 3.5) { // hydraulic surfaces
      p.y += flow * (.14*sin(phase + p.x*2.) + .06*cos(phase*.8 + p.z*4.));
      p.x += flow * .09 * sin(phase + 2.*p.z);
    } else if (uClass < 4.5) { // vascular networks
      p.xz *= 1. + flow * .075 * sin(phase + 3.*p.y);
      p.y += flow * .11 * sin(phase + p.x*2.) * aFront;
    } else if (uClass < 5.5) { // spectral diffraction
      p.z += flow * .14 * sin(phase + p.y*3.);
    } else if (uClass < 6.5) { // articulate mechanical surfaces
      float pivot = .46 * (1.-spread) * live * sin(tooth + 1.);
      p.yz = mat2(cos(pivot),-sin(pivot),sin(pivot),cos(pivot))*p.yz;
    } else { // gravitational flexure
      p.y += .15 * flow * cos(phase + length(p.xz)*3.);
    }
    p.y *= 1. - .62 * termination * (1. - uStill);
    vLocal = p;
    vFront = aFront;
    vNormal = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(p,1.);
    vView = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uBody, uHot, uDark, uReagent;
  uniform float uAge, uFade, uRole, uStill, uEnergy, uSurface, uClass;
  varying vec3 vNormal, vView, vLocal;
  varying float vFront;
  float hash31(vec3 p) {
    p = fract(p * .1031);
    p += dot(p,p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float noise3(vec3 p) {
    vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),
                   mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),
                   mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z);
  }
  void main(){
    vec3 n=normalize(vNormal)*(gl_FrontFacing?1.:-1.);
    vec3 v=normalize(vView);
    vec3 key=normalize(vec3(-.42,.83,.61));
    float diffuse=.22+.78*max(0.,dot(n,key));
    float rim=pow(1.-abs(dot(n,v)),3.);
    float lobe=pow(max(0.,dot(n,normalize(key+v))),mix(11.,74.,uSurface));
    float grain=noise3(vLocal*5.)*.65+noise3(vLocal*19.)*.35;
    float seam=1.-smoothstep(.022,.077,abs(grain-.53));
    float t=mix(uAge,.48,uStill);
    float progress=uRole<1.5?t:fract(t*1.7);
    float band=1.-smoothstep(.015,.16,abs(vFront-progress));
    // The second substrate remains recognizable at the trailing edge.
    float hinge=smoothstep(.44,.59,vFront+.18*(grain-.5));
    vec3 pigment=mix(uBody,uReagent,.54*hinge);
    vec3 body=mix(uDark*.61,pigment,clamp(diffuse*(.48+.75*grain),0.,1.));
    vec3 radiance=uHot*(lobe*.81+rim*.28+seam*(.046+band*.23)+band*.29)*( .66+.34*uEnergy);
    float detail=0.;
    float grain2=noise3(vLocal*12.+vNormal*.5);
    if(uClass < .5) { // fissures catch heat under a darkening crust
      float cracks=1.-smoothstep(.025,.105,abs(grain-.53));
      body*=.48+.72*grain; radiance+=uHot*cracks*(.3+band*.85);
    } else if(uClass < 1.5) { // fractured mineral laminae
      detail=pow(.5+.5*sin(vLocal.y*35.+grain*13.),7.);
      body *= .7+.38*grain2; radiance+=uHot*detail*(.17+rim*.6);
      if (uSurface>.8) {
        vec3 ray=refract(-v,n,.69);
        vec3 film=.5+.5*cos(dot(ray,vec3(11.,18.,4.))+grain*4.+vec3(.1,.75,1.3));
        body*=.56+.52*film;
        radiance+=pow(film,vec3(8.))*(.14+.48*rim);
      }
    } else if(uClass < 2.5) { // routed traces with isolated packets
      float route=1.-smoothstep(.07,.15,abs(fract(vFront*4.)-.5));
      radiance += uHot*(route*.21+band*(.5+route))*(.72+.28*grain);
    } else if(uClass < 3.5) { // interleaved caustics
      detail = 1.-smoothstep(.03,.15,abs(noise3(vLocal*3.+t*.6)-grain2));
      body=mix(body,uHot,.14*rim);radiance+=uHot*detail*(.18+.29*band);
    } else if(uClass < 4.5) { // vascular lumen underneath the cuticle
      float vein=1.-smoothstep(.015,.09,abs(noise3(vLocal*7.+grain)-.48));
      body*=.6+.45*grain2;radiance+=uHot*vein*(.15+band*.38);
    } else if(uClass < 5.5) { // dichroic film
      vec3 film=.55+.45*cos(vec3(0.,2.1,4.2)+rim*8.+grain*3.);
      radiance+=film*uHot*(.21+rim*.64)*(.55+band*.35);
    } else if(uClass < 6.5) { // machined metal
      float score=pow(.5+.5*cos(vLocal.x*53.+grain*.9),12.);
      body*=.66+.35*grain2;radiance+=uHot*(score*.08+lobe*.45);
    } else { // accretion bands on occult matter
      detail=pow(.5+.5*cos(length(vLocal.xz)*22.-vLocal.y*4.+grain*4.),6.);
      body*=.6+.47*grain;radiance+=uHot*(.12+band*.3)*detail;
    }
    // Termination is a change of state (crust, soot, collapsed void), not the same pigment fading out.
    float settle=smoothstep(.58,.94,uAge);
    body=mix(body,uDark*(.28+.45*grain),settle*.78);
    radiance*=1.-settle*.55;
    if(uClass>6.5){
      body=mix(uDark*.12,body,.42);
      radiance+=uHot*rim*(.42+.35*(1.-settle));
    }
    gl_FragColor=vec4(body+radiance,uFade);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Values range from rough fracture faces to narrow polished highlights.
const finish = {
  fire: 0.17,
  frost: 0.86,
  storm: 0.74,
  water: 0.96,
  earth: 0.05,
  crystal: 0.93,
  wind: 0.52,
  sound: 0.7,
  nature: 0.17,
  poison: 0.71,
  light: 0.95,
  holy: 0.68,
  cosmic: 0.75,
  gravity: 0.32,
  shadow: 0.07,
  void: 0.89,
  blood: 0.87,
  arcane: 0.61,
  illusion: 0.9,
  time: 0.64,
  motion: 0.47,
  tech: 0.78,
  force: 0.54,
};
const materialClass = {
  fire: 0,
  blood: 0,
  frost: 1,
  crystal: 1,
  earth: 1,
  storm: 2,
  sound: 2,
  arcane: 2,
  water: 3,
  wind: 3,
  nature: 4,
  poison: 4,
  light: 5,
  holy: 5,
  illusion: 5,
  shadow: 5,
  tech: 6,
  force: 6,
  time: 6,
  motion: 6,
  cosmic: 7,
  gravity: 7,
  void: 7,
};
const roles = {constructive: 0, suppressive: 1, cascading: 2};
const preference = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const byId = new Map(SIGNATURE_REACTIONS.map((d) => [d.id, d]));
let sharedForms;
let owners = 0;

function createSlot(group, ground, accentGeometry) {
  const u = {
    uBody: {value: new Color()},
    uReagent: {value: new Color()},
    uHot: {value: new Color()},
    uDark: {value: new Color()},
    uAge: {value: 0},
    uRole: {value: 0},
    uStill: {value: 0},
    uFade: {value: 1},
    uEnergy: {value: 1},
    uSurface: {value: 0.5},
    uClass: {value: 0},
  };
  const material = new ShaderMaterial({
    uniforms: u,
    vertexShader,
    fragmentShader,
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
  });
  const mesh = new Mesh(sharedForms.get('fused buttress'), material);
  const contactMaterial = new ShaderMaterial({
    uniforms: {
      uOpacity: {value: 0},
      uTint: {value: new Color()},
      uAge: u.uAge,
      uStill: u.uStill,
      uClass: u.uClass,
      uHot: u.uHot,
    },
    transparent: true,
    depthWrite: false,
    vertexShader:
      'varying vec2 vUV; void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 vUV;uniform float uOpacity;uniform vec3 uTint;
    uniform float uClass,uAge,uStill;uniform vec3 uHot;
    void main(){
      vec2 p=(vUV-.5)*2.;float d=dot(p,p);
      float age=mix(uAge,.47,uStill);
      float r=length(p), a=atan(p.y,p.x), veins=0.;
      if(uClass<.5) veins=abs(sin(p.x*9.+sin(p.y*14.)*.7)+cos(p.y*8.));
      else if(uClass<1.5) veins=abs(sin(a*6.+r*2.)*.55+sin(r*17.)*.33);
      else if(uClass<2.5) veins=abs(sin(14.*p.x+floor(p.y*8.)*.72));
      else if(uClass<3.5) veins=abs(sin(length(p*vec2(1.3,.8))*18.-age*4.+sin(a*3.)*.6));
      else if(uClass<4.5) veins=abs(sin(a*5.+sin(r*12.)*.52));
      else if(uClass<5.5) veins=abs(sin(a*3.+p.x*15.)*cos(p.y*8.));
      else if(uClass<6.5) veins=min(abs(sin(p.x*12.)),abs(sin(p.y*9.)));
      else veins=abs(sin(r*14.+a*2.5-age*3.));
      float mask=(1.-smoothstep(.04,.22,veins))*(1.-smoothstep(.2,.96,r));
      float front=1.-smoothstep(.06,.25,abs(r-age*.95));
      float alpha=(1.-smoothstep(.05,1.,d))*uOpacity;
      gl_FragColor=vec4(mix(uTint,uHot,mask*(.12+.31*front)),alpha);
    #include <colorspace_fragment>
    }`,
  });
  const accent = createReactionAccent(accentGeometry, u);
  mesh.add(accent);
  const foot = new Mesh(ground, contactMaterial);
  foot.rotation.x = -Math.PI / 2;
  foot.renderOrder = 1;
  mesh.renderOrder = 2;
  mesh.visible = foot.visible = false;
  group.add(mesh, foot);
  return {
    accent,
    mesh,
    foot,
    u,
    key: null,
    starts: 0,
    expires: 0,
    previous: new Color(),
    target: new Color(),
    retarget: false,
  };
}

export class ReactionPresentation {
  constructor(scene, {capacity = 8, reducedMotion = preference} = {}) {
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 64)
      throw new RangeError('Reaction presentation capacity must be 1..64');
    this.group = new Group();
    this.group.name = 'Catalyst reaction products';
    scene.add(this.group);
    this.reducedMotion = reducedMotion;
    this.accentGeometry = createReactionAccentGeometry();
    this.ground = new PlaneGeometry(3.3, 2.75);
    sharedForms ??= createReactionForms();
    owners++;
    this.slots = Array.from({length: capacity}, () => createSlot(this.group, this.ground, this.accentGeometry));
    this.active = new Map();
    this.disposed = false;
    this.evictions = 0;
  }

  accept({
    key,
    id,
    element,
    role,
    form,
    x = 0,
    y = 0,
    z = 0,
    directionX = 0,
    directionZ = 1,
    intensity = 1,
    tick,
    durationTicks,
  }) {
    if (
      this.disposed ||
      typeof key !== 'string' ||
      !key ||
      !Number.isSafeInteger(tick) ||
      !Number.isSafeInteger(durationTicks) ||
      durationTicks < 1 ||
      !Number.isFinite(intensity) ||
      ![x, y, z, directionX, directionZ].every(Number.isFinite)
    )
      return false;
    if (role === 'cascade') role = 'cascading';
    if (!Object.hasOwn(roles, role) || !Object.hasOwn(LOOK, element)) return false;
    const geometry = sharedForms.get(form ?? byId.get(id)?.presentation.form);
    if (!geometry) return false;
    const continuing = this.active.has(key);
    let slot = this.active.get(key);
    const instanceLimit = byId.get(id)?.policy.maxInstances;
    if (instanceLimit && slot?.mesh.name !== id) {
      let matches = 0,
        firstEnding;
      for (const existing of this.active.values()) {
        if (existing.mesh.name !== id) continue;
        matches++;
        if (!firstEnding || existing.expires < firstEnding.expires) firstEnding = existing;
      }
      if (matches >= instanceLimit) {
        this.end(firstEnding.key);
        this.evictions++;
      }
    }
    slot ??= this.slots.find((s) => s.key === null);
    if (!slot) {
      // Replace the soonest-ending visual only. Gameplay is never evicted.
      slot = this.slots.reduce((a, b) => (a.expires <= b.expires ? a : b));
      this.end(slot.key);
      this.evictions++;
    }
    const {mesh, foot, u} = slot;
    slot.previous.copy(u.uBody.value);
    slot.target.set(LOOK[element].mid);
    slot.retarget = continuing;
    slot.key = key;
    slot.starts = tick;
    slot.expires = tick + durationTicks;
    slot.mesh.name = id ?? element;
    mesh.geometry = geometry;
    setReactionAccent(slot.accent, element);
    mesh.position.set(x, y, z);
    mesh.rotation.y = Math.atan2(directionX, directionZ);
    mesh.scale.setScalar(1.32 + 0.42 * clamp01(intensity));
    mesh.visible = foot.visible = true;
    foot.position.set(x, y + 0.006, z);
    foot.rotation.z = -mesh.rotation.y;
    foot.scale.setScalar(mesh.scale.x);
    u.uBody.value.copy(continuing ? slot.previous : slot.target);
    const partner=byId.get(id)?.inputs.find(e=>e!==element && Object.hasOwn(LOOK,e));
    u.uReagent.value.set(LOOK[partner ?? element].mid);
    u.uHot.value.set(LOOK[element].hot);
    u.uDark.value.set(LOOK[element].dark);
    u.uRole.value = roles[role];
    u.uEnergy.value = clamp01(intensity);
    u.uSurface.value = finish[element];
    u.uClass.value = materialClass[element];
    foot.material.uniforms.uTint.value.copy(u.uDark.value).multiplyScalar(0.23);
    this.active.set(key, slot);
    this._sample(slot, tick, this.reducedMotion());
    return true;
  }

  _sample(slot, tick, still) {
    const age = clamp01((tick - slot.starts) / (slot.expires - slot.starts));
    const opacity = still ? 0.94 : Math.max(0.05, Math.min(1, (age + 0.04) * 5, (1 - age) * 4.2));
    slot.u.uAge.value = age;
    slot.u.uStill.value = still ? 1 : 0;
    slot.u.uFade.value = opacity;
    slot.foot.material.uniforms.uOpacity.value = opacity * 0.58;
    if (slot.retarget) {
      const t = clamp01((tick - slot.starts) / Math.min(5, slot.expires - slot.starts));
      slot.u.uBody.value.lerpColors(slot.previous, slot.target, t);
      if (t === 1) slot.retarget = false;
    }
  }

  advance(tick) {
    if (this.disposed || !Number.isFinite(tick)) return;
    const still = this.reducedMotion();
    for (const [key, slot] of this.active) {
      if (tick >= slot.expires) this.end(key);
      else this._sample(slot, tick, still);
    }
  }

  end(key) {
    const slot = this.active.get(key);
    if (!slot) return;
    slot.mesh.visible = slot.foot.visible = false;
    slot.key = null;
    this.active.delete(key);
  }
  reset() {
    for (const key of this.active.keys()) this.end(key);
    this.evictions = 0;
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.reset();
    this.group.removeFromParent();
    this.group.clear();
    for (const slot of this.slots) {
      slot.mesh.material.dispose();
      slot.accent.material.dispose();
      slot.foot.material.dispose();
    }
    this.slots.length = 0;
    this.ground.dispose();
    this.accentGeometry.dispose();
    if (--owners === 0) {
      for (const geo of sharedForms.values()) geo.dispose();
      sharedForms = null;
    }
  }
}
