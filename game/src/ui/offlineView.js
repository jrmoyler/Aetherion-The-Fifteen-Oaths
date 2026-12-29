// "Offline" in the settings: how much of the game is on this device, and the button that brings the rest.
const MB = (bytes) => bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.round(bytes / 1e6)} MB`;

const UNSEEN = 'What you have visited plays without a connection. Connect to the internet once more to see how much of the game is on this device.';

/** The words for a state of core/offlineFill.js. */
export function offlineWords(s, { wanted = false, online = true } = {}) {
  const part = s.size ? Math.min(1, s.heldSize / s.size) : 0, left = Math.max(0, s.size - s.heldSize);
  if (s.complete) return { part: 1, button: null, text: `The whole game is on this device (${MB(s.size)}). It plays without a connection, at the same quality.` };
  if (wanted && s.active) return { part, button: 'Pause', text: `Downloading: ${MB(s.heldSize)} of ${MB(s.size)}. You can keep playing.` };
  if (s.short) return { part, button: 'Try again', text: `This device has room for ${MB(s.heldSize)} of ${MB(s.size)}. Free ${MB(s.short)} and try again. What is here plays without a connection.` };
  if (!online) return { part, button: null, text: `${MB(s.heldSize)} of ${MB(s.size)} is on this device. Connect to the internet to download the rest.` };
  return { part, button: s.heldSize > s.size * .02 ? 'Download the rest' : 'Download the whole game', text: `${MB(s.heldSize)} of ${MB(s.size)} is on this device. Download the other ${MB(left)} to play every realm without a connection. Best done on Wi-Fi.` };
}

export function offlineSection(offline, { h, sfx = () => {} }) {
  if (!offline?.survey) return null;
  const text = h('p', { class: 'ae-note', role: 'status' }, 'Looking at what is on this device'), fill = h('div', { class: 'ae-progress__fill' });
  const bar = h('div', { class: 'ae-progress', role: 'progressbar', 'aria-label': 'Share of the game on this device', 'aria-valuemin': 0, 'aria-valuemax': 100 }, fill);
  const button = h('button', { class: 'ae-btn ae-btn--sm', type: 'button', hidden: true });
  let wanted = false;
  function draw() {
    if (!offline.available) { text.textContent = 'This browser has not set up its offline copy yet. Open the game once more over a secure (https) address, outside a private window.'; bar.hidden = button.hidden = true; return; }
    const s = offline.state; if (!s.size) return;
    const w = offlineWords(s, { wanted, online: globalThis.navigator?.onLine !== false }), next = w.button ?? '';
    if (text.textContent !== w.text) text.textContent = w.text; bar.hidden = false; fill.style.transform = `scaleX(${w.part})`; bar.setAttribute('aria-valuenow', Math.floor(w.part * 100));
    button.hidden = !next; if (button.textContent !== next) button.textContent = next;
  }
  button.onclick = () => {
    sfx(); if (wanted && offline.state.active) { wanted = false; offline.pause(); draw(); return; }
    wanted = true; offline.download().catch(() => {}).finally(() => { wanted = false; draw(); }); draw();
  };
  let due = 0; offline.onChange(() => { if (due) return; due = setTimeout(() => { due = 0; draw(); }, 250); });
  return { rows: [text, bar, button], refresh() { draw(); if (offline.available) offline.survey().then((s) => { if (s || offline.state.size) draw(); else { text.textContent = UNSEEN; bar.hidden = button.hidden = true; } }).catch(() => {}); } };
}
