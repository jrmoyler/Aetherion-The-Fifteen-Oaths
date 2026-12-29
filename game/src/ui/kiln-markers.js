// The tracker and maps consume the same presentation key. Saga steps keep their
// authored kind here even when the navigation controller treats them as "visit".
export function questMarker(q) {
  if (!q || q.district) return 'quest/explore';
  if (q.marker) return q.marker;
  if (q.id === 'hesk-1' && q.step === 3) return 'quest/escort'; // Walk Hesk to the Common Waystation.
  if (q.id === 'kiln-4b' && (q.step == null || q.step === 2)) return 'quest/secret'; // The concealed ledger.
  if (q.kind === 'bring') return q.progress >= q.need ? 'quest/delivery' : 'quest/gather';
  if (q.kind === 'bounty') return 'quest/bounty';
  if (q.kind === 'kill' || q.kind === 'hunt') return 'quest/hunt';
  if (q.kind === 'hold') return 'quest/defend';
  if (q.kind === 'discover' || q.kind === 'scout') return 'quest/explore';
  return q.chapter || q.arc === 'main' ? 'quest/main-story' : 'quest/side-story';
}

// "as" is the animation family. A breath can also sweep a *line* across
// the arena. Never advise a counter just because the animation looks similar.
export function dangerMarker(e) {
  if (e.breakable > 0) return 'danger/interrupt';
  switch (e.move) {
    case 'falling-stars': return 'danger/falling-meteors';
    case 'collapse': case 'collapse-inverting': case 'rift-collapse': return 'danger/stack-together';
    case 'repulse': case 'repulse-after': return 'danger/spread-out';
  }
  const family = e.as || e.move;
  if (family === 'sweep' && e.shape === 'cone') return 'danger/cleave';
  if (family === 'charge' && e.shape === 'line') return 'danger/charge';
  if (family === 'slam' && e.shape === 'zone') return 'danger/ground-slam';
  if (family === 'breath' && e.shape === 'cone') return 'danger/breath-cone';
  return null;
}
