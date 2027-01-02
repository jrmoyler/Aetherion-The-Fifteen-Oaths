import { watchDisplay, releaseInstanceBindings } from './core/displayGuard.js';
import { createOfflineFill } from './core/offlineFill.js';
import { RETIRED_CACHES } from '../offlineCaches.js';
import { canvasPixelRatio, createFieldStats, fieldPixelRatio } from './core/fieldStats.js';
import { initOathlight } from './three/oathlight.js';
// Three.js client: simulation and UI are independent of the render graph.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import sourceEnvironmentUrl from '../../runtime/ability-matrix/packs/handcast/public/hdri/spruit_sunrise.hdr?url';
import { createGameClock } from './core/gameClock.js';
import { Bus } from './core/bus.js';
import { createTierWatch, detectQuality, isTouch } from './core/quality.js';
import { noteVisit } from './core/lastVisit.js';
import { createInput } from './core/input.js';
import { CollisionWorld } from './core/collision.js';
import { installSkinBounds } from './three/skinBounds.js';
import { graphicsProblem, openRenderer } from './core/graphicsSupport.js';
import { createFrameBudget } from './core/frameBudget.js';
import * as UI from './ui/index.js';
import * as Net from './net/index.js';
import { createWorldLights } from './three/world-lights.js';
import { shadowMapType } from './three/softShadows.js';
import { playArrival } from './three/cinematics.js';
import './three/cinematics.css';
import { initObjectiveBeacon } from './three/objectiveBeacon.js';
import { createPostprocessing } from './three/postprocessing.js';
import { createProgramGate, createWarm } from './three/warm.js';
import { OATH_BY_ID } from '@shared/oaths.js';
import { heightAt } from '@shared/terrain.js';

