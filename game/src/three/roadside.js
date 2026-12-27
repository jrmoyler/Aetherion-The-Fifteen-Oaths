// What keeps a road company between two cities: worn kerbstones along both edges and, every fifty paces, a waystone with a
// lantern. By day they draw the line of the road over bare country; at dusk the lanterns light, and a string of small
// lights in the colour of the city ahead shows the way. Two or three draw calls, placed the same for everybody.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { OATH_BY_ID, ROUTES, regionAt } from '@shared/oaths.js';
import { heightAt, sampleTerrain, waterLevelAt } from '@shared/terrain.js';
import { cultivated } from '@shared/estates.js';

const EDGE = 5.3, KERB = 2.15, POST = 46, SHOW = { low: [0, 170], medium: [80, 260], high: [120, 380], ultra: [150, 460] };
const roll = (a, b) => { let v = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
const roads = ROUTES.map(([from, to], n) => { const a = OATH_BY_ID[from], b = OATH_BY_ID[to], dx = b.center[0] - a.center[0], dz = b.center[1] - a.center[1], length = Math.hypot(dx, dz); return { n, a, b, x: a.center[0], z: a.center[1], ux: dx / length, uz: dz / length, length }; });

const taken = (x, z, s) => s.plaza > .3 || s.lava > .02 || s.h < waterLevelAt(x, z) + .3 || cultivated(x, z);
/** The waystones of a road within reach of a spot: [{ x, y, z, turn, oath }]. Pure: everybody meets the same ones. */
export function waystones(x, z, reach) {
  const found = [], sample = {};
  for (const road of roads) {
    const along = (x - road.x) * road.ux + (z - road.z) * road.uz, off = Math.abs((x - road.x) * road.uz - (z - road.z) * road.ux); if (off > reach) continue;
    for (let k = Math.max(1, Math.ceil((along - reach) / POST)); k * POST < Math.min(road.length, along + reach); k++) {
      const side = k % 2 ? 1 : -1, t = k * POST, px = road.x + road.ux * t + road.uz * side * (EDGE + .55), pz = road.z + road.uz * t - road.ux * side * (EDGE + .55), s = sampleTerrain(px, pz, sample);
      if (Math.hypot(px - x, pz - z) > reach || s.road < EDGE - .4 || taken(px, pz, s)) continue;
      found.push({ x: px, y: s.h, z: pz, turn: Math.atan2(-road.uz * side, road.ux * side), oath: (t < road.length / 2 ? road.a : road.b).id, key: road.n * 100 + k });
    }
  }
  return found;
}
/** Kerbstones round a spot, gaps and all. */
export function kerbstones(x, z, reach) {
  const found = [], sample = {};
  for (const road of roads) {
    const along = (x - road.x) * road.ux + (z - road.z) * road.uz, off = Math.abs((x - road.x) * road.uz - (z - road.z) * road.ux); if (off > reach) continue;
    for (let k = Math.max(1, Math.ceil((along - reach) / KERB)); k * KERB < Math.min(road.length, along + reach); k++) for (const side of [-1, 1]) {
      const r = roll(road.n * 971 + k, side + 7); if (r < .3 || roll(Math.floor(k / 9) + road.n * 131, side) < .3) continue;   // whole runs have sunk or been carried off
      const t = (k + (r - .5) * .4) * KERB, w = EDGE + (roll(k, road.n * 7 + side) - .5) * .22, px = road.x + road.ux * t + road.uz * side * w, pz = road.z + road.uz * t - road.ux * side * w; if (Math.hypot(px - x, pz - z) > reach) continue;
      const s = sampleTerrain(px, pz, sample); if (s.road < 4.4 || taken(px, pz, s)) continue;
      found.push({ x: px, y: s.h, z: pz, pitch: Math.atan2(heightAt(px - road.ux * .8, pz - road.uz * .8) - heightAt(px + road.ux * .8, pz + road.uz * .8), 1.6), turn: Math.atan2(road.ux, road.uz) + (r - .65) * .22, size: .75 + .5 * r, lean: (roll(k, side + 3) - .5) * .22 });
    }
  }
  return found;
}

function part(g, shade) { const c = new Float32Array(g.attributes.position.count * 3).fill(shade); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; }
function postGeometry() {
  const at = (g, x, y, z) => g.translate(x, y, z), parts = [
    part(at(new THREE.CylinderGeometry(.42, .52, .7, 6), 0, .1, 0), .8), part(at(new THREE.CylinderGeometry(.2, .31, 1.75, 6), 0, 1.3, 0), 1), part(at(new THREE.CylinderGeometry(.36, .24, .2, 6), 0, 2.24, 0), .9),
    part(at(new THREE.CylinderGeometry(.1, .47, .36, 6), 0, 3.02, 0), .62), part(at(new THREE.CylinderGeometry(.05, .09, .2, 5), 0, 3.28, 0), .62),
  ];
  for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3 + .5; parts.push(part(at(new THREE.BoxGeometry(.07, .56, .07), Math.sin(a) * .27, 2.6, Math.cos(a) * .27), .7)); }
  const g = mergeGeometries(parts); g.computeVertexNormals(); parts.forEach((p) => p.dispose()); return g;
}

