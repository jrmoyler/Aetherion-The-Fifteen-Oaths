// Settings window: quality tier (core/quality.js saveQuality + reload), audio volumes,
// mouse sensitivity, invert Y, show FPS, reduced motion, minimap rotation, key reference.
// In the world it is also the Menu: its first row opens every other window, so each one can be reached with
// nothing but this window (Esc, the pad's Start, the touch Menu button). ui/connect adds Play, Accessibility
// and key rebinding through the returned { body, sec, row, slider, toggle, keys }.
import { h, setForcedReducedMotion } from './dom.js';
import { ICONS } from './icons.js';
import { prefs } from './prefs.js';
import { saveQuality, TIERS } from '../core/quality.js';

export function createSettings(ui) {
  const { ctx } = ui;
  const close = h('button', { class: 'ae-x', type: 'button', 'aria-label': 'Close settings', html: ICONS.close });
  const resume = h('button', { class: 'ae-btn ae-btn--primary', type: 'button' }, 'Return to world');
  resume.onclick = () => ui.closeWindow('settings');
  const pauseStatus = h('p', { class: 'ae-note ae-pause-status', role: 'status' });
  const returnBar = h('div', { class: 'ae-settings__return', hidden: true }, pauseStatus, resume);
  // [window, label, binding action]; a window that failed to load is left out
  const HUB = [['journal', 'Journal', 'quest'], ['map', 'World map', 'map'], ['character', 'Character', 'inventory'], ['mastery', 'Oath Mastery', 'mastery'], ['records', 'Records', 'records'],
    ['covenant', 'Covenant', 'covenant'], ['wilds', 'Craft', 'wilds'], ['camp', 'Camp', 'camp'], ['world', 'Shared world', null]];
  const hub = h('nav', { class: 'ae-menu-hub', 'aria-label': 'Windows', hidden: true });
  const keyOf = (action) => { const code = ctx.input?.BINDINGS?.[action]?.[0] ?? ''; return code.replace(/^(Key|Digit)/, ''); };
  function drawHub() {
    hub.hidden = !ui.gs.inGame;
    if (hub.hidden) return;
    // The first window is where a controller's focus starts: "Return to world" sits to the right, and a press of
    // down from there passes under the whole row (ui/gamepad.js prefers what lies straight below).
    hub.replaceChildren(...HUB.filter(([id]) => ui.hasWindow?.(id) && (id !== 'world' || ui.root.classList.contains('has-world'))).map(([id, label, action], i) => {
      const b = h('button', { type: 'button', class: 'ae-btn ae-btn--sm', 'data-action': action, 'data-nav-default': i ? null : '' }, h('span', null, label), action && !ui.touchMode && keyOf(action) ? h('kbd', null, keyOf(action)) : null);
      b.onclick = () => { ui.sfx('click'); ui.openWindow(id); };
      return b;
    }));
  }
  const body = h('div', { class: 'ae-settings__body ae-scroll', style: { flex: 1, minHeight: 0 } });
  const win = h('div', { class: 'ae-window ae-settings ae-panel', hidden: true, role: 'dialog', 'aria-label': 'Settings' },
    h('div', { class: 'ae-titlebar' }, h('span', { class: 'ae-tab-num' }, 'III'), h('h2', null, 'Settings'), h('span', { class: 'ae-tb-sub' }, 'Saved automatically'), close), returnBar, hub, body);
  close.addEventListener('click', () => { ui.sfx('close'); ui.closeWindow('settings'); });

  const sec = (n, title, ...rows) => h('section', { class: 'ae-set-sec' }, h('h3', null, h('b', null, n), title), ...rows);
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
      apply.hidden = chosen === current; ui.sfx('click');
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
    sec('01', 'Display',
      row('Graphics quality', seg, h('span')),
      h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' } }, h('span', { class: 'ae-note' }, 'Changing quality reloads the page.'), apply),
      toggle('showFps', 'Show frame rate', (v) => ui.hud?.showFps(v)),
      field,
      toggle('reduceMotion', 'Reduce motion', (v) => setForcedReducedMotion(v)),
      toggle('minimapRotate', 'Rotate minimap')),
    sec('02', 'Audio',
      slider('master', 'Master volume', 0, 1, 0.01, pct), slider('music', 'Music', 0, 1, 0.01, pct),
      slider('sfx', 'Effects', 0, 1, 0.01, pct), slider('ambience', 'Ambience', 0, 1, 0.01, pct),
      h('button', { type: 'button', class: 'ae-btn ae-btn--sm', onclick: () => ui.audio?.previewWarning?.() }, 'Preview dodge warning')),
    sec('03', 'Controls',
      slider('sensitivity', 'Look sensitivity', 0.2, 3, 0.05, (v) => `${v.toFixed(2)}×`),
      toggle('invertY', 'Invert vertical look')),
    sec('04', 'Camera',
      slider('cameraFov', 'Lens / field of view', 39, 80, 1, (v) => v < 40 ? '35 mm' : `${v}°`),
      slider('cameraShake', 'Impact shake', 0, 1, 0.05, pct),
      toggle('cameraLead', 'Look ahead while moving')),
    sec('05', 'Key reference', keyList),
  );

  const api = { win, body, sec, row, slider, toggle, keys: keyList, drawHub, extra: [], onOpen() {
    drawHub(); for (const fn of api.extra) { try { fn(); } catch (e) { console.warn('[ui] settings', e); } }
    const stats = ctx.engine?.fieldStats?.();
    field.hidden = !stats;
    if (stats) field.textContent = `Last ${stats.seconds.toFixed(1)} s of play · ${stats.fps.toFixed(1)} fps · ${ctx.engine.getRenderWidth()} × ${ctx.engine.getRenderHeight()} · 95% of frames within ${Math.ceil(stats.p95)} ms · ${stats.stalls} at 50 ms or longer`;
    returnBar.hidden = !ui.gs.inGame;
    pauseStatus.textContent = ctx.net?.mode === 'online' ? 'Shared world · it carries on while this menu is open.' : (ctx.net?.paused ? 'Realm paused · take your time.' : 'Controls suspended · return to continue your journey.');
  } };
  ui.settings = api;
  return api;
}
