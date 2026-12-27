// The forge builds eyes as smooth spheres on a particular joint. Use their bind
// normals as corneal coordinates. Fissures, tongues and other glow parts on the
// same mesh are bound elsewhere and must retain their authored light response.
import { BufferAttribute, BufferGeometry, DoubleSide, MeshStandardMaterial, SkinnedMesh, Vector3, Vector4 } from 'three';
import { variantsFor } from './character/primitive-geometry.js';
import { withRim } from './char-material-rim.js';

const gaze = {
  // Outward angle in radians, pupil semi-axes, socket correction in metres.
  // Measured on the forge meshes after shapeCreature. On the three reptiles
  // the sclera was entirely under the skin, even in a neutral pose.
  hound: [.56, .4, .44, -.010], stag: [1.2, .58, .16, -.001], boar: [1.02, .46, .27, -.004],
  serpent: [1.03, .12, .65, .019], drake: [.97, .13, .63, .025], raptor: [.94, .34, .34, .017],
  spider: [.29, .58, .58, 0],
};

// Non-animal eye plans: [outward angle rad, mode (0 golem grille/rune, 1 construct optical lens, 2 treant sap hollow, 3 wraith ember slit), seat].
const visorGaze = {
  golem: [.28, 0, 0],
  construct: [1.05, 1, 0],
  treant: [.24, 2, 0],
  wraith: [.18, 3, 0],
};