/** A dressed kerbstone, a metre long before it is scaled: worn arrises, a top that is no longer level, chipped ends. */
function kerbGeometry() {
  const g = new THREE.BoxGeometry(1, 1, 1, 3, 2, 5), p = g.attributes.position; g.deleteAttribute('uv');
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const worn = .5 - .11 * Math.max(0, y + .5), edge = Math.hypot(Math.max(0, Math.abs(x) - .3), Math.max(0, y - .3), Math.max(0, Math.abs(z) - .42) * 1.6);
    const chip = .05 * Math.sin(z * 9 + x * 5) + .035 * Math.sin(z * 23 + 2 + y * 11); x *= worn * 2 * (1 - edge * .45); z *= 1 - edge * .16 + .02 * Math.sin(y * 9 + x * 7); y += (y > 0 ? chip : 0) - edge * .3 * Math.sign(y); p.setXYZ(i, x, y, z);
  }
  const plain = g.toNonIndexed(); g.dispose(); plain.computeVertexNormals(); return plain;
}

const DISC = /* glsl */`uniform float uGlow; varying vec2 vAt; varying vec3 vTint; varying float vPower;
      void main() { float r = length(vAt); if (r > 1. || uGlow < .01) discard; float soft = (1. - r) * (1. - r); gl_FragColor = vec4(vTint * soft * (1. + 2.2 * soft * soft) * vPower * uGlow, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`;
const POOL = 9, GRID = 11;
/** The ground under one lantern's light as GRID x GRID points [x, y, z, ...], a finger above it. Pure. */
export function poolDrape(x, z, ground = heightAt) {
  const at = new Float32Array(GRID * GRID * 3);
  for (let j = 0, i = 0; j < GRID; j++) for (let k = 0; k < GRID; k++, i += 3) { const px = x + (k / (GRID - 1) - .5) * POOL, pz = z + (j / (GRID - 1) - .5) * POOL; at[i] = px; at[i + 1] = ground(px, pz) + .1; at[i + 2] = pz; }
  return at;
}

