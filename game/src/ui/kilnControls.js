// The names on a pad depend on its family, while bindings use W3C button names.
// Retain the printed character under the painted tile for offline and forced colours.
import { buttonName } from './controlNames.js';
import { esc } from './dom.js';
import { kilnIcon } from './painted-icons.js';

const DIRECTION = { UP: '↑', DOWN: '↓', LEFT: '←', RIGHT: '→' };
const SHAPE = { A: '×', B: '○', X: '□', Y: '△' };

export function glyphSVG(btn, style = 'xbox') {
  const name = buttonName(btn, style);
  const text = DIRECTION[btn] || (style === 'ps' && SHAPE[btn]) || (btn === 'LS' || btn === 'RS' ? btn : name);
  const art = kilnIcon('button/' + name);
  return `<span class="ae-pg" data-btn="${esc(btn)}" aria-hidden="true">${esc(text)}${art}</span>`;
}

export function bindingSVG(bind, style) {
  return String(bind || '').split('+').filter(Boolean).map(b => glyphSVG(b, style)).join('<i class="ae-pg-plus">+</i>');
}
