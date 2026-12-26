// Prowess on the HUD: the finisher prompt, the style rank, and how a perfect dodge, a stance break and a finisher are
// staged. Rules and events: shared/sim/prowess.js. Loaded after the title (ui/index.js imports it lazily).
//
//   ctx.prowess.tryFinish()   the attack press (combat/index.js) and the interact press (ui/fieldguide.js) ask here first
//   actor.poise 0..1, actor.broken   read by the nameplates and the boss bar
import './prowess.css';
import { openFor, inReach, WHY, STAGED } from './prowessView.js';
import { prefs } from './prefs.js';

const el = (cls, tag = 'div') => { const n = document.createElement(tag); n.className = cls; return n; };

export function mount(ui, ctx) {
  const root = document.getElementById('ui') || document.body, bus = ctx.bus, gs = ui.gs;
  const now = () => (ctx.gameplayNow?.() ?? performance.now()) / 1000;
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const calm = () => media.matches || prefs.get('reduceMotion');
  const at = (id) => ctx.actors?.get?.(id) ?? null;
  const me = () => ctx.actors?.player ?? null;
  const float = (a, text, up = 0.4, kind = 'status') => a?.position && bus.emit('combat:floater', { x: a.position.x, y: a.position.y + (a.headY ?? 1.7) + up, z: a.position.z, text, kind, own: true });

  // ---- open finishers, by creature: { until, sec, reach }
  const open = new Map();
  let sentAt = -1, nearest = null;
  const btn = el('ae-interact ae-panel pw-finish', 'button'); btn.type = 'button';
  const key = el('pw-finish__key', 'b'), say = el('pw-finish__say', 'span'), left = el('pw-finish__left', 'i'); btn.append(key, say, left);
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); tryFinish(); });
  btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (e.detail === 0) tryFinish(); }); // a keyboard or assistive press

  /** Execute the broken creature at hand. True when a finisher was asked for, so the press goes no further. */
  function tryFinish() {
    const p = me(), t = now();
    if (!p || p.alive === false || !open.size) return false;
    const o = openFor(open, at, p, t);
    if (!o || !inReach(p, o)) return false;
    if (t - sentAt < 0.25) return true;
    sentAt = t; p.faceToward?.(o.actor.position.x, o.actor.position.z, 0.6);
    try { ctx.net?.send?.({ t: 'finisher', target: o.id }); } catch { return false; }
    return true;
  }

  // ---- the rank
  const chip = el('pw-style'); chip.setAttribute('role', 'status'); chip.setAttribute('aria-live', 'off'); chip.hidden = true;
  const word = el('pw-style__word', 'span'), rank = el('pw-style__rank', 'b'), why = el('pw-style__why', 'span'), bar = el('pw-style__bar', 'i');
  chip.append(word, rank, why, bar); root.append(chip); word.textContent = 'Style';
  let shown = 'D', whyUntil = 0;
  function style(e) {
    chip.hidden = !(e.v >= 4);
    const { rank: letter, frac } = STAGED(e.v);
    bar.style.transform = `scaleX(${frac})`;
    if (letter !== shown) {
      const up = 'DCBAS'.indexOf(letter) > 'DCBAS'.indexOf(shown); shown = letter; rank.textContent = letter; chip.dataset.rank = letter;
      if (up && !calm()) { chip.classList.remove('is-up'); void chip.offsetWidth; chip.classList.add('is-up'); }
    }
    if (!rank.textContent) rank.textContent = letter;
    if (WHY[e.why]) { why.textContent = WHY[e.why]; chip.classList.toggle('is-hurt', e.why === 'hurt'); whyUntil = now() + 1.6; }
  }

  // ---- staging
  function poise(e) {
    const a = at(e.id); if (a) a.poise = Math.max(0, Math.min(1, (e.v ?? 0) / 100));
    if (e.op === 'broken') {
      open.set(e.id, { until: now() + e.sec, sec: e.sec, reach: e.reach }); if (a) a.broken = true;
      if (a && (a.dist ?? 0) < 40) { float(a, 'Stance broken', 0.6, 'crit'); burst(a, 2.4); if (!calm()) bus.emit('camera:kick', { strength: 0.16, fov: 2, dir: null }); }
    } else if (e.op === 'closed') { open.delete(e.id); if (a) a.broken = false; }
  }
  function burst(a, radius) { try { ctx.vfx?.play?.(`burst:${a.creature?.element ?? gs?.oath?.()?.element ?? 'light'}`, { pos: a.position.clone(), radius, shake: false }); } catch { /* the words and the bar still say it */ } }
  function finisher(e) {
    if (e.op !== 'start') { if (e.reason === 'range') ui.toast?.('Closer: a finisher needs blade\'s reach.', 'info'); return; }
    const p = at(e.src) ?? (gs?.isSelf?.(e.src) ? me() : null), foe = at(e.dst), mine = !!gs?.isSelf?.(e.src);
    if (!p) return;
    if (foe) p.faceToward?.(foe.position.x, foe.position.z, 0.8);
    p.playAnim?.('attack', { ultimate: true, target: foe ?? undefined });
    if (!mine) return;
    // Slow in, then the blow: both hold for a breath as the camera closes, and it opens again on the strike.
    if (!calm()) { ctx.combat?.hold?.([e.src, e.dst, me()?.id], 130); bus.emit('camera:kick', { strength: 0.1, fov: 6, dir: null }); }
  }

  const offs = [
    bus.on('net:ev', (p) => {
      const e = p?.e ?? p; if (!e) return;
      if (e.type === 'poise') poise(e);
      else if (e.type === 'style') style(e);
      else if (e.type === 'finisher') finisher(e);
      else if (e.type === 'dodged' && gs?.isSelf?.(e.dst)) {
        float(me(), e.perfect ? 'Perfect dodge' : 'Dodged', e.perfect ? 0.7 : 0.3, e.perfect ? 'crit' : 'status');
        if (e.perfect) { ui.sfx?.('target'); if (!calm()) { ctx.combat?.hold?.([e.src], 160); bus.emit('camera:kick', { strength: 0.08, fov: 3, dir: null }); } }
      } else if (e.type === 'hit' && gs?.isSelf?.(e.src)) {
        const a = at(e.dst);
        if (e.ability === 'finisher') { if (a) { float(a, 'Finisher', 1, 'crit'); burst(a, 4); } bus.emit('camera:shake', { strength: 0.5, duration: 0.45 }); }
        else if (e.heavy) bus.emit('camera:shake', { strength: 0.16, duration: 0.16 });
      } else if (e.type === 'death') open.delete(e.id);
    }),
    ctx.addUpdate?.(() => {
      const t = now(), p = me();
      if (whyUntil && t > whyUntil) { whyUntil = 0; why.textContent = ''; chip.classList.remove('is-hurt'); }
      nearest = open.size && p && p.alive !== false && !ui.anyWindow?.() ? openFor(open, at, p, t) : null;
      if (!nearest) { if (btn.isConnected) btn.remove(); return; }
      if (!btn.isConnected) root.append(btn);
      const ready = inReach(p, nearest);
      btn.classList.toggle('is-far', !ready);
      const device = ctx.input?.device, touch = device === 'touch', k = touch ? '' : ui.controlName?.('interact') ?? 'F';
      if (key.textContent !== k) key.textContent = k; key.hidden = !k || !ready;
      const words = ready ? 'Finish it' : 'Broken: close in to finish it'; if (say.textContent !== words) say.textContent = words;
      left.style.transform = `scaleX(${Math.max(0, Math.min(1, (nearest.until - t) / nearest.sec)).toFixed(3)})`;
    }, 60),
  ];
  const api = { tryFinish, get open() { return open; }, dispose() { for (const off of offs) off?.(); btn.remove(); chip.remove(); if (ctx.prowess === api) ctx.prowess = null; } };
  ctx.prowess = api;
  return api;
}
