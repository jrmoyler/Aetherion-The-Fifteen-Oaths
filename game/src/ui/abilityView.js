// Presentation helpers for hotbar abilities (icons, accent, generated rules text).
import { hotbarFor } from '@shared/abilities.js';
import { OATH_BY_ID } from '@shared/oaths.js';
import { identityOf } from '@shared/oath-identity.js';
import { buffText, hitText } from '@shared/ability-text.js';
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

const DOES = { line: 1, zone: 1, projectile: 1 }; // shapes whose blow carries the element's effect
export function describe(a, cls) {
  if (!a) return '';
  const v = ELEMENT_VERB[a.school ?? a.element] || 'focused';
  const r = (n) => (Number.isFinite(n) ? (Math.round(n * 10) / 10) : '?');
  if (a.kind === 'basic') {
    return a.shape && a.shape !== 'melee' && a.shape !== 'thrust' && a.shape !== 'sweep'
      ? `${a.shape === 'thrown' ? 'A throw' : 'A shot'} at a foe up to ${r(a.range)} m away. Costs no mana.`
      : `A close strike that reaches ${r(a.range)} m. Costs no mana.`;
  }
  const does = DOES[a.shape] ? hitText(a.element) : '';
  // The catalogue opens many hints with the technique's own name or element; the card already shows both. What is left
  // of the shortest ones is a label, not a description.
  const h = (a.hint ?? '').replace(/^[^\u2014.]{2,40} \u2014 /, '').trim();
  if (h.split(/\s+/).length > 3) {
    const text = h[0].toUpperCase() + h.slice(1);
    const where = a.shape === 'self' ? 'Centred on you.' : `Reaches ${r(a.range)} m${a.shape === 'zone' && a.radius ? `, striking all within ${r(Math.max(1.5, a.radius))} m of the spot` : ''}.`;
    return [/[.!?]$/.test(text) ? text : `${text}.`, where, does].filter(Boolean).join(' ');
  }
  switch (a.shape) {
    case 'line': return `Sends a ${v} line up to ${r(a.range)} m, striking every foe within ${r(a.radius)} m of its path. ${does}`.trim();
    case 'zone': return `Calls a ${v} burst up to ${r(a.range)} m away, striking all within ${r(Math.max(1.5, a.radius))} m of the spot. ${does}`.trim();
    case 'self': return buffText(a.element);
    case 'summon': return `Calls a ${v} helper that fights at your side for a while.`;
    case 'melee': return `A close strike within ${r(a.range)} m.`;
    default: return `A ${v} technique with ${r(a.range)} m reach.`;
  }
}

export const shapeLabel = (s) => ({ line: 'Line', zone: 'Area', self: 'Self', summon: 'Summon', melee: 'Melee', projectile: 'Projectile' }[s] || s || '—');

/** Hotbar entries decorated for display. */
export function hotbarView(oathId, cls, live = null) {
  let bar = [];
  try { bar = (live && live.length) ? live : hotbarFor(oathId, cls); } catch (e) { console.warn('[ui] hotbarFor', e); }
  const oath = OATH_BY_ID[oathId] || OATH_BY_ID['oath-09'], own = identityOf(oathId, cls);
  return bar.slice(0, 6).map((a, i) => {
    const accent = a.accent || oath.accent;
    return {
      ...a, index: i, key: SLOT_KEYS[i], accent, accentRgb: rgbTriplet(accent),
      glyphSvg: abilityIcon(a, cls),
      desc: [describe(a, cls), own && (i ? a.shape !== 'self' && own.tech : own.cut) && `${own.name}: ${i ? own.tech : own.cut}`].filter(Boolean).join(' '), ult: i === 5,
    };
  });
}

/** Ability slot element markup (shared look across hotbar/preview/touch). */
export function slotHTML(v, { key = true, mana = true } = {}) {
  return `<span class="glyph">${v.glyphSvg}</span>${key ? `<span class="key">${v.key}</span>` : ''}${mana && v.mana ? `<span class="mana">${v.mana}</span>` : ''}<span class="cd"></span><span class="cdt"></span>`;
}
