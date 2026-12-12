import { Vector3, MathUtils } from 'three';

import { Renderer } from './Renderer.js';
import { Time } from './Time.js';
import { CameraRig } from './CameraRig.js';
import { frame } from './FrameUniforms.js';

import { Environment } from '../world/Environment.js';
import { Ground } from '../world/Ground.js';
import { RuneCircle } from '../world/RuneCircle.js';
import { PlanarReflection } from '../world/PlanarReflection.js';
import { Candles } from '../world/Candles.js';
import { Dummies } from '../world/Dummies.js';
import { DustMotes } from '../world/DustMotes.js';
import { ContactShadows } from '../world/ContactShadows.js';

import { AssetLoader } from '../loaders/AssetLoader.js';
import { preloadModels } from '../loaders/ModelCache.js';
import { CharacterController } from '../animation/CharacterController.js';

import { InputManager } from '../input/InputManager.js';
import { AimController } from '../input/AimController.js';

import { ParticleEngine } from '../particles/ParticleEngine.js';
import { LightPool } from '../effects/LightPool.js';
import { DecalSystem } from '../effects/GroundDecals.js';
import { FissureSystem } from '../effects/GroundFissures.js';
import { BurstSystem } from '../effects/BurstSphere.js';
import { CameraShake } from '../effects/CameraShake.js';
import { ScreenFlash } from '../effects/ScreenFlash.js';

import { AbilityManager } from '../abilities/AbilityManager.js';
import { PostProcessing } from '../postprocessing/PostProcessing.js';

import { HUD, LoadingScreen } from '../ui/HUD.js';
import { Editor } from '../ui/Editor.js';

import { settings, ELEMENTS } from '../config/settings.js';
import { rng } from '../utils/rng.js';

const HDR_URL = './hdri/spruit_sunrise.hdr';
const FIXED_DT = 1 / 60;
const ORIGIN = new Vector3(0, 0, 0);
const FORWARD = new Vector3(0, 0, 1);

/** Hand the page back for one frame, so the browser can paint/present. */
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));

/**
 * Application root: owns every subsystem, showcase mode, deterministic seek
 * and the render loop.
 *
 * Two interaction modes (toggle with key `M`, showcase ON by default):
 *  - **Showcase mode**: caster character hidden, fixed showcase camera preset,
 *    keys `1..9, 0` cast directly at world origin (0, 0, 0).
 *  - **MOBA mode**: caster visible with orbit camera, keys `1..9, 0` arm the
 *    far-cast zone circle and left-click casts at the aimed point.
 *
 * Deterministic seek (`?shot=<id>&t=<seconds>&hud=0`): casts `<id>` at the
 * origin in showcase mode, steps every simulation service at fixed `dt = 1/60`
 * until `t`, freezes, renders, and sets `window.__vfxReady = true`.
 */
