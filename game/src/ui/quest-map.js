import { KILN_CELLS } from './kiln-cells.js';
import { questMarker } from './kiln-markers.js';

let atlas;
export function drawQuestMarker(g, quest, x, y, size) {
  const [sheet, cell, cols] = KILN_CELLS.get(questMarker(quest));
  if (!atlas) {
    atlas = new Image();
    atlas.src = (import.meta.env?.BASE_URL ?? '/') + 'ui/kiln/' + sheet + '.webp';
  }
  // Leave the gold diamond visible during a cold load or offline.
  if (!atlas.naturalWidth) return false;
  const pitch = atlas.naturalWidth / cols, side = pitch - 8;
  g.drawImage(atlas, (cell % cols) * pitch + 4, Math.floor(cell / cols) * pitch + 4,
    side, side, x - size / 2, y - size / 2, size, size);
  return true;
}
