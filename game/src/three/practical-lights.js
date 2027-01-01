import { Color, Group, PointLight } from 'three';
import { createFarLights, flicker } from './farLights.js';
import { cinematicProfile } from './cinematic-profile.js';

// Only authored fixture positions contribute. Fixed slots avoid shader recompiles
// as cities stream; no point-light shadow maps or unbounded per-fixture lights.
/** 1 for the colour of fire, 0 for the cold lights of crystal and spell: only what burns flickers. */
const tone = new Color();
export const burning = (color) => { tone.set(color); return Math.max(0, Math.min(1, (tone.r - tone.b * 1.25) * 2.2)); };

export function createPracticalLights(quality, sources) {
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
      if (far.count !== sources.length) far.set(sources);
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
