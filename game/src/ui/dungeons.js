// The named dungeons on the screen: what the interact key does at a door, a board, a puzzle or a case; a small tracker that says
// what is asked and how the hall's own rule goes; and the cards for what was won, found and decided. The simulation decides all
// of it (shared/sim/dungeons.js); the rooms and words are shared/dungeons.js.
//   createDungeons(ui) -> { action(p), refresh(), wake(), dispose() }
import './dungeons.css';
import { h, esc } from './dom.js';
import { PLACES, PLACE_BY_KEY, GROUNDS, GROUND_BY_KEY, HISTORY, KINDS, wallText } from '@shared/places.js';
import { createTown } from './town.js';
import { roomName } from '@shared/town.js';
import { isRoom, dungeonOf, hallOf, hallAt, fixtures, puzzleOf, tasksOf, LEVEL } from '@shared/dungeons.js';

const REACH = 3.4, DOOR = 6;
const WORK = {
  board: () => 'Read the steward\'s board by the door', fight: (h, room) => (h.wave ? `Hold ${room} · ${h.left} left` : `Go in, and hold ${room}`),
  puzzle: () => 'Settle the room', boss: (h, room, D) => (h.left ? `${D.boss}: wear it down until it yields` : `Go in to ${D.boss}`), evidence: () => 'Read what was kept, and decide what becomes of it',
};

