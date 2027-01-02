// Toasts, stacked loot cards and the centre "moment" cards: level-up, task/chapter completion and shrine attunement.
// Motion is CSS-driven (hud-juice.css) so prefers-reduced-motion / the in-game setting simply drop to fades.
import { h, esc, rgbTriplet, prefersReducedMotion } from './dom.js';
import { itemIcon, rarityOf } from './icons.js';
import { OATHS, OATH_BY_ID } from '@shared/oaths.js';
import { emblemSVG } from './emblems.js';
import { rarityTier, levelGains } from './hud-feedback.js';
import { prefs } from './prefs.js';

// Messages the moment cards already say; the plain toast would only repeat them.
const COVERED = [/^Quest complete:/i, /^You reached level/i, /^Task complete:/i];
const OATH_BY_NAME = Object.fromEntries(OATHS.map((o) => [o.name.toLowerCase(), o]));

export function createNotify(ui) {
  const toasts = h('div', { class: 'ae-toasts', role: 'status', 'aria-live': 'polite' });

  const leave = (el, ms = 320) => {
    if (!el.isConnected) return;
    if (prefersReducedMotion()) { el.remove(); return; }
    el.classList.add('is-leaving');
    setTimeout(() => el.remove(), ms);
  };

  // While a boss bar is up only what the fight itself says appears. The rest waits; `still` tells whether it is true by then.
  const held = [];
  ui.ctx?.bus?.on?.('boss:up', (up) => {
    if (up) return recall();
    setTimeout(() => { if (!ui.bossUp) for (const [args, still] of held.splice(0).filter(([, still]) => !still || still()).slice(-2)) toast(...args); }, 1500);
  });

  function toast(text, kind = 'info', ms = 3600, still = null) {
    const s = String(text ?? '');
    if (COVERED.some((re) => re.test(s))) return;
    const shrine = s.match(/^Shrine attuned:\s*(.+)$/i);
    if (shrine) { attuned(shrine[1]); return; }
    if (ui.bossUp && (kind === 'info' || kind === 'good')) { held.push([[text, kind, ms], still]); return; }
    const t = h('div', { class: `ae-toast ${kind}` }, h('span', { class: 'ae-diamond' }), h('span', null, s));
    for (const old of [...toasts.children]) if (old.textContent === s) old.remove(); // said again, not said twice
    toasts.append(t);
    while (toasts.children.length > 4) toasts.firstElementChild.remove();
    setTimeout(() => leave(t), ms * (Number(prefs.get('toastTime')) || 1)); // Settings: how long messages stay
  }

  // ---------- loot: one card per drop, stacked, newest at the bottom
  const loot = h('div', { class: 'ae-loot ae-lootstack', role: 'status', 'aria-live': 'polite', 'aria-label': 'Spoils' });
  function lootCard(content, tier, life) {
    const card = h('div', { class: `ae-lootcard is-${tier}` }, ...content);
    loot.append(card);
    while (loot.children.length > 4) loot.firstElementChild.remove();
    setTimeout(() => leave(card, 360), life);
    return card;
  }
  function showLoot(items = []) {
    items.forEach((it, i) => {
      const r = rarityOf(it.rarity); const tier = rarityTier(it.rarity);
      const qty = it.qty ?? 1;
      const card = lootCard([
        h('span', { class: 'ae-item-ic', style: `--rc:${r.color}`, html: itemIcon(it) }),
        h('span', { class: 'ae-lootcard__txt' },
          h('span', { class: 'ae-lootcard__name', style: { color: r.color } }, it.name || 'Item'),
          h('small', null, ui.useOf?.(it.id) || r.label)), // what it is for, once ladder.js is here
        qty > 1 ? h('span', { class: 'ae-lootcard__q ae-num' }, `×${qty}`) : null,
      ], tier, 4600 + i * 220 + (tier === 'legendary' ? 1600 : tier === 'epic' ? 800 : 0));
      card.style.setProperty('--rc', r.color);
      card.style.setProperty('--rc-rgb', rgbTriplet(r.color));
      card.style.animationDelay = `${i * 90}ms`;
    });
  }
  function showGold(n) {
    n = Math.round(Number(n) || 0); if (n <= 0) return;
    lootCard([
      h('span', { class: 'ae-lootcard__coin', 'aria-hidden': 'true' }),
      h('span', { class: 'ae-lootcard__txt' }, h('span', { class: 'ae-lootcard__name ae-num' }, `+${n.toLocaleString('en-US')} gold`)),
    ], 'gold', 3400);
  }
  ui.ctx?.bus?.on?.('net:ev', (p) => {
    const e = p?.e ?? p;
    if (e?.type !== 'loot' || !(e.gold > 0)) return;
    const gs = ui.gs; if (gs && e.id != null && gs.selfId != null && !gs.isSelf(e.id)) return;
    showGold(e.gold);
  });

  // ---------- centre moments (queued so a quest reward, a level and its spoils never overlap)
  let queue = [], busy = false, up = null;
  const stage = h('div', { class: 'ae-moments', role: 'status', 'aria-live': 'assertive' });
  /** A boss came into view under a card: take the card back and show it after the fight. */
  function recall() {
    stage.replaceChildren();
    if (!up) return;
    clearTimeout(up.timer);
    // A short glimpse shouldn't consume the reward. A newer level supersedes it.
    if (performance.now() < up.until - 600 && !(up.job.kind && queue.some(j => j.kind === up.job.kind))) queue.unshift(up.job);
    up = null;
    next();
  }
  function enqueue(build, { front = false, ms = 2900, still = null, kind = '' } = {}) {
    if (kind) queue = queue.filter((j) => j.kind !== kind); // three levels in one fight are one card: the last
    (front ? queue.unshift.bind(queue) : queue.push.bind(queue))({ build, ms, still, kind });
    // Dialogue can arrive later in the same simulation batch as its reward.
    if (!busy) { busy = true; queueMicrotask(next); }
  }
  let waited = 0;
  function next() {
    if (!queue.length) { busy = false; return; }
    busy = true;
    // Dialogue owns the player's attention, including the final witness account.
    if (ui.anyWindow?.() || ui.bossUp || ui.gs?.inCombat) {
      setTimeout(next, 250);
      return;
    }
    // The region banner shares the upper third; let it finish first (bounded wait).
    const banner = stage.parentElement?.querySelector?.('.ae-banner:not([hidden])');
    if (banner && waited < 5000) { waited += 400; setTimeout(next, 400); return; }
    waited = 0;
    const job = queue.shift();
    if (job.still && !job.still()) { next(); return; }
    const el = job.build();
    stage.replaceChildren(el);
    const hold = (prefersReducedMotion() ? job.ms + 400 : job.ms) * (Number(prefs.get('toastTime')) || 1);
    up = { job, until: performance.now() + hold, timer: setTimeout(() => { up = null; leave(el, 420); setTimeout(next, prefersReducedMotion() ? 50 : 300); }, hold) };
  }
  const accentOf = (o) => o?.accent || 'var(--gold)';
  const setAccent = (el, color) => { if (!color || color.startsWith('var')) return; el.style.setProperty('--accent', color); el.style.setProperty('--accent-rgb', rgbTriplet(color)); };
  const playerOath = () => OATH_BY_ID[ui.gs?.character?.oath];

  function levelUp(n, sub) {
    ui.sfx('levelup');
    const gains = levelGains(sub);
    const oath = playerOath();
    enqueue(() => {
      const el = h('div', { class: 'ae-moment ae-moment--level' },
        h('div', { class: 'ae-moment__burst', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
        h('div', { class: 'ae-moment__kick' }, 'Level attained'),
        h('div', { class: 'ae-moment__num ae-num' }, String(n)),
        h('div', { class: 'ae-moment__rule', 'aria-hidden': 'true' }, h('i'), h('span', { class: 'ae-diamond' }), h('i')),
        h('div', { class: 'ae-moment__chips' },
          ...gains.map((g, i) => h('span', { class: `ae-chip ae-chip--${g.label.toLowerCase()}`, style: { animationDelay: `${600 + i * 120}ms` } }, h('b', { class: 'ae-num' }, g.value), ` ${g.label}`)),
          h('span', { class: 'ae-chip ae-chip--restore', style: { animationDelay: `${600 + gains.length * 120}ms` } }, 'Health & mana restored')),
        gains.length ? null : h('div', { class: 'ae-moment__sub' }, sub || 'Your covenant deepens.'));
      setAccent(el, accentOf(oath));
      el.setAttribute('aria-label', `Level ${n} attained`);
      return el;
    }, { front: true, ms: 3400, kind: 'level' });
  }

  /** Generic moment card: quest completion, chapter completion, attunement. */
  function celebrate({ kind = 'quest', kicker = 'Task complete', title = '', sub = '', oath = null, sound = 'questDone', still = null } = {}) {
    if (sound) ui.sfx(sound);
    enqueue(() => {
      const el = h('div', { class: `ae-moment ae-moment--${kind}` },
        oath ? h('div', { class: 'ae-moment__em', html: emblemSVG(oath.id, { title: false }) }) : h('div', { class: 'ae-moment__seal', 'aria-hidden': 'true' }),
        h('div', { class: 'ae-moment__kick' }, kicker),
        h('div', { class: 'ae-moment__title' }, title),
        h('div', { class: 'ae-moment__rule', 'aria-hidden': 'true' }, h('i'), h('span', { class: 'ae-diamond' }), h('i')),
        sub ? h('div', { class: 'ae-moment__sub' }, sub) : null);
      setAccent(el, kind === 'quest' ? null : accentOf(oath || playerOath()));
      return el;
    }, { ms: kind === 'chapter' ? 3600 : 2700, still });
  }
  function attuned(name) {
    const oath = OATH_BY_NAME[String(name).trim().toLowerCase()] || null;
    celebrate({ kind: 'shrine', kicker: 'Shrine attuned', title: oath?.name || name, sub: 'Fast travel unlocked on the world map', oath, sound: null });
  }

  /** Any card of the centre stage, built when its turn comes. opts as for enqueue. */
  const card = (build, opts) => enqueue(() => { const el = build(); setAccent(el, accentOf(playerOath())); return el; }, opts);

  const api = { els: [toasts, loot, stage], toast, showLoot, showGold, levelUp, celebrate, card, recall, esc };
  ui.notify ||= api;
  return api;
}
