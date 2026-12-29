// The Path screen (Y): who you have become, what the next name asks, and what each way of acting opens. Tables and words
// come from shared/path.js, numbers from you.path; nothing here can be bought, so nothing here is a purchase.
import { h } from '../dom.js';
import { OATH_BY_ID } from '@shared/oaths.js';
import { ABILITY_BY_ID } from '@shared/abilities.js';
import { ASPECTS, ASPECT_BY_ID, ASPECT_XP, HP_PER_RANK, LADDER, RIDERS, TECH_XP, TIER_NAMES, UNLOCKS, callingText, nextUnlock, rankTexts } from '@shared/path.js';
import { emblemSVG } from '../emblems.js';
import { abilityIcon, kilnIcon } from '../painted-icons.js';
import { createFrame, meter, pane, section } from './frame.js';

const C = 170, IN = 50, RING = 14.5, STEP = Math.PI * 2 / ASPECTS.length, GAP = 0.045;
const spot = (r, a) => `${(C + Math.sin(a) * r).toFixed(1)} ${(C - Math.cos(a) * r).toFixed(1)}`;
/** One arc of the wheel: aspect i, ring n (0 innermost), filled to `share` of its width. */
function arc(i, n, share = 1) {
  const a = i * STEP - STEP / 2 + GAP, b = a + (STEP - GAP * 2) * share, r = IN + n * RING, R = r + RING - 3;
  return `M${spot(r, a)}A${r} ${r} 0 0 1 ${spot(r, b)}L${spot(R, b)}A${R} ${R} 0 0 0 ${spot(R, a)}Z`;
}
export const toNext = (steps, tier, xp) => (tier >= steps.length - 1 ? 1 : Math.max(0, Math.min(1, (xp - steps[tier]) / (steps[tier + 1] - steps[tier]))));
const icon = (a, size) => h('span', { class: 'ae-path-ic', style: `width:${size}px;height:${size}px`, html: kilnIcon(`hud/${a.icon}`, a.name) });
const pips = (n, of) => h('span', { class: 'ae-path-pips', 'aria-hidden': 'true' }, ...Array.from({ length: of }, (_, i) => h('i', { class: i < n ? 'on' : '' })));