async function startClient() {
  const canvas = document.getElementById('game');
  const problem = graphicsProblem();
  if (problem) throw Object.assign(new Error(problem.message), { graphics: problem });
  const bus = new Bus(), quality = detectQuality();
  installSkinBounds();
  const renderer = openRenderer((options) => new THREE.WebGLRenderer({ canvas, ...options }));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  // Base exposure; the atmosphere scales it per realm and by night. Ambient is kept well under the sun key
  // (atmosphere.js), so pale paving holds its value without a dim, washed-out exposure. Shadowless tiers sit a
  // touch lower because every surface there is in full sun.
  renderer.toneMappingExposure = quality.shadows ? .95 : .86;
  renderer.shadowMap.enabled = quality.shadows;
  // Reading a program's log waits for the driver. Shader mistakes are caught in development and by the browser tests.
  if (import.meta.env?.PROD) renderer.debug.checkShaderErrors = false;
  renderer.shadowMap.type = shadowMapType(quality);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#aebcc4');
  scene.fog = new THREE.FogExp2('#aebcc4', .0018);
  const camera = new THREE.PerspectiveCamera(53, 1, .3, 4000);
  const postprocessing = createPostprocessing(renderer, scene, camera, quality);
  scene.activeCamera = camera;
  const roomLight = () => {
    const environment = new RoomEnvironment(), pmrem = new THREE.PMREMGenerator(renderer), target = pmrem.fromScene(environment, .038, .1, 100, { size: quality.handheld ? 64 : 256 });
    environment.dispose(); pmrem.dispose(); return target;
  };
  let envTarget = roomLight();
  scene.environment = envTarget.texture;
  scene.environmentIntensity = .32;
  // Sky fill, the sun and its two shadow maps: crisp near the player, carried on to the far trees (world-lights.js).
  const { hemi, sun, distant, track: trackKeyLight, invalidate: invalidateLights } = createWorldLights(scene, quality);
  const updaters = [];
  const gameClock = createGameClock();
  const storyStart = performance.now();
  bus.on('game:paused', ({ paused }) => gameClock.setPaused(paused));
  const fieldStats = createFieldStats();
  let consecutive = false;
  const budget = createFrameBudget({ targetMs: 1000/60, maxScale: quality.renderScale, strained: quality.gpu === 'software' });
  const showStrain = () => { postprocessing.strained = budget.strained; document.documentElement.classList.toggle('ae-lite', quality.name === 'low' || budget.strained); };
  showStrain();
  const watchTier = createTierWatch(quality); let nextWatch = 0;
  let frameMs = 16.7, stopped = false, timeOfDay = 16;
  const ctx = {
    renderer, scene, camera, canvas, bus, quality, postprocessing, frameDrivenStory: true,
    gameplayNow: () => ctx.net?.mode === 'offline' ? storyStart + ctx.clock.time * 1000 : gameClock.now(),
    engine: { fieldStats: fieldStats.snapshot, getFps: () => 1000 / frameMs, getRenderWidth: () => postprocessing.field.x, getRenderHeight: () => postprocessing.field.y },
    input: createInput(canvas, bus), collision: new CollisionWorld(),
    clock: { time: 0, dt: 0, frame: 0 }, params: new URLSearchParams(location.search),
    addUpdate(fn, order = 50) { const item = { fn, order }; updaters.push(item); updaters.sort((a,b) => a.order-b.order); return () => { const i = updaters.indexOf(item); if(i >= 0) updaters.splice(i,1); }; },
    setLoading(p, label) { bus.emit('loading', { p, label }); },
    render: { sun, distant, hemi, addShadowCaster(mesh) { mesh.castShadow = quality.shadows; }, removeShadowCaster(mesh) { mesh.castShadow = false; }, get timeOfDay() { return timeOfDay; }, setTimeOfDay(h) { timeOfDay = h; }, setTimeScale() {}, attachCamera() {}, setWeather(kind, intensity) { bus.emit('world:weather', { kind, intensity }); }, setRegionGrade() {} },
  };
  window.__aetherion = ctx;
  ctx.render.sceneDepth = postprocessing.depthTexture;
  const gate = createProgramGate(renderer, scene, camera, () => postprocessing.sceneTarget);
  ctx.render.gate = gate;
  ctx.render.warm = createWarm(renderer, scene, camera, () => postprocessing.sceneTarget, gate.pass);
  // Source ability shaders sample the unfiltered equirectangular HDR directly;
  // the world's filtered PMREM texture is a different layout and cannot replace it.
  // Collected behind the game once somebody is playing; a visit that never gets past the title downloads nothing more.
  ctx.offline = createOfflineFill({ handheld: quality.handheld || isTouch(), retired: RETIRED_CACHES, busy: () => !!document.getElementById('ui')?.classList.contains('in-combat') });
  ctx.input.setEnabled(false);
  let redraw = true;
  // Commit resizes inside the next draw. Mobile address bars can send many
  // resizes between frames, including a transient zero-height viewport.
  let pendingSize = true;
  function resize() { pendingSize = redraw = true; }
  function applySize() {
    if (!innerWidth || !innerHeight) return;
    pendingSize = false;
    const ratio = fieldPixelRatio(quality, innerWidth, innerHeight, devicePixelRatio, budget.scale, budget.strained);
    postprocessing.resize(innerWidth, innerHeight, ratio, canvasPixelRatio(quality, innerWidth, innerHeight, devicePixelRatio));
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  }
  applySize(); addEventListener('resize', resize);
  canvas.addEventListener('pointermove', e => { scene.pointerX = e.clientX; scene.pointerY = e.clientY; });
  let recovery, menuPaused = false, unavailable = false, worldVisible = false;
  let last = performance.now();
  const syncPause = () => ctx.net?.setPaused(menuPaused || unavailable || !worldVisible);
  const display = watchDisplay({
    canvas, document, window,
    onSuspend() {
      unavailable = true;
      consecutive = false;
      ctx.input.setEnabled(false);
      syncPause();
      ctx.net?.checkpoint();
    },
    onResume() {
      last = performance.now();
      budget.reset();
      resize();
      // The title has no world or input to resume.
      if (!worldVisible) finishResume();
    },
    onLoss() {
      recovery ??= retryNotice('Recovering graphics… If the view stays blank, you can reload.');
      envTarget.dispose();
      postprocessing.contextLost();
      gate.reset();
      releaseInstanceBindings(scene);
      invalidateLights();
      bus.emit('render:lost');
    },
    onRestore(losses) {
      if (quality.handheld || losses > 1) postprocessing.disable();
      const lit = scene.environment === envTarget.texture;
      envTarget = roomLight();
      if (lit) scene.environment = envTarget.texture;
      bus.emit('render:restored');
    },
  });
  ctx.engine.displayStats = display.stats;
  /** From here on nothing new is linked while a frame waits for it. All that is there now has its programs. */
  function openGate() { const there = []; scene.traverse((o) => { if (o.material) there.push(o); }); gate.pass(there); gate.on = true; }
  function finishResume() {
    if (!display.presented()) return;
    if (worldVisible && !gate.on) openGate();
    unavailable = false;
    syncPause();
    ctx.input.setEnabled(!!ctx.dispose);
    recovery?.remove();
    recovery = null;
  }
  const offPause = bus.on('ui:pause', ({ paused }) => { menuPaused = !!paused; syncPause(); });
  const trial = /^(maple|sun)$/.test(ctx.params.get('fieldtest')) ?
    (await import('./core/fieldTrial.js')).prepareTrial(ctx) : null;
  ctx.ui = await UI.init(ctx);
  ctx.net = await Net.init(ctx);
  // Three schedules its next animation frame after the callback returns.
  // Never let a failed pass strand a blank surface with no recovery controls.
  renderer.setAnimationLoop(now => {
    if (stopped || display.blocked) return;
    if (renderer.getContext().isContextLost()) return display.lose();
    try { draw(now); }
    catch (error) {
      if (renderer.getContext().isContextLost()) return display.lose();
      console.error('[render] Frame interrupted', error);
      stopped = true;
      unavailable = true;
      syncPause();
      ctx.net.checkpoint();
      ctx.input.setEnabled(false);
      recovery ??= retryNotice('The frame could not be displayed.');
    }
  });
  function draw(now) {
    if(stopped) return;
    const raw = now - last; last = now;
    if (document.hidden || !innerWidth || !innerHeight) return;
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
    const playing = !unavailable && !ctx.net?.paused && !ctx.cinematicActive;
    if (playing && consecutive) {
      fieldStats.record(raw);
      if (budget.sample(raw) !== null) { postprocessing.lean = budget.lean; showStrain(); resize(); }
      if (now > nextWatch) { nextWatch = now + 1000; const lower = watchTier(frameMs, budget.spent); if (lower) bus.emit('quality:learned', { from: quality.name, to: lower }); }
    }
    if (pendingSize) applySize();
    consecutive = playing;
    const simDt = unavailable || ctx.net?.paused ? 0 : dt;
    ctx.clock.dt = simDt; ctx.clock.time += simDt; ctx.clock.frame++;
    ctx.input.poll();
    // Keep menu navigation alive while the local simulation and presentation are frozen.
    for(const u of updaters) if (simDt > 0 || u.order <= 0 || u.order >= 60) u.fn(simDt);
    if (simDt > 0) ctx.net.advanceStory();
    ctx.lens?.update();
    if (!frozen || redraw || ctx.lens?.moving) {
      const p = ctx.actors?.player?.position ?? camera.position;
      trackKeyLight(p, ctx.render.keyOffset ?? atmosphere.sunOffset, camera);
      try { postprocessing.render(simDt, ctx.vfx?.renderPasses); }
      catch (error) {
        if (!postprocessing.enabled || renderer.getContext().isContextLost()) throw error;
        console.warn('[render] Switching to direct output', error);
        renderer.resetState();
        renderer.setRenderTarget(null);
        postprocessing.disable();
        applySize();
        renderer.render(scene, camera);
      }
      if (renderer.getContext().isContextLost()) return display.lose();
      gate.flush();
      if (display.waiting) finishResume();
      redraw = false;
    }
    ctx.input.endFrame();
  }
  ctx.setLoading(1, 'Your covenant awaits');
  if (import.meta.env?.PROD) setTimeout(() => ctx.offline.ahead(), 1500);
  const character = await ctx.ui.chooseCharacter();
  ctx.offline.enter();
  const leave = noteVisit();
  ctx.character = character;
  const center = OATH_BY_ID[character.oath].center;
  ctx.setLoading(.1, 'Shaping the continent');
  const sourceEnvironmentReady = import('three/addons/loaders/HDRLoader.js').then(({ HDRLoader }) =>
    new HDRLoader().loadAsync(quality.handheld || quality.name === 'low' || quality.name === 'medium' ?
    './assets/spruit-mobile.hdr' : sourceEnvironmentUrl)).then(texture => {
    texture.mapping = THREE.EquirectangularReflectionMapping;
    ctx.sourceEnvironmentTexture = texture;
  }).catch(error => console.warn('[abilities] Source reflection environment unavailable', error));
  const [{ initWorld }, { initActors }, { initVFX }, { initCitizens }, { initAquatic }, { initElementalWeather }, { initOpenWorld }, { initAtmosphere }, { initSurfaceState }, { initLens }, Combat] = await Promise.all([
    import('./three/world.js'), import('./three/actors.js'), import('./three/vfx.js'),
    import('./three/citizens.js'), import('./three/aquatic.js'), import('./three/elementalWeather.js'),
    import('./three/openworld.js'), import('./three/atmosphere.js'),
    import('./three/surfaceState.js'), import('./three/lens.js'), import('./combat/index.js'), ctx.ui.loadScreens?.(),
    import('@shared/eteru/index.js'), // matrix-sync: last in the list; Eteru casts answer by id for remote casts and the combat log
  ]);
  ctx.world = await initWorld(ctx);
  const atmosphere = initAtmosphere(ctx);
  ctx.surface = initSurfaceState(ctx);
  Object.defineProperty(ctx.render, 'timeOfDay', { get: () => atmosphere.timeOfDay, configurable: true });
  ctx.render.setTimeOfDay = (hour) => {
    atmosphere.setTimeOfDay(hour); atmosphere.update(0);
    const p = ctx.actors?.player?.position ?? camera.position;
    trackKeyLight(p, ctx.render.keyOffset ?? atmosphere.sunOffset, camera);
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
  if (postprocessing.passes?.blur) postprocessing.passes.blur.bodies = (each) => ctx.actors.forEach(each);
  ctx.lens = initLens(ctx);
  ctx.combat = await Combat.init(ctx);
  const objectiveBeacon = initObjectiveBeacon(ctx);
  const disposeOathlight = initOathlight(ctx);
  ctx.openworld = initOpenWorld(ctx);
  ctx.citizens = initCitizens(ctx);
  ctx.aquatic = initAquatic(ctx);
  // wildlife
  import('./three/wildlife/index.js').then((m) => { if (!stopped) ctx.wildlife = m.initWildlife(ctx); }).catch((error) => console.warn('[wildlife] unavailable', error));
  import('./three/caravans.js').then((m) => { if (!stopped) ctx.caravans = m.initCaravans(ctx); }).catch((error) => console.warn('[caravans] unavailable', error));
  import('./three/beasts/index.js').then((m) => { if (!stopped) m.initBeasts(ctx); }).catch((error) => console.warn('[beasts] unavailable', error));
  // the war grounds
  import('./three/warGround.js').then((m) => { if (!stopped) ctx.warGround = m.initWarGround(ctx); }).catch((error) => console.warn('[war ground] unavailable', error));
  ctx.elementalWeather = initElementalWeather(ctx);
  // the named dungeons, their doors outside and the hall one is in; then the towns and villages between the capitals
  const openDungeons = () => import('./three/dungeons/index.js').then((m) => { if (!stopped) ctx.dungeons = m.initDungeons(ctx); return import('./three/places/index.js'); }).then((m) => { if (!stopped) ctx.places = m.initPlaces(ctx); return import('./three/town/index.js'); }).then((m) => { if (!stopped) ctx.town = m.initTown(ctx); }).catch((error) => console.warn('[dungeons] unavailable', error));
  bus.emit('game:character', character);
  ctx.setLoading(.86, 'Joining the realm');
  await ctx.net.connect(character);
  openDungeons();
  // Keep the offline world still while the chosen hero finishes loading.
  ctx.net.setPaused(true);
  ctx.setLoading(.94, 'Preparing your arrival');
  const spawn = ctx.actors.player?.position;
  await Promise.all([
    ctx.actors.ready?.(),
    ctx.vfx.prepare?.(ctx.combat.hotbar), ctx.vfx.fx?.signatures?.prepare(OATH_BY_ID[ctx.character?.oath]?.element),
    ctx.world.architecture.prepare(spawn),
    // A resumed hero may be far from the initial oath. Restore missing ground
    // around that position without waiting for distant terrain.
    spawn && ctx.world.ready(spawn.x, spawn.z, { nearOnly: true }),
  ]);
  ctx.world.update(0);
  scene.add((await import('./combat/strike-warning.js')).warningSamples());
  // Everything that stands ready, shown or not, is linked behind the loading screen.
  await ctx.render.warm(scene, 6000, 200);
  openGate();
  // What a first ride, a first cast and a first blow need is made ready in spare frames from here on.
  import('./three/first-use.js').then((m) => { if (!stopped) ctx.rehearsal = m.createRehearsal(ctx); }).catch((error) => console.warn('[first use] not prepared', error));
  worldVisible = true;
  last = performance.now();
  frameMs = 16.7;
  ctx.setLoading(1, 'The ward is calling');
  if (ctx.params.get('cinematic') !== '0' && !ctx.resumingStory) {
    await ctx.ui.beginArrival();
    try { await playArrival(ctx, character); } catch (error) { console.warn('[arrival] Continuing to the realm', error); }
  }
  ctx.ui.enterGame(); ctx.input.setEnabled(!unavailable);
  bus.emit('game:start', character);
  if (quality.gpu === 'software') ctx.ui.toast?.('This browser draws without the graphics card, so the picture is kept simple. Turning on hardware acceleration in its settings makes the game sharper and faster.', 'info', 12000);
  if (quality.spared) ctx.ui.toast?.('Your device closed the game last time, so it now runs with lighter graphics. You can change this in Settings.', 'info', 12000);
  const fillSoon = setTimeout(() => ctx.offline.run().catch(() => {}), 20000);
  syncPause();
  ctx.dispose = () => {
    leave();
    clearTimeout(fillSoon); ctx.offline.dispose();
    display.dispose();
    trial?.dispose();
    recovery?.remove();
    stopped = true; renderer.setAnimationLoop(null); ctx.net.disconnect?.();
    ctx.wildlife?.dispose(); ctx.beasts?.dispose(); ctx.caravans?.dispose(); // wildlife
    ctx.dungeons?.dispose(); ctx.places?.dispose(); ctx.town?.dispose();
    ctx.elementalWeather.dispose(); ctx.aquatic.dispose(); ctx.citizens.dispose(); ctx.warGround?.dispose(); ctx.openworld.dispose();
    disposeOathlight(); objectiveBeacon.dispose(); ctx.input.dispose?.(); ctx.ui.dispose?.(); ctx.ui.audio?.dispose?.(); offPause();
    ctx.combat.dispose?.(); ctx.vfx.dispose?.(); ctx.actors.dispose?.(); ctx.surface.dispose(); atmosphere.dispose(); ctx.world.dispose?.();
    ctx.sourceEnvironmentTexture?.dispose(); ctx.lens?.dispose(); postprocessing.dispose(); envTarget.dispose(); renderer.dispose(); removeEventListener('resize', resize);
  };
  trial?.start();
}
startClient().catch(err => {
  console.error(err);
  window.__aetherion?.bus.emit('fatal', err);
  if (err?.graphics) graphicsNotice(err.graphics.message);
  else if (!err?.plain) retryNotice('The realm could not open.');
});
// Nothing here can be fixed by a lower setting, so none is offered.
function graphicsNotice(message) {
  const box = document.createElement('section'); box.id = 'no-graphics'; box.setAttribute('role', 'alert');
  box.style.cssText = 'position:fixed;inset:0;display:grid;place-content:center;gap:16px;justify-items:center;text-align:center;color:#f4eee1;background:#0d1015;padding:24px;font:17px/1.5 system-ui;z-index:2147483647';
  const title = document.createElement('h1'); title.textContent = 'Aetherion cannot start in this browser'; title.style.cssText = 'font-size:24px;margin:0';
  const text = document.createElement('p'); text.textContent = message; text.style.cssText = 'max-width:34em;margin:0';
  const again = document.createElement('button'); again.textContent = 'Try again'; again.style.cssText = 'padding:12px 20px;cursor:pointer'; again.onclick = () => location.reload();
  box.append(title, text, again); document.body.append(box);
}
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
