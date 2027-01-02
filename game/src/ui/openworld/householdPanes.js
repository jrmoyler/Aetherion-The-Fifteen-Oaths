// The parts of the Home and Trades screens about life around a house (shared/sim/household.js): arrangements kept, animals,
// the hall held in common, a line in the water, and the purpose a batch is made for.
import { h } from '../dom.js';
import { MATERIALS } from '../../../../shared/crafting.js';
import { BEAST_OF } from '../../../../shared/beasts.js';
import { realmName } from '../../../../shared/homes.js';
import { CAST_STEPS, FINISHES, FISH, HALL_RANKS, HERD_MAX, WATERS, hallMay, hallRank } from '../../../../shared/household.js';
import { act, section } from './frame.js';
import { tile } from './tile.js';

const note = (text) => h('p', { class: 'ae-ow-note' }, text), acts = (...a) => h('div', { class: 'ae-ow-acts' }, ...a.filter(Boolean)), lines = (rows) => h('ul', { class: 'ae-ow-lines' }, ...rows);
const line = (title, small, ...right) => h('li', { class: 'ae-ow-line' }, h('span', { class: 'tx' }, h('strong', null, title), small ? h('small', null, small) : null), h('span', { class: 'ae-ow-pair' }, ...right.filter(Boolean)));

