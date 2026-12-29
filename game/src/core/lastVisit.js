// A phone that runs short of memory closes the page without a word: no error, no event, only "a problem repeatedly
// occurred" and a reload that would run into the same wall. So a visit leaves a note while the game is on screen and takes
// it away when it leaves by itself. A note still there at the next start means the last visit was cut off.
const OPEN = 'aetherion.visit.open', CUT = 'aetherion.visit.cut';
const box = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };   // refused in some private modes

/** Once at the start: how many visits have been cut off since the player last chose a quality. */
export function cutVisits(storage = box()) {
  try {
    let count = Number(storage?.getItem(CUT)) || 0;
    if (storage?.getItem(OPEN) === '1') { storage.removeItem(OPEN); storage.setItem(CUT, String(++count)); }
    return count;
  } catch { return 0; }
}
export function forgiveVisits(storage = box()) { try { storage?.removeItem(CUT); } catch { /* nothing was kept */ } }

/** From the moment a hero is chosen. Returns a function that takes the note away for good. */
export function noteVisit({ window = globalThis.window, document = globalThis.document, storage = box() } = {}) {
  const put = () => { try { if (document.hidden) storage?.removeItem(OPEN); else storage?.setItem(OPEN, '1'); } catch { /* nothing is kept */ } };
  const take = () => { try { storage?.removeItem(OPEN); } catch { /* nothing was kept */ } };
  document.addEventListener('visibilitychange', put); window.addEventListener('pagehide', take); window.addEventListener('pageshow', put); put();
  return () => { document.removeEventListener('visibilitychange', put); window.removeEventListener('pagehide', take); window.removeEventListener('pageshow', put); take(); };
}
