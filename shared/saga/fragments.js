// The Weave fragment in its fifteen pieces (canon LOG-013). One piece lay in each realm after the First Fracture. The Archivist
// carried the Rime Archive's, and gave it to the player; the other fourteen are handed over as each realm settles its quarrel.
// They close onto each other, so it is always one thing in the bag: "the fragment". Nothing is saved: what a hero has settled
// says which pieces they hold, so a hero from before this was written already has theirs.
import { OATHS } from '../oaths.js';

export const FIRST_PIECE = 'oath-02', PIECES = OATHS.length;
const settled = (choices, oath) => !!(choices[`set-${oath.slice(5)}`] ?? choices[`rev-${oath.slice(5)}`]);
/** The realms whose pieces the player holds, in the order of the Oaths. */
export const fragmentsOf = (choices = {}) => OATHS.map((o) => o.id).filter((id) => id === FIRST_PIECE || settled(choices, id));

/** What each Oathkeeper says as they hand theirs over. */
export const HANDED = {
  'oath-01': 'And take this. It has sat under the first furnace since there was one. I was told never to ask what it did. Look at that, it goes onto yours like a lid onto a pot.',
  'oath-02': 'That piece in your bag was ours, you know. The Archivist signed it out. I have found the card, and where it says when it is due back I have written: no.',
  'oath-03': 'One more thing, and it will not wait for a relay. This was in the foot of the oldest mast. It hums when yours is near. I think that it has been calling for some time.',
  'oath-04': 'Here. It was in the bed of the first channel. We built round it and told nobody. I would sooner it was carried by someone than sat on by us.',
  'oath-05': 'This goes with you. It was under the keystone. I have put a plain stone there instead, and the hall has not moved by a hair. I did check.',
  'oath-06': 'Hold out your hand. It was inside the tuning block, and every note we have was taken from it. We shall have to agree upon one among ourselves. How terrible. Do take it.',
  'oath-07': 'The root had grown round this. I asked for it, and waited, and on the third morning it was lying on the grass. So it is not from me, really.',
  'oath-08': 'I have assayed this for twenty years and the answer is always the same: one part in fifteen of something. You had better have it. You are the only one who is collecting the rest.',
  'oath-09': 'This was behind the great lamp. It is why the light never failed, or so we swore to people. I lit the lamp last night without it. It was quite all right.',
  'oath-10': 'It has been on the far pan of my balance since before I was born, and I could never make it come out even. Put it with yours. There. It was not wrong. It was lonely.',
  'oath-11': 'You did not get this from me, and it was not in the arm of that chair. If you meet anyone who has lost such a thing, he is mistaken.',
  'oath-12': 'Every Kest who ever sat here has held this while they swore. I have held it enough. I give it to you, and you owe us nothing for it. That is the whole of the pact.',
  'oath-13': 'And for the last trick: the jewel in the crown of the painted king. Everybody thinks that it is glass. I have told them so every night for eleven years. Go on, it is real.',
  'oath-14': 'We used this as the weight on the big clock. I have hung a boot there, and it is keeping better time. Mind your fingers, it jumps when it gets close to the others.',
  'oath-15': 'The first engine was built round this, and I have had the drawings out, and it does nothing in there. It is only that nobody dared take it out. So I took it out.',
};
/** A review is heard by someone else, who was sent down with it. */
export const SENT = 'Our Oathkeeper sent this down for you, in a cloth. It is our piece of the Weave. It has never left the realm, and nobody has asked for it back.';
/** The more you hold, the more the world notices. */
export const NOTICED = {
  5: 'Strangers look at your bag now before they look at you.',
  10: 'You can feel where the other pieces are. They seem to know where you are, too.',
  15: 'The fragment is whole: fifteen pieces, and you cannot find a join.',
};
/** One line for the journal. */
export function fragmentLine(held, ending = null) {
  const after = { restoration: 'All fifteen are back in the Weave, under its charter.', dominion: 'All fifteen are in one pair of hands, and those hands are bound by law.', liberation: 'All fifteen have gone home, a valley at a time.' }[ending];
  if (after) return after;
  if (held.length >= PIECES) return 'The fragment is whole. You are the last Unbound, and it has nobody else to go to.';
  return held.length === 1 ? 'The Archivist gave you one piece of fifteen. Each realm keeps another, and will part with it once its quarrel is settled.'
    : 'The pieces close onto each other as you gather them. A realm parts with its own once its quarrel is settled.';
}
