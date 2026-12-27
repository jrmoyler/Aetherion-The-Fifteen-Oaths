// The night of each realm: what colour the dark is overhead, what still glows along the horizon, and the river of far suns
// that crosses it. Drawn inside the sky dome (sky-grade.js), so it costs no extra mesh. By day none of this is seen.
//   zenith, horizon   colour overhead and at the skyline (the fog takes the horizon's, so the land ends in the same dark)
//   river, flow       colour and strength of the far suns; `axis` is the pole they turn around
//   stars, moon       how bright the near stars stand and the tint of the moon
export const NIGHTS = Object.freeze({
  volcanic: { zenith: '#0d0a16', horizon: '#3a1a16', river: '#a04a32', flow: .55, axis: [.7, .5, .3], stars: .6, moon: '#ffc9a6' },
  glacial: { zenith: '#04121f', horizon: '#123543', river: '#5fc3c4', flow: .6, axis: [-.5, .55, .6], stars: 1, moon: '#dff6ff' },
  alpine: { zenith: '#050d26', horizon: '#1b3054', river: '#9db4f0', flow: 1.25, axis: [.8, .3, -.35], stars: 1, moon: '#eaf0ff' },
  coast: { zenith: '#061425', horizon: '#1d3d4d', river: '#7fb0d8', flow: .7, axis: [.2, .5, .8], stars: .9, moon: '#f2f4e6' },
  canyon: { zenith: '#110b26', horizon: '#41243a', river: '#d08a6c', flow: 1.15, axis: [-.75, .35, .4], stars: 1, moon: '#ffe3c4' },
  cliffs: { zenith: '#0b1026', horizon: '#2b2f52', river: '#8f88dc', flow: .8, axis: [.55, .55, .55], stars: .85, moon: '#e6e2ff' },
  forest: { zenith: '#05141a', horizon: '#14342f', river: '#6fc09a', flow: .55, axis: [-.3, .6, -.7], stars: .85, moon: '#e4f7dc' },
  marsh: { zenith: '#0a1414', horizon: '#26361f', river: '#a3b34f', flow: .45, axis: [.6, .6, -.2], stars: .55, moon: '#eaf2b0' },
  meadow: { zenith: '#070f30', horizon: '#2a3558', river: '#e2c48c', flow: .95, axis: [.35, .4, .85], stars: 1, moon: '#fff0cf' },
  highland: { zenith: '#080e24', horizon: '#222c52', river: '#7a8ff0', flow: .7, axis: [-.8, .4, -.1], stars: .8, moon: '#d8e2ff' },
  badlands: { zenith: '#0c0820', horizon: '#46301f', river: '#e0b070', flow: 1.3, axis: [.25, .3, -.9], stars: 1, moon: '#ffe9bf' },
  crimson: { zenith: '#16060f', horizon: '#4a141f', river: '#c83c50', flow: 1, axis: [-.6, .45, .55], stars: .75, moon: '#ff9f94' },
  terraces: { zenith: '#04142c', horizon: '#164050', river: '#6fd0cf', flow: .85, axis: [.9, .35, .1], stars: .95, moon: '#e2fbf2' },
  plateau: { zenith: '#120a24', horizon: '#4a2c30', river: '#e08a5a', flow: 1, axis: [-.4, .35, -.8], stars: 1, moon: '#ffd9ae' },
  industrial: { zenith: '#0e0b20', horizon: '#3c2348', river: '#c05ad0', flow: .35, axis: [.5, .7, -.4], stars: .4, moon: '#f3dcff' },
});
export const nightOf = (biome) => NIGHTS[biome] ?? NIGHTS.meadow;
