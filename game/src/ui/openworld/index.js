import { kilnCommand } from '../kilnCommand.js';
// The open world's share of the interface: six screens, the saga in the journal, the prompt at a node or a camp, the
// words that come once, and the notices that say a clan has changed its mind. Contract: docs/upgrades/OPEN_WORLD.md.
import { h } from '../dom.js';
import { OATH_BY_ID } from '@shared/oaths.js';
import { ASPECT_BY_ID } from '@shared/path.js';
import { covenantNotices, foreignLoadout, labelNotice, objectAction, riteObjective, sagaObjective } from '../openworldView.js';
import { MATTER_BY_SUB } from '@shared/meetings.js';
import { createSagaJournal } from './sagaJournal.js';
import { HINTS_KEY, nextHint, readTold } from './hints.js';
import { createFurnishBar } from './furnishBar.js';
import './openworld.css';

const FOLLOW_KEY = 'aetherion.sagaFollow.v1';
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };

export function createOpenWorldUI(ui) {
  const { ctx, gs } = ui, screens = {};
  function write(k, v) { if (ctx.fieldTrial) return; try { localStorage.setItem(k, v); } catch { /* private browsing */ } }
  let follow = read(FOLLOW_KEY) === '1', last = null, sagaLast = null, yardPin = null, words = null;
  const api = ui.openworld = {
    screens,
    get following() { return !gs.districtTarget && (follow || ![...gs.quests.values()].some((q) => q.chapter && !q.saga && !q.done)); },
    /** Lead with the saga, or hand the marker back to the campaign. */
    follow(on, id = null) {
      ui.roads?.clearPin();
      follow = on; write(FOLLOW_KEY, on ? '1' : '0');
      if (id && gs.you?.saga) gs.you.saga = { ...gs.you.saga, tracked: id }; // the realm confirms with its next word
      sync(); ui.emit('quests');
    },
    sync, action, pitch, cancelPitch,
    /** Arrange the home you stand in, with a piece in hand or none. */
    furnish: (kind) => arranging.start(kind),
    /** Mark a realm's yard on the map: {realm, station, x, z}. */
    showGround: (g) => { yardPin = g.oath; ui.roads?.follow({ id: `yard:${g.oath}`, name: `The yard of ${g.realm}`, title: 'A home and a trade', text: 'The steward\'s board and the realm\'s own work station.', x: g.x, z: g.z }); ui.openWindow('map'); },
    get pitching() { return !!ctx.openworld?.placing; },
    /** Foreign techniques the grimoire may offer, or null. */
    foreign: () => foreignLoadout({ level: gs.level, ...gs.you }, gs.character?.oath),
  };
  /** Fetch and build the full screens; main.js waits for them with the rest of the world. */
  api.load = async (place) => {
    const make = await import('./screens.js');
    if (screens.covenant) return;
    screens.covenant = make.createCovenantScreen(ui); screens.wilds = make.createCraftScreen(ui); screens.camp = make.createCampScreen(ui); screens.path = make.createPathScreen(ui); screens.home = make.createHomeScreen(ui); screens.trades = make.createTradesScreen(ui);
 screens.beasts = make.createBeastScreen(ui);
    screens.elements = make.createElementsScreen(ui); words = make;
    for (const [id, s] of Object.entries(screens)) place(id, s);
  };
  api.journal = createSagaJournal(ui);

  // ---------- the tracked tale stands among the quests, so the compass, map, tracker and beacon need no second road
  function sync() {
    const q = sagaObjective(gs.you?.saga);
    for (const id of [...gs.quests.keys()]) if (String(id).startsWith('saga:') && id !== q?.id) gs.quests.delete(id);
    if (q) gs.quests.set(q.id, { ...q, follow });
    const r = riteObjective(gs.you?.rites?.now); if (r) gs.quests.set(r.id, r); else gs.quests.delete('rite:now');
  }

  /** Called after every word from the realm about the player. */
  api.told = () => {
    sync();
    const you = gs.you ?? {}, own = gs.character?.oath;
    if (you.covenant && you.covenant !== last) {
      if (gs.inGame) for (const n of covenantNotices(last, you.covenant, own)) {
        if (n.kind === 'standing') ui.toast(n.title, n.up ? 'good' : 'warn');
        else if (n.up) ui.notify?.celebrate?.({ kind: 'chapter', kicker: n.kicker, title: n.title, sub: n.sub, oath: OATH_BY_ID[n.oath], still: () => last === you.covenant || !covenantNotices(you.covenant, last, own).some((m) => m.kind === n.kind && m.oath === n.oath) });
      }
      last = you.covenant;
    }
    if (you.saga && you.saga !== sagaLast) {
      if (gs.inGame && sagaLast) {
        const was = new Map((sagaLast.active ?? []).map((q) => [q.id, q]));
        for (const q of you.saga.active ?? []) if (!was.has(q.id)) ui.notify?.celebrate?.({ kind: 'quest', kicker: 'A tale begins', title: q.title, sub: q.objective, sound: 'quest' });
        for (const id of you.saga.done ?? []) if (was.has(id)) ui.notify?.celebrate?.({ kind: 'quest', kicker: 'A tale is told', title: was.get(id).title, sub: 'It is written in your journal.' });
      }
      sagaLast = you.saga;
    }
    if (yardPin && you.home?.here?.yard === yardPin) { yardPin = null; ui.roads?.clearPin(); } // arrived
    for (const s of Object.values(screens)) if (!s.win.hidden) s.refresh();
    api.journal.refresh();
  };
  ctx.bus.on('net:ev', (payload) => { const e = payload?.e ?? payload; if (e?.type === 'system' && e.text) for (const s of Object.values(screens)) if (!s.win.hidden) s.say(e.text); });
  // renown: a town gives, changes or lifts a name, and its wardens speak up (their longer words would otherwise only reach the chat)
  ctx.bus.on('net:ev', (payload) => {
    const e = payload?.e ?? payload;
    if (!gs.inGame || !gs.isSelf(e?.id)) return;
    if (e.type === 'warden' && e.text?.length >= 90) ui.toast(e.text, e.warn ? 'warn' : 'info', 9000);
    if (e.type === 'label') {
      const n = labelNotice(e); // cards wait for a quiet moment, and whoever is wrecking a town never has one: tell them at once
      if (gs.inCombat) ui.toast(`${n.kicker}${e.name ? ' ' : ': '}${n.title}. ${n.sub}`, n.good ? 'good' : 'warn', 7000);
      else ui.notify?.celebrate?.({ kind: 'quest', ...n, sound: n.good ? 'questDone' : 'error' });
    }
  });

  // ---------- the Path says its news once: a name or a rank as a card, a technique's rank as a line
  ctx.bus.on('net:ev', (payload) => {
    const e = payload?.e ?? payload;
    if (e?.type !== 'path' || !gs.inGame || !gs.isSelf(e.id)) return;
    if (e.kind === 'technique') ui.toast(`${e.name}, rank ${e.rank}. ${e.text}`, 'good');
    else if (e.kind === 'calling') ui.notify?.celebrate?.({ kind: 'chapter', kicker: 'They have a name for you', title: e.name, sub: e.text, still: () => gs.you?.path?.calling?.name === e.name });
    else if (e.kind === 'rank') ui.notify?.celebrate?.({ kind: 'chapter', kicker: 'Your rank', title: e.name, sub: e.text });
    else if (e.kind === 'unlock') ui.notify?.celebrate?.({ kind: 'quest', kicker: `${ASPECT_BY_ID[e.aspect]?.name ?? 'Your path'} opens`, title: e.name, sub: e.text });
  });

  // ---------- the animals: a note written down, a piece of work done, and what is being watched
  ctx.bus.on('net:ev', (payload) => {
    const e = payload?.e ?? payload; if (!gs.inGame || !gs.isSelf(e?.id)) return;
    if (e.type === 'beast-note') ui.notify?.celebrate?.({ kind: 'quest', kicker: 'You write it down', title: e.title, sub: e.text });
    else if (e.type === 'beast-care') ui.toast(e.text, 'good');
  });
  // ---------- elements that meet, the first time each pair does; and the welcome of an Oath, however it was come by
  ctx.bus.on('net:ev', (payload) => {
    const e = payload?.e ?? payload; if (!gs.inGame) return;
    // What just happened, said where it happened. The open sky is the player's: a far-off answer keeps its words to itself.
    const cry = e?.type === 'meet' ? (e.op === 'stop' ? 'Stopped' : words?.CRY[e.kind]) : e?.type === 'rite' && gs.isSelf(e.id) ? { raise: 'Break this', break: 'Broken' }[e.op] : null, me = gs.pos();
    if (cry && Math.hypot(e.x - me.x, e.z - me.z) < 24) ctx.bus.emit('combat:floater', { x: e.x, y: ((e.type === 'meet' ? ctx.net?.entities?.get?.(e.id)?.y : null) ?? me.y ?? 0) + 2.2, z: e.z, text: cry, kind: 'status', own: gs.isSelf(e.by ?? e.id) });
    if (e?.type === 'meet' && e.first && gs.isSelf(e.by) && words) { const m = MATTER_BY_SUB[e.sub]; ui.toast(`${words.title(e.el)} meets the ${m.name}. ${words.wordsOf(e.el, m.i).line} ${words.DOES[e.kind]}`, 'good', 8000); }
    if (e?.type === 'rite' && e.op === 'received' && gs.isSelf(e.id)) ui.notify?.celebrate?.({ kind: 'chapter', kicker: e.way === 'work' ? 'By work' : 'By trial', title: `Received into ${e.name}`, sub: e.mine ? 'Your own people have seen what you can do.' : 'You have your first footing here. Your own Oath is still your own.', oath: OATH_BY_ID[e.oath] });
  });

  // ---------- the prompt
  /** What the interact key would do here: {label, d, run} or null. */
  function action(p) {
    const spot = ctx.openworld?.placing;
    if (spot) return { d: -1, label: spot.why || 'Pitch camp here', idle: !!spot.why, placing: true, run() { const no = ctx.openworld.confirmPlacing(); if (no) ui.toast(no, 'warn'); } };
    if (arranging.on) { const s = ctx.openworld?.homes?.furnish?.state; return { d: -1, label: s ? s.why || 'Set it down' : 'Take it up', idle: !!s?.why, placing: true, run: () => arranging.confirm() }; }
    const fighting = ui.bossFight || gs.inCombat, now = (o) => !fighting || o.obj === 'war' || (o.obj === 'rite' && o.sub === 'anchor'); // carcasses and herbs wait for the end of a fight; a gate and what a keeper leans on do not
    const e = ctx.openworld?.nearest?.(p, (o) => { if (!now(o)) return false; const a = objectAction(o, gs.you); return !!a && !a.idle; }) ?? ctx.openworld?.nearest?.(p, (o) => now(o) && !!objectAction(o, gs.you) && Math.hypot(o.x - p.x, o.z - p.z) < 3);
    const a = e && objectAction(e, gs.you); if (!a) return null;
    return { ...a, d: Math.hypot(e.x - p.x, e.z - p.z), run() { if (a.open) { if (a.shelf) api.homeShelf = a.shelf; if (a.about) screens[a.open]?.show?.(a.about); ui.openWindow(a.open); } else if (a.send) ctx.net?.send?.(a.send); else if (e.obj === 'war') ui.toast(a.why ?? a.label, 'warn'); else ui.toast(e.obj === 'node' ? 'Picked bare. Give it time, or set a Replanting Bundle here.' : 'This is not yours to change.', 'info'); } };
  }

  // ---------- a home of one's own
  const arranging = createFurnishBar(ui);
  ctx.addUpdate?.(() => arranging.on && arranging.tick(), 59);
  addEventListener('keydown', (e) => {
    if (!arranging.on || ui.anyWindow() || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '')) return;
    if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (ctx.openworld?.homes?.furnish?.state) ctx.openworld.homes.furnish.cancel(); else arranging.stop(); }
    else if (e.code === 'BracketLeft' || e.code === 'BracketRight') { e.preventDefault(); arranging.turn(e.code === 'BracketLeft' ? -1 : 1); }
  }, true);
  ctx.bus.on('net:ev', (payload) => {
    const e = payload?.e ?? payload; if (!gs.inGame || !gs.isSelf(e?.id)) return;
    if (e.type === 'trade-rank' || (e.type === 'home' && e.op === 'claim')) import('./screens.js').then((m) => ui.notify?.celebrate?.({ ...m.homeNews(e), oath: OATH_BY_ID[e.oath] })); // its words wait with the screens, out of the title
  });

  // ---------- pitching
  const give = h('button', { type: 'button', class: 'ae-ow-cancel ae-panel', hidden: true }, 'Not here');
  give.onclick = () => cancelPitch();
  function pitch() { ctx.openworld?.beginPlacing?.(); give.hidden = false; }
  function cancelPitch() { ctx.openworld?.cancelPlacing?.(); give.hidden = true; }
  ctx.bus.on('net:ev', (payload) => { const e = payload?.e ?? payload; if (e?.type === 'system' && /^You pitch camp/.test(e.text ?? '')) cancelPitch(); if (e?.type === 'death' && gs.isSelf(e.id)) cancelPitch(); });
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && api.pitching && !ui.anyWindow()) { e.preventDefault(); e.stopImmediatePropagation(); cancelPitch(); } }, true);
  ctx.bus.on('input:action', (a) => {
    if (!gs.inGame || !(a in screens)) return;
    if (a === 'camp' && api.pitching) return cancelPitch();
    ui.toggleWindow(a);
  });

  // ---------- first words
  const told = readTold(read(HINTS_KEY)), title = h('strong'), text = h('p'), shut = h('button', { type: 'button', class: 'ae-ow-hint__x', 'aria-label': 'Dismiss' }, 'Got it');
  const hint = h('aside', { class: 'ae-ow-hint ae-panel', hidden: true, role: 'status', 'aria-live': 'polite' }, title, text, shut);
  let device = ctx.input?.device ?? (ui.touchMode ? 'touch' : 'kbm'), rest = 3, shown = 0;
  shut.onclick = () => { hint.hidden = true; shown = 0; rest = 8; };
  ctx.bus.on('input:device', (e) => { device = e.device; });
  function around() {
    const p = gs.pos(), you = gs.you ?? {}, m = you.wilds?.materials ?? {}, hour = ctx.render?.timeOfDay ?? 12, here = gs.regionHere()?.id, own = gs.character?.oath, state = { near: null, trainer: false, matter: false };
    let bd = 13; ctx.openworld?.forEach?.((e) => { const d = Math.hypot(e.x - p.x, e.z - p.z); if (e.obj === 'matter' && d < 11) state.matter = true; if (d < bd && (e.obj === 'carcass' || (e.obj === 'node' && e.stage !== 'spent'))) { bd = d; state.near = e.obj; } });
    if (here && here !== own) gs.forEachEntity((a) => { if (a.kind === 'npc' && /-trainer$/.test(String(a.id)) && a.position && Math.hypot(a.position.x - p.x, a.position.z - p.z) < 12) state.trainer = true; });
    const home = OATH_BY_ID[here]?.center;
    const beast = ctx.beasts?.nearest?.(p);
    return { ...state, dry: you.cost?.n === 0, beast: !!beast && beast.d < 45, shape: (you.beasts?.shapes?.length ?? 0) > 0, device: ui.touchMode && device === 'kbm' ? 'touch' : device, materials: m, kits: m['camp-kit'] ?? 0, camps: you.camp?.camps?.filter((c) => c.mine).length ?? 0, night: hour >= 19 || hour < 5, abroad: !home || Math.hypot(home[0] - p.x, home[1] - p.z) > 120,
      yard: you.home?.here?.yard ?? null, homes: Object.keys(you.home?.homes ?? {}).length, level: gs.level, lessons: you.home?.lessons?.length ?? 0, atHome: !!you.home?.here?.site?.mine, pieces: you.home?.homes?.[you.home?.here?.site?.oath]?.pieces ?? 0,
      suspicion: you.covenant?.suspicion ?? 0, foreign: you.covenant?.learned?.length ?? 0, named: Object.values(you.renown?.towns ?? {}).some((t) => t.clear) };
  }
  let clock = 0;
  ctx.addUpdate?.((dt) => {
    if (!gs.inGame || (clock += dt) < .5) return;
    const step = clock; clock = 0;
    if (!gs.alive || ctx.cinematicActive || document.querySelector('.ae-moments > *')) return;
    if (shown > 0) { shown -= step; if (shown <= 0) { hint.hidden = true; rest = 10; } return; }
    if ((rest -= step) > 0) return;
    if (document.querySelector('.ae-notes > :is(.cn-device, .cn-coach):not([hidden]), .bossbar.is-on, .ae-combat-danger:not([hidden])')) return; // one note at a time, and none that starts in a fight
    const s = around(), k = nextHint(s, told); rest = 1;
    if (!k) return;
    told.add(k.id); write(HINTS_KEY, JSON.stringify([...told]));
    title.textContent = k.title; text.textContent = k.text(s.device, ui.controls?.name); hint.hidden = false; shown = 14; ui.sfx('hover');
  }, 58);
  api.replayHints = () => { told.clear(); write(HINTS_KEY, '[]'); };

  // ---------- ways in
  function dock(nav) {
    // All six pages share this entry. Their tabs and direct keys stay available.
    const b = kilnCommand('covenant', 'Covenant', 'O');
    b.onclick = () => ui.toggleWindow('covenant');
    nav.insertBefore(b, nav.querySelector('[data-action="spellbook"]') ?? nav.lastElementChild);
  }
  api.mount = (hudEl) => { const nav = hudEl.querySelector('.ae-command-dock') ?? ui.root.querySelector('.ae-command-dock'); if (nav) dock(nav); (hudEl.querySelector('.ae-notes') ?? hudEl).append(hint); hudEl.append(give, arranging.el); };
  return api;
}
