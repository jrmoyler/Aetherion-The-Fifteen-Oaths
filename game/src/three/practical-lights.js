import { Color, Group, PointLight } from 'three';
import { createFarLights, flicker } from './farLights.js';
import { cinematicProfile } from './cinematic-profile.js';

/**
 * Molten rock lights its banks: one source over the middle of the channel every `step` metres, for the same few slots the
 * lamps of a town share. `at(x, z)` is the lava mask (0..1), `height` the ground. Scanned once.
 */
export function lavaLights(at, height, [cx, cz], { reach = 330, step = 15 } = {}) {
  const found = [];
  for (let x = cx - reach; x <= cx + reach; x += step) for (let z = cz - reach; z <= cz + reach; z += step) {
    let best = .9, bx = 0, bz = 0;
    for (const [dx, dz] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]]) { const v = at(x + dx, z + dz); if (v > best) { best = v; bx = x + dx; bz = z + dz; } }
    if (best > .9) found.push({ x: bx, y: height(bx, bz) + 1.9, z: bz, color: 0xff5416, range: 19, intensity: 7 });
  }
  return found;
}

// Only authored fixture positions contribute. Fixed slots avoid shader recompiles
// as cities stream; no point-light shadow maps or unbounded per-fixture lights.
/** 1 for the colour of fire, 0 for the cold lights of crystal and spell: only what burns flickers. */
const tone = new Color();
export const burning = (color) => { tone.set(color); return Math.max(0, Math.min(1, (tone.r - tone.b * 1.25) * 2.2)); };

/**
 * Where a town's windows are, for an eye too far off to see a window: some on every side of a house, under the eaves of the
 * bodies the plan keeps (`solids`: S.houses, in the town's own metres). `world` turns them into places.
 */
export function litWalls(solids, world, most = 110) {
  const houses = solids.filter((s) => s.hw > 1.6 && s.hd > 1.6 && s.hw < 16 && s.hd < 16 && s.y1 - s.y0 > 3 && s.y1 - s.y0 < 26), step = Math.max(1, houses.length * 3 / most), out = [];
  for (let i = 0; i < houses.length; i += step) {
    const s = houses[i | 0], c = Math.cos(s.ry ?? 0), d = Math.sin(s.ry ?? 0);
    for (let face = 0; face < 4; face++) {
      const n = Math.abs(Math.sin(s.x * 12.99 + s.z * 78.23 + face * 3.7) * 43758.5) % 1; if (n < .25) continue; // nobody home
      const sx = [1, -1, 0, 0][face] * (s.hw + .5), sz = [0, 0, 1, -1][face] * (s.hd + .5);
      out.push({ ...world(s.x + sx * c + sz * d, s.y1 - 1.2 - (n * 7 % 1) * 1.6, s.z - sx * d + sz * c), color: n > .6 ? '#ffb25e' : '#ff9440' });
    }
  }
  return out;
}

export function createPracticalLights(quality, sources, windows = []) {
  const group = new Group(); group.name = 'Authored sanctuary illumination';
  const slots = Array.from({ length: cinematicProfile(quality).practicalLights }, () => {
    const light = new PointLight(0xffffff, 0, 1, 2); group.add(light);
    return { light, source: null, level: 0, burns: 0 };
  });
  const far = createFarLights(); group.add(far.points); let time = 0;
  return { group, slots, far,
    update(dt, position, hour = 12, calm = false) {
      if (!position) return;
      const dusk = 1 - Math.max(0, Math.sin((hour - 6) / 12 * Math.PI)); time += dt;
      // Cities arrive one by one, each with its lamps.
      if (far.count !== sources.length + windows.length) far.set([...sources, ...windows]);
      far.update(dt, Math.max(0, Math.min(1, dusk * 1.5 - .45)), calm);
      const nearest = sources.map(source => ({ source, distance: Math.hypot(position.x-source.x, position.y-source.y, position.z-source.z) }))
        .filter(x => x.distance < Math.max(40, x.source.range * 2)).sort((a,b) => a.distance-b.distance).slice(0,slots.length).map(x => x.source);
      const keep = new Set(slots.filter(s => nearest.includes(s.source)).map(s => s.source));
      const available = nearest.filter(s => !keep.has(s));
      for (const slot of slots) {
        const retained = nearest.includes(slot.source);
        if (!retained && slot.level < .02) {
          slot.source = available.shift() || null;
          if (slot.source) {
            const s = slot.source;
            slot.light.position.set(s.x,s.y,s.z);slot.light.color.set(s.color);slot.burns = burning(s.color);
          }
        }
        const target = nearest.includes(slot.source) ? slot.source.intensity * (0.3 + dusk * 1.7) : 0;
        slot.level += (target-slot.level)*(1-Math.exp(-8*Math.max(0,dt)));
        // Against a dark street the same lamp carries further, and its flame is seen to move.
        if (slot.source) { const s = slot.source; slot.light.distance = s.range * (1 + .45 * dusk); slot.light.intensity = slot.level * (calm ? 1 : flicker(time, s.x + s.z, slot.burns * dusk)); }
      }
    },
  };
}
