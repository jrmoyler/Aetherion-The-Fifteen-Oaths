// The Craft screen (L): the pouch, what can be made of it, and what the land will spare.
import { h } from '../dom.js';
import { wildsView } from '../openworldView.js';
import { act, createFrame, meter, pane, section } from './frame.js';
import { tile } from './tile.js';

export function createCraftScreen(ui) {
  const { gs, ctx } = ui, frame = createFrame(ui, 'wilds', 'Craft');
  let signature = '', picked = null;
  const send = (m) => ctx.net?.send?.({ t: 'wilds', ...m });

  function recipe(r) {
    const n = Math.min(5, r.max);
    return h('li', { class: `ae-ow-recipe${r.ready ? ' is-ready' : ''}${r.known && r.near ? '' : ' is-shut'}` },
      tile('material', r.out.tile, 48, r.name),
      h('div', { class: 'tx' }, h('strong', null, r.name), h('small', null, r.out.text),
        h('ul', { class: 'ae-ow-needs', 'aria-label': 'Needs' }, ...r.inputs.map((i) => h('li', { class: i.ok ? 'ok' : 'short' }, tile('material', i.id, 20, i.name), h('span', null, i.name), h('b', null, `${i.have}/${i.need}`)))),
        r.why && !r.ready ? h('p', { class: 'why' }, r.why) : null),
      h('div', { class: 'do' }, act(ui, `make-${r.id}`, 'Make', () => send({ op: 'craft', kind: r.id, n: 1 }), { primary: r.ready, disabled: !r.ready, title: r.why || null }),
        n > 1 ? act(ui, `many-${r.id}`, `Make ${n}`, () => send({ op: 'craft', kind: r.id, n })) : null));
  }

  function draw(force = false) {
    const v = wildsView(gs.you?.wilds, gs.you?.camp, { now: ctx.net?.serverTime?.() ?? Date.now(), region: gs.regionHere()?.id });
    const sig = JSON.stringify([v, picked]); if (!force && sig === signature) return; signature = sig;
    if (!v) { frame.draw(pane('empty', '', h('p', { class: 'ae-ow-empty' }, 'Your pouch is not yet in your hands.'))); return; }
    const all = v.pouch.flatMap((g) => g.items), held = all.find((m) => m.id === picked) ?? null;
    const pouch = v.pouch.length ? v.pouch.map((g) => h('div', { class: 'ae-ow-pouch' }, h('h4', null, g.name), h('div', { class: 'ae-ow-grid' }, ...g.items.map((m) => {
      const b = h('button', { type: 'button', class: 'ae-ow-mat', 'data-key': `mat-${m.id}`, 'aria-pressed': String(m.id === picked), 'aria-label': `${m.name}, ${m.n}`, title: m.name }, tile('material', m.id, 48, m.name), h('b', null, m.n));
      b.onclick = () => { ui.sfx('click'); picked = picked === m.id ? null : m.id; draw(true); };
      return b;
    })))) : [h('p', { class: 'ae-ow-empty' }, 'Empty. Cut timber, pick herbs or dress a kill, and it is kept here. It weighs nothing on your bag.')];
    frame.draw(
      pane('pouch', 'is-side', section('Pouch', ...pouch,
        held ? h('div', { class: 'ae-ow-held' }, h('strong', null, `${held.name} · ${held.n}`), h('p', null, held.text), held.effect ? h('p', { class: 'fx' }, held.effect) : null,
          held.use ? act(ui, `eat-${held.id}`, held.use, () => send({ op: 'eat', kind: held.id }), { primary: true }) : null) : null),
      v.running.length ? section('Upon you', h('ul', { class: 'ae-ow-lines' }, ...v.running.map((b) => h('li', { class: 'ae-ow-line' }, h('span', { class: 'tx' }, h('strong', null, `${b.name}: ${b.item}`), h('small', null, b.text)), h('small', null, `${b.minutes} min`))))) : null,
      section('Your hands', ...v.skills.map((s) => h('div', { class: 'ae-ow-gauge' }, h('span', null, s.name), h('b', null, s.level), meter(s.share, { label: `${s.name} ${s.level}` })))),
      v.quota.length ? section('What the land has given', h('ul', { class: 'ae-ow-lines' }, ...v.quota.map((q) => h('li', { class: `ae-ow-line${q.over ? ' is-bad' : q.near ? ' is-near' : ''}` }, h('span', { class: 'tx' }, h('strong', null, q.realm), h('small', null, q.text)), h('b', null, `${q.taken}/${q.limit}`)))), h('p', { class: 'ae-ow-note' }, 'Beasts taken without need are counted. The count eases with time.')) : null),
      pane('recipes', 'is-main', ...v.stations.filter((s) => s.recipes.length).map((s) => h('section', { class: `ae-ow-station${s.near ? '' : ' is-far'}` },
        h('header', null, tile(s.id ? 'station' : 'verb', s.tile, 40, s.name), h('div', null, h('h3', null, s.name), h('p', null, s.near ? s.id ? 'Within reach.' : s.where : s.where))), h('ul', null, ...s.recipes.map(recipe))))));
  }
  return { win: frame.win, onOpen: () => { picked = null; draw(true); }, refresh: draw, say: frame.say };
}
