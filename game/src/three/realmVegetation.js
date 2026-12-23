import * as THREE from 'three';
import { windAt } from '../../../shared/environment.js';
import { LEADERS, PLANTS } from './vegetation.generated.js';

// Complement the Biome Triad recipes with stands of field crops and wild plants.
// These species use the same cell culling, instance colour and range fade as grass.
export const UNDERSTORY = Object.freeze({
  forest: 'nettle', meadow: 'cornflower', marsh: 'yellowIris', glacial: 'dryStems',
  alpine: 'chamomile', highland: 'hay', coast: 'chamomile', cliffs: 'cornflower',
  canyon: 'rye', badlands: 'dryStems', plateau: 'barley', volcanic: 'dryStems',
  crimson: 'poppy', terraces: 'flax', industrial: 'nettle',
});

const decode = data => Uint8Array.from(atob(data), ch => ch.charCodeAt(0));

export function plantGeometry(name) {
  const [data, triangles] = PLANTS[name];
  const vertices = new DataView(decode(data).buffer);
  const length = vertices.byteLength / 4;
  const position = new Float32Array(length), normal = new Int8Array(length), color = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    position[i] = vertices.getInt16(4 * i, true) / 1000;
    normal[i] = vertices.getInt8(4 * i + 2);
    color[i] = (vertices.getUint8(4 * i + 3) / 255) ** 2;
  }
  // Lower leaves are baked almost black; daylight passing through a living leaf keeps them green. Lift them without
  // changing their hue. Stems and leaves are a pale blue-green in the source: pull those toward leaf green too.
  for (let i = 0; i < length; i += 3) {
    const [r, g, b] = color.subarray(i, i + 3), lift = Math.min(6, Math.max(1, .11 / Math.max(.004, r, g, b))), stem = g >= r && g >= b ? 1 : 0;
    color[i] = Math.min(1, r * lift * (stem ? .8 : 1) + .012); color[i + 1] = Math.min(1, g * lift * (stem ? .9 : 1) + .02); color[i + 2] = Math.min(1, b * lift * (stem ? .5 : 1) + .006);
  }
  // A leaf is lit from above whichever way its triangle was wound.
  for (let i = 0; i < length; i += 3) if (normal[i + 1] < 0) for (let k = 0; k < 3; k++) normal[i + k] = Math.min(127, -normal[i + k]);
  const geometry = new THREE.BufferGeometry();
  geometry.name = 'WeedsJS ' + name;
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3, true));
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geometry.setIndex(new THREE.BufferAttribute(decode(triangles), 1));
  return geometry;
}

// Use the nearest growth habit for species outside the measured set.
function habit(key) {
  if (/willow|palm|coconut/i.test(key)) return 'willow';
  if (/birch|poplar|larch|spruce|fir/i.test(key)) return 'birch';
  if (/apple|blossom|bush|shrub|dwarf|fever/i.test(key)) return 'maple';
  return 'oak';
}

export function leaderOffset(profile, seconds) {
  const samples = LEADERS[profile];
  const frame = (seconds * 10) % samples.length;
  const i = Math.floor(frame);
  return THREE.MathUtils.lerp(samples[i], samples[(i + 1) % samples.length], frame - i) * 1e-6;
}

export function vegetationMotion(wind) {
  const velocity = {};
  const walker = { value: new THREE.Vector3(1e6, 1e6, 1e6) };
  const profiles = Object.keys(LEADERS);
  const bend = {};
  for (const key of [...profiles, 'grass']) bend[key] = { value: new THREE.Vector2() };

  // Sample the field once at the centre of the active detail cells. A travelling
  // ripple on the GPU breaks up the response without ticking individual trees.
  function update(target, reduced) {
    const t = wind.time.value;
    windAt(target?.x ?? 0, target?.z ?? 0, t, velocity); wind.now = velocity;
    const gain = reduced ? 0 : .25;
    // Vary time between gusts and stagger the growth habits slightly.
    let pulse = t + .9 * Math.sin(.47 * t) + .43 * Math.sin(.83 * t);
    for (const key of profiles) {
      const deflection = leaderOffset(key, pulse);
      pulse += .095;
      bend[key].value.set(velocity.x, velocity.z).multiplyScalar(deflection * gain);
    }
    bend.grass.value.set(velocity.x, velocity.z).multiplyScalar(gain * .13);
    if (target && !reduced) walker.value.set(target.x, target.y ?? 0, target.z);
    else walker.value.setScalar(1e6);
  }

  function sway(material, key, height, kind) {
    const grass = kind === 'grass';
    const flex = bend[grass ? 'grass' : habit(key)];
    material.customProgramCacheKey = () => 'vegetation-' + kind;
    material.onBeforeCompile = shader => {
      shader.uniforms.windTime = wind.time;
      shader.uniforms.plantBend = flex;
      shader.uniforms.inverseHeight = { value: 1 / height };
      shader.uniforms.walkerPosition = walker;
      if (grass) shader.uniforms.coverRange = wind.coverRange ?? { value: 1e6 };
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
        uniform float windTime, inverseHeight, coverRange;
        uniform vec2 plantBend;
        uniform vec3 walkerPosition;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        vec2 anchorXZ = instanceMatrix[3].xz;
        float phase = windTime * 2.3 - dot(anchorXZ, vec2(.23, .12));
        float reach = clamp(position.y * inverseHeight, 0., 1.);
        float gain = .9 + .35 * sin(phase);
        ${kind === 'leaf' ? 'gain += .35 * sin(phase * 3. + dot(position, vec3(2., 3., 2.)));' : ''}
        vec2 drift = plantBend * gain * reach;
        ${grass ? `vec2 away = anchorXZ - walkerPosition.xz;
        float proximity = 1. - smoothstep(.12, 1.2, length(away));
        proximity *= 1. - smoothstep(.8, 1.8, abs(walkerPosition.y - instanceMatrix[3].y));
        drift += away * (2.1 * proximity * reach);
        transformed.y *= 1. - .47 * proximity * reach;` : ''}
        // Convert world-space sway back to the plant's rotated local frame.
        // XZ scales match, even on the non-uniformly scaled distant cards.
        mat2 axes = mat2(instanceMatrix[0].xz, instanceMatrix[2].xz);
        transformed.xz += (drift * axes) * (instanceMatrix[1].y * max(position.y, 0.) / dot(axes[0], axes[0]));
        ${grass ? `// Fade individual tufts into the ground before cell eviction.
        // Zero-area triangles avoid shading discarded fragments.
        float roll = fract(sin(dot(anchorXZ, vec2(12.9898, 78.233))) * 43758.5453);
        float cutoff = coverRange * mix(.75, 1., roll);
        transformed *= 1. - smoothstep(.82 * cutoff, cutoff, distance(anchorXZ, cameraPosition.xz));` : ''}
        #endif`);
      if (grass) shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
    };
    return material;
  }
  return { update, sway };
}
