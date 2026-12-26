// The Arsenal codex tab of the character window: every forged and elemental weapon, found or not yet.
// Loaded the first time the tab is opened.
import { h } from './dom.js';
import { itemIcon, paintForgeIcons } from './icons.js';
import { codexSections } from './arsenal-bag.js';

export function createCodex() {
  const el = h('div', { class: 'ae-codex ae-scroll', hidden: true });
  function refresh(found) {
    const sections = codexSections(found), total = sections.reduce((n, s) => n + s.entries.length, 0);
    el.innerHTML = '';
    el.append(h('p', { class: 'ae-codex__sum' }, `${found.size > total ? total : [...found].filter((k) => sections.some((s) => s.entries.some((e) => e.key === k))).length} of ${total} weapons found. A piece is recorded when it enters your pack.`));
    for (const section of sections) {
      const have = section.entries.filter((e) => e.found).length;
      const grid = h('div', { class: 'ae-codex__grid' });
      for (const e of section.entries) {
        const tile = h('div', { class: `ae-codex__it${e.found ? ' is-found' : ''}`, tabindex: '0', title: e.found ? e.name : 'Not yet found', 'aria-label': e.found ? e.name : `${section.label}: not yet found`,
          html: itemIcon({ name: e.name, arsenal: e.key, rarity: 'rare', slot: 'weapon' }) });
        tile.append(h('span', { class: 'n' }, e.found ? e.name : '???'));
        grid.append(tile);
      }
      el.append(h('section', null, h('h3', null, section.label, h('span', { class: 'ae-num' }, ` ${have} / ${section.entries.length}`)), grid));
    }
    paintForgeIcons(el);
  }
  return { el, refresh };
}
