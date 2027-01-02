// The war grounds: where to sign up and on what terms, and the match at a glance. Words and states: warsView.js. Rules: shared/wars.js.
// The window never opens by itself and the tracker takes no focus. Loaded after the title.
import { h } from './dom.js';
import { ICONS } from './icons.js';
import { GROUNDS, GROUND_BY_ID } from '@shared/wars.js';
import { bookView, groundView, trackerView } from './warsView.js';
import { act } from './openworld/frame.js';
import './openworld/openworld.css';
import './wars.css';

export function mount(ui) {
  const { ctx, gs } = ui, send = (m) => { if (ctx.net?.send?.({ t: 'war', ...m }) === false) ui.toast('The realm did not answer. Try again in a moment.', 'warn'); }, now = () => ctx.net?.serverTime?.() ?? Date.now(), wars = () => gs.you?.wars;
  let at = null, loads = 0, practice = false, sig = '', book = null;

  // ---------- the window
  const close = h('button', { type: 'button', class: 'ae-x', 'aria-label': 'Close', html: ICONS.close }); close.onclick = () => ui.closeWindow('wars');
  const list = h('nav', { class: 'wr-list', 'aria-label': 'War grounds' }), body = h('div', { class: 'wr-body ae-scroll', tabindex: '0' });
  const win = h('div', { class: 'ae-window ae-panel wr', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-label': 'War grounds' }, h('div', { class: 'ae-titlebar' }, h('h2', null, 'War grounds'), close), h('div', { class: 'wr-cols' }, list, body));
  const nearest = () => { const p = gs.pos(), w = wars(), mine = w?.match?.f ?? w?.grounds?.find((g) => g.seats.some((s) => s.me))?.id; return mine ?? [...GROUNDS].sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0].id; };
  const view = (id) => groundView(id, wars(), { now: now(), pos: gs.pos(), materials: gs.you?.wilds?.materials, level: gs.level });
  const whenEl = h('p', { class: 'wr-when' });
  const TAB = { in: 'You are in it', watch: 'You are looking on', over: 'Just ended', signed: 'You are signed up', late: 'Under way', rest: 'Being set right' };
  const tabs = () => list.replaceChildren(...[...GROUNDS.map((g) => [g.id, g.title, TAB[view(g.id).state] ?? g.name]), ['book', 'The book', 'Results and standing']].map(([id, name, sub]) => { const b = act(ui, `g-${id}`, '', () => { at = id; loads = 0; if (id === 'book') send({ op: 'look' }); draw(true); body.scrollTop = 0; }, { cls: 'wr-tab' }); b.setAttribute('aria-pressed', String(id === at)); b.replaceChildren(h('strong', null, name), h('small', null, sub)); return b; }));
  const pairs = (rows) => h('dl', { class: 'wr-pairs' }, ...rows.flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)]));
  function drawBook(force) {
    const b = bookView(book, now()), key = JSON.stringify([b, GROUNDS.map((g) => view(g.id).state)]); if (!force && key === sig) return; sig = key;
    const focus = win.contains(document.activeElement) ? document.activeElement.dataset.key : null; tabs();
    body.replaceChildren(h('header', null, h('h3', null, 'The book')), ...(!b ? [h('p', null, 'The book is being fetched.')] : [h('p', { class: 'wr-what' }, b.season),
      h('h4', null, 'You'), b.mine ? pairs(b.mine) : h('p', null, 'You have not fought for a ground yet. Your standing begins at 1000 and moves a little with each result. It opens no door and pays nothing.'),
      h('h4', null, 'The last matches'), b.past.length ? h('ol', { class: 'wr-past' }, ...b.past.map((r) => h('li', null, h('span', null, r.when), h('strong', null, r.ground), h('em', null, r.what)))) : h('p', null, 'Nothing is written here yet.'),
      ...b.seasons.flatMap((s) => [h('h4', null, s.name), pairs(s.rows)])]));
    if (focus) [...win.querySelectorAll('[data-key]')].find((q) => q.dataset.key === focus)?.focus({ preventScroll: true });
  }
  function draw(force = false) {
    at ??= nearest(); if (at === 'book') return drawBook(force); const v = view(at), key = JSON.stringify([at, loads, practice, { ...v, when: 0, far: 0 }, GROUNDS.map((g) => view(g.id).state)]);
    whenEl.textContent = `${v.when}${v.far != null && v.state !== 'in' && v.state !== 'watch' ? ` · ${v.far < 1000 ? `${v.far} m` : `${(v.far / 1000).toFixed(1)} km`} from here` : ''}`;
    if (!force && key === sig) return; sig = key;
    const focus = win.contains(document.activeElement) ? document.activeElement.dataset.key : null, top = body.scrollTop;
    tabs();
    const join = (n) => send({ op: 'join', id: v.id, n, ...(practice && { practice: true }), ...(loads && !practice && v.pledge && { pledge: Math.min(loads, v.pledge[n].max) }) });
    const sides = h('div', { class: 'wr-sides' }, ...v.sides.map((s) => h('section', { class: `wr-side${s.mine ? ' is-mine' : ''}`, style: `--side:${s.color}` }, h('h3', null, s.name), s.duty ? h('p', null, s.duty) : null,
      h('p', { class: 'who' }, s.people.length ? `${s.people.join(', ')}${s.people.length < s.places ? ` and ${s.places - s.people.length} adventurers` : ''}` : `${s.places} adventurers, until somebody comes`),
      v.state === 'open' || v.state === 'late' || v.state === 'signed' ? act(ui, `side-${s.n}`, s.mine ? 'Your side' : v.state === 'late' ? 'Step in' : v.state === 'signed' ? 'Change to this side' : 'Sign up', () => join(s.n), { primary: !s.mine && v.state !== 'signed', disabled: !!v.why || s.full || s.mine }) : null)));
    const call = v.state === 'signed' ? h('div', { class: 'wr-call' }, act(ui, 'ready', v.ready ? 'Waiting for the others' : 'Begin now', () => send({ op: 'ready' }), { primary: true, disabled: v.ready }), act(ui, 'off', 'Take my name off', () => send({ op: 'leave' })), h('p', null, 'You are carried to your camp when the muster leaves, and back here when it is over.'))
      : v.state === 'in' || v.state === 'over' ? h('div', { class: 'wr-call' }, act(ui, 'leave', v.state === 'over' ? 'Go back where I came from' : 'Withdraw from the match', () => { send({ op: 'leave' }); ui.closeWindow('wars'); }), v.state === 'in' ? h('p', null, 'Nothing is taken from you. A friendly blade takes your place.') : null) : null;
    const eye = v.state === 'watch' ? h('div', { class: 'wr-call' }, act(ui, 'home', 'Go back where I came from', () => { send({ op: 'leave' }); ui.closeWindow('wars'); }, { primary: true }), h('p', null, 'You are carried back by yourself when the match is over.'))
      : v.canWatch ? h('div', { class: 'wr-call' }, act(ui, 'watch', 'Look on', () => { send({ op: 'watch', id: v.id }); ui.closeWindow('wars'); }), h('p', null, 'You are set down at the edge of the ground, and nobody can touch you there. Both sides see how many look on.')) : null;
    const work = v.work ? h('section', null, h('h4', null, v.work.pick ? 'What shall it do for everybody?' : 'What it does for everybody'), v.work.pick ? h('div', { class: 'wr-works' }, ...v.work.pick.map((k) => h('div', null, act(ui, `work-${k.id}`, k.name, () => send({ op: 'work', id: v.id, option: k.id })), h('p', null, k.what)))) : h('p', null, `${v.work.now.name}. ${v.work.now.what}`)) : null;
    const most = v.pledge ? Math.max(...v.pledge.map((p) => p.max)) : 0;
    const terms = v.state === 'open' ? h('div', { class: 'wr-terms' },
      h('label', { class: 'wr-check' }, Object.assign(h('input', { type: 'checkbox', 'data-key': 'practice' }), { checked: practice, onchange: (e) => { practice = e.target.checked; draw(true); } }), h('span', null, 'Practice only: no reward, and nobody’s banner moves')),
      most && !practice ? h('div', { class: 'wr-pledge' }, h('span', null, loads ? `You pledge ${loads} extra ${loads === 1 ? 'load' : 'loads'} (${loads * v.pledge[0].per} stone as a besieger, or timber as a warden). What is not used comes back.` : 'You may pledge your own stone or timber as extra supplies.'), act(ui, 'less', 'Fewer', () => { loads = Math.max(0, loads - 1); draw(true); }, { disabled: !loads }), act(ui, 'more', 'More', () => { loads = Math.min(most, loads + 1); draw(true); }, { disabled: loads >= most })) : null) : null;
    body.replaceChildren(...[h('header', null, h('h3', null, v.name), whenEl), h('p', { class: 'wr-what' }, v.what), v.why && v.state !== 'rest' ? h('p', { class: 'wr-why' }, v.why) : null, call, eye,
      h('section', { class: 'wr-stakes' }, h('h4', null, 'What is at stake'), h('ul', null, ...v.stakes.map((s) => h('li', null, s))), v.pay ? h('p', null, v.pay) : null), sides, v.duty ? h('p', null, v.duty) : null, terms, h('section', null, h('h4', null, 'If it is close'), h('p', null, v.tie)), v.lease ? h('p', { class: `wr-lease${v.lease.mine ? ' is-mine' : ''}` }, v.lease.text) : null, work].filter(Boolean));
    body.scrollTop = top; if (focus) [...win.querySelectorAll('[data-key]')].find((b) => b.dataset.key === focus && !b.disabled)?.focus({ preventScroll: true });
  }
  ui.registerWindow('wars', { win, onOpen() { at = nearest(); loads = 0; send({ op: 'look' }); draw(true); } });

  // ---------- the match at a glance
  const tTitle = h('strong'), tPhase = h('em'), tLeft = h('span', { class: 'ae-num' }), tRows = h('div', { class: 'wr-rows' }), tLine = h('p'), tNote = h('p', { class: 'note' }), tAim = h('button', { type: 'button', class: 'ae-ow-btn wr-aim', tabindex: '-1', hidden: true }), bar = h('i'), tAct = h('div', { class: 'wr-act', hidden: true }, h('span'), h('div', null, bar));
  const open = h('button', { type: 'button', class: 'ae-ow-btn', tabindex: '-1' }, 'Terms, leaving'); open.onclick = () => { ui.sfx('click'); ui.openWindow('wars'); };
  tAim.onclick = () => { const m = wars()?.match; if (m) send({ op: 'aim', option: m.aim === 'gate' ? 'wall' : 'gate' }); };
  const tracker = h('section', { class: 'wr-track ae-panel', hidden: true, 'aria-label': 'The match' }, h('header', null, h('div', null, tTitle, tPhase), tLeft), tRows, tLine, tNote, tAct, h('div', { class: 'wr-keys' }, tAim, open));
  if (ui.hud?.column) ui.hud.notes.before(tracker); else ui.root.append(tracker); // the column under the vitals; while a match runs the errands in it stand aside
  let rowSig = '', taught = null;
  function track() {
    const w = wars(), t = gs.inGame && trackerView(w, now()); tracker.hidden = !t; ui.root.classList.toggle('has-war', !!t); if (!t) { taught = null; return; }
    const m = w.match, set = (el, s) => { if (el.textContent !== s) el.textContent = s; };
    set(tTitle, t.title); set(tPhase, t.phase); set(tLeft, t.left); set(tLine, t.line); set(tNote, t.note ?? ''); tNote.hidden = !t.note;
    // The long line is for learning the rules; once the fight is well under way it makes room.
    const phase = m?.phase ?? 'registration'; if (taught?.phase !== phase) taught = { phase, t: performance.now() }; tLine.hidden = !!m && !m.result && performance.now() - taught.t > 14000;
    const key = t.rows.map((r) => r.name + r.mine).join(); if (key !== rowSig) { rowSig = key; tRows.replaceChildren(...t.rows.map((r) => h('div', { class: r.mine ? 'is-mine' : '', style: `--side:${r.color}` }, h('span', null, r.mine ? `${r.name} (you)` : r.name), h('b', { class: 'ae-num' }), h('i', { class: 'm' }, h('i'))))); }
    t.rows.forEach((r, i) => { const el = tRows.children[i]; set(el.children[1], r.text); el.children[2].firstElementChild.style.width = `${Math.round(r.share * 100)}%`; });
    tAim.hidden = !(m?.phase === 'assault' && m.side === 0 && Object.values(m.pieces).every((p) => p.stage !== 'breached')); if (!tAim.hidden) set(tAim, m.aim === 'gate' ? 'Aim at the wall' : 'Aim at the gate');
    const a = m?.act; tAct.hidden = !a; if (a) { set(tAct.firstElementChild, { crew: 'Crewing the trebuchet', mend: 'Mending', patch: 'Setting it right', break: 'Breaking it' }[a.kind] ?? ''); bar.style.width = `${Math.round(Math.min(1, 1 - (a.until - now()) / a.ms) * 100)}%`; }
  }
  // ---------- what happened, in few words
  const SAY = {
    breach: (e, m) => (e.piece === 'gate' ? 'The gate is down.' : 'The cracked wall is down.') + (m.side === 0 ? ' Into the courtyard!' : ' Hold the courtyard!'), engine: (e, m) => (m.side === 0 ? 'Your trebuchet is broken. Set it right.' : 'Their trebuchet is broken.'), overtime: () => 'Overtime. It ends when the ring is clear.',
    take: (e, m) => { const g = GROUND_BY_ID[e.f], n = g.nodes.find((q) => q.id === e.node)?.name; return e.side === m.side ? `Your side holds ${n}.` : `The ${g.sides[e.side]} hold ${n}.`; }, wave: (e) => (e.moved ? 'Your side rises at the second camp.' : null),
  };
  const offs = [ctx.bus.on('net:you', () => { track(); if (!win.hidden) draw(); }), ctx.bus.on('net:ev', (p) => {
    const e = p?.e ?? p; if (e?.type !== 'war') return; const m = wars()?.match;
    if (e.op === 'book') { book = e; if (!win.hidden && at === 'book') draw(); return; }
    if (e.op === 'end') {
      const g = GROUND_BY_ID[e.f], won = e.winner === e.side, pay = e.paid;
      ui.notify.celebrate({ kind: 'quest', kicker: g.name, title: e.winner < 0 ? 'Nobody won' : won ? 'Your side won' : `The ${g.sides[e.winner]} won`, sub: e.practice ? 'Practice: nothing changes hands.' : pay?.gold ? `${pay.gold} gold, ${pay.shards} Weave Shards${won ? ', and your banner over the ground' : ''}. Standing ${pay.standing}${pay.shift ? ` (${pay.shift > 0 ? 'up' : 'down'} ${Math.abs(pay.shift)})` : ''}.` : 'You did too little to share in the reward.' });
    } else if (m && m.f === e.f && SAY[e.op]) { const s = SAY[e.op](e, m); if (s) ui.toast(s, e.op === 'take' && e.side !== m.side ? 'warn' : 'good'); }
  })];
  let beat = 0; offs.push(ctx.addUpdate?.((dt) => { if ((beat += dt) < .2) return; beat = 0; track(); if (!win.hidden) draw(); }));
  return { draw, dispose() { for (const off of offs) off?.(); tracker.remove(); } };
}
