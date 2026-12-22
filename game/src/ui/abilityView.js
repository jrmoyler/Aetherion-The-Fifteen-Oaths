// Presentation helpers for hotbar abilities (icons, accent, generated rules text).
import { hotbarFor } from '@shared/abilities.js';
import { OATH_BY_ID } from '@shared/oaths.js';
import { rgbTriplet } from './dom.js';

import { abilityIcon } from './painted-icons.js';
export const SLOT_KEYS = ['1', '2', '3', '4', '5', 'R'];

const ELEMENT_VERB = {
  fire: 'searing', frost: 'freezing', storm: 'crackling', water: 'surging', earth: 'grinding', wind: 'howling', nature: 'living',
  poison: 'corrosive', light: 'radiant', cosmic: 'astral', shadow: 'umbral', blood: 'sanguine', arcane: 'shimmering', time: 'temporal', tech: 'kinetic',
  crystal: 'faceted', sound: 'resonant', holy: 'consecrated', gravity: 'gravitic', void: 'hollow', illusion: 'mirrored', motion: 'hurtling', force: 'concussive',
};
export const SCHOOL_LABEL = {
  fire: 'Fire', frost: 'Frost', storm: 'Lightning', water: 'Water', earth: 'Earth', crystal: 'Crystal', wind: 'Wind', sound: 'Sound', nature: 'Nature',
  poison: 'Poison', light: 'Light', holy: 'Holy', cosmic: 'Cosmic', gravity: 'Gravity', shadow: 'Shadow', void: 'Void', blood: 'Blood', arcane: 'Arcane',
  illusion: 'Illusion', time: 'Time', motion: 'Motion', tech: 'Tech', force: 'Force',
};
export const schoolLabel = (a) => SCHOOL_LABEL[a?.school ?? a?.element] ?? '';

export function describe(a, cls) {
  if (!a) return '';
  const v = ELEMENT_VERB[a.school ?? a.element] || 'focused';
  const r = (n) => (Number.isFinite(n) ? (Math.round(n * 10) / 10) : '?');
  if (a.kind === 'basic') {
    return cls === 'ninja'
      ? `A swift close-quarters strike against your target within ${r(a.range)} m. No mana cost — the rhythm every Ninja returns to.`
      : `A bolt of raw covenant force hurled at a target up to ${r(a.range)} m away. No mana cost.`;
  }
  if (a.hint) return `${/[.!?]$/.test(a.hint) ? a.hint : `${a.hint}.`} ${a.shape === 'self' ? 'Centred on you.' : `Reaches ${r(a.range)} m${a.radius ? `, ${r(a.radius)} m wide` : ''}.`}`;
  switch (a.shape) {
    case 'line': return `Unleashes a ${v} line that travels up to ${r(a.range)} m, striking every foe within ${r(a.radius)} m of its path.`;
    case 'zone': return `Calls a ${v} zone of ${r(a.radius)} m radius at a point up to ${r(a.range)} m away, harming all enemies caught inside.`;
    case 'self': return `Wreathes you in a ${v} covenant ward, empowering you${a.radius ? ` and allies within ${r(a.radius)} m` : ''}.`;
    case 'summon': return `Binds a ${v} servant at a point up to ${r(a.range)} m away to fight at your side.`;
    case 'melee': return `A close strike within ${r(a.range)} m.`;
    default: return `A ${v} technique with ${r(a.range)} m reach.`;
  }
}

export const shapeLabel = (s) => ({ line: 'Line', zone: 'Area', self: 'Self', summon: 'Summon', melee: 'Melee', projectile: 'Projectile' }[s] || s || '—');

/** Hotbar entries decorated for display. */
export function hotbarView(oathId, cls, live = null) {
  let bar = [];
  try { bar = (live && live.length) ? live : hotbarFor(oathId, cls); } catch (e) { console.warn('[ui] hotbarFor', e); }
  const oath = OATH_BY_ID[oathId] || OATH_BY_ID['oath-09'];
  return bar.slice(0, 6).map((a, i) => {
    const accent = a.accent || oath.accent;
    return {
      ...a, index: i, key: SLOT_KEYS[i], accent, accentRgb: rgbTriplet(accent),
      glyphSvg: abilityIcon(a, cls),
      desc: describe(a, cls), ult: i === 5,
    };
  });
}

/** Ability slot element markup (shared look across hotbar/preview/touch). */
export function slotHTML(v, { key = true, mana = true } = {}) {
  return `<span class="glyph">${v.glyphSvg}</span>${key ? `<span class="key">${v.key}</span>` : ''}${mana && v.mana ? `<span class="mana">${v.mana}</span>` : ''}<span class="cd"></span><span class="cdt"></span>`;
}
