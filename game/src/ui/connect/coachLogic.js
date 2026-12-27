// What to teach next. Nothing here is a script: each lesson is offered only when the player is in a position to
// use it and has not yet done it, and it is never offered again once done. No DOM here: tested in node.
export const COACH_KEY = 'aetherion.coach.v1';
export const MAX_SHOWINGS = 3; // a lesson the player keeps ignoring is dropped

const frac = (a, b) => (b > 0 ? a / b : 1);
/** Techniques the player owns and has not cast yet (hotbar slots 1..4). */
export const untried = (s) => [1, 2, 3, 4].filter((i) => s.slots?.[i] && !s.cast?.has(i));

/**
 * Lessons in the order they matter in a fight. `when(s)` says the moment is right; `done(s)` that the player has
 * shown they know it. `keys` are the actions whose key, button or touch control the words name. `brief` is the same
 * lesson in one line, for the middle of a fight.
 */
/** What the touch controls are called in those one-line forms, where the full names would fill the screen. */
export const TOUCH_BRIEF = { slot0: 'Attack', slot1: 'the technique keys', slot2: 'the technique keys', slot3: 'the technique keys', slot4: 'the technique keys', slot5: 'the signature key', ult: 'the round key', potion: 'the red flask', ether: 'the blue flask' };
export const LESSONS = [
  { id: 'strike', keys: ['slot0'], when: (s) => s.enemyNear, done: (s) => s.cast.has(0),
    brief: (k) => `Hold ${k.slot0} to keep striking.`,
    say: (k) => `${k.slot0} is your basic attack. Hold it to keep striking; it costs nothing.` },
  { id: 'techniques', keys: ['slot1', 'slot2', 'slot3', 'slot4'], when: (s) => s.enemyNear && s.cast.has(0) && untried(s).length > 0, done: (s) => s.cast.has(0) && untried(s).length === 0,
    brief: (k, s) => `Try ${[...new Set(untried(s).slice(0, 2).map((i) => k[`slot${i}`]))].join(' or ')}.`,
    say: (k, s) => { const left = untried(s); return `Techniques spend mana and wait on a cooldown. Try ${left.map((i) => k[`slot${i}`]).join(', ')}${left.length < 4 ? ` — ${4 - left.length} of 4 learned` : ''}.`; } },
  { id: 'dodge', keys: ['dodge'], when: (s) => s.inCombat && (s.threat || s.hurt), done: (s) => s.did.has('dodge'),
    brief: (k) => `${k.dodge} rolls clear of a blow.`,
    say: (k) => `${k.dodge} rolls clear. When the ground glows or a foe winds up, roll out before it lands.` },
  { id: 'finisher', keys: ['interact', 'slot0'], when: (s) => s.broken, done: (s) => s.did.has('finisher'),
    brief: (k) => `Stance broken: ${k.interact}, up close.`,
    say: (k) => `Its stance is broken. Get close and press ${k.interact} or attack to land a finisher.` },
  { id: 'perfect', keys: ['dodge'], when: (s) => s.inCombat && s.stagger && s.did.has('dodge'), done: (s) => s.did.has('perfect'),
    brief: (k) => `${k.dodge} as a blow lands: a counter.`,
    say: (k) => `Dodge with ${k.dodge} just as a blow lands. A perfect dodge fills the gold stagger bar and makes your next strike a counter.` },
  { id: 'style', keys: ['slot1', 'slot2'], when: (s) => s.inCombat && s.styled && !s.broken, done: (s) => s.did.has('style'),
    brief: () => 'Mix techniques: style rises.',
    say: () => 'The letter on the right is your style. Mix techniques and avoid blows to raise it: a boss felled at a high rank pays more.' },
  { id: 'potion', keys: ['potion'], when: (s) => s.potions > 0 && frac(s.hp, s.mhp) < 0.55, done: (s) => s.did.has('potion'),
    brief: (k) => `Health is low: ${k.potion} heals.`,
    say: (k, s) => `Health is low. ${k.potion} drinks a Restorative Draught (${s.potions} left).` },
  { id: 'ether', keys: ['ether'], when: (s) => s.ethers > 0 && frac(s.mp, s.mmp) < 0.3, done: (s) => s.did.has('ether'),
    brief: (k) => `Out of mana: ${k.ether} restores it.`,
    say: (k, s) => `Out of mana. ${k.ether} drinks a Focus Ether (${s.ethers} left).` },
  { id: 'signature', keys: ['slot5'], when: (s) => s.inCombat && s.sigReady && untried(s).length <= 2, done: (s) => s.cast.has(5),
    brief: (k) => `${k.slot5} is your heaviest blow.`,
    say: (k) => `${k.slot5} is your signature technique: the heaviest blow in your loadout, on a long cooldown.` },
  { id: 'ultimate', keys: ['ult'], when: (s) => s.inCombat && s.ultReady, done: (s) => s.did.has('ult'),
    brief: (k) => `Oath Ultimate ready: ${k.ult}.`,
    say: (k) => `Your Oath Ultimate is charged. ${k.ult} unleashes it. Fighting fills it again.` },
  { id: 'sprint', keys: ['sprint'], when: (s) => !s.inCombat && s.moving && s.goalDistance > 60, done: (s) => s.did.has('sprint'),
    say: (k) => `${k.sprint} to sprint. The road is long.` },
  { id: 'glide', keys: ['jump'], when: (s) => s.canGlide && !s.inCombat && (s.airborne || s.goalDistance > 120), done: (s) => s.did.has('glide'),
    say: (k) => `${k.jump} in the air opens your glider: jump, then press it again. Leap from high ground to cross far.` },
  { id: 'mount', keys: ['mount'], when: (s) => s.canMount && !s.inCombat && s.goalDistance > 200, done: (s) => s.did.has('mount'),
    say: (k) => `${k.mount} calls your mount for long roads.` },
  { id: 'map', keys: ['map'], when: (s) => !s.inCombat && s.shrines >= 2 && s.goalDistance > 400, done: (s) => s.did.has('map'),
    say: (k) => `${k.map} opens the world map. Choose an attuned shrine there to travel at once.` },
  { id: 'mastery', keys: ['mastery'], when: (s) => !s.inCombat && s.shards >= 3, done: (s) => s.did.has('mastery'),
    say: (k) => `You hold Weave Shards. ${k.mastery} opens Oath Mastery, where they buy permanent ranks. A sanctuary's artisan can also bind them into your weapon.` },
  { id: 'records', keys: ['records'], when: (s) => !s.inCombat && s.bests > 0, done: (s) => s.did.has('records'),
    say: (k) => `That was timed. ${k.records} opens Records: your best times, streaks and feats.` },
];
export const LESSON_BY_ID = Object.fromEntries(LESSONS.map((l) => [l.id, l]));