/** Styled emissive eye shader for golem (furnace-grille runes), construct (faceted optical aperture), treant (sap hollows), and wraith (spectral ember slits). */
export function fitVisorEyes(mesh, arch) {
  const plan = visorGaze[arch];
  if (!plan || !mesh.isSkinnedMesh || !mesh.skeleton) return;
  const joint = mesh.skeleton.bones.findIndex(b => b.name === 'head');
  if (joint < 0) return;
  const [angle, mode, seat] = plan;
  const m = mesh.material, prev = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.customProgramCacheKey = () => key + '|visor1';
  m.onBeforeCompile = (shader, renderer) => {
    prev.call(m, shader, renderer);
    shader.uniforms.eyeJoint = { value: joint };
    shader.uniforms.eyeSeat = { value: seat };
    shader.uniforms.eyeMode = { value: mode };
    shader.uniforms.eyeShape = { value: new Vector4(Math.sin(angle), Math.cos(angle), mode, 0) };
    const vary = 'varying vec4 vEye; varying float vEyeSide; uniform vec4 eyeShape; uniform float eyeMode;';
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + vary + ' uniform float eyeJoint, eyeSeat;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float eyeSgn = position.x < 0. ? -1. : 1.;
        vec3 axis = vec3(eyeSgn * eyeShape.x, 0., eyeShape.y);
        vEyeSide = eyeSgn;
        vEye = vec4(dot(normal, vec3(axis.z, 0., -axis.x)), normal.y, dot(normal, axis),
                    1. - step(.5, abs(skinIndex.x - eyeJoint)));
        transformed += axis * vEye.w * eyeSeat;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + vary)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 globe = normalize(vEye.xyz + vec3(0., 0., .00001));
        vec2 iris = globe.xy;
        float pixel = max(.008, length(fwidth(iris)));
        float focus = vEye.w * (1. - smoothstep(.35, 1.45, pixel));
        float radial = length(iris);
        float ang = atan(iris.y, iris.x + .00001);
        float lit = 1., rough = .14, met = 0.;
        if (eyeMode < .5) {
          // Golem: recessed furnace-grille bars + glowing carved rune core
          float grille = smoothstep(.18, .44, abs(sin(iris.x * 13.5)));
          float brow = 1. - smoothstep(.34, .78, iris.y);
          float rune = 1. - smoothstep(.22, .62, length(iris * vec2(1.4, .82)));
          float rim = smoothstep(.36, .74, globe.z);
          lit = .07 + rim * brow * (.28 + .72 * grille) * (.48 + .52 * rune);
          rough = mix(.58, .18, grille * rim); met = (1. - grille) * .45;
        } else if (eyeMode < 1.5) {
          // Construct: faceted hexagonal optical lens + segmented iris aperture
          float hex = max(abs(iris.x) * .866 + abs(iris.y) * .5, abs(iris.y));
          float bezel = 1. - smoothstep(.54, .72, hex);
          float blades = .52 + .48 * smoothstep(.08, .26, abs(sin(ang * 3. + .52)));
          float ring = 1. - smoothstep(.03, .09, abs(radial - .44));
          float core = 1. - smoothstep(.11, .27, radial);
          float front = smoothstep(.32, .72, globe.z);
          lit = .05 + front * bezel * (.26 * blades + .48 * ring + .82 * core);
          rough = mix(.34, .06, bezel * front); met = (1. - bezel) * .55;
        } else if (eyeMode < 2.5) {
          // Treant: sap-lit bark eye hollows with warm pooled resin meniscus
          float hollow = smoothstep(.38, .82, globe.z);
          float grain = .68 + .32 * sin(iris.x * 18. + sin(iris.y * 8.) * 1.4);
          float pool = 1. - smoothstep(.16, .74, length((iris - vec2(0., -.08)) * vec2(1.12, 1.32)));
          float edge = smoothstep(.25, .62, radial) * (1. - smoothstep(.62, .88, radial));
          lit = .04 + hollow * (.24 * grain + .66 * pool + .22 * edge);
          rough = mix(.68, .14, hollow * pool); met = 0.;
        } else {
          // Wraith: razor spectral ember slits recessed in a dark cowl cavity
          float cav = smoothstep(.42, .84, globe.z) * (1. - smoothstep(.18, .62, iris.y));
          float tilt = iris.y - .22 * iris.x * vEyeSide;
          float slit = 1. - smoothstep(.14, .4, length(vec2(iris.x * .66, tilt * 2.5)));
          float halo = 1. - smoothstep(.3, .82, length(vec2(iris.x * .72, tilt * 1.6)));
          lit = .02 + cav * (.86 * slit + .26 * halo);
          rough = mix(.82, .16, slit * cav); met = 0.;
        }
        lit = clamp(lit, .02, 1.0);
        totalEmissiveRadiance *= mix(1., lit, focus);
        totalEmissiveRadiance = min(totalEmissiveRadiance, vec3(1.82));
        diffuseColor.rgb *= mix(1., lit, focus);
        roughnessFactor = mix(roughnessFactor, rough, vEye.w);
        metalnessFactor = mix(metalnessFactor, met, vEye.w);`);
  };
  m.needsUpdate = true;
}

export function fitEyes(mesh, arch) {
  if (visorGaze[arch]) { fitVisorEyes(mesh, arch); return; }
  const plan = gaze[arch];
  if (!plan || !mesh.isSkinnedMesh || !mesh.skeleton) return;
  const joint = mesh.skeleton.bones.findIndex(b => b.name === (arch === 'spider' ? 'hips' : 'head'));
  if (joint < 0) return;
  const [angle, width, height, seat] = plan;
  const m = mesh.material, prev = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.customProgramCacheKey = () => key + '|cornea1';
  m.onBeforeCompile = (shader, renderer) => {
    prev.call(m, shader, renderer);
    shader.uniforms.eyeJoint = { value: joint };
    shader.uniforms.eyeSeat = { value: seat };
    shader.uniforms.eyeLid = { value: arch === 'hound' ? .0046 : 0 };
    shader.uniforms.eyeShape = { value: new Vector4(Math.sin(angle), Math.cos(angle), width, height) };
    const vary = 'varying vec4 vEye; uniform vec4 eyeShape;';
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + vary + ' uniform float eyeJoint, eyeSeat, eyeLid;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 axis = vec3(sign(position.x) * eyeShape.x, 0., eyeShape.y);
        vEye = vec4(dot(normal,vec3(axis.z,0.,-axis.x)), normal.y, dot(normal,axis),
                    1.-step(.5,abs(skinIndex.x-eyeJoint)));
        transformed += axis * vEye.w * eyeSeat;
        transformed.y += eyeLid * vEye.w * (vEye.x * sign(position.x)*.5 - normal.y);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + vary)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 globe = normalize(vEye.xyz + vec3(0.,0.,.00001));
        vec2 iris = globe.xy;
        float pixel = max(.008, length(fwidth(iris)));
        float focus = vEye.w * (1.-smoothstep(.32,1.35,pixel));
        float radial = length(iris);
        float angle = atan(iris.y,iris.x+.00001);
        float fiber = sin(42.*angle + 3.*sin(angle*13.) + radial*3.) * (1.-smoothstep(.03,.14,pixel));
        float pupil = length(iris / eyeShape.zw);
        float aa = max(.045,.5*fwidth(pupil));
        float band = smoothstep(1.-aa,1.+aa,pupil) * smoothstep(.47,.78,globe.z);
        float lidShade = 1. - smoothstep(.24, .72, iris.y);
        float pigment = .012 + band * lidShade * (.37 + .14*fiber + .3*exp(-5.*abs(pupil-1.2)));
        totalEmissiveRadiance *= mix(1., pigment, focus);
        totalEmissiveRadiance = min(totalEmissiveRadiance, vec3(1.82));
        diffuseColor.rgb *= mix(1., pigment, focus);
        roughnessFactor = mix(roughnessFactor, .115, vEye.w);
        metalnessFactor *= 1.-vEye.w;`);
  };
  m.needsUpdate = true;
}

