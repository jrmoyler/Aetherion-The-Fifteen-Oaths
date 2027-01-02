// The journal's longer road: tales under way, tales offered, what was chosen, and which one the gold marker follows.
import { h } from '../dom.js';
import { questMarker } from '../kiln-markers.js';
import { kilnIcon } from '../painted-icons.js';
import { emblemSVG } from '../emblems.js';
import { sagaView } from '../openworldView.js';
import { act, section } from './frame.js';
import { OATHS } from '@shared/oaths.js';
import { fragmentLine, PIECES } from '@shared/saga/fragments.js';

// Names of finished tales come from the saga's own index. It is large, so it is fetched only when somebody looks back.
const books = import.meta.glob('../../../../shared/saga/index.js');
const ACTS = ['', 'I', 'II', 'III', 'IV', 'V'];

export function createSagaJournal(ui) {
  const { gs, ctx } = ui, el = h('div', { class: 'ae-saga', hidden: true }), folds = new Map();
  let lore = null, asked = false, signature = '';
  function fetchLore() {
    if (asked) return; asked = true;
    Object.values(books)[0]?.().then((m) => { lore = m; refresh(true); }).catch(() => { asked = false; });
  }
  const send = (m) => ctx.net?.send?.({ t: 'saga', ...m });
  const mark = (q) => h('span', { class: 'em', html: q.realmId ? emblemSVG(q.realmId, { title: false }) : '' });
  const where = (q, book = true) => h('small', null, [book ? q.book : '', q.realm === q.book ? '' : q.realm, ''].filter((s, i) => s || i === 2).join(' · '), h('span', { class: q.over ? 'is-over' : '' }, q.lvlText));
  const badge = id => h('span', { class: 'ae-task-badge', html: kilnIcon(id), 'aria-hidden': 'true' });
  function active(q) {
    const led = q.tracked && ui.openworld.following;
    return h('article', { class: `ae-saga__tale${led ? ' is-led' : ''}` }, mark(q), h('div', { class: 'tx' }, where(q), h('h4', null, badge(questMarker(q)), q.title), h('p', null, q.objective, q.count ? h('b', null, ` (${q.count})`) : null),
      q.meet ? h('p', { class: 'ae-saga__meet' }, q.meet) : null,
      q.choice ? h('div', { class: 'ae-saga__choice' }, h('p', null, q.choice.text), ...q.choice.options.map((o) => {
        const b = act(ui, `choose-${q.id}-${o.id}`, '', () => send({ op: 'choose', id: q.id, option: o.id }), { cls: 'is-wide' }); b.append(h('strong', null, o.label), o.hint ? h('small', null, o.hint) : ''); return b;
      })) : null),
      led ? h('span', { class: 'done' }, 'Following') : act(ui, `follow-${q.id}`, [badge('command/follow'), 'Follow'], () => { if (!q.tracked) send({ op: 'track', id: q.id }); ui.openworld.follow(true, q.id); }));
  }
  const offer = (q) => h('article', { class: 'ae-saga__tale' }, mark(q), h('div', { class: 'tx' }, where(q, false), h('h4', null, badge(questMarker(q)), q.title), h('p', null, q.request ? `${q.giver} · ${q.request}` : q.giver ? `${q.giver} in ${q.realm} is asking.` : '')), act(ui, `accept-${q.id}`, 'Take it up', () => send({ op: 'accept', id: q.id })));
  // The Weave fragment: fifteen places, lit as the realms part with theirs.
  const fragment = (held, ending) => section(`The Weave fragment · ${held.length} of ${PIECES}`, h('p', { class: 'ae-saga__note' }, fragmentLine(held, ending)),
    h('ul', { class: 'ae-saga__pieces' }, ...OATHS.map((o) => h('li', { class: held.includes(o.id) ? 'is-held' : '', role: 'img', 'aria-label': `${o.name}: ${held.includes(o.id) ? 'held' : 'not yet'}`, title: o.name, html: emblemSVG(o.id, { title: false }) }))));
  function fold(key, open, cls, summary, ...children) {
    const d = h('details', { class: cls, open: folds.get(key) ?? open }, h('summary', { 'data-key': `fold-${key}` }, ...summary), ...children);
    d.addEventListener('toggle', () => { folds.set(key, d.open); if (key === 'done' && d.open) fetchLore(); });
    return d;
  }
  function refresh(force = false) {
    if (!gs.you?.saga) { el.hidden = true; return; }
    if (!force && el.closest('.ae-window')?.hidden) return; // drawn when the journal opens
    const v = sagaView(gs.you.saga, { lore, level: gs.level }), sig = JSON.stringify([v, ui.openworld?.following]);
    if (!force && sig === signature) return; signature = sig;
    el.hidden = !(v.active.length || v.available.length || v.done.length); if (el.hidden) return;
    const campaign = [...gs.quests.values()].some((q) => q.chapter && !q.saga && !q.done), focus = el.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    el.replaceChildren(...[
      h('header', { class: 'ae-saga__head' }, h('h3', null, 'The realms'), h('small', null, `Act ${ACTS[v.act] ?? v.act}`),
        ui.openworld.following && campaign ? act(ui, 'campaign', 'Follow the campaign', () => ui.openworld.follow(false)) : null),
      v.fragments && fragment(v.fragments, v.ending),
      v.active.length ? section('Under way', ...v.active.map(active)) : null,
      v.books.length ? section('Someone is asking for you', ...v.books.map((b, i) => fold(b.id, i === 0 || v.available.length <= 4, 'ae-saga__book', [h('strong', null, b.name), h('small', null, b.note), h('b', null, b.quests.length)], ...b.quests.map(offer)))) : null,
      v.done.length ? fold('done', false, 'ae-ow-sec ae-ow-fold', [`Behind you · ${v.done.length}`], h('ul', { class: 'ae-ow-log' }, ...v.done.map((d) => h('li', null, h('span', null, d.title ?? (asked ? 'An old tale' : 'Finding the page')), d.choice ? h('small', null, `You chose: ${d.choice}`) : null)))) : null,
    ].filter(Boolean));
    if (focus) [...el.querySelectorAll('[data-key]')].find((k) => k.dataset.key === focus)?.focus({ preventScroll: true });
  }
  return { el, refresh, onOpen() { if (folds.get('done')) fetchLore(); refresh(true); } };
}
