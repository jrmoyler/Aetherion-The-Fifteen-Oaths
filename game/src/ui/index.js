// Aetherion UI module: title, character creation, loading, HUD, windows, touch controls, PWA, audio.
// Contract (game/CONTRACTS.md): init(ctx) -> { chooseCharacter, enterGame, toast, log, showDialog }.
import './ui.css';
import { createClickGate, createPress } from './press.js';
import { h, esc, isCoarse, setForcedReducedMotion, rgbTriplet } from './dom.js';
import { forgetCharacter, prefs, saveCharacter } from './prefs.js';
import { createState } from './state.js';
import { createLoading } from './loading.js';
import { createControlNames } from './controlNames.js';
import { createTitle } from './title.js';
import { loadSavedHero, validHero } from './heroProfile.js';
import { createFieldGuide } from './fieldguide.js';
import { createHud } from './hud.js';
import { createFloaters } from './floaters.js';
import { createMinimap } from './minimap.js';
import { createChat } from './chat.js';
import { createQuests } from './quests.js';
import { createStoryObjective } from './storyObjective.js';
import { createNotify } from './notify.js';
import { createDialogs } from './dialog.js';
import { createWorldMap } from './worldmap.js';
import { createCharPanel } from './charpanel.js';
import { createSettings } from './settings.js';
import './menu.css';
import { createTouch } from './touch.js';
import { createGamepadUI } from './gamepad.js';
import { enterImmersive } from './pwa.js';
import { createAudio } from '../audio/index.js';
import { createSocial } from './social/index.js';
import { createRifts } from './rifts.js';
import { createOpenWorldUI } from './openworld/index.js';
import { rankTexts } from '@shared/path.js';
import './hud-layout.css';
import './objects.css';
import { createSceneLight, installObjects } from './objects.js';
import { OATH_BY_ID, CLASSES } from '@shared/oaths.js';
import { ABILITY_BY_ID } from '@shared/abilities.js';

const VERSION = '1.0';

export async function init(ctx) {
  // Surface failures to main's recovery screen; never bypass the player's covenant choice.
  return build(ctx);
}

