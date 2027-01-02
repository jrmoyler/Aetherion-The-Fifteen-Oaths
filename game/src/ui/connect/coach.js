// The coach: one dismissible line that teaches the next thing the player has not done, at the moment it is useful.
// It runs during the Story as well (the field guide is hidden there), never takes focus, never pauses anything,
// and a lesson that has been done once is never offered again. Rules and persistence: coachLogic.js.
import { h } from '../dom.js';
import { mountUnlocked } from '@shared/sim/motion.js';
import { kilnIcon } from '../painted-icons.js';
import { prefs } from '../prefs.js';
import { trackedObjective } from '../questNavigation.js';
import { COACH_KEY, acknowledge, dismiss, learn, nextLesson, readCoach, writeCoach, TOUCH_BRIEF } from './coachLogic.js';

const LESSON_ART = {
  strike: 'command/attack', mount: 'command/summon-mount', dodge: 'hud/dodge', sprint: 'hud/sprint',
  glide: 'hud/glider', mastery: 'hud/mastery', records: 'hud/records', potion: 'hud/potion', ether: 'hud/ether', map: 'hud/map',
};

const HOLD_MS = 14000;   // a lesson stays this long unless it is done or dismissed first
const REST_MS = 9000;    // quiet time between two lessons

export function createCoach(ui, { controlName, has }) {
  const { ctx, gs } = ui;
  const read = () => { try { return readCoach(localStorage.getItem(COACH_KEY)); } catch { return readCoach(null); } };
  const coach = read();
  const save = () => { try { localStorage.setItem(COACH_KEY, writeCoach(coach)); } catch { /* private browsing */ } };

  const picture = h('span', { 'aria-hidden': 'true', style: { width: '32px', height: '32px', flex: 'none' } });
  const kicker = h('small', null, 'Tip');
  const text = h('span');
  const ok = h('button', { type: 'button', 'aria-label': 'Dismiss this tip' }, 'Got it');
  const el = h('div', { class: 'cn-coach', hidden: true, role: 'status', 'aria-live': 'polite' }, picture, h('p', null, kicker, text), ok);
  (ui.hud.notes ?? ui.hud.el).append(el);

  let showing = null, shownAt = 0, quietUntil = 0;
  let stagger = false, styled = false, broken = 0; // prowess: a stagger bar is up, a rank is showing, a finisher is open until
  let hurtAt = -1e9, foughtAt = -1e9, threatAt = -1e9, windsUntil = -1e9;
  const t = () => performance.now();
  function hide(counted) {
    if (!showing) return;
    if (counted) dismiss(coach, showing.id);
    showing = null; el.hidden = true; quietUntil = t() + REST_MS; save();
  }
  ok.onclick = (e) => { e.stopPropagation(); ui.sfx('click'); acknowledge(coach, showing?.id); hide(false); };

  // ---- what the player has been seen to do
  const did = (act) => { if (!coach.did.has(act)) { coach.did.add(act); save(); } };
  ctx.bus.on('combat:cast', (p) => { const slot = Number(p?.slot); if (!p?.interrupted && slot >= 0 && slot <= 5 && !coach.cast.has(slot)) { coach.cast.add(slot); save(); } foughtAt = t(); });
  ctx.bus.on('input:action', (a) => {
    if (!gs.inGame) return;
    if (a === 'dodge' || a === 'mount') did(a);
    if (a === 'sprint' && (ctx.input.state.moveX || ctx.input.state.moveY)) did('sprint');
  });
  ctx.bus.on('ui:pause', (p) => { if (p?.paused && ['map', 'mastery', 'records'].includes(p.reason)) did(p.reason); });
  ctx.bus.on('net:ev', (p) => {
    const e = p?.e ?? p; if (!e?.type) return;
    if (e.type === 'hit') { if (gs.isSelf(e.dst)) hurtAt = foughtAt = t(); else if (gs.isSelf(e.src)) foughtAt = t(); }
    else if (e.type === 'cast' && gs.isSelf(e.src) && String(e.ability).startsWith('item/')) did(e.ability === 'item/ether' ? 'ether' : 'potion');
    else if (e.type === 'cast' && e.castTime > 0 && !gs.isSelf(e.src) && isEnemy(e.src)) { const a = gs.actor(e.src)?.position, me = gs.pos(); if (a && Math.hypot(a.x - me.x, a.z - me.z) < 16) { threatAt = t(); windsUntil = Math.max(windsUntil, t() + Math.min(8, e.wind || e.castTime) * 1000 + 150); } }
    else if (e.type === 'ult' && e.op === 'start' && (e.src == null || gs.isSelf(e.src))) did('ult');
    else if (e.type === 'poise') { stagger = e.v > 0; if (e.op) broken = e.op === 'broken' ? t() + e.sec * 1000 : 0; }
    else if (e.type === 'finisher' && e.op === 'start' && gs.isSelf(e.src)) did('finisher');
    else if (e.type === 'dodged' && e.perfect && gs.isSelf(e.dst)) did('perfect');
    else if (e.type === 'style') { styled = e.v >= 4; if ('BAS'.includes(e.rank)) did('style'); }
    else if (e.type === 'dodge' && gs.isSelf(e.id ?? e.src)) did('dodge');
  });
  const isEnemy = (id) => { try { const a = gs.actor(id); return !!a && (ctx.combat?.isEnemy?.(id) ?? ctx.combat?.isEnemy?.(a) ?? (a.kind === 'mob' && a.alive !== false)); } catch { return false; } };

  function snapshot() {
    const me = gs.pos(), now = t(), you = gs.you ?? {};
    let enemyNear = false;
    gs.forEachEntity((a, id) => { if (enemyNear || !a?.position || a.kind !== 'mob' || a.alive === false) return; if (Math.hypot(a.position.x - me.x, a.position.z - me.z) < 14 && (ctx.combat?.isEnemy?.(a) ?? true)) enemyNear = true; });
    const count = (key) => (Array.isArray(you.inventory) ? you.inventory : []).filter((i) => i.kind === 'consumable' && i.key === key).reduce((n, i) => n + (i.qty ?? 1), 0);
    const goal = trackedObjective(gs.quests)?.waypoint;
    const view = ui.hud?.view ?? [], cds = ctx.combat?.cooldowns ?? {}, clock = ctx.gameplayNow?.() ?? now;
    const mv = gs.self()?.mv ?? you.mv, st = ctx.input?.state ?? {};
    if (mv === 'glide') did('glide'); if (mv === 'ride') did('mount');
    if (st.sprint && (st.moveX || st.moveY)) did('sprint');   // held while moving, whichever was pressed first
    return {
      enemyNear, inCombat: now - foughtAt < 6000 || !!document.querySelector('.bossbar.is-on'), hurt: now - hurtAt < 4000, threat: now - threatAt < 6000, broken: broken > now, stagger, styled,
      slots: view.map((v) => !!v && !v.locked), ultReady: !!(ctx.net?.you?.ult?.unlocked && ctx.net.you.ult.charge >= (ctx.net.you.ult.max || 100) && !ctx.net.you.ult.active), sigReady: !!view[5] && !view[5].locked && (cds[5] ?? 0) <= clock,
      hp: gs.hp, mhp: gs.mhp, mp: gs.mp, mmp: gs.mmp, potions: count('potion'), ethers: count('ether'),
      moving: !!(st.moveX || st.moveY), airborne: mv === 'fall' || mv === 'jump' || gs.self()?.airborne === true,
      goalDistance: goal ? Math.hypot(goal.x - me.x, goal.z - me.z) : 0,
      canGlide: has('jump'), canMount: has('mount') && mountUnlocked(you), shrines: gs.shrines.size, shards: ui.rifts?.mastery?.shards ?? 0,
      bests: Object.keys(you.records?.rifts ?? {}).length + Object.keys(you.records?.bosses ?? {}).length,
      has,
    };
  }
  const words = (lesson, s) => {
    const brief = s.inCombat && lesson.brief, short = brief && ui.controls.device() === 'touch' ? TOUCH_BRIEF : {};
    const k = new Proxy({}, { get: (_, action) => short[action] ?? controlName(action) ?? 'its control' });
    const said = brief ? lesson.brief(k, s) : lesson.say(k, s);
    return said[0].toUpperCase() + said.slice(1);
  };

  function tick() {
    if (!gs.inGame) return;
    const blocked = !gs.alive || ctx.cinematicActive || ui.bossUp || ui.anyWindow() || ui.dialogs?.deathOpen || prefs.get('coach') === false || !!ui.hud.notes?.querySelector(':is(.cn-device, .ae-ow-hint, .cn-rescue):not([hidden])'); // one note at a time
    const s = snapshot();
    if (learn(coach, s).length) { save(); if (showing && coach.done.has(showing.id)) { showing = null; el.hidden = true; quietUntil = t() + 2500; } }
    if (blocked || t() < windsUntil) { el.hidden = true; return; } // while a foe winds up, its warning is the only thing to read
    el.classList.toggle('is-brief', s.inCombat);
    if (showing) {
      el.hidden = false;
      if (t() - shownAt > HOLD_MS) hide(true); else text.textContent = words(showing, s);
      return;
    }
    if (t() < quietUntil) return;
    coach.off = false;
    const lesson = nextLesson(coach, s);
    if (!lesson) return;
    showing = lesson; shownAt = t();
    picture.innerHTML = kilnIcon(LESSON_ART[lesson.id]);
    picture.hidden = !picture.firstElementChild;
    text.textContent = words(lesson, s);
    el.hidden = false; el.classList.remove('is-in'); void el.offsetWidth; el.classList.add('is-in');
  }
  setInterval(() => { try { tick(); } catch (e) { console.warn('[coach]', e); } }, 400);
  return {
    el, coach,
    reset() { coach.done.clear(); coach.cast.clear(); coach.did.clear(); coach.shown = {}; showing = null; el.hidden = true; quietUntil = 0; save(); },
    get showing() { return showing?.id ?? null; },
  };
}
