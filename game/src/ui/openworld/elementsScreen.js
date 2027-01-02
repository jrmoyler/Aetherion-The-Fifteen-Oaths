// The Elements screen: the fifteen pieces that answer, and what each of the fifteen elements does to one, filled in as a hero
// tries them. What has not been tried says what people use it for, which is hint enough. Words: meetingWords.js.
import { h } from '../dom.js';
import { OATHS } from '@shared/oaths.js';
import { MATTER, MATTER_BY_SUB, answer, code, indexOf } from '@shared/meetings.js';
import { REACTIONS, STATUSES } from '@shared/sim/data.js';
import { emblemSVG } from '../emblems.js';
import { createFrame, meter, pane, section } from './frame.js';
import { DOES, title, wordsOf } from './meetingWords.js';

const MARK = { chill: 'chilled', burn: 'burning', soak: 'soaked', poison: 'poisoned', weaken: 'weakened', stagger: 'off balance', shock: 'shocked', slow: 'slowed', bleed: 'bleeding', root: 'held fast', expose: 'laid open', gravity: 'weighed down' };
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const emblem = (i, cls) => h('span', { class: cls, style: `--rc:${OATHS[i].accent}`, 'aria-hidden': 'true', html: emblemSVG(OATHS[i].id, { title: false }) });

/** Elements the hero can bring right now: whatever their set techniques are made of. */
export const carried = (hotbar, own) => new Set([...(hotbar ?? []).slice(1).map((a) => (a ? indexOf(a.element) : -1)), OATHS.findIndex((o) => o.id === own)].filter((i) => i >= 0));
/** One piece as the page shows it. */
export function pieceView(sub, met) {
  const m = MATTER_BY_SUB[sub] ?? MATTER[0], known = new Set(met ?? []);
  return { ...m, rows: MATTER.map((_, i) => { const w = wordsOf(i, m.i), seen = known.has(code(i, m.i)); return { i, seen, name: title(i), ...(seen ? { line: w.line, does: DOES[answer(i, m.i)], ends: w.ends } : {}), use: w.use }; }) };
}

export function createElementsScreen(ui) {
  const { gs, ctx } = ui, frame = createFrame(ui, 'elements', 'Elements');
  let chosen = MATTER[0].sub, signature = '', asked = false;
  function draw(force = false) {
    const met = gs.you?.meetings?.met ?? [], bar = ctx.combat?.hotbar ?? [], sig = JSON.stringify([met.length, chosen, bar.map((a) => a?.id)]);
    if (!force && sig === signature) return; signature = sig;
    const known = new Set(met), have = carried(bar, gs.character?.oath), v = pieceView(chosen, met), got = v.rows.filter((r) => r.seen).length;
    const list = h('div', { class: 'ae-el-list', role: 'group', 'aria-label': 'What answers' }, ...MATTER.map((m) => {
      const n = MATTER.filter((_, i) => known.has(code(i, m.i))).length;
      const b = h('button', { type: 'button', class: 'ae-el-piece', 'data-key': `piece-${m.sub}`, 'aria-pressed': String(m.sub === chosen), 'aria-label': `${m.name}, ${n} of 15 tried` }, emblem(m.i, 'ae-el-em'), h('span', null, cap(m.name)), h('b', null, `${n}/15`));
      b.onclick = () => { ui.sfx('click'); chosen = m.sub; draw(true); frame.body.querySelector('[data-pane="answers"]')?.scrollTo?.(0, 0); };
      return b;
    }));
    const row = (r) => h('li', { class: `ae-el-row${r.seen ? ' is-met' : ''}${have.has(r.i) ? ' is-held' : ''}` }, emblem(r.i, 'ae-el-em'), h('div', { class: 'tx' }, h('strong', null, r.name, have.has(r.i) ? h('em', null, 'You carry this') : null),
      ...(r.seen ? [h('p', null, r.line), h('small', { class: 'fx' }, r.does), h('small', null, `How it ends: ${low(r.ends)} People use it for ${low(r.use)}.`)] : [h('small', null, `Not yet tried. People use it for ${low(r.use)}.`)])));
    frame.draw(
      pane('pieces', 'is-side', h('p', { class: 'ae-ow-note' }, 'Elements leave each other alone, until one meets a thing made to answer. These stand near the camps of every realm.'), h('div', { class: 'ae-ow-gauge' }, h('span', null, 'Tried'), h('b', null, `${met.length} of 225`), meter(met.length / 225, { label: `${met.length} of 225 tried` })), list),
      pane('answers', 'is-main', h('header', { class: 'ae-el-head' }, h('h3', null, cap(v.name)), h('b', null, `${got} of 15`)), h('p', { class: 'ae-ow-note' }, 'Strike it with a technique. It answers for a few seconds, rests for half a minute, and is ready again. Only your foes are hindered by it and only your side is helped, so lead the fight to where it stands.'),
        h('ul', { class: 'ae-el-rows' }, ...[...v.rows].sort((a, b) => have.has(b.i) - have.has(a.i) || a.i - b.i).map(row)),
        section('Marks on a foe', h('p', { class: 'ae-ow-note' }, 'A technique leaves its mark on whoever it hits. A second element can make more of it, from your hand or a friend\'s.'),
          h('ul', { class: 'ae-el-marks' }, ...REACTIONS.map((r) => h('li', null, emblem(indexOf(r.el), 'ae-el-em'), h('div', { class: 'tx' }, h('strong', null, r.name), h('small', null, `${title(indexOf(r.el))} on a foe that is ${MARK[r.on] ?? STATUSES[r.on]?.name?.toLowerCase() ?? r.on} strikes ${Math.round((r.mul - 1) * 100)}% harder${r.consume ? ' and uses the mark up' : ''}.`)))))))); 
  }
  const low = (s) => s[0].toLowerCase() + s.slice(1);
  return { win: frame.win, show(sub) { chosen = MATTER_BY_SUB[sub] ? sub : chosen; asked = true; }, onOpen() { if (!asked && !gs.you?.meetings?.met?.length) chosen = MATTER[Math.max(0, OATHS.findIndex((o) => o.id === gs.character?.oath))].sub; asked = false; draw(true); }, refresh: draw, say: frame.say };
}
