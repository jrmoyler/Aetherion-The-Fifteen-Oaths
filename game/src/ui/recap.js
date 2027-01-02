// "Previously": what a player reads who picks a saved story up again. It is a window like any other, so the local world
// stands still behind it, the pad and the keyboard reach its buttons, and it stays until the player is ready.
import { h } from './dom.js';
import { OATHS } from '@shared/oaths.js';
import { recapOf } from './recapLogic.js';
import { wantsLore } from './heroStage.js';
import './recap.css';

const MOVES = ['forward', 'back', 'left', 'right'];

export function showRecap(ui) {
  const { ctx, gs } = ui;
  const go = h('button', { type: 'button', class: 'ae-btn ae-btn--primary', 'data-nav-default': '', 'data-nav-back': '', 'data-nav-start': '' }, 'Continue'), other = h('button', { type: 'button', class: 'ae-btn' }, '');
  const where = h('p', { class: 'where' }), happened = h('p'), chose = h('p'), spare = h('p', { class: 'spare', hidden: !ui.recovered }, ui.recovered ? `${ui.recovered} The damaged one is kept under Settings, Heroes.` : ''), next = h('p', { class: 'next' }), ten = h('p', { class: 'ten' });
  const win = h('section', { class: 'ae-window ae-recap ae-panel', hidden: true, role: 'dialog', 'aria-label': 'Previously', 'data-back': 'Continue' },
    h('div', { class: 'ae-recap__body ae-scroll' }, h('h2', null, 'Previously'), where, spare, happened, chose, lately, next, ten), h('div', { class: 'acts' }, go, other));
  const lately = h('p', { class: 'lately', hidden: true });
  let lore = null, last = null;
  function draw() {
    const before = ui.sitting?.last; lately.hidden = !before; if (before) lately.replaceChildren(h('b', null, 'Last time'), before);
    last = recapOf({ quests: gs.quests, realm: gs.regionHere(), you: gs.you ?? {}, level: gs.level, xp: gs.xp, next: gs.next, pos: gs.pos(), rifts: ctx.rifts ?? [], shrines: gs.shrines, realms: OATHS, character: gs.character, lore });
    where.textContent = last.where; happened.textContent = last.happened; chose.textContent = last.chose; chose.hidden = !last.chose;
    next.replaceChildren(h('b', null, 'Next'), last.next); ten.replaceChildren(h('b', null, 'With ten minutes'), last.ten.text); other.textContent = last.ten.label;
  }
  const close = () => ui.closeWindow('recap');
  go.onclick = close;
  other.onclick = () => { ui.sfx('click'); ui.openWindow(last.ten.window); };
  // Walking off is an answer too.
  win.addEventListener('keydown', (e) => { if (MOVES.some((a) => ctx.input?.BINDINGS?.[a]?.includes(e.code)) && !e.code.startsWith('Arrow')) { e.preventDefault(); close(); } });
  const off = ctx.bus.on('net:you', () => queueMicrotask(draw)); // the first word of the realm can arrive after the card
  ui.registerWindow('recap', { win, onOpen() { draw(); requestAnimationFrame(() => requestAnimationFrame(() => { if (!win.hidden) go.focus({ preventScroll: true }); })); }, onClose() { off?.(); win.remove(); } });
  ui.openWindow('recap');
  if (!lore && (gs.you?.saga?.done?.length || wantsLore(gs.you))) import('@shared/saga/index.js').then((m) => { lore = m; if (!win.hidden) draw(); }).catch(() => {});
  return { win, close };
}
