// The Home screen: your houses and who may enter them, the ground you could take, and everything you can set down.
import { h } from '../dom.js';
import { act, createFrame, meter, pane, section } from './frame.js';
import { DOORS, furnishingView, homeView } from './homeView.js';
import { askPane, foundPane, hallPane, herdPane, plansPane } from './householdPanes.js';
import { tile } from './tile.js';

export function createHomeScreen(ui) {
  const { gs, ctx } = ui, frame = createFrame(ui, 'home', 'Home');
  let signature = '', chosen = null, shelf = 'house', sure = false;
  const send = (m) => ctx.net?.send?.({ t: 'home', ...m });
  const pickable = (r, sub) => { const b = h('button', { type: 'button', class: 'ae-ow-camp', 'data-key': `home-${r.oath}`, 'aria-pressed': String(chosen === r.oath && shelf !== 'hall'), style: `--rc:${r.accent ?? 'var(--gold)'}` }, h('span', { class: 'ae-home-chip' }), h('span', { class: 'tx' }, h('strong', null, r.realm.replace(/^the /, 'The ')), h('small', null, sub))); b.onclick = () => { ui.sfx('click'); chosen = r.oath; shelf = 'house'; sure = false; draw(true); }; return h('li', null, b); };
  const needs = (list) => h('ul', { class: 'ae-ow-needs', 'aria-label': 'Needs' }, ...list.map((i) => h('li', { class: i.ok ? 'ok' : 'short' }, tile('material', i.id, 20, i.name), h('span', null, i.name), h('b', null, `${i.have}/${i.need}`))));
  const choice = (key, on, title, text, fn) => { const b = h('button', { type: 'button', class: 'ae-home-choice', 'data-key': key, 'aria-pressed': String(on) }, h('strong', null, title), h('small', null, text)); b.onclick = () => { ui.sfx('click'); fn(); }; return b; };

  function house(v) {
    const c = v.pick, door = DOORS.map(([id, name, text]) => choice(`door-${id}`, c.door === id, name, text, () => send({ op: 'door', oath: c.oath, option: id })));
    return [
      h('div', { class: 'ae-ow-head' }, h('h3', null, `${c.form}, ${c.realm}`), h('p', null, c.distance == null ? 'Every plot in this realm is taken just now. Your home waits, whole, for the next one free.' : c.here ? 'You are at home. This ground is yours for good: no rent, no wear, and nobody can take it.' : `It stands ${c.distance} m away. The map shows the way.`)),
      h('div', { class: 'ae-ow-acts' }, act(ui, 'rest', 'Sleep here', () => { ui.closeWindow('home'); send({ op: 'rest' }); }, { primary: c.here, disabled: !c.here, title: c.here ? null : 'Go home first.' }), act(ui, 'answer', c.on ? c.answer.off : c.answer.on, () => send({ op: 'answer', id: c.id }), { disabled: !c.here }), act(ui, 'work', 'Work at the bench', () => ui.openWindow('trades'), { disabled: !c.here }), act(ui, 'furnish', 'Furnish it', () => { shelf = 'pieces'; draw(true); }, { disabled: !c.here })),
      section(c.answer.name, h('p', null, c.answer.why), h('p', { class: 'ae-ow-note' }, c.abroad ? `There is ${c.answer.sky} abroad now. ${c.on ? 'None of it comes in, and you sleep the longer.' : 'Set against it, you would sleep longer. Nothing is harmed if you leave it.'}` : `It answers ${c.answer.sky}. You may leave it as it is: nothing here is ever harmed.`)),
      h('p', { class: 'ae-ow-note' }, `Built into this house and no other: ${c.fittings[0]}, ${c.fittings[1]} and ${c.fittings[2]}.`),
      section('Who may come in', h('div', { class: 'ae-home-choices' }, ...door), h('label', { class: 'ae-home-tick' }, tick('shop', c.shop, (on) => send({ op: 'shop', oath: c.oath, n: +on })), h('span', null, 'Guests may use the workshop. They work with what they carry, never with what is yours.'))),
      section('Who may arrange it', v.editors.length ? h('ul', { class: 'ae-ow-lines' }, ...v.editors.map((name, n) => h('li', { class: 'ae-ow-line' }, h('span', { class: 'tx' }, h('strong', null, name), h('small', null, 'May come in and move furnishing in all your homes. Your stores stay closed.')), act(ui, `off-${name}`, 'End it', () => send({ op: 'dismiss', n }))))) : h('p', { class: 'ae-ow-note' }, 'Only you.'),
        v.friends.length ? h('div', { class: 'ae-ow-acts' }, ...v.friends.map((f) => act(ui, `trust-${f.id}`, `Trust ${f.name}`, () => send({ op: 'invite', id: f.id })))) : h('p', { class: 'ae-ow-note' }, 'To trust somebody else, travel in a party with them.')),
      section(`The ${c.shopName}`, h('p', null, `It holds this realm's own ${c.station}, and does the work of a fire, a rack, a bench and a foundry.`), h('p', { class: 'ae-ow-note' }, c.tended ? `Stocked. The next ${c.tended} batches here teach you more.` : 'It works just as well unstocked. Stock it, and the next 8 batches teach you more.'), c.tended >= 8 ? null : needs(c.tend), h('div', { class: 'ae-ow-acts' }, act(ui, 'tend', 'Stock the workshop', () => send({ op: 'tend', oath: c.oath }), { disabled: !c.here || c.tended >= 8 || c.tend.some((n) => !n.ok) }), c.gathered ? act(ui, 'collect', `Take what the prentice gathered (${c.gathered})`, () => send({ op: 'collect', oath: c.oath }), { primary: c.here, disabled: !c.here }) : null)),
      herdPane(ui, c, gs.you?.wilds?.materials, send), foundPane(ui, c, gs.you?.home, send),
      c.board ? section('Other ground', h('p', null, 'The steward can stand your home on the next free plot of this realm. Everything in it goes with it, as it was.'), h('div', { class: 'ae-ow-acts' }, act(ui, 'resettle', 'Move to other ground', () => send({ op: 'resettle', oath: c.oath })))) : null,
      c.here ? h('p', { class: 'ae-ow-note' }, `Shut in by your own furniture? `, act(ui, 'gate', 'Stand at the gate', () => { ui.closeWindow('home'); send({ op: 'gate' }); })) : null,
      c.aside ? h('p', { class: 'ae-ow-note' }, `${c.aside} ${c.aside > 1 ? 'pieces' : 'piece'} from a newer world could not be shown here. They are kept as they were.`) : null,
    ];
  }
  const tick = (key, on, fn) => { const i = h('input', { type: 'checkbox', 'data-key': key }); i.checked = !!on; i.onchange = () => { ui.sfx('click'); fn(i.checked); }; return i; };
  function offer(v) {
    const g = v.look; if (!g) return [h('p', null, 'You have a home in every realm.')];
    return [h('div', { class: 'ae-ow-head' }, h('h3', null, `${g.form}, ${g.realm}`), h('p', null, `With a ${g.shop}. ${g.answer.why}`)),
      h('ol', { class: 'ae-ow-steps' }, h('li', null, `Go to the yard of ${g.realm}. A steward's board stands beside the work station, a short walk past the ward.`), h('li', null, v.price ? `Ask for ground. Another home costs ${v.price} gold, once.` : 'Ask for ground. Your first home is given.'), h('li', null, 'It is yours for good. There is no rent and no wear, and nobody can enter unless you let them.')),
      h('div', { class: 'ae-ow-acts' }, act(ui, 'claim', v.price ? `Take this ground for ${v.price} gold` : 'Take this ground', () => send({ op: 'claim', oath: g.oath }), { primary: !g.why, disabled: !!g.why }), g.at ? null : act(ui, 'show', 'Show me on the map', () => ui.openworld.showGround?.(g))), g.why ? h('p', { class: 'ae-ow-note' }, g.why) : null];
  }
  function pieces(v) {
    const f = furnishingView(gs.you, { realm: v.site?.oath ?? v.pick?.oath }), row = (r) => h('li', { class: `ae-ow-line ae-home-piece${r.known ? '' : ' is-locked'}` }, h('span', { class: 'tx' }, h('strong', null, r.name, r.have ? h('b', null, `  ${r.have} put by`) : null), h('small', null, r.size + (r.lamp ? ' · gives light' : '')), r.known ? needs(r.needs) : null, r.why ? h('small', null, r.why) : null),
      h('span', { class: 'ae-ow-pair' }, act(ui, `make-${r.kind}`, 'Make', () => send({ op: 'make', kind: r.kind, n: 1 }), { disabled: !!r.why }), act(ui, `set-${r.kind}`, 'Set down', () => { ui.closeWindow('home'); ui.openworld.furnish(r.kind); }, { primary: v.canPlace && !!r.have, disabled: !v.canPlace || !r.have })));
    return [h('div', { class: 'ae-ow-head' }, h('h3', null, 'Furnishing'), h('p', null, f.theirs ? `You are arranging ${v.site.who}'s home, with ${v.site.who}'s furnishing.` : v.canPlace ? 'Everything you set down stays where you put it. Take it up again and it is whole.' : 'Stand in your home to set things down.')),
      h('div', { class: 'ae-ow-acts' }, act(ui, 'arrange', 'Move what stands here', () => { ui.closeWindow('home'); ui.openworld.furnish(); }, { primary: v.canPlace, disabled: !v.canPlace }), act(ui, 'undo', 'Undo', () => send({ op: 'undo' }), { disabled: !v.site?.steps?.[0] || !v.canPlace }), act(ui, 'redo', 'Redo', () => send({ op: 'redo' }), { disabled: !v.site?.steps?.[1] || !v.canPlace }),
        v.canPlace ? act(ui, 'clear', sure ? 'Yes, put it all by' : 'Put everything by', () => { if (sure) send({ op: 'clear' }); sure = !sure; draw(true); }) : null, v.pick ? act(ui, 'back', 'Back to the house', () => { shelf = 'house'; draw(true); }) : null),
      v.pick?.here ? h('div', { class: 'ae-ow-gauge' }, h('span', null, 'Room for more'), h('b', null, `${v.pick.pieces} of ${f.most}`), meter(v.pick.pieces / f.most, { label: 'Pieces set down' })) : null,
      plansPane(ui, v, send),
      ...[['common', 'For any house'], ['fine', 'The realms\' own'], ['mark', 'A master\'s mark']].map(([g, title]) => { const rows = f.rows.filter((r) => r.group === g); return rows.length ? section(title, h('ul', { class: 'ae-ow-lines' }, ...rows.map(row))) : null; })];
  }
  function draw(force = false) {
    const v = homeView(gs.you, { chosen, pos: gs.pos(), level: gs.level, party: ctx.net?.social?.party?.members ?? [], self: ctx.net?.selfId });
    const sig = JSON.stringify([v, chosen, shelf, sure, gs.you?.home?.store, gs.you?.home?.fine, gs.you?.home?.xp, gs.you?.home?.hall, gs.you?.home?.ask, gs.you?.wilds?.materials]); if (!force && sig === signature) return; signature = sig;
    if (!v) { frame.draw(pane('empty', '', h('p', { class: 'ae-ow-empty' }, 'No ground is yours yet.'))); return; }
    chosen = v.pick?.oath ?? v.look?.oath ?? null; const guest = v.guest;
    const side = pane('homes', 'is-side', guest ? section(`In ${guest.who}'s home`, h('p', null, guest.edit ? `${guest.who} trusts you to arrange it.` : guest.work ? 'You are a guest. You may use the workshop, with what you carry.' : guest.enter ? 'You are a guest. What stands here is not yours to move.' : 'The door is closed for now.'), guest.edit ? h('div', { class: 'ae-ow-acts' }, act(ui, 'guestfurnish', 'Arrange it', () => { shelf = 'pieces'; draw(true); }, { primary: true })) : null) : null, askPane(ui, gs.you?.home, send),
      gs.you?.home?.hall ? section('Your hall', h('ul', { class: 'ae-ow-lines' }, h('li', null, (() => { const l = gs.you.home.hall, b = h('button', { type: 'button', class: 'ae-ow-camp', 'data-key': 'hall', 'aria-pressed': String(shelf === 'hall') }, h('span', { class: 'ae-home-chip' }), h('span', { class: 'tx' }, h('strong', null, l.name), h('small', null, `${l.members.length} belong to it`))); b.onclick = () => { ui.sfx('click'); shelf = 'hall'; draw(true); }; return b; })()))) : null,
      section(`Your homes${v.mine.length ? ` · ${v.mine.length} of 15` : ''}`, v.mine.length ? h('ul', { class: 'ae-ow-lines' }, ...v.mine.map((m) => pickable(m, [m.form, m.here ? 'you are here' : m.distance == null ? 'waiting for a plot' : `${m.distance} m`, m.wakes ? 'you wake here' : ''].filter(Boolean).join(' · ')))) : h('p', { class: 'ae-ow-empty' }, 'None yet. The first is given, in any realm that will have you.')),
      v.ground.length ? section('Ground to be had', h('ul', { class: 'ae-ow-lines' }, ...v.ground.map((g) => pickable(g, `${g.form} · ${g.at ? 'the board is beside you' : `${g.distance} m`}`)))) : null);
    frame.draw(side, pane('house', 'is-main', ...(shelf === 'hall' && gs.you?.home?.hall ? hallPane(ui, v, gs.you.home, gs.you.wilds?.materials, (ctx.net?.social?.party?.members ?? []).filter((m) => m.id !== ctx.net?.selfId), send) : shelf === 'pieces' ? pieces(v) : v.pick ? house(v) : offer(v)).filter(Boolean)));
  }
  return { win: frame.win, onOpen: () => { shelf = ui.openworld.homeShelf ?? 'house'; ui.openworld.homeShelf = null; chosen = null; sure = false; draw(true); }, refresh: draw, say: frame.say };
}
