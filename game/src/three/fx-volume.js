// Smoke, steam, mist, dust, flame, spray, sand and dark matter with a body. Each puff is a small ellipsoid of noise that
// the fragment shader walks through: the sun comes in from its own side and is used up on the way, the ground cuts it off
// where it stands, and it parts round the people in it. So it is pale above and dark below, which is what makes it
// readable on snow as well as at night, and it has no hard edge anywhere.
//
// One instanced draw of camera-facing squares for everything. high/ultra walk 7/9 steps with a light sample at each,
// medium 3, low looks once at the middle. No depth pass is asked for: ground and bodies are known in closed form.
// Nothing here glows through the bloom (threshold 1.9); only the heart of a flame comes near it.
import { Data3DTexture, InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, LinearFilter, Mesh, NormalBlending, RedFormat, RepeatWrapping, ShaderMaterial, Sphere, UnsignedByteType, Vector3, Vector4 } from 'three';

export const VOLUME_TIERS = Object.freeze({
  low: Object.freeze({ cap: 14, steps: 1, share: .4 }), medium: Object.freeze({ cap: 32, steps: 3, share: .7 }),
  high: Object.freeze({ cap: 64, steps: 7, share: 1 }), ultra: Object.freeze({ cap: 80, steps: 9, share: 1 }),
});
/**
 * What each stuff is. albedo (linear), thick: how soon light is used up in it, ragged: how much the noise eats, grain: size of its
 * curls, flat: height against width, rise m/s, out: how it starts (m/s away from the middle; negative gathers in), grow: end
 * size against start, life s, wind: how far it goes with it, fall m/s², heat: light of its own at birth, spin rad/s, lift: height it starts at.
 * fill: how full its middle is (1.7 a solid billow; under 1 torn wisps with holes through them), comb: how far its curls are drawn
 * out along its way. sheet: no volume at all but a thin thrown skin of liquid, bent along its own fall.
 */
export const STUFF = Object.freeze({
  flame: { albedo: [.07, .055, .05], thick: 9, ragged: 1.15, grain: .75, flat: 1.5, rise: 2.5, out: 1.1, grow: 2.1, life: .75, wind: .55, fall: -.6, heat: 1, spin: .8, lift: .35 },
  soot: { albedo: [.085, .075, .07], thick: 7, ragged: 1.6, grain: .75, flat: 1.05, rise: 1.7, out: .7, grow: 2.3, life: 1.35, wind: .8, fall: 0, heat: .12, spin: .5, lift: .6, fill: 1.35, comb: .35 },
  cold: { albedo: [.72, .86, .95], thick: 2.4, ragged: 2.3, grain: .9, flat: .4, rise: .05, out: 2.4, grow: 2.3, life: 1.5, wind: .25, fall: .25, heat: 0, spin: .15, lift: .15, fill: 0.95, comb: 0.65 },
  steam: { albedo: [.86, .87, .88], thick: 2.6, ragged: 2.3, grain: .8, flat: 1.25, rise: 2.9, out: .45, grow: 2.6, life: .95, wind: .9, fall: 0, heat: 0, spin: .9, lift: .3, fill: 1, comb: 0.6 },
  spray: { albedo: [.42, .73, .9], thick: 1, ragged: 1.75, grain: 1.5, flat: 1.1, rise: 4.2, out: 3.1, grow: 1.7, life: 0.55, wind: .35, fall: 9, heat: 0, spin: 0, lift: .2, sheet: 1 },
  dust: { albedo: [.42, .32, .21], thick: 3.6, ragged: 1.3, grain: .85, flat: .68, rise: .75, out: 2.6, grow: 2.3, life: 1.25, wind: .6, fall: .5, heat: 0, spin: .35, lift: .2 },
  sand: { albedo: [.66, .5, .27], thick: 5, ragged: 1.3, grain: 1.1, flat: .42, rise: .7, out: 1.3, grow: 2.2, life: 1.15, wind: 1.1, fall: .6, heat: 0, spin: 3.4, lift: .5 },
  gale: { albedo: [.7, .76, .74], thick: 2.6, ragged: 2.3, grain: 1, flat: .3, rise: 1.5, out: 1.2, grow: 2.2, life: .8, wind: 1, fall: 0, heat: 0, spin: 5.5, lift: .5, fill: 0.9, comb: 0.75 },
  miasma: { albedo: [.16, .25, .07], thick: 3.6, ragged: 1.25, grain: .8, flat: .6, rise: .35, out: 1, grow: 1.9, life: 1.9, wind: .35, fall: 0, heat: .05, spin: .25, lift: .3 },
  cloud: { albedo: [.16, .18, .24], thick: 7, ragged: 1, grain: .6, flat: .5, rise: .9, out: 1.7, grow: 1.8, life: .9, wind: .5, fall: 0, heat: .1, spin: .7, lift: 1 },
  dark: { albedo: [.022, .016, .034], thick: 5.5, ragged: 2, grain: 1.7, flat: .8, rise: .35, out: -1.9, grow: .55, life: .95, wind: .05, fall: 0, heat: .1, spin: 2.6, lift: .7 },
  gore: { albedo: [.2, .012, .016], thick: 1.6, ragged: 1.35, grain: 1.4, flat: .9, rise: 1.9, out: 2, grow: 1.8, life: 0.5, wind: .25, fall: 7, heat: 0, spin: 0, lift: .6, sheet: 1 },
  haze: { albedo: [.6, .56, .48], thick: 1.5, ragged: 2.2, grain: .9, flat: 1.7, rise: 1.6, out: .35, grow: 1.7, life: .8, wind: .4, fall: 0, heat: .16, spin: 1.4, lift: .5, fill: 0.95, comb: 0.5 },
});
/** The body of each school's blow: [stuff, share of the puffs, size]. Two of them where one alone would look like another school's. */
export const BODY = Object.freeze({
  fire: [['flame', .6, .85], ['soot', .4, 1]], frost: [['cold', 1, 1.15]], crystal: [['cold', .6, .9], ['dust', .4, .6]], storm: [['cloud', 1, .9]], water: [['spray', 1, .95]],
  earth: [['dust', 1, 1.15]], force: [['dust', 1, .9]], motion: [['gale', 1, .9]], wind: [['gale', 1, 1]], sound: [['gale', 1, .8]], nature: [['dust', .4, .8], ['haze', .6, .8]], poison: [['miasma', 1, 1.1]],
  light: [['haze', 1, .9]], shadow: [['dark', .7, 1], ['soot', .3, .9]], void: [['dark', 1, 1.15]], gravity: [['dark', .6, 1], ['dust', .4, .8]], cosmic: [['dark', .7, .9], ['haze', .3, .8]],
  blood: [['gore', 1, .8]], arcane: [['haze', .7, .9], ['dark', .3, .7]], time: [['sand', 1, .9]], tech: [['steam', 1, .85]],
});
export const bodyOf = (key) => BODY[key] ?? BODY.force;

