// The road ahead: every level's gift in one window, its short form in Character, the quiet line by the experience bar, and the
// card when something opens. All of it reads shared/unlocks.js through ladderView.js. Loaded after the title.
import { h } from './dom.js';
import { ICONS } from './icons.js';
import { nextLine } from '@shared/unlocks.js';
import { familiarView, ladderRows, ladderStrip, levelLine, unlockCard } from './ladderView.js';
import { afterStep, useOf } from './nextStep.js';
import { createSitting } from './sitting.js';
import { act, meter } from './openworld/frame.js';
import './openworld/openworld.css';
import './ladder.css';

export function mount(ui) {
  const { ctx, gs } = ui, send = (m) => ctx.net?.send?.({ t: 'ladder', ...m });
  const sitting = ui.sitting = createSitting(ui);
  ui.nextUnlock = nextLine;
  ui.useOf = (id) => useOf(id, gs.you, gs.level);

  // ---------- the window
  const close = h('button', { type: 'button', class: 'ae-x', 'aria-label': 'Close', html: ICONS.close });
  close.onclick = () => ui.closeWindow('ladder');
  const now = h('div', { class: 'ld-now ae-scroll' }), list = h('ol', { class: 'ld-list ae-scroll', tabindex: '0', 'aria-label': 'What each level opens' });
  const win = h('div', { class: 'ae-window ae-panel ld', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-label': 'The road ahead' },
    h('div', { class: 'ae-titlebar' }, h('h2', null, 'The road ahead'), close), h('div', { class: 'ld-body' }, now, list));
  const row = (r, short) => h('li', { class: `ld-row is-${r.state}`, 'data-id': r.id }, h('span', { class: 'ld-lv ae-num', 'aria-label': `Level ${r.level}` }, String(r.level)),
    h('div', { class: 'tx' }, short ? null : h('small', null, r.kind), h('strong', null, r.name), short ? null : h('p', null, r.what), !short && r.how ? h('p', { class: 'how' }, r.how) : null),
    h('div', { class: 'end' }, h('span', { class: 'tag' }, r.tag), !short && r.go && ui.hasWindow?.(r.go.window) ? act(ui, `go-${r.id}`, r.go.label, () => ui.openWindow(r.go.window)) : null));
  let sig = '';
  function draw(force = false) {
    const fam = familiarView(gs.you, gs.level, gs.character?.oath, gs.shrines), key = JSON.stringify([gs.level, gs.xp, gs.next, fam]);
    if (!force && key === sig) return; sig = key;
    const focus = win.contains(document.activeElement) ? document.activeElement.dataset.key : null, top = list.scrollTop;
    now.replaceChildren(...[h('p', { class: 'ld-level' }, h('small', null, 'Level'), h('b', { class: 'ae-num' }, String(gs.level))), meter(gs.next > 0 ? Math.min(1, gs.xp / gs.next) : 1, { label: 'Experience' }), h('p', { class: 'ld-xp' }, levelLine(gs.level, gs.xp, gs.next)),
      fam ? h('section', { class: 'ld-fam' }, h('h3', null, 'Your familiar'), h('p', null, fam.text), act(ui, 'fam', fam.label, () => send({ op: 'familiar', option: fam.option })),
        fam.shapes.length > 1 ? h('div', { class: 'ld-shapes', role: 'group', 'aria-label': 'Its shape' }, ...fam.shapes.map((s) => { const b = act(ui, `shape-${s.oath}`, s.name, () => send({ op: 'familiar', option: 'shape', oath: s.oath })); b.setAttribute('aria-pressed', String(s.chosen)); return b; })) : null) : null,
      h('p', { class: 'ld-keep' }, 'What opens stays open.')].filter(Boolean));
    list.replaceChildren(...ladderRows(gs.level).map((r) => row(r)));
    list.scrollTop = top;
    if (focus) [...win.querySelectorAll('[data-key]')].find((b) => b.dataset.key === focus)?.focus({ preventScroll: true });
  }
  ui.registerWindow('ladder', { win, onOpen() {
    draw(true);
    requestAnimationFrame(() => { const at = list.querySelector('.is-next') ?? list.lastElementChild; if (at) list.scrollTop = Math.max(0, at.offsetTop - list.offsetTop - at.offsetHeight * .6); });
  } });

  // ---------- its short form, in Character
  ui.ladderStrip = (into) => {
    const rows = ladderStrip(gs.level), key = rows.map((r) => r.id + r.state).join();
    if (into.dataset.sig === key) return; into.dataset.sig = key;
    into.replaceChildren(h('h3', { class: 'ae-char__head' }, 'The road ahead'), h('ol', { class: 'ld-strip' }, ...rows.map((r) => row(r, true))), act(ui, 'ladder', 'See all of it', () => ui.openWindow('ladder')));
  };

  // ---------- the card: what it is, how to use it, one button. It takes no focus and leaves by itself.
  let queued = false, shown = -1, was = null;
  function tell() {
    const told = gs.you?.ladder?.told; if (!Number.isFinite(told) || queued || !gs.inGame) return;
    const from = Math.max(told, shown); if (gs.level <= from) return;
    if (!unlockCard(from, gs.level)) { shown = gs.level; send({ op: 'seen' }); return; }
    queued = true;
    ui.notify.card(() => {
      const level = gs.level, c = unlockCard(from, level), go = c.go && ui.hasWindow?.(c.go.window) ? c.go : { label: 'See the road ahead', window: 'ladder' };
      const b = h('button', { type: 'button', class: 'ae-ow-btn is-primary', tabindex: '-1' }, go.label), seen = () => { if (shown >= level) return; shown = level; send({ op: 'seen' }); };
      b.onclick = () => { seen(); b.closest('.ae-moment')?.remove(); ui.openWindow(go.window); };
      ui.sfx('questDone');
      const el = h('div', { class: 'ae-moment ld-card' }, h('div', { class: 'ae-moment__kick' }, c.kicker), h('div', { class: 'ae-moment__title' }, c.title), h('p', null, c.what), h('p', { class: 'how' }, c.how), b, h('small', null, c.then));
      // A fight or a boss that takes the card away has not shown it: it comes again afterwards.
      setTimeout(() => { queued = false; if (el.isConnected && !gs.inCombat) seen(); else if (shown < level) setTimeout(tell, 1000); }, 2500);
      return el;
    }, { ms: 9000, kind: 'unlock', still: () => { const yes = gs.level > Math.max(gs.you?.ladder?.told ?? 0, shown); if (!yes) queued = false; return yes; } });
  }
  const offs = [ctx.bus.on('net:you', () => {
    const you = gs.you, step = was && afterStep(was, you, gs.level);
    if (step) ui.notify.toast(step, 'good', 6500);
    was = { camp: structuredClone(you?.camp ?? null), wilds: { materials: { ...you?.wilds?.materials } } };
    tell(); if (!win.hidden) draw();
  }), ctx.bus.on('net:ev', (p) => { const e = p?.e ?? p; if (e?.type === 'level' && gs.isSelf(e.id)) setTimeout(tell, 400); if (e?.type === 'found' && gs.isSelf(e.id)) ui.notify.celebrate({ kind: 'shrine', kicker: 'Found', title: 'The old camp', sub: 'Its fire is yours now', sound: 'questDone' }); })];
  tell();
  return { draw, dispose() { for (const off of offs) off?.(); sitting.dispose(); } };
}
