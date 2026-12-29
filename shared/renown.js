// Renown tables and pure rules: what each of the fifteen towns will not have worked among its houses, what merely grates
// there, and the names it gives to those who do harm and those who do good. No simulation state lives here, so the client
// may import it to tell a traveller before they set out. Rules in play: shared/sim/renown.js. Reasons follow
// AETHERION_CANON/04_OATH_DOSSIERS: a town objects to what a technique does to its work, never to the person or the element.
import { OATH_BY_ID, OATH_BY_ELEMENT } from './oaths.js';

/** One word for an element, for use inside a sentence. */
export const elementWord = (el) => (OATH_BY_ELEMENT[el]?.elementLabel ?? 'that').split(' & ')[0];
const realm = (oath) => `the ${OATH_BY_ID[oath].name.replace(/^The /, '')}`;

// forbid: element -> [the name it earns, why]. jar: element -> [kind of technique or null for any, why].
// ruin: element -> a name of the town's own for breaking things that way; `plain` when no element or its own did it.
// good: service, restraint, craft shared, a forbidden art mastered and used with leave, and amends made.
// say: what the Oathkeeper adds to a bad name and to a good one.
// errand: [work, title, objective, the giver's words, terms]
const T = {
  fire: {
    forbid: {
      water: ['Quencher', 'A furnace doused while it is hot cracks from the inside, and it takes whoever is standing by it.'],
      frost: ['Coldhand', 'Shock the ceramic with cold and the lining holds until the next shift. Then it does not.'],
      nature: ['Flue-Splitter', 'Roots find our flues and open them. We have pulled apprentices out of the smoke.'],
    },
    jar: { poison: ['ground', 'What you leave in the ground here comes back up through the vents.'] },
    ruin: { plain: 'Kiln-Cracker' }, brawl: 'Slag-Temper',
    good: ['Good Fuel', 'Even Heat', 'Hearth-Hand', 'Tempered', 'Refired'],
    say: ['Anyone can burn a thing down. We ask what you leave standing after.', 'You leave things more useful than you found them. That is the whole of our creed.'],
    errand: ['bring', 'Brick for Brick', 'Mend what is broken in Kiln Oath, or bring Stone to its warden for the masons', 'Something came down because of you. Put your hands to it, or bring the masons stone. We keep our repairs where people can see them.', { mat: 'stone', n: 2, goal: 3, deed: { mend: 1 } }],
  },
  frost: {
    forbid: {
      fire: ['Thawbringer', 'One careless flame and a hundred years of pages run down the wall.'],
      storm: ['Page-Scorcher', 'A spark jumps from shelf to shelf faster than anyone can carry books.'],
    },
    jar: { shadow: [null, 'What is hidden among our shelves is filed as lost, and someone has to go looking.'] },
    ruin: { plain: 'Shelf-Breaker', water: 'Page-Drowner' }, brawl: 'Loud in the Stacks',
    good: ['Keeper of Pages', 'Quiet Hand', 'Copied in Full', 'Cited with Thanks', 'Corrected'],
    say: ['It is on your page in ink. A correction can be written beside it. Nothing here is scraped off.', 'Your page has been asked for by three readers this month. All of them were smiling.'],
    errand: ['vigil', 'A Minute of Quiet', 'Stand at the shrine of the Rime Archive and work nothing for a full minute', 'Go and stand at the shrine. Work nothing, break nothing, say nothing. You would be surprised how many cannot.', { goal: 60 }],
  },
  storm: {
    forbid: {
      frost: ['Line-Breaker', 'Ice on a line brings down three towers, and the valley beyond them goes silent.'],
      earth: ['Current-Thief', 'Raise stone against a pylon and the charge runs into the hill. Then nobody can call for help.'],
    },
    jar: { shadow: [null, 'A signal that goes into the dark and does not come out is a call nobody answered.'] },
    ruin: { plain: 'Blackout', water: 'Short-Circuit' }, brawl: 'Static',
    good: ['Answered Call', 'Clean Signal', 'Spliced In', 'Safe Conductor', 'Grounded'],
    say: ['We told the whole line what happened. We will tell it when you put it right, too.', 'When your name comes down the wire, people pick up.'],
    errand: ['bring', 'Raise the Line', 'Mend what is broken in Storm Relay, or bring Timber to its warden for new poles', 'The crews are short of poles and patience. Bring timber, or go and mend something yourself. Then the line can carry better news of you.', { mat: 'timber', n: 2, goal: 3, deed: { mend: 1 } }],
  },
  water: {
    forbid: {
      fire: ['Well-Boiler', 'Boil a channel here and the town below it drinks nothing for a week.'],
      poison: ['Fouler', 'What goes into our water goes into everyone after us.'],
    },
    jar: { tech: ['ground', 'Engines set down by a channel drink more than they give back.'] },
    ruin: { plain: 'Weir-Breaker', earth: 'Channel-Choker' }, brawl: 'Rough Water',
    good: ['Open Hand', 'Still Water', 'Shares the Oar', 'Trusted with the Gates', 'Clear Again'],
    say: ['Everything here flows down to somebody. So did that.', 'What you gave us went on to people you will never meet. They know your name.'],
    errand: ['bring', 'The Common Pot', 'Leave meals with the quartermaster of the Tidal Covenant, or bring Herbs to its warden for the shared kitchen', 'There is a pot by the washing court that feeds whoever sits down. Help fill it. It is hard to stay angry at someone who brought supper.', { mat: 'herb', n: 2, goal: 3, deed: { aid: 3 } }],
  },
  earth: {
    forbid: {
      storm: ['Thunder-Fool', 'Thunder in a canyon shakes down what we have spent our lives bracing.'],
      wind: ['Undercutter', 'Wind cuts beneath a ledge where nobody looks. Then the ledge goes, with whoever trusted it.'],
    },
    jar: { time: ['ground', 'Stone settles when it settles. Hurry it and you have built a landslide.'] },
    ruin: { plain: 'Loose Stone', water: 'Mud-Maker' }, brawl: 'Tremor',
    good: ['Bears Weight', 'Sure Foot', 'Fitted Stone', 'Keystone Guest', 'Rings True'],
    say: ['There is a crack with your name beside it on the load map. Cracks can be braced.', 'We have put weight on you and you held. There is no finer thing to say of anyone.'],
    errand: ['defend', 'Hold the Lower Road', 'Drive off creatures on the approaches of Fault Choir', 'People use the lower road and it is not safe. Stand under that load for a while. Then we will strike you and listen again.', { goal: 4 }],
  },
  wind: {
    forbid: {
      earth: ['Wind-Stopper', 'Raise a wall on this cliff and the reeds behind it go dumb. Those reeds are how we warn each other.'],
      cosmic: ['Sky-Dragger', 'Pull at the air and the gliders fall out of it.'],
    },
    jar: { fire: ['ground', 'Dry reed, bamboo and linen. We should not have to explain this one.'] },
    ruin: { plain: 'Discord', fire: 'Reed-Burner', frost: 'Song-Freezer' }, brawl: 'Out of Tune',
    good: ['Carried Voice', 'Good Listener', 'Second Voice', 'Guest Soloist', 'Back in Tune'],
    say: ['The reeds repeat what they hear. Give them something else to say.', 'Listen. That is your name going along the wall, and nobody is singing it flat.'],
    errand: ['visit', 'Say It to Their Faces', 'Speak with the artisan, the quartermaster and the chronicler of Reed Resonance, and hear them out', 'Three people have something to say to you. Go and stand still while they say it. You need not have an answer.', { roles: ['artisan', 'quartermaster', 'chronicler'] }],
  },
  nature: {
    forbid: {
      fire: ['Grovebane', 'A grove takes ninety years. You know how long a fire takes.'],
      poison: ['Blighthand', 'It does not stop at the leaf you meant it for.'],
      tech: ['Root-Cutter', 'Engines cut roots they cannot see. The tree dies in spring, when you are long gone.'],
    },
    jar: { blood: ['ground', 'Leave that in the soil and it asks things of the soil that the soil never agreed to.'] },
    ruin: { plain: 'Trampler', frost: 'Early Winter' }, brawl: 'Thorn-Picker',
    good: ['Grower', 'Light Step', 'Grafted', 'Welcome Graft', 'New Growth'],
    say: ['We do not cut a branch for one bad season. We do watch it.', 'Things are growing here that would not be, but for you.'],
    errand: ['bring', 'Put Something Back', 'Replant what has been picked bare in Graft Sanctuary, or bring Fibre to its warden to bind the young trees', 'You took. Now put something back. Set a bundle in bare ground, or bring fibre for the saplings. They will not thank you, so I will.', { mat: 'fibre', n: 2, goal: 3, deed: { restore: 1 } }],
  },
  poison: {
    forbid: {
      water: ['Diluter', 'Water carries a spill into the next street before we have found a name for it.'],
      nature: ['Seal-Splitter', 'Roots in a glasshouse break seals. A broken seal is how people die here.'],
      light: ['Glarehand', 'Strong light spoils half of what we keep, and that half is the antidotes.'],
    },
    jar: { wind: [null, 'A gust across an open bench is an accident report.'] },
    ruin: { plain: 'Broken Seal', fire: 'Fume-Maker' }, brawl: 'Unstable',
    good: ['Trusted Dose', 'Steady Pour', 'Named on the Label', 'Approved Reagent', 'Clean Assay'],
    say: ['We have written down what you did and how to treat it. The treatment is work.', 'Tested, repeated, confirmed. You are what you say you are.'],
    errand: ['bring', 'The Antidote Shelf', 'Bring Herbs to the warden of Bitterglass Guild to restock the antidote shelf', 'We used a great deal of the antidote shelf lately. You may guess why. Herbs, clean, with the root left in the ground.', { mat: 'herb', n: 2, goal: 4 }],
  },
  light: {
    forbid: {
      poison: ['Sickbringer', 'This is a town of sickrooms. That does not belong beside one.'],
      shadow: ['Lamp-Snuffer', 'People walk here at night because they were promised the lamps would be lit.'],
      blood: ['Unasked Hand', 'We ask before we take anything from a body. From across a street, nobody can tell whether you did.'],
    },
    jar: { arcane: ['ground', 'Leave a false picture beside a true witness and everyone doubts the witness.'] },
    ruin: { plain: 'Lamp-Breaker', earth: 'Wall-Breaker' }, brawl: 'Peace-Breaker',
    good: ['Lamp-Bearer', 'Keeps Faith', 'Shares the Lamp', 'Named in Good Light', 'Heard and Answered'],
    say: ['You may answer the charge, and you may answer it with deeds. The ring is left open for that.', 'You stood where you said you would. People here sleep better for it.'],
    errand: ['vigil', 'Keep the Lamp', 'Keep watch at the shrine of the Oath of Daybreak for a full minute, and work nothing there', 'Someone always stands by the lamp so the rest can sleep. This watch is yours. Hands empty, eyes open.', { goal: 60 }],
  },
  cosmic: {
    forbid: { wind: ['Chart-Scatterer', 'A gust moves a mirror by a hair. A hair in here is a mountain out there.'] },
    jar: {
      storm: [null, 'Charge in the air and every needle we own points at you.'],
      earth: ['ground', 'Move weight around without telling us and the platforms begin to lean.'],
    },
    ruin: { plain: 'Stray Mass', fire: 'False Star' }, brawl: 'Wobble',
    good: ['Fixed Star', 'Steady Orbit', 'Fellow Observer', 'Accounted For', 'Course Corrected'],
    say: ['We predicted better of you. We would like to have been right.', 'We set instruments by you now. Please do not move suddenly.'],
    errand: ['kill', 'Clear the Sightline', 'Clear the creatures that crowd the outer instruments of the Tidal Observatory', 'The outer instruments have had teeth marks in them since autumn. Clear the ground around them and we will call the error corrected.', { goal: 4 }],
  },
  shadow: {
    forbid: { light: ['Unveiler', 'Some people here are alive because nobody can see their faces. You lit them up.'] },
    jar: {
      storm: [null, 'A spark leaves a record. People come to us to be free of records.'],
      fire: ['ground', 'A fire left burning is a window anyone can look through.'],
    },
    ruin: { plain: 'Door-Breaker', earth: 'Wall-Opener' }, brawl: 'Noise in the Hall',
    good: ['Kept Confidence', 'Soft Tread', 'Given a Key', 'Allowed a Lamp', 'Excused'],
    say: ['The Court does not gossip. It simply knows, all of it, at once.', 'We have told no one what you did for us. From the Court, that is applause.'],
    errand: ['letter', 'A Sealed Letter', 'Carry a sealed letter from the Missing Court', 'This goes to a neighbour, into one pair of hands. Do not open it. We will know, and more to the point, so will you.', {}],
  },
  blood: {
    forbid: {
      light: ['Vow-Prier', 'A vow is told when the one who made it is ready. That light does not ask.'],
      tech: ['Vein-Counter', 'An engine reckons what a body can give and takes it to the last drop. We stop long before.'],
      time: ['Debt-Deferrer', 'Put off what a promise costs and someone who never made it pays.'],
    },
    jar: { arcane: [null, 'A promise made in front of an illusion was made to nobody.'] },
    ruin: { plain: 'Hearth-Breaker', poison: 'Cup-Spoiler' }, brawl: 'Hot Blood',
    good: ['Chosen Kin', 'Asked First', 'Shares the Cup', 'Vouched For', 'Squared'],
    say: ['You owe, and nobody here will collect it by force. It has to be given.', 'You gave, and never once mentioned it. So we mention it.'],
    errand: ['defend', 'Stand in Front of Them', 'Stand between the Sanguine Covenant and what comes up its approaches', 'You put these people in danger. Now go and stand between them and some. That is the only apology we have ever believed.', { goal: 4 }],
  },
  arcane: {
    forbid: { tech: ['Stage-Leveller', 'Your engine does one thing and flattens every scene that was doing another.'] },
    jar: {
      light: [null, 'Full light on an unfinished scene is unkind, and it is bad manners.'],
      frost: ['ground', 'Freeze a scene and you have decided for everyone how it ends.'],
    },
    ruin: { plain: 'Curtain-Tearer', fire: 'House-Burner' }, brawl: 'Heckler',
    good: ['Favourite of the House', 'Keeps the Secret', 'In the Company', 'Guest Artist', 'Curtain Call'],
    say: ['Every villain gets a second act. Yours is badly in need of rewriting.', 'They stand when you come in. Do try to look surprised.'],
    errand: ['visit', 'Without the Mask', 'Speak plainly with the quartermaster, the artisan and the trainer of the Folded Theatre', 'No costume, no lines. Go to three people and be yourself at them. It is the hardest part we give anyone.', { roles: ['quartermaster', 'artisan', 'trainer'] }],
  },
  time: {
    forbid: { blood: ['Toll-Taker', 'That art spends a body now and sends the bill down the road. We mend the road. We see who pays.'] },
    jar: {
      nature: ['ground', 'Roots lift paving. A lifted stone at speed is a broken leg.'],
      earth: ['ground', 'Raise stone on a road and it is not a road. It is a wall.'],
    },
    ruin: { plain: 'Road-Breaker', frost: 'Black Ice' }, brawl: 'Holdup',
    good: ['Right on Time', 'Gives Way', 'Fellow Traveller', 'Right of Way', 'Back on Schedule'],
    say: ['You have held up everyone behind you. Move along, or help us move them.', 'You arrive when you are needed. We have stopped checking the clock for you.'],
    errand: ['letter', 'Deliver It Yourself', 'Carry a late parcel for the Escapement Road', 'This was due two days ago. The road was closed, and you know why. Take it the rest of the way on your own feet.', {}],
  },
  tech: {
    forbid: {
      nature: ['Gear-Choker', 'Vines in the works stop the machine with somebody\'s hands still in it.'],
      blood: ['Red Alarm', 'Blood on the line means a worker is hurt. We stop everything, every time, to look.'],
      arcane: ['False Gauge', 'Show a crew a gauge that is not there and they will trust it until the boiler goes.'],
    },
    jar: { water: ['ground', 'Water underfoot, live engines overhead. Think it through.'] },
    ruin: { plain: 'Spanner in the Works', storm: 'Fuse-Blower' }, brawl: 'Loose Bolt',
    good: ['Load-Bearer', 'Safe Hands', 'Shop-Trained', 'Certified', 'Refitted'],
    say: ['You failed inspection. Everyone here has, once. We have a bench for it.', 'You make the work safer for whoever stands next to you. That is all we test for.'],
    errand: ['bring', 'Replacement Parts', 'Mend what is broken in Impulse Foundry, or bring Ore to its warden for new parts', 'Parts do not appear because someone is sorry. Bring ore, or pick up a tool. Then we will run you again.', { mat: 'ore', n: 2, goal: 3, deed: { mend: 1 } }],
  },
};

