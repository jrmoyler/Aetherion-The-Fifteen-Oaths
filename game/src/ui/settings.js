// The Menu (Esc, the pad's Start, the touch Menu button) and the settings behind it.
// In the world it opens on one short page: return to the world first, then every other window, then the settings by
// subject. A subject opens as its own page with the others as tabs, so nothing sits at the end of a long scroll. From
// the title screen only the settings are shown. ui/connect adds Play, Accessibility and key rebinding, ui/gamepad adds
// Controller, each as a section in `body`; every section in there becomes a tab by its heading.
import { h, setForcedReducedMotion } from './dom.js';
import { ICONS } from './icons.js';
import { kilnIcon } from './painted-icons.js';
import { prefs } from './prefs.js';
import { saveQuality, TIERS } from '../core/quality.js';
import { offlineSection } from './offlineView.js';

export function createSettings(ui) {
  const { ctx } = ui;
  const close = h('button', { class: 'ae-x', type: 'button', 'aria-label': 'Close settings', html: ICONS.close });
  const resume = h('button', { class: 'ae-btn ae-btn--primary', type: 'button', 'data-nav-default': '' }, 'Return to world');
  resume.onclick = () => ui.closeWindow('settings');
  const pauseStatus = h('p', { class: 'ae-note ae-pause-status', role: 'status' });
  const returnBar = h('div', { class: 'ae-settings__return', hidden: true }, resume, pauseStatus);
  // [window, label, what it is for, binding action]; a window that failed to load is left out
  const HUB = [['journal', 'Journal', 'Your chapter and its next step', 'quest'], ['map', 'World map', 'Travel, shrines and roads', 'map'], ['character', 'Character', 'Equipment, bag and techniques', 'inventory'],
    ['spellbook', 'Spellbook', 'Every technique you can learn', 'spellbook'], ['mastery', 'Oath Mastery', 'Spend Weave Shards', 'mastery'], ['covenant', 'Covenant', 'Your company and shared work', 'covenant'],
    ['wilds', 'Craft', 'Turn what you gather into gear', 'wilds'], ['camp', 'Camp', 'Rest, store and build', 'camp'], ['path', 'Path', 'Who you have become', 'path'], ['beasts', 'Beasts', 'Animals you know, mounts and shapes', 'beasts'],
    ['ladder', 'The road ahead', 'What each level opens', null], ['wars', 'War grounds', 'Sieges and field wars, by choice', null], ['records', 'Records', 'Best times, streaks and feats', 'records'], ['board', 'Board', 'Today’s gift, three tasks, the week', null], ['world', 'Shared world', 'Who is here, party and trade', null]];
  const sat = h('p', { class: 'ae-sitting', hidden: true });
  const hub = h('nav', { class: 'ae-menu-hub', 'aria-label': 'Windows', hidden: true });
  const keyOf = (action) => { const code = ctx.input?.BINDINGS?.[action]?.[0] ?? ''; return code.replace(/^(Key|Digit)/, '').replace('Comma', ','); };
  function drawHub() {
    if (!ui.gs.inGame) return;
    const line = ui.sitting?.line(); sat.hidden = !line; sat.textContent = line ? `This sitting, ${line.replace(/^./, (c) => c.toLowerCase())}` : '';
    hub.replaceChildren(...HUB.filter(([id]) => ui.hasWindow?.(id) && (id !== 'board' || prefs.get('board') !== false) && (id !== 'world' || ui.root.classList.contains('has-world'))).map(([id, label, what, action]) => {
      const mark = h('span', { class: 'ae-hub__mark', 'aria-hidden': 'true', html: kilnIcon('hud/' + ({ world: 'party', board: 'quest', path: 'walk', beasts: 'journal', ladder: 'guide', wars: 'combat' }[id] ?? id)) });
      const b = h('button', { type: 'button', class: 'ae-hub', 'data-action': action }, h('span', { class: 'n' }, mark, label), h('small', null, what), action && !ui.touchMode && keyOf(action) ? h('kbd', null, keyOf(action)) : null);
      if (action && ctx.input?.padBindings?.[action]) ui.gamepad?.injectSlot?.(b, action);
      b.onclick = () => { ui.sfx('click'); ui.openWindow(id); };
      return b;
    }));
  }
  const body = h('div', { class: 'ae-settings__body ae-scroll', style: { flex: 1, minHeight: 0 } });
  const title = h('h2', null, 'Settings'), saved = h('span', { class: 'ae-tb-sub' }, 'Saved automatically');
  const back = h('button', { class: 'ae-btn ae-btn--sm ae-settings__back', type: 'button', hidden: true }, 'Back to menu');
  const tabs = h('nav', { class: 'ae-settings__tabs', 'aria-label': 'Settings' });
  const tabsHead = h('h3', { class: 'ae-settings__head' }, 'Settings');
  const win = h('div', { class: 'ae-window ae-settings ae-panel', hidden: true, role: 'dialog', 'aria-label': 'Settings' },
    h('div', { class: 'ae-titlebar' }, back, title, saved, close), returnBar, sat, hub, tabsHead, tabs, body);
  close.addEventListener('click', () => { ui.sfx('close'); ui.closeWindow('settings'); });

  // ---- pages
  const ORDER = ['Play', 'Display', 'Audio', 'Controls', 'Controller', 'Accessibility', 'Offline', 'Heroes'];
  let page = null; // null: the menu itself; otherwise the heading of the open section
  const sections = () => [...body.querySelectorAll(':scope > .ae-set-sec')].map((el) => [el.dataset.name ??= el.querySelector('h3')?.lastChild?.textContent ?? '', el])
    .sort(([a], [b]) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99));
  function show(next, focus = false) {
    const list = sections(), inGame = !!ui.gs.inGame;
    page = next && list.some(([name]) => name === next) ? next : inGame ? null : list[0]?.[0] ?? null;
    win.classList.toggle('is-menu', page === null);
    title.textContent = page === null ? 'Menu' : 'Settings'; win.setAttribute('aria-label', title.textContent); close.setAttribute('aria-label', `Close ${title.textContent.toLowerCase()}`);
    saved.hidden = page === null; back.hidden = page === null || !inGame;
    returnBar.hidden = hub.hidden = tabsHead.hidden = page !== null; body.hidden = page === null;
    for (const [name, el] of list) el.hidden = name !== page;
    tabs.replaceChildren(...list.map(([name]) => { const b = h('button', { type: 'button', class: 'ae-settings__tab', 'aria-current': name === page ? 'page' : null }, name); b.onclick = () => { ui.sfx('click'); show(name, true); }; return b; }));
    body.scrollTop = 0;
    if (focus) (page === null ? resume : tabs.querySelector('[aria-current]'))?.focus({ preventScroll: true });
  }
  back.onclick = () => { ui.sfx('click'); show(null, true); };

  const sec = (title, ...rows) => h('section', { class: 'ae-set-sec', 'data-name': title }, h('h3', null, title), ...rows);
  const row = (label, control, value) => h('div', { class: 'ae-set-row' }, h('label', null, label), control, value || h('span'));

  function slider(key, label, min, max, step, fmt) {
    const v = h('span', { class: 'v ae-num' });
    const r = h('input', { class: 'ae-range', type: 'range', min, max, step, value: prefs.get(key), 'aria-label': label });
    const paint = () => { const p = ((r.value - min) / (max - min)) * 100; r.style.setProperty('--p', `${p}%`); v.textContent = fmt(Number(r.value)); };
    r.addEventListener('input', () => { prefs.set(key, Number(r.value)); paint(); });
    r.addEventListener('change', () => ui.sfx('click'));
    r.addEventListener('keydown', (e) => e.stopPropagation());
    paint();
    return row(label, r, v);
  }
  function toggle(key, label, onChange) {
    const b = h('button', { class: 'ae-toggle', type: 'button', role: 'switch', 'aria-checked': prefs.get(key) ? 'true' : 'false', 'aria-label': label });
    b.addEventListener('click', () => { const nv = !prefs.get(key); prefs.set(key, nv); b.setAttribute('aria-checked', nv ? 'true' : 'false'); ui.sfx('click'); onChange?.(nv); });
    prefs.subscribe((k, v) => { if (k === key) b.setAttribute('aria-checked', v ? 'true' : 'false'); }); // the same switch may stand elsewhere too
    return row(label, b);
  }

  // quality
  const field = h('p', { class: 'ae-note', hidden: true });
  const current = ctx.quality?.name || 'medium';
  let chosen = current;
  const apply = h('button', { class: 'ae-btn ae-btn--sm', type: 'button', hidden: true }, 'Apply & reload');
  const seg = h('div', { class: 'ae-seg', role: 'group', 'aria-label': 'Graphics quality' }, Object.keys(TIERS).map((k) => {
    const b = h('button', { type: 'button', 'aria-pressed': k === current ? 'true' : 'false' }, k);
    b.addEventListener('click', () => {
      chosen = k; seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
      apply.hidden = chosen === current && !ctx.quality?.spared; ui.sfx('click');
    });
    return b;
  }));
  apply.addEventListener('click', () => {
    saveQuality(chosen);
    const url = new URL(location.href); url.searchParams.delete('q');
    location.replace(url.toString());
  });
  const pct = (v) => `${Math.round(v * 100)}`;
  // Every action in the binding table, so nothing that has a key is missing from the list. ui/connect replaces
  // this with the same list made rebindable.
  const NAMES = { forward: 'Move forward', back: 'Move back', left: 'Move left', right: 'Move right', slot0: 'Basic attack', slot1: 'Technique II', slot2: 'Technique III', slot3: 'Technique IV', slot4: 'Technique V', slot5: 'Signature technique', ult: 'Oath Ultimate',
    potion: 'Restorative Draught', ether: 'Focus Ether', target: 'Cycle target', inventory: 'Character & bag', quest: 'Journal', guide: 'Face the objective', wilds: 'Craft', walkToggle: 'Walk / run', jump: 'Jump (again in the air: glide)', mount: 'Mount', swap: 'Swap weapon', mastery: 'Oath Mastery', menu: 'Menu / release cursor' };
  const keyList = h('div', { class: 'ae-keys' });
  const drawKeys = () => keyList.replaceChildren(...Object.entries(ctx.input?.BINDINGS ?? {}).map(([a, codes]) =>
    h('div', null, h('span', null, NAMES[a] ?? a.replace(/^./, (c) => c.toUpperCase())), h('kbd', null, codes.map((c) => c.replace(/^(Key|Digit)/, '')).join(' / ') || 'unbound'))));
  drawKeys();

  body.append(
    sec('Display',
      row('Graphics quality', seg, h('span')),
      h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' } }, h('span', { class: 'ae-note' }, 'Changing quality reloads the page.'), apply),
      toggle('showFps', 'Show frame rate', (v) => ui.hud?.showFps(v)),
      field,
      toggle('reduceMotion', 'Reduce motion', (v) => setForcedReducedMotion(v)),
      // Drawn on High and Ultra only (three/motionBlur.js); reduced motion switches it off whatever this says.
      ...(['high', 'ultra'].includes(ctx.quality?.name) ? [slider('motionBlur', 'Motion blur', 0, 1, 0.05, pct), slider('focusBlur', 'Soft distance', 0, 1, 0.05, pct)] : []),
      toggle('minimapRotate', 'Rotate minimap'),
      ...(ui.touchMode ? [] : [toggle('menuBar', 'Always show the menu buttons')])),
    sec('Audio',
      slider('master', 'Master volume', 0, 1, 0.01, pct), slider('music', 'Music', 0, 1, 0.01, pct),
      slider('sfx', 'Effects', 0, 1, 0.01, pct), slider('ambience', 'Ambience', 0, 1, 0.01, pct),
      h('button', { type: 'button', class: 'ae-btn ae-btn--sm', onclick: () => ui.audio?.previewWarning?.() }, 'Preview dodge warning')),
    sec('Controls',
      slider('sensitivity', 'Look sensitivity', 0.2, 3, 0.05, (v) => `${v.toFixed(2)}×`),
      toggle('invertY', 'Invert vertical look'),
      slider('cameraFov', 'Lens / field of view', 39, 80, 1, (v) => v < 40 ? 'Auto' : `${v}°`),
      slider('cameraShake', 'Impact shake', 0, 1, 0.05, pct),
      toggle('cameraLead', 'Look ahead while moving'),
      h('h4', { class: 'ae-set-sub' }, 'Keys'), keyList),
  );

  const offline = offlineSection(ctx.offline, { h, sfx: () => ui.sfx('click') });
  if (offline) body.append(sec('Offline', ...offline.rows));

  const api = { win, body, sec, row, slider, toggle, keys: keyList, drawHub, show, extra: offline ? [offline.refresh] : [], onOpen() {
    drawHub(); show(null); for (const fn of api.extra) { try { fn(); } catch (e) { console.warn('[ui] settings', e); } }
    const stats = ctx.engine?.fieldStats?.();
    field.hidden = !stats;
    if (stats) field.textContent = `Last ${stats.seconds.toFixed(1)} s of play · ${stats.fps.toFixed(1)} fps · ${ctx.engine.getRenderWidth()} × ${ctx.engine.getRenderHeight()} · 95% of frames within ${Math.ceil(stats.p95)} ms · ${stats.stalls} at 50 ms or longer`;
    pauseStatus.textContent = ctx.net?.mode === 'online' ? 'Shared world · it carries on while this menu is open.' : (ctx.net?.paused ? 'Realm paused · take your time.' : 'Controls suspended · return to continue your journey.');
  } };
  ui.settings = api;
  return api;
}