function build(ctx) {
  const root = document.getElementById('ui') || document.body.appendChild(h('div', { id: 'ui' }));
  root.innerHTML = '';
  const touchMode = isCoarse();
  root.classList.toggle('is-touch', touchMode);
  setForcedReducedMotion(prefs.get('reduceMotion'));

  const gs = createState(ctx);
  const listeners = new Map();
  const ui = {
    ctx, gs, root, touchMode,
    on(t, fn) { if (!listeners.has(t)) listeners.set(t, new Set()); listeners.get(t).add(fn); },
    emit(t, p) { listeners.get(t)?.forEach((fn) => { try { fn(p); } catch (e) { console.warn(e); } }); },
  };

  // ---------- audio
  let audio = null;
  try {
    audio = createAudio(ctx, {
      listener: () => { const p = gs.pos(); return { x: p.x, z: p.z, heading: gs.heading() }; },
      isSelf: (id) => gs.isSelf(id),
      actorPos: (id) => { const a = gs.actor(id); return a?.position ? { x: a.position.x, z: a.position.z } : null; },
      character: () => gs.character,
    });
    audio.setVolumes(prefs.all());
    prefs.subscribe((k) => { if (['master', 'music', 'sfx', 'ambience'].includes(k)) audio.setVolumes(prefs.all()); });
  } catch (err) { console.warn('[ui] audio unavailable', err); }
  ui.audio = audio;
  const gate = createClickGate((name) => { try { audio?.ui(name); } catch { /* ignore */ } });
  ui.sfx = gate.sfx;
  ui.press = createPress(gate);
  // A hotkey presses the button it stands for.
  ctx.bus.on('input:action', (a) => { if (typeof a === 'string') ui.press.tap(root.querySelector(`[data-action="${a}"]`)); });

  // ---------- layers
  const screens = h('div', { class: 'ae-layer' });
  const hudLayer = h('div', { class: 'ae-layer' });
  const winLayer = h('div', { class: 'ae-layer' });
  root.append(hudLayer, screens, winLayer);

  ui.controls = createControlNames(ctx.input, () => prefs.get('padGlyphs') || 'auto', () => !!ui.touchMode); // what every prompt calls a control
  const loading = createLoading(screens, ui.controls);
  ui.loadingUp = () => loading.visible;
  ctx.bus.on('input:device', () => creation?.relabel());
  loading.show('Kindling the renderer', 0);
  const notify = createNotify(ui);
  ui.toast = (t, k, ms, still) => notify.toast(t, k, ms, still);
  const dialogs = createDialogs(ui);
  ui.dialogs = dialogs;

  // ---------- window manager
  const scrim = h('div', { class: 'ae-scrim', hidden: true });
  scrim.addEventListener('click', () => { if (stack.length && stack[stack.length - 1] !== 'dialog') closeWindow(stack[stack.length - 1]); });
  const stack = [];
  const returnFocus = new Map();
  const windows = {};
  const syncTyping = () => {
    try { ctx.input?.setTyping?.(stack.length > 0 || !!ui.chat?.focused); } catch { /* ignore */ }
    ctx.bus.emit('ui:pause', { paused: gs.inGame && stack.length > 0, reason: stack.at(-1) || null });
  };
  ui.openWindow = (name) => {
    const w = windows[name]; if (!w) return;
    if (stack.includes(name)) return;
    if (name !== 'dialog') for (const n of [...stack]) if (n !== 'dialog') closeWindow(n, true);
    returnFocus.set(name, document.activeElement);
    stack.push(name);
    ui.touch?.reset?.();
    w.win.hidden = false; w.win.style.opacity = '1';
    w.win.style.zIndex = String(45 + stack.length * 2); scrim.style.zIndex = String(44 + stack.length * 2);
    scrim.hidden = false;
    syncTyping();
    if (document.pointerLockElement) document.exitPointerLock?.();
    w.onOpen?.();
    if (name !== 'dialog') ui.sfx('open');
    // The window itself takes focus: Tab then starts at its first control.
    requestAnimationFrame(() => { if (name === 'dialog' || w.win.hidden) return; w.win.tabIndex = -1; w.win.focus({ preventScroll: true }); });
  };
  function closeWindow(name, silent = false) {
    const i = stack.indexOf(name); if (i < 0) return;
    stack.splice(i, 1);
    windows[name].win.hidden = true;
    windows[name].onClose?.();
    if (!stack.length) scrim.hidden = true; else scrim.style.zIndex = String(44 + stack.length * 2);
    syncTyping();
    storyObjective.refresh();
    const previous = returnFocus.get(name); returnFocus.delete(name);
    if (!silent && previous?.isConnected) previous.focus?.({ preventScroll: true });
    if (name === 'dialog') dialogs.cancel?.();
    if (!silent && name !== 'dialog') ui.sfx('close');
  }
  ui.closeWindow = closeWindow;
  ui.toggleWindow = (name) => (stack.includes(name) ? closeWindow(name) : ui.openWindow(name));
  ui.anyWindow = () => stack.length > 0;
  // connect: windows built outside this file (Mastery, Records) join the same manager; failed modules are kept for the dev overlay
  ui.registerWindow = (id, w) => { windows[id] = w; winLayer.append(w.win); };
  ui.topWindow = () => stack.at(-1) ?? null;
  ui.hasWindow = (id) => !!windows[id];
  ui.failed = [];
  const failed = (name, err) => { console.warn(`[ui] ${name} unavailable`, err); ui.failed.push({ name, error: String(err?.message || err) }); ui.emit('failed', name); };

  // ---------- HUD
  const minimap = createMinimap(ui); ui.minimap = minimap;
  const hud = createHud(ui); ui.hud = hud;
  const floaters = createFloaters(ui);
  const chat = createChat(ui); ui.chat = chat;
  const quests = createQuests(ui);
  const storyObjective = createStoryObjective(ui);
  if (touchMode) quests.el.classList.add('is-collapsed');
  const touch = touchMode ? createTouch(ui) : null; ui.touch = touch;
  hudLayer.append(floaters.el);
  if (touch) hudLayer.append(touch.el);
  hud.el.append(minimap.el, quests.el, chat.el, ...notify.els);
  hudLayer.append(hud.el);
  if (touch) hudLayer.append(touch.ctrl);
  hudLayer.append(dialogs.death);
  const guide = createFieldGuide(ui); ui.guide = guide;
  // Keep expandable help panels in document flow on touch screens.
  // One column under the vitals: what to do, then the one tip there may be (hud.notes), then the rift tracker (rifts.js).
  hud.column = h('div', { class: touchMode ? 'ae-help-dock' : 'ae-tale' }, storyObjective.el, hud.notes);
  if (touchMode) hud.column.append(quests.el, guide.el); else hud.el.append(guide.el);
  hud.el.append(hud.column);
  hud.el.append(guide.prompt);
  hud.showFps(!!prefs.get('showFps'));
  ui.log = (text) => chat.system(text);
  ui.on('hotbar', (view) => touch?.build(view));

  // ability tooltip above hotbar
  const tip = h('div', { class: 'ae-tooltip ae-panel', hidden: true, style: { position: 'absolute', zIndex: 30 } });
  hud.el.append(tip);
  /** What this hero's hands have made of a technique (shared/path.js). */
  const practice = (v) => { const r = v.kind === 'basic' ? 0 : gs.you?.path?.techniques?.[v.id]?.rank ?? 0; return r ? `<p><b>Rank ${r} of 5.</b> ${esc(rankTexts(v)[r >= 3 ? 2 : r - 1])}</p>` : ''; };
  ui.showAbilityTip = (v, el) => {
    const r = el.getBoundingClientRect(); const rr = root.getBoundingClientRect();
    tip.style.setProperty('--rc', v.accent);
    const key = el.dataset.action ? ui.controls.name(el.dataset.action) : v.key;
    tip.innerHTML = `<div class="n">${esc(v.name)}</div><div class="r">${v.ult ? 'Signature' : v.kind === 'basic' ? 'Basic attack' : 'Technique'}${key ? ` · ${esc(key)}` : ''}</div><p>${esc(v.desc)}</p>${practice(v)}
      <p class="ae-num" style="font-size:12px">${v.cooldown ? `${v.cooldown}s cooldown` : ''}${v.mana ? ` · ${v.mana} mana` : ''}${v.castTime ? ` · ${v.castTime}s cast` : ' · instant'}</p>`;
    tip.hidden = false;
    const tw = 250; let x = r.left - rr.left + r.width / 2 - tw / 2; x = Math.max(8, Math.min(rr.width - tw - 8, x));
    tip.style.left = `${x}px`; tip.style.top = 'auto'; tip.style.bottom = `${rr.bottom - r.top + 10}px`;
  };
  ui.hideTip = () => { tip.hidden = true; };

  // ---------- windows
  const worldmap = createWorldMap(ui);
  ui.worldmap = worldmap; // connect: the event call to action opens the map on its marker
  const charpanel = createCharPanel(ui);
  ui.swapWeapons = charpanel.swapWeapons; // arsenal-client: exchange drawn and stowed weapon; bind a key to this
  const settings = createSettings(ui);
  windows.map = { win: worldmap.win, onOpen: worldmap.onOpen };
  windows.character = { win: charpanel.win, onOpen: charpanel.onOpen };
  windows.settings = { win: settings.win, onOpen: settings.onOpen };
  windows.dialog = { win: dialogs.win };
  windows.journal = { win: quests.journal, onOpen: quests.refresh };
  winLayer.append(scrim, worldmap.win, charpanel.win, settings.win, quests.journal, dialogs.win);
  try { ui.social = createSocial(ui); windows.world = { win: ui.social.world.win, onOpen: ui.social.world.onOpen }; winLayer.append(ui.social.world.win); } catch (err) { failed('social', err); }
  try { ui.rifts = createRifts(ui); } catch (err) { failed('rifts', err); }

  const openworld = createOpenWorldUI(ui);
  openworld.mount(hud.el);
  let loadingRoads;
  function loadRoads() {
    return loadingRoads ??= import('./roads.js').then(({ createRoads }) => {
      ui.roads = createRoads(ui);
      windows.roads = ui.roads;
      winLayer.append(ui.roads.win);
      quests.journalBody.prepend(ui.roads.journal);
    });
  }
  const loadDungeons = () => import('./dungeons.js').then(({ createDungeons }) => { ui.dungeons = createDungeons(ui); quests.journalBody.append(ui.dungeons.journal); ui.dungeons.refresh(); }).catch((err) => failed('dungeons', err));
  quests.journalBody.insertBefore(openworld.journal.el, quests.journalTasks);
  windows.journal.onOpen = () => { quests.refresh(); openworld.journal.onOpen(); };
  ui.on('quests', () => { quests.refresh(); storyObjective.refresh(); openworld.journal.refresh(true); });

  // ---------- title & creation
  let titlePlay = null;
  const chooseTitleAction = (action) => {
    if (!titlePlay) return;
    void enterImmersive();
    ctx.net?.selectMode?.(action === 'online' ? 'online' : 'offline');
    titlePlay(action);
  };
  const title = createTitle(screens, {
    onPlay: () => chooseTitleAction('story'),
    onNewHero: () => chooseTitleAction('create'),
    onRemove: (hero) => { ctx.net?.saves?.remove(hero); forgetCharacter(hero); },
    onCopy: (hero) => { import('./heroFile.js').then((m) => m.saveHeroFile(ctx.net.saves, hero)).catch((err) => failed('hero file', err)); },
    onWorld: (world) => { ctx.net?.selectWorld?.(world); chooseTitleAction('online'); },
    peekWorld: (code) => ctx.net?.peek?.(code, title.hero) ?? Promise.resolve({ ok: false, msg: 'Shared worlds are not available here.' }),
    onSettings: () => ui.openWindow('settings'),
    onClickSound: () => ui.sfx('click'), version: VERSION,
  });
  let creation;
  try { ui.gamepad = createGamepadUI(ui); } catch (err) { failed('gamepad', err); }

  // ---------- fatal
  const fatal = (err) => {
    if (err?.plain) { // something the player can act on: words, not a stack
      loading.hide();
      root.append(h('div', { class: 'ae-fatal', role: 'alertdialog', 'aria-label': 'Your hero' }, h('div', { class: 'ae-panel' }, h('div', { class: 'ae-titlebar' }, h('h2', null, 'This hero cannot enter')),
        h('p', { class: 'ae-fatal__plain' }, err.message), h('div', { style: { padding: '0 18px 18px', display: 'flex', justifyContent: 'flex-end' } }, h('button', { class: 'ae-btn ae-btn--primary', type: 'button', onclick: () => location.reload() }, 'Back to the title')))));
      return;
    }
    const box = h('div', { class: 'ae-fatal', role: 'alertdialog' },
      h('div', { class: 'ae-panel' }, h('div', { class: 'ae-titlebar' }, h('h2', null, 'The Weave has frayed')),
        h('pre', null, String(err?.stack || err?.message || err || 'Unknown error')),
        h('div', { style: { padding: '12px 18px 18px', display: 'flex', justifyContent: 'flex-end' } }, h('button', { class: 'ae-btn ae-btn--primary', type: 'button', onclick: () => location.reload() }, 'Reload'))));
    root.append(box);
  };

  // ---------- look sensitivity / invert Y (runs right after input.poll)
  try {
    ctx.addUpdate?.(() => {
      const st = ctx.input?.state; if (!st) return;
      const s = prefs.get('sensitivity') || 1;
      st.lookDX *= s; st.lookDY *= s * (prefs.get('invertY') ? -1 : 1);
    }, -5);
  } catch (err) { console.warn('[ui] look prefs', err); }

  installObjects(root);
  try { ctx.addUpdate?.(createSceneLight(ctx, root), 60); } catch (err) { console.warn('[ui] light', err); }
  // ---------- per-frame HUD update
  try {
    ctx.addUpdate?.((dt) => {
      if (!gs.inGame) return;
      const now = ctx.gameplayNow?.() ?? performance.now();
      try { hud.update(dt, now); } catch (e) { console.warn('[ui] hud', e); }
      try { floaters.update(dt); } catch (e) { console.warn('[ui] floaters', e); }
      minimap.update(now);
    }, 60);
  } catch (err) { console.warn('[ui] addUpdate', err); }

  // ---------- pointer lock (desktop)
  ctx.canvas?.addEventListener('click', () => {
    if (!gs.inGame || touchMode || ui.anyWindow() || dialogs.deathOpen || chat.focused) return;
    try { ctx.input?.requestPointerLock?.(); } catch { /* ignore */ }
  });

  // ---------- keyboard actions (from core/input)
  ctx.bus.on('input:action', (a) => {
    if (!gs.inGame) { if (a === 'menu' && stack.length) closeWindow(stack[stack.length - 1]); return; }
    switch (a) {
      case 'map': ui.toggleWindow('map'); break;
      case 'inventory': ui.toggleWindow('character'); break;
      case 'chat': if (!ui.anyWindow()) chat.focus(); break;
      case 'quest': ui.toggleWindow('journal'); break;
      case 'mastery': case 'records': case 'spellbook': ui.toggleWindow(a); break; // connect
      case 'menu': if (stack.length) closeWindow(stack[stack.length - 1]); else ui.openWindow('settings'); break;
      default: break;
    }
  });
  // While a window is open the game keys are suspended (Tab navigates focus, typing is safe);
  // Escape / M / I / B / J still toggle windows here.
  addEventListener('keydown', (e) => {
    if (ui.keyCapture) return; // connect: Settings is listening for a key to bind
    if (!stack.length) {
      if (gs.inGame && !chat.focused && e.key === '?') { e.preventDefault(); ui.openWindow('journal'); }
      return;
    }
    const topWindow = windows[stack[stack.length - 1]]?.win;
    if (e.code === 'Tab' && topWindow) {
      const items = [...topWindow.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]')].filter(el => el.getClientRects().length);
      const first = items[0], last = items[items.length - 1];
      if (!items.length) { e.preventDefault(); return; }
      if (e.shiftKey && (document.activeElement === first || document.activeElement === topWindow || !topWindow.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !topWindow.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
      return;
    }
    const t = e.target;
    if (t && t.tagName === 'INPUT' && (t.type === 'text' || t.type === 'search')) return;
    const top = stack[stack.length - 1];
    const done = () => { e.preventDefault(); e.stopPropagation(); };
    if (e.code === 'Escape') { done(); closeWindow(top); return; }
    if (top === 'dialog' || !gs.inGame) return;
    // connect: window keys come from the binding table, so a rebound key still swaps windows
    const table = ctx.input?.BINDINGS ?? {}, action = Object.keys(table).find((a) => table[a].includes(e.code));
    const name = { quest: 'journal', map: 'map', inventory: 'character', covenant: 'covenant', wilds: 'wilds', camp: 'camp', path: 'path', beasts: 'beasts', mastery: 'mastery', records: 'records', spellbook: 'spellbook' }[action];
    if (name && windows[name]) { done(); ui.toggleWindow(name); }
  }, true);

  // ---------- bus: loading / fatal
  let loadingDone; const loadingReady = new Promise((r) => { loadingDone = r; });
  ctx.bus.on('loading', (p) => {
    if (!loading.visible) return;
    loading.set(p?.p ?? 0, p?.label);
    if ((p?.p ?? 0) >= 1) loadingDone();
  });
  ctx.bus.on('fatal', (err) => { loadingDone(); fatal(err); });

  // ---------- bus: net
  const setNet = (st) => {
    gs.net = { ...gs.net, ...st };
    const offline = gs.net.mode === 'offline';
    let text, cls;
    if (offline) { text = 'Local story'; cls = 'is-offline'; }
    else if (gs.net.connected) { const rtt = Math.round(ctx.net?.rtt || 0); text = rtt ? `Online · ${rtt} ms` : 'Online'; cls = ''; }
    else { text = st.replaced ? 'Active elsewhere' : 'Reconnecting'; cls = 'is-down'; }
    minimap.setNet(text, cls);
  };
  setNet({ mode: 'offline', connected: false });
  setInterval(() => { if (gs.net.connected && gs.net.mode !== 'offline') setNet({}); }, 3000);
  ctx.bus.on('net:status', (s) => {
    const was = gs.net.connected;
    setNet(s || {});
    if (!gs.inGame) return;
    if (s?.replaced) {
      const text = 'This hero is active in another tab. Reload to play here.';
      notify.toast(text, 'error'); chat.system(text);
    } else if (was && !gs.net.connected && gs.net.mode !== 'offline') { notify.toast('Connection to the world lost. Finding the way back.', 'error'); chat.system('Connection lost.'); }
    else if (!was && gs.net.connected && gs.net.mode !== 'offline') notify.toast('You are back in the world', 'good');
  });
  let storyFallback = null;
  ctx.bus.on('net:story-fallback', (e) => { storyFallback = e?.msg ? `${e.msg} Playing your own story instead.` : 'No server can be reached. Playing your own story instead.'; });
  ctx.bus.on('net:welcome', (w) => {
    if (!w) return;
    if (w.id != null) gs.selfId = w.id;
    gs.applyYou(w.you); openworld.told();
    setNet({ mode: ctx.net?.mode || gs.net.mode, connected: true });
  });
  ctx.bus.on('net:you', (p) => {
    gs.applyYou(p?.you ?? p); openworld.told(); ui.roads?.refresh(); ui.dungeons?.refresh();
    quests.refresh(); storyObjective.refresh();
    if (!charpanel.win.hidden) charpanel.render();
  });

  const nameOf = (id) => (gs.isSelf(id) ? 'you' : gs.actor(id)?.name || 'something');
  const abName = (id) => ABILITY_BY_ID[id]?.name || (String(id || '').startsWith('basic') ? 'attack' : 'technique');
  const mine = (id) => id == null || gs.selfId == null || gs.isSelf(id);
  ctx.bus.on('net:ev', (p) => {
    const e = p?.e ?? p; if (!e?.type) return;
    try {
      switch (e.type) {
        case 'hit': {
          if (gs.isSelf(e.src)) chat.combat(`Your ${esc(abName(e.ability))} hits ${esc(nameOf(e.dst))} for <span class="dmg">${Math.round(e.amount)}</span>${e.crit ? ' <b>(critical)</b>' : ''}.`);
          else if (gs.isSelf(e.dst)) chat.combat(`${esc(nameOf(e.src))}’s ${esc(abName(e.ability))} hits you for <span class="dmg">${Math.round(e.amount)}</span>.`);
          break;
        }
        case 'heal': if (gs.isSelf(e.dst) || gs.isSelf(e.src)) chat.combat(`${esc(nameOf(e.src))} heal${gs.isSelf(e.src) ? '' : 's'} ${esc(nameOf(e.dst))} for <span class="heal">${Math.round(e.amount)}</span>.`); break;
        case 'status': if (gs.isSelf(e.dst)) hud.addStatus(e.status, e.dur); break;
        case 'death':
          if (gs.isSelf(e.id)) { gs.alive = false; ui.touch?.reset(); hud.hideBanner(); dialogs.showDeath(gs.isSelf(e.killer) ? null : gs.actor(e.killer)?.name ?? e.by, e.wake, e.again); chat.combat('You have fallen.'); }
          else if (gs.isSelf(e.killer)) chat.combat(`You defeated ${esc(nameOf(e.id))}.`);
          break;
        case 'xp': if (mine(e.id)) { if (Number.isFinite(e.total)) gs.xp = e.total; if (Number.isFinite(e.next)) gs.next = e.next; chat.combat(`<span class="xp">+${Math.round(e.amount)} experience</span>`); } break;
        case 'level':
          if (mine(e.id)) { gs.level = e.level; const c = CLASSES[gs.character?.cls]; notify.levelUp(e.level, c ? `+${c.hpPerLevel} health · +${c.mpPerLevel} mana` : undefined); chat.system(`You reached level ${e.level}.`); }
          else chat.system(`${nameOf(e.id)} reached level ${e.level}.`);
          break;
        case 'loot': if (mine(e.id)) { notify.showLoot(e.items || []); ui.sfx('loot'); for (const it of e.items || []) chat.add('loot', `Received <b>${esc(it.name)}</b>${(it.qty ?? 1) > 1 ? ` ×${it.qty}` : ''}.`); } break;
        case 'quest': if (mine(e.id)) { quests.upsert(e.quest); storyObjective.refresh(); } break;
        case 'chat': chat.chat(e); break;
        case 'system': chat.system(e.text); if (gs.inGame && e.text && e.text.length < 90) notify.toast(e.text, 'info'); break;
        case 'discover':
          if (mine(e.id) && e.shrine && !gs.shrines.has(e.shrine)) { gs.shrines.add(e.shrine); const o = OATH_BY_ID[e.shrine]; notify.toast(`Shrine attuned: ${o?.name || e.shrine}`, 'good'); chat.system(`The ${o?.name || ''} shrine is now attuned for fast travel.`); ui.sfx('questDone'); }
          break;
        case 'teleport': if (gs.isSelf(e.id)) { dialogs.hideDeath(); gs.alive = true; gs.lastPos = { x: e.x, y: e.y, z: e.z }; } break;
        case 'npc': if (mine(e.id)) dialogs.npc(e); break;
        default: break;
      }
    } catch (err) { console.warn('[ui] net:ev', e.type, err); }
  });

  // ---------- bus: combat / actors / player
  ctx.bus.on('combat:target', (p) => { const id = p?.id ?? null; if (id !== gs.target) { gs.target = id; hud.targetChanged(); if (id != null) ui.sfx('target'); } });
  ctx.bus.on('combat:hotbar', () => hud.buildHotbar());
  ctx.bus.on('combat:cooldown', (p) => hud.setCooldown(p || {}));
  ctx.bus.on('combat:cast', (p) => {
    if (p?.interrupted) return;
    const slot = Number(p?.slot);
    hud.flash(slot);
    const v = hud.view[slot];
    hud.startCast(slot, Number(p?.castTime ?? v?.castTime ?? 0), p?.name || v?.name);
  });
  ctx.bus.on('combat:floater', (f) => floaters.spawn(f));
  ctx.bus.on('actor:despawn', (p) => { const id = p?.id ?? p; if (id != null && id === gs.target) { gs.target = null; hud.targetChanged(); } });
  ctx.bus.on('player:moved', (p) => { if (p && Number.isFinite(p.x)) gs.lastPos = { x: p.x, y: p.y, z: p.z }; });
  ctx.bus.on('player:region', (p) => {
    const o = typeof p?.oath === 'string' ? OATH_BY_ID[p.oath] : (p?.oath?.id ? OATH_BY_ID[p.oath.id] : null);
    if (!o) return;
    ui._regionFromBus = true;
    if (gs.inGame) hud.setRegion(o); else gs.region = o;
  });

  addEventListener('resize', () => { minimap.resize(); worldmap.onResize(); });

  // ---------- public API
  async function runTitleFlow() {
    await Promise.race([loadingReady, new Promise((r) => setTimeout(r, 60000))]);
    await loading.hide();
    audio?.setScene('title');
    // Everyone kept in this browser, the latest first. A hero who has only played in shared worlds has no save here.
    ui.titleHeroes = () => {
      const kept = (ctx.net?.saves?.heroes() ?? []).filter(validHero), last = loadSavedHero();
      return last && !kept.some((k) => k.name === last.name && k.oath === last.oath && k.cls === last.cls) ? [...kept, last] : kept;
    };
    ui.refreshTitle = () => { if (!title.el.hidden && !gs.inGame) title.setHeroes(ui.titleHeroes()); };
    for (;;) {
      title.show({ heroes: ui.titleHeroes(), offerOnline: ctx.net?.offerOnline, lastWorld: ctx.net?.lastWorld });
      const action = await new Promise((resolve) => { titlePlay = resolve; });
      titlePlay = null;
      const hero = title.hero && { name: title.hero.name, oath: title.hero.oath, cls: title.hero.cls };
      const reuseHero = hero && action !== 'create';
      if (!reuseHero && !creation) {
        // Returning players can enter directly without constructing the picker.
        // Keep the title visible until the next screen is ready.
        const { createCharacterScreen } = await import('./create.js');
        creation = createCharacterScreen(screens, { sfx: ui.sfx, controls: ui.controls, taken: (ch) => ctx.net?.saves?.of(ch).save ?? null });
      }
      await title.hide();
      const ch = reuseHero ? hero : await creation.open();
      if (!reuseHero) await creation.hide();
      if (!ch) continue;
      if (reuseHero) saveCharacter(ch);
      ctx.resumingStory = Boolean(ctx.net?.mode === 'offline' && ctx.net.hasLocalSave?.(ch));
      return ch;
    }
  }

  // A saved story opens on what happened before, with the local world standing still behind it. A few frames run first,
  // so that the camera, the hero and everyone near them stand where they belong in the picture that is held.
  function resumeStory() {
    const card = import('./recap.js');
    let frames = 0;
    const off = ctx.addUpdate?.((dt) => { if (dt > 0) frames++; if (frames >= 3 && !ui.anyWindow()) { off?.(); card.then((m) => { if (gs.alive) m.showRecap(ui); }).catch((err) => failed('recap', err)); } }, 61);
  }

  // connect: records, key bindings, coaching, event markers and the menu hub load apart from the title bundle
  ui.ultimate = import('./ultimate.js').then((m) => m.mount(ui, ctx)).catch((err) => failed('ultimate', err)); // ultimates: charge meter, key, banner and voices
  ui.prowess = import('./prowess.js').then((m) => m.mount(ui, ctx)).catch((err) => failed('prowess', err)); // finisher prompt and style rank
  ui.connect = import('./connect/index.js').then((m) => m.mount(ui)).catch((err) => failed('connect', err));
  // creature-client
  ui.bossbar = import('./bossbar.js').then((m) => m.mount(ui)).catch((err) => failed('bossbar', err));
  ui.companion = import('./companion-voice.js').then((m) => m.mount(ui)).catch((err) => failed('companion', err)); // the road companion's remarks
  ui.ladder = import('./ladder.js').then((m) => m.mount(ui)).catch((err) => failed('ladder', err)); // what each level opens, what comes next, and what this sitting came to
  ui.wars = import('./wars.js').then((m) => m.mount(ui)).catch((err) => failed('wars', err)); // the war grounds: signing up, the match at a glance
  ui.daily = import('./daily.js').then((m) => m.mount(ui)).catch((err) => failed('daily', err)); // the day's board
  ui.spellbook = import('./spellbook/index.js').then((m) => m.mount(ui)).catch((err) => failed('spellbook', err)); // matrix-sync: the Spellbook (N)

  const api = {
    dispose() { ui.roads?.dispose(); ui.dungeons?.dispose(); },
    async chooseCharacter() {
      const p = ctx.params || new URLSearchParams(location.search);
      let ch;
      const po = p.get('oath'), pc = p.get('cls');
      if (po && OATH_BY_ID[po] && (pc === 'ninja' || pc === 'sorcerer')) {
        ch = { name: (p.get('name') || 'Wayfarer').slice(0, 16), oath: po, cls: pc };
      } else {
        ch = await runTitleFlow();
      }
      gs.setCharacter(ch);
      const o = OATH_BY_ID[ch.oath];
      root.style.setProperty('--accent', o.accent); root.style.setProperty('--accent-rgb', rgbTriplet(o.accent));
      loading.setHero(ch); loading.show(`Crossing into ${o.name}`, 0.04);
      return ch;
    },
    async beginArrival() {
      await loading.hide();
      title.el.hidden = true; if (creation) creation.el.hidden = true;
      audio?.setScene('game');
    },
    enterGame() {
      try {
        gs.inGame = true;
        loading.hide(); title.el.hidden = true; if (creation) creation.el.hidden = true;
        hud.setPlayer(); hud.show();
        touch?.show();
        audio?.setScene('game');
        const o = gs.region && ui._regionFromBus ? gs.region : gs.regionHere() || gs.oath();
        // Arrival already names the realm. Keep the first objective in view.
        hud.setRegion(o, { announce: false });
        quests.refresh(); storyObjective.refresh();
        if (ctx.resumingStory) resumeStory();
        if (storyFallback) notify.toast(storyFallback, 'info');
        if (ui.failed.length) notify.toast(`Part of the interface did not load (${ui.failed.map((f) => f.name).join(', ')}). Reload to try again.`, 'error'); // connect
        chat.system(ui.welcomeLine?.() ?? `Welcome to Aetherion, ${gs.character?.name}.`); // connect: names the keys or buttons of this device
        setTimeout(() => { minimap.resize(); minimap.prefetch(); }, 50);
        const idle = window.requestIdleCallback || ((f) => setTimeout(f, 2500));
        if (!touchMode && !ctx.quality?.handheld) idle(() => worldmap.prefetch(), { timeout: 4000 });
      } catch (err) { console.error('[ui] enterGame', err); }
    },
    toast: (text, kind = 'info') => notify.toast(text, kind),
    log: (text) => chat.system(text),
    showDialog: (opts) => dialogs.showDialog(opts),
    // extras (debug / other modules)
    loadScreens: () => Promise.all([
      loadRoads(), loadDungeons(),
      openworld.load((id, s) => { windows[id] = { win: s.win, onOpen: s.onOpen }; winLayer.append(s.win); }),
    ]),
    openWindow: ui.openWindow, closeWindow, state: gs, audio, controls: ui.controls,
  };
  window.__aetherionUI = api;
  return api;
}
