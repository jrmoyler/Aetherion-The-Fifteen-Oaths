// Living fire for camps and foundries: tongues of flame (fx-flames.js), a soft column of smoke, sparks thrown when wood or
// stone is struck, and a small fixed pool of lights so that lighting a fire never forces the world's shaders to rebuild.
import * as THREE from 'three';
import { flameRing } from '../fx-flames.js';
import { createFarLights, flicker } from '../farLights.js';
import { seeded } from './kit.js';

export function createSmoke({ count = 14, color = '#8d8a88', rise = 5.5, seed = 3 } = {}) {
  const rnd = seeded(seed), g = new THREE.BufferGeometry(), a = new Float32Array(count * 4), p = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) a.set([i / count, rnd(), rnd(), rnd()], i * 4);
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seat', new THREE.BufferAttribute(a, 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, rise / 2, 0), rise);
  const uniforms = { uTime: { value: 0 }, uRise: { value: rise }, uTint: { value: new THREE.Color(color) }, uScale: { value: 600 }, uShow: { value: 1 } };
  const material = new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 seat; uniform float uTime, uRise, uScale, uShow; varying float vA; varying float vTurn;
      void main() { float t = fract(seat.x + uTime * (.085 + seat.y * .02)); float a = seat.z * 6.28 + t * 2.; vec3 p = vec3(cos(a) * (.05 + t * .5) + t * t * 1.3, t * uRise, sin(a) * (.05 + t * .45) + t * t * .5);
        vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = min(220., uScale * (.22 + t * 1.15) / -m.z); vA = uShow * smoothstep(0., .14, t) * (1. - smoothstep(.45, 1., t)) * smoothstep(.6, 2.2, -m.z); vTurn = seat.w * 6.28 + uTime * .25; }`,
    fragmentShader: `uniform vec3 uTint; varying float vA; varying float vTurn;
      void main() { vec2 q = gl_PointCoord - .5; float c = cos(vTurn), s = sin(vTurn); q = mat2(c, -s, s, c) * q; float d = length(q * vec2(1., 1.18)); float lobe = .5 + .5 * sin(atan(q.y, q.x) * 3. + vTurn); float a = vA * .23 * (1. - smoothstep(.12 + .1 * lobe, .5, d)); if (a < .004) discard; gl_FragColor = vec4(uTint, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
  const points = new THREE.Points(g, material); points.name = 'OpenWorld:smoke'; points.renderOrder = 3;
  return { points, uniforms, dispose() { points.removeFromParent(); g.dispose(); material.dispose(); } };
}

/** One burning place. `at` is its world position; heat a colour. */
export function createHearth(parent, { at, heat = '#ff8a30', size = 1, flue = null, reduced = false, seed = 5, low = false }) {
  const hot = new THREE.Color(heat), deep = hot.clone().multiplyScalar(.55), white = hot.clone().lerp(new THREE.Color('#fff3cf'), .72);
  const colors = heat === '#ff8a30' ? undefined : [`#${deep.getHexString()}`, `#${hot.getHexString()}`, `#${white.getHexString()}`];
  const make = (count, height, s) => flameRing({ count, height: height * size, seed: s, reduced, ...(colors && { colors }) });
  const rings = [make(low ? 14 : 20, .72, seed), make(low ? 6 : 9, 1.05, seed + 3)];
  // The ring was drawn for battlefields: narrow its tongues to a hearth.
  for (const r of rings) { const seat = r.mesh.geometry.attributes.seat; for (let i = 0; i < seat.count; i++) seat.setW(i, seat.getW(i) * .5 * size); r.mesh.position.set(...at); r.mesh.renderOrder = 2; parent.add(r.mesh); }
  const smoke = createSmoke({ count: low ? 9 : 14, seed, rise: flue ? 7 : 5.5 }); smoke.points.position.set(...(flue ?? [at[0], at[1] + .7 * size, at[2]])); parent.add(smoke.points);
  let age = 2 + seed % 5, flare = 0;
  return {
    at: new THREE.Vector3(...at).add(new THREE.Vector3(0, .55 * size, 0)), color: hot,
    stoke() { flare = 1; },
    update(dt, time, height) {
      age += dt; flare = Math.max(0, flare - dt * .4);
      rings[0].burn({ age, burn: 1, radius: (.23 + flare * .1) * size, sweep: 0 }); rings[1].burn({ age, burn: 1, radius: (.09 + flare * .05) * size, sweep: 0 });
      smoke.uniforms.uTime.value = reduced ? time * .3 : time; smoke.uniforms.uScale.value = height;
      return flare + (reduced ? 1 : flicker(time, seed));
    },
    dispose() { for (const r of rings) r.dispose(); smoke.dispose(); },
  };
}

/**
 * Lights exist from the start and move to the nearest fires. By night a fire owns its ground: its light carries half as far
 * again and the bodies round it are lit from a point that will not stand still. Fires too far for a light are still seen.
 */
export function createFireLights(scene, count) {
  const lights = Array.from({ length: count }, () => { const l = new THREE.PointLight('#ff8a3c', 0, 15, 1.7); l.name = 'OpenWorld:firelight'; scene.add(l); return l; });
  const far = createFarLights({ near: 22, name: 'OpenWorld:fires from afar' }); scene.add(far.points); let time = 0, known = '';
  return {
    /** `near`: every burning place, nearest first. */
    update(near, { dt = 0, night = 0, calm = false } = {}) {
      time += dt;
      lights.forEach((l, i) => {
        const f = near[i]; if (!f || f.d > 90) { l.intensity = 0; return; }
        l.position.copy(f.at); if (!calm && !f.still) { const s = f.at.x; l.position.x += .09 * Math.sin(time * 6.1 + s); l.position.z += .09 * Math.sin(time * 7.7 + s * 2); l.position.y += .06 * Math.sin(time * 11 + s); }
        l.color.copy(f.color); l.distance = 15 + 9 * night; l.intensity = f.power * (f.still ? 1 : 1 + .7 * night);
      });
      let key = ''; for (const f of near) key += f.id; if (key !== known) { known = key; far.set(near.map((f) => ({ x: f.at.x, y: f.at.y, z: f.at.z, color: f.color }))); }
      far.update(dt, night, calm);
    },
    dispose() { far.dispose(); for (const l of lights) { l.removeFromParent(); l.dispose(); } },
  };
}

/** Splinters and stone dust from a blow. */
export function createChips(scene, count = 56) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(.05, .022, .035), new THREE.MeshStandardMaterial({ roughness: .9 }), count); mesh.name = 'OpenWorld:chips'; mesh.frustumCulled = false; mesh.visible = false; mesh.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(mesh);
  const bits = Array.from({ length: count }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: 0, size: 1, floor: 0 })), rnd = seeded(77), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), c = new THREE.Color(); let next = 0;
  return {
    burst(at, color, n = 16) {
      for (let i = 0; i < n; i++) { const k = next++ % count, b = bits[k], a = rnd() * Math.PI * 2, u = .8 + rnd() * 1.6; b.life = .7 + rnd() * .5; b.p.set(at.x + (rnd() - .5) * .3, at.y + .25 + rnd() * .3, at.z + (rnd() - .5) * .3); b.v.set(Math.cos(a) * u, 1.6 + rnd() * 2.2, Math.sin(a) * u); b.r.set(rnd() * 6, rnd() * 6, 0); b.w = (rnd() - .5) * 18; b.size = .5 + rnd(); b.floor = at.y; mesh.setColorAt(k, c.set(color).multiplyScalar(.7 + rnd() * .5)); }
      mesh.instanceColor.needsUpdate = true; mesh.visible = true;
    },
    update(dt) {
      if (!mesh.visible) return; let any = false;
      bits.forEach((b, i) => { if (b.life > 0) { any = true; b.life -= dt; b.v.y -= 9.8 * dt; b.p.addScaledVector(b.v, dt); b.r.x += b.w * dt; if (b.p.y < b.floor + .02) { b.p.y = b.floor + .02; b.v.set(b.v.x * .4, 0, b.v.z * .4); b.w = 0; } } mesh.setMatrixAt(i, m.compose(b.p, q.setFromEuler(b.r), s.setScalar(b.life > 0 ? b.size * Math.min(1, b.life * 4) : 0))); });
      mesh.instanceMatrix.needsUpdate = true; mesh.visible = any;
    },
    dispose() { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose(); },
  };
}