// Length, half-width, lift above tangent and density. These are centimetre-
// scale guard hairs over the continuous coat shader, plus contour feathers on
// the feathered raptors. One indexed draw per nearby animal, no alpha sorting.
const coats = {
  hound: [.033, .00125, .35, 3600], stag: [.027, .0012, .29, 2900],
  boar: [.037, .0014, .55, 3200], spider: [.025, .00095, .68, 1700],
  raptor: [.081, .008, .29, 1900],
};

// Spread first-use work over frames. The job owns only immutable rig data,
// never the live actor or its skeleton, and is shared by nearby pack members.
function* comb(geometry, names, arch, compact) {
  const [length, breadth, lift, density] = coats[arch];
  const { index, attributes: { position, normal, skinWeight, skinIndex, uv } } = geometry;
  const feather = arch === 'raptor', count = compact ? Math.floor(density * .3) : density;
  const faces = Math.floor((index?.count ?? position.count) / 3);
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  const vertex = i => index ? index.getX(i) : i;
  // Stratify by area so remeshed joints don't sprout more hair than the back.
  const area = new Float64Array(faces);
  // Some forge SDF bodies are wound inward and use double-sided materials.
  // Measure signed volume in bind space. Hair must grow *out* of both types.
  let total = 0, volume = 0;
  for (let f = 0; f < faces; f++) {
    if (f && f % 5000 === 0) yield;
    a.fromBufferAttribute(position, vertex(f*3));
    b.fromBufferAttribute(position, vertex(f*3+1)).sub(a);
    c.fromBufferAttribute(position, vertex(f*3+2)).sub(a);
    area[f] = total += b.cross(c).length();
    volume += a.dot(b);
  }
  if (!(total > 0)) return null;
  let seed = 9137;
  const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  const n = new Vector3(), p = new Vector3(), flow = new Vector3(), side = new Vector3();
  const vertices = count * 5;
  const pos = new Float32Array(vertices*3), norm = new Int16Array(vertices*3);
  const tex = new Float32Array(vertices*2), tint = new Uint8Array(vertices*3);
  const joints = new Uint16Array(vertices*4), weights = new Float32Array(vertices*4);
  const tris = new Uint16Array(count*9);
  const influence = new Float32Array(names.length);
  const bones = new Uint16Array(12); // three corners, four weights each
  const bary = [0,0,0];
  let f = 0, used = 0;
  for (let sample = 0; sample < count; sample++) {
    if (sample && sample % 480 === 0) yield;
    const target = (sample + random()) / count * total;
    while (area[f] <= target && f < faces-1) f++;
    const s = Math.sqrt(random());
    bary[0] = 1-s; bary[1] = s*random(); bary[2] = s-bary[1];
    p.setScalar(0); n.setScalar(0);
    let u = 0, v = 0, active = 0;
    for (let i = 0; i < 3; i++) {
      const k = vertex(f*3+i), t = bary[i];
      p.addScaledVector(a.fromBufferAttribute(position,k), t);
      n.addScaledVector(a.fromBufferAttribute(normal,k), t);
      if (uv) { u += t*uv.getX(k); v += t*uv.getY(k); }
      for (let j = 0; j < 4; j++) {
        const w = t*skinWeight.getComponent(k,j);
        if (w <= 0) continue;
        const bone = skinIndex.getComponent(k,j);
        if (bone >= influence.length) continue;
        if (!influence[bone]) bones[active++] = bone;
        influence[bone] += w;
      }
    }
    // Keep the strongest four influences without allocating per-strand maps.
    const d = used*5;
    let sum = 0;
    for (let i = 0; i < active; i++) {
      if (i < 4) {
        for (let j = i+1; j < active; j++) {
          if (influence[bones[j]] <= influence[bones[i]]) continue;
          const tmp = bones[j]; bones[j] = bones[i]; bones[i] = tmp;
        }
        sum += influence[bones[i]];
        joints[d*4+i] = bones[i];
        weights[d*4+i] = influence[bones[i]];
      }
      influence[bones[i]] = 0;
    }
    if (!sum || p.y < .08 || n.lengthSq() < .01) continue;
    const joint = names[bones[0]];
    const face = arch === 'hound' && joint === 'head';
    const whisker = face && p.z > .713 && p.z < .81 && p.y > .865 && p.y < .897 && Math.abs(p.x) > .034;
    // The ear rim and brow carry short down. Leave eyes and nose clear.
    if (joint === 'head' && !whisker && !(face && (p.z < .663 || p.y > .955))) continue;
    if (/jaw|toe|foot|fang|hand|carp/.test(joint)) continue;
    n.normalize();
    if (volume < 0) n.negate();
    const leg = /thigh|shin|upper|fore|meta|tibia|femur/.test(joint);
    const short = face || joint.startsWith('ear');
    if (feather && (leg || n.y < -.2)) continue;
    const ruff = /neck|scap|chest|tail/.test(joint);
    flow.set(.38*(random()-.5), leg ? -1 : -.34, leg ? -.13 : -1);
    flow.addScaledVector(n, -flow.dot(n));
    if (flow.lengthSq() < .001) continue;
    flow.normalize();
    side.crossVectors(flow,n).normalize();
    const len = length * (.56+.72*random()) * (whisker ? 1.35 : short ? .3 : leg ? .52 : ruff ? 1.47 : 1);
    const rise = len * (whisker ? 1.8 : lift) * (.65+.62*random());
    const width = breadth * (.65+.68*random()) * (whisker ? .32 : short ? .4 : leg ? .65 : 1);
    for (let i = 0; i < 4; i++) {
      if (i >= active) { weights[d*4+i] = 0; joints[d*4+i] = 0; }
      else weights[d*4+i] /= sum;
    }
    const shade = (.71 + .28*random()) * (leg ? .85 : 1);
    for (let i = 0; i < 5; i++) {
      const t = i < 2 ? 0 : i === 4 ? 1 : .52;
      const taper = i === 4 ? 0 : feather ? (i < 2 ? .35 : 1) : (i < 2 ? 1 : .45);
      const offset = (i%2 ? 1 : -1) * width * taper;
      const h = rise * (t === 0 ? -.13 : t === 1 ? .72 : .58);
      const k = d+i;
      a.copy(p).addScaledVector(flow, t*len).addScaledVector(n,h).addScaledVector(side,offset).toArray(pos,k*3);
      b.copy(n).addScaledVector(side,offset/width*.23).addScaledVector(flow,-.14+.24*t).normalize().multiplyScalar(32767).toArray(norm,k*3);
      tex[k*2] = u; tex[k*2+1] = v;
      const value = shade*(127+115*t);
      tint[k*3] = value; tint[k*3+1] = value*(1-.035*t); tint[k*3+2] = value*(1-.09*t);
      if (i) {
        joints.copyWithin(k*4,d*4,d*4+4);
        weights.copyWithin(k*4,d*4,d*4+4);
      }
    }
    tris.set([d,d+1,d+2,d+2,d+1,d+3,d+2,d+3,d+4], used*9);
    used++;
  }
  if (!used) return null;
  const g = new BufferGeometry();
  const attr = (name, data, size, normalized = false) => g.setAttribute(name, new BufferAttribute(data.slice(0, used*5*size), size, normalized));
  attr('position',pos,3); attr('normal',norm,3,true); attr('uv',tex,2); attr('color',tint,3,true);
  attr('skinIndex',joints,4); attr('skinWeight',weights,4);
  g.setIndex(new BufferAttribute(tris.slice(0,used*9),1));
  return g;
}

