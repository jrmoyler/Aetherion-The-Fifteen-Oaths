// What the company of the road (company.js) keeps open once its work is done, in words and numbers. Pure data.
// Each of the four is a person at a desk, never a power: no travel, no secrets about anybody, nothing that wins a fight.
// Both answers to a choice open the same desk, and each one costs something different (`terms`).

/** id -> {role, oath (null: wherever they stand), after: the tale that opens it, key: the choice that sets its terms, ask: the option's label}. */
export const SERVICES = {
  records: { role: 'wayfarer', oath: null, after: 'way-2', key: 'way-copies', ask: 'What do you know of the roads?' },
  care: { role: 'handler', oath: 'oath-07', after: 'care-2', key: 'care-charter', ask: 'Look over my mount' },
  routing: { role: 'chronicler', oath: 'oath-03', after: 'proof-3', key: 'proof-table', ask: 'What has been seen on the roads?' },
  school: { role: 'chronicler', oath: 'oath-15', after: 'una-2', key: 'una-school', ask: 'Have a go on the yellow machine' },
};
export const TERMS = {
  /** Copies answer at once and in round figures; the sealed book sends to the host first and is then exact. */
  redact: { wait: 0, round: 5 }, seal: { wait: 90000, round: 1 },
  /** The big desk carries more and charges more; the small one looks longer at each animal. */
  pool: { load: 40, coins: 8, sound: 20 * 60000 }, small: { load: 15, coins: 3, sound: 35 * 60000 },
  office: { shown: 3 }, audits: { shown: 2 },
  /** A hall's own teacher is free and wants more of you; the workshop wants something for the stove. */
  local: { lessons: 4, coins: 0 }, open: { lessons: 3, coins: 2 },
};
/** How much longer the road leaves a hero alone once the record of it has been read, and for how long that is remembered. */
export const FOREWARNED = Object.freeze({ ms: 15 * 60000, quiet: 1.6 });

/** Tarin's second column: what he remembers of the way to each town. None of it is evidence, and he says so. */
export const RECOLLECTION = {
  'oath-01': 'The last mile is warm underfoot. I slept in a ditch there once, and it was the best bed of the year.',
  'oath-02': 'You smell the lamp oil before you see the lamps. Or I do. It may only be that I am from there.',
  'oath-03': 'There is a pole that hums. I always take my hat off to it, and I could not tell you why.',
  'oath-04': 'I have never once got there with dry feet. I do not say that it cannot be done.',
  'oath-05': 'Somebody sings on that road, in the early morning. I have not ever seen who.',
  'oath-06': 'Keep hold of anything that is made of paper.',
  'oath-07': 'I was given a pear. I think about that pear.',
  'oath-08': 'They look at your hands when you come in. They are only worried for you.',
  'oath-09': 'There is a light on the hill, and it is farther off than you think. It was for me, every time.',
  'oath-10': 'I walked into a post there, because I was looking up. The post has a dent in it. So have I.',
  'oath-11': 'There is a milestone with the number scratched out. I have always counted it as nine.',
  'oath-12': 'A woman at the bridge asked me if I had eaten, before she asked me my name.',
  'oath-13': 'I was sure that there were two bridges. There is one. I have stopped arguing with it.',
  'oath-14': 'I got there early. I have never been able to account for that.',
  'oath-15': 'You will hear it an hour before you see it. After that you stop hearing it, and that is worse.',
};

/** The faults of Una's yellow machine: what it does, three things a pair of hands could try, and which one makes it safe. */
export const FAULTS = [
  { id: 'rise', see: 'The platform is going up, and it has gone past the mark. There is a bucket on it, with a face painted on the bucket.',
    tries: { hold: ['Pull the hand brake, and hold it', true, 'It stops. The bucket looks relieved. "Up is fine," says Una. "Up and stopped is better."'],
      power: ['Cut the power at the wall', false, 'It goes dark, and then the platform comes down, all of it at once. "He was called Peter," says Una, about the bucket. "What was holding him up?"'],
      shout: ['Shout for everyone to stand clear', false, 'They do stand clear. The bucket goes on up, by himself. "That was good shouting," says Una. "And now what?"'] } },
  { id: 'sleeve', see: 'The roller has got hold of a sleeve. It is stuffed with straw, but it is a very good sleeve.',
    tries: { back: ['Pull the sleeve back out', false, 'It is stronger than you are. It does not even notice. "Everybody does that," says Una. "It is the first thing that your hands want. You have to teach them another."'],
      lever: ['Hit the stop lever with your knee', true, 'It stops with the cuff in, and not the elbow. Una lets out her breath. "You have got two hands full, so use the knee. I am going to have it moved a foot to the left."'],
      slow: ['Turn it down to slow', false, 'Now it is doing the same thing slowly. "That is only longer," says Una.'] } },
  { id: 'again', see: 'You have stopped it. It waits, until you have put your hand in to clear it, and then it clicks.',
    tries: { quick: ['Be quick about it', false, 'You are quick. It is quicker. It is padded, but all the same. "How sure were you?" says Una.'],
      pin: ['Put the pin in before you put your hand in', true, 'It clicks, and pulls, and cannot. "That pin has never been late for work," says Una. "Leave it in until you are all the way out."'],
      friend: ['Ask somebody to watch the switch', false, 'He watches it. He watches it very well, right up to when it starts. "He is a nice man," says Una. "He is not a pin."'] } },
  { id: 'quiet', see: 'It is running, and there is nothing wrong. Only it used to tick, and it has stopped ticking.',
    tries: { leave: ['Leave it, it runs more smoothly', false, 'It runs smoothly for a minute and a half, and then a wheel comes off and crosses the room. "It was telling you something," says Una, "and then it gave up."'],
      oil: ['Oil it while it turns', false, 'Una takes the can out of your hand, and holds up her own, with the two fingers. "I used to do that," she says.'],
      stop: ['Stop it, and go and see what is missing', true, 'There is a tooth gone. It is in the tray, quite small. "There," says Una. "You heard something that was not there. I cannot teach that. I can only be pleased."'] } },
  { id: 'note', see: 'There is a note on the handle, from the last shift. It says: "funny again, see Jo". Jo is off on Tuesdays.',
    tries: { wait: ['Leave it stopped until somebody knows', true, 'Nobody gets a turn for ten minutes. Somebody groans. Then Jo looks in with her coat on. "Oh, it bites," she says. "Did I not write that down?"'],
      try: ['Start it gently, to see what is funny', false, 'It is funny in the sense that it bites. "You found out," says Una. "There are cheaper ways."'],
      bin: ['Throw the note away and start clean', false, 'You start clean. Una fishes the note out again. "This was the only part that worked," she says.'] } },
  { id: 'hill', see: 'The cart is loaded and standing on the slope, and the brake block has split. It has begun to think about moving.',
    tries: { front: ['Get in front of it and push', false, 'You are in front of it. So is the wall. Una puts a hand flat on your chest and moves you to one side. "No," she says. "Never there."'],
      wedge: ['Kick a wedge under the wheel', true, 'It leans on the wedge, and sulks. "A bit of wood," says Una. "I have seen that do more good than anything I ever drew."'],
      rope: ['Throw a rope on and hold on to it', false, 'You are now going down the hill as well. "I did say that you were strong," says Una, when she has caught up.'] } },
];