/** What breaking a town's things is called where that town has no word of its own for it. */
const RUIN_BY = {
  fire: 'Firebrand', frost: 'Hard Frost', storm: 'Storm-Caller', water: 'Flood-Bringer', earth: 'Groundbreaker', wind: 'Roof-Taker', nature: 'Overgrowth',
  poison: 'Spill-Maker', light: 'Blinding Fool', cosmic: 'House-Crusher', shadow: 'Gloom-Bringer', blood: 'Red-Handed', arcane: 'Wall-Twister', time: 'Clock-Stopper', tech: 'Wrecking Engine',
};
const GOOD = { service: 0.5, restraint: 0.35, craft: 0.6, master: 0.8, redeemed: 0.15 };
const GOOD_IDS = Object.keys(GOOD);

/** oath id -> { id, element, forbids: [{element, name, why}], jars: [{element, kind, why}], errand: {work, title, text, giver, ...terms}, ... } */
export const RENOWN = Object.fromEntries(Object.entries(T).map(([el, t]) => {
  const id = OATH_BY_ELEMENT[el].id, [work, title, text, giver, terms] = t.errand;
  return [id, {
    id, element: el, say: t.say, ruin: t.ruin, brawl: t.brawl, good: Object.fromEntries(GOOD_IDS.map((k, i) => [k, t.good[i]])),
    forbids: Object.entries(t.forbid).map(([element, [name, why]]) => ({ element, name, why })),
    jars: Object.entries(t.jar).map(([element, [kind, why]]) => ({ element, kind, why })),
    errand: { work, title, text, giver, ...terms },
  }];
}));

