import { hasLimitedGraphicsMemory } from '../atelier/AtelierCache.js';
import { eteruSettings } from '../../../../presets/eteru/gameplay.js';
import catalog from '../../../../presets/eteru/catalog.json' with { type: 'json' };
import { ELEMENT_OF } from '../config/elements.js';
import { settings, DEFAULT_SETTINGS, ELEMENT_META } from '../config/settings.js';
import { EteruAbility } from './EteruAbility.js';
import { prepareEteru } from './EteruVisual.js';

const records = new Map(catalog.abilities.map(row => [row.uid, row]));
export const eteruRow = uid => records.get(uid);

// Only instantiate mutable settings for edited, selected or equipped entries.
// The framework can read pristine settings directly from the catalog.
export function ensureSettings(row) {
  if (!Object.hasOwn(settings, row.id)) {
    DEFAULT_SETTINGS[row.id] = eteruSettings(row);
    settings[row.id] = { ...DEFAULT_SETTINGS[row.id] };
  }
  return settings[row.id];
}

export function validPatch(row, data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  const current = ensureSettings(row);
  const spec = {
    range: row.cast === 'self' ? [0,0] : [1,48], minRange: [0,24],
    speed: [1,120], lifetime: [0.25,12], cooldown: [0,60],
    scale: [0.15,3], lightIntensity: [0,40], lightRadius: [0,40], zoneRadius: [0.25,10]
  };
  for (const [key, value] of Object.entries(data)) {
    if (!Object.hasOwn(current, key)) return false;
    if (key === 'castAnim') { if (typeof value !== 'string' || !/^cast[1-3]$/.test(value)) return false; }
    else if (key === 'lightColor') { if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) return false; }
    else if (key === 'aimStyle') { if (value !== 'self') return false; }
    else if (!Number.isFinite(value) || value < spec[key][0] || value > spec[key][1]) return false;
  }
  const next = { ...current, ...data };
  return next.minRange <= next.range;
}

export async function prepareCast(manager, row) {
  ensureSettings(row);
  if (manager.pools.has(row.id)) return;
  const makeVisual = await prepareEteru(Number(row.id));
  if (manager.pools.has(row.id)) return;
  manager.register(row.id, class extends EteruAbility {
    constructor(ctx) { super(row, ctx, makeVisual); }
  });
}

// Register metadata before the bridge, Duel and framework read the roster.
// Selection owns one editor folder, regardless of how many entries are browsed.
export function installEteru(app) {
  for (const { uid, id } of records.values()) {
    if (ELEMENT_OF[uid] || ELEMENT_META[id] || settings[id] || app.nativePack.has(id)) {
      throw new Error('Eteru registration conflict: ' + uid);
    }
  }
  for (const row of records.values()) {
    ELEMENT_OF[row.uid] = row.element;
    ELEMENT_META[row.id] = row;
    app.nativePack.set(row.id, 'eteru');
  }
  let folder, editing;
  app.eteru = {
    rows: records, prepareCast, ensureSettings, eteruSettings, validPatch,
    prepareAccent: hasLimitedGraphicsMemory(globalThis.navigator ?? {}) ? null : prepareEteru,
    edit(row) {
      if (app.editor._hidden || editing === row) return;
      folder?.destroy();
      folder = null;
      editing = row;
      if (!row) return;
      const block = ensureSettings(row);
      folder = app.editor.gui.addFolder('Eteru · ' + row.label);
      if (row.cast !== 'self') {
        folder.add(block, 'range', Math.max(1, block.minRange), 48, 0.1);
        folder.add(block, 'speed', 1, 120, 0.1);
      }
      if (row.cast === 'zone') folder.add(block, 'zoneRadius', 0.25, 10, 0.05);
      folder.add(block, 'lifetime', 0.25, 12, 0.05);
      folder.add(block, 'cooldown', 0, 60, 0.1);
      folder.add(block, 'scale', 0.15, 3, 0.05);
      folder.addColor(block, 'lightColor');
      folder.add(block, 'lightIntensity', 0, 40, 0.1);
      folder.add(block, 'lightRadius', 0, 40, 0.1);
      folder.close();
    },
    dispose() {
      folder?.destroy();
      for (const { uid, id } of records.values()) {
        delete settings[id];
        delete DEFAULT_SETTINGS[id];
        delete ELEMENT_OF[uid];
        delete ELEMENT_META[id];
        app.nativePack.delete(id);
      }
      delete app.eteru;
    }
  };
}
