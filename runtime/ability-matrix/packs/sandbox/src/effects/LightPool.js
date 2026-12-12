import { PointLight } from 'three';
import { settings } from '../config/settings.js';
import { damp } from '../utils/math.js';

const POOL_SIZE = 6;

// All six lights stay in the shader, including released lights. A NaN in
// just one RGB/position uniform can poison the sum of PBR lighting even at
// zero intensity. Reset every uploaded field together.
function extinguish(entry) {
  entry.target = 0;
  entry.light.intensity = 0;
  entry.light.position.set(0, 0, 0);
  entry.light.color.setRGB(1, 1, 1);
  entry.light.distance = 10;
}

function finiteLight({ position, color, distance, intensity }) {
  return Number.isFinite(position.x) && Number.isFinite(position.y) && Number.isFinite(position.z)
    && Number.isFinite(color.r) && Number.isFinite(color.g) && Number.isFinite(color.b)
    && Number.isFinite(distance) && Number.isFinite(intensity);
}

/**
 * A fixed set of dynamic point lights shared by every ability.
 *
 * The lights are created once and stay in the scene forever — adding or
 * removing a light changes the lighting program's cache key and forces three to
 * recompile *every* material, which is the classic cause of a hitch when a VFX
 * spawns. Unused lights simply sit at zero intensity.
 */
export class LightPool {
  constructor(scene) {
    this.lights = [];
    for (let i = 0; i < POOL_SIZE; i++) {
      const light = new PointLight(0xffffff, 0, 10, 2);
      light.castShadow = false;
      light.intensity = 0;
      light.visible = true;
      scene.add(light);
      this.lights.push({ light, inUse: false, target: 0 });
    }
  }

  /** @returns {object|null} a handle, or null when the pool is exhausted */
  acquire() {
    for (const entry of this.lights) {
      if (!entry.inUse) {
        entry.inUse = true;
        entry.target = 0;
        entry.light.intensity = 0;
        return entry;
      }
    }
    return null;
  }

  /**
   * Drive an acquired light. Intensity/​distance are eased toward the target so
   * editor changes and ability fades never pop.
   */
  set(entry, position, color, intensity, distance, dt) {
    if (!entry) return;
    entry.light.position.copy(position);
    entry.light.color.copy(color);
    entry.target = intensity * settings.global.lightIntensity;
    entry.light.intensity = damp(entry.light.intensity, entry.target, 0.0005, dt);
    entry.light.distance = distance * settings.global.lightRadius;
  }

  release(entry) {
    if (!entry) return;
    entry.inUse = false;
    entry.target = 0;
  }

  /** Fade released lights out instead of cutting them. */
  update(dt) {
    for (const entry of this.lights) {
      // Some packs mirror lights directly into a handle instead of using
      // set(). Check after all producers have run and before the color pass.
      if (!finiteLight(entry.light) || !Number.isFinite(entry.target)) {
        extinguish(entry);
      } else if (!entry.inUse && entry.light.intensity > 0) {
        const value = damp(entry.light.intensity, 0, 0.0001, dt);
        entry.light.intensity = value > 0.001 ? value : 0;
      }
    }
  }

  reset() {
    for (const entry of this.lights) {
      entry.inUse = false;
      extinguish(entry);
    }
  }

  dispose() {
    for (const entry of this.lights) entry.light.parent?.remove(entry.light);
    this.lights.length = 0;
  }
}
