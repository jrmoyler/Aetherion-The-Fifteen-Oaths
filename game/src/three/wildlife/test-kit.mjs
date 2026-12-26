// Shared by the wildlife tests: a small synthetic country and model loading from the installed package.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { animalLibrary, animalPackFiles } from 'animajs';

export const REALMS = ['volcanic', 'glacial', 'alpine', 'coast', 'canyon', 'cliffs', 'forest', 'marsh', 'meadow', 'highland', 'badlands', 'crimson', 'terraces', 'plateau', 'industrial'];

/**
 * Fifteen realms side by side, 1200 m apart, each with a city at its centre, a road running east from it, a lake
 * to the north, a cliff to the south and a lava field to the south-west.
 */
export function makeCountry({ cityRadius = 150 } = {}) {
  const SPAN = 1200, centre = (i) => [i * SPAN, 0];
  const regionAt = (x) => { const i = Math.min(REALMS.length - 1, Math.max(0, Math.round(x / SPAN))); return { biome: REALMS[i], center: centre(i) }; };
  const local = (x, z) => { const c = regionAt(x).center; return [x - c[0], z - c[1]]; };
  const heightAt = (x, z) => {
    const [lx, lz] = local(x, z);
    const lake = Math.hypot(lx, lz + 380);                       // lake centre 380 m north
    let h = 6 + 1.5 * Math.sin(lx * .03) * Math.cos(lz * .027);
    if (lake < 120) h = Math.min(h, -4 + lake * .085);
    if (lz > 420) h += (lz - 420) * 2.2;                         // cliff
    return h;
  };
  const env = {
    cityRadius, heightAt, regionAt,
    sampleTerrain(x, z, out = {}) {
      const [lx, lz] = local(x, z);
      out.h = heightAt(x, z);
      out.road = lx > 0 ? Math.abs(lz) : Math.hypot(lx, lz);
      out.lava = Math.hypot(lx + 330, lz - 300) < 70 ? 1 : 0;
      return out;
    },
    waterLevelAt: () => 0,
    normalY(x, z) { const e = 1, dx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), dz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e); return 1 / Math.hypot(dx, 1, dz); },
    blocked: (x, z) => { const [lx, lz] = local(x, z); return Math.abs(lx % 30) < 6 && Math.abs(lz % 30) < 6; },   // houses on a grid
  };
  return { env, centre, SPAN };
}

const assets = fileURLToPath(new URL('../../../node_modules/animajs/assets/', import.meta.url));
const parse = async (file) => { const b = fs.readFileSync(assets + file); return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), ''); };
/** Loads the distant models only (a few hundred kilobytes a pack); 'pair' is answered with the same, as a far-only deployment would. */
export const loadFar = async (pack) => animalLibrary(await parse(animalPackFiles(pack).far));
export const camera = async (x, y, z, lx, ly, lz) => { const { PerspectiveCamera } = await import('three'); const c = new PerspectiveCamera(55, 16 / 9, .3, 4000); c.position.set(x, y, z); c.lookAt(lx, ly, lz); c.updateMatrixWorld(true); return c; };
