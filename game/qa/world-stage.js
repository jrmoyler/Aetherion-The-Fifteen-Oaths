// World-only review stage: the shipped terrain, flora, water, sky, light and post chain without actors, UI,
// abilities or a simulation. It loads in seconds, so a landscape can be looked at, changed and looked at again.
// Driven by qa/world-stage.mjs; everything is the production module, nothing here is a stand-in.
import * as THREE from 'three';
import { Bus } from '../src/core/bus.js';
import { TIERS } from '../src/core/quality.js';
import { CollisionWorld } from '../src/core/collision.js';
import { createPostprocessing } from '../src/three/postprocessing.js';
import { createShadowTracker } from '../src/three/celestial-light.js';
import { initAtmosphere } from '../src/three/atmosphere.js';
import { initSurfaceState } from '../src/three/surfaceState.js';
import { initWorld } from '../src/three/world.js';
import { createWorldLights } from '../src/three/world-lights.js';
import { shadowMapType } from '../src/three/softShadows.js';
import { OATH_BY_ID } from '@shared/oaths.js';
import { heightAt } from '@shared/terrain.js';

let ctx, atmosphere, lights;
export async function open({ tier = 'high', oath = 'oath-09', width = 1280, height = 720 }) {
  const canvas = document.createElement('canvas'); document.body.append(canvas);
  const quality = { ...TIERS[tier] };
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = quality.shadows ? .95 : .86;
  renderer.shadowMap.enabled = quality.shadows; renderer.shadowMap.type = shadowMapType(quality);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(53, width / height, .3, 4000);
  scene.fog = new THREE.FogExp2('#aebcc4', .0018);
  const postprocessing = createPostprocessing(renderer, scene, camera, quality);
  lights = createWorldLights(scene, quality);
  ctx = { renderer, scene, camera, canvas, bus: new Bus(), quality, postprocessing, collision: new CollisionWorld(), clock: { time: 0, dt: 0, frame: 0 },
    params: new URLSearchParams(`oath=${oath}`), addUpdate() { return () => {}; }, character: { oath },
    render: { ...lights, get timeOfDay() { return atmosphere?.timeOfDay ?? 12; }, addShadowCaster() {}, removeShadowCaster() {}, setWeather() {} } };
  renderer.setPixelRatio(1); renderer.setSize(width, height, false); postprocessing.resize(width, height, 1);
  ctx.world = await initWorld(ctx); atmosphere = initAtmosphere(ctx); ctx.surface = initSurfaceState(ctx);
  window.ctx = ctx; return true;
}
export function resize(width, height) { ctx.renderer.setSize(width, height, false); ctx.postprocessing.resize(width, height, 1); ctx.camera.aspect = width / height; ctx.camera.updateProjectionMatrix(); }
/** eye/look are world x,z with a height above the ground (or absolute with abs). */
export async function shot({ oath, eye, look, hour = 15, fov = 53, abs = false, time = 0, weather, step = 0, settle = true, code, png = true, draw = true }) {
  const o = oath ? OATH_BY_ID[oath].center : [0, 0], y = (p) => abs ? p[1] : Math.max(heightAt(o[0] + p[0], o[1] + p[2]), 0) + p[1];
  const camera = ctx.camera, E = [o[0] + eye[0], y(eye), o[1] + eye[2]], L = [o[0] + look[0], y(look), o[1] + look[2]];
  camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(...E); camera.lookAt(...L); camera.updateMatrixWorld();
  if (settle) {
    await ctx.world.architecture?.prepare?.({ x: E[0], z: E[2] });   // a town in sight stands before the picture is taken
    ctx.world.focus(E[0], E[2]); while (ctx.world.stats().pending) await ctx.world.ready(E[0], E[2]);
    atmosphere.setWeather(weather?.[0] ?? 'clear', weather?.[1] ?? 0); atmosphere.setTimeScale(0);
    for (let i = 0; i < 3; i++) ctx.world.update(.1);
    ctx.clock.time = time; if (draw) { for (let i = 0; i < 50; i++) { atmosphere.setTimeOfDay(hour); atmosphere.update(.25); } atmosphere.realmSky?.repaint(); }
  } else ctx.clock.time += step;
  ctx.world.update(step || .001); if (draw) atmosphere.update(step);
  for (let s = ctx.world.stats(); s.pending || s.landmarks; s = ctx.world.stats()) { ctx.world.update(0); if (s.landmarks) await new Promise((done) => setTimeout(done)); }
  if (settle) { ctx.world.update(.001); await ctx.world.architecture?.furnished?.(); ctx.world.update(.001); }
  // Leaner copies of the architecture arrive from a worker; look at what a player sees once they have.
  for (let n = 0; settle && ctx.world.stats().refining && n < 600; n++) await new Promise((done) => setTimeout(done, 100));
  // The game's key light follows the hero, a few metres in front of the camera.
  const d = new THREE.Vector3(); camera.getWorldDirection(d); d.y = 0; d.normalize().multiplyScalar(8).add(camera.position);
  d.y = Math.max(heightAt(d.x, d.z), 0);
  lights.track(d, atmosphere.sunOffset, camera);
  // Trees are dealt to the shadow maps from where the light stood a frame ago.
  if (settle) for (let i = 0; i < 12; i++) ctx.world.update(.001);
  if (code) await new Function('ctx', 'THREE', `return (async()=>{${code}})()`)(ctx, THREE);
  ctx.scene.updateMatrixWorld(); if (!draw) return { eye: E }; const r = ctx.renderer; r.info.autoReset = false; r.info.reset();
  const t = performance.now(); ctx.postprocessing.render(step || .016, {}); r.getContext().finish();
  const px = png ? r.domElement.toDataURL('image/png').split(',')[1] : null;
  return { px, ms: Math.round(performance.now() - t), calls: r.info.render.calls, tris: r.info.render.triangles, eye: E.map((v) => +v.toFixed(1)) };
}
