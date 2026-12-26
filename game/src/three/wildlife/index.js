// Wildlife: the animals of animaJS (MIT, https://github.com/maxliebscher/animaJS) living in the fifteen realms.
// This file binds the streaming manager to the game: terrain, camera, clock, weather, the hero and the spells.
// The animals are ambient and local to each client: no collision, no targeting, nothing on the network.
//
// Loaded by a dynamic import after the world is up, so neither this code nor the library is in the title bundle.
import { Vector3 } from 'three';
import { disposeAnimalLibrary } from 'animajs';
import { loadAnimalWorld } from 'animajs/loader';
import { regionAt, SANCTUARY } from '@shared/oaths.js';
import { tierFor } from './budget.js';
import { createWildlifeManager } from './manager.js';
import { PACK_FILES } from './pack-manifest.js';
import { LATTICE } from './terrain.js';

const BASE = `${import.meta.env?.BASE_URL ?? '/'}animals/`;

/** The placement environment over the game's world. */
export function worldEnv(ctx) {
  const world = ctx.world, level = world.waterLevelAt ?? (() => world.waterLevel ?? 0), collision = ctx.collision;
  return {
    heightAt: world.heightAt, sampleTerrain: world.sampleTerrain, waterLevelAt: level, regionAt: world.regionAt ?? regionAt,
    normalY: (x, z) => world.normalAt(x, z, 2)[1], cityRadius: SANCTUARY.cityRadius,
    // Inside the walls: a spot is taken if a short step in any of four directions runs into something solid.
    blocked: collision?.blocked ? (x, z) => {
      const y = world.heightAt(x, z) + .5;
      return collision.blocked(x - .6, z, x + .6, z, y) || collision.blocked(x, z - .6, x, z + .6, y);
    } : null,
  };
}

/** Real trunks near a site: rays from its centre that stop at a tree give the places birds perch. */
function trunkFinder(ctx) {
  const hit = ctx.world.trunkHit;
  if (!hit) return null;
  return (site) => {
    const out = [];
    for (let i = 0; i < 12 && out.length < 6; i++) {
      const a = i * Math.PI / 6 + site.seed % 7, reach = Math.min(site.r, 26), bx = site.x + reach * Math.cos(a), bz = site.z + reach * Math.sin(a);
      const t = hit(site.x, site.z, bx, bz, .3);
      if (t < 1) out.push({ x: site.x + (bx - site.x) * (t + .5 / reach), z: site.z + (bz - site.z) * (t + .5 / reach) });
    }
    return out;
  };
}

export function initWildlife(ctx, { enabled = ctx.params?.get?.('wildlife') !== '0' } = {}) {
  const tier = tierFor(ctx.quality?.name), sizes = (pack) => ({ near: PACK_FILES[pack].nearBytes, far: PACK_FILES[pack].farBytes });
  let nearMissing = false;
  const load = async (pack, level) => {
    const files = PACK_FILES[pack];
    if (level === 'pair' && nearMissing) throw new Error('full-detail models are not deployed');
    try { return await (level === 'pair' ? loadAnimalWorld(BASE + files.near, BASE + files.far) : loadAnimalWorld(BASE + files.far)); }
    catch (error) { if (level === 'pair') nearMissing = true; throw error; }   // a deployment may ship the distant models only
  };
  const manager = createWildlifeManager({ parent: ctx.scene, camera: ctx.camera, env: worldEnv(ctx), tier, load, release: disposeAnimalLibrary, sizes,
    trees: trunkFinder(ctx), shadows: !!ctx.quality?.shadows, lattice: LATTICE[ctx.quality?.name] ?? 2 });
  const wind = new Vector3(), state = { focus: null, hour: 13, weather: null, wind, biome: null };
  let on = enabled, lost = false;

  function update(dt) {
    if (!on || lost) return;
    state.focus = ctx.actors?.player?.position ?? ctx.camera.position;
    state.hour = ctx.render?.timeOfDay ?? 13; state.weather = ctx.render?.weather ?? null;
    const t = ctx.clock?.time ?? 0, gust = ctx.world.wind?.gust ?? 0;
    wind.set(Math.cos(t * .07), 0, Math.sin(t * .05)).multiplyScalar(.5 + gust * 2);
    manager.update(dt, state);
  }

  // Spells: where one is cast or lands, everything nearby takes fright. Splashes carry less far.
  const cast = (payload) => {
    const e = payload?.e ?? payload;
    if (!e || (e.type !== 'cast' && e.type !== 'hit' && e.type !== 'death')) return;
    const at = e.aim ?? e.at ?? e, x = at?.x, z = at?.z;
    if (Number.isFinite(x) && Number.isFinite(z)) manager.scare(x, z, Math.min(16, Math.max(7, (e.radius ?? 0) + 6)));
    if (e.type === 'cast' && e.src && e.src === ctx.actors?.player?.id) { const p = ctx.actors.player.position; manager.scare(p.x, p.z, 7); }
  };
  const offs = [ctx.addUpdate?.(update, 43), ctx.bus?.on?.('net:ev', cast),
    ctx.bus?.on?.('player:splash', (e) => { const p = e?.position ?? e ?? ctx.actors?.player?.position; if (Number.isFinite(p?.x)) manager.scare(p.x, p.z, 6); }),
    ctx.bus?.on?.('render:lost', () => { lost = true; }), ctx.bus?.on?.('render:restored', () => { lost = false; })];

  // The meadow's cattle and sheep are now animaJS herds at the city's edge: the old set stands down.
  ctx.creatures?.suppress?.(['villageLivestock']);

  return {
    update, manager, root: manager.root,
    stats: () => ({ enabled: on, ...manager.stats() }),
    setEnabled(value) { on = !!value; manager.root.visible = on; },
    dispose() { for (const off of offs) off?.(); ctx.creatures?.suppress?.([]); manager.dispose(); },
  };
}
