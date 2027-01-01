// A bare stage for the ground: one terrain tile with the shipped material, light and post chain, and bodies without
// bodies that walk over it through the production footfall code. Loads in a few seconds. Driven by qa/ground-stage.mjs.
import * as THREE from 'three';
import { Bus } from '../src/core/bus.js';
import { TIERS } from '../src/core/quality.js';
import { createPostprocessing } from '../src/three/postprocessing.js';
import { initAtmosphere } from '../src/three/atmosphere.js';
import { initSurfaceState } from '../src/three/surfaceState.js';
import { createWorldLights } from '../src/three/world-lights.js';
import { shadowMapType } from '../src/three/softShadows.js';
import { terrainMaterial } from '../src/three/worldMaterials.js';
import { paintGround, updateRealmGround } from '../src/three/realmGround.js';
import { growthAt } from '../src/three/ground/growth.js';
import { TREADS, walk } from '../src/three/ground/footfall.js';
import { OATH_BY_ID, regionAt } from '@shared/oaths.js';
import { heightAt, normalAt, sampleTerrain, waterLevelAt } from '@shared/terrain.js';

let ctx, atmosphere, lights, tile;
function build(cx, cz, size = 160, res = 128) {
  const g = new THREE.PlaneGeometry(size, size, res, res); g.rotateX(-Math.PI / 2); const p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), mask = new Float32Array(n * 3), kind = new Float32Array(n), realm = new Float32Array(n), turf = new Float32Array(n), c = new THREE.Color(), dust = new THREE.Color('#a69b81'), out = {}, s = {};
  for (let i = 0; i < n; i++) {
    const x = cx + p.getX(i), z = cz + p.getZ(i), up = normalAt(x, z, 2.5)[1], o = regionAt(x, z); sampleTerrain(x, z, s); p.setY(i, s.h);
    const lane = s.road < 18 ? 1 - s.road / 18 : 0; s.roadW = THREE.MathUtils.smoothstep(lane, .58, .84); mask.set([lane, s.plaza, s.lava], i * 3); paintGround(c, o, x, z, s.h, up, s.lava, out); if (!out.painted) c.setHex(0x76504a);
    kind[i] = out.kind; realm[i] = out.index; const grown = growthAt(o.biome, x, z, s.h - waterLevelAt(x, z), up, s, c); turf[i] = grown.density; c.lerp(grown.rgb, grown.density * .78); c.lerp(dust, Math.min(.8, s.roadW * .8 + s.plaza * .35)); c.toArray(col, i * 3);
  }
  for (const [name, a, k] of [['color', col, 3], ['terrainMask', mask, 3], ['kind', kind, 1], ['btRealm', realm, 1], ['turf', turf, 1]]) g.setAttribute(name, new THREE.BufferAttribute(a, k));
  g.computeVertexNormals(); const m = new THREE.Mesh(g, tile?.material ?? terrainMaterial(ctx.quality.name)); m.position.set(cx, 0, cz); m.receiveShadow = true; if (tile) { ctx.scene.remove(tile); tile.geometry.dispose(); } ctx.scene.add(tile = m);
}
export async function open({ tier = 'high', width = 960, height = 540 }) {
  const canvas = document.createElement('canvas'); document.body.append(canvas); const quality = { ...TIERS[tier] }, renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = quality.shadows ? .95 : .86; renderer.shadowMap.enabled = quality.shadows; renderer.shadowMap.type = shadowMapType(quality);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(53, width / height, .3, 4000); scene.fog = new THREE.FogExp2('#aebcc4', .0018);
  const postprocessing = createPostprocessing(renderer, scene, camera, quality); lights = createWorldLights(scene, quality);
  ctx = { renderer, scene, camera, canvas, bus: new Bus(), quality, postprocessing, clock: { time: 0, dt: 0, frame: 0 }, params: new URLSearchParams(), addUpdate() { return () => {}; }, world: { heightAt, wind: {} }, actors: { player: { position: new THREE.Vector3() } },
    render: { ...lights, get timeOfDay() { return atmosphere?.timeOfDay ?? 12; }, get weather() { return atmosphere?.weather; }, addShadowCaster() {}, removeShadowCaster() {} } };
  renderer.setPixelRatio(1); renderer.setSize(width, height, false); postprocessing.resize(width, height, 1); atmosphere = initAtmosphere(ctx); ctx.surface = initSurfaceState(ctx); window.ctx = ctx; return true;
}
const now = (o, [x, h, z]) => [o[0] + x, Math.max(heightAt(o[0] + x, o[1] + z), 0) + h, o[1] + z];
/** walks: [{ as: 'person'|'stag'|…, from: [x,z], to: [x,z], speed, scale }] in the order they happen, stamps: ground:stamp events, age: seconds left to lie. */
export async function shot({ oath, at, eye, look, hour = 17.2, fov = 50, weather, walks = [], stamps = [], age = 0, mid = null }) {
  const o = [OATH_BY_ID[oath].center[0] + at[0], OATH_BY_ID[oath].center[1] + at[1]], camera = ctx.camera, marks = ctx.surface.marks; build(o[0], o[1]);
  const E = now(o, eye), L = now(o, look); camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(...E); camera.lookAt(...L); camera.updateMatrixWorld(); ctx.actors.player.position.set(o[0], heightAt(...o), o[1]);
  atmosphere.setWeather(weather?.[0] ?? 'clear', weather?.[1] ?? 0); atmosphere.setTimeScale(0); for (let i = 0; i < 50; i++) { atmosphere.setTimeOfDay(hour); atmosphere.update(.25); } atmosphere.realmSky?.repaint();
  lights.track(new THREE.Vector3(...now(o, [0, 0, 0])), atmosphere.sunOffset, camera); updateRealmGround(ctx, 3); ctx.surface.update(.1); const kinds = {}; marks.update(.01);
  for (const w of walks) {
    const tread = TREADS[w.as ?? 'person'], state = {}, dx = w.to[0] - w.from[0], dz = w.to[1] - w.from[1], long = Math.hypot(dx, dz), speed = w.speed ?? 1.5, yaw = Math.atan2(dx, dz), dt = 1 / 30;
    for (let d = 0; d < long; d += speed * dt) { const wobble = Math.sin(d * 1.1) * .12; walk(state, tread, o[0] + w.from[0] + dx * d / long + Math.cos(yaw) * wobble, o[1] + w.from[1] + dz * d / long - Math.sin(yaw) * wobble, yaw, speed, w.scale ?? 1, (x, z, y, side) => { const k = marks.look(x, z).kind; kinds[k] = (kinds[k] ?? 0) + 1; marks.fall(x, z, y, side, tread, speed, w.scale ?? 1); }); marks.update(dt); }
  }
  for (const s of stamps) ctx.bus.emit('ground:stamp', { ...s, x: o[0] + s.x, z: o[1] + s.z });
  for (let i = 0; i < 40 && marks.field.jobs.length; i++) marks.update(.004); if (mid) marks.update(mid); for (let t = 0; t < age; t += .5) marks.update(.5);
  const r = ctx.renderer; ctx.scene.updateMatrixWorld(); r.info.autoReset = false; r.info.reset(); const t = performance.now(); ctx.postprocessing.render(.016, {}); r.getContext().finish();
  return { px: r.domElement.toDataURL('image/png').split(',')[1], ms: Math.round(performance.now() - t), calls: r.info.render.calls, kinds, stats: marks.stats(), sun: VUdir(), samplers: samplers(r) };
}
/** Texture units each ground program asks for; the limit is the device's (16 on the weakest). */
function samplers(r) {
  const gl = r.getContext(), out = {}; for (const p of r.info.programs) { let n = 0; for (let i = gl.getProgramParameter(p.program, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const u = gl.getActiveUniform(p.program, i); if ([0x8B5E, 0x8B60, 0x8DC1, 0x8B62, 0x8DC4, 0x8B5F].includes(u.type)) n += u.size; } if (n > 7 || /ground/.test(p.name)) out[p.name || p.id] = n; }
  return { ...out, max: gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) };
}
const VUdir = () => tile.material.userData.groundUniforms.uSunWorld.value.toArray().map((v) => +v.toFixed(2));
