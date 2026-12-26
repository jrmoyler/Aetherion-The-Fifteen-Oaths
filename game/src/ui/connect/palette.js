// Colours a player can swap for ones that survive colour-blindness. Rarity and telegraph colours are CSS
// variables on the UI root, and the same values are published as numbers for the 3D warnings.
export const PALETTES = {
  standard: {
    label: 'Standard',
    rarity: { common: '#cfc8b8', uncommon: '#7fc06a', rare: '#5aa6e8', epic: '#b07ce8', legendary: '#e89a40', relic: '#e8cf70' },
    telegraph: '#ff5a1a', telegraphEdge: '#ff946b', ally: '#7fd6a0', foe: '#ff6b5e',
  },
  // Hues from Okabe and Ito's set, stepped in lightness as well, so each rarity reads without colour: grey, rose,
  // sky, amber, yellow, white from common to relic.
  safe: {
    label: 'Colour-blind safe',
    rarity: { common: '#808080', uncommon: '#cc79a7', rare: '#56b4e9', epic: '#ffb000', legendary: '#f0e442', relic: '#ffffff' },
    telegraph: '#ffe433', telegraphEdge: '#ffffff', ally: '#56b4e9', foe: '#e69f00',
  },
};
export const paletteOf = (name) => PALETTES[name] ?? PALETTES.standard;
/** CSS custom properties for a palette. */
export function paletteVars(name) {
  const p = paletteOf(name), out = {};
  for (const [k, v] of Object.entries(p.rarity)) out[`--rar-${k}`] = v;
  out['--telegraph'] = p.telegraph; out['--telegraph-edge'] = p.telegraphEdge; out['--ally'] = p.ally; out['--foe'] = p.foe;
  return out;
}
export const hexNumber = (hex) => parseInt(String(hex).replace('#', ''), 16);
/** WCAG relative luminance, for the test that the safe palette can be told apart without hue. */
export function luminance(hex) {
  const n = hexNumber(hex), ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
