/**
 * Hosts one VFX Shots pack (vendored verbatim) on the WebGPU layer.
 *
 * Built on the same `createRuntime` every other source pack uses — the pack's
 * own AbilityManager, ParticleEngine, DecalSystem, BurstSystem, AimController,
 * settings and editor — with the parts a WebGPU pack needs swapped in:
 *
 *   - its systems live in the layer's scene (GpuLayer), not the sandbox's;
 *   - its `dummies` are the sandbox bodies through ShotDummies;
 *   - its `runes` are its own RuneCircle, drawn as a decal under the shot;
 *   - its `lights` are its own pool, lighting the layer, mirrored into the
 *     sandbox pool so the arena glows with the spell;
 *   - shake and flash are the sandbox's (the classes are the same code);
 *   - only the frame uniforms that mean the same in both renderers (clock,
 *     light direction) are copied from the sandbox; depth, resolution, camera
 *     range and HDR come from the layer.
 *
 * Every cast is a far cast on the pack's own zone circle, exactly as in the
 * pack's caster mode.
 */
import { Vector3 } from 'three';
import { createRuntime } from '../createRuntime.js';
import { getGpuLayer } from './GpuLayer.js';
import { ShotDummies } from './ShotDummies.js';
import { RuneDecal } from './RuneDecal.js';

const _centre = new Vector3();
/** Marks an ability (pooled, so reused) whose update already runs in its own zone. */
const IN_ZONE = Symbol('shotZone');

/** Host frame keys that mean the same thing to a WebGPU pack. */
const SHARED_FRAME = ['uTime', 'uDelta', 'uLightDir'];

/**
 * @param {object} spec createRuntime's spec, plus:
 * @param {object} spec.packModules { LightPool, FissureSystem, RuneCircle, SpellPanel, preloadModels, LAYER }
 * @param {boolean} [spec.ownLethal] the pack reports its lethal moment itself (onSpellHit)
 * @param {'hardware'|'linear'} [spec.depth] how its soft particles read scene depth
 */
