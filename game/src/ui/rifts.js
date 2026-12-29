// Fracture Rifts + Oath Mastery client (loop agent). Server-authoritative: this module only mirrors
// the sim's rift events (shared/protocol.js "RIFTS & MASTERY") and sends {t:'mastery', op:'buy', perk}.
//
//   createRifts(ui) -> { list(), open(), close(), toggle() }
//   ctx.rifts            [{id, x, y, z, tier, oath, active, wave, waves, deadline, expiresAt}] (minimap reads this)
//   bus 'rifts:changed'  same list, emitted on every add / remove / state change
//   bus 'mastery:changed' {shards, perks}
//
// HUD: a tracker for the nearest rift (distance + bearing relative to the camera, expiry), the running
// rift's timer / wave / enemies, a reward reveal on clear (rarity colours) and a collapse notice on
// fail. Mastery is a window of the shared manager ('mastery'): the K key (rebindable), the shard button, the
// Menu's list of windows, a controller (it is the top .ae-window, so the pad focus ring walks it) and touch all
// open the same thing, and it pauses the offline world like every other window. World visual: three/rift-visual.js.
import './rifts.css';
import { h, esc } from './dom.js';
import { ICONS } from './icons.js';
import { kilnIcon } from './painted-icons.js';
import { masteryMedal } from './masteryMedal.js';
import { PERKS, TIER_GATE, perkCost, ranksSpent, checkPurchase } from '@shared/sim/mastery.js';
import { OATH_BY_ID } from '@shared/oaths.js';
import { createRiftVisuals } from '../three/rift-visual.js';

const ARENA = 48; // shared/sim/rifts.js RIFT.arena
const TIER_NAMES = { 1: 'Foundation', 2: 'Discipline', 3: 'Ascendance' };
const FAIL_TEXT = { timeout: 'Time ran out', defeat: 'You were overwhelmed', fled: 'You left the rift' };
const REASON_TEXT = { shards: 'Not enough Weave Shards', locked: 'Tier locked', max: 'Already mastered', unknown: 'Unknown perk' };