export function plansPane(ui, v, send) {
  const plans = v.site?.plans ?? [], mine = !!v.site?.mine; if (!v.canPlace || (!mine && !plans.length)) return null;
  return section('Arrangements', plans.length ? lines(plans.map(([n, short], i) => line(`Arrangement ${i + 1}`, `${n} ${n > 1 ? 'pieces' : 'piece'}${short ? ` · ${short} no longer yours` : ''}`, act(ui, `recall-${i}`, 'Go back to it', () => send({ op: 'recall', n: i }), { primary: false }), mine ? act(ui, `over-${i}`, 'Write over', () => send({ op: 'keep', n: i })) : null, mine ? act(ui, `drop-${i}`, 'Let go', () => send({ op: 'drop', n: i })) : null))) : note('Keep how the house stands now, try something else, and come back to it on any day.'),
    mine && plans.length < 4 ? acts(act(ui, 'keep', 'Keep this arrangement', () => send({ op: 'keep' }))) : null, plans.length ? note('What stands here now is put by first. Nothing is lost, and Undo brings it back.') : null);
}
export function herdPane(ui, c, have, send) {
  const r = c.herd; if (!r) return null; const kind = BEAST_OF[c.oath], herb = have?.herb ?? 0;
  return section('Animals about the house', r.n ? h('p', null, `${r.n} ${kind.name}${r.n > 1 ? 's' : ''} ${r.n > 1 ? 'graze' : 'grazes'} by your ramp. ${r.fed ? 'They have been fed today.' : 'They find enough for themselves. Fed, they leave more on the fence.'}`) : note(r.known < 3 ? `A ${kind.name} will follow you home once you have written three things about it. You have ${r.known}. Watch it in the wild.` : `The ${kind.name} knows you. Ask one home with two herbs.`),
    r.known >= 3 || r.n ? acts(r.shed ? act(ui, 'comb', `Gather what is on the fence (${r.shed})`, () => send({ op: 'comb', oath: c.oath }), { primary: c.here, disabled: !c.here }) : null, r.n ? act(ui, 'feed', 'Feed them (1 herb)', () => send({ op: 'feed', oath: c.oath }), { disabled: !c.here || r.fed || herb < 1 }) : null, r.n < HERD_MAX && r.known >= 3 ? act(ui, 'herd', r.n ? 'Ask another (2 herbs)' : 'Ask one home (2 herbs)', () => send({ op: 'herd', oath: c.oath, n: 1 }), { disabled: !c.here || herb < 2 }) : null, r.n ? act(ui, 'herdoff', 'Let them go back', () => send({ op: 'herd', oath: c.oath, n: 0 }), { disabled: !c.here }) : null) : null,
    r.n ? note('They need nothing from you. Stay away a year and they will be here, and well.') : null);
}
export function askPane(ui, home, send) { const a = home?.ask; return a ? section('You are asked into a hall', h('p', null, `${a.by} asks you into ${a.name}. You may belong to one hall, and leave it when you like.`), acts(act(ui, 'hall-join', 'Join it', () => send({ op: 'hall-join' }), { primary: true }), act(ui, 'hall-no', 'Decline', () => send({ op: 'hall-no' })))) : null; }
/** Everything about the hall: who belongs, what each may do, and what is in the store. */
export function hallPane(ui, v, home, have, party, send) {
  const l = home?.hall; if (!l) return []; const may = (w) => hallMay(l.rank, w), rows = Object.keys(MATERIALS).filter((k) => l.store[k] || (l.open && have?.[k]));
  const free = party.filter((m) => !l.members.some((w) => w.name === m.name));
  return [h('div', { class: 'ae-ow-head' }, h('h3', null, l.name), h('p', null, `Its room is the ${l.rank === 'founder' ? 'home you gave over to it' : 'founder\'s home'} in ${realmName(l.oath)}. You are its ${hallRank(l.rank).name.toLowerCase()}. ${hallRank(l.rank).text}`)),
    section('The store', note(l.open ? l.left == null ? 'Take what is needed.' : `You may take ${l.left} more today.` : `Open it in the hall, or at the steward's board in ${realmName(l.oath)}.`), rows.length ? lines(rows.map((k) => h('li', { class: 'ae-ow-line' }, tile('material', k, 32, MATERIALS[k].name), h('span', { class: 'tx' }, h('strong', null, MATERIALS[k].name), h('small', null, `${l.store[k] ?? 0} in the store · you carry ${have?.[k] ?? 0}`)), l.open ? h('span', { class: 'ae-ow-pair' }, act(ui, `lay1-${k}`, 'Lay in 1', () => send({ op: 'hall-lay', kind: k, n: 1 }), { disabled: !have?.[k] }), act(ui, `lay10-${k}`, '10', () => send({ op: 'hall-lay', kind: k, n: 10 }), { disabled: !have?.[k], title: 'Lay in 10' }), act(ui, `take1-${k}`, 'Take 1', () => send({ op: 'hall-draw', kind: k, n: 1 }), { disabled: !l.store[k] || l.left === 0 }), act(ui, `take10-${k}`, '10', () => send({ op: 'hall-draw', kind: k, n: 10 }), { disabled: !l.store[k] || l.left === 0, title: 'Take 10' })) : null))) : h('p', { class: 'ae-ow-empty' }, 'The store is empty.')),
    section(`Who belongs · ${l.members.length}`, lines(l.members.map((m, n) => line(m.me ? `${m.name} (you)` : m.name, hallRank(m.rank).name, may('rank') && !m.me ? act(ui, `rank-${m.name}`, m.rank === 'keeper' ? 'Make a member' : 'Make a keeper', () => send({ op: 'hall-rank', n, option: m.rank === 'keeper' ? 'member' : 'keeper' })) : null, may('rank') && !m.me ? act(ui, `lead-${m.name}`, 'Hand the hall on', () => send({ op: 'hall-lead', n })) : null, may('send') && !m.me ? act(ui, `send-${m.name}`, 'Send away', () => send({ op: 'hall-send', n })) : null))),
      may('ask') ? free.length ? acts(...free.map((f) => act(ui, `hallask-${f.id}`, `Ask ${f.name} in`, () => send({ op: 'hall-ask', id: f.id })))) : note('To ask somebody in, travel in a party with them.') : null),
    section('What each may do', lines(HALL_RANKS.map((r) => line(r.name, r.text)))), l.log.length ? section('Lately', lines([...l.log].reverse().map((t) => h('li', { class: 'ae-ow-line' }, h('span', { class: 'tx' }, h('small', null, t)))))) : null,
    acts(l.rank === 'founder' ? act(ui, 'hall-close', 'Close the hall', () => send({ op: 'hall-close' }), { disabled: Object.keys(l.store).length > 0 || l.members.length > 1, title: 'Once its store is empty and nobody else belongs to it.' }) : act(ui, 'hall-leave', 'Leave the hall', () => send({ op: 'hall-leave' })))];
}
export const foundPane = (ui, c, home, send) => (home?.hall || !home ? null : section('A hall held in common', note(home.shared ? 'Give this house over as the room of a hall: its members come in, use the workshop and share one store. The house stays yours.' : 'Halls are founded in a world you share with others.'), home.shared ? acts(act(ui, 'hall-found', 'Found a hall here', () => send({ op: 'hall-found', oath: c.oath }), { disabled: !c.here })) : null));

