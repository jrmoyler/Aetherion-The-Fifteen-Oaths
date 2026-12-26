// The key list in Settings, made rebindable: click a key, press the new one. A key already in use asks before it
// takes over; Escape cancels; Backspace or Delete clears. Changes are stored at once (keybinds.js).
import { h } from '../dom.js';
import { SLOTS, LOCKED, actionLabel, groups, keyLabel, unbound } from './keybinds.js';

export function createKeybindsPanel(ui, keybinds, host) {
  const list = h('div', { class: 'cn-binds' });
  const msg = h('div', { class: 'cn-bind-msg', role: 'status', 'aria-live': 'polite' });
  const reset = h('button', { class: 'ae-btn ae-btn--sm', type: 'button' }, 'Reset keys to defaults');
  const pad = h('p', { class: 'cn-padkeys' });
  let listening = null; // {action, slot, button}

  function stop(text = '') {
    if (!listening) return;
    listening.button.classList.remove('is-listening');
    listening = null; ui.keyCapture = false;
    removeEventListener('keydown', onKey, true);
    draw(); if (text !== null) say(text);
  }
  function say(text, action) { msg.replaceChildren(text ?? ''); if (action) msg.append(action); }
  function onKey(e) {
    if (!listening) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return;
    const { action, slot } = listening;
    if (e.code === 'Escape') return stop('Unchanged.');
    if (e.code === 'Backspace' || e.code === 'Delete') { keybinds.clear(action, slot); return stop(`${actionLabel(action)}: key cleared.`); }
    const r = keybinds.assign(action, slot, e.code);
    if (r.ok) return stop(`${actionLabel(action)} is now ${keyLabel(e.code)}.`);
    if (r.reason === 'reserved') { say(`${keyLabel(e.code) || 'That key'} is kept for the browser or the Menu. Press another, or Esc to cancel.`); return; }
    if (r.reason === 'conflict') {
      const code = e.code, taker = h('button', { class: 'ae-btn ae-btn--sm', type: 'button' }, `Use it for ${actionLabel(action)}`);
      taker.onclick = () => { keybinds.assign(action, slot, code, { replace: true }); const left = r.with.filter((a) => !keybinds.table[a].length); draw(); say(left.length ? `${keyLabel(code)} moved. ${left.map(actionLabel).join(', ')} now ${left.length > 1 ? 'have' : 'has'} no key.` : `${keyLabel(code)} moved to ${actionLabel(action)}.`); };
      stop(null);
      say(`${keyLabel(code)} already does “${r.with.map(actionLabel).join(', ')}”.`, taker);
    }
  }
  function listen(action, slot, button) {
    if (listening) stop(null);
    listening = { action, slot, button }; ui.keyCapture = true;
    button.classList.add('is-listening'); button.textContent = 'Press a key…';
    say('Press the new key. Esc cancels, Backspace clears.');
    addEventListener('keydown', onKey, true);
  }
  function draw() {
    const nodes = [];
    for (const [title, actions] of groups(keybinds.table)) {
      nodes.push(h('h4', null, title));
      for (const action of actions) {
        const codes = keybinds.table[action], locked = LOCKED.has(action);
        const row = h('div', { class: `cn-bind${codes.length ? '' : ' is-unbound'}` }, h('span', null, actionLabel(action)));
        for (let slot = 0; slot < SLOTS; slot++) {
          const code = codes[slot];
          const b = h('button', { type: 'button', class: code ? null : 'is-empty', disabled: locked || slot > codes.length, 'aria-label': `${actionLabel(action)}, ${slot ? 'second' : 'first'} key: ${code ? keyLabel(code) : 'none'}. Press to change.` }, code ? keyLabel(code) : slot ? 'add' : 'unbound');
          b.onclick = () => { ui.sfx('click'); listen(action, slot, b); };
          row.append(b);
        }
        nodes.push(row);
      }
    }
    list.replaceChildren(...nodes);
    const none = unbound(keybinds.table);
    reset.disabled = !keybinds.customised;
    if (none.length && !msg.textContent) say(`No key for: ${none.map(actionLabel).join(', ')}.`);
    const b = ui.ctx.input?.padBindings ?? {}, name = (x) => (x ? x.replace('+', ' + ') : 'unbound');
    pad.textContent = `Controller: draught ${name(b.potion)}, ether ${name(b.ether)}, face the objective ${name(b.guide)}. Start opens this Menu, where every window is listed.`;
  }
  reset.onclick = () => { ui.sfx('click'); keybinds.reset(); draw(); say('Keys are back to their defaults.'); };
  keybinds.onChange(() => { if (!listening) draw(); });
  ui.ctx.bus.on('ui:pause', (p) => { if (listening && p?.reason !== 'settings') stop(null); });
  host.replaceWith(h('div', { class: 'ae-keys cn-keys', style: { display: 'block' } }, h('p', { class: 'ae-note' }, 'Select a key to change it. Each action has a main key and an alternate; the mouse and the Menu key are fixed.'), list, msg, h('div', { class: 'cn-bind-foot' }, pad, reset)));
  draw();
  return { draw, stop };
}
