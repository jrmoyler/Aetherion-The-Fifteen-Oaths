import { arenaFloor, simplifyRig, trimRings } from './RenderBudget.js';
import { activeBonus, duelRecovery } from '../../../../presets/eteru/gameplay.js';
import { secondPolish } from './secondPolish.js';
import { firstPolish } from './firstPolish.js';
import { AtelierCache, hasLimitedGraphicsMemory } from '../atelier/AtelierCache.js';
import { Vector3, MathUtils } from 'three';

const floorCasts = new Map([['collective/blink', 0.52], ['atlas/recall', 0.57]]);
const verticalCasts = new Map([
  ['matrix-atelier/pilgrimstairs', 1.68], ['matrix-atelier/brimminggrail', 1.74],
  ['matrix-atelier/tidalterrace', 1.23], ['matrix-atelier/bitter-capsule', 1.6],
  ['matrix-expansion/false-victory', 1.05], ['matrix-expansion/thunderhead-parasite', 1.73],
  ['matrix-expansion/glacier-bell', 2.3], ['matrix-expansion/spatial-excision', 1.52],
  ['matrix-atelier/eyewall-iris', 1.4], ['matrix-atelier/leeward-ladder', 1.33],
  ['matrix-expansion/heliostat-verdict', 1.22], ['matrix-expansion/mass-weft', 2.74],
  ['matrix-expansion/skyhook-draft', 1.38], ['matrix-expansion/martyrs-accord', 1.78],
  ['matrix-expansion/equivalence-engine', 1], ['matrix-expansion/hematite-arsenal', 1.3],
  ['codex/riftpendulum', 1.45], ['codex/moment', 2.35], ['codex/vectorhalo', 1.35],
  ['codex/kinethalo', 1.16], ['codex/quietus', .92],
  ['linear/ice', 1.18], ['linear-ext/portal', 1.25], ['linear-ext/kraken', 3.4],
  ['linear-ext/earth', 1.65], ['casting/dragon', 3.4],
  ['linear-extended/quake', 3.0], ['linear-extended/astral', 1.53],
  ['handcast/frost', 2.6], ['handcast/toxic', 1.5], ['vfx-shots-2/blades', 2.7],
  ['codex/rotor', 2.3], ['codex/whisperwell', 2.15], ['codex/magnetar', 2.55],
  ['codex/veinlattice', 1.35], ['codex/sigilgate', 2.6], ['codex/secondself', 1.85],
  ['codex/pendulum', 2.45], ['codex/stasisbell', 1.3], ['codex/mindlattice', 1.3],
  ['codex/hoarfrost', 1.57], ['codex/shearwall', 1.84],
  ['codex/seraph', 2.0], ['codex/brine', 2.5], ['codex/vortexbell', 2.15],
  ['codex/briar', 1.55], ['codex/dustmarch', 2.1], ['codex/whiteout', 1.5],
  ['matrix-new/obsidianwall', 1.8],
  ['matrix-expansion/pressure-inversion', 1],
]);

import { Renderer } from './Renderer.js';
import { Time } from './Time.js';
import { CameraRig } from './CameraRig.js';
import { frame } from './FrameUniforms.js';

import { Environment } from '../world/Environment.js';
import { Ground } from '../world/Ground.js';
import { DustMotes } from '../world/DustMotes.js';
import { ContactShadows } from '../world/ContactShadows.js';

import { AssetLoader } from '../loaders/AssetLoader.js';
import { getStoneTextures } from '../loaders/StoneTextures.js';
import { buildSerpentGeometry } from '../assets/SerpentGeometry.js';
import { SandboxCharacter } from '../sandbox/SandboxCharacter.js';
import { Locomotion } from '../sandbox/Locomotion.js';
import { AssetLoader as CharacterAssets } from '../vendor/linear-ext/loaders/AssetLoader.js';
import { settings as characterSettings } from '../vendor/linear-ext/config/settings.js';
import { VENDOR_PACKS, loadVendorRuntime } from '../sandbox/vendors.js';
import { DummyField } from '../combat/DummyField.js';
import { bodyLease } from '../sandbox/BodyLease.js';

import { InputManager } from '../input/InputManager.js';
import { TouchControls } from '../input/TouchControls.js';
import { AimController } from '../input/AimController.js';

import { ParticleEngine } from '../particles/ParticleEngine.js';
import { LightPool } from '../effects/LightPool.js';
import { DecalSystem } from '../effects/GroundDecals.js';
import { BurstSystem } from '../effects/BurstSphere.js';
import { CameraShake } from '../effects/CameraShake.js';
import { ScreenFlash } from '../effects/ScreenFlash.js';

import { AbilityManager } from '../abilities/AbilityManager.js';
import { PostProcessing } from '../postprocessing/PostProcessing.js';

import { HUD, LoadingScreen } from '../ui/HUD.js';
import { Editor } from '../ui/Editor.js';

import { settings, ELEMENTS, ELEMENT_META } from '../config/settings.js';
import { NATIVE_GROUPS } from '../config/sandbox.js';

/** Seconds a cast may hold the caster's body hidden or reshaped. */
const BODY_LEASE_LIMIT = 6;

const HDR_URL = './hdri/spruit_sunrise.hdr';
const SERPENT_URL = './models/snake.glb';

/** Hand the page back for one frame, so the loading veil can repaint. */
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));

/**
 * Poll `test` once a frame until it passes or `timeout` runs out.
 *
 * Resolves either way: everything this waits on during boot is an optimisation,
 * and a slow download must not be able to hold the loading screen up forever.
 */
async function waitFor(test, timeout) {
  const deadline = performance.now() + timeout;
  while (!test() && performance.now() < deadline) await nextFrame();
}

/**
 * Application root: owns every subsystem and the frame loop.
 *
 * The wiring is deliberately one-directional — App builds the systems, hands the
 * ability manager a context object of the shared services, and then does nothing
 * but order the per-frame updates. No subsystem reaches back into App.
 *
 * The interaction is a single loop: select and arm an ability (Q / E), swing the
 * ground arrow with the mouse, click to fire. `AimController` owns the targeting
 * and emits one `cast` event; App turns that into an ability, a heading for the
 * character and a cooldown.
 *
 * ## The sandbox
 *
 * This is the one place every ability can be cast. Abilities are addressed by
 * `uid` — `<pack>/<id>`. The native ones (Collective Originals, Matrix New,
 * Ability Atlas) run on this engine's own pool. The 44 from the five source
 * repos run on their own engines, vendored verbatim under `src/vendor/` and
 * loaded on first use (`sandbox/vendors.js`), each sharing this scene, camera,
 * lights, character and dummies. Selecting an ability swaps in the aim
 * indicator of the engine it belongs to; everything else is common.
 */