const ACTS = ['finisher', 'perfect', 'style', 'ult', 'dodge', 'potion', 'ether', 'sprint', 'glide', 'mount', 'map', 'mastery', 'records'];
/** {done:Set, shown:{id:n}, cast:Set<slot>, did:Set<act>, off} from storage; anything unreadable is a fresh start. */
export function readCoach(raw) {
  let v; try { v = JSON.parse(raw || '{}'); } catch { v = {}; }
  v = v && typeof v === 'object' ? v : {};
  const shown = {};
  for (const [id, n] of Object.entries(v.shown && typeof v.shown === 'object' ? v.shown : {})) if (LESSON_BY_ID[id] && Number.isInteger(n) && n > 0) shown[id] = Math.min(n, MAX_SHOWINGS);
  const list = (x) => (Array.isArray(x) ? x : []);
  return {
    done: new Set(list(v.done).filter((id) => LESSON_BY_ID[id])), shown, off: v.off === true,
    cast: new Set(list(v.cast).filter((i) => Number.isInteger(i) && i >= 0 && i <= 5)), did: new Set(list(v.did).filter((a) => ACTS.includes(a))),
  };
}
export const writeCoach = (c) => JSON.stringify({ done: [...c.done], shown: c.shown, cast: [...c.cast], did: [...c.did], off: c.off });
/** The player dismissed a lesson, or it timed out unheeded: count it, and drop it after MAX_SHOWINGS. */
export function dismiss(coach, id) { if (LESSON_BY_ID[id]) coach.shown[id] = Math.min(MAX_SHOWINGS, (coach.shown[id] ?? 0) + 1); return coach; }
/** "Got it" means it: the lesson does not come back. */
export function acknowledge(coach, id) { if (LESSON_BY_ID[id]) coach.shown[id] = MAX_SHOWINGS; return coach; }

/** Lessons finished by what the player has just been seen to do; returns the ids newly learned. `s.cast`/`s.did` default to the coach's own. */
export function learn(coach, s) {
  s.cast ??= coach.cast; s.did ??= coach.did;
  const out = [];
  for (const l of LESSONS) if (!coach.done.has(l.id) && l.done(s)) { coach.done.add(l.id); out.push(l.id); }
  return out;
}
/** The lesson to show now, or null. A lesson needs a control the player can reach on this device (`s.has(action)`). */
export function nextLesson(coach, s) {
  if (coach.off) return null;
  s.cast ??= coach.cast; s.did ??= coach.did;
  let best = null; // among lessons whose moment is right, one not yet read comes before one that was ignored
  for (const l of LESSONS) {
    if (coach.done.has(l.id) || (coach.shown[l.id] ?? 0) >= MAX_SHOWINGS) continue;
    if (s.has && !l.keys.some((k) => s.has(k))) continue;
    if (l.when(s) && (!best || (coach.shown[l.id] ?? 0) < (coach.shown[best.id] ?? 0))) best = l;
  }
  return best;
}
export const progress = (coach) => ({ done: coach.done.size, of: LESSONS.length });
