// First-time words for life in the open world. Each is said once, at the moment it is first useful, one at a time.
// Pure: what to say is decided here; when it is shown and kept is decided by index.js.
export const HINTS_KEY = 'aetherion.openWorldHints.v1';
const key = (device, kbm, pad, touch) => (device === 'gamepad' ? pad : device === 'touch' ? touch : `press ${kbm}`);

/** Most urgent first. s: {device, near, materials, kits, camps, night, abroad, trainer, suspicion, fireNear, foreign} */
export const HINTS = [
  { id: 'trainer', when: (s) => s.trainer, title: 'Another clan\'s teacher', text: () => 'A Trainer here will teach a stranger who has earned some standing. Your own clan will hear of it, so go gently.' },
  { id: 'foreign', when: (s) => s.foreign > 0, title: 'A borrowed technique', text: (d) => `Set it among your own: ${key(d, 'I', 'open Character', 'tap Gear')}, then Oath techniques.` },
  { id: 'suspicion', when: (s) => s.suspicion >= 10, title: 'Your clan is asking', text: (d) => `To see what they think of you and how to mend it, ${key(d, 'O', 'hold LT and press D-pad up', 'tap Realms')}.` },
  { id: 'night', when: (s) => s.night && s.abroad && !s.camps, title: 'The light is going', text: () => 'A camp gives you a fire, a bed and a place to wake. Sleep there and the morning comes to you.' },
  { id: 'hide', when: (s) => s.materials.hide > 0, title: 'A fresh hide', text: () => 'It cures into Leather on a drying rack, and Leather becomes gear at a workbench. Both stand beside a camp.' },
  { id: 'kit', when: (s) => s.kits > 0 && !s.camps, title: 'You carry a Camp Kit', text: (d) => `Find level ground away from the sanctuaries, then ${key(d, 'H', 'hold LT and press D-pad right', 'tap Realms, then Camp')} to pitch it.` },
  { id: 'craft', when: (s) => !s.kits && !s.camps && s.materials.timber >= 4 && s.materials.fibre >= 4, title: 'Enough for a camp', text: (d) => `Four Timber and four Fibre make a Camp Kit: ${key(d, 'L', 'hold LT and press D-pad left', 'tap Realms, then Craft')}.` },
  { id: 'carcass', when: (s) => s.near === 'carcass', title: 'Waste nothing', text: () => 'Stand by the fallen beast to dress it for meat, hide and bone. A realm counts the beasts it loses.' },
  { id: 'node', when: (s) => s.near === 'node', title: 'The land gives', text: (d) => `Timber, herbs, stone and ore stand beside every road. Come close and ${key(d, 'F', 'press D-pad right', 'tap the prompt')}. What is picked bare grows back.` },
];
export const nextHint = (state, told) => HINTS.find((k) => !told.has(k.id) && k.when(state)) ?? null;
export function readTold(raw) { try { const v = JSON.parse(raw || '[]'); return new Set(Array.isArray(v) ? v.filter((id) => HINTS.some((k) => k.id === id)) : []); } catch { return new Set(); } }
