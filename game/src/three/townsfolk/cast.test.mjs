import test from 'node:test';
import assert from 'node:assert/strict';
import { OATHS } from '../../../../shared/oaths.js';
import { CANON_NAMES, OATH_CIVICS, OATH_LEADERS } from '../../../../shared/sim/data.js';
import { castRole } from './cast.js';

// How the story speaks of each named quest giver, and the body they wear. The bodies were looked at, not guessed from file names.
const SHE = { 'Mara Venn': 'kaftan', 'Sera Pell': 'hanbokw', 'Nemi Or': 'clogs', 'Oda Kesh': 'shamma', 'Elen Voss': 'stola', 'Pella Ust': 'wrap', 'Amri Fell': 'kimono', 'Yara Moss': 'silk',
  'Neris Vale': 'doctor', 'Helia Mar': 'shamma', 'Iria Deyn': 'kaftan', 'Adra Kest': 'hanbokw', 'Seli Dorn': 'hanfu', 'Tessa Wren': 'goodwife', 'Una Brin': 'goodwife', 'Dessa Rowan': 'bunad' }; // the doctor is masked
const HE = { 'Ivo Serr': 'cane', 'Tal Ren': 'shepherd', 'Kavi Sen': 'philosopher', 'Deren Korr': 'staffking', 'Tovin Hale': 'shepherd', 'Bram Ilex': 'judge', 'Sorin Kes': 'philosopher', 'Cal Ro': 'yukata',
  'Rell An': 'yukata', 'Oren Sol': 'cane', 'Mirren Fane': 'maharaja', 'Jalen Rusk': 'robe', 'Tarek Voss': 'sultan', 'Tarin Esh': 'deel' };
const UNSAID = ['Lio Senn', 'Veya Noll']; // the text never says; once it does, move them up

test('a named quest giver wears the body the story speaks of', () => {
  const worn = { 'Dessa Rowan': castRole('handler', 'oath-07'), 'Tarin Esh': castRole('wayfarer', 'oath-01') };
  OATHS.forEach(({ id }, i) => { worn[OATH_LEADERS[i]] = castRole('oathkeeper', id); worn[OATH_CIVICS[i]] = castRole('chronicler', id); });
  for (const [name, body] of Object.entries({ ...SHE, ...HE })) assert.equal(worn[name], body, name);
  assert.deepEqual([...Object.keys(SHE), ...Object.keys(HE), ...UNSAID].sort(), [...CANON_NAMES].sort());
  for (const body of Object.values(SHE)) assert.ok(!Object.values(HE).includes(body), `${body} is worn by a man and a woman`);
});
