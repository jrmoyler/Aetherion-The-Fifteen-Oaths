// The capitals on the screen: their street doors and rooms, the thing of its own in each quarter, the practice yards, and the work of
// leading a guardian away. ui/dungeons.js asks this what the interact key does and passes on what the simulation says. What may be
// done is decided in shared/sim/town.js and divert.js; the words are in shared/town.js.
//   createTown(ui, {show, ask}) -> {outside(p), inside(hall, at), about(n), hello(n), pages(), onEvent(e), mount(layer)}
import { h, esc } from './dom.js';
import { THINGS, TOOLS, JOBS_A_DAY, YARDS, YARD_R, DRILL, DIVERT, DIVERTING, LATER, realmOf, kindOf, roomNo, roomName, casesOf, jobOn } from '@shared/town.js';
import { TOWN_SPOTS } from '@shared/town-spots.js';
import { DUNGEONS, fixtures } from '@shared/dungeons.js';
import { OATHS } from '@shared/oaths.js';
import { HOUSES, LENT } from '@shared/houses.js';
import { HOME_PLOTS } from '@shared/homes.js';

const small = (s) => s.replace(/^./, (c) => c.toLowerCase());
const ABOUT = ['Hear a case, or look up what was settled', 'Take a tool, and see to what is on the bench', 'Beds, and the emergency stores', 'A shared kitchen, and a room that is lent'];
const HELLO = ['Three cases are open on the lecterns. Say what you think, or say later. The long desk keeps what has been settled in this realm.', 'Something on the bench wants mending. Read what is wrong with it, and then choose from the rack. A wrong tool harms nothing.', 'The beds are for anyone. There is a draught for you in the stores, once a day.', 'People live here. The pot is for anyone, and so is the room at the back. The board by the door says what the house asks of you, and where to get ground of your own.'];
const WAY = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** From the street door to the board where home ground is given, in words. */
function toYard(n) { const d = TOWN_SPOTS[n].doors, [x, z] = HOME_PLOTS[OATHS[n - 1].id].yard, dx = x - d[12], dz = z - d[14]; return `${Math.round(Math.hypot(dx, dz) / 10) * 10} m to the ${WAY[(Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) + 8) % 8]}`; }