export class App {
  constructor(canvas) {
    // Arena defaults only. Keep the original portable presets intact and
    // let editor changes and imported presets take precedence after startup.
    Object.assign(settings.crosscut, {
      bladeThickness: .19, bladeFade: .58, bladeWisp: .48, debrisCount: 168
    });
    Object.assign(settings.hollowvolley, {
      dustRate: 72, dustOpacity: .39, seedGlow: .94, seedRim: .29
    });
    Object.assign(settings.slingvolley, {
      dustOpacity: .35, stoneFresnel: .71, stoneSpinDust: 17, blurOpacity: .17, landPuffs: 7
    });
    firstPolish(settings);
    secondPolish(settings);
    this.canvas = canvas;
    this.time = new Time();
    this._resetVisibilityClock = () => this.time.reset();
    document.addEventListener('visibilitychange', this._resetVisibilityClock);
    this.elapsed = 0;
    this.paused = false;
    this._raf = 0;

    /**
     * Seconds left before each ability can be armed again. Per element, so
     * spending one slot never locks the other out.
     */
    this.cooldowns = new Map();
    /**
     * Sandbox rule: every cast fires the moment it is asked for. Cooldowns are
     * still tracked (the HUD sweeps them) but never hold a cast back. Turn off
     * to play with the authored cooldowns.
     */
    this.freeCast = new URLSearchParams(location.search).get('cooldowns') !== '1';
    /** uids whose first instance has been built and drawn once. */
    this._warmed = new Set();
    this.atelierCache = hasLimitedGraphicsMemory(navigator) ? new AtelierCache() : null;
    /** Background warm-up state (see `warmEverything`). */
    this.warmup = { done: 0, total: 0, running: false, finished: false };
    /** Real time (ms) of the last player cast; the warm-up keeps out of its way. */
    this._lastCastAt = 0;
    /** uid → native group pack, so a native id can be addressed by uid. */
    this.nativePack = new Map();
    for (const group of NATIVE_GROUPS) for (const id of group.ids) this.nativePack.set(id, group.pack);

    /* ---- core ---- */
    this.renderer = new Renderer(canvas);
    this.rig = new CameraRig(canvas);
    this.camera = this.rig.camera;

    this.environment = new Environment(this.renderer, this.camera);
    this.scene = this.environment.scene;

    /* ---- world ---- */
    this.ground = new Ground(this.environment);
    if (this.renderer.budget.lean) {
      this.leanFloor = arenaFloor(this.ground.uniforms);
      this.ground.mesh.material = this.leanFloor;
    }
    this.dust = new DustMotes();
    if (this.renderer.budget.lean) this.dust.points.geometry.setDrawRange(0, 480);
    this.contactShadows = new ContactShadows(this.renderer, { size: 2.6, height: 2.4, blur: 2.0 });

    this.scene.add(this.ground.mesh, this.dust.points, this.contactShadows.group);
    this.dust.setPixelRatio(this.renderer.gl.getPixelRatio());

    /* ---- shared VFX services ---- */
    this.particles = new ParticleEngine(this.scene);
    this.lights = new LightPool(this.scene);
    this.decals = new DecalSystem(this.scene);
    this.bursts = new BurstSystem(this.scene);
    this.shake = new CameraShake(this.rig);
    this.flash = new ScreenFlash();

    /* ---- what the abilities are aimed at ---- */
    // Most abilities never hear about these: the field reads the casts instead
    // (`DummyField#applyHits`). The one exception is a cast that picks its own
    // targets, which needs to *ask* who is standing nearby — so the field is
    // built before the manager and handed over in its context.
    this.dummies = new DummyField(this.environment);
    this.scene.add(this.dummies.group);
    // Sparks when an archetype shrugs a blow off — set once the bursts exist.

    /**
     * Geometry that had to be loaded rather than generated, keyed by name.
     *
     * Handed to the abilities by reference and filled in by `load()`: the pools
     * build their instances lazily, on the first cast of an ability, which is
     * long after the assets have landed.
     */
    this.models = {};

    this.dummies.fx = { bursts: this.bursts };

    this.abilities = new AbilityManager({
      scene: this.scene,
      camera: this.camera,
      environment: this.environment,
      particles: this.particles,
      lights: this.lights,
      decals: this.decals,
      bursts: this.bursts,
      shake: this.shake,
      flash: this.flash,
      dummies: this.dummies,
      budget: this.renderer.budget,
      models: this.models
    });

    /* ---- character ---- */
    // The Linear Ext pack's controller (see SandboxCharacter). Its settings
    // block is the one the editor's Character folder edits.
    settings.character = characterSettings.character;
    this.character = new SandboxCharacter(this.environment);
    this.scene.add(this.character.root);
    this.abilities.ctx.character = this.character;
    this.abilities.ctx.retireVisual = fx => this.retireVisual(fx);
    this.retired = [];

    /* ---- the five source engines, hosted on demand ---- */
    /** pack → runtime, once loaded. */
    this.runtimes = new Map();
    /** pack → in-flight load. */
    this._runtimeLoads = new Map();
    /** What is in the slot: { uid, pack, id, runtime|null }. */
    this.slot = null;

    /* ---- input & targeting ---- */
    this.input = new InputManager(canvas);
    this.aim = new AimController(this.camera);
    this.scene.add(this.aim.object3D);

    /* ---- moving the caster: WASD / arrows, Shift runs, Space dashes ---- */
    this.locomotion = new Locomotion({
      character: this.character,
      input: this.input,
      camera: this.camera,
      dummies: this.dummies,
      particles: this.particles,
      decals: this.decals,
      shake: this.shake
    });
    this.touch = new TouchControls(this);

    /* ---- post ---- */
    this.post = new PostProcessing(this.renderer, this.scene, this.camera);

    /* ---- UI ---- */
    this.loading = new LoadingScreen();
    this.hud = new HUD(document.getElementById('hud'));
    this.editor = new Editor({
      onClear: () => this.clearEffects(),
      onToast: (message) => this.hud.showToast(message)
    });

    this._bindEvents();
    this.select(this.uidOf(ELEMENTS[0]), { silent: true, prepare: false });

    this._focusPoint = new Vector3();
  }

  /** The ability currently in the slot. */
  get element() {
    return this.abilities.selected;
  }

