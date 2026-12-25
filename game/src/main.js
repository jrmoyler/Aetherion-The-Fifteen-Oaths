import { canvasPixelRatio, createFieldStats, fieldPixelRatio } from './core/fieldStats.js';
import { initOathlight } from './three/oathlight.js';
// Three.js client: simulation and UI are independent of the render graph.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import sourceEnvironmentUrl from '../../runtime/ability-matrix/packs/handcast/public/hdri/spruit_sunrise.hdr?url';
import { createGameClock } from './core/gameClock.js';
import { Bus } from './core/bus.js';
import { detectQuality } from './core/quality.js';
import { createInput } from './core/input.js';
import { CollisionWorld } from './core/collision.js';
import { createFrameBudget } from './core/frameBudget.js';
import * as UI from './ui/index.js';
import * as Net from './net/index.js';
import * as Combat from './combat/index.js';
import { createWorldLights } from './three/world-lights.js';
import { initAtmosphere } from './three/atmosphere.js';
import { initSurfaceState } from './three/surfaceState.js';
import { playArrival } from './three/cinematics.js';
import './three/cinematics.css';
import { initObjectiveBeacon } from './three/objectiveBeacon.js';
import { createPostprocessing } from './three/postprocessing.js';
import { OATH_BY_ID } from '@shared/oaths.js';
import { heightAt } from '@shared/terrain.js';

