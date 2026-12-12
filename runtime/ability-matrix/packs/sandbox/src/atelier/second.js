import {dressRelease} from './release/pressureSurface.js';
import {crystal} from './second/crystal.js';
import {wind} from './second/wind.js';
import {sound} from './second/sound.js';
import {nature} from './second/nature.js';
import {poison} from './second/poison.js';

export const spells = [...crystal, ...wind, ...sound, ...nature, ...poison].map(dressRelease);
