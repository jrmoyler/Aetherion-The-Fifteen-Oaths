// creature-client: the boss bar. Name, title, health with phase marks, phase pips, a cast bar that names the
// incoming move, the enrage timer and the player's best time. Shown for Oath bosses, Rift Wardens and Heralds.
// Loaded lazily from ui/index.js; reads the world through ctx.actors and the bus, writes nothing.
import './bossbar.css';
import { OATH_BY_ID } from '@shared/oaths.js';
import { dangerMarker } from './kiln-markers.js';
import { kilnIcon } from './painted-icons.js';
import { MOVES } from '../three/creature/strike.js';

const el = (cls, tag = 'div') => { const n = document.createElement(tag); n.className = cls; return n; };
const clock = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const best = (ms) => { const s = ms / 1000; return s >= 60 ? `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}` : `${s.toFixed(1)}s`; };
/** Which actors earn the bar, and what they are called. Exported for the test. */
/** A move the simulation did not name, in plain words. */
const plainWords = (move) => String(move ?? '').replace(/^mob\//, '').replace(/[-_/]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export function bossKind(actor) {
  if (!actor || actor.kind !== 'mob') return null;
  if (/^Rift Warden\b/.test(actor.name ?? '')) return 'warden';
  if (/^Herald of\b/.test(actor.name ?? '')) return 'herald';
  return (actor.creature?.role ?? actor.role) === 'boss' ? 'boss' : null;
}
/** Phase index 0..n-1 from health when the sim has not said: two marks at 66% and 33%, as the sim's bosses turn. */
export function phaseFromHealth(frac, marks = [.66, .33]) { let p = 0; for (const m of marks) if (frac < m) p++; return p; }
const TITLE = { warden: 'Rift Warden', herald: 'Herald of the Oath' };

