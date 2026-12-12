import { spells as first } from './first.js';
import { spells as second } from './second.js';
import { spells as third } from './third.js';
import { spells as fourth } from './fourth.js';
import { spells as fifth } from './fifth.js';
import { abilityFor } from './AtelierAbility.js';

export const spells = [...first, ...second, ...third, ...fourth, ...fifth];

// Peak emission and throw in metres, calibrated against the Linear pack's
// ice lance (9 / 13), meteor (16 / 14) and beam (30 / 20). Opaque matter
// gets a short bounce; electric arcs and optical instruments reach farther.
const stageLight = {
  fire: [16, 14], frost: [10, 12], storm: [21, 16], water: [7, 10],
  earth: [4.5, 8], crystal: [11, 12], wind: [5, 9], sound: [8, 11],
  nature: [5, 8], poison: [7, 10], light: [19, 15], holy: [15, 14],
  cosmic: [14, 15], gravity: [8, 11], shadow: [4.5, 8], void: [6, 10],
  blood: [7, 9], arcane: [12, 12], illusion: [8, 10], time: [9, 11],
  motion: [6, 9], tech: [8, 10], force: [10, 12]
};

export function atelierRoster() {
  return spells.map(spell => {
    const { id, label, element, hint, accent, cast, range, radius, duration } = spell;
    const [lightIntensity, lightRadius] = stageLight[element];
    const settings = {
      range, minRange: 0.6, cooldown: Math.round((duration + 1) * 10) / 10,
      lifetime: duration, castAnim: cast === 'line' ? 'cast3' : 'cast2',
      lightColor: accent, lightIntensity, lightRadius,
      ...(cast === 'zone' ? { zoneRadius: radius } : {})
    };
    const meta = { label, hint, element, accent, cast, key: '' };
    return {
      ID: id, uid: 'matrix-atelier/' + id, status: 'live',
      config: { id, meta, settings }, Ability: abilityFor(spell),
      buildEditor(gui, block, Editor) {
        const folder = gui.addFolder(label);
        // Hundreds of sliders are expensive on touch devices. Build the
        // controls when this particular folder is first opened.
        let populated = false;
        folder.onOpenClose(() => {
          if (folder._closed || populated) return;
          populated = true;
          Editor.range(folder, block, 'range', 3, 32, 0.25, 'Reach');
          Editor.range(folder, block, 'lifetime', 0.5, 8, 0.05, 'Duration');
          Editor.range(folder, block, 'cooldown', 0.2, 12, 0.1, 'Cooldown');
          Editor.range(folder, block, 'lightIntensity', 0, 30, 0.1, 'Scene light');
          Editor.range(folder, block, 'lightRadius', 1, 24, 0.25, 'Light reach');
          if (cast === 'zone') Editor.range(folder, block, 'zoneRadius', 0.5, 8, 0.1, 'Footprint');
        });
        return folder;
      }
    };
  });
}
