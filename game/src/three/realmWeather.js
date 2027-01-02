// Weather fronts share the solar clock across clients. Wet spells are brief,
// with a calm interval for navigation. Arid realms keep their native particles.
const moisture = {
  coast: 1, forest: .82, cliffs: .86, terraces: .57, meadow: .62, industrial: .58, highland: .53,
};
export function realmWeather(biome, hour) {
  const phase = hour * Math.PI / 12;
  const front = .5 + .5 * Math.sin(phase * 4 + 1.8 * Math.sin(phase));
  if (biome === 'volcanic') return ['ash', .19 + front * .24];
  if (biome === 'alpine' || biome === 'glacial') return ['snow', (biome === 'glacial' ? .36 : .1) + front * .38];
  if (biome === 'marsh') return ['mist', .28 + front * .25];
  const strength = (moisture[biome] ?? 0) * Math.max(0, (front - .52) / .48);
  if (strength < .04) return ['clear', 0];
  return [strength > .83 ? 'storm' : 'rain', strength];
}
/** What this realm's sky does next: {now, next, hours}, looking up to a day ahead. hours is null when it stays as it is. */
export function skyAhead(biome, hour) {
  const now = realmWeather(biome, hour)[0];
  for (let h = .05; h < 24; h += .05) { const next = realmWeather(biome, hour + h)[0]; if (next !== now) return {now, next, hours: h}; }
  return {now, next: now, hours: null};
}
