// The Camp screen (H): where you sleep, what stands there, what it would take to raise the rest, and what is put by.
import { h } from '../dom.js';
import { OATH_BY_ID } from '@shared/oaths.js';
import { campView } from '../openworldView.js';
import { act, createFrame, pane, section } from './frame.js';
import { tile } from './tile.js';

export function createCampScreen(ui) {
  const { gs, ctx } = ui, frame = createFrame(ui, 'camp', 'Camp');
  let signature = '', striking = null, chosen = null;
  const send = (m) => ctx.net?.send?.({ t: 'camp', ...m });

  function part(c, p) {
    return h('li', { class: `ae-ow-part${p.built ? ' is-built' : ''}` }, p.id === 'garden' ? tile('material', 'herb', 56, p.name) : tile('station', p.id, 56, p.name),
      h('div', { class: 'tx' }, h('strong', null, p.name), h('small', null, p.text),
        p.built || p.locked ? null : h('ul', { class: 'ae-ow-needs', 'aria-label': 'Needs' }, ...p.cost.map((i) => h('li', { class: i.ok ? 'ok' : 'short' }, tile('material', i.id, 20, i.name), h('span', null, i.name), h('b', null, `${i.have}/${i.need}`)))),
        p.why ? h('p', { class: 'why' }, p.why) : null),
      p.built ? h('span', { class: 'done' }, 'Standing') : act(ui, `raise-${p.id}`, 'Raise', () => send({ op: 'upgrade', id: c.id, kind: p.id }), { primary: p.ready, disabled: !p.ready }));
  }

  function draw(force = false) {
    const v = campView(gs.you?.camp, gs.you?.wilds, gs.pos(), gs.level);
    const sig = JSON.stringify([v, striking, chosen, gs.you?.ladder?.standing]); if (!force && sig === signature) return; signature = sig;
    if (!v) { frame.draw(pane('empty', '', h('p', { class: 'ae-ow-empty' }, 'No ground is yours yet.'))); return; }
    const c = v.camps.find((k) => k.id === chosen) ?? v.camps[0] ?? null;
    const pitch = act(ui, 'pitch', 'Find a place to pitch', () => { ui.closeWindow('camp'); ui.openworld.pitch(); }, { primary: v.canPlace && !c?.near, disabled: !v.canPlace });
    const side = pane('camps', 'is-side',
      section(`Your camps · ${v.count} of ${v.max}`, v.camps.length ? h('ul', { class: 'ae-ow-lines' }, ...v.camps.map((k) => {
        const b = h('button', { type: 'button', class: 'ae-ow-camp', 'data-key': `camp-${k.id}`, 'aria-pressed': String(k === c), style: `--rc:${OATH_BY_ID[k.oath]?.accent ?? 'var(--gold)'}` }, tile('station', 'camp', 40, k.realm),
          h('span', { class: 'tx' }, h('strong', null, k.mine ? k.realm : k.title), h('small', null, [k.near ? 'You are here' : `${k.distance} m away`, k.wake ? 'you wake here' : ''].filter(Boolean).join(' · '))));
        b.onclick = () => { ui.sfx('click'); chosen = k.id; striking = null; draw(true); };
        return h('li', null, b);
      })) : h('p', { class: 'ae-ow-empty' }, 'None yet. A camp gives you a fire to cook on, a bed, a place to wake and a store that is yours alone.'),
      h('p', { class: 'ae-ow-note' }, v.placeText), h('div', { class: 'ae-ow-acts' }, pitch, v.kits ? null : act(ui, 'tocraft', 'Make a kit', () => ui.openWindow('wilds')))),
      v.storage.open || v.storage.used ? section(`Store · ${v.storage.used} of ${v.storage.max}`, v.storage.open ? null : h('p', { class: 'ae-ow-note' }, 'Your store is reached from any camp of yours.'),
        h('ul', { class: 'ae-ow-lines' }, ...v.storage.rows.filter((r) => v.storage.open || r.stored).map((r) => h('li', { class: 'ae-ow-line ae-ow-store' }, tile('material', r.id, 32, r.name), h('span', { class: 'tx' }, h('strong', null, r.name), h('small', null, `${r.held} carried · ${r.stored} stored`)),
          v.storage.open ? h('span', { class: 'ae-ow-pair' }, act(ui, `put-${r.id}`, 'Store', () => send({ op: 'store', kind: r.id, n: r.held }), { disabled: !r.held || v.storage.used >= v.storage.max }), act(ui, `take-${r.id}`, 'Take', () => send({ op: 'take', kind: r.id, n: r.stored }), { disabled: !r.stored })) : null)))) : null);
    const main = c ? pane('parts', 'is-main',
      h('div', { class: 'ae-ow-head' }, h('h3', null, c.title), h('p', null, c.rest)),
      h('div', { class: 'ae-ow-acts' }, act(ui, 'rest', 'Rest here', () => { ui.closeWindow('camp'); send({ op: 'rest', id: c.id }); }, { primary: c.near, disabled: !c.near, title: c.near ? null : 'Stand at the camp to rest.' }),
        c.parts.some((p) => p.built) && c.near ? act(ui, 'craft', 'Craft here', () => ui.openWindow('wilds')) : null,
        c.canWatch ? act(ui, 'watch', gs.you?.ladder?.standing ? 'The watch is on' : 'Keep the watch', () => { ui.closeWindow('camp'); ctx.net?.send?.({ t: 'ladder', op: 'watch', id: c.id }); }, { disabled: !!gs.you?.ladder?.standing, title: 'Three waves come for the fire' }) : null,
        c.near ? null : h('span', { class: 'ae-ow-note' }, `It stands ${c.distance} m away. The map shows the way.`)),
      h('ul', { class: 'ae-ow-parts' }, ...c.parts.map((p) => part(c, p))),
      c.mine && c.near ? h('div', { class: 'ae-ow-strike' }, striking === c.id
        ? [h('p', null, 'Strike this camp? The kit comes back whole, and half of what you built. Your store is kept.'), h('span', { class: 'ae-ow-pair' }, act(ui, 'strike-yes', 'Strike the camp', () => { striking = null; send({ op: 'dismantle', id: c.id }); }, { cls: 'is-danger' }), act(ui, 'strike', 'Leave it standing', () => { striking = null; draw(true); }))]
        : act(ui, 'strike', 'Strike camp', () => { striking = c.id; draw(true); })) : null)
      : pane('parts', 'is-main is-blank', tile('station', 'camp', 96, 'Camp'), h('h3', null, 'A place of your own'),
        h('ol', { class: 'ae-ow-steps' }, h('li', null, 'Cut four Timber and four Fibre. Both stand near every road.'), h('li', null, 'Make a Camp Kit with your own hands, on the Craft page.'), h('li', null, 'Choose level, open ground outside the sanctuaries, and pitch it.'), h('li', null, 'Raise a fire first. It cooks, it lights the dark, and it lengthens your rest.')));
    frame.draw(side, main);
  }
  return { win: frame.win, onOpen: () => { striking = null; chosen = null; draw(true); }, refresh: draw, say: frame.say };
}
