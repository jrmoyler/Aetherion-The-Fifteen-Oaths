// The performed motion a hero needs: body moves (motion-moves.js) and hand takes (character/sheets/digits.js).
// Together they are about 100 KB that no compressor can shrink, so they arrive with the first character model
// instead of holding up the title. models.js waits for them; until then, or if they fail, authored clips play.
export const PERFORMED = { motion: null, hands: null, beats: null };
let pending = null, between = null;
export function loadPerformances() {
  return pending ??= Promise.all([import('./motion-bank.generated.js'), import('./character/sheets/hand-bank.generated.js')])
    .then(([motion, hands]) => { PERFORMED.motion = motion.MOTION_BANK; PERFORMED.hands = hands.HAND_BANK; })
    .catch(error => { pending = null; console.warn('[anim] performed motion unavailable', error); });
}
/** Stops, stumbles and hard landings: fetched the first time a hero runs, and never waited for. */
export function loadBeats() {
  return between ??= import('./motion-beats.generated.js').then(({ MOTION_BEATS }) => { PERFORMED.beats = MOTION_BEATS; })
    .catch(error => { console.warn('[anim] body beats unavailable', error); });
}
