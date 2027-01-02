// matrix-sync: the Spellbook (N). Every cast in the game by element and school: the game's own catalogue and the
// 4,930 Eteru casts of the Ability Matrix. Browse, read what a cast does and what it asks of you, watch it, slot it.
// Loaded after the title; the catalogue table and the thumbnail sheets load on first opening.
import { kilnCommand } from '../kilnCommand.js';
import { theOath } from '../words.js';
import { h } from '../dom.js';
import { ICONS } from '../icons.js';
import { abilityIcon, kilnIcon } from '../painted-icons.js';
import { OATHS, OATH_BY_ID } from '@shared/oaths.js';
import { ABILITY_BY_ID } from '@shared/abilities.js';
import { COSTS, workText } from '@shared/oath-costs.js';
import { windowRange, artCell, filterRows, orderRows, shortLock, schoolCounts, SCHOOL_LABEL, SHAPE_LABEL, ACTION_LABEL } from './model.js';
import './spellbook.css';

const ROW = 60;
// Upstream's own renders of each cast, 400 to a sheet. Emitted as assets; a sheet is fetched when a row needs it.
const SHEETS = import.meta.glob('../../../../runtime/ability-matrix/packs/sandbox/public/spellbook-art/*.webp', { query: '?url', import: 'default', eager: true });
const sheetUrl = (i) => SHEETS[Object.keys(SHEETS).find((k) => k.endsWith(`/${i}.webp`))] ?? null;

