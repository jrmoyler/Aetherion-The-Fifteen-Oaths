import { arsenalEntry } from '@shared/arsenal.js';
import { esc } from './dom.js';
import { tileHTML, equipmentTile } from './painted-icons.js';
const label = (text) => `<span class="ico ae-text-icon${/^[^\p{L}\p{N}]$/u.test(text) ? ' ae-text-icon--sign' : ''}" aria-hidden="true">${esc(text)}</span>`;
const UTILITY = {
  map: [27, 'Map'], bag: [29, 'Gear'], gear: [32, 'Menu'], chat: [33, 'Chat'], quest: [31, 'Tasks'],
  compass: [28, 'North'], skull: [37, 'Fallen'], shrine: [34, 'Rest'], target: [30, 'Target'], interact: [39, 'Interact'],
};
export const ICONS = Object.fromEntries(Object.entries({map:'Map',bag:'Gear',gear:'Menu',chat:'Chat',quest:'Tasks',close:'×',jump:'Jump',dodge:'Roll',target:'Target',interact:'Interact',sprint:'Run',menu:'Menu',compass:'N',plus:'+',minus:'−',locate:'Here',install:'↓',skull:'Fallen',shrine:'Rest'}).map(([key,text]) => {
  const entry = UTILITY[key];
  return [key, entry ? tileHTML(entry[0], entry[1]).replace('class="ae-painted-icon"', `class="ae-painted-icon ae-utility-icon" data-label="${entry[1]}"`) : label(text)];
}));
export const DEBUFFS = new Set(['burn','chill','freeze','stun','slow','root','poison','bleed','silence','weaken','shock','daze']);
export function statusIcon(status) { const key=String(status||'Effect').toLowerCase(); return { svg:label(key.slice(0,3)), debuff:DEBUFFS.has(key), key }; }
const forgeBase = `${import.meta.env?.BASE_URL ?? '/'}assets/arsenal/`;
const attr = text => String(text).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const RARITY_ORDER = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
const builtIcons = new Map();
let painter = null;
/** Draw the icons of code-built weapons under `root` (each once; later calls reuse the picture). */
export function paintForgeIcons(root) {
  const waiting = [...(root?.querySelectorAll?.('[data-forge-icon]') ?? [])];
  if (!waiting.length) return;
  (painter ??= import('../three/forge/icons.js')).then(({ forgeIcon }) => {
    for (const el of waiting) {
      const id = el.dataset.forgeIcon, cut = id.lastIndexOf(':');
      const url = builtIcons.get(id) ?? forgeIcon(id.slice(0, cut), Math.max(0, +id.slice(cut + 1)));
      if (!url) continue;
      builtIcons.set(id, url);
      el.outerHTML = `<span class="ae-painted-icon ae-forge-icon" role="img" style="background-image:url('${url}')"></span>`;
    }
  }).catch(() => {});
}
/** Icon for an item. Gear forged in Arsenal Forge shows that piece's own render; everything else uses the painted atlas. */
export function itemIcon(item='', type='') {
  if (item && typeof item === 'object') {
    const forged = arsenalEntry(item.arsenal);
    if (forged?.preview) return `<span class="ae-painted-icon ae-forge-icon" role="img" aria-label="${attr(item.name)}" style="background-image:url('${forgeBase}${forged.preview}')"></span>`;
    if (forged?.build) { // a code-built weapon: its own render once drawn (paintForgeIcons), the painted tile until then
      const id = `${item.arsenal}:${RARITY_ORDER.indexOf(String(item.rarity ?? 'common').toLowerCase())}`, url = builtIcons.get(id);
      if (url) return `<span class="ae-painted-icon ae-forge-icon" role="img" aria-label="${attr(item.name)}" style="background-image:url('${url}')"></span>`;
      return `<span class="ae-built-icon" data-forge-icon="${attr(id)}">${tileHTML(equipmentTile(item.name, forged.build.kind), item.name || 'Item')}</span>`;
    }
    return tileHTML(equipmentTile(item.name, item.type || item.slot || item.kind || type), item.name || 'Item');
  }
  return tileHTML(equipmentTile(item, type), item || type || 'Item');
}
export const RARITY = {
  common: { label: 'Common', color: '#cfc8b8' },
  uncommon: { label: 'Uncommon', color: '#7fc06a' },
  rare: { label: 'Rare', color: '#5aa6e8' },
  epic: { label: 'Epic', color: '#b07ce8' },
  legendary: { label: 'Legendary', color: '#e89a40' },
  relic: { label: 'Relic', color: '#e8cf70' },
};
export const rarityOf = (r) => RARITY[String(r || 'common').toLowerCase()] || RARITY.common;