// ---------------------------------------------------------------------------------------------- at the water
/** The cast in hand, or the stand one is at; null away from any water. */
export function waterPane(ui, home, pick, send) {
  const c = home?.cast, oath = c?.oath ?? home?.here?.bank; if (!oath) return null; const mine = Object.values(FISH).filter((f) => f.oath === oath);
  const book = section('What lives here', lines(mine.map((f) => line(home.fish?.[f.id] ? f.name : 'Not met yet', home.fish?.[f.id] ? `Met ${home.fish[f.id]} ${home.fish[f.id] > 1 ? 'times' : 'time'}` : ''))));
  if (!c) return [h('div', { class: 'ae-ow-head' }, h('h3', null, `The water of ${realmName(oath)}`), h('p', null, 'Read the water, choose a bait, mind the line. Nothing here is timed, and a wrong guess costs nothing.')), acts(act(ui, 'cast', 'Let down a line', () => send({ op: 'cast' }), { primary: true })), book, note('Everybody shares this water. When it is resting you may still fish, and let them go.')];
  const steps = h('ol', { class: 'ae-wright-steps' }, ...CAST_STEPS.map((s, i) => h('li', { class: i < c.step ? 'is-done' : i === c.step ? 'is-now' : '', 'aria-current': i === c.step ? 'step' : null }, s))), said = c.said ? h('p', { class: 'ae-wright-said', role: 'status' }, c.said) : null;
  if (c.step < 3) return [h('div', { class: 'ae-ow-head' }, h('h3', null, CAST_STEPS[c.step]), h('p', null, `The water of ${realmName(oath)}`)), steps, said, h('p', { class: 'ae-wright-sign' }, c.sign), h('div', { class: 'ae-home-choices is-tall' }, ...c.acts.map((t, n) => pick(`line-${n}`, t, c.out.includes(n), () => send({ op: 'line', n })))), acts(act(ui, 'wind', 'Wind in', () => send({ op: 'wind' })))];
  return [h('div', { class: 'ae-ow-head' }, h('h3', null, FISH[c.fish].name), h('p', null, c.first ? 'You have not met this one before.' : 'It lies quiet in the net.')), steps, said, acts(act(ui, 'net1', 'Keep it', () => send({ op: 'net', n: 1 }), { primary: c.left > 0, disabled: !c.left }), act(ui, 'net0', 'Let it go', () => send({ op: 'net', n: 0 }), { primary: !c.left })), note(c.left ? `This water can spare ${c.left} more. Kept, it cooks as any meat does.` : 'This water is resting. Let it go, and it will be fuller for whoever comes next.')];
}
export const watersNear = (pos) => Object.entries(WATERS).map(([oath, [x, z]]) => ({ oath, x, z, realm: realmName(oath), distance: Math.round(Math.hypot(x - (pos?.x ?? 0), z - (pos?.z ?? 0))) })).sort((a, b) => a.distance - b.distance);

// ---------------------------------------------------------------------------------------------- made for a purpose
export function purposePane(at, home, chosen, choose, choice) {
  if (at.make.rank < 2) return note('From Journeyman on, you may make a batch light, strong or fine for what will be made of it.'); const waits = home?.finish?.[at.oath];
  return h('div', null, h('p', null, 'What is it for?'), h('div', { class: 'ae-home-choices' }, choice('fin-none', !chosen, 'Anything', 'Ordinary goods, and good ones.', () => choose(null)), ...Object.entries(FINISHES).map(([id, f]) => choice(`fin-${id}`, chosen === id, f.name, f.text, () => choose(id)))), note(waits ? `${FINISHES[waits].name} goods lie ready. The next attuned piece you make from this realm carries it.` : 'The next attuned piece you make from this realm carries it. You get the same goods either way.'));
}
