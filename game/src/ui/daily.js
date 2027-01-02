// The day's board (shared/daily.js): oak, seven tallies for the week, three notices, and a small paper tag on the playing screen
// that leads to it. Loaded once the hero is in the world. The tag goes when the day's work is done, never asks twice, and the
// whole board can be put away in Settings; nothing in the game depends on it.
import { h } from './dom.js';
import { prefs } from './prefs.js';
import './daily.css';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SAY = { kept: 'kept', done: 'today, kept', rest: 'a rest day', missed: 'not visited', today: 'today', ahead: 'to come', before: '' };
export const runText = (n) => (n > 1 ? `${n} days running` : n === 1 ? 'The first day' : 'A new run');
/** What the board says under the week. Plain facts; nobody is hurried. */
export function underWeek(d) {
  if (d.owed && !d.taken) return 'This board was read ahead of its days. The gifts return once the days have caught up.';
  if (d.back) return `Welcome back. Your best run was ${d.best} days, and it still stands.`;
  if (d.rested) return 'You had a rest day. The run holds: one in seven is free.';
  if (d.best > d.streak) return `Your best run: ${d.best} days. One missed day in seven is free.`;
  return 'One missed day in seven is free, and your best run is never lost.';
}
export const tagText = (d) => { const n = d.tasks.filter((t) => t.n >= t.of).length; return !d.taken ? 'Board' : n < d.tasks.length ? `${n} of ${d.tasks.length}` : null; };

export function mount(ui) {
  const { ctx, gs } = ui, on = () => prefs.get('board') !== false, daily = () => gs.you?.daily;
  const send = (op) => ctx.net?.send?.({ t: 'daily', op });
  let drawn = '', took = false;

  const close = h('button', { type: 'button', class: 'ae-x', 'aria-label': 'Close' }, h('span', { class: 'dl-x', 'aria-hidden': 'true' }));
  close.onclick = () => ui.closeWindow('board');
  const body = h('div', { class: 'dl-body ae-scroll' });
  const win = h('div', { class: 'ae-window ae-panel dl', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-label': 'The day’s board' }, h('div', { class: 'ae-titlebar' }, h('h2', null, 'The day’s board'), close), body);

  const note = (cls, ...kids) => h('section', { class: `dl-note ${cls}` }, ...kids);
  function draw() {
    const d = daily(); if (!d || win.hidden) return;
    const sig = JSON.stringify(d); if (sig === drawn) return; drawn = sig;
    const focus = body.contains(document.activeElement) ? document.activeElement.dataset.key : null, at = body.scrollTop, left = d.tasks.filter((t) => t.n < t.of).length;
    const take = h('button', { type: 'button', class: 'ae-btn ae-btn--primary dl-take', 'data-key': 'take', 'data-nav-default': '' }, d.owed ? 'Mark the day' : `Take today’s gift: ${d.gift}`);
    take.onclick = () => { if (took) return; took = true; take.disabled = true; if (send('claim') === false) { took = false; take.disabled = false; ui.toast('The realm did not answer. Try again in a moment.', 'warn'); } };
    if (d.taken) took = false;
    const turnOver = d.page && !d.page.text ? h('button', { type: 'button', class: 'ae-btn ae-btn--sm', 'data-key': 'read' }, 'Turn it over') : null;
    if (turnOver) turnOver.onclick = () => send('read');
    body.replaceChildren(h('div', { class: 'dl-side' },
      note('dl-week',
        h('h3', null, runText(d.streak)),
        h('ol', { class: 'dl-days' }, d.week.map((w, i) => h('li', { class: `is-${w.state}`, 'aria-label': `${DAYS[i]}: ${SAY[w.state]}` }, h('b', { 'aria-hidden': 'true' }, DAYS[i].slice(0, 2)), h('i', { 'aria-hidden': 'true' })))),
        h('p', { class: 'dl-under' }, underWeek(d)),
        d.taken ? h('p', { class: 'dl-taken', role: 'status' }, 'Today’s gift is yours.') : take),
      note('dl-tomorrow', h('h4', null, 'Tomorrow'), h('p', null, `${d.tomorrow.gift[0].toUpperCase()}${d.tomorrow.gift.slice(1)}. ${d.tomorrow.offer}`), h('p', { class: 'dl-small' }, `On the back: a page about ${d.tomorrow.page.replace(/^The /, 'the ')}.`))),
      h('div', { class: 'dl-main' },
      h('ol', { class: 'dl-tasks', 'aria-label': 'Today’s three tasks' }, d.tasks.map((t) => h('li', { class: `dl-note dl-task${t.n >= t.of ? ' is-done' : ''}` },
        h('i', { class: 'dl-box', 'aria-hidden': 'true' }), h('div', null, h('strong', null, t.text), h('p', null, t.n >= t.of ? 'Done, and paid.' : t.why)),
        h('span', { class: 'dl-count' }, t.n >= t.of ? null : t.of > 1 ? h('b', null, `${t.n} of ${t.of}`) : null, t.n >= t.of ? null : h('small', null, `${d.pay} coins`))))),
      note('dl-today', h('h4', null, 'Today'), h('p', null, d.offer.text, d.taken ? ' They know you have been by.' : ' Take the gift first, and they will honour it.'), h('p', { class: 'dl-small' }, 'The offer comes round every third day.'), !left || !d.hint ? null : h('p', { class: 'dl-small' }, d.hint)),
      note(`dl-back${d.page?.text ? ' is-read' : ''}`, h('h4', null, d.page ? d.page.title : 'On the back'), d.page?.text ? h('p', null, d.page.text) : d.page ? turnOver : h('p', null, 'There is writing on the other side. Finish the three and turn it over.'))),
    );
    body.scrollTop = at;
    if (focus) ([...body.querySelectorAll('[data-key]')].find((b) => b.dataset.key === focus) ?? win).focus({ preventScroll: true });
  }
  ui.registerWindow('board', { win, onOpen() { drawn = ''; took = false; draw(); send('look'); } });

  // The tag: paper, no number that grows, no colour of alarm. It steps aside in a fight.
  const word = h('span'), tag = h('button', { type: 'button', class: 'dl-tag ae-int', hidden: true, 'aria-label': 'Open the day’s board' }, word);
  tag.onclick = () => ui.openWindow('board');
  (ui.root.querySelector('.ae-hud') ?? ui.root).append(tag);
  function refresh() {
    const d = daily(), text = d && on() && gs.inGame ? tagText(d) : null;
    tag.hidden = !text; if (text && word.textContent !== text) word.textContent = text;
    draw();
  }
  const offs = [
    ctx.bus.on('net:you', () => queueMicrotask(refresh)), ctx.bus.on('net:welcome', () => queueMicrotask(refresh)), ctx.bus.on('game:start', refresh), prefs.subscribe((k) => { if (k === 'board') refresh(); }),
    ctx.bus.on('net:ev', (payload) => {
      const e = payload?.e ?? payload; if (e?.type !== 'daily' || e.op === 'claim' || !on() || !gs.isSelf(e.id)) return;
      ui.toast(`${e.text}${e.gold ? ` ${e.gold} coins.` : ''}${e.op === 'all' ? ' The day’s board is done.' : ''}`, 'good');
    }),
  ];
  refresh();
  return { win, refresh, dispose() { for (const off of offs) off?.(); tag.remove(); win.remove(); } };
}