async function startClient() {
  const canvas = document.getElementById('game');
  const bus = new Bus(), quality = detectQuality();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  // Base exposure; the atmosphere scales it per realm and by night. Ambient is kept well under the sun key
  // (atmosphere.js), so pale paving holds its value without a dim, washed-out exposure. Shadowless tiers sit a
  // touch lower because every surface there is in full sun.
  renderer.toneMappingExposure = quality.shadows ? .95 : .86;
  renderer.shadowMap.enabled = quality.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#aebcc4');
  scene.fog = new THREE.FogExp2('#aebcc4', .0018);
  const camera = new THREE.PerspectiveCamera(53, 1, .3, 4000);
  const postprocessing = createPostprocessing(renderer, scene, camera, quality);
  scene.activeCamera = camera;
  const roomLight = () => {
    const environment = new RoomEnvironment(), pmrem = new THREE.PMREMGenerator(renderer), target = pmrem.fromScene(environment, .038);
    environment.dispose(); pmrem.dispose(); return target;
  };
  let envTarget = roomLight();
  scene.environment = envTarget.texture;
  scene.environmentIntensity = .32;
  // Sky fill, the sun and its two shadow maps: crisp near the player, carried on to the far trees (world-lights.js).
  const { hemi, sun, track: trackKeyLight } = createWorldLights(scene, quality);
  const updaters = [];
  const gameClock = createGameClock();
  const storyStart = performance.now();
  bus.on('game:paused', ({ paused }) => gameClock.setPaused(paused));
  const fieldStats = createFieldStats();
  let consecutive = false;
  const budget = createFrameBudget({ targetMs: 1000/60, maxScale: quality.renderScale });
  let frameMs = 16.7, suspended = false, stopped = false, timeOfDay = 16;
  const ctx = {
    renderer, scene, camera, canvas, bus, quality, postprocessing, frameDrivenStory: true,
    gameplayNow: () => ctx.net?.mode === 'offline' ? storyStart + ctx.clock.time * 1000 : gameClock.now(),
    engine: { fieldStats: fieldStats.snapshot, getFps: () => 1000 / frameMs, getRenderWidth: () => postprocessing.field.x, getRenderHeight: () => postprocessing.field.y },
    input: createInput(canvas, bus), collision: new CollisionWorld(),
    clock: { time: 0, dt: 0, frame: 0 }, params: new URLSearchParams(location.search),
    addUpdate(fn, order = 50) { const item = { fn, order }; updaters.push(item); updaters.sort((a,b) => a.order-b.order); return () => { const i = updaters.indexOf(item); if(i >= 0) updaters.splice(i,1); }; },
    setLoading(p, label) { bus.emit('loading', { p, label }); },
    render: { sun, hemi, addShadowCaster(mesh) { mesh.castShadow = quality.shadows; }, removeShadowCaster(mesh) { mesh.castShadow = false; }, get timeOfDay() { return timeOfDay; }, setTimeOfDay(h) { timeOfDay = h; }, setTimeScale() {}, attachCamera() {}, setWeather(kind, intensity) { bus.emit('world:weather', { kind, intensity }); }, setRegionGrade() {} },
  };
  window.__aetherion = ctx;
  ctx.render.sceneDepth = postprocessing.depthTexture;
  // Source ability shaders sample the unfiltered equirectangular HDR directly;
  // the world's filtered PMREM texture is a different layout and cannot replace it.
  ctx.input.setEnabled(false);
  let redraw = true;
  // Commit resizes inside the next draw. Mobile address bars can send many
  // resizes between frames, including a transient zero-height viewport.
  let pendingSize = true;
  function resize() { pendingSize = redraw = true; }
  function applySize() {
    if (!innerWidth || !innerHeight) return;
    pendingSize = false;
    const ratio = fieldPixelRatio(quality, innerWidth, innerHeight, devicePixelRatio, budget.scale);
    postprocessing.resize(innerWidth, innerHeight, ratio, canvasPixelRatio(quality, innerWidth, innerHeight, devicePixelRatio));
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  }
  applySize(); addEventListener('resize', resize);
  canvas.addEventListener('pointermove', e => { scene.pointerX = e.clientX; scene.pointerY = e.clientY; });
  let recovery;
  function onLost(e) {
    e.preventDefault();
    suspended = true; consecutive = false; syncPause(); ctx.input.setEnabled(false);
    // A DOM notice still works without a graphics context. Never automatically
    // reload a running session, even if the browser declines to restore it.
    recovery ??= retryNotice('Recovering graphics… If the view stays blank, you can reload.');
    // Remove old renderer disposal hooks while the lost context still owns
    // them. WebKit rejects deletions of old handles after restoration.
    envTarget.dispose();
    postprocessing.contextLost();
    bus.emit('render:lost');
  }
  canvas.addEventListener('webglcontextlost', onLost);
  // Textures and meshes are sent again from memory by three.js. What was only ever drawn on the card (filtered light,
  // painted clouds, photographs of far trees) is gone, and its owners draw it again.
  function onRestored() {
    const lit = scene.environment === envTarget.texture; envTarget = roomLight(); if (lit) scene.environment = envTarget.texture;
    bus.emit('render:restored'); resize();
    suspended = false; budget.reset(); syncPause(); ctx.input.setEnabled(!!ctx.dispose);
    recovery?.remove(); recovery = null;
  }
  canvas.addEventListener('webglcontextrestored', onRestored);
  let menuPaused = false;
  const syncPause = () => ctx.net?.setPaused(menuPaused || document.hidden || suspended);
  const onVisibility = () => { consecutive = false; budget.reset(); resize(); syncPause(); };
  const offPause = bus.on('ui:pause', ({ paused }) => { menuPaused = !!paused; syncPause(); });
  document.addEventListener('visibilitychange', onVisibility);
  ctx.ui = await UI.init(ctx);
  ctx.net = await Net.init(ctx);
  let worldVisible = false;
  let last = performance.now();
  renderer.setAnimationLoop(now => {
    if(stopped) return;
    const raw = now - last; last = now;
    if(document.hidden || suspended) return;
    const dt = Math.min(Math.max(raw / 1000, .001), .05);
    frameMs = frameMs * .92 + raw * .08;
    if (!worldVisible) {
      // The title and picker cover the canvas. Keep gamepad navigation responsive
      // without generating tiles, compiling shaders or rendering a hidden scene.
      ctx.input.poll();
      for (const u of updaters) if (u.order <= 0) u.fn(0);
      ctx.input.endFrame();
      return;
    }
    // Frozen DOM menus still poll input every frame. Keep the last canvas on
    // screen and redraw after resize/restoration, never suppress cinematics.
    const frozen = menuPaused && ctx.net?.paused && !ctx.cinematicActive;
    const playing = !ctx.net?.paused && !ctx.cinematicActive;
    if (playing && consecutive) {
      fieldStats.record(raw);
      if (budget.sample(raw) !== null) resize();
    }
    if (pendingSize) applySize();
    consecutive = playing;
    const simDt = ctx.net?.paused ? 0 : dt;
    ctx.clock.dt = simDt; ctx.clock.time += simDt; ctx.clock.frame++;
    ctx.input.poll();
    // Keep menu navigation alive while the local simulation and presentation are frozen.
    for(const u of updaters) if (simDt > 0 || u.order <= 0 || u.order >= 60) u.fn(simDt);
    if (simDt > 0) ctx.net.advanceStory();
    if (!frozen || redraw) {
      const p = ctx.actors?.player?.position ?? camera.position;
      trackKeyLight(p, atmosphere.sunOffset, camera);
      postprocessing.render(simDt, ctx.vfx?.renderPasses);
      redraw = false;
    }
    ctx.input.endFrame();
  });
  ctx.setLoading(1, 'Your covenant awaits');
  const character = await ctx.ui.chooseCharacter();
  ctx.character = character;
  const center = OATH_BY_ID[character.oath].center;
  ctx.setLoading(.1, 'Shaping the continent');
  const sourceEnvironmentReady = new HDRLoader().loadAsync(sourceEnvironmentUrl).then(texture => {
    texture.mapping = THREE.EquirectangularReflectionMapping;
    ctx.sourceEnvironmentTexture = texture;
  }).catch(error => console.warn('[abilities] Source reflection environment unavailable', error));
  const [{ initWorld }, { initActors }, { initVFX }, { initCitizens }, { initAquatic }, { initElementalWeather }, { initOpenWorld }] = await Promise.all([
    import('./three/world.js'), import('./three/actors.js'), import('./three/vfx.js'),
    import('./three/citizens.js'), import('./three/aquatic.js'), import('./three/elementalWeather.js'),
    import('./three/openworld.js'), ctx.ui.loadScreens?.(),
  ]);
  ctx.world = await initWorld(ctx);
  const atmosphere = initAtmosphere(ctx);
  ctx.surface = initSurfaceState(ctx);
  Object.defineProperty(ctx.render, 'timeOfDay', { get: () => atmosphere.timeOfDay, configurable: true });
  ctx.render.setTimeOfDay = (hour) => {
    atmosphere.setTimeOfDay(hour); atmosphere.update(0);
    const p = ctx.actors?.player?.position ?? camera.position;
    trackKeyLight(p, atmosphere.sunOffset, camera);
  };
  ctx.render.setTimeScale = atmosphere.setTimeScale;
  ctx.render.setWeather = atmosphere.setWeather;
  Object.defineProperty(ctx.render, 'weather', { get: () => atmosphere.weather, configurable: true });
  const elevation = heightAt(center[0], center[1]);
  camera.position.set(center[0] + 45, elevation + 28, center[1] + 65);
  camera.lookAt(center[0], elevation + 5, center[1]);
  ctx.setLoading(.24, 'Raising the sanctuary');
  // Display the title and hero picker before loading the full castable library.
  // The playfield still waits for the authored effects before accepting input.
  await Promise.all([sourceEnvironmentReady, ctx.world.ready(center[0], center[1])]);
  ctx.setLoading(.4, 'Preparing combat techniques');
  ctx.vfx = await initVFX(ctx);
  ctx.setLoading(.78, 'Equipping your hero');
  ctx.actors = await initActors(ctx);
  ctx.combat = await Combat.init(ctx);
  const objectiveBeacon = initObjectiveBeacon(ctx);
  const disposeOathlight = initOathlight(ctx);
  ctx.openworld = initOpenWorld(ctx);
  ctx.citizens = initCitizens(ctx);
  ctx.aquatic = initAquatic(ctx);
  ctx.elementalWeather = initElementalWeather(ctx);
  bus.emit('game:character', character);
  ctx.setLoading(.86, 'Joining the realm');
  await ctx.net.connect(character);
  // Keep the offline world still while the chosen hero finishes loading.
  ctx.net.setPaused(true);
  ctx.setLoading(.94, 'Preparing your arrival');
  const spawn = ctx.actors.player?.position;
  await Promise.all([
    ctx.actors.ready?.(),
    ctx.vfx.prepare?.(ctx.combat.hotbar),
    ctx.world.architecture.prepare(spawn),
    // A resumed hero may be far from the initial oath. Restore missing ground
    // around that position without waiting for distant terrain.
    spawn && ctx.world.ready(spawn.x, spawn.z, { nearOnly: true }),
  ]);
  ctx.world.update(0);
  worldVisible = true;
  last = performance.now();
  frameMs = 16.7;
  ctx.setLoading(1, 'The ward is calling');
  if (ctx.params.get('cinematic') !== '0' && !ctx.resumingStory) {
    await ctx.ui.beginArrival();
    try { await playArrival(ctx, character); } catch (error) { console.warn('[arrival] Continuing to the realm', error); }
  }
  ctx.ui.enterGame(); ctx.input.setEnabled(!suspended);
  bus.emit('game:start', character);
  syncPause();
  ctx.dispose = () => {
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', onRestored);
    recovery?.remove();
    stopped = true; renderer.setAnimationLoop(null); ctx.net.disconnect?.();
    ctx.elementalWeather.dispose(); ctx.aquatic.dispose(); ctx.citizens.dispose(); ctx.openworld.dispose();
    disposeOathlight(); objectiveBeacon.dispose(); ctx.input.dispose?.(); ctx.ui.audio?.dispose?.(); offPause();
    document.removeEventListener('visibilitychange', onVisibility);
    ctx.combat.dispose?.(); ctx.vfx.dispose?.(); ctx.actors.dispose?.(); ctx.surface.dispose(); atmosphere.dispose(); ctx.world.dispose?.();
    ctx.sourceEnvironmentTexture?.dispose(); postprocessing.dispose(); envTarget.dispose(); renderer.dispose(); removeEventListener('resize', resize);
  };
}
startClient().catch(err => {
  console.error(err);
  window.__aetherion?.bus.emit('fatal', err);
  retryNotice('The realm could not open.');
});
function retryNotice(message) {
  const box = document.createElement('section');
  box.setAttribute('role','alert');
  box.style.cssText = 'position:fixed;inset:auto 12px 12px;color:#f4eee1;background:#182028;padding:20px;font:16px system-ui;z-index:2147483647';
  box.textContent = message;
  const retry = document.createElement('button'); retry.textContent = 'Retry with reduced graphics';
  retry.style.cssText = 'padding:12px;margin:8px;cursor:pointer';
  retry.onclick = () => { const url = new URL(location.href); url.searchParams.set('q','low'); location.href = url.href; };
  box.append(retry); document.body.append(box);
  return box;
}
