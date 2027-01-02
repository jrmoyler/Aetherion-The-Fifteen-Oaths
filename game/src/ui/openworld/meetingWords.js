// What a hero reads when two elements meet, one line for every pair of the canon (AETHERION_CANON/07 INTERACTION_RULES).
// Loaded with the other open-world screens, never with the title. What an answer does is decided in shared/meetings.js; this
// file only says it. Each line: pair | the earlier element strikes the later one's piece | the other way | what ends it | what people use it for.
import { MATTER_BY_SUB } from '../../../../shared/meetings.js';
import { OATH_BY_ID } from '../../../../shared/oaths.js';
import { ELEMENTS } from '../../../../shared/ability-elements.js';

/** One sentence for what an answer does, by its letter. Plain, with the number. */
export const DOES = Object.freeze({
  S: 'A screen stands for 6 seconds and stops enemy bolts.', L: 'Foes within 4 m are slowed by 30% for 6 seconds.', H: 'Foes within 4 m are held for about a second.', T: 'Foes within 4 m are stopped for a moment.',
  P: 'Foes within 4 m are pushed away from it.', U: 'Foes within 4 m are pulled in to it.', K: 'Foes within 4 m strike 15% weaker for a while.', M: 'You and your friends mend while you stand by it.',
  Q: 'You and your friends move 20% faster.', G: 'You and your friends recover 15% of your power.', C: 'It clears what slows, burns or weakens you.', W: 'You and your friends take a ward worth 12% of your health.', D: 'Your techniques come back 1.5 seconds sooner.',
});
/** The same, said over the thing itself in the middle of a fight. */
export const CRY = Object.freeze({
  S: 'A screen stands', L: 'Foes slowed', H: 'Foes held', T: 'Foes stopped', P: 'Pushed away', U: 'Pulled in', K: 'Foes weakened',
  M: 'Mending here', Q: 'You are quick', G: 'Power returns', C: 'Cleansed', W: 'Warded', D: 'Ready sooner',
});
const LINES = `
01-01|More heat keeps the coal bed burning, and no hotter than it was built for.||It burns out by itself.|Keeping a furnace steady
01-02|The ice runs to slush and nobody keeps their feet in it.|The coals go out with a hiss, and everything on you goes out with them.|Step off the wet ground.|Slow thawing, and chilled moulds
01-03|The hot post carries a charge it should not, and it jumps.|The spark lights the coals all at once. Everyone flinches.|Stand clear of the post.|Starting a foundry
01-04|The water goes up as steam and hangs there, thick enough to stop an arrow.|The coals cool and the air by them is fit to breathe.|Walk round the steam, or wait.|Steam engines, and safe quenching
01-05|The seam softens and sags under whoever stands on it.|Stone closes round the fire and gives you its warmth without its bite.|Leave the seam to cool.|Firing clay
01-06|Hot air goes up through the harp and out, and takes them with it.|The flame lies down and runs along the ground at them.|Get out of the lane the air takes.|Kiln draughts, and gliding on warm air
01-07|The dead wood burns off and leaves the bed clean. So are you.|Green growth rings the coals and keeps the heat off you.|Living trees do not catch. Wait for it to fade.|Clearing old growth, and charcoal
01-08|The jar warms, and what rises from it makes strong arms tired.|The draught coats the coals. They sulk, and the smoke of them cleans.|Hold your breath and step back.|Distilling, and putting fires out
01-09|The lamp drinks the heat and gives it back as shelter.|The ward takes the heat in and turns it outward.|It holds only so much.|Heated shelters
01-10|The crust on the weight cracks off and flies.|The loose slag lifts out of the fire and goes where it is sent.|Watch where it will land.|Handling slag
01-11|Smoke fills the frame. It hides nothing that matters, and stops what is thrown.|The dark gathers up the smoke and stands it on end.|A little wind clears it.|Getting people out unseen
01-12|The bowl warms, and so does whoever gave to it.|What you spend stands between you and the fire.|Only what you gave is in it. Step away and it ends.|Warm rooms to recover in
01-13|The air over the screen swims, and blows go wide.|The flame seems to be somewhere else. They strike at that.|Look for the edge that does not move.|Stage light
01-14|Warmth wakes the clock to its next turn.|The fire gives its heat out on the beat.|Wait out the turn.|Tempering to a count
01-15|The engine has steam, and lends you its stride.|The coals are thrown out of the grate, all one way.|Keep away from the grate door.|Driving machines
02-02|Cold mends the ice where it was broken. It stands between you and them.||Go round it.|Keeping cold stores cold
02-03|Ice coats the post and its hum falls. Arms fall with it.|The jolt throws the rime off, and off you too.|Break the ice from the line.|Clearing storm lines
02-04|The cistern skins over, and the wet ground with it. Boots stay where they are.|Water eats the edge of the ice and it all goes slick.|Step off before it sets.|Crossing canals in winter
02-05|The wet seam goes brittle, and cracks like a shout.|Stone props the ice, and the wall of it holds.|Use the sound ground.|Quarrying
02-06|The breath of the harp turns to fog, and feet go careful in it.|The wind rolls the cold along the ground at their ankles.|Get behind a windbreak.|Keeping archives dry
02-07|The bed sleeps under frost, and everything near it grows drowsy.|Leaves close over the ice, and under them it is almost warm.|Warm the bed.|Keeping seed for another year
02-08|Cold slows the drip. What you were waiting for is suddenly ready.|The draught keeps the ice from holding you. You go lightly over it.|Move the jar.|Storing medicines
02-09|Frost on the glass turns one lamp into fifty, and they stand behind them all.|The light finds every crack in the ice at once.|Shade your eyes and step aside.|Finding cracks before they open
02-10|Ice binds to the weight and sends it swinging out.|The block lifts and hangs there, and nothing thrown gets past it.|Do not stand under it.|Moving cold cargo
02-11|Frost shows where they have been, and they know it.|The dark leaves a cold edge on the ground that drags at the feet.|Brush the tracks away.|Searching for what was lost
02-12|The cold keeps what was given from spoiling, and keeps you too.|What you spend holds the thaw just where it heals.|Leave, and it stops.|Keeping what people chose to give
02-13|The screen freezes into a mirror, and it is as hard as one.|A painting of a wall, on a wall of ice. The ice is real.|Put out a hand and touch it.|Showing old things without handling them
02-14|The clock thickens, and so does everything keeping time by it.|The freeze is made to last one beat longer, and it holds them.|Wait for the beat.|Carrying cold goods on time
02-15|Cold stiffens the engine, and all its belts drag.|The press comes down on the ice and it goes off like a bell.|Use the latch meant for getting out.|Cutting ice
03-03|The relay fills to its mark, and hands you what runs over.||It holds only so much.|Balancing a line of relays
03-04|The charge goes through the water and up through their boots.|Water closes the gap in the line, and the line feeds you.|Get out of the puddle.|Testing pumps
03-05|The stone begins to sing, and you can use what it sings.|Crystal carries the pulse from one post to the other, by way of you.|Put it out of tune.|Surveying for ore
03-06|The charge draws a path in the air, and you are already on it.|The wind bends the path before the spark has chosen it.|Step off the lit line.|Feeling a storm come
03-07|A careful jolt, and the bed wakes. So do you.|Moss closes over the cable, and the sting goes out of it.|Cut the line.|Growing things in the dark
03-08|The jar fizzes, and the air near it saps them.|The draught eats at the plate, and its hum turns sour.|Replace the plate.|Plating metal
03-09|The lamp fills and stands round you.|The ward lets its overflow go by the safe road, and takes your troubles along.|Stop it filling.|Lights for a town in the dark
03-10|The weight is charged now, and everything loose leans to it.|The field leans the charge inward, and them with it.|Break its hold, or run early.|Setting instruments
03-11|The spark outlines what was hidden in the frame. They do not like being seen.|Their signals go quiet, and they lose the time.|Nothing hides a blow that is coming.|Private messages, and finding faults
03-12|The pulse keeps time with yours, and steadies it.|What you spend keeps the needle still, and the line gives some of it back.|The handle on the side stops it.|Measuring without harm
03-13|The screen lights up and stops being only painted.|A false call goes down the wire, and they come to it.|Look for where the wire ends.|Theatre, and drills
03-14|The jolt knocks the clock on a notch. You are ready again.|The pulse is made to wait, and then it is your turn.|Wait for it to run down.|Setting clocks to one another
03-15|The engine takes the charge and lends you its speed.|The line goes safely to ground, and the good of it goes to you.|Pull the plug.|Power for workshops
04-04|The water finds its level, and you find yours.||The drain takes what is over.|Storing water for fields
04-05|The channel goes soft and takes hold of their boots.|Earth rises in a low wall at the water's edge.|Go round by the dry side.|Holding back floods
04-06|Spray stands up off the strings in a curtain.|The wind catches the water and stands it up like a sail.|Shelter from it.|Sailing
04-07|The roots drink, and the bed gives back.|Roots hold the wet ground together, and hold them in it.|Let it drain.|Farming
04-08|Water thins what is in the jar until it does no harm, to you or in you.|The water turns. It will not kill them, but they feel it.|Cross somewhere else.|Dosing with care
04-09|The basin fills under the lamp. Drink.|Light goes through the water and takes the bad out of it.|A full filter does no more.|Public fountains
04-10|The water swings round the weight and out, and sweeps them off.|The water curves into a bowl with them in it.|Get out of the bowl.|Ballast
04-11|The water shows every step they take in the dark.|The dark lies on the water, and they misjudge the edge.|Stand still, or stand on stone.|Inspecting canals
04-12|The water takes the weight off you, as long as you want it to.|What you spend goes into the basin and comes back kinder.|Get out of it whenever you like.|Rest, for those who ask for it
04-13|A sheet of water stands in the frame, and a sheet of water is enough.|The picture on the water is never as deep as it looks. Their blows are short.|Disturb the surface.|Festivals
04-14|The water clock reaches its mark, and so do you.|The gate lets all of it go at once.|Keep away from the gate.|Canal locks
04-15|The pipes fill and the engine runs. Keep up.|One stroke of the pump, and a wall of water with it.|Open the valve.|Town water
05-05|Stone on stone, and you behind it.||It is strong only where it is braced.|Mending walls
05-06|The crystal remembers the note, and you come in on it.|One right note, and the stone jumps in its socket.|Lay a hand on it to still it.|Listening for hollow ground
05-07|The bed has something to stand on, and so have you.|Roots go down the seam and come up round their feet.|Cut only what you mean to.|Terraces
05-08|The clay drinks the poison, in the jar and out of it.|The stone etches, and the ground there turns bad to walk on.|Change the filter.|Cleaning water through sand
05-09|The crystal sends the lamp straight into their eyes.|The light finds the flaw, in the stone and in their footing.|Stand in front of the crystal.|Checking stone before building
05-10|The stone ties them to the weight.|The stone lifts, and the ground comes along.|Break the anchor.|Raising bridges
05-11|Stone closes the doorway in the frame, with their feet in it.|The dark goes through the stone for a moment. So can you, nearly.|Wait. It does not stay open.|Repairing vaults, with leave
05-12|The crystal keeps the sound of what was given, and gives it back.|What you spend is set in the stone like a name. It stands by you.|Break the mark and it is over.|Memorials
05-13|A piece of real wall, painted like a wall.|A painted wall over a real one. Only you know which bits are which.|The signs for the way out never lie.|Building stages
05-14|The counterweight drops and the arm comes round.|The weight is let go on the beat.|Put the brake on.|Lifts
05-15|The engine is bolted down at last, and everything behind it is safe.|The ram hits the stone once. The ground does the rest.|Brace the stone.|Building walls again
06-06|The strings find one another's note and it goes through them like a shove.||Lay a hand on the strings.|Playing together
06-07|Pollen goes up off the bed in a cloud you could lean on.|Leaves close round the harp, and the wind is someone else's.|Close the vent.|Shelter belts
06-08|The wind takes the fumes off the jar and straight to them.|The fumes show where the air is going. It is going over them.|Get upwind.|Testing the air in mines
06-09|The chime and the lamp keep the same time, and you with them.|The light falls on the next safe step, and the next.|Stop the chime.|Warnings that the deaf can see
06-10|The sail fills under the weight. Everything near it is lighter.|The air grows heavy on the strings. Walk in that if you can.|Take the sail in.|Launching gliders
06-11|Sound finds them in the dark, and they know you heard.|The dark swallows the echo, and there is quiet enough to think.|Step outside the quiet.|Rooms to practise in
06-12|The rhythm takes up your gift, and your feet.|What you spend keeps the beat going, for everyone.|Leave the circle.|Dancing
06-13|The sound comes from the screen. Something in them answers it badly.|The music seems to be over here. So they come over here.|Find the thing that is really making the noise.|Theatre
06-14|The pendulum takes the wind's time, and you are early.|The tempo goes up. So do you.|Break the beat.|Wind clocks
06-15|The rotor turns and the floor moves with you.|The vent is thrown open, and out they go.|Use the brake.|Airing workshops
07-07|The bed shares what it has, as it always does.||It grows only so far.|Gardens
07-08|The plant drinks the poison, and turns to medicine.|The bed takes the draught and grows something that holds on.|Cut it back.|Growing antidotes
07-09|Leaves close over the lamp and make a small green room.|The bed leans to the light, and you mend beside it.|Thin the leaves.|Greenhouses
07-10|Roots lift the weight and hold it there, in the way.|The bed grows light on its roots, and so do you.|Let it down gently.|Living bridges
07-11|The canopy closes. Nothing comes through it.|The dark goes deep into the leaves and stays there like a wall.|Go round. The danger still shows.|Watching animals
07-12|The graft takes, because you let it.|What you spend goes into the graft, and the graft remembers you.|Take it back whenever you wish.|Healing by graft
07-13|Ivy on the painted garden, and they cannot find the gate.|A garden that is not there, over one that is. They tread badly.|Feel for the real leaves.|Planning gardens
07-14|The bed shows you the season you needed.|One stage of growth, now and not later.|It gives no second harvest.|Teaching farmers
07-15|Living fibre in the joint, and the engine runs easy.|The press trims what should be trimmed, and frees what was caught.|Let the clutch go.|Tools for hands that need them
08-08|The right two things, in the right order. It clears the head.||Mixed any other way they only sit there.|Making medicines
08-09|The draught shows what the lamp has been holding back, and it lets go of it.|Light goes through the jar, and what comes out is clean.|Change the filter.|Testing antidotes
08-10|The fumes hang about the weight, and breathing is work.|The fumes run together into a bowl, and them with it.|Let the air in.|Cleaning up spills
08-11|The stain shows on whatever brushed against the dark.|What you cannot see on the ground is still on the ground.|Wash it off.|Finding who was there
08-12|The bowl tells you what ails you, and takes it.|What you spend steadies the dose until it is a cure.|Stop whenever you want.|Trying a cure on yourself and no other
08-13|The paint runs, and something in it gets into their eyes.|A picture of what is in the jar, and how to be rid of it.|Read the label. It is never painted over.|Teaching chemistry
08-14|The drip and the clock fall in step, and everything near them slows.|The jar lets out a little, and a little, and a little.|Flush it through.|Medicine by the hour
08-15|The draught eats the face of the press, and the smell of it takes the fight out of them.|The seal comes down, and whatever it was stays in the jar.|Use the other seal.|Gear for bad air
09-09|Two wards share what there is, and it goes further.||Two are not twice as strong. Go round the side.|Keeping wards
09-10|The light goes through the lens and comes back more than it went.|The lens turns until the lamp is pointing at you, kindly.|Stand in front of the lens.|Looking at stars
09-11|The light finds the edge of the dark, and they are on the wrong side of it.|The dark takes the glare off, and leaves a wall of it.|Move past the light.|Keeping a private place private
09-12|The ward takes up what you gave, and closes over the wound.|What you spend goes into the lamp. It burns for you.|Blow it out and it is over.|Sitting with the sick
09-13|Too much light on the screen, and they see only that.|The picture of the lamp is brighter than the lamp.|Look for the maker's mark.|Lessons
09-14|The clock holds the light, and gives it when asked.|The lamp lets its light go on the hour. It is the hour.|Stand out of it.|Safety doors
09-15|The engine lifts its shield with the light in it.|The plate swings round in front of the lamp, and of you.|Go round the edge of it.|Rescue work
10-10|Two pulls meet in the middle, and nobody there is going anywhere.||Break one of them.|Lifting things level
10-11|The far side of the frame holds steady, and it is a short step.|The way opens under the weight. You are quicker than you were.|It always lets you back.|Travel, with leave
10-12|Your gift weighs more than it did, and stands round you.|What you spend steadies the scale, with you on it.|Step off.|Endurance
10-13|The real pieces of the stage slide in, and they slide with them.|They see a slope where there is none, and lean.|Feel with your feet.|Showing how the sky moves
10-14|The hand drags on its track, and so does everyone.|The weight goes round on the clock's time, which is slow.|Stop the track.|Moving cargo on time
10-15|The frame is heavy now, and every step in it costs.|The frame kicks, once, in one direction.|Use the brake.|Carrying great loads
11-11|The dark folds over on itself and is as good as a wall.||Go in and look.|Screens for privacy
11-12|What you gave is kept where nobody can hurt it. Nor you.|The key is your own, and it opens one thing: what was wrong with you.|Take the key back.|Keeping the names of the dead
11-13|The dark comes down behind the picture, and they swing at the picture.|A false door in the dark, and it takes an arrow as well as a true one.|The false one always has a mark.|Mysteries, on a stage
11-14|The way is open for a moment. Go.|The way opens when it said it would.|Wait, and it shuts.|Safe roads at set hours
11-15|The engine goes quiet, and they do not see it until it is theirs.|Something moves in the dark, and the dark comes with it.|Follow the dust.|Moving goods quietly
12-12|The bowl keeps count of what you gave, and gives you that and no more.||It never pays back more than it was given.|Ceremony
12-13|Your gift stands up in the screen in the shape you chose.|They see you as you would be seen, and it is a hard thing to strike.|Take the mark down.|Being seen as you are
12-14|What you gave is given back slowly, with the clock.|The gift waits, and comes when it is needed.|Once given it is given.|Slow healing
12-15|The engine takes your strength and hands it back as speed.|The frame carries you a little. It is your own strength that does it.|It lets go the moment you do.|Help for those who cannot walk far
13-13|Two pictures, one wall. The wall is enough.||Look behind it.|Plays
13-14|They see it all again, and are ready for what has already happened.|The scene plays over, and they cannot place you in it.|Find the lantern throwing it.|Learning from what went wrong
13-15|The drawing shows the engine one hand to the left of where it is.|The painted fist has a real one inside it.|Touch the latch. The latch is real.|Showing how things fit
14-14|Two clocks, one hour, and it is a long one.||Break either.|Setting a whole town's clocks
14-15|The stroke is held back, and held back, and let go.|The press strikes the hour, and you are ready.|Stop it before it is let go.|Safe machines
15-15|All the force there is, once.||Get out of its line.|Weighing and testing
`;
const WORDS = Object.fromEntries(LINES.trim().split('\n').map((l) => { const [id, a, b, ends, use] = l.split('|'); return [id, { a, b, ends, use }]; }));
const nn = (n) => String(n + 1).padStart(2, '0');
/** The words for element i striking the piece of element j: {line, ends, use}. */
export function wordsOf(i, j) { const w = WORDS[i <= j ? `${nn(i)}-${nn(j)}` : `${nn(j)}-${nn(i)}`]; return { line: i <= j ? w.a : w.b, ends: w.ends, use: w.use }; }
export const PAIRS = Object.keys(WORDS);