export class App {
  constructor(canvas) {
    this.canvas = canvas;
    this.time = new Time();
    this.elapsed = 0;
    this.paused = false;
    this.showcase = true;
    this._raf = 0;
    this._characterLoaded = false;
    this._characterLoading = null;
    this._seenMaterials = new WeakSet();
    this._warnedLegacyMats = new Set();

    window.__vfxReady = false;

    /* ---- URL query parameters (?shot=<id>&t=<seconds>&hud=0[&az=<deg>&el=<deg>&dist=<mult>]) ---- */
    const params = new URLSearchParams(window.location.search);
    const requestedShot = params.get('shot');
    this.seekShot = requestedShot && ELEMENTS.includes(requestedShot) ? requestedShot : null;
    this.seekTime = Math.max(0, Number.parseFloat(params.get('t') ?? '0') || 0);
    this.hudHidden = params.get('hud') === '0';
    const azParam = params.get('az');
    const elParam = params.get('el');
    const parsedAz = azParam !== null ? Number.parseFloat(azParam) : Number.NaN;
    const parsedEl = elParam !== null ? Number.parseFloat(elParam) : Number.NaN;
    this.captureAz = Number.isFinite(parsedAz) ? parsedAz : null;
    this.captureEl = Number.isFinite(parsedEl) ? parsedEl : null;
    const parsedDist = Number.parseFloat(params.get('dist') ?? '');
    this.captureDist = Number.isFinite(parsedDist) && parsedDist > 0 ? parsedDist : 1;

    /** Per-shot cooldown timers (seconds remaining). */
    this.cooldowns = new Map(ELEMENTS.map((element) => [element, 0]));

    /* ---- core ---- */
    this.renderer = new Renderer(canvas);
    this.rig = new CameraRig(canvas);
    // Captures need the fixed showcase framing; live play gets a free camera.
    if (this.seekShot) this.rig.setLocked(true);
    this.camera = this.rig.camera;

    this.environment = new Environment(this.renderer, this.camera);
    this.scene = this.environment.scene;

    /* ---- GPU-dependent subsystems (constructed in load() after renderer.init()) ---- */
    this.runes = null;
    this.reflection = null;
    this.ground = null;
    this.candles = null;
    this.dummies = null;
    this.dust = null;
    this.contactShadows = null;
    this.particles = null;
    this.lights = null;
    this.decals = null;
    this.fissures = null;
    this.bursts = null;
    this.shake = null;
    this.flash = null;
    this.abilities = null;
    this.character = null;
    this.input = null;
    this.aim = null;
    this.post = null;
    this.editor = null;

    /* ---- boot UI ---- */
    this.loading = new LoadingScreen();
    this.hud = new HUD(document.getElementById('hud'));

    if (this.hudHidden) {
      this.loading.hideImmediate();
      this.hud.setVisible(false);
    }
  }

  /** Build GPU-dependent world, VFX, post and UI subsystems once WebGPU is ready. */
  _initSubsystems() {
    /* ---- world ---- */
    const maxAniso = this.renderer.gl.getMaxAnisotropy?.() ?? 8;
    this.runes = new RuneCircle(maxAniso);
    this.reflection = new PlanarReflection(this.renderer);
    this.ground = new Ground(this.environment, this.runes, this.reflection);
    this.candles = new Candles();
    this.dummies = new Dummies(this.environment);
    this.dust = new DustMotes();
    this.contactShadows = new ContactShadows(this.renderer, { size: 2.6, height: 2.4, blur: 2.0 });

    this.scene.add(
      this.ground.group,
      this.candles.group,
      this.dummies.group,
      this.dust.points,
      this.contactShadows.group
    );
    this.dust.setPixelRatio(this.renderer.gl.getPixelRatio());

    /* ---- shared VFX services ---- */
    this.particles = new ParticleEngine(this.scene);
    this.lights = new LightPool(this.scene);
    this.decals = new DecalSystem(this.scene);
    this.fissures = new FissureSystem(this.scene);
    this.bursts = new BurstSystem(this.scene);
    this.shake = new CameraShake(this.rig);
    this.flash = new ScreenFlash();

    this.abilities = new AbilityManager({
      scene: this.scene,
      camera: this.camera,
      environment: this.environment,
      particles: this.particles,
      lights: this.lights,
      decals: this.decals,
      fissures: this.fissures,
      bursts: this.bursts,
      shake: this.shake,
      flash: this.flash,
      runes: this.runes,
      dummies: this.dummies
    });

    /* ---- character ---- */
    this.character = new CharacterController(this.environment);
    this.scene.add(this.character.root);

    /* ---- input & targeting ---- */
    this.input = new InputManager(this.canvas);
    this.aim = new AimController(this.camera);
    this.scene.add(this.aim.object3D);

    /* ---- post ---- */
    this.post = new PostProcessing(this.renderer, this.scene, this.camera);

    /* ---- editor ---- */
    this.editor = new Editor({
      app: this,
      onClear: () => this.clearEffects(),
      onToast: (message) => this.hud.showToast(message)
    });

    if (this.hudHidden) {
      this.editor.setVisible(false);
    }

    this._bindEvents();
    this.selectAbility(this.seekShot ?? ELEMENTS[0], { silent: true });
    this.setShowcase(true, { silent: true });
    if (this._hasCaptureOrbit()) this._applyCaptureOrbit();
  }