export async function createShotRuntime(spec) {
  const host = spec.host;
  const layer = host.shotLayer ?? await getGpuLayer(host);
  const stage = host.shotStage ?? layer.scene;
  const { LightPool, FissureSystem, RuneCircle, SpellPanel, preloadModels, LAYER } = spec.packModules;
  const { settings } = spec.config;

  // The pack's models (Blender GLBs) before any ability is constructed, as its App#load does.
  if (preloadModels) await preloadModels();

  const lights = new LightPool(stage);
  const runes = new RuneCircle(layer.gl.getMaxAnisotropy?.() ?? 8);
  const runeDecal = new RuneDecal(runes, LAYER.VFX);
  stage.add(runeDecal.mesh);
  const dummies = new ShotDummies({
    field: host.dummies,
    layer,
    hostSettings: host.settings,
    killOnLethal: !spec.ownLethal
  });

  const frame = {};
  for (const key of SHARED_FRAME) if (host.frame[key]) frame[key] = host.frame[key];

  const runtime = createRuntime({
    ...spec,
    host: { ...host, scene: stage, lights, dummies, frame },
    systems: {
      fissures: FissureSystem
    }
  });
  layer.addFrame(spec.frame, { depth: spec.depth ?? 'hardware' });

  const ctx = runtime.ctx;
  ctx.runes = runes;
  ctx.lights = lights;
  // Caster mode: the cast lands where it was aimed and bodies may die.
  ctx.isShowcase = () => false;
  // A cast's lethal moment kills in that cast's own circle, not the latest one.
  const zones = new WeakMap();
  ctx.onSpellHit = (ability) => dummies.killZone(undefined, zones.get(ability) ?? undefined);

  // Pre-passes some shots render with the layer's renderer (Orbital Lance's volume).
  const preRender = (gl, camera) => runtime.manager.preRender?.(gl, camera, null);
  layer.beforeRender.add(preRender);

  const zoneRadiusOf = spec.config.zoneRadiusOf ?? ((id) => settings[id]?.zoneRadius ?? 5);
  let wasActive = false;
  let wasLive = false;
  let lastCentre = null;

  const baseCast = runtime.cast;
  runtime.cast = (id, origin, direction, distance) => {
    _centre.copy(origin).setY(0).addScaledVector(direction, Math.max(0, distance));
    const zone = dummies.bind(_centre, direction, zoneRadiusOf(id));
    // Blows struck while the shot spawns belong to this cast's zone.
    const previous = dummies.useZone(zone);
    let ability;
    try {
      ability = baseCast(id, origin, direction, distance);
    } finally {
      dummies.useZone(previous);
    }
    if (ability) {
      lastCentre = ability.centre ?? _centre.clone();
      zones.set(ability, zone);
      inZone(ability);
    }
    return ability;
  };

  /**
   * Run every update of `ability` inside its own zone, and resolve its
   * scheduled lethal blow on its own clock. Wrapped once per pooled instance;
   * the zone is looked up per call, so a reused ability follows its new cast.
   */
  function inZone(ability) {
    if (ability[IN_ZONE]) return;
    ability[IN_ZONE] = true;
    const update = ability.update;
    ability.update = function (dt) {
      const zone = zones.get(this);
      const previous = dummies.useZone(zone);
      try {
        return update.call(this, dt);
      } finally {
        dummies.useZone(previous);
        dummies.stepZone(zone, this.t ?? this.age ?? 0);
      }
    };
  }

  const baseUpdate = runtime.update;
  runtime.update = (dt, raw) => {
    baseUpdate(dt, raw);
    // What the pack's own App#_stepSimulation writes each step.
    if (spec.frame.uShaderIntensity) spec.frame.uShaderIntensity.value = settings.global.shaderIntensity;
    if (spec.frame.uGlobalGlow) spec.frame.uGlobalGlow.value = settings.global.glow;
    const active = runtime.manager.active.length > 0;
    if (!active && wasActive) {
      // The last shot has retired: let go of the bodies it dressed.
      dummies.release();
      runes.reset();
    }
    wasActive = active;
    // Draw while anything of ours is on screen — a shot, or what it left
    // behind (embers, scorch decals, fissures, shells, lights, the rune ring) —
    // and once more after, so the layer is left clean rather than frozen.
    const live = active || lingering();
    if (live || wasLive) layer.markFrame();
    wasLive = live;
  };

  function lingering() {
    if (ctx.decals.active.length || ctx.bursts.active.length || ctx.fissures?.active?.length) return true;
    if (runeDecal.mesh.visible) return true;
    for (const entry of lights.lights) if (entry.light.intensity > 0.01) return true;
    return runtime.countParticles(host.frame.uTime?.value ?? 0) > 0;
  }

  const baseAfter = runtime.afterBodies;
  runtime.afterBodies = (dt, time) => {
    baseAfter(dt, time);
    lights.update(dt);
    runes.update(time);
    const focus = runtime.manager.focus;
    runeDecal.sync(focus?.centre ?? lastCentre, Boolean(focus), dt);
    layer.mirrorLights(lights);
  };

  /** Called by the sandbox after it has drawn its own frame. */
  runtime.afterRender = () => layer.render();

  /**
   * Build a shot and draw it once on the layer, so its node materials are
   * compiled before the first cast rather than during it. The sandbox's own
   * warm draw cannot do this: the shot lives on the WebGPU renderer. The next
   * frame redraws the layer, so the warm frame never stays on screen.
   */
  runtime.prewarm = (id) => {
    const pool = runtime.manager.pools.get(id);
    if (!pool) return null;
    const ability = pool.acquire();
    const hidden = [];
    const culled = [];
    ability.group.traverse((node) => {
      if (node.visible === false) { node.visible = true; hidden.push(node); }
      if (node.frustumCulled === true) { node.frustumCulled = false; culled.push(node); }
    });
    try {
      layer.render(true);
    } catch (error) {
      console.warn(`[warm] ${spec.pack}/${id}`, error);
    } finally {
      for (const node of hidden) node.visible = false;
      for (const node of culled) node.frustumCulled = true;
      pool.release(ability);
      layer.markFrame();
    }
    return null;
  };

  const baseClear = runtime.clear;
  runtime.clear = () => {
    // Both shot packs share this canvas. Clearing unrelated casts must not
    // queue a full depth, mirror and bloom render of an empty layer.
    const needsClear = wasActive || wasLive || runtime.manager.active.length > 0 || lingering();
    baseClear();
    lights.reset();
    runes.reset();
    dummies.release();
    if (needsClear) layer.markFrame();
    wasActive = wasLive = false;
  };

  /**
   * The pack's own per-spell folders. Its editor builds them from the
   * settings block (SpellPanel#setSpell): every key, humanised, grouped into
   * shape, glow and colour, with a reset — borrowed here per spell.
   */
  runtime.buildEditor = (folder) => {
    for (const id of runtime.ids) {
      const panel = Object.create(SpellPanel.prototype);
      panel.element = null;
      panel.spellFolder = folder.addFolder(id);
      panel.timeSlider = { max() {} };
      panel._duration = () => null;
      panel._onSpellChange = () => {};
      panel.setSpell(id);
      panel.spellFolder.close();
    }
  };

  const baseDispose = runtime.dispose;
  runtime.dispose = () => {
    baseDispose();
    dummies.dispose();
    lights.dispose?.();
    runes.dispose();
    runeDecal.dispose();
    layer.releaseLights(lights);
    layer.frames.delete(spec.frame);
    layer.beforeRender.delete(preRender);
    runeDecal.mesh.removeFromParent();
  };

  runtime.layer = layer;
  runtime.shotDummies = dummies;
  return runtime;
}
