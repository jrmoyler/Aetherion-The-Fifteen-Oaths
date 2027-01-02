// What a stuck hero is told. A hint names the verb (leap, step in, break, carry) and never the whole answer, and it is
// chosen from the move that did the harm. Most are read off the move itself: its shape, where it is centred and how high
// it reaches are the same fields moves.js strikes with, so a move that is retuned changes its own hint. Only a mechanic
// with an answer of its own is written out here. server/test/rescue.test.js checks both against the move engine.

/** By move id: signatures and the few marks whose shape does not tell the way out. Keep each under 110 characters. */
export const MECHANICS = Object.freeze({
  'caldera-burst': 'The burst has an eye, close against its legs. Go in.',
  'absolute-zero': 'That cold is fed by the stones it raises. Break them.',
  polarity: 'The charge goes where you go. Do not flee with it. Carry it.',
  undertow: 'The ripple follows until the water settles. Step off it then.',
  'second-breach': 'The ripple follows until the water settles. Step off it then.',
  'fault-slab': 'The slab never lifts all of the ground. Find the gap and stand in it.',
  canon: 'The voices sound in turn. Wait by the last one, then step to where the first has been.',
  graft: 'The seed chambers feed it. Cut them before they bloom.',
  'egg-sacs': 'The flasks are about to boil over. Break them first.',
  'lens-sweep': 'The light turns one way only. Keep close and run ahead of it.',
  collapse: 'Collapse crushes what stands far off. Run in.',
  'collapse-inverting': 'Collapse crushes what stands far off. Run in, and be ready to leave.',
  recess: 'Only one of them turns to follow you. Strike that one.',
  'recess-full': 'Only one of them turns to follow you. Strike that one.',
  'the-tithe-ascends': 'It hangs from its anchors. Break them.',
  'blood-rain': 'It hangs from its anchors. Break them, and keep walking while you do.',
  'fold-plus': 'The folds leave room between them. Stand there, then move for the second.',
  'fold-cross': 'The second fold falls between the lines of the first. Step across.',
  tick: 'Tick strikes before it, Tock behind it. Step through.',
  tock: 'Tick strikes before it, Tock behind it. Step through.',
  rewind: 'When it winds back it is not resting. Strike.',
  'deploy-sentries': 'The shield is not its own. Bring down the sentries.',
  bombardment: 'The marks fall in the order they were painted. Leave the first one first.',
  likenesses: 'Paint does not turn its feet. Strike the one that follows you.',
  curtain: 'The curtain runs straight. Step aside, and strike while she bows.',
  'two-convoys': 'The harness is carrying him. Free the jammed signals.',
  'near-gate': 'The gates work by turns. Step out, then straight back in.',
  'far-gate': 'The gates work by turns. Step out, then straight back in.',
  'closing-hand': 'The hand closes where you stand. Walk out of it, then strike.',
});

/** Which mechanic speaks for a guardian when no one move is to blame. Every script with a `signature` uses that. */
const LEAD = Object.freeze({ warden: 'A warden marks the ground before every great blow. Watch the ground, not the warden.', herald: 'The Herald’s tread runs along the ground. Leap it.' });
const PLAIN = 'Its plain blows add up. Step back when it draws its arm, then strike.';
const HELPERS = 'What it calls is wearing you down. Clear the small ones first.';
const LOOSE = 'Take them one at a time, and step back between their blows.';

/** The verb a marked move asks for, from the fields the strike itself is made with. `label` names it. */
export function verbOf(mv) {
  if (!mv) return null;
  const n = mv.label ?? 'That blow', back = Math.abs(Math.abs(mv.rot ?? 0) - Math.PI) < 0.2;
  if (mv.shape === 'strike') return PLAIN;
  if (mv.shape === 'bolt') return `${n}: it flies at your chest. Dodge as it reaches you.`;
  if (mv.h === 'low' && mv.shape !== 'self' && mv.shape !== 'summon') return `${n}: it keeps to the ground. Leap it.`;
  if (mv.shape === 'ring' && mv.grow < 0) return `${n}: it closes inward, ring by ring. Cross to where it has already fired.`;
  if (mv.shape === 'ring') return (mv.inner ?? 0) >= 2 ? `${n}: it spares what stands close. Step in.` : `${n}: it spreads from its feet. Step back.`;
  if (mv.shape === 'cone') return back ? `${n}: it strikes behind. Stay off its back.` : `${n}: it reaches only what stands in front. Circle around.`;
  if (mv.shape === 'line') return (mv.repeat ?? 1) > 1 && mv.fan ? `${n}: there is room between the lines. Stand there.` : `${n}: it runs straight. Step aside.`;
  if (mv.shape !== 'circle') return null;
  if (mv.at !== 'target') return `${n}: it breaks on everything close by. Step back before it lands.`;
  if (mv.follow && mv.lock) return `${n}: it follows you, then settles. Move when it settles.`;
  if (mv.retarget) return `${n}: it falls where you last stood. Keep walking.`;
  return `${n}: the mark is painted before it falls. Walk out of it.`;
}

