import { guardEffects } from './fight-clarity.js';
import { combatFloor } from '../combat/surface.js';
import { PALE } from './fx-forms.js';
import {
  AdditiveBlending, BufferGeometry, Color, DoubleSide, DynamicDrawUsage,
  Float32BufferAttribute, LineBasicMaterial, LineSegments, Mesh, PlaneGeometry,
  ShaderMaterial, Vector3,
} from 'three';

// A single camera-facing strip stretches only across distance already travelled.
export function projectileWake(origin, target, style, travel) {
  const direction = new Vector3().subVectors(target, origin);
  const distance = direction.length();
  direction.normalize();
  const material = new ShaderMaterial({
    uniforms: {
      direction: { value: direction }, lengthTravelled: { value: 0 },
      tint: { value: new Color(style.color) }, core: { value: new Color(style.core) },
    },
    vertexShader: `
      uniform vec3 direction;
      uniform float lengthTravelled;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        float tail = 1.0 - uv.x;
        vec4 center = modelViewMatrix * vec4(-direction * tail * lengthTravelled, 1.0);
        vec3 axis = mat3(modelViewMatrix) * direction;
        vec3 side = cross(axis, normalize(-center.xyz + vec3(0.0, 0.0, 0.0001)));
        side /= max(length(side), 0.001);
        center.xyz += side * position.y * (0.035 + 0.25 * uv.x);
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: `
      uniform vec3 tint;
      uniform vec3 core;
      varying vec2 vUv;
      void main() {
        float band = max(0.0, 1.0 - abs(vUv.y * 2.0 - 1.0));
        float heat = band * band;
        gl_FragColor = vec4(mix(tint, core, heat * vUv.x), heat * smoothstep(0.0, 0.45, vUv.x));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: DoubleSide, transparent: true, depthWrite: false, blending: AdditiveBlending,
  });
  const mesh = new Mesh(new PlaneGeometry(1, 1, 8, 2), material);
  mesh.name = 'ProjectileWake';
  mesh.position.y = 1.15;
  mesh.frustumCulled = false;
  mesh.visible = false;
  return { mesh, update(phase) {
    const head = Math.min(phase / travel, 1);
    const tail = Math.min(Math.max(phase - 0.09, 0) / travel, 1);
    const length = Math.min(3, distance * (head - tail));
    material.uniforms.lengthTravelled.value = length;
    mesh.visible = length > 0.001;
  } };
}

// Finite ballistic streaks share a draw call. Their tail is an earlier sample of
// the same trajectory, so direction and length follow gravity as sparks fall.
export function impactSpray(style, radius, density) {
  const count = Math.max(4, Math.round(18 * density));
  const position = new Float32BufferAttribute(new Float32Array(count * 6), 3).setUsage(DynamicDrawUsage);
  const colors = [], velocities = [];
  const core = new Color(style.core), rim = new Color(style.color);
  for (let i = 0; i < count; i++) {
    const angle = i * 2.399963, seed = (i * 0.618034 + 0.23) % 1;
    const lateral = radius * (1.2 + 2.3 * seed);
    velocities.push(new Vector3(Math.sin(angle) * lateral, 1.5 + 3.4 * (1 - seed), Math.cos(angle) * lateral));
    colors.push(core.r, core.g, core.b, rim.r * .22, rim.g * .22, rim.b * .22);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', position);
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  const material = new LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending });
  const mesh = new LineSegments(geometry, material);
  mesh.name = 'ImpactSpray';
  mesh.frustumCulled = false;
  function place(index, v, t) {
    position.setXYZ(index, v.x * t, Math.max(.035, .18 + v.y * t - 6 * t * t), v.z * t);
  }
  return { mesh, update(phase) {
    mesh.visible = phase > 0 && phase < .5;
    if (!mesh.visible) return;
    for (let i = 0; i < count; i++) {
      place(i * 2, velocities[i], phase);
      place(i * 2 + 1, velocities[i], Math.max(0, phase - .038));
    }
    position.needsUpdate = true;
    material.opacity = (1 - phase / .5) ** 1.3;
  } };
}

export function groundNormal(world, point) {
  const normal = new Vector3(0, 1, 0);
  if (!world?.heightAt) return normal;
  const { x, z } = point, h = .35;
  const dx = world.heightAt(x - h, z) - world.heightAt(x + h, z);
  const dz = world.heightAt(x, z - h) - world.heightAt(x, z + h);
  return Number.isFinite(dx) && Number.isFinite(dz) ? normal.set(dx, 2 * h, dz).normalize() : normal;
}

