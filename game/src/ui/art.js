import { oathIndex, tileHTML } from './painted-icons.js';
export const oathArt = () => (import.meta.env?.BASE_URL ?? '/') + 'ui/covenant-seals.webp';
export function artHTML(id, kind = 'portrait') {
  if (kind === 'portrait') return tileHTML(oathIndex(id), 'Oath crest', oathArt(), 5, 3);
  if (kind === 'ninja' || kind === 'sorcerer') {
    const index = 2 * oathIndex(id) + Number(kind === 'sorcerer');
    return tileHTML(index, kind, (import.meta.env?.BASE_URL ?? '/') + 'ui/hero-portraits.webp', 5, 6);
  }
  const index = ({ weapon: 15, cast: 16, item: 23, armor: 18 })[kind] ?? oathIndex(id);
  return tileHTML(index, kind);
}