  /* ------------------------------------------------------------------ */

  _bindEvents() {
    this.renderer.onResize((width, height, pixelRatio) => {
      this.rig.resize(width, height);
      this.post.setSize(width, height, pixelRatio);
      this.dust.setPixelRatio(pixelRatio);
    });
    // The GPU took the context away (see Renderer#_onLost): veil the arena with
    // a plain word on what is happening rather than leaving it black, and lift
    // the veil once every body can be drawn again.
    this.renderer.onContextChange = (lost) => {
      if (lost) this.loading.veil('Restoring graphics…', { reloadAfter: 12000 });
      else this.loading.unveil();
    };

    this.input.on('pointer:move', (pointer) => {
      this.aim.point(pointer);
      for (const runtime of this.runtimes.values()) runtime.aim.point(pointer);
    });
    this.input.on('pointer:confirm', (pointer) => {
      const runtime = this.slot?.runtime;
      if (runtime?.capturesPointer?.()) {
        runtime.pointerFire(true);
        return;
      }
      this.activeAim.point(pointer);
      this.activeAim.confirm();
    });
    window.addEventListener('pointerup', (event) => {
      if (event.button === 0) for (const runtime of this.runtimes.values()) runtime.pointerFire?.(false);
    });
    this.input.on('action', (action, slot) => this._handleAction(action, slot));

    this.aim.on('cast', (origin, direction, distance) => this._cast(origin, direction, distance));
    this.aim.on('reject', () => this.hud.showToast('Too close — aim further out'));
    this.aim.object3D.visible = true;

    this.hud.onAbility = (element) => this.armAbility(element);
  }