// Walk the perimeter once at cast start. Matching the local terrain keeps both
// sides of a wide target marker legible on a hillside without per-frame samples.
export function zoneWindup(scene, world, target, radius, accent) {
  const segments = 64, vertices = [], fractions = [], across = [], indices = [];
  const ground = combatFloor(world, target.x, target.z, target.y);
  const conform = Number.isFinite(ground) && Math.abs(ground - target.y) < 1;
  for (let i = 0; i <= segments; i++) {
    const fraction = i / segments, angle = fraction * Math.PI * 2;
    for (const r of [Math.max(0, radius - Math.max(.115, radius * .041)), radius]) {
      const x = Math.sin(angle) * r, z = Math.cos(angle) * r;
      const h = conform ? combatFloor(world, target.x + x, target.z + z, target.y) : target.y;
      vertices.push(x, (Number.isFinite(h) ? h - target.y : 0) + .075, z);
      fractions.push(fraction); across.push(r === radius ? 1 : 0);
    }
    if (i < segments) { const a = i * 2; indices.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('across', new Float32BufferAttribute(across, 1));
  geometry.setAttribute('arcFraction', new Float32BufferAttribute(fractions, 1));
  geometry.setIndex(indices);
  const material = new ShaderMaterial({
    uniforms: { uPale: PALE, progress: { value: 0 }, tint: { value: new Color(accent ?? '#e9c584') } },
    vertexShader: `
      attribute float arcFraction, across;
      varying float vArc, vBand;
      void main() {
        vArc = arcFraction; vBand = across;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying float vArc, vBand;
      uniform float progress, uPale;
      uniform vec3 tint;
      void main() {
        float charged = 1.0 - smoothstep(progress - .012, progress, vArc);
        float ink = smoothstep(.7, .9, vBand);
        float tick = 1. - smoothstep(.035,.07,abs(fract(vArc * 16. + .5) - .5));
        vec3 hue = mix(tint, vec3(1.), .32 * charged + .45 * tick);
        hue = mix(hue, tint * tint * .3, uPale); // white on snow says nothing: there the line is deep
        gl_FragColor = vec4(mix(hue, vec3(.015,.018,.036), ink), .53 + .4 * charged);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true,
  });
  const mesh = new Mesh(geometry, material);
  mesh.renderOrder = 3;
  mesh.name = 'ZoneWindup';
  mesh.position.copy(target);
  scene.add(guardEffects(mesh));
  return {
    update(progress) { material.uniforms.progress.value = progress; },
    releaseBindings() { geometry.dispose(); material.dispose(); },
    dispose() { mesh.removeFromParent(); this.releaseBindings(); },
  };
}

// Spell corridors use the server's full sweep length and half-width. Sample three
// rails once, including the middle of the path so ridges don't bury the chevrons.
// The wave continues across the terrain after release, even on a steep incline.
export function lineWindup(scene, world, origin, direction, length, radius, accent) {
  const segments = Math.min(64, Math.max(8, Math.ceil(length / .55)));
  const vertices = [], uv = [], index = [];
  const ground = combatFloor(world, origin.x, origin.z, origin.y);
  const conform = Number.isFinite(ground) && ground >= origin.y - 1;
  for (let i = 0; i <= segments; i++) {
    const f = i / segments;
    for (let rail = -1; rail <= 1; rail++) {
      const x = direction.x * length * f + direction.z * radius * rail;
      const z = direction.z * length * f - direction.x * radius * rail;
      const h = conform ? combatFloor(world, origin.x + x, origin.z + z, origin.y) : origin.y;
      vertices.push(x, (Number.isFinite(h) ? h - origin.y : 0) + .085, z);
      uv.push(rail, f);
      if (i < segments && rail < 1) {
        const a = i * 3 + rail + 1;
        index.push(a, a + 1, a + 4, a, a + 4, a + 3);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  const material = new ShaderMaterial({
    uniforms: {
      uPale: PALE, tint: { value: new Color(accent ?? '#e9c584') },
      progress: { value: 0 }, front: { value: -1 }, metres: { value: length },
    },
    vertexShader: `
      varying vec2 path;
      void main() {
        path = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 tint;
      uniform float progress, front, metres, uPale;
      varying vec2 path;
      void main() {
        float x = abs(path.x), z = path.y;
        float edge = smoothstep(.81,.93,x);
        float ink = smoothstep(.92,.97,x);
        float d = abs(fract((z * metres + x * .56) / 2.1 - progress + .5) - .5);
        float arrow = (1. - smoothstep(.018,.064,d)) * (1. - smoothstep(.42,.56,x));
        // The wave gathers over the first steps, so it never lies as a white slab under the caster.
        float wave = front < 0. ? 0. : (1. - smoothstep(.08,1.55,abs(front-z) * metres)) * smoothstep(.4,3.2,z * metres);
        float alpha = .09 + edge * .62 + arrow * .62 + wave * .5;
        if (front >= 0.) alpha *= wave;
        vec3 hue = mix(tint, vec3(1.), .3 * arrow + .28 * wave);
        hue = mix(hue, tint * tint * .3, uPale); alpha *= 1. + .35 * uPale;
        gl_FragColor = vec4(mix(hue, vec3(.015,.018,.036), ink), min(1.,alpha));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'LineWindup';
  mesh.position.copy(origin);
  mesh.renderOrder = 3;
  scene.add(guardEffects(mesh));
  return {
    update(progress, front = -1) {
      material.uniforms.progress.value = progress;
      material.uniforms.front.value = front;
    },
    releaseBindings() { geometry.dispose(); material.dispose(); },
    dispose() { mesh.removeFromParent(); this.releaseBindings(); },
  };
}