  _hasCaptureOrbit() {
    return Boolean(this.seekShot && (this.captureAz !== null || this.captureEl !== null || this.captureDist !== 1));
  }

  /** Orbit the locked capture camera around the showcase target using `?az` / `?el` (degrees). */
  _applyCaptureOrbit() {
    const cam = settings.camera;
    const dx = cam.showcasePosX;
    const dy = cam.showcasePosY - cam.showcaseTargetY;
    const dz = cam.showcasePosZ;
    const radius = (Math.hypot(dx, dy, dz) || 1) * this.captureDist;
    const defaultAz = Math.atan2(dx, dz);
    const defaultEl = Math.asin(MathUtils.clamp(dy / radius, -1, 1));
    const az = this.captureAz !== null ? MathUtils.degToRad(this.captureAz) : defaultAz;
    const el =
      this.captureEl !== null
        ? MathUtils.degToRad(MathUtils.clamp(this.captureEl, 1, 89))
        : defaultEl;
    const horiz = radius * Math.cos(el);
    this.camera.position.set(
      horiz * Math.sin(az),
      cam.showcaseTargetY + radius * Math.sin(el),
      horiz * Math.cos(az)
    );
    this.camera.lookAt(0, cam.showcaseTargetY, 0);
    this.camera.updateMatrixWorld();
  }

  /** The shot currently selected in the bar. */
  get element() {
    return this.abilities?.selected ?? null;
  }

  /* ------------------------------------------------------------------ */

  _bindEvents() {
    this.renderer.onResize((width, height, pixelRatio) => {
      this.rig.resize(width, height);
      this.reflection.setSize(width, height, pixelRatio);
      this.post.setSize(width, height, pixelRatio);
      this.dust.setPixelRatio(pixelRatio);
    });

    this.input.on('pointer:move', (pointer) => {
      if (!this.showcase) this.aim.point(pointer);
    });
    this.input.on('pointer:confirm', (pointer) => {
      if (this.showcase) return;
      this.aim.point(pointer);
      this.aim.confirm();
    });
    this.input.on('action', (action, slot) => this._handleAction(action, slot));

    this.aim.on('cast', (origin, direction, distance) => this._cast(origin, direction, distance));
    this.aim.on('reject', () => this.hud.showToast('Too close — aim further out'));

    this.hud.onAbility = (element) => {
      if (this.showcase) this.castShowcase(element);
      else this.armAbility(element);
    };
  }

  _handleAction(action, slot) {
    switch (action) {
      case 'ability': {
        const element = ELEMENTS[slot] ?? this.element;
        if (this.showcase) {
          this.castShowcase(element);
        } else if (this.aim.isArmed && element === this.element) {
          this.aim.cancel();
        } else {
          this.armAbility(element);
        }
        break;
      }
      case 'resetCamera':
        if (this.showcase) this.rig.resetShowcaseView();
        break;
      case 'toggleShowcase':
        this.setShowcase(!this.showcase);
        break;
      case 'cancel':
        this.aim.cancel();
        break;
      case 'toggleHelp':
        this.hud.toggleHelp();
        break;
      case 'toggleEditor':
        this.editor.toggle();
        break;
      case 'clear':
        this.clearEffects();
        this.hud.showToast('Effects cleared');
        break;
      case 'togglePause':
        this.setPaused(!this.paused);
        break;
      default:
        break;
    }
  }

  /**
   * Toggle showcase mode (fixed camera, hidden caster, instant cast at origin)
   * vs MOBA caster mode (orbit camera, visible character, zone aiming).
   */
  setShowcase(enabled, options = {}) {
    this.showcase = Boolean(enabled);
    if (this.showcase) this.aim.cancel();

    this.character.root.visible = !this.showcase;
    this.contactShadows.group.visible = !this.showcase;
    this.rig.setShowcase(this.showcase);
    this.hud.setShowcase(this.showcase);

    if (!this.showcase && !this._characterLoaded) {
      this._ensureCharacterLoaded();
    }

    if (!options.silent) {
      this.hud.showToast(this.showcase ? 'Showcase mode' : 'MOBA caster mode');
    }
  }

