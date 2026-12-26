// matrix-sync: the game-side registry for Eteru casts. Upstream's registry.js imports the whole 2.7 MB catalogue;
// this one registers a single cast from the game's compact row and leaves the imported source untouched.
// Loaded on the first Eteru cast, never with the title. The vendored renderer and its packs follow by dynamic import.
import { EteruAbility } from '../../../../runtime/ability-matrix/packs/sandbox/src/eteru/EteruAbility.js';
import { prepareEteru } from '../../../../runtime/ability-matrix/packs/sandbox/src/eteru/EteruVisual.js';
import { eteruSettings } from '../../../../runtime/ability-matrix/presets/eteru/gameplay.js';
import { eteruRow } from '../../../../shared/eteru/index.js';

/** Light output stays inside the game's bloom rule (emissive <= 2.0 before the 1.9 threshold, cap 2.4). */
export const ETERU_LIGHT_CAP = 2;

/** Register the cast's class on a sandbox AbilityManager. Idempotent per manager. */
export async function prepareEteruCast(manager, ab, sandbox, ctx) {
  const row = eteruRow(ab.id);
  if (!row) throw new RangeError('Unknown Eteru cast ' + ab.id);
  const { settings, DEFAULT_SETTINGS, ELEMENT_META } = sandbox;
  if (!Object.hasOwn(settings, row.id)) {
    const block = eteruSettings(row);
    // The simulation owns range and footprint; the picture follows the tuned ability, not upstream's duel numbers.
    if (ab.range > 0) block.range = ab.range;
    if (row.cast === 'zone' && ab.radius > 0) block.zoneRadius = ab.radius;
    block.lightIntensity = Math.min(block.lightIntensity, ETERU_LIGHT_CAP);
    DEFAULT_SETTINGS[row.id] = block;
    settings[row.id] = { ...block };
    ELEMENT_META[row.id] = row;
  }
  if (manager.pools.has(row.id)) return;
  const makeVisual = await prepareEteru(row.n);
  if (manager.pools.has(row.id)) return;
  // Thin on low quality: the source drops secondary spray when its budget is lean.
  const low = (ctx?.quality?.particles ?? 1) < 0.6 || ctx?.quality?.tier === 'low';
  manager.register(row.id, class extends EteruAbility {
    constructor(context) { super(row, low ? { ...context, budget: { lean: true, software: false } } : context, makeVisual); }
  });
}