export function createPathScreen(ui) {
  const { gs, ctx } = ui, frame = createFrame(ui, 'path', 'Path');
  let chosen = null, signature = '', all = false;

  function wheel(v, own) {
    const held = [v.calling.lead, v.calling.second];
    const arcs = ASPECTS.map((a, i) => {
      const s = v.aspects[a.id] ?? { tier: 0, xp: 0 }, part = toNext(ASPECT_XP, s.tier, s.xp);
      return `<g class="${held.includes(a.id) ? 'is-held' : ''}${chosen === a.id ? ' is-on' : ''}">${Array.from({ length: 5 }, (_, n) => `<path class="bed" d="${arc(i, n)}"/>${n < s.tier ? `<path class="full" d="${arc(i, n)}"/>` : n === s.tier && part > 0.02 ? `<path class="part" d="${arc(i, n, part)}"/>` : ''}`).join('')}</g>`;
    }).join('');
    const el = h('div', { class: 'ae-path-wheel', style: `--rc:${OATH_BY_ID[own]?.accent ?? '#c9a866'}` },
      h('div', { class: 'ae-path-wheel__art', 'aria-hidden': 'true', html: `<svg viewBox="0 0 ${C * 2} ${C * 2}">${arcs}</svg>` }),
      h('span', { class: 'ae-path-wheel__em', 'aria-hidden': 'true', html: emblemSVG(own, { title: false }) }));
    ASPECTS.forEach((a, i) => {
      const s = v.aspects[a.id] ?? { tier: 0 };
      const b = h('button', { type: 'button', class: 'ae-path-node', 'data-key': `aspect-${a.id}`, 'aria-pressed': String(chosen === a.id), 'aria-label': `${a.name}, ${TIER_NAMES[s.tier]}`, style: { left: `${50 + Math.sin(i * STEP) * 43}%`, top: `${50 - Math.cos(i * STEP) * 43}%` } },
        icon(a, 34), h('span', null, a.name));
      b.onclick = () => { ui.sfx('click'); chosen = a.id; draw(true); };
      el.append(b);
    });
    return el;
  }

  function aspect(v) {
    const a = ASPECT_BY_ID[chosen], s = v.aspects[a.id] ?? { tier: 0, xp: 0 }, up = nextUnlock(a.id, s.tier);
    return h('div', { class: 'ae-path-aspect' },
      h('header', null, icon(a, 44), h('div', null, h('h3', null, a.name), h('small', null, TIER_NAMES[s.tier]))),
      h('p', null, a.how),
      meter(toNext(ASPECT_XP, s.tier, s.xp), { label: `${a.name} toward ${TIER_NAMES[s.tier + 1] ?? 'its end'}` }),
      h('small', null, s.next ? `${Math.floor(s.xp)} of ${s.next} to ${TIER_NAMES[s.tier + 1]}.` : 'There is no further to go.'),
      h('ul', { class: 'ae-path-opens' }, ...UNLOCKS.filter((u) => u.aspect === a.id).map((u) => {
        const open = v.unlocks.includes(u.id);
        return h('li', { class: open ? 'is-open' : u === up ? 'is-next' : '' }, h('b', null, TIER_NAMES[u.tier]), h('span', { class: 'tx' }, h('strong', null, u.name), h('small', null, u.text)), open ? h('em', null, 'Open') : null);
      })),
      h('p', { class: 'ae-path-rider' }, h('strong', null, 'When it leads your calling: '), `${RIDERS[a.id]} This joins your Oath Ultimate once ${a.name} is ${TIER_NAMES[2]}.`));
  }

  function technique(ab, s) {
    const texts = rankTexts(ab);
    return h('li', { class: 'ae-ow-line' }, h('span', { class: 'ae-ow-tile is-technique', html: abilityIcon(ab) }),
      h('span', { class: 'tx' }, h('strong', null, ab.name), h('small', null, s.rank >= 5 ? texts[2] : `Rank ${s.rank + 1}: ${texts[s.rank]}`)),
      h('span', { class: 'ae-path-rank', role: 'img', 'aria-label': `Rank ${s.rank} of 5` }, pips(s.rank, 5), s.rank < 5 ? h('span', { class: 'ae-path-thin' }, h('i', { style: { width: `${toNext(TECH_XP, s.rank, s.xp) * 100}%` } })) : null));
  }
  function techniques(v) {
    const bar = (ctx.combat?.hotbar ?? []).slice(1).filter(Boolean), held = new Set(bar.map((a) => a.id)), state = (id) => v.techniques[id] ?? { xp: 0, rank: 0 };
    const rest = Object.keys(v.techniques).filter((id) => !held.has(id) && ABILITY_BY_ID[id]).sort((a, b) => state(b).xp - state(a).xp);
    const more = h('button', { type: 'button', class: 'ae-ow-btn', 'data-key': 'more', 'aria-expanded': String(all) }, all ? 'Show only what you carry' : `Show ${rest.length} more you have practised`);
    more.onclick = () => { ui.sfx('click'); all = !all; draw(true); };
    return section('Techniques', h('p', { class: 'ae-ow-note' }, 'A technique deepens by itself when it lands on a worthy foe or helps someone in need. The same one over and over teaches less.'),
      h('ul', { class: 'ae-ow-lines ae-path-techs' }, ...bar.map((a) => technique(a, state(a.id))), ...(all ? rest.map((id) => technique(ABILITY_BY_ID[id], state(id))) : [])), rest.length ? more : null);
  }

  function draw(force = false) {
    const v = gs.you?.path, own = gs.character?.oath, sig = JSON.stringify([v, (ctx.combat?.hotbar ?? []).map((a) => a?.id)]);
    if (!force && sig === signature) return; signature = sig;
    if (!v?.rank) { frame.draw(pane('empty', '', h('p', { class: 'ae-ow-empty' }, 'Nothing is written of you yet.'))); return; }
    chosen ??= v.calling.lead ?? 'edge';
    const { calling: c, rank: r } = v;
    frame.draw(
      pane('self', 'is-side',
        h('header', { class: 'ae-path-who' }, h('small', null, 'You are'), h('h3', null, c.name), h('p', null, callingText(c.lead, c.second))),
        c.lead ? h('p', { class: 'ae-path-rider' }, h('strong', null, 'Your ultimate: '), v.aspects[c.lead].tier >= 2 ? RIDERS[c.lead] : `It will answer to ${ASPECT_BY_ID[c.lead].name} once that is ${TIER_NAMES[2]}.`) : null,
        section('Rank', h('div', { class: 'ae-path-ladder' }, h('strong', null, r.name), h('span', null, `${r.index + 1} of ${LADDER.length}`)), pips(r.index + 1, LADDER.length),
          h('p', { class: 'ae-ow-note' }, r.index ? `Each name adds half a percent to your health: ${+(r.index * HP_PER_RANK * 100).toFixed(1)}% so far. A name once earned is kept.` : 'Each name adds half a percent to your health, and a name once earned is kept.')),
        r.next ? section(`To be called ${r.next.name}`, h('ul', { class: 'ae-path-needs' }, ...r.next.needs.map((n) => h('li', { class: n.have >= n.need ? 'is-met' : '' }, h('span', null, n.text), h('b', null, n.have >= n.need ? 'Done' : `${n.have} of ${n.need}`))))) : h('p', { class: 'ae-ow-next' }, 'There is no higher name.')),
      pane('main', 'is-main', h('div', { class: 'ae-path-top' }, wheel(v, own), aspect(v)), techniques(v)));
  }
  return { win: frame.win, onOpen: () => { chosen = null; draw(true); }, refresh: draw, say: frame.say };
}
