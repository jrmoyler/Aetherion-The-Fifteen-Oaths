// The Trades screen: thirty trades, two to a realm, and the batch on the bench. Nothing here is timed.
import { h } from '../dom.js';
import { act, createFrame, meter, pane, section } from './frame.js';
import { tradesView } from './homeView.js';
import { purposePane, waterPane, watersNear } from './householdPanes.js';
import { tile } from './tile.js';

const STEPS = ['Inspect the stock', 'Answer the work', 'Check the label'];
export function createTradesScreen(ui) {
  const { gs, ctx } = ui, frame = createFrame(ui, 'trades', 'Trades');
  let signature = '', chosen = null, purpose = null, ashore = false;
  const send = (m) => ctx.net?.send?.({ t: 'home', ...m });
  const pick = (key, text, out, fn) => { const b = h('button', { type: 'button', class: 'ae-home-choice is-answer', 'data-key': key, disabled: out }, h('strong', null, text), out ? h('small', null, 'You have ruled this out.') : null); b.onclick = () => { ui.sfx('click'); fn(); }; return b; };
  const choice = (key, on, title, text, fn) => { const b = h('button', { type: 'button', class: 'ae-home-choice', 'data-key': key, 'aria-pressed': String(on) }, h('strong', null, title), h('small', null, text)); b.onclick = () => { ui.sfx('click'); fn(); }; return b; };
  function bench(j) {
    const body = j.step === 0 ? [h('p', null, `Three lots lie on the bench. Take the sound one. Sound stock looks like this: ${j.good.charAt(0).toLowerCase()}${j.good.slice(1)}`), h('div', { class: 'ae-home-choices is-tall' }, ...j.lots.map((t, n) => pick(`lot-${n}`, t, j.out.includes(n), () => send({ op: 'lot', n }))))]
      : j.step === 1 ? [h('p', { class: 'ae-wright-sign' }, j.sign), h('p', null, 'What do you do?'), h('div', { class: 'ae-home-choices is-tall' }, ...j.acts.map((t, n) => pick(`act-${n}`, t, j.out.includes(n), () => send({ op: 'act', n }))))]
      : [h('div', { class: 'ae-ow-gauge ae-wright-gauge' }, h('span', null, `The gauge reads ${j.reading} ${j.unit}`), h('b', null, `Label: ${j.rating}`), meter(Math.min(1, j.reading / j.rating / 1.25), { label: `${j.reading} of ${j.rating}`, marks: [.8, .72] })), h('p', { class: 'ae-ow-note' }, `At the label or above, it holds. Down to ${Math.round(j.rating * .9)}, it earns the lower mark. Below that, it goes back.`), h('div', { class: 'ae-home-choices is-tall' }, ...j.calls.map((t, n) => pick(`call-${n}`, t, false, () => send({ op: 'call', n }))))];
    return [h('div', { class: 'ae-ow-head' }, h('h3', null, j.work), h('p', null, `${j.station} · ${j.lesson ? 'your first lesson' : j.clean ? 'clean so far' : 'a little untidy'}`)),
      h('ol', { class: 'ae-wright-steps' }, ...STEPS.map((s, i) => h('li', { class: i < j.step ? 'is-done' : i === j.step ? 'is-now' : '', 'aria-current': i === j.step ? 'step' : null }, s))),
      j.near ? null : h('p', { class: 'ae-ow-note' }, 'The batch is on the bench. Go back to it to carry on.'), j.said ? h('p', { class: 'ae-wright-said', role: 'status' }, j.said) : null, ...body, h('div', { class: 'ae-ow-acts ae-wright-leave' }, act(ui, 'leave', j.step === 2 ? 'Leave it to the steward' : 'Leave the bench', () => send({ op: 'leave' })), h('span', { class: 'ae-ow-note' }, j.step === 2 ? 'Three of the four are sent on to you.' : 'Nothing is used up yet.'))];
  }
  const standing = (t, text) => h('div', { class: 'ae-wright' }, h('div', { class: 'ae-ow-gauge' }, h('span', null, h('strong', null, t.name), ` · ${t.title}`), h('b', null, t.next ? `${t.next.left} to ${t.next.name}` : 'Nothing left to prove'), meter(t.share, { label: `${t.name}: ${t.title}` })), h('p', { class: 'ae-ow-note' }, text), t.next ? h('p', { class: 'ae-ow-note' }, `As ${t.next.name}: ${t.next.gives}`) : null);
  function yard(v) {
    const a = v.at, r = a;
    return [h('div', { class: 'ae-ow-head' }, h('h3', null, `The ${a.station}`), h('p', null, a.here ? { home: 'In your own workshop.', guest: 'In a workshop you have been given the use of. You work with what you carry.', yard: `In the yard of ${a.realm}.` }[v.whose] : a.why), v.teacher && a.here ? h('p', { class: 'ae-wright-said' }, `${v.teacher} is a master of this and watches your hands. You learn half as much again.`) : null),
      section(a.work, h('ul', { class: 'ae-ow-lines' }, ...a.needs.map((n) => h('li', { class: 'ae-ow-line' }, tile('material', n.id, 32, n.name), h('span', { class: 'tx' }, h('strong', null, n.name), h('small', null, n.from === 'gathered here' ? `Gathered in ${a.realm}` : `From ${n.from}`)), h('b', null, a.lesson ? 'lent' : `${n.have}/${n.need}`)))),
        h('p', null, `Gives 4 ${a.gives}, and something saved from the offcuts. You hold ${a.held}.`), a.lesson ? null : purposePane(a, gs.you?.home, purpose, (f) => { purpose = f; draw(true); }, choice), h('div', { class: 'ae-ow-acts' }, act(ui, 'begin', a.lesson ? 'Take the first lesson' : 'Begin a batch', () => send({ op: 'begin', option: a.lesson ? undefined : purpose ?? undefined }), { primary: a.ready, disabled: !a.ready || !!v.job }), a.here ? null : act(ui, 'show', 'Show me on the map', () => ui.openworld.showGround?.(a))), a.here && a.why ? h('p', { class: 'ae-ow-note' }, a.why) : null),
      section('Put it to use', h('p', null, `${a.service}: one of these goods, carried to the ${a.who} who needs it.`), v.errand ? h('p', { class: 'ae-wright-said' }, `You carry work already: ${v.errand.service.charAt(0).toLowerCase()}${v.errand.service.slice(1)}. Speak with the ${v.errand.who} of ${v.errand.realm}.`) : null,
        h('div', { class: 'ae-ow-acts' }, v.errand ? act(ui, 'lay', 'Give the work back', () => send({ op: 'lay' })) : act(ui, 'errand', 'Take the work', () => send({ op: 'errand' }), { primary: a.here && a.held > 0 && !a.ready, disabled: !a.here || !a.held }))),
      section('What they call you here', standing(r.make, 'Learned by making this realm\'s goods.'), standing(r.serve, 'Learned by carrying them to those in need.')),
      h('p', { class: 'ae-ow-note' }, 'The same batch over and over teaches less each time. Another trade, or half an hour, clears the head.')];
  }
  function draw(force = false) {
    const v = tradesView(gs.you && { ...gs.you, oath: gs.character?.oath }, { chosen, pos: gs.pos() }), home = gs.you?.home, sig = JSON.stringify([v, home?.cast, home?.fish, home?.finish, home?.here?.bank, purpose]); if (!force && sig === signature) return; signature = sig;
    if (!v) { frame.draw(pane('empty', '', h('p', { class: 'ae-ow-empty' }, 'No trade is yours yet.'))); return; }
    const row = (r) => { const b = h('button', { type: 'button', class: 'ae-ow-camp', 'data-key': `trade-${r.oath}`, 'aria-pressed': String(r.oath === v.at.oath), disabled: !!v.job && r.oath !== v.job.oath, style: `--rc:${r.accent ?? 'var(--gold)'}` }, h('span', { class: 'ae-home-chip' }), h('span', { class: 'tx' }, h('strong', null, r.realm.replace(/^the /, 'The ')), h('small', null, `${r.make.name}${r.make.xp ? `, ${r.make.title}` : ''}`), h('small', null, `${r.serve.name}${r.serve.xp ? `, ${r.serve.title}` : ''}`)), h('small', null, r.here ? 'here' : `${r.distance} m`)); b.onclick = () => { ui.sfx('click'); chosen = r.oath; draw(true); }; return h('li', null, b); };
    const at = !v.job && !ashore ? waterPane(ui, home, pick, send) : null, waters = watersNear(gs.pos());
    frame.draw(pane('realms', 'is-side', section('Thirty trades', h('p', { class: 'ae-ow-note' }, 'Follow any of them, or none. No road is closed to those who do not.'), home?.here?.bank ? h('div', { class: 'ae-ow-acts' }, act(ui, 'water', ashore ? 'Back to the water' : 'Look at the trades', () => { ashore = !ashore; draw(true); })) : h('div', null, h('p', { class: 'ae-ow-note' }, `The nearest angler's stand is in ${waters[0].realm}, ${waters[0].distance} m away.`), act(ui, 'showwater', 'Show me', () => ui.openworld.showGround?.({ ...waters[0], water: true }))), h('ul', { class: 'ae-ow-lines' }, ...[...v.realms].sort((a, b) => b.here - a.here || b.make.xp + b.serve.xp - a.make.xp - a.serve.xp).map(row)))), pane(v.job ? 'bench' : at ? 'water' : 'yard', 'is-main', ...(v.job ? bench(v.job) : at ?? yard(v)).filter(Boolean)));
  }
  return { win: frame.win, onOpen: () => { chosen = null; ashore = false; draw(true); }, refresh: draw, say: frame.say };
}