  /** Put an ability in the slot. Both targeting and HUD follow. */
  selectAbility(element, options = {}) {
    if (!ELEMENTS.includes(element)) return;
    this.abilities.select(element);
    this.aim.setElement(element);
    this.hud.setElement(element, options);
  }

  /** Select and cast a shot directly at world origin (showcase mode). */
  castShowcase(element = this.element) {
    if (!ELEMENTS.includes(element)) return;
    if ((this.cooldowns.get(element) ?? 0) > 0) {
      this.hud.showToast('Not ready');
      return;
    }
    if (element !== this.element) this.selectAbility(element, { silent: true });
    this.abilities.cast(ORIGIN, FORWARD, 0, element);
    this._rememberCast(element, ORIGIN, FORWARD, 0);
    this.cooldowns.set(element, Math.max(0, settings[element].cooldown));
  }

  /** Select an ability and arm its targeting circle (MOBA mode). */
  armAbility(element = this.element) {
    if ((this.cooldowns.get(element) ?? 0) > 0) {
      this.hud.showToast('Not ready');
      return;
    }
    if (element !== this.element) this.selectAbility(element);
    this.aim.arm();
  }

  _cast(origin, direction, distance) {
    const element = this.element;
    this.abilities.cast(origin, direction, distance, element);
    this._rememberCast(element, origin, direction, distance);
    this.cooldowns.set(element, Math.max(0, settings[element].cooldown));

    this.character.setFacing(this.aim.facing);
    this.character.playCast(settings[element].castAnim);
    this.character.castLunge();
  }

  /* ------------------------------------------------------------------ */
  /* Timeline — what the Playback panel drives                           */
  /* ------------------------------------------------------------------ */

  /**
   * Deterministically re-simulate `shotId` from its cast to `t` seconds and
   * hold there (paused). Same path as the `?shot=&t=` capture harness: the RNG
   * is re-seeded and the whole simulation is stepped at a fixed 1/60 s, so a
   * given time always produces the same frame. The cast repeats where the last
   * one landed (origin in showcase mode, the aimed spot in MOBA mode).
   *
   * Because the cast is rebuilt, this also applies values a spell only reads
   * when it spawns.
   */
  seekTo(shotId = this.element, t = 0, { pause = true } = {}) {
    if (!ELEMENTS.includes(shotId)) return;
    const last = this._lastCast;
    const reuse = last && last.element === shotId && !this.showcase;

    this.clearEffects();
    this.elapsed = 0;
    frame.uTime.value = 0;
    frame.uDelta.value = 0;
    rng.seed(shotId);

    if (shotId !== this.element) this.selectAbility(shotId, { silent: true });
    if (reuse) {
      this.abilities.cast(last.origin, last.direction, last.distance, shotId);
    } else {
      this.abilities.cast(ORIGIN, FORWARD, 0, shotId);
      this._rememberCast(shotId, ORIGIN, FORWARD, 0);
    }

    const target = Math.max(0, t);
    const steps = Math.floor(target / FIXED_DT + 1e-6);
    const remainder = target - steps * FIXED_DT;
    for (let i = 0; i < steps; i++) this._stepSimulation(FIXED_DT);
    if (remainder > 1e-5) this._stepSimulation(remainder);
    // Zero-dt sync ensures `onUpdate(t, 0)` runs even when `t === 0`.
    this._stepSimulation(0);

    if (pause) this.setPaused(true, { silent: true });
  }

  /**
   * Length of a shot's cast in seconds (honours `global.lifetime`), or null if
   * it has never been cast this session.
   */
  shotDuration(shotId = this.element) {
    const focus = this.abilities?.focus;
    if (focus && focus.element === shotId) return focus.duration;
    return this._durations?.get(shotId) ?? null;
  }

  /** The shot under the playhead and how far into it we are, or null. */
  get playhead() {
    const focus = this.abilities?.focus;
    if (!focus) return null;
    return { element: focus.element, t: focus.t, duration: focus.duration };
  }