/** 24 cubed of billows that repeat: rounded cells over smaller ones. 14 kB, made once. */
let noise = null;
export function volumeNoise() {
  if (noise) return noise;
  const N = 24, data = new Uint8Array(N * N * N), layers = [[3, .58], [6, .29], [12, .13]].map(([n, w], l) => {
    const at = new Float32Array(n * n * n * 3); let s = 97 + l * 31; for (let i = 0; i < at.length; i++) at[i] = (s = s * 16807 % 2147483647) / 2147483647; return { n, w, at };
  });
  for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, o++) {
    let v = 0;
    for (const { n, w, at } of layers) {
      const px = x / N * n, py = y / N * n, pz = z / N * n, ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz); let best = 9;
      for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const k = (((iz + c + n) % n) * n * n + ((iy + b + n) % n) * n + (ix + a + n) % n) * 3, dx = ix + a + at[k] - px, dy = iy + b + at[k + 1] - py, dz = iz + c + at[k + 2] - pz, d = dx * dx + dy * dy + dz * dz; if (d < best) best = d; }
      v += w * (1 - Math.min(1, Math.sqrt(best) / 1.05));
    }
    data[o] = Math.round(255 * Math.min(1, Math.max(0, v * 1.35)));
  }
  noise = new Data3DTexture(data, N, N, N); noise.format = RedFormat; noise.type = UnsignedByteType; noise.minFilter = noise.magFilter = LinearFilter; noise.wrapS = noise.wrapT = noise.wrapR = RepeatWrapping; noise.unpackAlignment = 1; noise.needsUpdate = true;
  return noise;
}