export function createRoadside(ctx, trunks, stoneOf) {
  if (typeof document === 'undefined' || !ctx.scene) return { update() {}, dispose() {}, stats: () => ({ posts: 0, kerbs: 0 }) };
  const tier = ctx.quality?.name ?? 'medium', [near, far] = SHOW[tier] ?? SHOW.medium, group = new THREE.Group(); group.name = 'Roadside';
  const stone = new THREE.MeshStandardMaterial({ name: 'waystone', roughness: .92, vertexColors: true }), kerb = new THREE.MeshStandardMaterial({ name: 'kerb', roughness: .95 });
  const glass = new THREE.MeshBasicMaterial({ name: 'lantern', toneMapped: true }), glow = { value: 0 }, count = Math.ceil(far * 2 / POST) * 6;
  // The light around a lantern and the pool it throws on the road, as two soft discs of light: no real light, no cost per pixel elsewhere.
  const halo = new THREE.ShaderMaterial({ name: 'lantern halo', transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { uGlow: glow, uTime: { value: 0 }, uFog: { value: 0 } },
    vertexShader: `uniform float uTime, uFog; varying vec2 vAt; varying vec3 vTint; varying float vPower;
      void main() { vAt = position.xy * 2.; vTint = instanceColor; vec3 root = instanceMatrix[3].xyz; float t = uTime * 2.1 + root.x * 1.7 + root.z;
        float flicker = .9 + .06 * sin(t * 3.1) + .04 * sin(t * 7.7 + 1.); vec4 eye = viewMatrix * vec4(root + vec3(0., 2.6, 0.), 1.); float away = length(eye.xyz);
        vPower = flicker * .62 * exp(-uFog * uFog * away * away * .6);
        eye.xy += position.xy * (1.9 + away * .012); eye.z += .5; gl_Position = projectionMatrix * eye; }`,
    fragmentShader: DISC });
  // The pool is draped: each vertex lies on the ground, and how far it is from the flame in all three directions decides how
  // much light it gets, so a bank that falls away from a raised road goes dark instead of carrying a stretched disc.
  const spill = new THREE.ShaderMaterial({ name: 'lantern pool', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: halo.uniforms,
    vertexShader: `uniform float uTime, uFog; attribute vec3 lamp; attribute vec3 tint; varying vec2 vAt; varying vec3 vTint; varying float vPower;
      void main() { vec3 off = position - lamp; vAt = vec2(length(off.xz), max(0., abs(off.y) - .25) * 1.5) / ${(POOL / 2).toFixed(2)}; vTint = tint; float t = uTime * 2.1 + lamp.x * 1.7 + lamp.z;
        vec4 eye = viewMatrix * vec4(position, 1.); float away = length(eye.xyz);
        vPower = (.9 + .06 * sin(t * 3.1) + .04 * sin(t * 7.7 + 1.)) * .4 * smoothstep(90., 30., away) * exp(-uFog * uFog * away * away * .6);
        gl_Position = projectionMatrix * eye; gl_Position.z -= .0009 * gl_Position.w; }`,
    fragmentShader: DISC });
  const card = new THREE.PlaneGeometry(1, 1);
  const make = (geometry, material, size, shadow) => { const m = new THREE.InstancedMesh(geometry, material, size); m.count = 0; m.setColorAt(0, new THREE.Color(1, 1, 1)); m.castShadow = shadow && tier !== 'low'; m.receiveShadow = shadow && tier !== 'low'; m.matrixAutoUpdate = false; m.name = `Roadside ${material.name}`; group.add(m); return m; };
  // Only the lamps close enough to throw a visible pool have one (their light has faded out by ninety metres).
  function spread() {
    const lamps = 12, points = GRID * GRID, g = new THREE.BufferGeometry(), index = [];
    for (const [name, size] of [['position', 3], ['lamp', 3], ['tint', 3]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(lamps * points * size), size).setUsage(THREE.DynamicDrawUsage));
    for (let n = 0; n < lamps; n++) for (let j = 0; j < GRID - 1; j++) for (let k = 0; k < GRID - 1; k++) { const a = n * points + j * GRID + k; index.push(a, a + GRID, a + 1, a + 1, a + GRID, a + GRID + 1); }
    g.setIndex(index); g.setDrawRange(0, 0); const m = new THREE.Mesh(g, spill); m.name = 'Roadside lantern pool'; m.renderOrder = 3; m.frustumCulled = false; m.matrixAutoUpdate = false; m.count = 0; group.add(m);
    const drapes = new Map(); m.lay = (list, x, z) => {
      const close = list.map((w) => ({ w, d: Math.hypot(w.x - x, w.z - z) })).filter((e) => e.d < 106).sort((a, b) => a.d - b.d).slice(0, lamps), { position, lamp, tint } = g.attributes, keep = new Set(close.map((e) => e.w.key));
      close.forEach(({ w }, n) => {
        if (!drapes.has(w.key)) drapes.set(w.key, poolDrape(w.x, w.z)); position.array.set(drapes.get(w.key), n * points * 3); glowOf(w);
        for (let i = n * points; i < (n + 1) * points; i++) { lamp.setXYZ(i, w.x, w.y, w.z); tint.setXYZ(i, lit.r, lit.g, lit.b); }
      });
      for (const key of drapes.keys()) if (!keep.has(key)) drapes.delete(key);
      m.count = close.length; g.setDrawRange(0, close.length * (GRID - 1) ** 2 * 6); for (const a of [position, lamp, tint]) a.needsUpdate = true;
    };
    return m;
  }
  const posts = make(postGeometry(), stone, count, true), lamps = make(new THREE.OctahedronGeometry(.2, 1).scale(1, 1.25, 1).translate(0, 2.6, 0), glass, count, false), halos = make(card, halo, count, false), pools = tier === 'low' ? null : spread();
  const stones = near ? make(kerbGeometry(), kerb, Math.ceil(near * 2 / KERB) * 5, true) : null; halos.renderOrder = 4;
  ctx.scene.add(group);
  const dummy = new THREE.Object3D(), colour = new THREE.Color(), dim = new THREE.Color(), last = new THREE.Vector2(1e9, 0), lit = new THREE.Color(); let clear = null, time = 0;
  const write = (mesh) => { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; mesh.visible = mesh.count > 0; if (!mesh.count) return; mesh.computeBoundingSphere(); if (mesh === halos) mesh.boundingSphere.radius += 12; };
  const rock = (x, z, shade) => { const { biome } = regionAt(x, z); colour.copy(stoneOf(biome)); const bright = colour.r * .21 + colour.g * .72 + colour.b * .07; dim.setRGB(bright, bright, bright); colour.lerp(dim, .45).multiplyScalar(shade * Math.max(1, .16 / Math.max(.03, bright))); return colour; };
  // Lamp oil burns warm everywhere; the city ahead only colours it.
  function glowOf(w) { return lit.set('#ffb765').lerp(dim.set(OATH_BY_ID[w.oath].palette.glow), .16); }
  function lay(x, z) {
    const list = waystones(x, z, far).slice(0, count);
    list.forEach((w, i) => {
      dummy.position.set(w.x, w.y, w.z); dummy.rotation.set((roll(w.key, 3) - .5) * .07, w.turn, (roll(w.key, 5) - .5) * .07, 'XYZ'); dummy.scale.setScalar(1); dummy.updateMatrix();
      for (const mesh of [posts, lamps, halos]) mesh.setMatrixAt(i, dummy.matrix);
      posts.setColorAt(i, rock(w.x, w.z, .95 + .25 * roll(w.key, 9)));
      glowOf(w); for (const mesh of [lamps, halos]) mesh.setColorAt(i, lit);
    });
    for (const mesh of [posts, lamps, halos]) { mesh.count = list.length; write(mesh); }
    pools?.lay(list, x, z);
    clear?.(); clear = trunks?.add(list.map((w) => [w.x, w.z, .42, w.y + 3.3])) ?? null;
    if (!stones) return;
    const kerbs = kerbstones(x, z, near).slice(0, stones.instanceMatrix.count); stones.count = kerbs.length;
    kerbs.forEach((k, i) => { dummy.position.set(k.x, k.y - .02, k.z); dummy.rotation.set(k.pitch, k.turn, k.lean, 'YXZ'); dummy.scale.set(.42, .5 * k.size, 1.62 * k.size); dummy.updateMatrix(); stones.setMatrixAt(i, dummy.matrix); stones.setColorAt(i, rock(k.x, k.z, .8 + .5 * k.size)); });
    write(stones);
  }
  return {
    update(dt, at) {
      if (!at) return; time += dt; if (Math.hypot(at.x - last.x, at.z - last.y) > 14) { last.set(at.x, at.z); lay(at.x, at.z); }
      // Lit from an hour before sunset until the sun is well up.
      const hour = ctx.render?.timeOfDay ?? 12, night = Math.max(THREE.MathUtils.smoothstep(hour, 16.6, 18.6), 1 - THREE.MathUtils.smoothstep(hour, 5.6, 7.4));
      glow.value = night; halos.visible = halos.count > 0 && night > .01; if (pools) pools.visible = halos.visible && pools.count > 0;
      glass.color.setRGB(.25 + night * .95, .22 + night * .5, .18 + night * .12); halo.uniforms.uTime.value = ctx.actors?.orbit?.reducedMotion ? 0 : time; halo.uniforms.uFog.value = ctx.scene.fog?.density ?? 0;
    },
    stats: () => ({ posts: posts.count, kerbs: stones?.count ?? 0 }),
    dispose() { clear?.(); group.removeFromParent(); for (const mesh of group.children) { mesh.geometry.dispose(); mesh.dispose?.(); } for (const m of [stone, kerb, glass, halo, spill]) m.dispose(); },
  };
}
