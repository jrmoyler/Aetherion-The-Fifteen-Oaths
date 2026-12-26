// "Previously": a short card for a player who picks a saved story up again. It stands in the notes lane beside the
// fight, takes no focus, stops nothing, and leaves on its own, at the first fight or when it is closed.
import { h } from './dom.js';
import { OATHS } from '@shared/oaths.js';
import { recapOf } from './recapLogic.js';
import './recap.css';

const HOLD_MS = 40000;

export function showRecap(ui) {
  const { ctx, gs } = ui;
  const r = recapOf({ quests: gs.quests, realm: gs.regionHere(), you: gs.you, level: gs.level, xp: gs.xp, next: gs.next, pos: gs.pos(), rifts: ctx.rifts ?? [], shrines: gs.shrines, realms: OATHS });
  const shut = h('button', { type: 'button', class: 'ae-recap__shut' }, 'Close'), go = h('button', { type: 'button', class: 'ae-recap__go' }, r.ten.label);
  const el = h('section', { class: 'ae-recap', role: 'status', 'aria-label': 'Previously' },
    h('h3', null, 'Previously'), h('p', { class: 'where' }, r.where), r.story ? h('p', { class: 'story' }, r.story) : null,
    h('p', { class: 'next' }, h('b', null, 'Next'), r.next), h('p', { class: 'ten' }, h('b', null, 'Ten minutes'), r.ten.text),
    h('div', { class: 'acts' }, go, shut));
  const offs = [];
  const close = () => { clearTimeout(timer); el.remove(); for (const off of offs) off?.(); };
  const timer = setTimeout(close, HOLD_MS);
  shut.onclick = (e) => { e.stopPropagation(); ui.sfx('click'); close(); };
  go.onclick = (e) => { e.stopPropagation(); ui.sfx('click'); close(); ui.openWindow(r.ten.window); };
  offs.push(ctx.bus.on('net:ev', (p) => { const e = p?.e ?? p; if (e?.type === 'hit' && (gs.isSelf(e.src) || gs.isSelf(e.dst))) close(); }));
  (ui.hud.notes ?? ui.hud.el).prepend(el);
  return { el, close };
}
