// The Beasts screen (,): how the animals here fare and where they are now, what answers your call, and your notes on all
// fifteen. Names and words from shared/beasts.js, state from you.beasts. Nothing here runs down and nothing is taken back.
import { h } from '../dom.js';
import { OATHS, OATH_BY_ID } from '@shared/oaths.js';
import { opens, UNLOCK_BY_ID } from '@shared/unlocks.js';
import { BEAST_BY_ID, BEAST_OF, MOUNTS, SHAPES, SHAPE_REST_MS, SIGHTS, known } from '@shared/beasts.js';
import { emblemSVG } from '../emblems.js';
import { act, createFrame, pane, section } from './frame.js';

const FARES = { worn: 'Worn down', mending: 'On the mend', steady: 'Steady', thriving: 'Thriving' };
const WINDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** "120 steps to the north-east". North is where the map has it, -z. */
export function wayTo(from, to) {
  const dx = to.x - from.x, dz = to.z - from.z, d = Math.hypot(dx, dz);
  return d < 14 ? 'right here' : `${Math.round(d / 10) * 10} steps ${WINDS[(Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) + 8) % 8]}`;
}
/** What is still to do in a realm before its mount (3) or its shape (4) answers. */
export function stillTo(v, oath) {
  const bits = v?.notes?.[oath] ?? 0, b = BEAST_OF[oath], out = SIGHTS.map((_, i) => (bits >> i & 1 ? null : `see one ${b.does[i]}`)).filter(Boolean);
  if (!v?.tended?.[oath]) out.push(b.care.work.toLowerCase()); return out;
}
const mark = (oath) => h('span', { class: 'ae-beast-em', 'aria-hidden': 'true', html: emblemSVG(oath ?? 'oath-09', { title: false }) });
const pips = (n, of = 4) => h('span', { class: 'ae-path-pips', role: 'img', 'aria-label': `${n} of ${of} known` }, ...Array.from({ length: of }, (_, i) => h('i', { class: i < n ? 'on' : '' })));