/** 'ground' for what lies on an area, 'summon' for what is called up, 'bolt' for what is thrown, null for what harms nobody. */
export const kindOf = (ab) => (ab?.shape === 'summon' ? 'summon' : !(ab?.damage > 0) || ab.shape === 'self' ? null : ab.shape === 'zone' ? 'ground' : 'bolt');
/** How a town takes a technique: { rule: 'forbidden'|'jars', element, why, name? }, or null when nobody would turn a head. */
export function verdict(oath, ab) {
  const r = RENOWN[oath], kind = kindOf(ab), el = ab?.element;
  if (!r || !kind || el === r.element) return null;
  const f = r.forbids.find((x) => x.element === el);
  if (f) return { rule: 'forbidden', ...f };
  const j = r.jars.find((x) => x.element === el && (!x.kind || x.kind === kind));
  return j ? { rule: 'jars', ...j } : null;
}

/** Heat that turns heads, earns a name, and makes the name notorious. */
export const HEAT = { warn: 10, label: 45, notorious: 85, jarCap: 30 };
/** Work owed for a bad name. A notorious one owes twice, and loses the worst of it halfway. */
export const AMENDS = 10;
/** Regard that lets a mastered forbidden art be worked openly, and the depth of mastery it takes. */
export const LEAVE = { standing: 50, tier: 3 };

