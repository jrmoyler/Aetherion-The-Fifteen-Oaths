// What a foot throws up behind it: clods of the ground itself, tumbling and lit, and over dry sand or powder snow a thin
// veil that the wind takes. Two instanced draws from fixed pools; nothing is drawn while nobody runs.
import * as THREE from 'three';
import { guardEffects } from '../fight-clarity.js';

const POOL = { low: [40, 0], medium: [110, 14], high: [220, 30], ultra: [260, 36] };
let seed = 11; const rnd = () => { seed = Math.imul(seed ^ seed >>> 15, 1 | seed) + 0x6D2B79F5 | 0; return ((seed ^ seed >>> 14) >>> 0) / 4294967296; };
const light = { uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunLight: { value: new THREE.Color(1, 1, 1) }, uSky: { value: new THREE.Color(.5, .6, .7) }, uEarth: { value: new THREE.Color(.2, .2, .15) }, uNow: { value: 0 }, uWind: { value: new THREE.Vector2(1, 0) } };

/** A broken crumb: an icosahedron knocked out of true, flat on its faces. */
function crumb() {
  const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .72 + .5 * Math.abs(Math.sin(x * 5.1 + y * 3.7 + z * 7.9)); p.setXYZ(i, x * k, y * k * .7, z * k * 1.1); }
  g.computeVertexNormals(); return g;
}
const FLIGHT = `
  attribute vec4 from, thrown; attribute vec4 tint; uniform float uNow; uniform vec2 uWind;
  varying vec3 vTint; varying float vLeft;
  #include <fog_pars_vertex>
`;
function pool(shape, count, material) {
  const g = new THREE.InstancedBufferGeometry(); g.index = shape.index; for (const k in shape.attributes) g.setAttribute(k, shape.attributes[k]);
  for (const name of ['from', 'thrown', 'tint']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4); a.setUsage(THREE.DynamicDrawUsage); if (name === 'from') a.array.fill(-99); g.setAttribute(name, a); }
  g.instanceCount = count; const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; mesh.visible = false; mesh.castShadow = mesh.receiveShadow = false;
  let next = 0, until = 0;
  return { mesh, count, get next() { return next; },
    /** from: x y z born  thrown: velocity and size  tint: rgb and life */
    add(x, y, z, now, vx, vy, vz, size, r, gr, b, life) {
      const { from, thrown, tint } = g.attributes, i = next; next = (next + 1) % count;
      from.setXYZW(i, x, y, z, now); thrown.setXYZW(i, vx, vy, vz, size); tint.setXYZW(i, r, gr, b, life);
      for (const a of [from, thrown, tint]) { a.addUpdateRange(i * 4, 4); a.needsUpdate = true; } until = Math.max(until, now + life); mesh.visible = true;
    },
    rest(now) { if (mesh.visible && now > until) mesh.visible = false; }, clear() { g.attributes.from.array.fill(-99); g.attributes.from.needsUpdate = true; mesh.visible = false; until = 0; },
    dispose() { g.dispose(); material.dispose(); mesh.removeFromParent(); } };
}
/** How many clods one footfall throws: none at a stroll, more the faster, heavier and looser. */
export function clodsFor(speed, loose, weight = 1, tier = 'high') { const k = { low: .3, medium: .65 }[tier] ?? 1; return speed < 2.6 || loose <= 0 ? 0 : Math.min(14, Math.round((speed - 1.6) * .85 * loose * Math.sqrt(weight) * k)); }