const cache = new WeakMap(), jobs = new WeakMap();
export function fitCoat(body, creature, wet, compact) {
  const arch = creature.archetype;
  if (!coats[arch] || body.updateCoat) return;
  const source = body.meshes.find(m => m.material.name === 'body' && m.isSkinnedMesh);
  const attrs = source?.geometry.attributes;
  if (!source?.skeleton || !attrs?.skinWeight || !attrs.skinIndex || !attrs.normal) return;
  const mat = new MeshStandardMaterial({
    name: 'guard-hairs', color: source.material.color.clone().multiplyScalar(1.26),
    map: source.material.map, roughness: .78, side: DoubleSide, vertexColors: true,
  });
  // Both faces scatter like the skin below, even when a thin strand turns
  // edge-on. Keeping outward normals avoids black speckles on the reverse.
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal *= faceDirection;');
  };
  withRim(mat);
  const empty = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(0), 3));
  const coat = new SkinnedMesh(empty, mat);
  coat.name = arch === 'raptor' ? 'contour-feathers' : 'guard-hairs';
  coat.bind(source.skeleton,source.bindMatrix);
  coat.frustumCulled = coat.visible = false;
  coat.receiveShadow = true;
  source.add(coat);
  body.meshes.push(coat);
  const range = (compact ? 6 : 13) * (creature.scale ?? 1);
  const key = arch + (compact ? '-compact' : '');
  let grown = false;
  body.updateCoat = (distance, lively) => {
    coat.visible = lively && distance < range * (coat.visible ? 1.12 : 1);
    if (!coat.visible) return;
    mat.roughness = .78 - .32*(wet?.value ?? 0);
    if (grown) return;
    // All copies share immutable bind-space data until the source GLB is
    // evicted. Every animal keeps its own skeleton and fade material.
    const variants = variantsFor(cache, source.geometry);
    if (!variants.has(key)) {
      let pending = jobs.get(source.geometry);
      if (!pending) jobs.set(source.geometry, pending = new Map());
      if (!pending.has(key)) {
        pending.set(key, comb(source.geometry, source.skeleton.bones.map(b => b.name), arch, compact));
      }
      const step = pending.get(key).next();
      if (!step.done) { coat.visible = false; return; }
      pending.delete(key);
      if (!step.value) { coat.visible = false; body.updateCoat = null; return; }
      variants.set(key, step.value);
    }
    coat.geometry = variants.get(key);
    coat.boundingBox = coat.boundingSphere = null;
    grown = true;
  };
}