/** A label by id: { label, name, tone, kind, element }, or null. Ids: art-<element>, ruin[-<element>], brawl, and the good ones. */
export function labelOf(oath, id, grade = 1) {
  const r = RENOWN[oath];
  if (!r || typeof id !== 'string') return null;
  if (Object.hasOwn(r.good, id)) return { label: id, name: r.good[id], tone: GOOD[id], kind: id, element: null };
  const [kind, element = null] = id.split('-');
  const name = kind === 'art' ? r.forbids.find((f) => f.element === element)?.name
    : kind === 'ruin' ? (element === null ? r.ruin.plain : Object.hasOwn(RUIN_BY, element) ? r.ruin[element] ?? RUIN_BY[element] : null)
    : id === 'brawl' ? r.brawl : null;
  if (!name) return null;
  const tone = { art: -0.45, ruin: -0.55, brawl: -0.35 }[kind];
  return { label: id, name: grade > 1 ? `Notorious ${name}` : name, tone: grade > 1 ? Math.round((tone - 0.4) * 100) / 100 : tone, kind, element };
}
/** The id a ruin earns: a town has one word for its own element, and others for everyone else's. */
export const ruinId = (oath, element) => (element && element !== RENOWN[oath].element && Object.hasOwn(RUIN_BY, element) ? `ruin-${element}` : 'ruin');