export function createRifts(ui) {
  const { ctx, gs } = ui;
  const bus = ctx.bus;
  const rifts = new Map();
  let mastery = { shards: 0, perks: {} };
  let mine = null; // id of the rift this player is fighting in
  let visuals = null;
  try { visuals = createRiftVisuals(ctx); } catch (err) { console.warn('[rifts] world visual unavailable', err); }

  const now = () => { try { return ctx.net?.serverTime?.() ?? Date.now(); } catch { return Date.now(); } };
  const pos = () => { try { return gs.pos(); } catch { return { x: 0, z: 0 }; } };

  function publish() {
    const list = [...rifts.values()].map((r) => ({ ...r }));
    ctx.rifts = list;
    try { visuals?.sync(list); } catch (err) { console.warn('[rifts] visual sync', err); }
    bus.emit('rifts:changed', list);
    renderTracker(true);
  }

  // ---------- HUD: tracker ----------
  const arrow = h('span', { class: 'rf-arrow', 'aria-hidden': 'true' }, '➤');
  const tTitle = h('div', { class: 'rf-title' });
  const tSub = h('div', { class: 'rf-sub' });
  const tBar = h('div', { class: 'rf-bar' }, h('i'));
  const tPace = h('div', { class: 'rf-pace', hidden: true });
  const clock = (ms) => { const t = Math.max(0, Math.round(ms / 100)); return `${Math.floor(t / 600)}:${String(Math.floor((t % 600) / 10)).padStart(2, '0')}.${t % 10}`; };
  const tracker = h('div', { class: 'rf-tracker', hidden: true, role: 'status', 'aria-live': 'polite' }, arrow, h('div', { class: 'rf-body' }, tTitle, tSub, tBar, tPace));

  // ---------- HUD: mastery button ----------
  const btnCount = h('b', null, '0');
  const button = h('button', { class: 'rf-mastery-btn', type: 'button', title: 'Oath Mastery (K)', 'aria-label': 'Open Oath Mastery', hidden: true },
    h('span', { class: 'rf-shard-ico', 'aria-hidden': 'true' }), btnCount, h('small', null, 'Mastery'));
  button.addEventListener('click', (e) => { e.stopPropagation(); toggle(); });

  // ---------- reward reveal ----------
  const reveal = h('div', { class: 'rf-reveal', hidden: true, role: 'dialog', 'aria-label': 'Rift result' });
  let revealTimer = 0;
  reveal.addEventListener('click', () => { reveal.hidden = true; });

  function showReveal(html, ms = 8000) {
    reveal.innerHTML = html;
    reveal.hidden = false;
    reveal.classList.remove('is-in'); void reveal.offsetWidth; reveal.classList.add('is-in');
    clearTimeout(revealTimer);
    revealTimer = setTimeout(() => { reveal.hidden = true; }, ms);
  }

  // ---------- mastery panel ----------
  const pShards = h('b');
  const pSpent = h('span');
  const pMedal = h('span', { class: 'rf-medal' });
  const pMsg = h('div', { class: 'rf-msg', 'aria-live': 'polite' });
  const pTiers = h('div', { class: 'rf-tiers' });
  const closeBtn = h('button', { class: 'ae-x', type: 'button', 'aria-label': 'Close Oath Mastery', html: ICONS.close });
  const pEmpty = h('p', { class: 'ae-note rf-empty', hidden: true }, 'You hold no Weave Shards yet. Violet diamonds on the minimap are Fracture Rifts: walk into one, clear its three waves before the timer ends, and the shards are yours. Feats, trials and well-fought bosses pay them too.');
  const panel = h('div', { class: 'ae-window ae-panel rf-panel', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Oath Mastery' },
    h('div', { class: 'ae-titlebar' }, h('h2', null, 'Oath Mastery'), h('span', { class: 'ae-tb-sub' }, 'Ranks are kept, choices can change'), closeBtn),
    h('div', { class: 'rf-panel__body ae-scroll' },
      h('div', { class: 'rf-wallet' }, h('span', { class: 'rf-shard-ico', 'aria-hidden': 'true' }), pShards, h('span', null, ' Weave Shards'), h('span', { class: 'rf-dot' }, '·'), pMedal, pSpent),
      pEmpty, pMsg, pTiers));
  closeBtn.addEventListener('click', () => close());

  function renderPanel() {
    pShards.textContent = String(mastery.shards);
    const spent = ranksSpent(mastery);
    const medal = masteryMedal(spent);
    if (pMedal.dataset.medal !== medal) {
      pMedal.dataset.medal = medal;
      pMedal.innerHTML = kilnIcon(medal);
      pMedal.title = pMedal.firstElementChild.getAttribute('aria-label');
    }
    pSpent.textContent = `${spent} rank${spent === 1 ? '' : 's'} bought`;
    pEmpty.hidden = mastery.shards > 0 || spent > 0;
    pTiers.innerHTML = '';
    for (const tier of [1, 2, 3]) {
      const locked = spent < TIER_GATE[tier];
      const sec = h('div', { class: `rf-tier${locked ? ' is-locked' : ''}` },
        h('h3', null, `${['I', 'II', 'III'][tier - 1]} · ${TIER_NAMES[tier]}`, locked ? h('small', null, ` — unlocks at ${TIER_GATE[tier]} ranks`) : null));
      const grid = h('div', { class: 'rf-perks' });
      for (const perk of PERKS.filter((p) => p.tier === tier)) {
        const rank = mastery.perks[perk.id] ?? 0;
        const cost = perkCost(perk, rank);
        const chk = checkPurchase(mastery, perk.id);
        const pips = h('div', { class: 'rf-pips' }, ...Array.from({ length: perk.max }, (_, i) => h('i', { class: i < rank ? 'on' : '' })));
        const buy = h('button', { type: 'button', class: 'rf-buy', disabled: !chk.ok },
          cost == null ? (perk.pick ? 'Chosen' : 'Mastered') : chk.reason === 'locked' ? 'Locked' : chk.change ? 'Change to this' : perk.pick ? `Choose for ${cost} shards` : `Rank ${rank + 1} for ${cost} shard${cost === 1 ? '' : 's'}`);
        buy.addEventListener('click', () => {
          if (!checkPurchase(mastery, perk.id).ok) return;
          if (ctx.net?.send?.({ t: 'mastery', op: 'buy', perk: perk.id }) === false) { pMsg.textContent = 'The realm did not answer. Try again in a moment.'; return; }
          buy.disabled = true;
        });
        grid.append(h('div', { class: `rf-perk${rank ? ' has-rank' : ''}${rank >= perk.max ? ' is-max' : ''}` },
          h('div', { class: 'rf-perk-head' }, h('strong', null, perk.name), h('span', null, perk.pick ? 'Choose one' : `${rank}/${perk.max}`)),
          h('p', null, perk.text), pips, buy));
      }
      sec.append(grid);
      pTiers.append(sec);
    }
  }

  // The shared window manager owns opening, closing, Escape, focus, pointer lock and the pause.
  const managed = !!ui.registerWindow;
  if (managed) ui.registerWindow('mastery', { win: panel, onOpen() { renderPanel(); pMsg.textContent = ''; ctx.net?.send?.({ t: 'mastery', op: 'get' }); } });
  function open() { if (gs.inGame) ui.openWindow?.('mastery'); }
  function close() { ui.closeWindow?.('mastery'); }
  function toggle() { if (gs.inGame) ui.toggleWindow?.('mastery'); }

  // ---------- tracker rendering ----------
  let lastDraw = 0;
  function fmt(ms) { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  function nearest() {
    const p = pos();
    let best = null, bd = Infinity;
    for (const r of rifts.values()) { const d = Math.hypot(r.x - p.x, r.z - p.z); if (d < bd) { bd = d; best = r; } }
    return best ? { r: best, d: bd } : null;
  }
  function renderTracker(force = false) {
    const t = performance.now();
    if (!force && t - lastDraw < 200) return;
    lastDraw = t;
    if (!gs.inGame) { tracker.hidden = true; return; }
    const p = pos();
    const target = mine && rifts.get(mine) ? { r: rifts.get(mine), d: Math.hypot(rifts.get(mine).x - p.x, rifts.get(mine).z - p.z) } : nearest();
    if (!target || (target.d > 900 && !target.r.active)) { tracker.hidden = true; return; }
    const { r, d } = target;
    tracker.hidden = false;
    const fighting = r.active && r.id === mine;
    tracker.classList.toggle('is-active', !!r.active);
    tracker.classList.toggle('is-mine', fighting);
    tracker.style.setProperty('--rf-hue', String(260 - Math.min(9, r.tier - 1) * 28));
    const region = OATH_BY_ID[r.oath]?.name ?? '';
    // bearing relative to the camera: 0 = straight ahead
    let heading = 0; try { heading = gs.heading(); } catch { /* ignore */ }
    const bearing = Math.atan2(r.x - p.x, r.z - p.z) - heading;
    arrow.style.transform = `rotate(${(-bearing * 180 / Math.PI - 90).toFixed(1)}deg)`;
    arrow.hidden = d < 7;
    const left = (r.active ? r.deadline : r.expiresAt) - now();
    if (fighting) {
      tTitle.textContent = `Fracture Rift · Wave ${Math.max(1, r.wave)}/${r.waves ?? 3}`;
      tSub.textContent = `${r.total ? `${r.left ?? r.total}/${r.total} enemies` : 'Hold the breach'} · ${fmt(left)}${d > ARENA * 0.8 ? ' · return to the rift!' : ''}`;
      // pace against this player's best seal of the tier (shared/sim/records.js)
      const best = gs.you?.records?.rifts?.[r.tier]?.ms, limit = (r.timeLimit ?? 150) * 1000, gone = limit - left;
      tPace.hidden = !(best > 0);
      if (best > 0) { const ahead = gone <= best; tPace.textContent = ahead ? `Best ${clock(best)} · ${clock(best - gone)} in hand` : `Best ${clock(best)} · ${clock(gone - best)} behind`; tPace.classList.toggle('is-behind', !ahead); }
      tBar.hidden = false;
      tBar.firstChild.style.width = `${Math.max(0, Math.min(100, (left / ((r.timeLimit ?? 150) * 1000)) * 100)).toFixed(1)}%`;
    } else {
      tTitle.textContent = `Fracture Rift · Tier ${r.tier}`;
      tSub.textContent = r.active ? `${Math.round(d)} m · sealing in progress · ${fmt(left)}` : `${Math.round(d)} m${region ? ` · ${region}` : ''} · ${d < 9 ? 'entering…' : `collapses in ${fmt(left)}`}`;
      tBar.hidden = true; tPace.hidden = true;
    }
  }

  ctx.addUpdate?.((dt) => {
    try { visuals?.update(dt); } catch { /* keep the frame alive */ }
    renderTracker();
  }, 61);

  // ---------- network ----------
  function setMastery(m) {
    if (!m || typeof m !== 'object') return;
    mastery = { shards: m.shards ?? 0, perks: { ...(m.perks ?? {}) } };
    btnCount.textContent = String(mastery.shards);
    // The chip arrives with the first shard, not before the player knows what a shard is.
    button.hidden = !mastery.shards && !Object.values(mastery.perks).some(Boolean);
    button.classList.toggle('can-buy', PERKS.some((p) => { const c = checkPurchase(mastery, p.id); return c.ok && !c.change; }));
    if (!panel.hidden) renderPanel();
    bus.emit('mastery:changed', mastery);
  }

  bus.on('net:welcome', (w) => {
    rifts.clear(); mine = null;
    for (const r of w?.world?.rifts ?? []) rifts.set(r.id, { ...r });
    if (w?.you?.mastery) setMastery(w.you.mastery);
    publish();
  });
  bus.on('net:you', (y) => { if (y?.mastery) setMastery(y.mastery); });
  bus.on('net:ev', (e) => {
    if (!e || typeof e.type !== 'string') return;
    switch (e.type) {
      case 'riftOpen':
        rifts.set(e.id, { id: e.id, x: e.x, y: e.y, z: e.z, tier: e.tier, oath: e.oath, expiresAt: e.expiresAt, active: false, wave: 0, waves: 3, deadline: 0 });
        publish(); break;
      case 'riftStart': {
        const r = rifts.get(e.id) ?? { id: e.id, x: e.x, z: e.z, tier: e.tier };
        Object.assign(r, { active: true, waves: e.waves, timeLimit: e.timeLimit, deadline: e.deadline, wave: 0 });
        rifts.set(e.id, r);
        const p = pos();
        if (Math.hypot(r.x - p.x, r.z - p.z) <= ARENA + 4) mine = e.id;
        publish(); break;
      }
      case 'riftWave': {
        const r = rifts.get(e.id); if (!r) break;
        Object.assign(r, { wave: e.wave, waves: e.waves, left: e.count, total: e.count });
        if (!mine) mine = e.id;
        renderTracker(true); bus.emit('rifts:changed', ctx.rifts); break;
      }
      case 'riftProgress': {
        const r = rifts.get(e.id); if (!r) break;
        r.left = e.left; r.total = e.total; renderTracker(true); break;
      }
      case 'riftClear': {
        const items = (e.items ?? []).map((i) => `<li class="rar-${esc(i.rarity)}"><span>${esc(i.name)}</span><em>${esc(i.rarity)}</em></li>`).join('');
        const rec = e.record, fresh = rec?.best;
        const time = rec ? `<div class="rf-rv-time${fresh ? ' is-best' : ''}">${fresh ? '<b>New best</b>' : 'Sealed in'} <span>${clock(rec.ms)}</span>${rec.prev ? `<small>${fresh ? `${clock(rec.prev - rec.ms)} faster than ${clock(rec.prev)}` : `best ${clock(rec.prev)}`}</small>` : ''}${rec.noHit ? '<em>Untouched</em>' : ''}${rec.streak > 1 ? `<em>${esc(rec.streak)} in a row</em>` : ''}</div>` : '';
        if (fresh) ui.sfx?.('levelup');
        showReveal(`<div class="rf-rv-head">Rift Sealed<small>Tier ${esc(e.tier)}${e.first ? ' · first seal bonus' : ''}</small></div>${time}
          <div class="rf-rv-gains"><span>+${esc(e.xp)} XP</span><span class="rf-rv-shards"><i class="rf-shard-ico"></i>+${esc(e.shards)} Weave Shards</span>${e.gold ? `<span>+${esc(e.gold)} gold</span>` : ''}</div>
          ${items ? `<ul class="rf-rv-items">${items}</ul>` : ''}<div class="rf-rv-hint">${esc(ui.hint?.('mastery', 'spend shards on Oath Mastery') ?? 'Open Oath Mastery to spend shards')}</div>`, fresh ? 11000 : 9000);
        if (mine === e.id) mine = null;
        break;
      }
      case 'riftFail':
        showReveal(`<div class="rf-rv-head is-fail">The rift collapsed<small>${esc(FAIL_TEXT[e.reason] ?? 'The Weave closed')}</small></div>
          <div class="rf-rv-gains"><span>+${esc(e.xp ?? 0)} XP</span><span class="rf-rv-shards"><i class="rf-shard-ico"></i>+${esc(e.shards ?? 0)} Weave Shard</span></div>`, 5000);
        if (mine === e.id) mine = null;
        break;
      case 'riftClose':
        if (rifts.delete(e.id)) { if (mine === e.id) mine = null; publish(); }
        break;
      case 'mastery':
        setMastery(e);
        if (e.result) {
          if (e.result.ok) { const perk = PERKS.find((p) => p.id === e.result.perk); pMsg.textContent = `${perk?.name ?? 'Perk'}${perk?.pick ? '' : ` rank ${e.result.rank}`} bound to your Oath.`; ui.sfx?.('confirm'); }
          else pMsg.textContent = REASON_TEXT[e.result.reason] ?? 'Purchase refused';
        }
        break;
      default: break;
    }
  });

  // ---------- mount ----------
  const layer = h('div', { class: 'rf-layer' }, button, reveal);
  if (ui.hud?.column) ui.hud.notes.after(tracker); else layer.prepend(tracker);
  if (!managed) layer.append(panel);
  ui.root.append(layer);
  const syncShown = () => { layer.hidden = !gs.inGame; };
  bus.on('game:start', syncShown);
  syncShown();
  ctx.rifts = [];

  return { list: () => ctx.rifts, open, close, toggle, get mastery() { return mastery; } };
}
