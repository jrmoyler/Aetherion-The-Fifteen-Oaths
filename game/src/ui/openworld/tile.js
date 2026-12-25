// One painted square for a material, station, rank or verb. The art lives in ../painted-icons.js; until a picture exists
// for something, its initial stands on a plain dark tile so nothing is ever blank.
import * as painted from '../painted-icons.js';
import { h, esc } from '../dom.js';

const TONES = { material: '#7d6a48', station: '#8a5a3c', rank: '#6d6590', verb: '#4f7168' };
export function tileHTML(kind, id, size = 44, label = '') {
  const art = painted.worldTileHTML?.(kind, id, size, label);
  if (art) return art;
  const name = label || String(id ?? '').replace(/-/g, ' ');
  return `<span class="ae-ow-plain" role="img" aria-label="${esc(name)}" style="width:${size}px;height:${size}px;--tone:${TONES[kind] ?? TONES.material};font-size:${Math.round(size * .42)}px">${esc((name.match(/[a-z]/i)?.[0] ?? '?').toUpperCase())}</span>`;
}
export const tile = (kind, id, size, label) => h('span', { class: 'ae-ow-tile', html: tileHTML(kind, id, size, label) });