/** Why a town uses the name, in one sentence. */
export function whyOf(oath, l) {
  const at = realm(oath), el = l.element && elementWord(l.element);
  return {
    art: `You worked ${el} in ${at}, where it is forbidden, after you had been asked not to.`,
    ruin: `You brought ruin on ${at}${el ? ` with ${el}` : ''}, where people live.`,
    brawl: `You kept fighting in the streets of ${at} when there was nobody to fight.`,
    service: `You have worked for the people of ${at}, again and again.`,
    restraint: `Your own element is forbidden in ${at}, and you have walked its streets without once reaching for it.`,
    craft: `You learned the craft of ${at} from its own teachers, and you use it well.`,
    master: `You mastered an art that ${at} forbids, and you use it there with leave and with care.`,
    redeemed: `You did wrong in ${at}, and then you put it right.`,
  }[l.kind];
}
/** The way back from a bad name. */
export function clearText(oath, l) {
  const at = realm(oath), way = `Ask the warden or the Oathkeeper for "${RENOWN[oath].errand.title}". Mending, bounties, aid and amends in ${at} count too.`;
  return l.kind === 'art' ? `${way} Or master ${elementWord(l.element)} until it is Versed, and come back with ${LEAVE.standing} standing or an accord.` : way;
}

const AN = (name) => (/^(Notorious )/.test(name) ? `the ${name}` : name);
// Each role speaks to a name in its own way: [bad, good]. {n} the name, {r} the realm, {s} the realm's own words.
const LINES = {
  oathkeeper: ['"{n}. That is what they call you out there, and I will not pretend I have not heard it. {s}"', '"{n}. Come in, come in. {s}"'],
  warden: ['"{n}, is it. Keep your hands where I can see them. There is a way to be rid of that name, and I have the work for it."', '"{n}! Go where you like. If anyone asks, I sent you."'],
  trainer: ['"Sit down, {n}. A wound is a wound, and I close them all. I will leave the talking to the warden."', '"{n}. I tell my students about you. Rest, or ask me anything."'],
  quartermaster: ['"I know who you are. {n}. The price is the price, and yours is higher."', '"For {n}? Let me find you a better one from the back."'],
  artisan: ['"{n}. No. Not at this bench. Put right what you did to {r}, then bring me your blade."', '"{n}. Set it down there. I will do yours first."'],
  chronicler: ['"I have you in the book as {n}. I would sooner write a second line under it. Give me one."', '"{n}. I had to start a fresh page for you."'],
};
const RUMOUR = ['"There is a story come up the road from {f} about someone they call {n}. You fit it rather well. We make up our own minds here."', '"You would be the one they call {n} in {f}. Word like that travels. You are welcome."'];
export function greetingFor(oath, role, name, tone, from = null) {
  const bad = tone < 0, line = from ? (role === 'warden' || role === 'oathkeeper' || role === 'chronicler' ? RUMOUR[bad ? 0 : 1] : null) : LINES[role]?.[bad ? 0 : 1];
  if (!line) return null;
  const s = line.replace('{n}', AN(name)).replace('{r}', realm(oath)).replace('{s}', RENOWN[oath].say[bad ? 0 : 1]).replace('{f}', from ? realm(from) : '');
  return s.replace(/^"([a-z])/, (m, c) => `"${c.toUpperCase()}`);
}
