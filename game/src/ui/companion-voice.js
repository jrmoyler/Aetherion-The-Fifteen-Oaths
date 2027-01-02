// The road companion's remarks (words: companion-lines.js, pacing: companion-picker.js). Loaded once the hero is in the world.
// Listens to what happens, shows one subtitle at a time where nothing else stands, and emits `say:line` {who, text, ms}.
// He keeps quiet in the opening scene, in any window or conversation, while a blow is marked, and while a boss announces itself.
import './companion-voice.css';
import { h } from './dom.js';
import { prefs } from './prefs.js';
import { bossKind } from './bossbar.js';
import { HELLO, LINES, SPEAKER } from './companion-lines.js';
import { callLines, memoryLines } from './companion-memory.js';
import { createPicker, createWatch, placeLine } from './companion-picker.js';

const MET = 'aetherion.companion.met';
const now = () => performance.now() / 1000;
/** Cards and warnings that have the floor while they are up. */
const FLOOR = '.ae-moments > *, .ae-ultcard:not([hidden]), .bossbar__cast.is-on, .rf-reveal:not([hidden])';

export function mount(ui) {
  const { ctx, gs, root } = ui;
  const words = h('span', { class: 'ae-say__text' }), el = h('div', { class: 'ae-say' }, h('b', { class: 'ae-say__who' }), words);
  const box = h('div', { class: 'ae-say-layer', role: 'status', 'aria-live': 'polite' }, el);
  el.classList.add('is-off'); root.append(box);
  const lines = { ...LINES, hello: HELLO, call: [], memory: [] };
  const picker = createPicker({ lines, rng: () => Math.random(), mode: () => prefs.get('remarks') ?? 'on' });
  const watch = createWatch(), sighted = new Set();
  let line = null, spot = null, hushed = 0, polled = 0, placed = 0, calm = 0, tale = null, blowDone = -1;

  const me = () => gs.self();
  const hear = (kind) => picker.hear(kind, now());
  function quiet() {
    if (!gs.inGame || gs.alive === false || ctx.cinematicActive || ctx.net?.paused || ui.anyWindow() || ui.loadingUp?.() || ui.chat?.focused || document.hidden) return true;
    if (now() < hushed) return true;
    return !!root.querySelector(FLOOR) || !!document.querySelector('.ae-combat-danger:not([hidden])');
  }

  // ---------- where it stands
  const visible = (n) => (n.checkVisibility ? n.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : n.offsetParent !== null);
  /** Everything on the interface that has a size, whatever it is called: layers as large as the screen are looked into. */
  function taken() {
    const view = root.getBoundingClientRect(), out = [], big = view.width * view.height * .3;
    const look = (n, depth) => {
      if (n === box || n.nodeType !== 1 || /floater|nameplate|touch__look/.test(n.getAttribute('class') ?? '') || !visible(n)) return;
      const r = n.getBoundingClientRect();
      if (r.width * r.height > big || !r.width || !r.height) { if (depth) for (const c of n.children) look(c, depth - 1); return; }
      out.push({ l: r.left - view.left, t: r.top - view.top, r: r.right - view.left, b: r.bottom - view.top });
    };
    for (const n of root.children) look(n, 5);
    const danger = document.querySelector('.ae-combat-danger:not([hidden])'); if (danger) look(danger, 0);
    // The hero and whoever is being fought: the middle of the view stays open.
    out.push({ l: view.width * .34, r: view.width * .66, t: view.height * .2, b: view.height * (view.height > view.width ? .66 : .84) });
    return out;
  }
  function settle() {
    const view = root.getBoundingClientRect(), cs = getComputedStyle(root), safe = (k) => parseFloat(cs.getPropertyValue(k)) || 0, gut = 12, touch = root.classList.contains('is-touch');
    const walls = taken(), left = gut + safe('--sal'), right = view.width - gut - safe('--sar'), top = view.height * .16, bottom = view.height - gut - safe('--sab');
    // Wide, then narrow, then (for a player with very large letters on a small screen) in the ordinary size rather than not at all.
    for (const [width, small] of spot ? [[0]] : [[Math.min(400, view.width * (touch ? .6 : .3))], [Math.min(250, view.width * .46)], [190], [190, true]]) {
      if (width) { // the box closes round its balanced lines
        el.classList.toggle('is-small', !!small); el.style.width = ''; el.style.maxWidth = width + 'px';
        const s = getComputedStyle(el); el.style.width = Math.ceil(words.getBoundingClientRect().width + parseFloat(s.paddingLeft) + parseFloat(s.paddingRight) + parseFloat(s.borderLeftWidth)) + 1 + 'px';
      }
      const w = el.offsetWidth, hgt = el.offsetHeight, mid = (view.width - w) / 2;
      const columns = [{ x: left, top, bottom }, { x: mid, top: view.height * .6, bottom }, { x: mid, top: 0, bottom: view.height * .34 }, { x: right - w, top, bottom }];
      const at = placeLine({ w, h: hgt, columns, taken: walls, keep: spot });
      if (at) { spot = at; el.style.translate = `${Math.round(at.x)}px ${Math.round(at.y)}px`; return true; }
    }
    return false;
  }

  function hide() { if (!line) return; line = null; spot = null; el.classList.add('is-off'); picker.cut(now()); }
  function show(said) {
    el.firstChild.textContent = SPEAKER; words.textContent = said.text; line = { until: now() + said.ms / 1000 }; spot = null;
    if (!settle()) { hide(); return false; } // no room: better nothing than a line over a button
    el.classList.remove('is-off'); placed = now();
    if (prefs.get('remarkVoice') !== false) ui.audio?.mumble?.(said.text);
    ctx.bus.emit('say:line', { who: SPEAKER, text: said.text, ms: said.ms });
    return true;
  }

  // ---------- what he notices
  const offs = [], on = (type, fn) => offs.push(ctx.bus.on(type, (p) => { try { fn(p ?? {}); } catch (err) { console.warn('[companion]', type, err); } }));
  on('player:land', (p) => { if (p.kind === 'hard' || p.kind === 'crash') hear('fall'); });
  on('player:splash', (p) => { if (Math.abs(p.impactSpeed ?? 0) > 3) hear('splash'); });
  on('hit:landed', (p) => { if (p.tier === 'finisher' && p.big) hear('finisher'); });
  on('actor:despawn', (p) => watch.over(p.id ?? p));
  on('boss:up', (up) => {
    if (up !== true) return;
    let near = null; gs.forEachEntity((a) => { if (bossKind(a) && a.alive !== false && (!near || (a.dist ?? 0) < (near.dist ?? 0))) near = a; });
    const key = near?.name ?? 'boss'; if (!sighted.has(key) && !quiet()) { sighted.add(key); hear('boss'); } // seen while the boss is speaking: another time
  });
  on('net:ev', (p) => {
    const e = p.e ?? p, t = now();
    if (e.type === 'cast') { if (e.telegraph) watch.marked(e.src, t, Number(e.wind ?? e.castTime) || 0); return; }
    if (e.type === 'hit') {
      const mine = gs.isSelf(e.src), onMe = gs.isSelf(e.dst); if (mine === onMe || e.dot) return;
      const pos = gs.pos(); watch.exchange(mine ? e.dst : e.src, pos.x, pos.z, t);
      if (mine) { if (e.ability === 'finisher') hear('finisher'); return; }
      if (e.block) hear('guard'); else if (watch.wasMarked(e.src, t) && e.amount > 0) hear('caught');
      return;
    }
    if (e.type === 'dodged') { if (e.perfect && gs.isSelf(e.dst)) hear('slip'); return; }
    if (e.type === 'death') {
      watch.over(e.id); if (gs.isSelf(e.id)) { hide(); return; }
      const a = gs.actor(e.id); if (gs.isSelf(e.killer) && a && !bossKind(a) && (a.creature?.role ?? a.role) === 'elite') hear('finisher');
      return;
    }
    if (e.type === 'teleport') { if (gs.isSelf(e.id) && e.reason === 'respawn') hear('back'); return; }
    if (e.type === 'boss') {
      if (e.op === 'down') { blowDone = t; return; }
      if (['intro', 'phase', 'enrage'].includes(e.op)) { hushed = t + 4; hide(); } // it is speaking
    }
  });

  let met = null;
  const hero = () => `${gs.character?.name}:${gs.character?.oath}`;
  const known = () => { if (met) return met; try { met = new Set(JSON.parse(localStorage.getItem(MET) || '[]')); } catch { met = new Set(); } return met; };
  const snap = { alive: true, hp: 1, x: 0, z: 0, level: 1, riding: false, gliding: false, foes: [], foeAlive: (id) => { const a = gs.actor(id); return !!a && a.alive !== false && a.hp > 0; } };
  function look(t) {
    const a = me(), c = a?.controller; if (!a || !gs.inGame || ctx.net?.paused || ctx.cinematicActive) return;
    const pos = a.position; snap.alive = a.alive !== false && gs.alive !== false; snap.hp = gs.mhp > 0 ? gs.hp / gs.mhp : 1; snap.x = pos.x; snap.z = pos.z; snap.level = gs.level; snap.riding = !!c?.mount; snap.gliding = !!c?.glide;
    snap.foes.length = 0;
    gs.forEachEntity((m) => { if (m.kind !== 'mob' || m.alive === false || m.own || ['pet', 'game'].includes(m.creature?.role ?? m.role) || !m.position) return; const d = Math.hypot(m.position.x - pos.x, m.position.z - pos.z); if (d < 30) snap.foes.push({ level: m.level ?? m.lvl ?? 1, d }); });
    for (const kind of watch.step(snap, t)) hear(kind);
    // A victory is remarked on once the boss's own last words are over.
    if (blowDone > 0 && t - blowDone > .2) { blowDone = -1; hear('victory'); }
    calm = quiet() || snap.foes.length ? 0 : calm + .25;
    if (gs.you?.saga !== tale) { tale = gs.you?.saga; lines.call = callLines(tale); lines.memory = memoryLines(tale); }
    if (calm > 14 && !known().has(hero())) hear('hello');
    else if (calm > 20 && lines.call.length) hear('call');
    else if (calm > 30 && lines.memory.length) hear('memory');
  }

  function frame() {
    const t = now();
    if (t - polled >= .25) { polled = t; look(t); }
    if (line) {
      if (t >= line.until || ui.anyWindow() || ctx.cinematicActive || gs.alive === false) hide();
      else if (t - placed > .3) { placed = t; if (!settle()) hide(); } // something else has come up where it stands
    }
    const said = picker.tick(t, quiet()); if (!said) return;
    if (show(said) && said.kind === 'hello') { known().add(hero()); try { localStorage.setItem(MET, JSON.stringify([...known()].slice(-40))); } catch { /* private window: he introduces himself again */ } }
  }
  const offFrame = ctx.addUpdate?.(frame, 62);
  const offPrefs = prefs.subscribe((k, v) => { if (k === 'remarks' && v === 'off') hide(); });
  return ctx.companion = { el, show, hide, hear, frame, quiet, dispose() { for (const off of offs) off?.(); offFrame?.(); offPrefs(); box.remove(); ctx.companion = null; } };
}