const VERTEX = /* glsl */`
  attribute vec4 iAt, iLook, iHot, iWay;   // centre, size | albedo, alpha | own light, age 0..1 | seed, flatness, raggedness, ground
  attribute vec3 iHow; attribute vec4 iGo;  // thickness, grain, fill | way it goes (unit), how far combed; over 1 a sheet
  varying vec3 vRay, vHow; varying vec4 vAt, vLook, vHot, vWay, vGo; varying vec2 vUv;
  void main() {
    vAt = iAt; vLook = iLook; vHot = iHot; vWay = iWay; vHow = iHow; vGo = iGo; vUv = position.xy;
    vec3 to = cameraPosition - iAt.xyz; float far = max(.001, length(to)), R = iAt.w * max(1., iWay.y);
    vec3 n = to / far, side = normalize(cross(vec3(0., 1., 0.), n) + vec3(1e-4, 0., 0.)), up = cross(n, side);
    vec3 at = iAt.xyz + (side * position.x + up * position.y) * R * 1.06;
    if (iGo.w > 1.) {   // along its throw, turned to the lens; seen end on it is as short as it would be
      vec3 along = iGo.xyz - n * dot(iGo.xyz, n); float seen = length(along); along = seen > .02 ? along / seen : up; vec3 wide = cross(n, along);
      vGo.xyz = vec3(wide.y, along.y, seen); at = iAt.xyz + (along * position.x * iGo.w * (.45 + .55 * seen) + wide * position.y * .8) * iAt.w;
    }
    vLook.a *= smoothstep(R * .35 + .7, R * .9 + 2.6, far);   // never a curtain before the lens
    vRay = at - cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.);
  }`;