export function mount(ui) {
  const { ctx, gs } = ui;
  let data = null, rows = [], shown = [], selected = null, filter = { text: '', element: '', school: '', shape: '', tier: '', playable: true, open: false }, said;
  const me = () => ({ oath: gs.character?.oath, cls: gs.character?.cls, lvl: gs.level ?? 1, covenant: gs.you?.covenant, riftClears: gs.you?.riftClears ?? 0 });
  const carried = () => gs.you?.loadout ?? [];
  const locksOf = (r) => {
    if (!r.catalogue) return data.eteruLocks(me(), r);
    if (r.kind === 'mechanic' || r.kind === 'foundry') return ['A Matrix technique: it is worked at the Foundry, not slotted.'];
    const own = r.oath === me().oath, learned = me().covenant?.learned?.includes(r.uid);
    return own || learned ? [] : [`A technique of ${OATH_BY_ID[r.oath] ? theOath(OATH_BY_ID[r.oath].name) : 'another Oath'}. Learn it through your Covenant.`];
  };
  const isOpen = (r) => locksOf(r).length === 0;

  // ---------- frame
  const close = h('button', { type: 'button', class: 'ae-x', 'aria-label': 'Close', html: ICONS.close });
  close.onclick = () => ui.closeWindow('spellbook');
  const search = h('input', { type: 'search', placeholder: 'Search by name, school, or #number', 'aria-label': 'Search casts', enterkeyhint: 'search' });
  const count = h('span', { class: 'sb__count', role: 'status', 'aria-live': 'polite' });
  const picks = {};
  const select = (label, key, options) => {
    const el = h('select', { 'aria-label': label }, h('option', { value: '' }, label), ...options.map(([v, t]) => h('option', { value: v }, t)));
    el.onchange = () => { filter[key] = el.value; refresh(); }; picks[key] = el;
    return el;
  };
  const check = (label, key) => {
    const box = h('input', { type: 'checkbox' }); box.checked = !!filter[key];
    box.onchange = () => { filter[key] = box.checked; refresh(); };
    return h('label', { class: 'sb__check' }, box, label);
  };
  const chips = h('div', { class: 'sb__chips', role: 'group', 'aria-label': 'School' });
  const side = h('div', { class: 'sb__side' },
    h('div', null, h('h3', null, 'Oath element'), select('All fifteen', 'element', OATHS.map((o) => [o.element, o.elementLabel]))),
    h('div', null, h('h3', null, 'School'), chips),
    h('div', null, check('Only casts that can be played', 'playable'), check('Only what I can slot now', 'open')));
  const list = h('div', { class: 'sb__list', role: 'listbox', 'aria-label': 'Casts', tabindex: '0' });
  const before = h('div'), after = h('div'), pool = h('div');
  list.append(before, pool, after);
  const detail = h('div', { class: 'sb__detail', 'aria-live': 'polite' });
  const win = h('div', { class: 'ae-window ae-panel sb', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Spellbook' },
    h('div', { class: 'ae-titlebar' }, h('h2', null, 'Spellbook'), close),
    h('div', { class: 'sb__body' }, side,
      h('div', { class: 'sb__mid' }, h('div', { class: 'sb__bar' }, search,
        select('Any shape', 'shape', Object.entries(SHAPE_LABEL)), select('Any tier', 'tier', [['0', 'Cantrip'], ['1', 'Working'], ['2', 'Great Working'], ['3', 'Ultimate']]), count), list),
      detail));
  let typing = 0;
  search.oninput = () => { clearTimeout(typing); typing = setTimeout(() => { filter.text = search.value; refresh(); }, 120); };

  // ---------- data, on first opening
  async function load() {
    if (data) return;
    count.textContent = 'Opening the book…';
    const eteru = await import('@shared/eteru/index.js');
    const own = Object.values(ABILITY_BY_ID).map((a) => ({
      id: a.id, uid: a.id, label: a.name, school: a.school, element: a.element, cast: a.shape === 'line' || a.shape === 'zone' ? a.shape : 'self',
      action: a.kind === 'mechanic' ? 'Matrix mechanic' : a.kind === 'foundry' ? 'Foundry skill' : a.shape, type: a.kind, tier: 1, playable: true, catalogue: true,
      kind: a.kind, accent: a.accent, oath: OATHS.find((o) => o.element === a.element)?.id, hint: a.hint ?? a.desc ?? '', ultimate: false,
    }));
    data = eteru; rows = [...own, ...eteru.eteruRows()];
    // the book opens at your own element
    const mine = OATH_BY_ID[me().oath]?.element; if (mine) { filter.element = mine; picks.element.value = mine; }
  }
  let text = null;
  async function hintOf(r) {
    if (r.catalogue) return r.hint;
    text ??= import('@shared/eteru/text.generated.js').then((m) => JSON.parse(m.ETERU_TEXT));
    const t = await text; return t.rows[r.n - 1]?.[0] ?? '';
  }

  // ---------- list: a fixed-height window over `shown`, so 5,000 rows cost about twenty nodes
  const art = (el, r) => {
    el.style.setProperty('--rc', r.accent || 'var(--gold)');
    if (r.catalogue) { el.style.backgroundImage = 'none'; el.innerHTML = abilityIcon(ABILITY_BY_ID[r.uid], me().cls); return; }
    const tile = kilnIcon(r.uid, r.label);
    if (tile) { el.style.backgroundImage = 'none'; el.innerHTML = tile; return; }
    el.replaceChildren();
    const c = artCell(r.n), url = sheetUrl(c.sheet);
    el.style.backgroundImage = url ? `url("${url}")` : 'none'; el.style.backgroundSize = ''; el.style.backgroundPosition = `${c.x}% ${c.y}%`;
  };
  function rowNode() {
    const b = h('button', { type: 'button', class: 'sb__row', role: 'option', tabindex: '-1' }, h('span', { class: 'sb__art' }),
      h('span', null, h('span', { class: 'sb__name' }), h('span', { class: 'sb__meta' })), h('span', { class: 'sb__state' }));
    b.onclick = () => { ui.sfx?.('click'); pick(Number(b.dataset.i)); };
    return b;
  }
  let drawn = '';
  function paint(force = false) {
    const w = windowRange(list.scrollTop, list.clientHeight || 480, ROW, shown.length);
    const key = `${w.first}:${w.last}:${selected?.uid}`; if (!force && key === drawn) return; drawn = key;
    before.style.height = `${w.before}px`; after.style.height = `${w.after}px`;
    while (pool.children.length < w.last - w.first) pool.append(rowNode());
    while (pool.children.length > w.last - w.first) pool.lastChild.remove();
    const have = carried();
    for (let i = w.first; i < w.last; i++) {
      const r = rows[shown[i]], el = pool.children[i - w.first], [artEl, tx, state] = el.children;
      el.dataset.i = String(i); el.setAttribute('aria-selected', String(r === selected)); el.classList.toggle('is-ref', !r.playable);
      el.style.setProperty('--rc', r.accent || 'var(--gold)'); art(artEl, r);
      tx.children[0].textContent = r.label;
      tx.children[1].replaceChildren(h('i'), `${SCHOOL_LABEL(r.school)} · ${r.catalogue ? r.action : ACTION_LABEL[r.action] ?? r.action}${r.catalogue ? '' : ` · #${r.id}`}`);
      const slot = have.indexOf(r.uid);
      state.textContent = slot >= 0 ? (slot === 4 ? 'Signature' : `Slot ${slot + 2}`) : !r.playable ? 'Reference' : isOpen(r) ? 'Ready' : shortLock(locksOf(r)[0]);
      state.className = `sb__state${slot >= 0 ? ' is-slot' : r.playable && isOpen(r) ? ' is-open' : ''}`;
    }
  }
  list.addEventListener('scroll', () => paint(), { passive: true });
  list.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 }[e.key]; if (!step || !shown.length) return;
    e.preventDefault(); const at = Math.max(0, shown.indexOf(rows.indexOf(selected)));
    pick(Math.max(0, Math.min(shown.length - 1, at + step)), true);
  });

  function refresh() {
    if (!data) return;
    shown = orderRows(rows, filterRows(rows, filter, isOpen), { carried: carried(), isOpen, element: OATH_BY_ID[me().oath]?.element });
    const counts = schoolCounts(rows, filter, isOpen);
    chips.replaceChildren(...data.ETERU_SCHOOLS.filter((s) => !filter.element || data.ETERU_SCHOOL_ELEMENT[s] === filter.element).map((s) => {
      const b = h('button', { type: 'button', class: 'sb__chip', 'aria-pressed': String(filter.school === s) }, h('span', { class: 'ae-kiln-school', 'aria-hidden': 'true', html: kilnIcon('school/' + s) }), SCHOOL_LABEL(s), h('b', null, String(counts[s] ?? 0)));
      b.onclick = () => { filter.school = filter.school === s ? '' : s; refresh(); };
      return b;
    }));
    if (filter.school && filter.element && data.ETERU_SCHOOL_ELEMENT[filter.school] !== filter.element) { filter.school = ''; return refresh(); }
    count.textContent = `${shown.length.toLocaleString('en')} of ${rows.length.toLocaleString('en')} casts`;
    list.scrollTop = 0; paint(true);
    if (!selected || !shown.includes(rows.indexOf(selected))) pick(0, false, true); else show();
  }
  function pick(i, follow = false, quiet = false) {
    selected = rows[shown[i]] ?? null;
    if (follow) { const top = i * ROW; if (top < list.scrollTop) list.scrollTop = top; else if (top + ROW > list.scrollTop + list.clientHeight) list.scrollTop = top + ROW - list.clientHeight; }
    paint(true); show(); if (!quiet && follow) list.focus({ preventScroll: true });
  }

  // ---------- detail: what it is, what it asks, watch it, slot it
  function show() {
    const r = selected;
    if (!r) { detail.replaceChildren(h('p', null, 'Nothing matches. Clear a filter to see more.')); return; }
    const big = h('div', { class: 'sb__big' }); art(big, r);
    const a = r.catalogue ? ABILITY_BY_ID[r.uid] : data.eteruAbility(r.uid), locks = locksOf(r), tier = r.catalogue ? null : data.ETERU_TIERS[r.tier];
    const hint = h('p'); hint.textContent = a.desc ?? a.hint ?? '';
    hintOf(r).then((t) => { if (selected === r && t && !r.catalogue) hint.textContent = `${a.desc} ${t}`; });
    said = h('div', { class: 'sb__said', role: 'status' });
    const have = carried(), slots = h('div', { class: 'sb__slots' });
    if (r.playable && !locks.length) for (const s of r.ultimate ? [5] : r.catalogue ? [1, 2, 3, 4, 5] : [1, 2, 3, 4]) {
      const b = h('button', { type: 'button', class: `ae-btn${have[s - 1] === r.uid ? ' ae-btn--primary' : ''}` }, s === 5 ? ['Signature', ui.controls?.name('slot5')].filter(Boolean).join(' · ') : `Slot ${s + 1}`);
      b.onclick = () => slot(r, s); slots.append(b);
    }
    const land = OATHS.find((o) => o.element === r.element);
    const watch = r.playable && (!r.catalogue || (r.kind !== 'mechanic' && r.kind !== 'foundry')) ? h('button', { type: 'button', class: 'ae-btn' }, 'Watch it in the world') : null;
    if (watch) watch.onclick = () => preview(a);
    detail.style.setProperty('--rc', r.accent || 'var(--gold)');
    detail.replaceChildren(...[big, h('h2', null, r.label), hint,
      h('dl', { class: 'sb__facts' }, ...[['School', SCHOOL_LABEL(r.school)], ['Oath element', OATHS.find((o) => o.element === r.element)?.elementLabel ?? r.element],
        ['Shape', SHAPE_LABEL[r.cast]], tier && ['Tier', tier.label], a.range ? ['Reach', `${a.range} m`] : null, r.cast === 'zone' && a.radius ? ['Radius', `${a.radius} m`] : null,
        r.catalogue ? null : ['Source', `Eteru #${r.id}`]].filter(Boolean).flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)])),
      r.playable && land ? h('p', { class: 'sb__use' }, workText(theOath(land.name))) : null,
      r.playable && COSTS[me().oath] ? h('p', { class: 'sb__use' }, `${COSTS[me().oath].name}: ${COSTS[me().oath].text}`) : null,
      locks.length ? h('ul', { class: 'sb__locks', 'aria-label': 'What this asks of you' }, ...locks.map((t) => h('li', null, t))) : null,
      slots, watch ? h('div', { class: 'sb__slots' }, watch) : null, said].filter(Boolean));
  }
  let asked = null;
  function slot(r, s) {
    asked = { uid: r.uid, s, at: performance.now() };
    said.textContent = 'Asking the realm…';
    ctx.net?.send?.({ t: 'loadout', slot: s, ability: r.uid });
    setTimeout(() => { if (asked?.uid === r.uid && said) { said.textContent = 'The realm refused. Loadouts change at rest: leave combat, let cooldowns finish, and mind your limit of foreign techniques.'; asked = null; } }, 1500);
  }
  function preview(a) {
    const p = ctx.actors?.player; if (!p?.position || !ctx.vfx?.castEffect) return;
    ui.closeWindow('spellbook');
    const yaw = p.facing ?? p.root?.rotation?.y ?? 0, d = { x: Math.sin(yaw), z: Math.cos(yaw) }, reach = a.shape === 'self' ? 0 : Math.min(a.range || 8, 12);
    const target = { x: p.position.x + d.x * reach, y: p.position.y, z: p.position.z + d.z * reach };
    try { ctx.vfx.castEffect(a, { caster: p, target, dir: d, element: a.element }); ui.toast?.(`${a.name}: shown only, nothing is struck.`); }
    catch (err) { console.warn('[spellbook] preview', err); }
  }
  ctx.bus?.on?.('net:you', () => {
    if (win.hidden || !data) return;
    if (asked && carried()[asked.s - 1] === asked.uid) { const s = asked.s; asked = null; paint(true); show(); said.textContent = s === 5 ? 'It is your signature now.' : `Slotted on ${s + 1}.`; ui.sfx?.('equip'); }
    else paint(true);
  });

  const onOpen = async () => {
    try { await load(); refresh(); requestAnimationFrame(() => paint(true)); }
    catch (err) { console.warn('[spellbook]', err); count.textContent = 'The book would not open. Close it and try again.'; }
  };
  ui.registerWindow('spellbook', { win, onOpen });

  // ---------- ways in: the 'spellbook' action (core/input.js, opened by ui/index.js), a dock button for pointer and pad, a button in the character window for touch
  const openIt = () => ui.toggleWindow('spellbook');
  const dock = ui.root.querySelector('.ae-command-dock');
  if (dock) { const b = kilnCommand('spellbook', 'Spellbook', 'N'); b.onclick = openIt; dock.insertBefore(b, dock.lastElementChild); }
  const bar = ui.root.querySelector('.ae-char .ae-titlebar');
  if (bar) { const b = h('button', { type: 'button', class: 'ae-btn sb__open' }, 'Spellbook'); b.onclick = () => ui.openWindow('spellbook'); bar.insertBefore(b, bar.lastElementChild); }
  return { open: () => ui.openWindow('spellbook'), toggle: openIt, win };
}