export function createTown(ui, { show, ask }) {
  const { ctx, gs } = ui, mine = () => gs.you?.town ?? null, send = (m) => ctx.net?.send?.({ t: 'town', ...m }), use = (k, v) => send({ op: 'use', k, ...(v != null && { v: String(v) }) });
  const title = h('div', { class: 'dn-title' }), work = h('div', { class: 'dn-work', 'aria-live': 'polite' }), tell = h('div', { class: 'dn-tell' }), pips = h('div', { class: 'dn-pips', 'aria-hidden': 'true' }), tracker = h('div', { class: 'dn-tracker is-out', hidden: true, role: 'status' }, title, work, tell, pips);
  let lead = null, hide = 0;
  function track(name, what, note, n, at, ms = 0) { clearTimeout(hide); tracker.hidden = false; title.textContent = name; work.textContent = what; tell.textContent = note; tell.hidden = !note; pips.replaceChildren(...Array.from({ length: n }, (_, i) => h('i', { class: i < at ? 'on' : i === at ? 'now' : '' }))); if (ms) hide = setTimeout(() => { tracker.hidden = true; }, ms); }

  /** Out of doors: the nearest door, thing, yard gate or post. */
  function outside(p) {
    if (!gs.alive) return null; let best = null, bd = 1e9; const near = (x, z, r, f) => { const d = Math.hypot(x - p.x, z - p.z); if (d < r && d < bd) { const a = f(d); if (a) { bd = d; best = { d, ...a }; } } };
    const n = OATHS.findIndex((o) => Math.hypot(o.center[0] - p.x, o.center[1] - p.z) < 190) + 1, t = mine();
    if (n) {
      const S = TOWN_SPOTS[n]; for (let k = 0; k < 4; k++) near(S.doors[k * 4], S.doors[k * 4 + 2], 4.2, () => ({ id: `room:${n}.${k}`, label: `Go into the ${roomName(roomNo(n, k))}`, run: () => send({ op: 'enter', n: roomNo(n, k) }) }));
      THINGS[n - 1].forEach((q, i) => near(S.things[i * 4], S.things[i * 4 + 2], 3.8, () => ({ id: `thing:${n}.${i}`, label: q.act, run: () => send({ op: 'thing', n, k: i }) })));
    }
    for (const [m, x, , z] of ctx.net?.welcome?.world?.yards ?? []) near(x, z, YARD_R - 1, () => {
      if (t?.drilling || gs.you?.duel) return null; let other = null; gs.forEachEntity((a) => { if (a.kind === 'player' && !gs.isSelf(a.id) && a.position && a.alive !== false && Math.hypot(a.position.x - x, a.position.z - z) < YARD_R) other = a; });
      const alone = () => send({ op: 'yard', n: m }), best = t?.drill?.[m];
      return { idle: false, id: `yard:${m}`, label: other ? `Practise here, or ask ${other.name} to a bout` : `Practise your footwork${best ? ` · best ${best} of ${DRILL.marks}` : ''}`, run: other ? async () => { const v = await ask({ title: YARDS[m - 1].name, role: 'The yard rule', text: `${YARDS[m - 1].says} Either of you may say no. Nobody is hurt past it, and stepping over the rope ends it.`, options: [{ id: 'duel', label: `Ask ${other.name} to a bout` }, { id: 'alone', label: 'Practise alone' }, { id: null, label: 'Leave it' }] }); if (v === 'duel') ctx.net?.send?.({ t: 'duel', op: 'challenge', target: other.id }); else if (v === 'alone') alone(); } : alone };
    });
    (ctx.net?.welcome?.world?.diverts ?? []).forEach((list, i) => { for (let k = 0; k < 3; k++) near(list[k * 3], list[k * 3 + 2], DIVERTING.work, () => {
      const at = lead?.n === i + 1 ? lead.i : 0, D = DIVERT[i]; if (k < at || (lead?.n === i + 1 && lead.working && k === at)) return null;
      return { id: `post:${i + 1}.${k}`, label: k === at ? `${D.steps[k]} · lead the guardian away, ${k + 1} of 3` : `First: ${small(D.steps[at])}`, idle: k !== at, run: () => send({ op: 'divert', n: i + 1 }) };
    }); });
    return best;
  }

  /** In a room. */
  function inside(a, at) {
    const n = realmOf(a.n), t = mine(); let best = null, bd = 3.4; if (!t) return null;
    for (const f of fixtures(a.n)) { const d = Math.hypot(f.x - at.x, f.z - at.z); if (d >= bd) continue; const act = offer(a, f, n, t); if (act) { bd = d; best = { id: `room:${f.k}`, d, ...act }; } }
    return best;
  }
  const leave = (label = 'Leave it') => ({ id: null, label });
  function offer(a, f, n, t) {
    if (f.kind === 'street') return { label: 'Go out to the street', run: () => use(f.k) };
    if (f.kind === 'rest') return { label: 'Lie down for a while', run: () => use(f.k) };
    if (f.kind === 'table') return { label: 'Sit down and eat with them', run: () => use(f.k) };
    if (f.kind === 'bed') return { label: `Sleep in the lent room · ${LENT} minutes rested`, run: () => use(f.k) };
    if (f.kind === 'rule') return { label: 'Read the board by the door', run: () => ask({ title: roomName(a.n), role: 'The house rule', text: `${HOUSES[n - 1].rule} Under it, in another hand: for ground of your own, ask at the steward's board, ${toYard(n)} of this door. The first is free, and it is never taken back.`, options: [leave('Leave it')] }) };
    if (f.kind === 'stores') return t.parcelLeft ? { label: 'Take today\'s draught from the stores', run: () => use(f.k) } : { label: 'You have had today\'s draught', idle: true };
    if (f.kind === 'lectern') {
      const c = casesOf(n).find((x) => x.k === f.k), was = t.heard?.[n]?.[f.k];
      return { label: `${was === undefined ? 'Hear' : 'Hear again'} the case from ${c.name}`, run: async () => { const v = await ask({ title: c.name, role: `${c.who}, before the record`, text: `${c.text}${was === undefined ? '' : ` Last time you said: ${was === 2 ? 'later' : `"${small(c.sides[was])}"`}.`}`, options: [...c.sides.map((label, i) => ({ id: String(i), label })), { id: '2', label: LATER }, leave('Go on without a word')] }); if (v != null) use(f.k, v); } };
    }
    if (f.kind === 'desk') {
      if (kindOf(a.n)) return { label: 'Read the visitors\' book', run: () => ask({ title: 'The visitors\' book', role: roomName(a.n), text: 'Thanks, mostly. A drawing of a dog. Somebody has written: I was here four nights, and nobody asked me why. Underneath, in another hand: nor me.', options: [leave('Close it')] }) };
      const D = DUNGEONS[n - 1], d = gs.you?.dungeons, c = d?.done?.includes(n) ? D.choices.find((x) => x[0] === d.choices?.[n]) : null;
      return { label: 'Look up what was settled', run: async () => { const v = await ask({ title: D.name, role: 'The record', text: c ? `${D.proof} The entry says: ${small(c[1])}. It may be altered. The old one is struck through, and stays where it can be read.` : 'The page is ruled, and has a heading, and is empty. Whatever is kept down there has not been brought up yet.', options: [...(c ? D.choices.filter((x) => x !== c).map(([id, label]) => ({ id, label })) : []), leave(c ? 'Let it stand' : 'Close it')] }); if (v) use('desk', v); } };
    }
    if (f.kind === 'rack') return { label: t.tool ? `You have ${TOOLS[t.tool][1]}. Change it` : 'Choose a tool from the rack', run: async () => { const v = await ask({ title: 'The rack', role: roomName(a.n), text: 'Each has its outline painted behind it, so that it is plain what is missing.', options: [...Object.entries(TOOLS).map(([id, [label]]) => ({ id, label: label.replace(/^./, (x) => x.toUpperCase()) })), leave()] }); if (v) use('rack', v); } };
    if (f.kind === 'bench') {
      const J = jobOn(n, t.today), over = t.mended?.includes(n) || t.left <= 0; if (over) return { label: t.mended?.includes(n) ? 'Today\'s work here is done' : `You have mended ${JOBS_A_DAY} things today`, idle: true };
      return { label: t.tool ? `Try ${TOOLS[t.tool][0]} on ${J.thing}` : `Look at ${J.thing}`, run: async () => { if (t.tool) return use('bench'); await ask({ title: J.thing.replace(/^./, (x) => x.toUpperCase()), role: 'On the bench', text: `${J.fault} The tools are on the rack.`, options: [leave('Go and choose one')] }); } };
    }
    return null;
  }

  function onEvent(e) {
    if (e.op === 'thing') {
      const q = THINGS[e.n - 1]?.[e.i]; if (!q) return; show(`<small>${esc(q.quarter)}${e.first && e.xp ? ` · ${e.xp} XP` : ''}</small><p>${esc(q.text)}</p>${e.first ? `<small>${e.seen} of ${e.of} in this city</small>` : ''}`, 7500);
      if (e.all) show('<small>You have been into every quarter of this city</small><div class="dn-gains"><span>2 Weave Shards</span><span>60 gold</span></div>', 8000); else if (e.first) ui.sfx?.('confirm');
    } else if (e.op === 'said') { ui.toast(e.text, e.ok ? 'good' : 'info', 6000); }
    else if (e.op === 'mended') { ui.sfx?.('confirm'); show(`<small>Mended</small><p>${esc(e.text)}</p><div class="dn-gains"><span>${e.xp} XP</span><span>${e.gold} gold</span></div><small>${e.left ? `You may mend ${e.left} more today` : 'That is your share for today'}</small>`, 8000); }
    else if (e.op === 'drill') {
      const Y = YARDS[e.n - 1]; if (e.state === 'start') track(Y.name, 'Step off each mark before it fills', 'Nothing here can hurt you.', 0, 0);
      else if (e.state === 'left') { tracker.hidden = true; ui.toast('You leave the practice there.', 'info'); }
      else { track(Y.name, `${e.clean} of ${e.of} stepped off`, e.good ? 'Cleanly done.' : 'Move as it begins, not as it lands.', e.of, e.clean, 7000); if (e.best) ui.toast('Your best in this yard.', 'good'); }
    } else if (e.op === 'divert') {
      const D = DIVERT[e.n - 1]; if (e.state === 'broken') { lead = null; tracker.hidden = true; return ui.toast('It will not be led now. Let it settle, and begin again.', 'bad', 5200); }
      lead = { n: e.n, i: e.i, working: e.state === 'work' };
      if (e.state === 'gone') { track('It goes', D.gone, '', 3, 3, 14000); const n = e.n; setTimeout(() => { if (lead?.n === n) lead = null; }, 14000); return; }
      if (e.state === 'step') ui.toast(`${D.steps[e.i - 1]}: done.`, 'good');
      track(D.steps[e.i], e.state === 'work' ? `Stay by the post. Step off what falls, and come back. ${Math.min(99, Math.round(e.done * 100))} in the hundred` : 'Go round to the next post. Do not strike it, and do not go in close', D.why, 3, e.i, 90000);
    }
  }
  /** The journal's entries: the cases answered, and the yards. */
  function pages() {
    const t = mine(); if (!t) return []; const out = [];
    for (let n = 1; n <= 15; n++) { const got = THINGS[n - 1].filter((_, i) => t.seen?.includes(`${n}.${i}`)), said = casesOf(n).filter((c) => t.heard?.[n]?.[c.k] !== undefined), best = t.drill?.[n], ate = t.supper?.includes(n); if (!got.length && !said.length && !best && !ate) continue;
      out.push(h('article', null, h('strong', null, `${OATHS[n - 1].capital ?? OATHS[n - 1].name}, ${got.length} of ${THINGS[n - 1].length} quarters`), ...got.map((q) => h('p', { class: 'dn-said' }, h('b', null, `${q.quarter}. `), q.text)), ...said.map((c) => h('p', null, `${c.name}. You said: ${t.heard[n][c.k] === 2 ? 'later' : small(c.sides[t.heard[n][c.k]])}.`)), ate ? h('p', null, `You have eaten at the ${roomName(roomNo(n, 3))}. ${HOUSES[n - 1].table[0]}`) : null, best ? h('p', null, `${YARDS[n - 1].name}: ${best} of ${DRILL.marks} marks stepped off.`) : null)); }
    return out;
  }
  return { outside, inside, pages, onEvent, about: (n) => { const t = mine(); return kindOf(n) === 1 && t ? (t.mended?.includes(realmOf(n)) ? 'Today\'s work here is done' : t.tool ? `You have ${TOOLS[t.tool][1]}` : ABOUT[1]) : ABOUT[kindOf(n)]; }, hello: (n) => HELLO[kindOf(n)], mount: (layer) => layer.append(tracker) };
}
