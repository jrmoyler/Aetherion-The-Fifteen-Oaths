import { oathIndex, tileHTML, kilnIcon } from './painted-icons.js';
const base = import.meta.env?.BASE_URL ?? '/';
export const oathArt = () => base + 'ui/covenant-seals.webp';
export function artHTML(id, kind = 'portrait') {
  if (kind === 'portrait') return kilnIcon('seal/' + id) || tileHTML(oathIndex(id), 'Oath crest', oathArt(), 5, 3, 256);
  // The thirty finished heroes, photographed from their own models (tools/art/portraits.mjs).
  if (kind === 'ninja' || kind === 'sorcerer') return tileHTML(2 * oathIndex(id) + Number(kind === 'sorcerer'), kind, base + 'ui/hero-portraits.webp', 5, 6, 256);
  const index = ({ weapon: 15, cast: 16, item: 23, armor: 18 })[kind] ?? oathIndex(id);
  return tileHTML(index, kind);
}