export function createBeastScreen(ui) {
  const { gs, ctx } = ui, frame = createFrame(ui, 'beasts', 'Beasts');
  let signature = '', open = null, tick = 0;
  const send = (m) => ctx.net?.send?.({ t: 'beasts', ...m });

  function ride(v, m, mine, chosen, shape) {
    const have = (shape ? v.shapes : v.mounts).includes(m.id), need = shape ? 4 : 3, n = known(v, m.oath), todo = have ? [] : stillTo(v, m.oath);
    const b = have ? act(ui, `${shape ? 'shape' : 'mount'}-${m.id}`, chosen ? (shape ? 'Set it aside' : 'Answers') : shape ? 'Borrow it' : 'Choose', () => send(shape ? { op: 'shape', kind: chosen ? null : m.id } : { op: 'mount', kind: m.id }), { primary: !chosen, disabled: chosen && !shape }) : pips(Math.min(n, need), need);
    return h('li', { class: `ae-beast-ride${chosen ? ' is-chosen' : ''}${have ? '' : ' is-away'}` }, mark(m.oath), h('span', { class: 'tx' }, h('strong', null, m.name, mine ? h('em', null, 'your Oath') : null), h('small', null, have ? m.how : `To be known here: ${todo.slice(0, 2).join('; ')}${todo.length > 2 ? '; and more' : ''}.`)), b);
  }
  const order = (v, list, held, own) => [...list].sort((a, b) => (b.oath === own) - (a.oath === own) || held.includes(b.id) - held.includes(a.id) || known(v, b.oath) - known(v, a.oath));

  function here(v) {
    const r = v.here; if (!r) return h('p', { class: 'ae-ow-empty' }, 'No animals keep to this ground.');
    const b = BEAST_OF[r.oath], me = gs.pos(), site = r.at, seen = ctx.beasts?.nearest?.(me), close = seen && seen.d < 150 && seen.sub === b.id;
    return h('div', null, h('header', { class: 'ae-path-who' }, h('small', null, `In the lands of ${OATH_BY_ID[r.oath].name}`), h('h3', null, b.name)),
      h('p', null, `The ground is ${FARES[r.fares].toLowerCase()}. ${r.fares === 'thriving' ? 'They come in numbers.' : r.worn ? b.care.wear : 'They come and go as they always have.'}`),
      h('ul', { class: 'ae-path-needs' },
        site ? h('li', null, h('span', null, close ? 'The nearest is' : r.act === 'shelter' ? 'They shelter' : 'They feed'), h('b', null, wayTo(me, close ? seen : site))) : null,
        r.care ? h('li', { class: r.worn || !v.tended[r.oath] ? '' : 'is-met' }, h('span', null, r.worn || !v.tended[r.oath] ? b.care.work : 'The waymark'), h('b', null, wayTo(me, r.care))) : null));
  }

  function notes(v) {
    return h('ul', { class: 'ae-beast-notes' }, ...OATHS.map((o) => {
      const b = BEAST_OF[o.id], bits = v.notes[o.id] ?? 0, n = known(v, o.id), on = open === o.id;
      const head = h('button', { type: 'button', class: 'ae-beast-note', 'data-key': `note-${o.id}`, 'aria-expanded': String(on) }, mark(o.id), h('span', { class: 'tx' }, h('strong', null, n ? b.name : 'An animal you have not met'), h('small', null, o.name)), pips(n));
      head.onclick = () => { ui.sfx('click'); open = on ? null : o.id; draw(true); };
      return h('li', null, head, on ? h('ul', { class: 'ae-beast-lines' }, ...SIGHTS.map((_, i) => h('li', { class: bits >> i & 1 ? 'is-met' : '' }, bits >> i & 1 ? b.lines[i] : `Not yet seen ${b.does[i]}.`)), h('li', { class: v.tended[o.id] ? 'is-met' : '' }, v.tended[o.id] ? b.care.done : `Still to do: ${b.care.work.toLowerCase()}.`)) : null);
    }));
  }

  function draw(force = false) {
    const v = gs.you?.beasts, lvl = gs.level ?? 1, own = gs.character?.oath, sig = JSON.stringify([v, lvl]);
    if (!force && sig === signature) return; signature = sig;
    if (!v) { frame.draw(pane('empty', '', h('p', { class: 'ae-ow-empty' }, 'You have met no animals yet.'))); return; }
    const can = opens('shape', lvl), key = ui.controls?.name?.('mount'), shape = SHAPES.find((s) => s.id === v.shape), mount = MOUNTS.find((m) => m.id === v.mount) ?? MOUNTS[0];
    frame.draw(
      pane('here', 'is-side', here(v),
        v.look ? h('p', { class: 'ae-path-rider' }, h('strong', null, 'You are watching: '), `${BEAST_BY_ID[v.look.sub].name}, ${BEAST_BY_ID[v.look.sub].does[v.look.act]}.`) : null,
        section('How to know them', h('p', { class: 'ae-ow-note' }, 'Walk up softly and stand still until you have seen what it is doing. They feed by day, shelter from rain and at night, and go to new ground after rain. Work at the waymark brings more of them. Know three things about an animal and its realm will lend you a mount; know all four and it will lend you a shape.'))),
      pane('main', 'is-main',
        section('What answers your call', h('p', { class: 'ae-ow-note' }, `${shape ? `${shape.name} first, then the ${mount.name} while the shape rests.` : `The ${mount.name}.`} ${key ? `Press ${key}.` : 'Use the mount button.'}`),
          h('ul', { class: 'ae-beast-rides' }, ...order(v, MOUNTS, v.mounts, own).map((m) => ride(v, m, m.oath === own, m.id === v.mount, false)))),
        section('Borrowed shapes', h('p', { class: 'ae-ow-note' }, can ? `A shape lasts some moments and then rests for ${SHAPE_REST_MS / 1000} seconds. Everyone can see you, and a real blow ends it.` : `No shape will hold you before level ${UNLOCK_BY_ID.shape.level}.`),
          can ? h('ul', { class: 'ae-beast-rides' }, ...order(v, SHAPES, v.shapes, own).map((m) => ride(v, m, m.oath === own, m.id === v.shape, true))) : null),
        section('Your notes', notes(v))));
  }
  // Distances change as you look, so the side is drawn again now and then while it stands open.
  ctx.addUpdate?.((dt) => { if (frame.win.hidden || (tick += dt) < 2) return; tick = 0; if (!frame.win.contains(document.activeElement) || document.activeElement === frame.win) draw(true); }, 59);
  return { win: frame.win, onOpen: () => { open = gs.you?.beasts?.here?.oath ?? null; draw(true); }, refresh: draw, say: frame.say };
}
