// Character & inventory panel (I): paperdoll equipment slots, bag grid, stats — from net:you.
import { h, esc, fmtNum } from './dom.js';
import { emblemSVG } from './emblems.js';
import { ICONS, itemIcon, rarityOf, paintForgeIcons } from './icons.js';
import './arsenal.css';

const BAG_SLOTS = 40;
import { OATH_BY_ID, CLASSES } from '@shared/oaths.js';
import { createOathStage } from './oath-stage.js';
import { ARMOR_SLOTS, dressBody } from '../three/equipBody.js';
import { createLoadout } from './loadout.js';
import { ARSENAL_WEAPONS, FAMILY_LABEL, arsenalEntry, arsenalLength } from '@shared/arsenal.js';
import { biomeLabel } from './heroProfile.js';

// Slot keys are the simulation's own (shared/sim/data.js GEAR_SLOTS); anything else would never be filled.
const LEFT = [['head', 'Head'], ['chest', 'Chest'], ['hands', 'Hands']];
const RIGHT = [['legs', 'Legs'], ['feet', 'Feet'], ['trinket', 'Trinket']];
const WEAP = [['weapon', 'Weapon'], ['offhand', 'Off hand'], ['weapon2', 'Second']];
/** The forged piece whose outline stands in an empty slot. */
const SHAPES = { Head: 'armor-helmet-01', Chest: 'armor-chest-01', Hands: 'armor-glove-01', Legs: 'armor-legs-01', Feet: 'armor-boot-01', Trinket: 'armor-accessory-01' };
/** The simulation keeps chances as fractions; older saves sent whole percentages. */
export const percent = (value, base) => `${Math.round((value ?? base / 100) * (value > 1 ? 1 : 100))}%`;

