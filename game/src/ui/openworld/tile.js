// One painted square for a material, station, rank or verb, from the world sheet in ../painted-icons.js.
import { worldTileHTML } from '../painted-icons.js';
import { h } from '../dom.js';

export const tile = (kind, id, size, label) => h('span', { class: 'ae-ow-tile', html: worldTileHTML(kind, id, size, label) });
