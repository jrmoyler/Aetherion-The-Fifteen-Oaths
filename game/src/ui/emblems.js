import { artHTML, oathArt } from './art.js';
// Compatibility name retained for existing HUD consumers; output is raster artwork.
export const emblemSVG = (id) => artHTML(id);
const cache = new Map();
export function emblemImage(id) { if (!cache.has(id)) { const img = new Image(); img.src = oathArt(id); cache.set(id, img); } return cache.get(id); }

export function emblemRect(id, img) {
  const index = Math.max(0, Math.min(14, (Number(String(id).split('-')[1]) || 9) - 1));
  const w = img.naturalWidth / 5, h = img.naturalHeight / 3;
  const x = w / 66, y = h / 66; // the cell's own 4 px margin in 264
  return [index % 5 * w + x, Math.floor(index / 5) * h + y, w - 2 * x, h - 2 * y];
}
