// The journal's longer road: tales under way, tales offered, what was chosen, and which one the gold marker follows.
import { h } from '../dom.js';
import { emblemSVG } from '../emblems.js';
import { sagaView } from '../openworldView.js';
import { act, section } from './frame.js';

// Titles of finished tales come from the saga's own index, fetched only when the journal is first opened.
const books = import.meta.glob('../../../../shared/saga/index.js');
const ACTS = ['', 'I', 'II', 'III', 'IV', 'V'];

export function createSagaJournal(ui) {
  const { gs, ctx } = ui, el = h('div', { class: 'ae-saga', hidden: true });
  let titles = {}, asked = false, signature = '', doneOpen = false;
  function fetchTitles() {
    if (asked) return; asked = true;
    Object.values(books)[0]?.().then((m) => { titles = Object.fromEntries(Object.entries(m.QUEST_BY_ID ?? {}).map(([id, q]) => [id, q.title])); refresh(true); }).catch(() => {});
  }
  const send = (m) => ctx.net?.send?.({ t: 'saga', ...m });
  const mark = (q) => h('span', { class: 'em', html: q.realmId ? emblemSVG(q.realmId, { title: false }) : '' });
  const where = (q) => [q.arcName, q.realm, q.lvl ? `level ${q.lvl}` : ''].filter(Boolean).join(' · ');
  function active(q) {
    const led = q.tracked && ui.openworld.following;
    return h('article', { class: `ae-saga__tale${led ? ' is-led' : ''}` }, mark(q), h('div', { class: 'tx' }, h('small', null, where(q)), h('h4', null, q.title), h('p', null, q.objective, q.count ? h('b', null, ` ${q.count}`) : null),
      q.choice ? h('div', { class: 'ae-saga__choice' }, h('p', null, q.choice.text), ...q.choice.options.map((o) => {
        const b = act(ui, `choose-${q.id}-${o.id}`, '', () => send({ op: 'choose', id: q.id, option: o.id }), { cls: 'is-wide' }); b.append(h('strong', null, o.label), o.hint ? h('small', null, o.hint) : ''); return b;
      })) : null),
      led ? h('span', { class: 'done' }, 'Following') : act(ui, `follow-${q.id}`, 'Follow', () => { if (!q.tracked) send({ op: 'track', id: q.id }); ui.openworld.follow(true, q.id); }));
  }
  function refresh(force = false) {
    const v = sagaView(gs.you?.saga, { titles }), sig = JSON.stringify([v, ui.openworld?.following]);
    if (!force && sig === signature) return; signature = sig;
    el.hidden = !v || !(v.active.length || v.available.length || v.done.length); if (el.hidden) return;
    const campaign = [...gs.quests.values()].some((q) => q.chapter && !q.saga && !q.done), focus = el.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    const done = v.done.length ? h('details', { class: 'ae-ow-sec ae-ow-fold', open: doneOpen }, h('summary', null, `Behind you · ${v.done.length}`), h('ul', { class: 'ae-ow-log' }, ...v.done.map((d) => h('li', null, h('span', null, d.title), d.choice ? h('small', null, `You chose: ${String(d.choice).replace(/[-_]/g, ' ')}`) : null)))) : null;
    done?.addEventListener('toggle', () => { doneOpen = done.open; });
    el.replaceChildren(...[
      h('header', { class: 'ae-saga__head' }, h('h3', null, 'The realms'), h('small', null, `Act ${ACTS[v.act] ?? v.act}`),
        ui.openworld.following && campaign ? act(ui, 'campaign', 'Follow the campaign', () => ui.openworld.follow(false)) : null),
      v.active.length ? section('Under way', ...v.active.map(active)) : null,
      v.available.length ? section('Someone is asking for you', ...v.available.map((q) => h('article', { class: 'ae-saga__tale' }, mark(q), h('div', { class: 'tx' }, h('small', null, where(q)), h('h4', null, q.title), h('p', null, q.giver ? `Speak with ${q.giver}${q.realm ? ` in ${q.realm}` : ''}.` : '')), act(ui, `accept-${q.id}`, 'Take it up', () => send({ op: 'accept', id: q.id }))))) : null,
      done].filter(Boolean));
    if (focus) [...el.querySelectorAll('[data-key]')].find((k) => k.dataset.key === focus)?.focus({ preventScroll: true });
  }
  return { el, refresh, onOpen() { fetchTitles(); refresh(true); } };
}
