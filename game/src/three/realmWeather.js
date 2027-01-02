// The weather of a realm is shared with the simulation, whose animals shelter from it.
import { realmWeather } from '../../../shared/realm-weather.js';
export { realmWeather };
/** What this realm's sky does next: {now, next, hours}, looking up to a day ahead. hours is null when it stays as it is. */
export function skyAhead(biome, hour) {
  const now = realmWeather(biome, hour)[0];
  for (let h = .05; h < 24; h += .05) { const next = realmWeather(biome, hour + h)[0]; if (next !== now) return {now, next, hours: h}; }
  return {now, next: now, hours: null};
}
