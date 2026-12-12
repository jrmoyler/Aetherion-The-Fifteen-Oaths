import {lights} from './third/light.js';
import {holies} from './third/holy.js';
import {cosmics} from './third/cosmic.js';
import {gravities} from './third/gravity.js';
import {shadows} from './third/shadow.js';

export const spells = [...lights, ...holies, ...cosmics, ...gravities, ...shadows];
