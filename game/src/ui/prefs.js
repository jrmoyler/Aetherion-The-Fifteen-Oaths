// Persistent player preferences (volumes, controls, display). Quality tier lives in core/quality.js.
const KEY = 'aetherion.settings';
const CHAR_KEY = 'aetherion.character';

export const DEFAULTS = {
  master: 0.8, music: 0.55, sfx: 0.8, ambience: 0.7,
  cameraFov: 0, cameraShake: 0.65, motionBlur: 0.5, focusBlur: 0.6, cameraLead: true,
  sensitivity: 1, invertY: false, showFps: false, reduceMotion: false, minimapRotate: false,
  // Settings added with the Play and Accessibility sections (ui/connect/settingsExtra.js)
  palette: 'standard', textSize: 1, toastTime: 1, sprintToggle: false, flash: 1, coach: true, devOverlay: false, menuBar: false, oathLook: true,
  board: true, // the day's board (ui/daily.js)
  remarks: 'on', remarkVoice: true, // the road companion (ui/companion-voice.js): on, rare or off; with or without his murmur
};

let cur = { ...DEFAULTS };
try { cur = { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) || '{}') || {}) }; } catch { /* private mode */ }
const subs = new Set();

export const prefs = {
  get: (k) => cur[k],
  all: () => ({ ...cur }),
  set(k, v) {
    cur[k] = v;
    try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch { /* ignore */ }
    for (const fn of subs) { try { fn(k, v, cur); } catch (e) { console.warn(e); } }
  },
  subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
};

export function loadCharacter() {
  try { const c = JSON.parse(localStorage.getItem(CHAR_KEY) || 'null'); if (c && c.oath && c.cls) return c; } catch { /* ignore */ }
  return null;
}
export function saveCharacter(c) { try { localStorage.setItem(CHAR_KEY, JSON.stringify(c)); } catch { /* ignore */ } }
/** Forget the hero played last, if it is this one. */
export function forgetCharacter(c) {
  const last = loadCharacter();
  if (last && last.name === c.name && last.oath === c.oath && last.cls === c.cls) try { localStorage.removeItem(CHAR_KEY); } catch { /* ignore */ }
}