export function createDungeons(ui) {
  const { ctx, gs } = ui, offs = [], mine = () => gs.you?.dungeons ?? null, hall = () => mine()?.hall ?? null;
  const send = (k, v) => ctx.net?.send?.({ t: 'hall', op: 'use', k, ...(v != null && { v }) });
  const title = h('div', { class: 'dn-title' }), work = h('div', { class: 'dn-work', 'aria-live': 'polite' }), tell = h('div', { class: 'dn-tell' }), rule = h('div', { class: 'dn-rule' }), pips = h('div', { class: 'dn-pips', 'aria-hidden': 'true' });
  const tracker = h('div', { class: 'dn-tracker', hidden: true, role: 'status' }, title, work, tell, rule, pips);
  const card = h('div', { class: 'dn-card', hidden: true, role: 'status', 'aria-live': 'polite' }); card.addEventListener('click', () => next());
  const layer = h('div', { class: 'dn-layer' }, tracker, card); ui.root.append(layer);
  const queue = []; let timer = 0, lit = 0, busy = false;

  function next() { clearTimeout(timer); const c = queue.shift(); card.hidden = !c; if (!c) return; card.innerHTML = c.html; card.classList.remove('is-in'); void card.offsetWidth; card.classList.add('is-in'); timer = setTimeout(next, c.ms); }
  const show = (html, ms = 9000) => { queue.push({ html, ms }); if (card.hidden) next(); };

  const ask = async (o) => { if (busy) return null; busy = true; try { return await ui.dialogs.showDialog(o); } finally { busy = false; } };
  const town = createTown(ui, { show, ask }); town.mount(layer);
  function refresh() {
    const a = hall(); ui.root.classList.toggle('is-under', !!a); tracker.hidden = !a || !gs.inGame; if (!a) return;
    if (isRoom(a.n)) { title.textContent = roomName(a.n); work.textContent = town.about(a.n); tell.hidden = rule.hidden = true; if (pips.dataset.sig !== '') { pips.dataset.sig = ''; pips.replaceChildren(); } return; }
    const D = dungeonOf(a.n), list = tasksOf(a.n), t = list[a.at], room = t && hallOf(a.n).rooms[t.room].name, fighting = t && (t.job === 'fight' || t.job === 'boss') && (a.wave > 0 || a.left > 0);
    title.textContent = D.name; work.textContent = t ? WORK[t.job](a, room, D) : 'Done here. The way out is ahead';
    tell.hidden = !(t?.job === 'puzzle'); if (!tell.hidden) tell.textContent = puzzleOf(a.n).tell(a.z);
    rule.hidden = !fighting && performance.now() > lit; rule.textContent = `${D.title}. ${D.how}`;
    const sig = `${a.at}/${list.length}`; if (pips.dataset.sig !== sig) { pips.dataset.sig = sig; pips.replaceChildren(...list.map((_, i) => h('i', { class: i < a.at ? 'on' : i === a.at ? 'now' : '' }))); }
  }

  /** What the interact key would do here: {label, d, run} or null. */
  function action(p) {
    const a = hall();
    if (!a) {
      if (!gs.alive) return null;
      let best = null, bd = DOOR; for (const d of ctx.net?.welcome?.world?.dungeons ?? []) { const q = Math.hypot(d.x - p.x, d.z - p.z); if (q < bd) { bd = q; best = d; } }
      if (!best) return town.outside(p);
      const m = mine(), at = m?.runs?.[best.n] ?? 0, all = tasksOf(best.n).length, t = tasksOf(best.n)[at];
      return { id: `hall:${best.n}`, d: bd, label: at && at < all ? `Go on with ${best.name}, from ${hallOf(best.n).rooms[t.room].name}` : `Go down into ${best.name}${gs.you.lvl < LEVEL - 2 ? ` (meant for level ${LEVEL})` : ''}`, run: () => ctx.net?.send?.({ t: 'hall', op: 'enter', n: best.n }) };
    }
    const at = hallAt(p.x, p.z); if (!at || !gs.alive) return null; if (isRoom(a.n)) return town.inside(a, at);
    const task = tasksOf(a.n)[a.at], z = puzzleOf(a.n); let best = null, bd = REACH;
    for (const f of fixtures(a.n)) {
      const d = Math.hypot(f.x - at.x, f.z - at.z); if (f.room > a.open || d >= (f.kind === 'part' ? Math.min(bd, 2.6) : bd)) continue;
      const act = offer(a, f, task, z); if (act) { bd = d; best = { id: `hall:${f.k}`, d, ...act }; }
    }
    return best;
  }
  function offer(a, f, task, z) {
    const D = dungeonOf(a.n);
    if (f.kind === 'out') return { label: 'Climb out to the road', run: () => send(f.k) };
    if (f.kind === 'exit') return { label: 'Go up into the daylight', run: () => send(f.k) };
    if (f.kind === 'rest') return { label: 'Sit and rest', run: () => send(f.k) };
    if (f.kind === 'board') return { label: 'Read the steward\'s board', run: async () => {
      const first = task?.job === 'board', v = await ask({ title: D.name, role: 'The steward\'s board', text: `${D.board} ${D.how}`, options: first ? [{ id: 'go', label: 'Go in' }, { id: null, label: 'Not yet' }] : [{ id: null, label: 'Go on' }] }); if (v === 'go') send('board', 'go'); } };
    if (f.kind === 'secret') return mine().secrets?.includes(a.n) ? null : { label: 'Feel along the edge of this panel', run: () => send('secret') };
    if (f.kind === 'case') {
      if (task?.job === 'evidence') return { label: 'Read what was kept here', run: async () => { const v = await ask({ title: 'What was kept here', role: D.name, text: D.proof, options: [...D.choices.map(([id, label]) => ({ id, label })), { id: null, label: 'Leave it on the table for now' }] }); if (v) send('case', v); } };
      const c = mine().choices?.[a.n]; return c && a.at >= tasksOf(a.n).length ? { label: 'Read it again', run: () => ask({ title: 'What was kept here', role: D.name, text: `${D.proof} You chose: ${D.choices.find((x) => x[0] === c)[1].replace(/^./, (s) => s.toLowerCase())}.`, options: [{ id: null, label: 'Go on' }] }) } : null;
    }
    if (f.kind !== 'part' || task?.job !== 'puzzle' || f.room !== task.room) return null;
    const q = z.ask(a.z, f.k); if (!q) return null;
    if (q.act) return { label: q.act, run: () => send(f.k) };
    return { label: `Look at ${q.title.startsWith('"') ? q.title : q.title.replace(/\.$/, '').replace(/^(The|A|An|Four|First|Second|Third)\b/, (s) => s.toLowerCase())}`, run: async () => { const v = await ask({ title: q.title, role: D.name, text: q.text, options: [...q.options.map(([id, label]) => ({ id, label })), { id: null, label: 'Leave it' }] }); if (v != null) send(f.k, v); } };
  }

  function onEvent(e) {
    if (isRoom(e.n)) return; const D = dungeonOf(e.n); if (!D) return;
    if (e.op === 'door') { if (e.text) ui.toast(e.text, 'good', 5200); else ui.toast(`The door to ${e.room} is open.`, 'good'); ui.sfx?.('confirm'); const t = tasksOf(e.n)[hall()?.at ?? 0]; void t; }
    else if (e.op === 'puzzle' && e.text) ui.toast(e.text, e.ok ? 'good' : 'info', 6000);
    else if (e.op === 'wave') ui.toast(e.wave === 1 ? 'Something is still at its post in here.' : 'More of them.', 'info');
    else if (e.op === 'held') ui.toast(`${e.room.replace(/^./, (s) => s.toUpperCase())} is quiet. You may go on.`, 'good');
    else if (e.op === 'boss') lit = performance.now() + 12000;
    else if (e.op === 'mark' && e.id === gs.selfId) ui.toast('The mark is on you. Take it to a name stone that is still lit.', 'bad', 4200);
    else if (e.op === 'yield') show(`<small>${esc(e.name)} yields</small><p>${esc(e.text)}</p>`, 11000);
    else if (e.op === 'reward') show(`<small>${e.first ? 'First time through' : 'Once more through'}</small><h3>${esc(D.name)}</h3><div class="dn-gains"><span>${e.xp} XP</span><span>${e.gold} gold</span><span>${e.shards} Weave Shards</span></div>${(e.items ?? []).map((i) => `<div class="dn-item rar-${esc(i.rarity)}">${esc(i.name)}</div>`).join('')}`);
    else if (e.op === 'secret') show(`<small>Found: ${esc(e.name)}</small><p>${esc(e.text)}</p><div class="dn-gains"><span>${e.shards} Weave Shards</span><span>${e.gold} gold</span></div>`, 12000);
    else if (e.op === 'done') { const c = D.choices.find((x) => x[0] === e.choice); show(`<small>${esc(D.name)}</small><h3>${esc(c?.[1] ?? 'Settled')}</h3><p>${e.first ? 'It is done, and it is written down. The way out is ahead.' : 'It is written down. The way out is ahead.'}</p>`); }
    refresh();
  }

  /** What the map shows: every door and place, named to those who have been there. */
  let marked = null, sig = '';
  function marks() {
    const w = ctx.net?.welcome?.world, m = mine(), found = gs.you?.places?.found ?? [], seen = gs.you?.places?.seen ?? [], now = `${w?.places?.length}:${seen.length}:${found.length}:${JSON.stringify(m?.runs)}:${m?.done?.length}`; if (marked && now === sig) return marked; sig = now;
    return marked = [...(w?.dungeons ?? []).map((d) => { const at = m?.runs?.[d.n] ?? 0, done = m?.done?.includes(d.n); return { shape: 'hall', name: d.name, x: d.x, z: d.z, found: !!at || done, done, sub: done ? 'You have been through it. It can be walked again' : at ? 'You have begun. What you opened is still open' : `A dungeon. Meant for level ${LEVEL} and up` }; }),
      ...(w?.places ?? []).map(([key, x, , z]) => { const t = PLACE_BY_KEY[key], got = found.includes(key); return { shape: t.kind, name: t.name, x, z, found: got, sub: got ? `${KINDS[t.kind]}. A bed for anyone` : `${KINDS[t.kind]}. You have not been there` }; }),
      ...(w?.grounds ?? []).map(([key, x, z]) => { const t = GROUND_BY_KEY[key], got = seen.includes(key); return { shape: t.kind, name: t.name, x, z, found: got, sub: got ? t.say : { herds: 'Open country. Herds are seen here', yield: 'Open country. Good gathering', guardian: 'A great guardian keeps to this ground. It can be fought, or led away by the three posts that stand round it' }[t.kind] }; })];
  }
  // The journal's own page for it: where one has been, and what the walls say, in both readings.
  const book = h('details', { class: 'dn-book' }), head = h('summary', { class: 'dn-book__head' }), body = h('div'); book.append(head, body); let bookSig = '';
  function fill() {
    const a = gs.you?.places, m = mine(); if (!a) { book.hidden = true; return; } const now = JSON.stringify([a, gs.you?.town?.v, gs.you?.town?.seen?.length, gs.you?.town?.drill, gs.you?.town?.heard, m?.done, m?.secrets, m?.choices, book.open]); if (now === bookSig) return; bookSig = now; book.hidden = false;
    head.textContent = `Places and old walls · ${a.found.length} of ${PLACES.length} places, ${a.read.length} of ${HISTORY.length} walls, ${m?.done?.length ?? 0} of 15 dungeons`; if (!book.open) return;
    const part = (name, rows) => (rows.length ? [h('h4', null, name), ...rows] : []);
    body.replaceChildren(...part('What the walls say', HISTORY.filter((w) => a.read.includes(w.id)).map((w) => h('article', null, h('strong', null, w.name), h('p', null, wallText(w, { settled: Object.keys(gs.you.saga?.choices ?? {}).length, ending: gs.you.saga?.ending ?? null })), ...w.views.map(([who, text]) => h('p', { class: 'dn-said' }, h('b', null, `${who}. `), text))))),
      ...part('Dungeons', (m?.done ?? []).map((n) => { const D = dungeonOf(n), c = D.choices.find((x) => x[0] === m.choices?.[n]); return h('article', null, h('strong', null, D.name), h('p', null, `${D.proof}${c ? ` You chose: ${c[1].replace(/^./, (s) => s.toLowerCase())}.` : ''}`), m.secrets?.includes(n) ? h('p', { class: 'dn-said' }, D.found) : null); })),
      ...part('Places you have been', PLACES.filter((t) => a.found.includes(t.key)).map((t) => h('article', null, h('strong', null, `${t.name} · ${KINDS[t.kind]}`), h('p', null, t.work)))),
      ...part('Open ground', GROUNDS.filter((t) => a.seen?.includes(t.key)).map((t) => h('article', null, h('strong', null, t.name), h('p', null, t.say)))),
      ...part('In the capitals', town.pages()),
      ...(a.found.length || a.read.length ? [] : [h('p', null, 'Nothing yet. Towns, villages and watch houses stand between the capitals, and every one of them has a bed for you. The map shows where.')]));
  }
  book.addEventListener('toggle', fill);
  offs.push(ctx.bus.on('net:ev', (p) => { const e = p?.e ?? p; if (e?.type === 'hall') onEvent(e); else if (e?.type === 'town') { town.onEvent(e); refresh(); } else if (e?.type === 'place') ui.toast(e.ground ? `${e.name}. ${e.say}` : `${e.name}. ${e.kind}, ${e.n} of ${e.of} found. There is a bed here for anyone.`, 'good', 5200); }), ctx.bus.on('hall:in', ({ n }) => { const a = hall(); if (isRoom(n)) show(`<h3>${esc(roomName(n))}</h3><p>${esc(town.hello(n))}</p>`, 6500); else if (!a || a.at === 0) show(`<h3>${esc(dungeonOf(n).name)}</h3><p>There is a way out in every room. What you open stays open for you.</p>`, 6000); refresh(); }), ctx.bus.on('hall:out', () => { queue.length = 0; next(); refresh(); }));
  refresh();
  return { action, refresh: () => { refresh(); fill(); }, marks, journal: book, show, wake: () => (hall() ? { label: 'Get up again', text: isRoom(hall().n) ? 'You will wake on one of the beds here.' : 'You will wake at the last place of rest in this hall, with everything you opened still open. What you carry stays with you.' } : null), dispose() { for (const off of offs) off?.(); clearTimeout(timer); layer.remove(); book.remove(); ui.root.classList.remove('is-under'); } };
}
