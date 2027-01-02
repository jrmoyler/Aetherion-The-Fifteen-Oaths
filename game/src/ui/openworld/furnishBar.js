// The small bar under the view while a home is being arranged: what is in hand, why it may not stand there, and the keys.
// It never takes the focus; the game goes on underneath, and E sets down or takes up (index.js action).
import { h } from '../dom.js';

export function createFurnishBar(ui) {
  const { ctx } = ui, tools = () => ctx.openworld?.homes?.furnish;
  let on = false, last = '';
  const word = h('p', { role: 'status', 'aria-live': 'polite' }), btn = (label, fn, cls = '') => { const b = h('button', { type: 'button', class: `ae-ow-btn ${cls}` }, label); b.onclick = () => { ui.sfx('click'); fn(); }; return b; };
  const set = btn('Set down', () => confirm(), 'is-primary'), turn = btn('Turn', () => tools()?.turn(2)), store = btn('Put by', () => tools()?.lift()), copy = btn('Copy', () => again('copy')), mirror = btn('Mirror', () => again('mirror')), undo = btn('Undo', () => tools()?.step('undo')), redo = btn('Redo', () => tools()?.step('redo')), more = btn('Furnishing', () => { stop(); ui.openworld.homeShelf = 'pieces'; ui.openWindow('home'); }), done = btn('Done', () => (tools()?.state ? tools().cancel() : stop()));
  const el = h('div', { class: 'ae-home-bar ae-panel', hidden: true, role: 'group', 'aria-label': 'Arranging your home' }, word, h('div', { class: 'ae-ow-acts' }, set, turn, store, copy, mirror, undo, redo, more, done));
  const put = () => ui.gs.you?.home?.here?.site?.store ?? ui.gs.you?.home?.store, again = (how) => { const no = tools()?.[how]?.(put()); if (no) ui.toast(no, 'info'); tick(); };
  function start(kind) { on = true; el.hidden = false; ui.root.classList.add('is-arranging'); last = ''; if (kind && !tools()?.begin(kind)) ui.toast('Stand in the home you mean to arrange.', 'warn'); tick(); }
  function stop() { on = false; el.hidden = true; ui.root.classList.remove('is-arranging'); tools()?.cancel(); }
  function confirm() {
    const t = tools(), s = t?.state; if (!t) return;
    if (!s) { const n = t.nearest(); if (n) t.begin(n.kind, n.index); else ui.toast('Stand closer to the piece you mean to move.', 'info'); return tick(); }
    const no = t.confirm(); if (no) ui.toast(no, 'warn'); else { const again = s.index < 0 && (ui.gs.you?.home?.here?.site?.store ?? ui.gs.you?.home?.store)?.[s.kind] > 1; if (!again) t.cancel(); } tick();
  }
  function tick() {
    if (!on) return; const t = tools(), site = ui.gs.you?.home?.here?.site; if (!t || !site?.edit || ui.gs.inCombat) return stop();
    const s = t.state, n = s ? null : t.nearest(), text = s ? s.why || `${s.name}: it may stand here.` : n ? `${n.name}: take it up to move it or put it by.` : 'Walk to a piece to move it, or choose something new.', sig = [text, s?.index, !!n, site.steps].join('|'); if (sig === last) return; last = sig;
    word.textContent = text; word.classList.toggle('is-bad', !!s?.why); set.textContent = s ? 'Set down' : 'Take up'; set.disabled = s ? !!s.why : !n; turn.disabled = !s; copy.hidden = mirror.hidden = !!s; copy.disabled = mirror.disabled = !n; store.hidden = !(s?.index >= 0); undo.disabled = !site.steps?.[0] || !!s; redo.disabled = !site.steps?.[1] || !!s; more.hidden = !!s; done.textContent = s ? 'Not this' : 'Done';
  }
  return { el, start, stop, confirm, tick, get on() { return on; }, turn: (n) => tools()?.turn(n) };
}