/** `cause` = move id, 'adds', 'pool' or null; `script` and `fight` are the creature's own (bosses.js, creatures.js FIGHT). */
export function foeHint({ script, fight, cause }) {
  const moves = script?.moves ?? {}, sig = script?.signature;
  const mv = (cause && Object.hasOwn(moves, cause) && moves[cause]) || (fight?.moves ?? []).find((m) => m.id === cause) || (script?.basic?.id === cause && script.basic) || (fight?.basic?.id === cause && fight.basic) || null;
  if (cause && mv && Object.hasOwn(MECHANICS, cause)) return MECHANICS[cause];
  if (cause === 'pool') return 'The ground it leaves behind goes on hurting. Fight on clean ground.';
  // What it calls feeds or shields some guardians: then the mechanic is the thing to say.
  if (cause === 'adds') return sig && moves[sig]?.summon ? MECHANICS[sig] : HELPERS;
  if (mv && mv.shape !== 'strike') { const said = verbOf(mv); if (said) return said; }
  if (Object.hasOwn(moves, 'closing-hand')) return MECHANICS['closing-hand'];
  if (sig) return MECHANICS[sig];
  if (script?.warden) return LEAD.warden;
  if (script?.herald) return LEAD.herald;
  return mv ? PLAIN : LOOSE;
}

export const RIFT_HINT = Object.freeze({
  timeout: 'A tear keeps its own clock. Go to the next wave while the last is still falling.',
  fled: 'A tear closes on whoever walks away from it. Hold your ground.',
});
export const TRIAL_HINT = Object.freeze({
  time: 'The clock wants a straighter line. Sprint between the marks and turn early.',
  deck: 'The deck is high and the clock is kinder than it looks. Slow down before you turn.',
});
export const TAP_HINT = Object.freeze({
  far: 'Your hand does not reach it. Step closer, then try.',
  whole: 'This one wants nothing from you. Look for what is cracked.',
  lacks: 'Bare hands will not mend it. Gather first.',
  other: 'It gives the same answer each time. Listen to what it asks for.',
});
/** Standing near an objective that does not move on. */
export function idleHint(q, label) {
  if (q.kind === 'talk') return `${label || 'Someone'} is close by and waiting. Go and speak.`;
  if (q.kind === 'discover' || q.kind === 'interact') return 'The shrine answers a hand. Touch it.';
  if (q.encounter) return 'What you came for is near. Draw it out: strike first.';
  return 'What you hunt ranges wider than this. Walk a circle and listen.';
}

const NUM = ['', 'Once', 'Twice', 'Three times', 'Four times', 'Five times', 'Six times', 'Seven times', 'Eight times', 'Nine times'];
const times = (n) => NUM[n] ?? 'More times than anyone counted';
/** What is offered, and what it costs the record, said before it is taken. */
export function offerText(kind, name) {
  return kind === 'time'
    ? { title: 'A longer glass', text: `The gatekeeper will turn a longer glass for ${name}: a quarter more time, until you finish it.`, cost: 'A finish on it sets no best time and no medal.' }
    : { title: 'A ward for this fight', text: `Tarin Esh can ward you: a third off every blow from ${name}, until the fight is won.`, cost: 'A warded win sets no best time, no grade and no untouched mark.' };
}
export function winText(kind, n, name) {
  if (kind === 'trial') return `${times(n)} the clock beat you. Not this time.`;
  if (kind === 'rift') return `${times(n)} the tear closed on you. This time you closed it.`;
  return `${times(n)} ${name} put you down. You got up once more than that.`;
}