export function createClods(ctx) {
  const tier = ctx.quality?.name ?? 'high', [solids, veils] = POOL[tier] ?? POOL.high, uniforms = (extra) => ({ ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...light, ...extra });
  const clods = pool(crumb(), solids, new THREE.ShaderMaterial({ name: 'ground clods', uniforms: uniforms(), fog: true,
    vertexShader: `${FLIGHT} varying vec3 vN;
      void main() {
        float t = uNow - from.w, life = tint.w, k = t / life; vTint = tint.rgb; vLeft = 1.;
        float size = thrown.w * step(0., t) * (1. - smoothstep(.75, 1., k));
        // Thrown, and then it lies where it fell.
        float land = (thrown.y + sqrt(thrown.y * thrown.y + 2. * 9.8 * .02)) / 9.8, s = min(t, land), spin = s * (9. + fract(from.w * 7.7 + thrown.x * 3.) * 14.) + thrown.z * 9.;
        vec3 at = from.xyz + vec3(thrown.x, thrown.y, thrown.z) * s - vec3(0., 4.9 * s * s, 0.);
        float c = cos(spin), n = sin(spin); mat3 a = mat3(c, n, 0., -n, c, 0., 0., 0., 1.), b = mat3(1., 0., 0., 0., c, n, 0., -n, c);
        vN = a * b * normal; vec3 p = a * b * position; p.x *= .7 + fract(thrown.x * 13.7) * .8; vec4 mvPosition = viewMatrix * vec4(at + p * size, 1.); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform vec3 uSun; uniform vec3 uSunLight, uSky, uEarth; varying vec3 vTint, vN; varying float vLeft;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        vec3 n = normalize(vN), lit = uSunLight * max(0., dot(n, uSun)) + mix(uEarth, uSky, n.y * .5 + .5); gl_FragColor = vec4(vTint * lit, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }` }));
  clods.mesh.name = 'Ground clods'; const group = new THREE.Group(); group.name = 'Foot dust'; group.add(clods.mesh);
  const quad = new THREE.PlaneGeometry(1, 1);
  const veil = veils ? pool(quad, veils, new THREE.ShaderMaterial({ name: 'ground veil', uniforms: uniforms(), fog: true, transparent: true, depthWrite: false,
    vertexShader: `${FLIGHT} varying vec3 vAt;
      void main() {
        float t = uNow - from.w, life = tint.w, k = clamp(t / life, 0., 1.); vTint = tint.rgb; vAt = vec3(position.xy, from.w * 3.1 + thrown.x);
        vLeft = step(0., t) * step(t, life) * smoothstep(0., .12, k) * (1. - k) * (1. - k);
        // It slows at once and the wind has it; it spreads wide and stays low.
        float s = (1. - exp(-t * 3.)) / 3.; vec3 at = from.xyz + thrown.xyz * s + vec3(uWind.x, 0., uWind.y) * t * k * .5; float size = thrown.w * (.5 + 1.1 * sqrt(k));
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vec3 p = at + right * position.x * size * 1.7 + vec3(0., (position.y + .42) * size * .75, 0.);
        vec4 mvPosition = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform vec3 uSunLight, uSky; varying vec3 vTint, vAt; varying float vLeft;
      #include <common>
      #include <fog_pars_fragment>
      float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
      void main() {
        // Streaks of grain with gaps in them, not a ball of wool: it tears as it thins.
        vec2 q = vAt.xy * 2.; float streak = n(vec2(q.x * 2.2 + q.y * 1.4, q.y * 4.6) + vAt.z * 17.) * .65 + n(q * vec2(7., 11.) + vAt.z * 5.) * .35;
        float body = max(0., 1. - dot(q * vec2(1., 1.05), q)), a = smoothstep(.28, .8, streak * .8 + body * .5 - (1. - vLeft) * .25) * body * vLeft * .5;
        if (a < .012) discard; gl_FragColor = vec4(vTint * (uSunLight * .8 + uSky), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }` })) : null;
  if (veil) { veil.mesh.name = 'Ground veil'; veil.mesh.renderOrder = 3; group.add(veil.mesh); }
  ctx.scene.add(guardEffects(group)); let now = 0, thrown = 0;
  return {
    group, get thrown() { return thrown; },
    /** One footfall: (way) the yaw it travels along; what it throws goes back from there. look: groundUnder(). */
    kick(x, y, z, way, speed, look, loose, { weight = 1, calm = false, spread = .5 } = {}) {
      let n = clodsFor(speed, loose, weight, tier); if (calm) n = Math.ceil(n * .4); thrown += n; const c = look.colour, wet = look.wet, snow = look.kind === 'snow', big = Math.sqrt(weight);
      // Damp ground holds together in lumps and is darker; dry sand and powder fly fine.
      const grain = look.kind === 'mud' ? .015 : snow ? .02 : look.kind === 'sand' ? .009 : .013, deep = (1 - .22 * wet) * (snow ? 1 : .86);
      for (let i = 0; i < n; i++) {
        const a = way + Math.PI + (rnd() - .5) * 2 * spread, out = Math.min(3.4, speed * .3) * (.3 + rnd() * .9), up = (.7 + rnd() * 1.5 + speed * .07) * (.8 + .2 * big), shade = deep * (.78 + rnd() * .4);
        clods.add(x + (rnd() - .5) * .14 * big, y + .03, z + (rnd() - .5) * .14 * big, now - rnd() * .03, Math.sin(a) * out, up, Math.cos(a) * out, grain * (.45 + rnd() * rnd() * 2.1) * big, c.r * shade, c.g * shade, c.b * shade, .55 + rnd() * .5);
      }
      if (!veil || calm || wet > .35 || speed < 3.6 || !(look.kind === 'sand' || snow || look.kind === 'soil') || look.kind === 'soil' && rnd() < .5) return n;
      veil.add(x, y + .03, z, now, -Math.sin(way) * speed * .22, .25 + rnd() * .3, -Math.cos(way) * speed * .22, (.3 + speed * .035 + rnd() * .15) * big, c.r, c.g, c.b, .7 + rnd() * .5); return n;
    },
    update(dt, wind) {
      now += dt; light.uNow.value = now; clods.rest(now); veil?.rest(now); if (!clods.mesh.visible && !veil?.mesh.visible) return;
      const { sun, hemi } = ctx.render ?? {}, open = 1.2 + (ctx.scene.environmentIntensity ?? 0) * .9; // the sky's own light, which ground gets from the environment map if (wind) light.uWind.value.set(wind.x, wind.z);
      if (sun) { light.uSun.value.copy(sun.position).sub(sun.target?.position ?? _o).normalize(); light.uSunLight.value.copy(sun.color).multiplyScalar(sun.intensity / Math.PI); }
      if (hemi) { light.uSky.value.copy(hemi.color).multiplyScalar(hemi.intensity / Math.PI * open); light.uEarth.value.copy(hemi.groundColor).multiplyScalar(hemi.intensity / Math.PI * open); }
    },
    clear() { clods.clear(); veil?.clear(); },
    dispose() { clods.dispose(); veil?.dispose(); quad.dispose(); group.removeFromParent(); },
  };
}
const _o = new THREE.Vector3();