const FRAGMENT = /* glsl */`
  precision highp sampler3D;
  uniform sampler3D uNoise; uniform vec3 uSun, uSunColor, uSky, uSoil; uniform vec4 uBody[3]; uniform float uClock;
  varying vec3 vRay, vHow; varying vec4 vAt, vLook, vHot, vWay, vGo; varying vec2 vUv;
  // p: the puff's own space, a ball of radius one.
  float body(vec3 p) {
    float r = length(p); if (r >= 1.) return 0.;
    vec3 q = (p - vGo.xyz * dot(p, vGo.xyz) * vGo.w) * vHow.y * .42 + vWay.x + vec3(0., -uClock * .11, 0.);
    float n = textureLod(uNoise, q, 0.).r;
    #if STEPS < 4
    // Few looks at it: the small curls have to be in each one, and the edge crisp, or it reads as a ball of wool.
    n = n * .62 + textureLod(uNoise, q * 2.6 + 3.1, 0.).r * .38;
    float d = (1. - r) * vHow.z - vWay.z * (1. - n) * (.95 + .7 * vHot.a) + .2; return smoothstep(.02, .42, d);
    #else
    float d = (1. - r) * vHow.z - vWay.z * (1. - n) * (.75 + .75 * vHot.a) + .16; return clamp(d * 2.1, 0., 1.);
    #endif
  }
  // Thrown liquid: a torn skin, deep where it is whole and white where it breaks, lit on the side that faces the sun.
  vec4 sheet() {
    float u = vUv.x, k = vHot.a, bend = (vGo.x + .35 * sin(vWay.x * 9.)) * 1.15 * (.5 + k), w = vUv.y * 1.5 + bend * u * u - bend * .3, room = mix(.16, 1., smoothstep(-1., .7, u));
    float lace = textureLod(uNoise, vec3(u * .17, w * .42, vWay.x), 0.).r, fine = textureLod(uNoise, vec3(u * .5 - k * .12, w * 1.15, vWay.x + .37), 0.).r, lit = textureLod(uNoise, vec3(u * .17 + .02, w * .42 + .05 * sign(vGo.x + .01), vWay.x), 0.).r;
    float d = lace * .62 + fine * .5 - .36 - .66 * k - .55 * pow(abs(w) / room, 2.) - .45 * smoothstep(.45, 1., abs(u)); if (d <= 0.) return vec4(0.);
    float edge = 1. - smoothstep(.03, .2, d), skin = smoothstep(0., .05, d) * mix(.58, .94, edge), high = clamp(.55 + (lace - lit) * 3., .15, 1.25);
    vec3 deep = pow(vLook.rgb, vec3(1.6)), tone = mix(deep, sqrt(vLook.rgb), edge * .85 + .1 * fine);
    float soil = smoothstep(-.05, .3, cameraPosition.y + vRay.y - vWay.w);
    return vec4(tone * (uSunColor * high * 1.25 + mix(uSoil, uSky, .5 + .5 * high)) + vHot.rgb * .12, skin * soil);
  }
  void main() {
    if (vGo.w > 1.) {
      vec4 c = sheet(); c.a *= vLook.a; if (c.a < .01) discard; gl_FragColor = vec4(min(c.rgb, vec3(1.75)), c.a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      return;
    }
    vec3 scale = vAt.w * vec3(1., vWay.y, 1.), rd = normalize(vRay), ro = (cameraPosition - vAt.xyz) / scale, dir = rd / scale;
    float a = dot(dir, dir), b = dot(ro, dir), h = b * b - a * (dot(ro, ro) - 1.); if (h <= 0.) discard;
    h = sqrt(h); float t0 = max(0., (-b - h) / a), t1 = (-b + h) / a;
    // The ground ends it: the path through it shortens to nothing there, so there is no seam.
    float ground = (vWay.w - vAt.y) / scale.y; if (dir.y < 0.) t1 = min(t1, (ground - ro.y) / dir.y); if (t1 <= t0) discard;
    float dt = (t1 - t0) / float(STEPS), len = dt, left = 1.;   // dir is scaled, so t is metres
    float jitter = STEPS > 1 ? fract(52.982919 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) : .5; jitter = mix(.5, jitter, STEPS < 4 ? 0. : .55);   // few steps and a jitter is sand
    vec3 light = vec3(0.), sun = normalize(uSun / scale * vAt.w);
    float cosine = dot(rd, uSun), ahead = .8 + .9 * pow(max(0., cosine), 6.);   // brighter round the edge against the sun
    for (int i = 0; i < STEPS; i++) {
      vec3 p = ro + dir * (t0 + (float(i) + jitter) * dt); float d = body(p) * (STEPS > 3 ? smoothstep(0., .3, p.y - ground) : smoothstep(-.1, .5, p.y - ground)); if (d <= .002) continue;   // it thins as it touches down
      #ifdef PART
      vec3 w = p * scale + vAt.xyz;   // it goes round people, not through them
      for (int k = 0; k < 3; k++) { vec4 o = uBody[k]; if (o.w <= 0.) continue; vec2 f = w.xz - o.xz; float y = clamp(w.y - o.y, 0., o.w); d *= smoothstep(.1, .85, length(vec3(f, w.y - o.y - y))); }
      #endif
      #if STEPS > 3
      float shade = exp(-(body(p + sun * .22) + body(p + sun * .55)) * vHow.x * vAt.w * .30);
      #else
      float shade = clamp(.5 + .62 * dot(p, sun), .12, 1.);
      #endif
      float high = clamp(.5 + p.y * .5, 0., 1.), cut = 1. - exp(-d * vHow.x * len);
      vec3 lit = vLook.rgb * (uSunColor * shade * ahead + mix(uSoil, uSky, high));
      // Its own light sits deep inside and goes out as it cools; what it lights is the underside of its own smoke.
      float heart = d * d * (1. - smoothstep(.1, 1., length(p) + vHot.a * .5));
      #if STEPS < 4
      // One look finds the middle full, so the fire in it would be a plain glowing ball: it shows through the folds instead.
      float fold = textureLod(uNoise, p * vec3(1., .6, 1.) * vHow.y * 1.5 + vWay.x * 1.7 + vec3(0., -uClock * .35, 0.), 0.).r; heart *= 1.5 * smoothstep(.42, .72, fold);
      #endif
      lit += vHot.rgb * (heart * 1.25 + .16 * d * (1. - high));
      light += left * cut * lit; left *= 1. - cut; if (left < .03) break;
    }
    float cover = 1. - left, alpha = cover * vLook.a; if (alpha < .006) discard;
    gl_FragColor = vec4(min(light / max(cover, 1e-3), vec3(1.75)), alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function volumeMaterial(steps = 7) {
  const m = new ShaderMaterial({
    name: 'FxVolume', defines: { STEPS: steps }, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, blending: NormalBlending,
    uniforms: { uNoise: { value: volumeNoise() }, uSun: { value: new Vector3(-.45, .8, -.35).normalize() }, uSunColor: { value: new Vector3(.5, .47, .42) }, uSky: { value: new Vector3(.3, .33, .38) }, uSoil: { value: new Vector3(.1, .1, .08) }, uClock: { value: 0 }, uBody: { value: [0, 1, 2].map(() => new Vector4()) } },
  });
  if (steps > 1) m.defines.PART = 1;
  return m;
}

const rand = (a, b) => a + Math.random() * (b - a), PI = Math.PI;
/** The pool. `name` is the quality tier's own name: ultra walks further than high. */
export function createVolumes(root, name = 'high') {
  const spec = VOLUME_TIERS[name] ?? VOLUME_TIERS.high, n = spec.cap, geometry = new InstancedBufferGeometry(), material = volumeMaterial(spec.steps);
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const attr = (k, size) => { const a = new InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(35048); geometry.setAttribute(k, a); return a; };
  const at = attr('iAt', 4), look = attr('iLook', 4), hot = attr('iHot', 4), way = attr('iWay', 4), how = attr('iHow', 3), go = attr('iGo', 4); geometry.instanceCount = 0; geometry.boundingSphere = new Sphere(new Vector3(), 1e6);
  const mesh = new Mesh(geometry, material); mesh.name = 'FxVolume'; mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 3; root.add(mesh);
  const puffs = Array.from({ length: n }, () => ({ live: false, rank: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, cx: 0, cz: 0, age: 0, life: 1, size: 1, ground: 0, seed: 0, alpha: 1, stuff: STUFF.soot, tint: null, glow: null, far: 0 }));
  const order = puffs.slice(), further = (a, b) => b.far - a.far, wind = { x: 0, z: 0 };
  let alive = 0, clock = 0;
  /** A free one, else the one with least left to live among those that matter no more than the newcomer. */
  function claim(rank) { let worst = null, left = Infinity; for (const p of puffs) { if (!p.live) return p; const l = p.life - p.age + p.rank * 10; if (p.rank <= rank && l < left) { left = l; worst = p; } } return worst; }
  function puff(stuff, x, y, z, vx, vy, vz, size, ground, glow, { life = 1, alpha = 1, rank = 1, tint = null, cx = x, cz = z } = {}) {
    const p = claim(rank); if (!p) return false; if (!p.live) alive++;
    p.live = true; p.rank = rank; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.cx = cx; p.cz = cz; p.age = 0; p.life = stuff.life * life; p.size = size; p.ground = ground; p.seed = Math.random() * 7; p.alpha = alpha; p.stuff = stuff; p.glow = glow; p.tint = tint; mesh.visible = true; return true;
  }
  return {
    mesh, spec, puff,
    get alive() { return alive; },
    /**
     * A blow's own air. key: school; glow: its light colour (linear); scale: size of the blow; count before the tier's share.
     * spread: metres round the middle it starts on; dir: where it is driven, if anywhere.
     */
    burst(key, glow, x, y, z, { scale = 1, count = 4, spread = .35, dir = null, rank = 1, alpha = 1, life = 1 } = {}) {
      const body = bodyOf(key), total = Math.max(1, Math.round(count * spec.share)), turn = Math.random() * PI * 2; let first = 0;
      for (const [name, part, big] of body) {
        const s = STUFF[name], own = (Math.max(total < 2 ? 0 : 1, Math.round(total * part)) || (first ? 0 : 1)) * (s.sheet ? 2 : 1); first = 1;   // skins are thin: two for a billow
        for (let i = 0; i < own; i++) {
          const a = turn + (i + rand(-.25, .25)) / own * PI * 2, pull = s.out < 0, r = pull ? 1.5 * scale + spread : spread * rand(.5, 1), cx = Math.sin(a), cz = Math.cos(a), drive = dir ? 2.2 * scale : 0, v = s.out * scale ** .5 * rand(.7, 1.25);
          puff(s, x + cx * r, y + s.lift * scale * rand(.6, 1.3), z + cz * r, cx * v + (dir?.x ?? 0) * drive, s.rise * scale ** .5 * rand(.75, 1.2), cz * v + (dir?.z ?? 0) * drive, rand(.42, .6) * big * scale, y, glow, { life: life * rand(.85, 1.2), alpha, rank, cx: x, cz: z });
        }
      }
    },
    /** sun, hemi: the scene's own lights. flow: wind in m/s. people: whoever stands in it, up to three. */
    update(dt, camera, { sun = null, hemi = null, flow = null, people = null, motion = 1, flash = 1 } = {}) {
      if (!alive) { if (mesh.visible) { mesh.visible = false; geometry.instanceCount = 0; } return; }
      clock += dt; const u = material.uniforms, eye = camera?.position; u.uClock.value = clock;
      if (sun?.position) { u.uSun.value.copy(sun.position); if (sun.target) u.uSun.value.sub(sun.target.position); u.uSun.value.y = Math.max(u.uSun.value.y, .15 * u.uSun.value.length()); u.uSun.value.normalize(); const k = sun.intensity / PI; u.uSunColor.value.set(sun.color.r * k, sun.color.g * k, sun.color.b * k); }
      // Half the light of the sky goes astray inside a cloud and comes out again: counted once, here.
      if (hemi?.color) { const k = hemi.intensity / PI * 1.15; u.uSky.value.set(hemi.color.r * k + .02, hemi.color.g * k + .024, hemi.color.b * k + .034); const g = hemi.groundColor ?? hemi.color, j = k * .7; u.uSoil.value.set(g.r * j + .008, g.g * j + .009, g.b * j + .013); }
      wind.x = (flow?.x ?? 0) * motion; wind.z = (flow?.z ?? 0) * motion;
      for (let i = 0; i < 3; i++) { const o = people?.[i], v = u.uBody.value[i]; if (o?.position) v.set(o.position.x, o.position.y, o.position.z, Math.min(2.6, o.body?.height ?? 1.8)); else v.w = 0; }
      alive = 0;
      for (const p of puffs) {
        if (!p.live) { p.far = -1; continue; }
        p.age += dt; if (p.age >= p.life) { p.live = false; p.glow = p.tint = null; p.far = -1; continue; }
        alive++; const s = p.stuff, hold = Math.exp(-2.1 * dt), blown = 1 - Math.exp(-1.6 * s.wind * dt);
        p.vx = p.vx * hold + (wind.x - p.vx) * blown * s.wind; p.vz = p.vz * hold + (wind.z - p.vz) * blown * s.wind; p.vy = p.vy * (s.fall > 3 ? 1 : Math.exp(-1.1 * dt)) - s.fall * dt;
        if (s.spin) { const a = s.spin * motion * dt, c = Math.cos(a), n = Math.sin(a), x = p.x - p.cx, z = p.z - p.cz; p.x = p.cx + x * c - z * n; p.z = p.cz + x * n + z * c; }
        p.x += p.vx * dt; p.y = Math.max(p.ground + .04, p.y + p.vy * dt); p.z += p.vz * dt; p.cx += wind.x * s.wind * dt * .5; p.cz += wind.z * s.wind * dt * .5;
        p.far = eye ? (p.x - eye.x) ** 2 + (p.y - eye.y) ** 2 + (p.z - eye.z) ** 2 : 0;
      }
      order.sort(further); let i = 0;
      for (const p of order) {
        if (!p.live) break; const s = p.stuff, k = p.age / p.life, o = i * 4, size = p.size * (1 + (s.grow - 1) * (1 - (1 - k) ** 2)), heat = s.heat * (1 - k) ** 1.7 * (s.heat > .5 ? 1.5 : 1) * (.45 + .55 * flash), g = p.glow, c = p.tint ?? s.albedo;
        at.array[o] = p.x; at.array[o + 1] = p.y; at.array[o + 2] = p.z; at.array[o + 3] = size;
        look.array[o] = c[0]; look.array[o + 1] = c[1]; look.array[o + 2] = c[2]; look.array[o + 3] = p.alpha * Math.min(1, k * 9 + .35) * (1 - Math.max(0, (k - .35) / .65) ** 1.5);
        hot.array[o] = (g?.[0] ?? 0) * heat; hot.array[o + 1] = (g?.[1] ?? 0) * heat; hot.array[o + 2] = (g?.[2] ?? 0) * heat; hot.array[o + 3] = k;
        way.array[o] = p.seed; way.array[o + 1] = s.flat; way.array[o + 2] = s.ragged; way.array[o + 3] = p.ground; how.array[i * 3] = s.thick * (1 - .45 * k); how.array[i * 3 + 1] = s.grain * Math.max(.7, size); how.array[i * 3 + 2] = s.fill ?? 1.7;
        const v = Math.hypot(p.vx, p.vy, p.vz) || 1; go.array[o] = p.vx / v; go.array[o + 1] = p.vy / v; go.array[o + 2] = p.vz / v; go.array[o + 3] = s.sheet ? 1.15 + Math.min(1.3, v * .17) : (s.comb ?? 0) * Math.min(1, v * .6 + .3); i++;
      }
      geometry.instanceCount = i; mesh.visible = i > 0;
      for (const a of [at, look, hot, way, how, go]) { a.clearUpdateRanges(); a.addUpdateRange(0, i * a.itemSize); a.needsUpdate = true; }
    },
    clear() { for (const p of puffs) { p.live = false; p.glow = p.tint = null; } alive = 0; mesh.visible = false; geometry.instanceCount = 0; },
    dispose() { mesh.removeFromParent(); geometry.dispose(); material.dispose(); },
  };
}