  setPaused(paused, { silent = false } = {}) {
    this.paused = Boolean(paused);
    if (!this.hudHidden) this.hud.setPaused(this.paused);
    this.editor?.refresh?.();
    if (!silent) {
      this.hud.showToast(this.paused ? 'Paused — the editor still applies' : 'Resumed');
    }
  }

  /** Replay the current shot from its first frame and run. */
  replay(shotId = this.element) {
    this.seekTo(shotId, 0, { pause: false });
    this.setPaused(false, { silent: true });
  }

  _rememberCast(element, origin, direction, distance) {
    const focus = this.abilities.focus;
    if (focus?.element === element) (this._durations ??= new Map()).set(element, focus.duration);
    this._lastCast = {
      element,
      origin: origin.clone(),
      direction: direction.clone(),
      distance
    };
  }

  clearEffects() {
    this.aim.cancel();
    this.abilities.clear();
    this.particles.reset();
    this.decals.clear();
    this.fissures.clear();
    this.bursts.clear();
    this.lights.reset();
    this.shake.reset();
    this.flash.reset();
    this.runes.reset();
    this.dummies.resetAll();
  }

  /* ------------------------------------------------------------------ */

  async _ensureCharacterLoaded(assets = null) {
    if (this._characterLoaded) return;
    if (!this._characterLoading) {
      const loader = assets ?? new AssetLoader();
      this._characterLoading = this.character.load(loader).then(() => {
        this._characterLoaded = true;
      });
    }
    return this._characterLoading;
  }

  /** Load assets, warm the shader cache, then run deterministic seek or live loop. */
  async load() {
    this.loading.setProgress(0.02, 'Initializing WebGPU…');
    await this.renderer.init();
    this._initSubsystems();

    const assets = new AssetLoader();

    this.loading.setProgress(0.05, 'Loading environment…');
    const hdr = await assets.loadHDR(HDR_URL);
    await this.environment.loadEnvironment(hdr);
    frame.uEnvMap.value = this.environment.equirect;

    this.loading.setProgress(0.35, 'Loading floor…');
    await this.ground.loadTextures(assets);

    // Skip the rigged character FBX during headless `?shot` captures where the
    // caster is hidden in showcase mode; it still loads lazily if `M` is pressed.
    if (!this.seekShot) {
      this.loading.setProgress(0.5, 'Loading character…');
      await this._ensureCharacterLoaded(assets);
    }

    // Shot models (Blender GLBs) must be cached before _precompile builds the abilities.
    this.loading.setProgress(0.55, 'Loading models…');
    await preloadModels();

    await this._precompile(0.6, 0.99);

    if (!this.hudHidden) {
      // Pay the first backdrop-blur composite now, not on the first cast.
      await this.hud.warmUp();
      this.loading.setProgress(1, 'Ready');
      this.loading.hide();
      this.hud.reveal();
    }

    if (this.seekShot) {
      await this._seekAndFreeze(this.seekShot, this.seekTime);
    } else {
      this.start();
      await nextFrame();
      await nextFrame();
      window.__vfxReady = true;
    }
  }

  /**
   * Deterministic seek for `?shot=<id>&t=<seconds>`:
   * resets RNG and simulation clock, casts `<id>` at world origin in showcase
   * mode, steps every simulation subsystem at fixed `dt = 1/60` up to `targetT`,
   * freezes, starts the paused render loop so WebGPU keeps presenting the frame,
   * and signals `window.__vfxReady = true`.
   */
  async _seekAndFreeze(shotId, targetT) {
    this.setShowcase(true, { silent: true });
    if (this._hasCaptureOrbit()) this._applyCaptureOrbit();
    this.seekTo(shotId, targetT);

    this._render(0);
    this.start();

    // Wait for two RAF cycles so the composited canvas is guaranteed presented.
    await nextFrame();
    await nextFrame();
    window.__vfxReady = true;
  }