  _handleAction(action, slot) {
    switch (action) {
      case 'ability': {
        const element = ELEMENTS[slot];
        if (!element) break;
        const uid = this.uidOf(element);
        // Pressing the *same* key again puts an armed cast away, as it does in a
        // MOBA; pressing a different one swaps the slot without disarming.
        if (this.activeAim.isArmed && uid === this.slot?.uid) {
          this.activeAim.cancel();
          this.territory?.disarm();
        }
        else this.arm(uid);
        break;
      }
      case 'cancel':
        this.territory?.disarm();
        this.activeAim.cancel();
        break;
      case 'toggleHelp':
        this.hud.toggleHelp();
        break;
      case 'toggleEditor':
        this.editor.toggle();
        this.eteru?.edit(this.eteru.rows.get(this.slot?.uid));
        break;
      case 'clear':
        this.clearEffects();
        this.hud.showToast('Effects cleared');
        break;
      case 'resetDummies':
        this.dummies.reset();
        this.hud.showToast('Targets reset');
        break;
      case 'boost':
      case 'magic':
      case 'fire':
        this.runAction('linear-ext', action);
        break;
      case 'cycle': {
        // [ and ] walk the whole roster (native groups, then each hosted pack).
        // A pack whose engine is not loaded yet stands in as one entry; landing
        // on it loads the engine and takes its first (or, going back, last) ability.
        const all = ELEMENTS.map((id) => this.uidOf(id));
        if (this.expansionLive) all.push(...this.expansionLive.byUid.keys());
        for (const pack of Object.keys(VENDOR_PACKS)) {
          const runtime = this.runtimes.get(pack);
          if (runtime) for (const id of runtime.ids) all.push(`${pack}/${id}`);
          else all.push(`${pack}/*`);
        }
        if (this.eteru) all.push(...this.eteru.rows.keys());
        const at = all.indexOf(this.slot?.uid);
        const next = all[(at + slot + all.length) % all.length];
        const pick = async () => {
          let uid = next;
          if (uid.endsWith('/*')) {
            const runtime = await this.loadRuntime(uid.slice(0, -2));
            const ids = runtime.ids;
            uid = `${runtime.pack}/${slot < 0 ? ids[ids.length - 1] : ids[0]}`;
          }
          await this.arm(uid);
          this.hud.showToast(`${uid} · ${this.describe(uid)?.label ?? ''}`, 2600);
        };
        pick().catch((error) => console.error(error));
        break;
      }
      case 'togglePause':
        this.paused = !this.paused;
        this.hud.setPaused(this.paused);
        this.hud.showToast(this.paused ? 'Paused — the editor still applies' : 'Resumed');
        break;
      default:
        break;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Addressing                                                          */
  /* ------------------------------------------------------------------ */

  /** The uid of a native id ('tempest' → 'collective/tempest'). */
  uidOf(id) {
    return this.expansionLive?.byId.get(id)?.uid ?? `${this.nativePack.get(id) ?? 'native'}/${id}`;
  }

  /** Split a uid; native packs resolve to no runtime. */
  parse(uid) {
    const cut = uid.indexOf('/');
    const pack = uid.slice(0, cut);
    const expansion = this.expansionLive?.byUid.get(uid);
    const id = expansion?.ID ?? uid.slice(cut + 1);
    const native = !!expansion || this.nativePack.get(id) === pack;
    return { uid, pack, id, native };
  }

  /** The aim indicator of whatever is in the slot. */
  get activeAim() {
    return this.slot?.runtime?.aim ?? this.aim;
  }

  /** Native element in the slot, for code paths that predate the sandbox. */
  get element() {
    return this.abilities.selected;
  }

  /** Everything the hosted engines share with this one. */
  get _vendorHost() {
    return {
      scene: this.scene,
      camera: this.camera,
      environment: this.environment,
      lights: this.lights,
      shake: this.shake,
      flash: this.flash,
      dummies: this.dummies,
      character: this.character,
      frame,
      settings,
      input: this.input,
      // The WebGPU packs draw on a canvas stacked over this one.
      canvas: this.renderer.gl.domElement,
      renderer: this.renderer,
      // Raised mechanic terrain, so every renderer shares one ground.
      terrain: () => this.combat?.mechanics?.presentation?.terrainRoots?.() ?? []
    };
  }

  /** Load (once) the engine of a source pack. */
  loadRuntime(pack, { quiet = false } = {}) {
    if (this.runtimes.has(pack)) return Promise.resolve(this.runtimes.get(pack));
    if (this._runtimeLoads.has(pack)) return this._runtimeLoads.get(pack);
    const loadingNotice = quiet ? null : this.hud.showToast(`Loading ${VENDOR_PACKS[pack]?.title ?? pack}…`, 4000);
    const job = loadVendorRuntime(pack, this._vendorHost).then((runtime) => {
      firstPolish(runtime.settings, pack);
      this.runtimes.set(pack, runtime);
      this.combat?._wrapRuntime(runtime);
      runtime.aim.on('cast', (origin, direction, distance) => this._castVendor(runtime, origin, direction, distance));
      runtime.aim.on('reject', () => this.hud.showToast('Too close — aim further out'));
      // Its own editor folders, the originals, under one heading.
      const folder = this.editor.gui.addFolder(`▸ ${VENDOR_PACKS[pack]?.title ?? pack}`);
      runtime.buildEditor(folder);
      folder.foldersRecursive().forEach((f) => f.close());
      folder.close();
      return runtime;
    }).finally(() => {
      this._runtimeLoads.delete(pack);
      if (loadingNotice != null) this.hud.dismissToast(loadingNotice);
    });
    this._runtimeLoads.set(pack, job);
    return job;
  }

  /** Every uid currently castable (native + loaded engines). */
  get uids() {
    const out = ELEMENTS.map((id) => this.uidOf(id));
    if (this.expansionLive) out.push(...this.expansionLive.byUid.keys());
    for (const [pack, runtime] of this.runtimes) for (const id of runtime.ids) out.push(`${pack}/${id}`);
    if (this.eteru) out.push(...this.eteru.rows.keys());
    return out;
  }

  /**
   * Put an ability in the slot. Loads its engine if it has to, builds one
   * instance and draws it once (so the first cast does not hitch), and swaps
   * in the right aim indicator.
   */
  async select(uid, options = {}) {
    // Background warm-up yields to a selection the player is waiting on.
    this._selecting = (this._selecting ?? 0) + 1;
    try {
      return await this._select(uid, options);
    } finally {
      this._selecting -= 1;
      this._lastCastAt = performance.now();
    }
  }

  async _select(uid, options = {}) {
    if (this.combat) { this.combat.mechanics.selected = null; this.combat.mechanics.selectedUid = null; }
    const ref = this.parse(uid);
    const selection = this.pendingSelection = Symbol();
    const previous = this.activeAim;
    const row = this.eteru?.rows.get(uid);
    if (row) {
      await this.eteru.prepareCast(this.abilities, row);
      if (selection !== this.pendingSelection) return null;
    }

    if (ref.native) {
      if (!this.abilities.pools.has(ref.id)) throw new Error(`Unknown ability ${uid}`);
      if (ref.pack === 'matrix-atelier') this.atelierCache?.select(ref.id, this.abilities, this._warmed);
      this.slot = { ...ref, runtime: null };
      this.abilities.select(ref.id);
      this.aim.setElement(ref.id);
      this.hud.setElement(ref.id, options);
      if (!row && options.prepare !== false) this._prepare(uid, () => this.abilities.prewarm(ref.id));
    } else {
      if (!VENDOR_PACKS[ref.pack]) throw new Error(`Unknown pack ${ref.pack}`);
      const runtime = await this.loadRuntime(ref.pack);
      if (selection !== this.pendingSelection) return null;
      if (!runtime.ids.includes(ref.id)) throw new Error(`Unknown ability ${uid}`);
      this.slot = { ...ref, runtime };
      runtime.select(ref.id);
      if (options.prepare !== false) this._prepare(uid, () => runtime.prewarm(ref.id));
    }

    this.eteru?.edit(row);
    if (previous !== this.activeAim) {
      previous.cancel();
      previous.object3D.visible = false;
    }
    this.activeAim.object3D.visible = true;
    this.touch?.onSelect?.(uid);
    return this.describe(uid);
  }

  /** Presentation for a uid in the slot. */
  describe(uid = this.slot?.uid) {
    if (!uid) return null;
    const ref = this.parse(uid);
    if (ref.native) {
      const meta = ELEMENT_META[ref.id] ?? {};
      const block = settings[ref.id] ?? this.eteru?.rows.get(uid) ?? {};
      return { uid, pack: ref.pack, id: ref.id, label: meta.label, hint: meta.hint, cast: meta.cast, castAnim: block.castAnim, cooldown: block.cooldown };
    }
    const runtime = this.runtimes.get(ref.pack);
    return runtime ? { uid, pack: ref.pack, id: ref.id, ...runtime.meta(ref.id) } : { uid, pack: ref.pack, id: ref.id };
  }

  /**
   * Build an ability's first instance and draw it once, so its first cast does
   * not compile shaders mid-frame. Done once per uid: a second selection of the
   * same ability used to pay for a whole extra pipeline frame again.
   */
  _prepare(uid, build) {
    this._warmed ??= new Set();
    if (this._warmed.has(uid)) return;
    this._warmed.add(uid);
    const ability = build();
    if (ability?.group) this._warmDraw([ability.group]);
  }

  /**
   * Load every engine and warm every ability in the background, one at a time,
   * so that no cast ever waits on a download, a geometry build or a shader
   * compile. Each step is one extra pipeline draw at most, scheduled into idle
   * time and held off while something is being cast, so it never competes with
   * a cast in flight.
   *
   * `?warm=0` turns it off; devices reporting 2 GB of memory or less load the
   * engines but skip drawing every ability.
   */
  async warmEverything() {
    if (this.warmup.running || this.warmup.finished) return this.warmup;
    if (new URLSearchParams(location.search).get('warm') === '0') return this.warmup;
    this.warmup.running = true;
    // Safari does not expose deviceMemory. On touch devices with an unknown
    // budget, compile on selection instead of keeping the entire catalog hot.
    const lowMemory = hasLimitedGraphicsMemory(navigator);
    const idle = () => new Promise((resolve) => {
      const go = () => (window.requestIdleCallback ? requestIdleCallback(() => resolve(), { timeout: 250 }) : setTimeout(resolve, 16));
      // Keep out of a cast's way: wait until nothing has been cast for a moment.
      const check = () => (performance.now() - this._lastCastAt < 900 || this.isBusy() ? setTimeout(check, 200) : go());
      check();
    });
    // Every engine is loaded at boot; one that failed then gets a second try
    // here, before its abilities are warmed with everyone else's.
    for (const pack of Object.keys(VENDOR_PACKS)) {
      if (this.runtimes.has(pack)) continue;
      await idle();
      try {
        await this.loadRuntime(pack, { quiet: true });
      } catch (error) {
        console.warn(`[warm] ${pack}`, error);
      }
    }
    // Eteru builds its procedural geometry on demand, with no retained meshes.
    const uids = this.uids.filter(uid => !this.eteru?.rows.has(uid));
    this.warmup.total = uids.length;
    const warmOne = async (uid) => {
      if (this._warmed.has(uid)) {
        this.warmup.done += 1;
        return;
      }
      await idle();
      const ref = this.parse(uid);
      try {
        if (ref.native) {
          if (this.abilities.elements.includes(ref.id)) this._prepare(uid, () => this.abilities.prewarm(ref.id));
          else this._warmed.add(uid);
        } else {
          const runtime = this.runtimes.get(ref.pack);
          if (runtime) this._prepare(uid, () => runtime.prewarm(ref.id));
        }
      } catch (error) {
        console.warn(`[warm] ${uid}`, error);
      }
      this.warmup.done += 1;
    };
    // Low-memory devices keep every engine loaded but build abilities on use.
    if (!lowMemory) for (const uid of uids) await warmOne(uid);
    this.warmup.running = false;
    this.warmup.finished = true;
    return this.warmup;
  }

  /** Whether a cast is still playing out (the warm-up waits for quiet). */
  isBusy() {
    if (this._selecting > 0) return true;
    // A warm draw costs a frame; spend it while the caster stands still, not
    // mid-stride where a dropped frame reads as lag.
    const v = this.locomotion?.velocity;
    if (v && Math.hypot(v.x, v.z) > 0.2) return true;
    if (this.combat?.mechanics?.auto?._session) return true;
    if (this.abilities.active.length) return true;
    for (const runtime of this.runtimes.values()) if (runtime.active.length) return true;
    return false;
  }

  /** Select an ability and arm it, unless it is still cooling down. */
  async arm(uid = this.slot?.uid) {
    if (this.combat) { this.combat.mechanics.selected = null; this.combat.mechanics.selectedUid = null; }
    if (!uid) return false;
    if (uid !== this.slot?.uid) await this.select(uid);
    if (uid !== this.slot?.uid) return false;
    if (this.territory && !this.territory.allowed(uid)) {
      this.hud.showToast('Suppressed in this territory');
      return false;
    }
    const recovery = duelRecovery(this, uid);
    if (recovery > 0) {
      this.hud.showToast('Recovering · ' + recovery.toFixed(1) + ' s');
      return false;
    }
    if (this.freeCast) this.cooldowns.set(uid, 0);
    else if ((this.cooldowns.get(uid) ?? 0) > 0) {
      this.hud.showToast('Not ready');
      return false;
    }
    const runtime = this.slot.runtime;
    if (runtime?.isSummon(this.slot.id)) {
      const line = runtime.toggleSummon(this.slot.id, (id, seconds) => this.cooldowns.set(`${runtime.pack}/${id}`, Math.max(0, seconds)));
      if (line) this.hud.showToast(line, 3200);
      return runtime.lastSummonChanged;
    }
    if (runtime?.summonOut?.()) {
      this.hud.showToast('Recall the summon first');
      return false;
    }
    this.activeAim.arm();
    return true;
  }

  /** Whether any hosted pack has a summon out (it owns WASD and Space then). */
  _summonOut() {
    for (const runtime of this.runtimes.values()) if (runtime.summonOut?.()) return true;
    return false;
  }

  /** Back-compat for the HUD and native key slots. */
  armAbility(element = this.element) {
    return this.arm(this.uidOf(element));
  }

  selectAbility(element, options) {
    return this.select(this.uidOf(element), options);
  }

  /** A pack's non-slot action (the Linear Ext buffs). */
  async runAction(pack, action) {
    const runtime = await this.loadRuntime(pack);
    const buff = runtime.buffs?.[action]?.buff;
    const previous = buff?.active;
    const line = runtime.action?.(action);
    if (line) this.hud.showToast(line);
    return buff ? previous !== buff.active : !!line;
  }

  _cast(origin, direction, distance) {
    const element = this.element;
    if (duelRecovery(this, this.uidOf(element)) > 0) return;
    if (this.territory && !this.territory.allowed(this.uidOf(element))) return;
    this.territory?.aim(direction);
    this.abilities.cast(origin, direction, distance, element);
    this.cooldowns.set(this.uidOf(element), Math.max(0, settings[element].cooldown) * (this.framework?.cooldownScale() ?? 1));
    this._throwBody(this.aim.facing, settings[element].castAnim);
  }

  _castVendor(runtime, origin, direction, distance) {
    const id = this.slot?.runtime === runtime ? this.slot.id : null;
    if (!id) return;
    if (this.territory && !this.territory.allowed(runtime.pack + '/' + id)) return;
    this.territory?.aim(direction);
    runtime.cast(id, origin, direction, distance);
    const block = runtime.settings[id] ?? {};
    this.cooldowns.set(`${runtime.pack}/${id}`, Math.max(0, block.cooldown ?? 0) * (this.framework?.cooldownScale() ?? 1));
    this._throwBody(runtime.aim.facing, block.castAnim);
  }

  /** Snap onto the shot and throw the body into it, with the ability's own gesture. */
  _throwBody(facing, castAnim) {
    this._lastCastAt = performance.now();
    this.character.faceQuickly(facing);
    if (castAnim) this.character.playCast(castAnim);
    this.character.castLunge();
  }

  // Three releases a program as soon as its last material goes away.
  // Keep a short, bounded grace period for the next cast to bind the
  // shared programs. Nothing in this queue remains in the live scene.
  retireVisual(fx) {
    if (this.retired.length >= (this.renderer.budget.software ? 8 : 3)) this.retired.shift().dispose();
    this.retired.push(fx);
    clearTimeout(this.releaseTimer);
    this.releaseTimer = setTimeout(() => this.releaseVisuals(), this.renderer.budget.software ? 45000 : 2500);
  }

  releaseVisuals() {
    clearTimeout(this.releaseTimer);
    for (const fx of this.retired.splice(0)) fx.dispose();
  }

  clearEffects() {
    this.territory?.reset(this.territory.seed);
    this.combat?.mechanics.clear();
    this.combat?.spectacle?.clear();
    this.combat?.volumes?.clear();
    this.combat?.manager.clearTerrainEffects();
    this.catalyst?.reset();
    this.reactionLab?.reset?.();
    this.metamorphosis?.reset();
    this.worldState?.reset();
    this.aim.cancel();
    this.abilities.clear();
    for (const runtime of this.runtimes.values()) runtime.clear();
    this.particles.reset();
    this.decals.clear();
    this.bursts.clear();
    this.lights.reset();
    this.shake.reset();
    this.flash.reset();
  }

  /* ------------------------------------------------------------------ */

  /**
   * Load assets and every engine, warm the shader cache, then start the loop.
   *
   * The sandbox is one place: every engine that hosts a castable — the native
   * one and the seven source packs — is in the scene before the veil lifts, so
   * no selection or cast ever stops to download, parse or build an engine.
   * Everything that does not depend on the environment loads side by side.
   */
  async load() {
    const assets = new AssetLoader();

    this.loading.setProgress(0.05, 'Loading environment…');
    const hdr = await assets.loadHDR(HDR_URL);
    await this.environment.loadEnvironment(hdr);
    frame.uEnvMap.value = this.environment.equirect;

    const packs = Object.keys(VENDOR_PACKS);
    const jobs = [
      ['floor', this.ground.loadTextures(assets)],
      ['character', this.character.load(new CharacterAssets())],
      ['targets', this.dummies.load(assets)],
      ...packs.map((pack) => [VENDOR_PACKS[pack].title, this.loadRuntime(pack, { quiet: true })])
    ];
    let settled = 0;
    const pending = new Set(jobs.map(([name]) => name));
    const report = () => {
      const next = pending.values().next().value;
      this.loading.setProgress(0.1 + 0.75 * (settled / jobs.length), next ? `Loading ${next}…` : 'Loading…');
    };
    report();
    const results = await Promise.allSettled(jobs.map(([name, job]) => job.finally(() => {
      settled += 1;
      pending.delete(name);
      report();
    })));
    // The floor, caster and targets are the sandbox itself; a failed source
    // engine is retried on first use instead of taking the whole page down.
    results.forEach((result, i) => {
      if (result.status === 'fulfilled') return;
      const [name] = jobs[i];
      if (i < 3) throw result.reason;
      console.warn(`[boot] ${name} did not load; it will retry on first use`, result.reason);
    });

    // How the caster's body looks at rest; see _keepBodyVisible.
    if (this.renderer.budget.lean) {
      const cpu = this.renderer.budget.software;
      await Promise.all([
        simplifyRig(this.dummies.source, cpu ? 600 : 2600),
        simplifyRig(this.character.root, cpu ? 2100 : 6000)
      ]);
      this.contactShadows.group.visible = false;
    }
    this._bodyRest = this.character.root?.scale.clone() ?? null;

    await this._precompile(0.85, 0.99);

    this.loading.setProgress(1, 'Ready');
    this._introShot();
    this.loading.hide();
    this.hud.reveal();

    this.start();
  }

  /**
   * The establishing shot: as the veil fades, the camera starts high and wide
   * and glides down and round onto the caster, so the arena arrives rather
   * than appears. It is the rig's own zoom easing and orbit damping doing the
   * move, so any input takes over at once. Off for reduced motion, under
   * automation (captures expect the resting frame) and with `?intro=0`.
   */
  _introShot() {
    const params = new URLSearchParams(location.search);
    if (params.get('intro') === '0' || navigator.webdriver) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const { camera, controls } = this.rig;
    const SWING = 0.55; // radians round the caster the shot starts from
    const RISE = 0.2; // radians higher than the resting angle
    // Start off to one side and above the resting framing…
    const offset = camera.position.clone().sub(controls.target);
    const radius = offset.length();
    const theta = Math.atan2(offset.x, offset.z) + SWING;
    const phi = MathUtils.clamp(Math.acos(MathUtils.clamp(offset.y / radius, -1, 1)) - RISE, 0.15, Math.PI / 2);
    camera.position.set(
      controls.target.x + radius * Math.sin(phi) * Math.sin(theta),
      controls.target.y + radius * Math.cos(phi),
      controls.target.z + radius * Math.sin(phi) * Math.cos(theta)
    );
    controls.update();
    // …and let the orbit's own damping carry it back, while the zoom eases in.
    controls.rotateLeft(SWING);
    controls.rotateUp(-RISE);
    this.rig.distance = settings.camera.distance * 2.3;
  }

  /**
   * Build every ability and draw it once, behind the loading veil.
   *
   * This used to be a single `WebGLRenderer#compileAsync` over the scene, and it
   * was doing close to nothing, for two separate reasons.
   *
   * The first is that **the abilities were not in the scene yet.** Their pools
   * are lazy, so at that point not one ability object existed and there was
   * nothing of theirs to compile.
   *
   * The second would have bitten even if they had been: **three compiles a
   * program for the state a material is drawn in, and `compile` guesses that
   * state from the render target that happens to be bound.** The program cache
   * key carries `outputColorSpace` and `toneMapping`, and both differ between
   * drawing to the canvas (sRGB, ACES) and drawing into the composer's HDR
   * target (linear, none) — which is the only way this app ever draws. Every
   * program that call produced was keyed for a render that never happens, and
   * was compiled a second time on the first real frame. The light counts have
   * the same problem: the distortion pass renders with the camera restricted to
   * one layer, so its materials want a *no point lights* variant that a compile
   * against the full camera never asks for.
   *
   * So the warm-up is a real frame from the real pipeline instead — depth
   * prepass, distortion pass, shadow map, composer — with the ability revealed
   * inside it. That pays up front, one ability at a time, for everything the
   * first cast used to pay for mid-fight: the geometry generation, the program
   * compiles for all four passes, and the first upload of every vertex buffer.
   *
   * @param {number} from progress ratio to start the labels at
   * @param {number} to   progress ratio to finish on
   */
  async _precompile(from, to) {
    // Abilities are built when they are selected (see `select`), not here:
    // there are 78 of them across six engines, and a boot that compiled every
    // one would keep the loading veil up for minutes.
    const elements = [];
    // Impact-only shaders: these are built on the first decal or shell of each
    // kind, which is a second hitch a moment after the first cast's.
    const releaseDecals = this.decals.prewarm();
    const releaseBursts = this.bursts.prewarm();

    // The arrow and the zone circle are hidden until the first arm, so they
    // would otherwise compile on the first press of Q.
    this._warmDraw([this.aim.object3D]);

    const warmed = [];
    for (let i = 0; i < elements.length; i++) {
      const element = elements[i];
      this.loading.setProgress(
        from + (to - from) * (i / elements.length),
        `Compiling ${ELEMENT_META[element]?.label ?? element}…`
      );
      // Both halves below block the main thread for as long as they take, so
      // yield first or the veil never shows a single one of these labels.
      await nextFrame();

      const ability = this.abilities.prewarm(element);
      if (!ability) continue;
      warmed.push(ability.group);
      this._warmDraw([ability.group]);
    }

    // Building the Monolith Rift is what *starts* the cathedral scan
    // downloading (loaders/StoneTextures.js), and a texture is uploaded to the
    // GPU by the first draw that binds it after its image lands — which would
    // be the first cast again, decoding four JPEGs mid-frame. So wait for them
    // and draw once more. Everything else on this pass is already compiled;
    // this frame exists only to move bytes.
    void waitFor;
    void getStoneTextures;

    releaseDecals();
    releaseBursts();
  }

  /**
   * One full pipeline frame with `roots` forced visible.
   *
   * Visibility and frustum culling are both overridden, because three skips an
   * invisible subtree outright and a culled mesh never reaches `setProgram` —
   * either one would leave a shader for the first cast to compile. Only what
   * this call changed is put back, so a mesh that was hidden by its own
   * constructor stays hidden.
   *
   * @param {THREE.Object3D[]} roots
   */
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

    // Idle warm-up can run after the visible frame. Keep its forced-visible
    // meshes in the composer's buffers, even when the main loop is paused.
    const composer = this.post.composer;
    const screen = composer.renderToScreen;
    try {
      composer.renderToScreen = false;
      this.renderer.gl.shadowMap.needsUpdate = true;
      this.contactShadows.render(this.scene);
      this.post.sync(this.elapsed, this.flash);
      this.post.render();
    } finally {
      composer.renderToScreen = screen;
      for (const node of hidden) node.visible = false;
      for (const node of culled) node.frustumCulled = true;
      this.renderer.gl.shadowMap.needsUpdate = true;
    }
    this.renderLayers();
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

  frame() {
    const gl = this.renderer.gl;
    gl.info.reset();

    this.time.wallDelta = null; // Deterministic capture clocks may override tick().
    const raw = this.time.tick();
    const dt = this.paused ? 0 : raw * settings.global.timeScale;
    this.elapsed += dt;

    /* ---- shared uniforms ---- */
    frame.uTime.value = this.elapsed;
    frame.uDelta.value = dt;
    frame.uShaderIntensity.value = settings.global.shaderIntensity;
    frame.uGlobalGlow.value = settings.global.glow;
    frame.uCameraNear.value = this.camera.near;
    frame.uCameraFar.value = this.camera.far;

    /* ---- simulation ---- */
    this.renderer.syncSettings();

    this.environment.setFocus(this.character.position.x, this.character.position.z);
    this.environment.update();

    // Walk first, so the aim and the ring below are anchored on where the
    // caster is *this* frame. A summon out owns WASD and Space instead.
    const aim = this.activeAim;
    const moveFrom = this.character.position.toArray();
    const worldTraction = this.worldState?.tractionAt ? this.worldState.tractionAt(moveFrom[0], moveFrom[2]) : 1;
    const territory = this.combat?.enabled && this.territory?.values('caster');
    this.locomotion.update(dt, {
      accelerationScale: territory?.acceleration ?? 1,
      localGravity: territory?.gravityVector,
      speedMultiplier: (this.combat?.enabled ? this.combat.mechanics.systems.speed('caster') * (territory?.movementSpeed ?? 1) : 1)
        * (1 + activeBonus(this.abilities.active, 'haste')),
      traction: Math.min(
        this.combat?.enabled ? this.combat.mechanics.systems.worldshape.tractionAt(moveFrom) : 1,
        worldTraction
      ),
      aiming: aim.isArmed,
      locked: this._summonOut(),
      abilities: this.abilities.active
    });

    if (this.combat?.enabled && dt > 0) {
      this.character.position.fromArray(this.combat.mechanics.movement(moveFrom, this.character.position.toArray()));
    }

    // Targeting runs on *real* time so the arrow keeps sweeping and animating
    // while the sandbox is paused — pausing freezes the effects, not the UI.
    aim.setOrigin(this.character.position);
    aim.update(raw);

    if (settings.character.turnToAim && aim.isArmed) {
      this.character.turnToward(aim.facing, settings.character.turnRate, raw);
    }
    this.character.update(dt);
    this._keepBodyVisible();
    if (this.combat?.enabled) {
      const systems = this.combat.mechanics.systems;
      const y = systems.worldshape.heightAt(this.character.position.toArray()) + systems.stance.airStepHeight('caster');
      // Never write a height that is not a number: the body would not be drawn.
      if (Number.isFinite(y)) this.character.position.y = y;
    }

    for (const [element, remaining] of this.cooldowns) {
      if (remaining > 0) this.cooldowns.set(element, Math.max(0, remaining - raw));
    }

    this.ground.update(this.elapsed, this.character ? this.character.position : null);
    this.dust.update(this.elapsed, this.character.position);

    const beforeAbilityMovement = this.character.position.toArray();
    this.abilities.update(dt);
    for (const runtime of this.runtimes.values()) runtime.update(dt, raw);
    // The Arch-Wizard (combat/duel): its brain, its body and its own casts.
    this.duel?.update(dt, raw);
    // Legacy movement casts run after locomotion; keep their destination out of solid terrain.
    if (this.combat?.enabled && dt > 0 && this.combat.mechanics.systems.worldshape.regions.size) {
      const terrain = this.combat.mechanics.systems.worldshape;
      const resolved = terrain.resolveAbilityMovement(beforeAbilityMovement, this.character.position.toArray());
      if (resolved[0] !== beforeAbilityMovement[0] || resolved[2] !== beforeAbilityMovement[2])
        resolved[1] = terrain.heightAt(resolved) + this.combat.mechanics.systems.stance.airStepHeight('caster');
      this.character.position.fromArray(resolved);
    }
    // The targets step first, then read the casts that were just advanced: a
    // body has to be standing in this frame's pose before it can be knocked
    // out of it.
    // Formations face away from the view (Line runs across it, Gauntlet away).
    this.camera.getWorldDirection(this.dummies.forward);
    this.dummies.forward.y = 0;
    if (this.dummies.forward.lengthSq() < 1e-6) this.dummies.forward.set(0, 0, -1);
    this.dummies.forward.normalize();
    const terrain = this.combat?.enabled ? this.combat.mechanics.systems.worldshape : null;
    this.dummies.update(dt, this.character.position, terrain?.regions.size ? terrain : null);
    this.dummies.applyHits(this.abilities.active);
    for (const runtime of this.runtimes.values()) runtime.afterBodies(dt, this.elapsed);
    // The CPU's hits on the dummies, then the referee's on the player.
    this.duel?.afterBodies(dt);
    this.duelPanel?.update(raw);
    // Every hit is in by now: the combat state steps and issues its reactions.
    const combatDelta = this.catalyst && !this.paused ? (this.time.wallDelta ?? raw) * settings.global.timeScale : dt;
    this.combat?.update(dt, combatDelta);
    // Project Genesis spatial elemental world state steps alongside UCSM.
    this.worldState?.update(dt, raw);
    // Project Metamorphosis (opt-in): mutated casts step after UCSM, Catalyst and Genesis.
    this.territory?.render();
    this.metamorphosis?.update(dt);
    // The Ability Framework (framework/SandboxFramework.js): composed casts, passives.
    this.framework?.update(dt);
    this.particles.flush();
    this.decals.update(dt);
    this.bursts.update(dt);
    this.lights.update(dt);

    /* ---- camera ---- */
    const focus = this.slot?.runtime?.focus ?? this.abilities.focus;
    if (focus?.position) this.rig.lookAt(focus.position, MathUtils.clamp(1 - (focus.u ?? 0) * 0.4, 0, 1));
    this.rig.setAnchor(this.character.position.x, 0, this.character.position.z);
    this.shake.update(raw);
    this.flash.update(raw);
    const framed = focus && this.slot?.uid;
    const tallEteru = focus?.row?.pack === 'eteru' && focus.row.scale === 'epic';
    this.rig.update(raw, tallEteru ? 2.4 : verticalCasts.get(framed), floorCasts.get(framed));
    this.foundryLive?.update();
    this.foundryTraining?.update(dt);

    this.contactShadows.setPosition(this.character.position.x, this.character.position.z);
    if (!this.leanFloor) this.contactShadows.render(this.scene);
    else this.ground.mesh.material = this.ground.uniforms.uWorldDebugMode.value ? this.ground.material : this.leanFloor;
    const particlesLive = trimRings(this.scene);

    /* ---- render ---- */
    // Exactly one cascade shadow update per frame (see Renderer).
    gl.shadowMap.needsUpdate = true;
    this.post.sync(this.elapsed, this.flash);
    if (this.leanFloor && this.abilities.active.every(a => a.row?.pack === 'eteru') &&
        ![...this.runtimes.values()].some(rt => rt.active.length)) {
      // Soft particles and elemental volumes sample the world's depth.
      if (particlesLive || (this.combat?.volumes?.active && !this.renderer.budget.software)) {
        this.post._renderDepth();
      } else if (this.combat?.volumes?.active) {
        // A software context can depth-test against the main framebuffer.
        // Do not read stale depth from a previous cinematic or hosted frame.
        for (const v of this.combat.volumes.live) v.mesh.material.uniforms.uHasDepth.value = 0;
      }
      gl.setRenderTarget(null);
      gl.render(this.scene, this.camera);
    } else this.post.render();
    // The WebGPU packs (VFX Shots) draw their stacked canvas over this frame.
    this.renderLayers();
    this.rig.clearImpulse();

    /* ---- readouts ---- */
    if (this.hud.embedded) return;
    for (const element of ELEMENTS) {
      this.hud.setCooldown(element, this.cooldowns.get(this.uidOf(element)) ?? 0, settings[element].cooldown);
    }
    this.hud.setArmed(this.activeAim.isArmed);
    this.hud.update(raw, () => ({
      particles:
        this.particles.countLive(this.elapsed) +
        [...this.runtimes.values()].reduce((total, runtime) => total + runtime.countParticles(this.elapsed), 0),
      calls: gl.info.render.calls,
      spikes: this.abilities.active.reduce((total, ability) => total + ability.instanceCount, 0),
      abilities: this.abilities.active.length + [...this.runtimes.values()].reduce((n, r) => n + r.active.length, 0)
    }));
  }

  /**
   * The caster is never left hidden or reshaped. A cast may hide or squeeze the
   * body only while it holds the body lease (sandbox/BodyLease.js); when no
   * cast holds it, the body is put back to how it loaded, whatever a cast
   * forgot to restore. A non-finite position is put back on the spot too.
   */
  _keepBodyVisible() {
    const root = this.character.root;
    if (!root) return;
    this._bodyRest ??= root.scale.clone();
    const p = this.character.position;
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) {
      p.copy(this._lastSafeBody ?? p.set(0, 0, 0));
    }
    (this._lastSafeBody ??= p.clone()).copy(p);
    if (bodyLease.owner) {
      // No cast keeps the body for more than a second or two. One that is
      // never stepped again (cleared, pooled, its engine swapped) would keep
      // it hidden for good, so the lease runs out.
      if (this._leaseOwner !== bodyLease.owner) {
        this._leaseOwner = bodyLease.owner;
        this._leaseSince = this.elapsed;
      }
      if (this.elapsed - this._leaseSince < BODY_LEASE_LIMIT) return;
      try { bodyLease.owner._releaseCharacter?.(); } catch (error) { console.warn('[body] lease release failed', error); }
      bodyLease.owner = null;
    }
    this._leaseOwner = null;
    if (!root.visible) root.visible = true;
    if (!root.scale.equals(this._bodyRest)) root.scale.copy(this._bodyRest);
  }

  /** Hosted engines that draw on their own canvas (the WebGPU layer) draw now. */
  renderLayers() {
    for (const runtime of this.runtimes.values()) runtime.afterRender?.();
  }

  /* ------------------------------------------------------------------ */

  dispose() {
    this.stop();
    document.removeEventListener('visibilitychange', this._resetVisibilityClock);
    this.reactionLab?.dispose?.();
    this.mutationLab?.dispose?.();
    this.metamorphosis?.dispose();
    this.catalyst?.dispose();
    this.worldState?.dispose();
    this.duelPanel?.dispose();
    this.duel?.dispose();
    this.expansionDev?.dispose();
    this.eteru?.dispose();
    this.expansionLive?.dispose();
    this.framework?.dispose();
    this.foundryLive?.dispose();
    this.foundryTraining?.dispose();
    this.territory?.dispose();
    this.combat?.dispose();
    this.input.dispose();
    this.aim.dispose();
    this.abilities.dispose();
    this.releaseVisuals();
    for (const runtime of this.runtimes.values()) runtime.dispose();
    this.particles.dispose();
    this.decals.dispose();
    this.bursts.dispose();
    this.lights.dispose();
    this.dummies.dispose();
    this.character.dispose();
    this.leanFloor?.dispose();
    this.ground.dispose();
    this.dust.dispose();
    this.contactShadows.dispose();
    this.post.dispose();
    this.environment.dispose();
    this.editor.dispose();
    this.rig.dispose();
    this.renderer.dispose();
  }
}