export function mount(ui) {
  const { ctx, gs } = ui, host = ui.root ?? document.body;
  const root = el('bossbar'); root.setAttribute('role', 'status'); root.setAttribute('aria-live', 'off');
  const crest = el('bossbar__crest', 'span'), seal = el('bossbar__seal', 'span');
  crest.setAttribute('aria-hidden', 'true');
  crest.innerHTML = kilnIcon('frame/boss');
  crest.prepend(seal);
  const name = el('bossbar__name'), title = el('bossbar__title'), track = el('bossbar__track'), lag = el('bossbar__lag'), fill = el('bossbar__fill'), poise = el('bossbar__poise'), poiseFill = el('bossbar__poisefill');
  const row = el('bossbar__row'), pips = el('bossbar__pips'), hp = el('bossbar__hp'), side = el('bossbar__side');
  const cast = el('bossbar__cast'), castFill = el('bossbar__castfill'), castName = el('bossbar__castname');
  const castDanger = el('bossbar__badge bossbar__warning', 'span');
  track.append(lag, fill); row.append(pips, hp, side); cast.append(castFill, castName, castDanger); poise.append(poiseFill); root.append(name, title, track, poise, row, cast); host.append(root);
  const now = () => (ctx.gameplayNow?.() ?? performance.now()) / 1000;
  const S = { id: null, kind: null, phase: 0, phases: 3, cast: null, enrageAt: 0, enraged: false, scanAt: 0, marks: '', title: '', seen: new Map(), over: new Set() };

  function pick() {
    let found = null, bd = 70;
    ctx.actors?.forEach?.((a) => { const k = bossKind(a); if (!k || S.over.has(a.id) || a.alive === false || !(a.hp > 0)) return; const engaged = a.hp < a.mhp || S.seen.has(a.id); const d = a.dist ?? 0; if (d < (engaged ? 70 : 38) && d < bd) { bd = d; found = a; } });
    return found;
  }
  /** While the bar is up the screen belongs to the fight: notify.js, duel.js and openworld/ hold what is not about it. */
  function own(up) { if (!up) ui.bossFight = false; if (!!ui.bossUp === up) return; ui.bossUp = up; ctx.bus.emit('boss:up', up); }
  function show(a) {
    own(true);
    const kind = bossKind(a), meta = S.seen.get(a.id) ?? {};
    cast.classList.remove('is-on');
    S.id = a.id; S.kind = kind; S.cast = null; S.enraged = !!meta.enraged; S.enrageAt = meta.enrageAt ?? 0;
    S.phases = meta.phases ?? 3; S.phase = meta.phase ?? 0;
    seal.innerHTML = kilnIcon('seal/' + (a.creature?.oath ?? a.oath)) || kilnIcon('frame/enemy');
    name.replaceChildren(crest, a.name || a.creature?.name || 'Boss');
    S.title = meta.title ?? (kind === 'boss' ? a.kitTitle ?? '' : TITLE[kind]);
    title.textContent = S.title === meta.name || S.title === a.name ? '' : S.title; // once is enough
    const oath = OATH_BY_ID[a.creature?.oath ?? a.oath];
    root.style.setProperty('--boss', kind === 'warden' ? '#a98bff' : a.creature?.tint?.glow ?? oath?.palette?.glow ?? '#e5533c');
    // Phase marks on the health track.
    const marks = (meta.marks ?? []).filter((v) => v > 0 && v < 1); if (!marks.length && kind === 'boss') marks.push(.66, .33);
    S.markList = marks.sort((x, y) => y - x);
    for (const m of track.querySelectorAll('.bossbar__mark')) m.remove();
    for (const m of marks) { const d = el('bossbar__mark'); d.style.left = `${m * 100}%`; track.append(d); }
    S.phases = Math.max(1, meta.phases ?? marks.length + 1);
    pips.replaceChildren(...Array.from({ length: S.phases }, () => el('bossbar__pip')));
    const rec = gs?.you?.records?.bosses?.[kind === 'herald' ? `herald:${a.creature?.oath ?? a.oath}` : `${meta.echo ? 'story:' : ''}${a.creature?.id ?? a.model}`]; // the story's echo of a guardian is timed apart from the lair
    S.best = rec?.ms ? `Best ${best(rec.ms)}` : '';
    root.classList.add('is-on'); root.classList.toggle('is-enraged', S.enraged);
  }
  function hide() { own(false); S.id = null; root.classList.remove('is-on', 'is-enraged'); cast.classList.remove('is-on'); }
  function flash() { root.classList.remove('is-flash'); void root.offsetWidth; root.classList.add('is-flash'); }

  function frame() {
    const t = now();
    if (t >= S.scanAt) { S.scanAt = t + .25; const a = pick(); if (a?.id !== S.id) { if (a) show(a); else hide(); } }
    if (S.id == null) return;
    const a = ctx.actors?.get?.(S.id); if (!a) return hide();
    const frac = Math.max(0, Math.min(1, (a.hp ?? 0) / Math.max(1, a.mhp ?? 1)));
    fill.style.transform = lag.style.transform = `scaleX(${frac})`;
    hp.textContent = `${Math.round(frac * 100)}%`;
    const stance = a.broken ? 1 : a.poise ?? 0; if (stance !== S.stance) { S.stance = stance; poiseFill.style.transform = `scaleX(${stance})`; } // prowess: the stagger meter
    poise.classList.toggle('is-full', !!a.broken || stance >= .995);
    ui.bossFight = frac < 1 || S.seen.has(S.id); // struck or roused, not only in sight
    const meta = S.seen.get(S.id), phase = meta?.phase ?? phaseFromHealth(frac, S.markList);
    if (phase !== S.shownPhase) { S.shownPhase = phase; [...pips.children].forEach((p, i) => { p.classList.toggle('is-live', i === phase); p.classList.toggle('is-done', i < phase); }); }
    const left = S.enrageAt ? S.enrageAt - t : 0;
    const status = (meta?.staggered ?? 0) > t ? 'Staggered: strike now' : meta?.warded ? 'Warded' : '';
    side.textContent = status || (S.enraged ? 'Enraged' : left > 0 ? `Enrage ${clock(left)}` : S.best);
    side.classList.toggle('is-hot', S.enraged || (left > 0 && left < 30));
    if (S.cast) {
      const u = (t - S.cast.t0) / S.cast.wind;
      if (u >= 1.08) { S.cast = null; cast.classList.remove('is-on'); } else castFill.style.transform = `scaleX(${Math.min(1, Math.max(0, u))})`;
    }
  }
  const offs = [];
  offs.push(ctx.bus.on('net:ev', (ev) => {
    const e = ev?.e ?? ev; if (!e) return;
    if ((e.type ?? e.ev) === 'boss') {
      const id = e.id ?? e.src, meta = S.seen.get(id) ?? {};
      if (e.name) meta.name = e.name; if (e.title) meta.title = e.title; if (e.echo) meta.echo = true; if (Number.isFinite(e.phases)) meta.phases = e.phases; if (Number.isFinite(e.phase)) meta.phase = e.phase - 1; // the simulation counts from 1
      const learned = e.marks && !meta.marks; if (Array.isArray(e.marks)) meta.marks = e.marks;
      if (e.op === 'enrage') meta.enraged = true;
      if (e.op === 'break') meta.staggered = now() + (e.sec ?? 3);
      if (e.op === 'shield') meta.warded = !!e.on;
      if (e.op === 'reset') { S.seen.delete(id); if (e.over) S.over.add(id); // it has yielded and only stands there now
        if (id === S.id) { cast.classList.remove('is-on'); S.id = null; S.scanAt = 0; } return; }
      if (e.op === 'break' && id === S.id) { S.cast = null; cast.classList.remove('is-on'); }
      const inSec = e.enrageIn ?? e.enrage; if (Number.isFinite(inSec) && inSec > 0) meta.enrageAt = now() + inSec;
      if (e.op === 'down') S.seen.delete(id); else S.seen.set(id, meta);
      if (learned && id === S.id) { const a = ctx.actors?.get?.(id); if (a) show(a); }   // the bar was up before its phases were known
      if (id === S.id) { if (e.title) title.textContent = e.title; if (meta.enrageAt) S.enrageAt = meta.enrageAt; if (e.op === 'enrage') { S.enraged = true; root.classList.add('is-enraged'); } if (e.op !== 'intro') flash(); if (e.op === 'down') hide(); }
      else S.scanAt = 0;
      return;
    }
    if (S.id == null) return;
    if (e.type === 'interrupt' && e.id === S.id && S.cast && (!e.move || e.move === S.cast.move)) {
      S.cast = null;
      cast.classList.remove('is-on');
    }
    if (e.type !== 'cast' || e.src !== S.id) return;
    const move = e.move ?? e.ability;
    const wind = [e.wind, e.castTime].find((v) => Number.isFinite(v) && v > 0);
    if (move === 'mob/phase') { flash(); return; }
    if (!wind || wind < .45 || !(e.telegraph || e.label)) return;   // an ordinary swing does not need a cast bar
    const key = String(move).replace(/^mob\//, '');
    S.cast = { t0: now(), wind, move };
    castName.textContent = e.label ?? plainWords(e.move ?? key);
    const tile = kilnIcon('enemy/' + key, e.label) || kilnIcon('enemy/' + e.as, e.label);
    const warning = dangerMarker(e);
    if (tile) {
      const badge = el('bossbar__badge', 'span');
      badge.setAttribute('aria-hidden', 'true');
      badge.innerHTML = tile;
      castName.prepend(badge);
    }
    castDanger.hidden = !warning;
    castDanger.innerHTML = warning ? kilnIcon(warning) : '';
    cast.classList.add('is-on'); cast.classList.toggle('is-deadly', ((MOVES[key] ?? MOVES[e.as])?.danger ?? 1) >= 2);
  }));
  ctx.addUpdate?.(frame, 60);
  return { root, frame, state: S, dispose() { for (const off of offs) off?.(); own(false); root.remove(); } };
}
