import { OATH_BY_ID } from '@shared/oaths.js';
import { loadCharacter } from './prefs.js';

const BIOME_LABEL = {
  volcanic: 'Volcanic basalt fields', glacial: 'Glacial headwaters', alpine: 'High alpine spine', coast: 'Southwest estuary coast',
  canyon: 'Stratified canyonlands', cliffs: 'Wind-cut sea cliffs', forest: 'Wet western forest', marsh: 'Reed marsh & fens',
  meadow: 'Temperate interior meadows', highland: 'Eastern highlands', badlands: 'Eroded badlands', crimson: 'Crimson escarpment',
  terraces: 'Mirror terraces', plateau: 'Southern plateau', industrial: 'Coastal foundry belt',
};
export const biomeLabel = (b) => BIOME_LABEL[b] || b;

const NAME_RE = /^[A-Za-zÀ-ɏ][A-Za-zÀ-ɏ' -]{1,14}[A-Za-zÀ-ɏ]$/;
export function validateName(raw) {
  const n = String(raw || '').trim().replace(/\s+/g, ' ');
  if (n.length < 3) return { ok: false, msg: 'A name needs at least three letters.' };
  if (n.length > 16) return { ok: false, msg: 'Keep it to sixteen characters or fewer.' };
  if (!NAME_RE.test(n)) return { ok: false, msg: 'Letters only, with single spaces, hyphens or apostrophes inside.' };
  if (/['\- ]{2,}/.test(n)) return { ok: false, msg: 'Avoid doubled punctuation or spaces.' };
  if (/^(admin|moderator|gm|system|archivist)$/i.test(n)) return { ok: false, msg: 'That name is reserved.' };
  return { ok: true, name: n };
}
/** A hero this version can put on screen. Names kept by earlier versions pass as they are. */
export const validHero = (hero) => !!hero && Object.hasOwn(OATH_BY_ID, hero.oath) && ['ninja', 'sorcerer'].includes(hero.cls);
export function loadSavedHero() {
  const hero = loadCharacter();
  if (!validHero(hero)) return null;
  const name = validateName(hero.name);
  return name.ok ? { oath: hero.oath, cls: hero.cls, name: name.name } : null;
}
