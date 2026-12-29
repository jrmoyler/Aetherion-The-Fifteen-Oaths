// The Covenant screen (O): what your clan makes of you, and how each of the fifteen realms receives you.
import { theOath } from '../words.js';
import { h } from '../dom.js';
import { emblemSVG } from '../emblems.js';
import { ABILITY_BY_ID } from '@shared/abilities.js';
import { RANKS } from '@shared/covenant.js';
import { abilityIcon } from '../painted-icons.js';
import { covenantView } from '../openworldView.js';
import { act, createFrame, meter, pane, section } from './frame.js';
import { tile } from './tile.js';

const sign = (n) => (n > 0 ? `+${n}` : String(n));

export function createCovenantScreen(ui) {
  const { gs, ctx } = ui, frame = createFrame(ui, 'covenant', 'Covenant'), open = new Set(), folds = new Map();
  let forgetting = null, signature = '';

  function realmRow(r) {
    const row = h('details', { class: `ae-ow-realm is-${r.relation}`, style: `--rc:${r.accent}`, open: open.has(r.id) },
      h('summary', { 'data-key': `realm-${r.id}` },
        h('span', { class: 'em', html: emblemSVG(r.id, { title: false }) }),
        h('span', { class: 'nm' }, h('strong', null, r.name), h('small', null, `${r.element} · ${r.relationName}`),
          r.called ? h('span', { class: `ae-ow-called is-${r.called.mark}` }, r.called.name) : null),
        h('span', { class: 'st' }, h('span', { class: `ae-ow-tier is-${r.tier}` }, r.tierName, r.accord ? h('em', null, 'Accord') : null),
          h('span', { class: 'ae-ow-scale', role: 'img', 'aria-label': `Standing ${sign(r.standing)}` }, h('i', { style: { left: `${Math.min(50, r.share * 100)}%`, width: `${Math.abs(r.share - .5) * 100}%` }, class: r.standing < 0 ? 'is-low' : '' }))),
        h('span', { class: 'at', 'aria-label': `${r.attune.name} attunement` }, h('small', null, r.attune.name), h('span', { 'aria-hidden': 'true' }, ...[1, 2, 3, 4].map((t) => h('i', { class: r.attune.tier >= t ? 'on' : '' }))))),
      h('div', { class: 'ae-ow-realm__more' },
        r.called ? h('div', { class: `ae-ow-name is-${r.called.mark}` }, h('strong', null, r.called.mark === 'told' ? `They have heard of ${r.called.name}` : `They call you ${r.called.name}`), h('p', null, r.called.why),
          r.called.clear ? h('div', { class: 'ae-ow-mend' }, h('span', null, 'Put right'), h('b', null, `${r.called.clear.done} of ${r.called.clear.need}`), meter(r.called.clear.done / r.called.clear.need, { label: 'Put right' })) : null,
          r.called.clear ? h('p', null, r.called.clear.text) : null) : null,
        h('p', null, r.relationText),
        h('dl', null,
          h('dt', null, 'Standing'), h('dd', null, `${sign(r.standing)}. ${r.nextTier ? `${r.nextTier.name} from ${sign(r.nextTier.at)}.` : 'No clan holds a stranger higher.'}`),
          h('dt', null, 'Trade'), h('dd', null, r.price === 1 ? 'Fair prices.' : r.price < 1 ? `${Math.round((1 - r.price) * 100)}% kinder than fair.` : `${Math.round((r.price - 1) * 100)}% dearer than fair.`),
          h('dt', null, 'Attunement'), h('dd', null, r.attune.next ? `${r.attune.name}, ${r.attune.xp} of ${r.attune.next} toward the next.` : `${r.attune.name}. There is no further to go.`),
          r.accordText ? h('dt', null, 'Accord') : null, r.accordText ? h('dd', null, r.accordText) : null),
        h('ul', { class: 'ae-ow-customs' }, ...r.customs.map((c) => h('li', null, h('strong', null, `${c.rule}: ${c.what}. `), c.why)))));
    row.addEventListener('toggle', () => { if (row.open) open.add(r.id); else open.delete(r.id); });
    return row;
  }

  function technique(t) {
    const asking = forgetting === t.id;
    return h('li', { class: 'ae-ow-line ae-ow-learned' }, h('span', { class: 'ae-ow-tile is-technique', html: abilityIcon(ABILITY_BY_ID[t.id]) }),
      h('span', { class: 'tx' }, h('strong', null, t.name), h('small', null, asking ? 'You will have to be taught it again.' : `${t.element}, from ${t.realm}${t.ultimate ? ' · Ultimate' : ''}`)),
      asking ? h('span', { class: 'ae-ow-pair' }, act(ui, `forget-yes-${t.id}`, 'Forget it', () => { forgetting = null; ctx.net?.send?.({ t: 'covenant', op: 'forget', id: t.id }); draw(true); }, { cls: 'is-danger' }), act(ui, `forget-${t.id}`, 'Keep', () => { forgetting = null; draw(true); }))
        : act(ui, `forget-${t.id}`, 'Forget', () => { forgetting = t.id; draw(true); }));
  }

  /** On a phone the long parts fold; the choice is remembered while the game runs. */
  function fold(key, title, ...children) {
    const el = h('details', { class: 'ae-ow-sec ae-ow-fold', open: folds.get(key) ?? true }, h('summary', { 'data-key': `fold-${key}` }, title), ...children);
    el.addEventListener('toggle', () => folds.set(key, el.open));
    return el;
  }

  function draw(force = false) {
    const own = gs.character?.oath, v = covenantView(gs.you?.covenant, own, { now: ctx.net?.serverTime?.() ?? Date.now(), level: gs.level, gold: gs.you?.gold ?? 0, renown: gs.you?.renown });
    const sig = JSON.stringify(v); if (!force && sig === signature) return; signature = sig;
    if (!v) { frame.draw(pane('empty', '', h('p', { class: 'ae-ow-empty' }, 'Your clan has not yet written your name.'))); return; }
    const marks = RANKS.filter((r) => !r.low && r.min > 0).map((r) => r.min / 100);
    frame.draw(
      pane('self', 'is-side',
        h('header', { class: 'ae-ow-rank' }, tile('rank', v.rank.id, 72, v.rank.name), h('div', null, h('small', null, `Of ${theOath(v.realms[0].name)}`), h('h3', null, v.rank.name), h('p', null, v.rank.perk))),
        h('div', { class: 'ae-ow-gauge' }, h('span', null, 'Loyalty'), h('b', null, v.loyalty), meter(v.loyalty / 100, { label: 'Loyalty', marks })),
        h('div', { class: 'ae-ow-gauge' }, h('span', null, 'Suspicion'), h('b', null, v.suspicion), meter(v.suspicion / 100, { label: 'Suspicion', tone: 'red', marks: [.3, .6, .8] })),
        v.next ? h('p', { class: 'ae-ow-next' }, h('strong', null, `Next: ${v.next.name}. `), v.next.need, h('span', null, v.next.perk)) : h('p', { class: 'ae-ow-next' }, 'Your clan has no higher name to give.'),
        v.amends.length ? section(v.suspicion >= 30 || v.rank.low ? 'How to make amends' : 'How to earn trust', h('ul', { class: 'ae-ow-plainlist' }, ...v.amends.map((a) => h('li', null, a)))) : null,
        fold('lessons', `Learned from others · ${v.learned.length} of ${v.learnedMax}`, h('p', { class: 'ae-ow-note' }, v.slotText),
          v.learned.length ? h('ul', { class: 'ae-ow-lines' }, ...v.learned.map(technique)) : h('p', { class: 'ae-ow-empty' }, 'Nothing yet. A Trainer in another realm will teach a stranger who has earned a welcome.')),
        fold('log', 'What was noticed', v.log.length ? h('ul', { class: 'ae-ow-log' }, ...v.log.map((l) => h('li', { class: l.good ? '' : 'is-low' }, h('span', null, l.text), h('small', null, [l.change, l.when].filter(Boolean).join(' · '))))) : h('p', { class: 'ae-ow-empty' }, 'No one has had cause to speak of you.'))),
      pane('realms', 'is-main', h('div', { class: 'ae-ow-head' }, h('h3', null, 'The fifteen realms'), h('p', null, v.accords.length ? `${v.accords.length} accord${v.accords.length > 1 ? 's' : ''} held.` : 'Each realm gives you a name for what it has seen you do. Open one to read its customs.')), ...v.realms.map(realmRow)));
  }
  return { win: frame.win, onOpen: () => { forgetting = null; draw(true); }, refresh: draw, say: frame.say };
}
