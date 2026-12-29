// Silhouette locks on the painted turnaround rigs. All control points are
// millimetres in the GLB bind frame. Keep the underlying paint for coverage
// and use tapered solid locks only where they actually change the contour:
// knots and crops. A lock that hangs free of the painted head reads as
// wire: none frames a face or crosses it, and a head whose own model already has
// its knot or tail in the round wears none.
import { BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Matrix3, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { withRim } from '../char-material-rim.js';

function kiln(lock) {
  // The part sits over the right eye, with the longer forelock swept left.
  lock(5.2, [19,1778,50], [-14,1782,74], [-40,1758,92], [-58,1716,86]);
  lock(4.2, [12,1770,68], [-8,1768,91], [-18,1738,98], [-32,1706,84]);
  lock(3.8, [18,1764,68], [8,1752,89], [-5,1730,92], [-10,1706,80]);
  lock(4.0, [22,1764,42], [48,1765,67], [68,1744,70], [76,1706,68]);
  lock(4.4, [30,1750,52], [48,1734,84], [54,1708,74], [64,1690,62]);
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
}

// Sculpted chignon / coiled bun .
function chignon(lock, { cx, by, bz, rx, ry, rz, eyeZ, tempX, crownY, tilt = 1.0 }) {
  for (let i = 0; i < 18; i++) {
    const h = (i % 9 - 4) / 4.5, angle = tilt + .14 * Math.sin(i * 2.3);
    const points = [];
    for (let j = 0; j <= 6; j++) {
      const t = j / 6, a = t * 5.2 - 1.1;
      const span = Math.sqrt(Math.max(.08, 1 - h * h)) * (.86 + .08 * Math.sin(i * 3.1 + t * 4));
      const v = h * .92 + .1 * Math.sin(6 * t + i * .2);
      const u = span * Math.cos(a);
      points.push([
        cx + rx * (u * Math.cos(angle) - v * Math.sin(angle)),
        by + ry * (u * Math.sin(angle) + v * Math.cos(angle)),
        bz - rz * span * Math.sin(a),
      ]);
    }
    lock(1.25 + (i % 4) * .42, ...points);
  }
  const midZ = (eyeZ + bz) * .38;
  for (const s of [-1, 1]) {
    // Swept crown-to-bun contour ribbons
    lock(2.6, [cx + s * 24, crownY - 6, midZ + 38], [cx + s * (tempX * .72), crownY - 14, midZ - 12],
      [cx + s * (rx * .82), by + 18, bz + 26], [cx + s * (rx * .55), by + 4, bz + 4]);
  }
}

const styles = {
  'oath-01-ninja':    [kiln, '#282321'],
  'oath-08-sorcerer': [lock => knot(lock, true), '#686364'],
  'oath-09-sorcerer': [lock => knot(lock, false), '#a29c95'],
  'oath-10-sorcerer': [lock => chignon(lock, { cx: -1, by: 1545, bz: -152, rx: 40, ry: 36, rz: 34, eyeZ: 83, tempX: 90, crownY: 1588, tilt: 1.15 }), '#222028'],
  'oath-14-sorcerer': [lock => chignon(lock, { cx: -4, by: 1665, bz: -116, rx: 36, ry: 32, rz: 32, eyeZ: 88, tempX: 92, crownY: 1690, tilt: 1.05 }), '#262120'],
};

export const HAIR_ROSTER = Object.freeze(Object.keys(styles));

function sculpt([build, shade], compact) {
  const positions = [], colors = [], uvs = [], strands = [], indices = [], base = new Color(shade);
  const steps = compact ? 7 : 14, sides = compact ? 4 : 6;
  let number = 0;
  build((width, ...points) => {
    const i = number++;
    if (compact && width < 1.6) return;
    const path = new CatmullRomCurve3(points.map(p => new Vector3(...p)));
    const { tangents, normals, binormals } = path.computeFrenetFrames(steps, false);
    const tone = .72 + .31 * Math.sin(i * 2.4);
    const seed = (i * .37) % 1;
    for (let j = 0; j <= steps; j++) {
      const t = j / steps, center = path.getPointAt(t);
      const r = width * ((1 - t) * .016 + Math.sin(Math.PI * t) ** .72 * (1.16 - .82 * t) * Math.pow(Math.max(0, 1 - t), .32));
      const rootShade = .78 + .26 * Math.min(1, t * 2.4);
      const tan = tangents[j];
      const start = positions.length / 3;
      for (let k = 0; k < sides; k++) {
        const theta = k * 2 * Math.PI / sides;
        const point = center.clone().addScaledVector(normals[j], r * Math.cos(theta))
          .addScaledVector(binormals[j], .58 * r * Math.sin(theta));
        point.multiplyScalar(.001).toArray(positions, positions.length);
        base.clone().multiplyScalar(tone * rootShade * (k % 2 ? .84 : 1.12)).toArray(colors, colors.length);
        uvs.push(seed + k / sides, t);
        strands.push(tan.x, tan.y, tan.z, t);
        const a = start + k, b = start + (k + 1) % sides;
        if (j) indices.push(a - sides, b - sides, a, a, b - sides, b);
      }
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('aStrand', new Float32BufferAttribute(strands, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const HAIR_VERT_PARS = /* glsl */`
attribute vec4 aStrand;
uniform float uHairTime;
uniform vec3 uHairWind;
uniform float uMotion;
varying vec3 vHairTan;
varying vec2 vHairProg;
`;

const HAIR_VERT_SWAY = /* glsl */`
#include <begin_vertex>
vHairTan = normalize(normalMatrix * aStrand.xyz);
vHairProg = vec2(aStrand.w, uv.x);
{
  float tip = aStrand.w * aStrand.w;
  if (uMotion > .5 && tip > .001) {
    float phase = uv.x * 6.2831853 + position.x * 17. + position.z * 13.;
    float wave = sin(uHairTime * 2.6 + phase) * .65 + sin(uHairTime * 4.3 + phase * 1.7) * .35;
    vec3 gust = vec3(
      uHairWind.x * .0045 + wave * .0055,
      -abs(wave) * .0018,
      uHairWind.z * .0045 + cos(uHairTime * 2.1 + phase * 1.3) * .0045
    );
    float mag = length(gust);
    if (mag > .0105) gust *= .0105 / mag;
    transformed += gust * tip * uMotion;
  }
}
`;

const HAIR_FRAG_PARS = /* glsl */`
varying vec3 vHairTan;
varying vec2 vHairProg;
`;

// Dual-lobe pigment-tinted Kajiya-Kay anisotropic specular (anime angel-ring sheen),
// translucent backlit rim, and a smooth luminance shoulder (lum > 1.2 -> cap < 1.8).
const HAIR_FRAG_SHEEN = /* glsl */`
{
  vec3 T = normalize(vHairTan - normal * dot(vHairTan, normal));
  vec3 V = normalize(vViewPosition);
  vec3 L = normalize(vec3(-.42, .68, .58));
  vec3 lCol = vec3(.9, .86, .8);
  #if NUM_DIR_LIGHTS > 0
    L = directionalLights[0].direction;
    lCol = min(directionalLights[0].color, vec3(2.2));
  #endif
  float strandVar = sin(vHairProg.y * 37.7 + vHairProg.x * 6.2831853) * .5 + .5;
  float shift = (strandVar - .5) * .22;
  vec3 H = normalize(L + V);
  vec3 T1 = normalize(T + normal * (-.14 + shift));
  vec3 T2 = normalize(T + normal * (.22 + shift));
  float th1 = dot(T1, H), th2 = dot(T2, H);
  float sin1 = sqrt(max(0., 1. - th1 * th1));
  float sin2 = sqrt(max(0., 1. - th2 * th2));
  float spec1 = pow(sin1, 96.) * (.42 + .58 * strandVar);
  float spec2 = pow(sin2, 24.) * (.55 + .45 * strandVar);
  float wrap = smoothstep(-.25, .65, dot(normal, L));
  float bandMask = smoothstep(.04, .22, vHairProg.x) * (1. - smoothstep(.86, 1., vHairProg.x) * .35);
  vec3 pigmentTint = max(diffuseColor.rgb, vec3(.08)) * 1.45 + vec3(.08);
  vec3 kk = lCol * (vec3(.96, .95, .93) * spec1 * .34 + pigmentTint * spec2 * .52) * wrap * bandMask;
  // Translucent backlit rim scatter along sculpted hair tips.
  float fres = pow(1. - clamp(dot(normal, V), 0., 1.), 3.2);
  float backScatter = pow(clamp(dot(V, -L), 0., 1.), 2.5) * .65 + .35;
  vec3 transRim = (cmRimColor * .65 + lCol * .35) * pigmentTint * fres * backScatter * (.28 + .42 * vHairProg.x);
  reflectedLight.directSpecular += kk + transRim;
  // Soft luminance shoulder: compress outgoing hair radiance smoothly above 1.2 -> strictly < 1.8.
  vec3 hairTotal = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse
                 + reflectedLight.directSpecular + reflectedLight.indirectSpecular;
  float hairLum = dot(hairTotal, vec3(.2126, .7152, .0722));
  if (hairLum > 1.2) {
    float excess = hairLum - 1.2;
    float target = 1.2 + (excess * .58) / (excess + .58);
    float scale = target / hairLum;
    reflectedLight.directDiffuse *= scale;
    reflectedLight.indirectDiffuse *= scale;
    reflectedLight.directSpecular *= scale;
    reflectedLight.indirectSpecular *= scale;
  }
}
`;

function hairLocksMaterial(uniforms) {
  const material = withRim(new MeshStandardMaterial({ name: 'hair-locks', vertexColors: true, roughness: .50, metalness: 0 }));
  const prev = material.onBeforeCompile, prevKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    prev.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${HAIR_VERT_PARS}`)
      .replace('#include <begin_vertex>', HAIR_VERT_SWAY);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${HAIR_FRAG_PARS}`)
      .replace('#include <opaque_fragment>', `${HAIR_FRAG_SHEEN}\n#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `${prevKey()}|hair-kk2`;
  material.needsUpdate = true;
  return material;
}

export function fitSilhouetteHair(body, compact) {
  const rig = body.meshes.find(m => m.isSkinnedMesh && Object.hasOwn(styles, m.material?.name));
  const skull = body.sockets?.head;
  const i = rig?.skeleton?.bones.indexOf(skull);
  if (!skull || !(i >= 0) || body.silhouetteHair) return;
  const geometry = sculpt(styles[rig.material.name], compact);
  // Bind inverse, never the inverse of the currently animated pose. This
  // also works when the live inspection stage has already advanced a clip.
  const headFromBind = rig.skeleton.boneInverses[i].clone().multiply(rig.bindMatrix);
  geometry.applyMatrix4(headFromBind);
  // Rotate stored strand tangents into head-local space to match positions & normals.
  const tanRot = new Matrix3().getNormalMatrix(headFromBind);
  const aStrand = geometry.attributes.aStrand;
  const tv = new Vector3();
  for (let k = 0; k < aStrand.count; k++) {
    tv.set(aStrand.getX(k), aStrand.getY(k), aStrand.getZ(k)).applyMatrix3(tanRot).normalize();
    aStrand.setXYZ(k, tv.x, tv.y, tv.z);
  }
  aStrand.needsUpdate = true;
  const uniforms = {
    uHairTime: { value: 0 },
    uHairWind: { value: new Vector3() },
    uMotion: { value: 1 },
  };
  const material = hairLocksMaterial(uniforms);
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
  body.updateHair = (dt, wind, reducedMotion) => {
    if (reducedMotion) {
      uniforms.uMotion.value = 0;
      uniforms.uHairWind.value.set(0, 0, 0);
      return;
    }
    uniforms.uMotion.value = 1;
    if (Number.isFinite(dt) && dt > 0) uniforms.uHairTime.value += Math.min(.05, dt);
    const gust = Number.isFinite(wind?.gust) && !Number.isFinite(wind?.z) ? wind.gust : 0;
    const wx = Number.isFinite(wind?.x) ? Math.max(-1, Math.min(1, wind.x * .12)) : Math.max(-1, Math.min(1, gust));
    const wz = Number.isFinite(wind?.z) ? Math.max(-1, Math.min(1, wind.z * .12)) : 0;
    uniforms.uHairWind.value.set(wx, 0, wz);
  };
  skull.add(hair);
  body.meshes.push(hair);
  body.silhouetteHair = hair;
}