  /**
   * Build every ability and compile its shaders behind the loading veil so the
   * first cast costs what the fiftieth does.
   */
  async _precompile(from, to) {
    const span = to - from;

    this.loading.setProgress(from, 'Building abilities…');
    await nextFrame();

    const releaseDecals = this.decals.prewarm();
    const releaseBursts = this.bursts.prewarm();
    const releaseFissures = this.fissures.prewarm(
      Math.min(8, Math.max(1, Math.ceil(settings.fissures.life / 1.5)))
    );

    const roots = [this.aim.object3D];
    for (const element of this.abilities.elements) {
      for (const ability of this.abilities.prewarm(element)) roots.push(ability.group);
    }

    this.loading.setProgress(from + span * 0.1, 'Compiling shaders…');
    await this.post.compileAsync();

    this.loading.setProgress(from + span * 0.9, 'Warming up…');
    await nextFrame();
    this._warmDraw(roots);

    releaseDecals();
    releaseBursts();
    releaseFissures();
  }

  /**
   * Dev-only guard: warn once if any legacy non-node ShaderMaterial is added to
   * the scene (WebGPURenderer requires NodeMaterial / TSL). Never hides objects.
   */
  _warnLegacyShaderMaterials(includeHidden = false) {
    if (!import.meta.env?.DEV) return;
    const seen = this._seenMaterials;
    const warned = this._warnedLegacyMats;
    const check = (mat, obj) => {
      if (!mat || seen.has(mat)) return;
      seen.add(mat);
      if (mat.isShaderMaterial && !mat.isNodeMaterial) {
        const label = mat.name?.trim() || `${mat.type}:${obj.name || obj.type}`;
        if (!warned.has(label)) {
          warned.add(label);
          console.warn(
            `[WebGPU] Non-node ShaderMaterial detected (${label}); WebGPURenderer requires NodeMaterial / TSL.`
          );
        }
      }
    };
    const walk = (obj) => {
      const mat = obj.material;
      if (!mat) return;
      if (Array.isArray(mat)) {
        for (let i = 0; i < mat.length; i++) check(mat[i], obj);
      } else {
        check(mat, obj);
      }
    };
    if (includeHidden) this.scene.traverse(walk);
    else this.scene.traverseVisible(walk);
  }

  _warmDraw(roots) {
    const hidden = [];
    const culled = [];

    for (const root of roots) {
      root.traverse((node) => {
        if (node.visible === false) {
          node.visible = true;
          hidden.push(node);
        }
        if (node.frustumCulled === true) {
          node.frustumCulled = false;
          culled.push(node);
        }
      });
    }

    this._warnLegacyShaderMaterials(true);
    if (!this.showcase) this.contactShadows.render(this.scene);
    this.environment.sun.shadow.needsUpdate = true;
    this.reflection.updateCamera(this.camera);
    this.post.renderDepth();
    this.abilities.preRender?.(this.renderer.gl, this.camera, this.reflection.reflectCamera);
    this.reflection.render(this.scene, this.camera, [this.ground.mesh, this.contactShadows.group]);
    this.post.sync(this.elapsed, this.flash);
    this.post.render();

    for (const node of hidden) node.visible = false;
    for (const node of culled) node.frustumCulled = true;
  }

