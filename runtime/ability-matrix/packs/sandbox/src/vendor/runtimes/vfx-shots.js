/**
 * achrefelouafi/VFXPlaygroundGen2ThreeJS (VFX Shots), hosted in the sandbox.
 *
 * Ten timed WebGPU + TSL shots — prism, mercury, solar, chrono, aurora, djinn, cryo, spore, orbital and banshee. Loads the four Blender-authored GLBs its shots ride on (the aurora whale, the sand djinn, the banshee wraith and the prism cathedral) the way the pack's own App#load does.
 *
 * Runs on the WebGPU layer (see sandbox/shots/createShotRuntime.js): the pack
 * is vendored byte-for-byte and keeps its own engine; the sandbox lends it the
 * camera, the caster, the target bodies, the lights, the shake and the flash.
 */
import * as config from '../vfx-shots/config/settings.js';
import { AbilityManager } from '../vfx-shots/abilities/AbilityManager.js';
import { ParticleEngine } from '../vfx-shots/particles/ParticleEngine.js';
import { DecalSystem } from '../vfx-shots/effects/GroundDecals.js';
import { BurstSystem } from '../vfx-shots/effects/BurstSphere.js';
import { FissureSystem } from '../vfx-shots/effects/GroundFissures.js';
import { LightPool } from '../vfx-shots/effects/LightPool.js';
import { AimController } from '../vfx-shots/input/AimController.js';
import { RuneCircle } from '../vfx-shots/world/RuneCircle.js';
import { frame } from '../vfx-shots/core/FrameUniforms.js';
import { LAYER } from '../vfx-shots/core/Layers.js';
import { ELEMENT_SIGILS } from '../vfx-shots/ui/glyphs.js';
import { Editor } from '../vfx-shots/ui/Editor.js';
import { SpellPanel } from '../vfx-shots/ui/SpellPanel.js';
import { preloadModels } from '../vfx-shots/loaders/ModelCache.js';
import { createShotRuntime } from '../../sandbox/shots/createShotRuntime.js';

export async function create(host) {
  return createShotRuntime({
    pack: 'vfx-shots',
    host,
    config,
    AbilityManager,
    ParticleEngine,
    DecalSystem,
    BurstSystem,
    AimController,
    frame,
    sigils: ELEMENT_SIGILS,
    Editor,
    builders: {},
    ownLethal: false,
    packModules: { LightPool, FissureSystem, RuneCircle, SpellPanel, preloadModels, LAYER }
  });
}
