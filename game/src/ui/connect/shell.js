// The shell around the game: a performance overlay, a word when graphics come back after a context loss, and a
// one-time note on how this device plays.
import { h } from '../dom.js';
import { prefs } from '../prefs.js';

const HINT_KEY = 'aetherion.deviceHint.v1';

export function createShell(ui, { device, controlName }) {
  const { ctx, gs } = ui;

  // ---- performance overlay: frame time as the browser delivers it, what is drawn, what failed to load
  const dev = h('div', { class: 'cn-dev', hidden: true, 'aria-hidden': 'true' });
  ui.root.append(dev);
  const frames = new Float32Array(120); let at = 0, filled = 0, last = 0, raf = 0;
  function sample(now) {
    if (last) { frames[at] = now - last; at = (at + 1) % frames.length; filled = Math.min(frames.length, filled + 1); }
    last = now; raf = requestAnimationFrame(sample);
  }
  function paint() {
    if (dev.hidden) return;
    const list = Array.from(frames.subarray(0, filled)).sort((a, b) => a - b), mean = list.reduce((s, v) => s + v, 0) / (list.length || 1);
    const p95 = list[Math.min(list.length - 1, Math.floor(list.length * 0.95))] ?? 0, info = ctx.renderer?.info;
    let ents = 0; gs.forEachEntity(() => { ents++; });
    const lines = [
      `${mean ? (1000 / mean).toFixed(0) : '–'} fps   ${mean.toFixed(1)} ms   95% ${p95.toFixed(1)} ms`,
      info ? `draws ${info.render.calls}   tris ${(info.render.triangles / 1000).toFixed(0)}k   tex ${info.memory.textures}   geo ${info.memory.geometries}` : null,
      `quality ${ctx.quality?.name ?? '?'}   ${ctx.engine?.getRenderWidth?.() ?? '?'}×${ctx.engine?.getRenderHeight?.() ?? '?'}   entities ${ents}`,
      `${ctx.net?.mode ?? 'offline'}${ctx.net?.mode === 'online' ? `   rtt ${Math.round(ctx.net?.rtt || 0)} ms` : ''}${ctx.net?.paused ? '   paused' : ''}`,
    ].filter(Boolean);
    dev.replaceChildren(lines.join('\n'));
    if (ui.failed.length) dev.append(h('div', { class: 'bad' }, `not loaded: ${ui.failed.map((f) => `${f.name} (${f.error})`).join(', ')}`));
  }
  function show(on) {
    dev.hidden = !on;
    cancelAnimationFrame(raf); raf = 0; last = 0;
    if (on) { raf = requestAnimationFrame(sample); paint(); }
  }
  setInterval(paint, 500);
  show(!!prefs.get('devOverlay') || ctx.params?.get?.('dev') === '1');
  prefs.subscribe((k, v) => { if (k === 'devOverlay') show(!!v); });
  addEventListener('keydown', (e) => { if (e.code === 'F3' && !e.repeat) { e.preventDefault(); prefs.set('devOverlay', !prefs.get('devOverlay')); } });
  ui.on('failed', (name) => { if (gs.inGame) ui.toast(`Part of the interface did not load (${name}). Reload to try again.`, 'error'); paint(); });

  // ---- graphics context
  let lost = false;
  ctx.bus.on('render:lost', () => { lost = true; });
  ctx.bus.on('render:restored', () => { if (lost && gs.inGame) ui.toast('Graphics are back. If anything looks wrong, reload from the Menu.', 'good'); lost = false; });

  // ---- how this device plays, once per kind of device
  const told = (() => { try { return new Set(JSON.parse(localStorage.getItem(HINT_KEY) || '[]')); } catch { return new Set(); } })();
  const note = h('div', { class: 'cn-device', hidden: true, role: 'status' });
  ui.hud.el.append(note);
  let hideAt = 0;
  const TEXT = {
    kbm: () => `Click the view to look around with the mouse. ${['forward', 'left', 'back', 'right'].map(controlName).join(' ')} move, ${controlName('slot0')} attacks, ${controlName('menu') ?? 'Esc'} frees the cursor and opens the Menu, where every window and key is listed.`,
    pad: () => 'Controller ready. Left stick moves, right stick looks, the face and shoulder buttons fight. Start opens the Menu, where every window is listed and buttons can be changed.',
    touch: () => 'Left thumb moves, drag anywhere on the right to look, and the buttons on the right fight. Menu (top) lists every window. Landscape gives the most room.',
  };
  function tell(kind) {
    if (told.has(kind) || !gs.inGame) return;
    told.add(kind); try { localStorage.setItem(HINT_KEY, JSON.stringify([...told])); } catch { /* private browsing */ }
    const ok = h('button', { class: 'ae-btn ae-btn--sm', type: 'button' }, 'Understood');
    ok.onclick = () => { note.hidden = true; };
    note.replaceChildren(h('div', null, TEXT[kind]()), ok);
    note.hidden = false; hideAt = performance.now() + 16000;
  }
  setInterval(() => {
    if (!note.hidden && (performance.now() > hideAt || ui.anyWindow())) note.hidden = true;
    if (gs.inGame && !ctx.cinematicActive && note.hidden) tell(device());
  }, 1000);
  return { show, paint, tell };
}