  start() {
    this.time.reset();
    const loop = () => {
      this._raf = requestAnimationFrame(loop);
      this.frame();
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    cancelAnimationFrame(this._raf);
  }

  /* ------------------------------------------------------------------ */

  /** Advance all simulation state by `dt` seconds (deterministic when `dt` is fixed). */
  _stepSimulation(dt) {
    this.elapsed += dt;

    frame.uTime.value = this.elapsed;
    frame.uDelta.value = dt;
    frame.uShaderIntensity.value = settings.global.shaderIntensity;
    frame.uGlobalGlow.value = settings.global.glow;
    frame.uCameraNear.value = this.camera.near;
    frame.uCameraFar.value = this.camera.far;

    if (!this.showcase) {
      this.character.update(dt);
    }

    this.environment.updateSky(this.elapsed);
    this.runes.update(this.elapsed);
    this.candles.update(this.elapsed);
    this.ground.update(this.elapsed);
    this.dust.update(this.elapsed, this.showcase ? ORIGIN : this.character.position);

    this.abilities.update(dt);
    this.particles.flush();
    this.decals.update(dt);
    this.fissures.update(dt);
    this.bursts.update(dt);
    this.lights.update(dt);
    this.shake.update(dt);
    this.flash.update(dt);
  }

  /** Update lighting, camera and execute the full render pipeline. */
  _render(cameraDt) {
    const gl = this.renderer.gl;
    gl.info.reset();

    this.renderer.syncSettings();

    const focusOrigin = this.showcase ? ORIGIN : this.character.position;
    this.environment.setFocus(focusOrigin.x, focusOrigin.z);
    this.environment.update();

    if (!this.showcase) {
      const focus = this.abilities.focus;
      if (focus) this.rig.lookAt(focus.position, MathUtils.clamp(1 - focus.u * 0.4, 0, 1));
      this.rig.setAnchor(this.character.position.x, 0, this.character.position.z);
    }
    this.rig.update(cameraDt);
    if (this.showcase && this._hasCaptureOrbit()) {
      this._applyCaptureOrbit();
      if (this.rig.shakeOffset.lengthSq() > 0) {
        this.camera.position.add(this.rig.shakeOffset);
        this.camera.rotateZ(this.rig.shakeRoll);
        this.camera.updateMatrixWorld();
      }
    }

    this._warnLegacyShaderMaterials(false);
    if (!this.showcase) {
      this.contactShadows.setPosition(this.character.position.x, this.character.position.z);
      this.contactShadows.render(this.scene);
    }

    this.environment.sun.shadow.needsUpdate = true;
    this.reflection.updateCamera(this.camera);
    this.post.renderDepth();
    this.abilities.preRender?.(gl, this.camera, this.reflection.reflectCamera);
    this.reflection.render(this.scene, this.camera, [this.ground.mesh, this.contactShadows.group]);
    this.post.sync(this.elapsed, this.flash);
    this.post.render();
  }

  /**
   * Adaptive render-resolution controller with hysteresis (no oscillation).
   * Measures real frame duration via EMA and steps renderScale in [0.6..1.0].
   * Disabled completely during deterministic `?shot=` captures.
   */
  _updateAdaptiveResolution() {
    if (this.seekShot) return;

    if (!settings.global.adaptiveResolution) {
      if (this.renderer.renderScale !== 1.0) {
        this.renderer.setRenderScale(1.0);
        this._adaptStepIdx = 4;
      }
      this._adaptLastNow = 0;
      return;
    }

    if (this.paused) {
      this._adaptLastNow = 0;
      return;
    }

    const now = performance.now();
    if (!this._adaptLastNow) {
      this._adaptLastNow = now;
      this._adaptWarmup = 4;
      this._adaptStepIdx = 4; // 0->0.6, 1->0.7, 2->0.8, 3->0.9, 4->1.0
      this._adaptLastChange = now;
      this._adaptLastUp = 0;
      this._adaptUpHoldMs = 2000;
      this._adaptAboveMs = 0;
      this._adaptBelowMs = 0;
      this._adaptSmoothedMs = null;
      return;
    }

    const frameMs = now - this._adaptLastNow;
    this._adaptLastNow = now;

    // Ignore tab-switch pauses or spurious 0ms ticks
    if (frameMs <= 1 || frameMs > 250) return;

    if (this._adaptWarmup > 0) {
      this._adaptWarmup--;
      this._adaptSmoothedMs = frameMs;
      return;
    }

    const alpha = 0.14;
    this._adaptSmoothedMs =
      this._adaptSmoothedMs == null
        ? frameMs
        : this._adaptSmoothedMs + (frameMs - this._adaptSmoothedMs) * alpha;

    const targetFps = Math.max(20, Math.min(120, settings.global.targetFps || 55));
    const targetMs = 1000 / targetFps;
    const downThreshMs = targetMs * 1.08; // below ~92.5% of targetFps (e.g. <51 fps for 55)
    const upThreshMs = targetMs * 0.94;   // headroom threshold (works even under 60 Hz vsync)

    if (this._adaptSmoothedMs > downThreshMs) {
      this._adaptAboveMs += frameMs;
      this._adaptBelowMs = 0;
      if (this._adaptStepIdx > 0 && this._adaptAboveMs >= 360 && now - this._adaptLastChange >= 360) {
        const drop = this._adaptSmoothedMs > targetMs * 1.42 && this._adaptStepIdx >= 2 ? 2 : 1;
        if (this._adaptLastUp > 0 && now - this._adaptLastUp < 4500) {
          this._adaptUpHoldMs = Math.min(8000, this._adaptUpHoldMs * 1.75);
        }
        this._adaptStepIdx = Math.max(0, this._adaptStepIdx - drop);
        const nextScale = Math.round((0.6 + this._adaptStepIdx * 0.1) * 10) / 10;
        this.renderer.setRenderScale(nextScale);
        this._adaptLastChange = now;
        this._adaptAboveMs = 0;
        this._adaptSmoothedMs = targetMs;
      }
    } else if (this._adaptSmoothedMs < upThreshMs) {
      this._adaptBelowMs += frameMs;
      this._adaptAboveMs = 0;
      if (
        this._adaptStepIdx < 4 &&
        this._adaptBelowMs >= this._adaptUpHoldMs &&
        now - this._adaptLastChange >= this._adaptUpHoldMs
      ) {
        this._adaptStepIdx++;
        const nextScale = Math.round((0.6 + this._adaptStepIdx * 0.1) * 10) / 10;
        this.renderer.setRenderScale(nextScale);
        this._adaptLastChange = now;
        this._adaptLastUp = now;
        this._adaptBelowMs = 0;
        this._adaptSmoothedMs = targetMs;
      }
    } else {
      // Hysteresis deadband: gently decay accumulators without changing scale
      this._adaptAboveMs = Math.max(0, this._adaptAboveMs - frameMs * 0.5);
      this._adaptBelowMs = Math.max(0, this._adaptBelowMs - frameMs * 0.5);
    }
  }

  frame() {
    this._updateAdaptiveResolution();
    const raw = this.time.tick();
    const dt = this.paused ? 0 : raw * settings.global.timeScale;

    if (!this.showcase) {
      // Targeting runs on real time so the indicator keeps animating while paused.
      this.aim.setOrigin(this.character.position);
      this.aim.update(raw);

      if (settings.character.turnToAim && this.aim.isArmed) {
        this.character.turnToward(this.aim.facing, settings.character.turnRate, raw);
      }
    }

    for (const [element, remaining] of this.cooldowns) {
      if (remaining > 0) this.cooldowns.set(element, Math.max(0, remaining - raw));
    }

    this._stepSimulation(dt);
    this._render(raw);

    if (!this.hudHidden) {
      const gl = this.renderer.gl;
      for (const element of ELEMENTS) {
        this.hud.setCooldown(element, this.cooldowns.get(element) ?? 0, settings[element].cooldown);
      }
      this.hud.setArmed(!this.showcase && this.aim.isArmed);
      this.hud.update(raw, () => ({
        particles: this.particles.countLive(this.elapsed),
        calls: gl.info.render.drawCalls,
        spikes: this.abilities.active.reduce((total, ability) => total + ability.instanceCount, 0),
        abilities: this.abilities.active.length
      }));
    }
  }

  /* ------------------------------------------------------------------ */

  dispose() {
    this.stop();
    this.input?.dispose();
    this.aim?.dispose();
    this.abilities?.dispose();
    this.particles?.dispose();
    this.decals?.dispose();
    this.fissures?.dispose();
    this.bursts?.dispose();
    this.lights?.dispose();
    this.character?.dispose();
    this.ground?.dispose();
    this.runes?.dispose();
    this.reflection?.dispose();
    this.candles?.dispose();
    this.dummies?.dispose();
    this.dust?.dispose();
    this.contactShadows?.dispose();
    this.post?.dispose();
    this.environment?.dispose();
    this.editor?.dispose();
    this.rig?.dispose();
    this.renderer?.dispose();
  }
}