export function createCharPanel(ui) {
  const { gs } = ui;
  const close = h('button', { class: 'ae-x', type: 'button', 'aria-label': 'Close', html: ICONS.close });
  const sub = h('span', { class: 'ae-tb-sub' });
  const colL = h('div', { class: 'colL' }); const colR = h('div', { class: 'colR' }); const weap = h('div', { class: 'weap' });
  // The hero as they stand in the world, wearing what they wear.
  let worn = {};
  // The hero stands between the slots and over the name, whatever shape the window has.
  const clear = () => { const f = fig.getBoundingClientRect(), l = colL.getBoundingClientRect(), r = colR.getBoundingClientRect(); return { left: Math.max(f.left, l.right), right: r.left, top: f.top + 10, bottom: caption.getBoundingClientRect().top }; };
  let stage = null; // built when the window first opens
  const newStage = () => { const made = createOathStage({ fps: 30, focus: clear, dress: (body, look, root) => dressBody(body, look, worn, root) }); made.el.setAttribute('aria-label', 'Your hero'); caption.before(made.el); return made; };
  const caption = h('div', { class: 'cap' }), fig = h('div', { class: 'fig' }, caption);
  const doll = h('div', { class: 'ae-paperdoll' }, colL, fig, colR, weap);
  const bag = h('div', { class: 'ae-bag', role: 'grid', 'aria-label': 'Bag' });
  const gold = h('div', { class: 'ae-gold' });
  const study = h('div', { class: 'ae-study', 'aria-live': 'off' });
  const stats = h('dl', { class: 'ae-statlist' });
  const tip = h('div', { class: 'ae-tooltip ae-panel', hidden: true });
  const win = h('div', { class: 'ae-window ae-char ae-panel', hidden: true, role: 'dialog', 'aria-label': 'Character' },
    h('div', { class: 'ae-titlebar' }, h('span', { class: 'ae-tab-num' }, 'II'), h('h2', null, 'Character'), sub, close),
    h('div', { class: 'ae-char__body' },
      h('div', { class: 'ae-char__col ae-scroll' }, h('div', { class: 'ae-section-label', style: { marginBottom: '10px' } }, h('b', null, '01'), 'Equipment'), doll),
      h('div', { class: 'ae-char__col ae-scroll' }, h('div', { class: 'ae-section-label', style: { marginBottom: '10px' } }, h('b', null, '02'), 'Bag'), bag, gold, study),
      h('div', { class: 'ae-char__col ae-scroll' }, h('div', { class: 'ae-section-label', style: { marginBottom: '10px' } }, h('b', null, '03'), 'Attributes'), stats)),
    tip);
  const loadout = createLoadout(ui);
  const body = win.querySelector('.ae-char__body');
  const equipmentTab = h('button', { type: 'button', class: 'ae-btn', 'aria-pressed': 'true' }, 'Equipment & attributes');
  const loadoutTab = h('button', { type: 'button', class: 'ae-btn', 'aria-pressed': 'false' }, 'Oath techniques');
  const codexTab = h('button', { type: 'button', class: 'ae-btn', 'aria-pressed': 'false' }, 'Arsenal codex');
  const tabs = h('div', { class: 'ae-char__tabs', role: 'group', 'aria-label': 'Character sections' }, equipmentTab, loadoutTab, codexTab);
  body.before(tabs); body.after(loadout.el);
  // The codex (every forged and elemental weapon, found or not) is built the first time its tab is opened.
  let codex = null;
  function selectTab(which) {
    const isLoadout = which === true || which === 'loadout', isCodex = which === 'codex';
    body.hidden = isLoadout || isCodex; loadout.el.hidden = !isLoadout; if (codex) codex.el.hidden = !isCodex;
    equipmentTab.setAttribute('aria-pressed', String(!isLoadout && !isCodex)); loadoutTab.setAttribute('aria-pressed', String(isLoadout)); codexTab.setAttribute('aria-pressed', String(isCodex));
    if (isLoadout) loadout.refresh(true);
    if (isCodex) import('./arsenal-codex.js').then(({ createCodex }) => { if (!codex) { codex = createCodex(); loadout.el.after(codex.el); } codex.el.hidden = codexTab.getAttribute('aria-pressed') !== 'true'; codex.refresh(tools?.found); }).catch((error) => console.warn('[ui] Codex unavailable', error));
  }
  equipmentTab.onclick = () => selectTab(false); loadoutTab.onclick = () => selectTab(true); codexTab.onclick = () => selectTab('codex');
  // Bag tools: what is shown and in what order (the pack itself is the simulation's).
  const view = { filter: 'all', sort: 'pack' };
  const count = h('span', { class: 'count ae-num' });
  const sortBtn = h('button', { type: 'button', class: 'ae-btn', 'aria-label': 'Change bag order' });
  const toolbar = h('div', { class: 'ae-bagtools', role: 'group', 'aria-label': 'Bag tools' }, h('span', { class: 'sp' }), sortBtn, count);
  bag.before(toolbar);
  // Ordering, comparison and the codex record come with the first opening, so the title page does not carry them.
  let tools = null, filterBtns = [];
  function loadTools() {
    if (tools || loadTools.pending) return;
    loadTools.pending = import('./arsenal-bag.js').then((mod) => {
      tools = { ...mod, found: mod.loadFound() };
      filterBtns = mod.FILTERS.map(([id, label]) => { const b = h('button', { type: 'button', class: 'ae-btn', 'aria-pressed': String(id === 'all') }, label); b.onclick = () => { view.filter = id; sig = ''; render(); }; return [id, b]; });
      toolbar.prepend(...filterBtns.map(([, b]) => b));
      sortBtn.onclick = () => { const order = mod.SORTS; view.sort = order[(order.findIndex(([id]) => id === view.sort) + 1) % order.length][0]; sig = ''; render(); };
      sig = ''; render();
    }).catch((error) => console.warn('[ui] Bag tools unavailable', error));
  }
  const send = (message) => { ui.sfx?.('click'); ui.ctx.net?.send?.(message); tip.hidden = true; };
  /** Exchange the drawn and the stowed weapon. The key for it belongs to the input map: it calls this. */
  const swapWeapons = () => { const eq = gs.you?.equipment ?? {}; if (eq.weapon || eq.weapon2) send({ t: 'swap' }); };
  const swapBtn = h('button', { type: 'button', class: 'ae-btn ae-swap', title: 'Swap drawn and second weapon' }, 'Swap');
  swapBtn.onclick = swapWeapons;
  close.addEventListener('click', () => { ui.sfx('close'); ui.closeWindow('character'); });

  // What a click does to an item, as the simulation understands it.
  function actionFor(item, equippedSlot) {
    if (equippedSlot) return { label: 'Click to unequip', send: { t: 'unequip', slot: equippedSlot } };
    if (item.kind === 'gear') return { label: 'Click to equip', send: { t: 'equip', item: item.id } };
    if (item.kind === 'consumable') return { label: 'Click to use', send: { t: 'use', item: item.id } };
    return null;
  }
  function forgedLine(item) {
    const weapon = ARSENAL_WEAPONS[item.arsenal];
    if (weapon) return `Forged as ${weapon.name} · ${FAMILY_LABEL[weapon.family]} · ${arsenalLength(item.arsenal).toFixed(2)} m`;
    const armor = arsenalEntry(item.arsenal);
    return armor ? `Forged ${armor.slot} pattern ${item.arsenal.slice(-2)}` : '';
  }
  function slotEl(item, label, equippedSlot = null) {
    const r = item ? rarityOf(item.rarity) : null;
    const el = h('div', { class: `ae-eq${item ? ' has-item' : ''}`, tabindex: item ? '0' : '-1', style: r ? `--rc:${r.color}` : '', 'aria-label': item ? item.name : `${label} (empty)`,
      html: item ? itemIcon(item, label) : '' });
    if (!item && SHAPES[label]) { el.dataset.empty = ''; el.style.setProperty('--shape', `url("${new URL(`./assets/arsenal/previews/${SHAPES[label]}.webp`, document.baseURI)}")`); }
    el.append(h('span', { class: 'lbl' }, label));
    if (item && (item.qty ?? 1) > 1) el.append(h('span', { class: 'qty ae-num' }, item.qty));
    if (item) {
      const showT = () => {
        tip.style.setProperty('--rc', r.color);
        const st = item.stats ? Object.entries(item.stats).map(([k, v]) => `+${v} ${esc(k)}`).join(' · ') : '';
        tip.innerHTML = `<div class="n">${esc(item.name)}</div><div class="r">${r.label}${item.slot ? ` · ${esc(item.slot)}` : ''}${item.lvl ?? item.level ? ` · item level ${item.lvl ?? item.level}` : ''}</div>${st ? `<p>${st}</p>` : ''}${item.text ? `<p><i>${esc(item.text)}</i></p>` : ''}${forgedLine(item) ? `<p class="forge">${esc(forgedLine(item))}</p>` : ''}${actionFor(item, equippedSlot) ? `<p class="act">${actionFor(item, equippedSlot).label}</p>` : ''}`;
        const wr = win.getBoundingClientRect(); const er = el.getBoundingClientRect();
        tip.hidden = false;
        showStudy(item, label, equippedSlot);
        let x = er.right - wr.left + 8; if (x + 260 > wr.width) x = er.left - wr.left - 258;
        tip.style.left = `${x}px`; tip.style.top = `${Math.max(8, er.top - wr.top)}px`;
      };
      const action = actionFor(item, equippedSlot);
      if (action) {
        el.setAttribute('role', 'button'); el.classList.add('is-action');
        const act = () => { ui.sfx?.('click'); ui.ctx.net?.send?.(action.send); tip.hidden = true; };
        el.addEventListener('click', act);
        el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
      }
      el.addEventListener('mouseenter', showT); el.addEventListener('focus', showT);
      el.addEventListener('mouseleave', () => { tip.hidden = true; }); el.addEventListener('blur', () => { tip.hidden = true; });
    }
    return el;
  }

  /** The piece under the hand, at reading size, and what it would replace. */
  function showStudy(item, label = '', equippedSlot = null) {
    study.innerHTML = '';
    if (!item) { study.append(h('p', { class: 'hint' }, 'Hover over a piece to study it.')); return; }
    const r = rarityOf(item.rarity), stats = Object.entries(item.stats || {}), held = !equippedSlot && item.slot ? worn[item.slot] : null;
    study.style.setProperty('--rc', r.color);
    study.append(h('div', { class: 'ico', html: itemIcon(item, label) }), h('div', { class: 'txt' },
      h('strong', null, item.name), h('span', { class: 'r' }, [r.label, item.slot, equippedSlot ? 'worn' : null].filter(Boolean).join(' · ')),
      item.text ? h('p', null, item.text) : null,
      stats.length ? h('ul', null, ...stats.map(([k, v]) => { const d = held ? v - (held.stats?.[k] ?? 0) : 0; return h('li', null, `+${v} ${k}`, d ? h('em', { class: d > 0 ? 'up' : 'down' }, `${d > 0 ? '+' : '−'}${Math.abs(d)}`) : null); })) : null,
      held ? h('p', { class: 'hint' }, `Replaces ${held.name}`) : null));
    // A weapon: what it does in this hero's hands, against the one drawn now.
    const c = gs.character || {}, sum = tools?.weaponSummary(item, c.cls, c.oath, equippedSlot === 'weapon' ? null : worn.weapon);
    const txt = study.querySelector('.txt');
    if (sum) {
      txt.append(h('p', { class: 'dps' }, `${sum.dps} damage a second`, sum.delta ? h('em', { class: sum.delta > 0 ? 'up' : 'down' }, `${sum.delta > 0 ? '+' : '−'}${Math.abs(sum.delta)}`) : null));
      for (const line of sum.lines) txt.append(h('p', null, line));
    }
    // What can be done with it. Buttons stay under the piece so touch and gamepad reach them without a hover.
    const acts = h('div', { class: 'acts' });
    const act = (label, run) => { const b = h('button', { type: 'button', class: 'ae-btn' }, label); b.onclick = run; acts.append(b); };
    if (equippedSlot) act('Unequip', () => send({ t: 'unequip', slot: equippedSlot }));
    else if (item.kind === 'gear') {
      act('Equip', () => send({ t: 'equip', item: item.id }));
      if (item.slot === 'weapon') act('Stow as second', () => send({ t: 'equip', item: item.id, slot: 'weapon2' }));
    } else if (item.kind === 'consumable') act('Use', () => send({ t: 'use', item: item.id }));
    if (!equippedSlot && item.id != null) act('Drop', async () => {
      const yes = await ui.dialogs?.confirm?.(`Drop ${item.name}?`, 'It is left on the ground here and may be gone when you return.', 'Drop it', 'Keep it');
      if (yes) send({ t: 'drop', item: item.id });
    });
    if (acts.childElementCount) study.append(acts);
    paintForgeIcons(study);
  }

  let sig = '', shown = '';
  function render() {
    const you = gs.you || {};
    const c = gs.character || {};
    const o = OATH_BY_ID[c.oath] || OATH_BY_ID['oath-09'];
    const eq = you.equipment || you.equip || you.gear || {};
    const inv = you.inventory || you.bag || you.items || [];
    sub.textContent = `${c.name || ''} · Level ${gs.level}`;
    renderStats(you, c, o);
    loadout.refresh();
    const nsig = JSON.stringify([eq, inv, you.gold ?? you.coins ?? you.marks, c.oath, c.cls]);
    if (nsig === sig) return;
    sig = nsig;
    tip.hidden = true;
    colL.innerHTML = ''; colR.innerHTML = ''; weap.innerHTML = '';
    LEFT.forEach(([k, l]) => colL.append(slotEl(eq[k], l, eq[k] ? k : null)));
    RIGHT.forEach(([k, l]) => colR.append(slotEl(eq[k], l, eq[k] ? k : null)));
    WEAP.forEach(([k, l]) => weap.append(slotEl(eq[k], l, eq[k] ? k : null)));
    weap.append(swapBtn); swapBtn.disabled = !(eq.weapon || eq.weapon2);
caption.innerHTML = `<div class="t">${esc(o[c.cls]?.title || '')}</div><div class="s">${esc(eq.weapon?.name || o[c.cls]?.weapon || '')}</div>`;
    worn = eq;
    const look = JSON.stringify([c.oath, c.cls, eq.weapon?.arsenal, eq.weapon?.rarity, eq.weapon?.element, eq.offhand?.arsenal, eq.weapon2?.arsenal, ARMOR_SLOTS.map((slot) => eq[slot]?.arsenal)]);
    if (stage && look !== shown && c.oath && c.cls) { shown = look; stage.update(c.oath, c.cls); }
    bag.innerHTML = '';
    const items = Array.isArray(inv) ? inv : Object.values(inv);
    const listed = tools ? tools.bagView(items, view) : items.filter(Boolean), held = items.filter(Boolean).length;
    for (let i = 0; i < Math.max(BAG_SLOTS, listed.length); i++) bag.append(slotEl(listed[i] || null, ''));
    count.textContent = `${held} / ${BAG_SLOTS}`;
    sortBtn.textContent = `Order: ${tools?.SORTS.find(([id]) => id === view.sort)?.[1] ?? 'Pack'}`;
    for (const [id, b] of filterBtns) b.setAttribute('aria-pressed', String(id === view.filter));
    // Anything new in the pack or on the body goes in the codex, and is announced for the loot presentation.
    const fresh = tools ? tools.noteFound(tools.found, [...items, ...Object.values(eq)]) : [];
    if (fresh.length) ui.ctx.bus?.emit?.('arsenal:found', { keys: fresh });
    paintForgeIcons(win);
    const first = items.find(Boolean); showStudy(eq.weapon || first || null, '', eq.weapon ? 'weapon' : null);
    gold.innerHTML = `<span>Covenant marks</span><span class="ae-num">${fmtNum(you.gold ?? you.coins ?? you.marks ?? 0)}</span>`;
    win.style.setProperty('--accent', o.accent);
  }
  function renderStats(you, c, o) {
    const base = CLASSES[c.cls] || CLASSES.ninja;
    const s = you.stats || {};
    const rows = [
      ['Discipline', base.label], ['Element', o.elementLabel], ['Realm', biomeLabel(o.biome)], ['Level', gs.level],
      ['Health', `${fmtNum(gs.hp)} / ${fmtNum(gs.mhp)}`], ['Mana', `${fmtNum(gs.mp)} / ${fmtNum(gs.mmp)}`],
      ['Damage', s.power ? `${Math.round(s.power * 100)}%` : '100%'], ['Ward', s.ward ?? s.armor ?? s.def ?? Math.round(gs.level * 3.5)],
      ['Critical', percent(s.crit, 5)], ['Haste', percent(s.haste, 0)], ['Move speed', `${(s.speed ?? base.moveSpeed).toFixed ? (s.speed ?? base.moveSpeed).toFixed(1) : s.speed} m/s`],
      ['Experience', `${fmtNum(gs.xp)} / ${fmtNum(gs.next)}`], ['Shrines attuned', `${gs.shrines.size} / 15`],
    ];
    stats.innerHTML = rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
  }

  return { win, render, swapWeapons, onOpen: () => { sig = ''; loadTools(); (stage ??= newStage()).show(); render(); }, onClose: () => stage?.dispose() };
}