/** An element's name, as the page heads it. */
export const title = (i) => ELEMENTS[i][0].toUpperCase() + ELEMENTS[i].slice(1);

/** Elements that meet, the first time each pair does; and the welcome of an Oath, however it was come by. */
export function tellMeetings(ui) {
  const { ctx, gs } = ui;
  ctx.bus.on('net:ev', (payload) => {
    const e = payload?.e ?? payload; if (!gs.inGame) return;
    // What just happened, said where it happened. The open sky is the player's: a far-off answer keeps its words to itself.
    const cry = e?.type === 'meet' ? (e.op === 'stop' ? 'Stopped' : CRY[e.kind]) : e?.type === 'rite' && gs.isSelf(e.id) ? { raise: 'Break this', break: 'Broken' }[e.op] : null, me = gs.pos();
    if (cry && Math.hypot(e.x - me.x, e.z - me.z) < 24) ctx.bus.emit('combat:floater', { x: e.x, y: ((e.type === 'meet' ? ctx.net?.entities?.get?.(e.id)?.y : null) ?? me.y ?? 0) + 2.2, z: e.z, text: cry, kind: 'status', own: gs.isSelf(e.by ?? e.id) });
    if (e?.type === 'meet' && e.first && gs.isSelf(e.by) ) { const m = MATTER_BY_SUB[e.sub]; ui.toast(`${title(e.el)} meets the ${m.name}. ${wordsOf(e.el, m.i).line} ${DOES[e.kind]}`, 'good', 8000); }
    if (e?.type === 'rite' && e.op === 'received' && gs.isSelf(e.id)) ui.notify?.celebrate?.({ kind: 'chapter', kicker: e.way === 'work' ? 'By work' : 'By trial', title: `Received into ${e.name}`, sub: e.mine ? 'Your own people have seen what you can do.' : 'You have your first footing here. Your own Oath is still your own.', oath: OATH_BY_ID[e.oath] });
  });
}
