/**
 * achrefelouafi/VFXPlayground2Gen2ThreeJS (VFX Shots 2), hosted in the sandbox.
 *
 * Ten timed WebGPU + TSL shots — ink, horizon, tempest, paper, blades, eclipse, glitch, sakura, starfall and maelstrom. No loaded models (every shot is procedural). Its lethal moment is its own (AbilityManager's scheduled hits → onSpellHit).
 *
 * Runs on the WebGPU layer (see sandbox/shots/createShotRuntime.js): the pack
 * is vendored byte-for-byte and keeps its own engine; the sandbox lends it the
 * camera, the caster, the target bodies, the lights, the shake and the flash.
 */
import * as config from '../vfx-shots-2/config/settings.js';
import { AbilityManager } from '../vfx-shots-2/abilities/AbilityManager.js';
import { ParticleEngine } from '../vfx-shots-2/particles/ParticleEngine.js';
import { DecalSystem } from '../vfx-shots-2/effects/GroundDecals.js';
import { BurstSystem } from '../vfx-shots-2/effects/BurstSphere.js';
import { FissureSystem } from '../vfx-shots-2/effects/GroundFissures.js';
import { LightPool } from '../vfx-shots-2/effects/LightPool.js';
import { AimController } from '../vfx-shots-2/input/AimController.js';
import { RuneCircle } from '../vfx-shots-2/world/RuneCircle.js';
import { frame } from '../vfx-shots-2/core/FrameUniforms.js';
import { LAYER } from '../vfx-shots-2/core/Layers.js';
import { ELEMENT_SIGILS } from '../vfx-shots-2/ui/glyphs.js';
import { Editor } from '../vfx-shots-2/ui/Editor.js';
import { SpellPanel } from '../vfx-shots-2/ui/SpellPanel.js';
import { preloadModels } from '../vfx-shots-2/loaders/ModelCache.js';
import { createShotRuntime } from '../../sandbox/shots/createShotRuntime.js';

export async function create(host) {
  return createShotRuntime({
    pack: 'vfx-shots-2',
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
    ownLethal: true,
    // Its soft particles read linear eye distance, not hardware depth (core/FrameUniforms.js).
    depth: 'linear',
    packModules: { LightPool, FissureSystem, RuneCircle, SpellPanel, preloadModels, LAYER }
  });
}
