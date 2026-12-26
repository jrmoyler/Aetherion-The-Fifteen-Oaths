// What a technique does to the one it lands on, in words, written from the numbers the simulation uses
// (shared/sim/data.js). server/test/connections.test.js holds the two together.
import { ELEMENT_STATUS, SELF_BUFF } from './sim/data.js';

const pct = (n) => `${Math.round(n * 100)}%`;
const secs = (n) => `${n} s`;
const STATUS = {
  burn: (d) => `burns for ${secs(d)}`, bleed: (d) => `opens a wound that bleeds for ${secs(d)}; you heal from the blow`,
  poison: (d) => `poisons for ${secs(d)}, up to three times over`, chill: (d, m) => `slows by ${pct(m)} for ${secs(d)}`,
  soak: (d) => `soaks for ${secs(d)}, ready for frost or lightning`, gravity: (d, m) => `slows by ${pct(m)} for ${secs(d)}`,
  slow: (d, m) => `slows by ${pct(m)} for ${secs(d)} and hurries your own techniques`, shock: () => 'stuns for a moment',
  stagger: () => 'knocks back', root: (d) => `holds in place for ${secs(d)}`,
  weaken: (d, m) => `leaves them striking ${pct(m)} softer for ${secs(d)}`, expose: (d, m) => `leaves them taking ${pct(m)} more for ${secs(d)}`,
  sunder: (d, m) => `strips ${pct(m)} of their armour for ${secs(d)}`,
};
const BUFF = {
  haste: (d) => `move and strike faster for ${secs(d)}`, empower: (d, m) => `hit ${pct(m)} harder for ${secs(d)}`,
  shield: (d, m) => `raise a shield worth ${pct(m)} of your health for ${secs(d)}`, regen: (d) => `mend over ${secs(d)}`,
};
/** "Can burn for 4 s." / "Each hit mends you and gives back a little mana." Empty without an element. */
export function hitText(element) {
  const s = ELEMENT_STATUS[element];
  if (!s) return '';
  if (s[0] === 'radiant') return 'Each hit mends you and gives back a little mana.';
  return `${s[1] >= 0.5 ? 'Often' : 'Sometimes'} ${STATUS[s[0]](s[2], s[3])}.`;
}
/** "You hit 30% harder for 8 s." for a technique cast on oneself. */
export function buffText(element) {
  return `You ${(SELF_BUFF[element] ?? SELF_BUFF.default).map(([id, d, m]) => BUFF[id](d, m)).join(', and ')}.`;
}
