/** Every native sandbox ability module, matching config/sandbox.js order. */
import { COLLECTIVE_ABILITIES } from './collective/index.js';
import { balanceNativeMaterials } from './nativeMaterialBalance.js';
import { MATRIX_NEW_ABILITIES } from './matrix-new/index.js';
import { ATLAS_ABILITIES } from './atlas/index.js';
import { CODEX_ABILITIES } from './codex/index.js';
import { NeedleGlassWithCaustics } from './codex/NeedleGlassCaustics.js';

export const NATIVE_ABILITIES = [...COLLECTIVE_ABILITIES, ...MATRIX_NEW_ABILITIES.map(balanceNativeMaterials), ...ATLAS_ABILITIES.map(balanceNativeMaterials), ...CODEX_ABILITIES.map((entry) =>
  entry.ID === 'needleglass' ? { ...entry, Ability: NeedleGlassWithCaustics } : entry)];
