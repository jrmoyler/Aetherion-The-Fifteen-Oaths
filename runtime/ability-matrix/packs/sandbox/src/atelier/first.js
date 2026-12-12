import {dressRelease} from './release/pressureSurface.js';
import {fireSpells} from './first-fire.js';
import {frostSpells} from './first-frost.js';
import {stormSpells} from './first-storm.js';
import {waterSpells} from './first-water.js';
import {earthSpells} from './first-earth.js';

export const spells = [...fireSpells, ...frostSpells, ...stormSpells, ...waterSpells, ...earthSpells].map(dressRelease);
