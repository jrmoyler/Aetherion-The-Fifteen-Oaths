// First-time words for life in the open world. Each is said once, at the moment it is first useful, one at a time.
// Pure: what to say is decided here; when it is shown and kept is decided by index.js.
export const HINTS_KEY = 'aetherion.openWorldHints.v1';
/** `press X` with the control as it is bound now (name: controlNames.js), or the words for a touch screen. */
const key = (device, name, action, touch) => { const n = device === 'touch' ? null : name?.(action); return n ? n === ',' ? 'press the comma key' : `press ${n}` : touch; };

/** Most urgent first. s: {device, near, materials, kits, camps, night, abroad, trainer, suspicion, fireNear, foreign, named} */
export const HINTS = [
  { id: 'trainer', when: (s) => s.trainer, title: 'Another clan\'s teacher', text: () => 'A Trainer here will teach a stranger who has earned some standing. Your own clan will hear of it, so go gently.' },
  { id: 'matter', when: (s) => s.matter, title: 'Something here answers', text: (d, name) => `Strike it with a technique, not a plain blow. Each element wakes it in its own way for a few seconds. Come close and ${key(d, name, 'interact', 'tap the prompt')} to read of it.` },
  { id: 'cost', when: (s) => s.dry, title: 'You have run dry', text: () => 'The short marks above your techniques show what your Oath runs on. You can still use every technique, at a small price. The Spellbook says what brings it back.' },
  { id: 'foreign', when: (s) => s.foreign > 0, title: 'A borrowed technique', text: (d, name) => `Set it among your own: ${key(d, name, 'inventory', 'tap Gear')}, then Oath techniques.` },
  { id: 'yard-home', when: (s) => !!s.yard && !s.homes && s.level >= 4, title: 'The steward\'s board', text: (d, name) => `The realm gives ground to those who ask, and the first home is free. Stand by the board and ${key(d, name, 'interact', 'tap the prompt')}.` },
  { id: 'yard-work', when: (s) => !!s.yard && !s.lessons, title: 'The realm at work', text: (d, name) => `Every realm makes one thing better than any other. The first lesson is free: ${key(d, name, 'interact', 'tap the prompt')} at the station.` },
  { id: 'furnish', when: (s) => s.atHome && !s.pieces, title: 'An empty house', text: (d, name) => `The neighbours left you a few things. To set them down, ${key(d, name, 'interact', 'tap the prompt')}, then choose Furnish it.` },
  { id: 'named', when: (s) => s.named, title: 'They have a name for you', text: (d, name) => `It can be lost by making amends. To see how, ${key(d, name, 'covenant', 'tap Realms')}.` },
  { id: 'suspicion', when: (s) => s.suspicion >= 10, title: 'Your clan is asking', text: (d, name) => `To see what they think of you and how to mend it, ${key(d, name, 'covenant', 'tap Realms')}.` },
  { id: 'night', when: (s) => s.night && s.abroad && !s.camps, title: 'The light is going', text: () => 'A camp gives you a fire, a bed and a place to wake. Sleep there and the morning comes to you.' },
  { id: 'hide', when: (s) => s.materials.hide > 0, title: 'A fresh hide', text: () => 'It cures into Leather on a drying rack, and Leather becomes gear at a workbench. Both stand beside a camp.' },
  { id: 'kit', when: (s) => s.kits > 0 && !s.camps, title: 'You carry a Camp Kit', text: (d, name) => `Find level ground away from the sanctuaries, then ${key(d, name, 'camp', 'tap Realms, then Camp')} to pitch it.` },
  { id: 'craft', when: (s) => !s.kits && !s.camps && s.materials.timber >= 4 && s.materials.fibre >= 4, title: 'Enough for a camp', text: (d, name) => `Four Timber and four Fibre make a Camp Kit: ${key(d, name, 'wilds', 'tap Realms, then Craft')}.` },
  { id: 'carcass', when: (s) => s.near === 'carcass', title: 'Waste nothing', text: () => 'Stand by the fallen beast to dress it for meat, hide and bone. A realm counts the beasts it loses.' },
  { id: 'beast', when: (s) => s.beast, title: 'It means you no harm', text: (d, name) => `Walk, do not run, and stand still a moment to see what it does. Your notes are under Beasts: ${key(d, name, 'beasts', 'tap Realms, then Beasts')}.` },
  { id: 'shape', when: (s) => s.shape, title: 'A borrowed shape', text: (d, name) => `For a few moments you can travel as something else. Choose it under Beasts: ${key(d, name, 'beasts', 'tap Realms, then Beasts')}.` },
  { id: 'node', when: (s) => s.near === 'node', title: 'The land gives', text: (d, name) => `Timber, herbs, stone and ore stand beside every road. Come close and ${key(d, name, 'interact', 'tap the prompt')}. What is picked bare grows back.` },
];
export const nextHint = (state, told) => HINTS.find((k) => !told.has(k.id) && k.when(state)) ?? null;
export function readTold(raw) { try { const v = JSON.parse(raw || '[]'); return new Set(Array.isArray(v) ? v.filter((id) => HINTS.some((k) => k.id === id)) : []); } catch { return new Set(); } }
