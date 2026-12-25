// The Kiln Oath: whose safety the armament ledgers pay for.
import { arc, quest, talk, scout, kill, hunt, bring, camp, hold, help, choose } from '../rules.js';

export default arc({
  id: 'kiln', oath: 'oath-01', lvl: 8, title: 'The Safest Spillway',
  sites: {
    spill: { name: 'the lower spillway', d: 300, a: 40 }, ash: { name: 'Ashbridge', d: 420, a: 95 },
    vent: { name: 'the seventh vent', d: 380, a: 200 }, quench: { name: 'the Quench Below', d: 460, a: 300 },
  },
  quests: [
    quest('kiln-1', 'Seven Vents, One Closed', 'chronicler',
      'You have good boots. Mine melted on the inspection stair, which was cool enough to eat lunch on last month. Six vents are open under this city and the seventh is sworn to be. I would like somebody who does not owe me money to go and look.',
      [
        scout('vent', 'Look at the seventh vent', 'The vent is shut. It was not shut by accident: the wheel is chained, and the chain is new and well oiled. Someone has chalked a load figure beside it, then rubbed it out with a sleeve.'),
        kill('common', 6, 'Drive the ember hounds off the hot ground', 'With the pack gone you can hear it. Under the rock, where the seventh vent should be breathing, something is knocking slowly on a pipe.'),
        talk('chronicler', 'Tell Ivo Serr about the chain', 'A chain. Well. If the seventh is shut then the pressure goes to the next lowest place, and the next lowest place is a spillway with a workshop built on it. Nice workshop. Good light. Mine.'),
      ], { xp: 1, gold: 20 }),
    quest('kiln-2', 'What Will Carry the Load', 'oathkeeper',
      'Ivo sent you. Good, he is worth listening to and tiresome to hear. The seventh vent is chained on my order. Open it and Ashbridge breathes sulphur for a month. Keep it shut and the lower spillway takes the surge. I have a third way, and it needs braces I do not have. Bring me stock and I will show you the figures.',
      [
        bring('artisan', { ore: 8, timber: 6 }, 'Bring ore and timber for spillway braces', 'Sound metal. I will not ask which camp had it. These go under the spillway tonight, and tomorrow you can tell people you have held up a mountain.'),
        scout('spill', 'See the braces set at the lower spillway', 'The crew sets your braces by lamplight. One of them points up the slope. Ivo\'s workshop sits square on the only rock here that has never cracked. If the city wanted a safe relief channel, it would run through his front door.'),
        talk('oathkeeper', 'Ask Mara Venn what she means to do', 'You saw where it stands. I taught him to forge in that room. I have written the order to clear it four times and I am a coward each time I reach the signature. Now you know something about me. Try to use it well.'),
      ], { after: 'kiln-1', xp: 1.1, gold: 25 }),
    quest('kiln-3', 'The Column With No Name', 'quartermaster',
      'I keep the stores, so I keep the sums, and one column has no heading. Money comes in from it every quarter and goes straight out to the vents. Eleven hundred last season. I asked the Oathkeeper where it comes from and she told me it was raining. We live in a volcano.',
      [
        scout('ash', 'Follow the unmarked wagons to Ashbridge', 'The wagons are at Ashbridge, under canvas. You lift a corner. Breastplates, spear sockets, a crate of siege hinges, all with the maker\'s mark filed off. The driver watches you look. "It pays for the vents," she says. "Everybody at the foundry knows. Nobody has told Ivo, because he would stop eating."'),
        hold('ash', 60, 'Something has followed the warm metal. Keep it off the wagons', 'The hounds break and run. The driver counts her crates, then her crew, then notices the order she did it in and does not say anything for a while.'),
        choose('kiln-ledger', 'oathkeeper', 'Bring what you know to Mara Venn', 'Arms, yes. To four buyers, none of them saints. Every vent you have walked past was relined with that money. If the city learns it, the sales stop, and the relining stops with them, two winters short. So. You are holding my ledger. What will carry the load?', {
          publish: { label: 'The city should read it', hint: 'Ivo and the crews learn the truth now. Mara loses her cover, and some of her friends.', say: 'Then I will read it out myself, in the yard, at shift change. I would rather be hated for the right figures.', d: 4 },
          quiet: { label: 'Keep it until the vents are lined', hint: 'The work is finished sooner. You become one of the people who knew.', say: 'Two winters. I will hold you to it, and you will hold me to it, and neither of us will sleep especially well.', d: 8 },
        }),
      ], { after: 'kiln-2', xp: 1.2, gold: 30 }),
    quest('kiln-4a', 'Shift Change', 'chronicler',
      'She read it out. No excuses, no music. Half the yard walked off. The other half are at the seventh vent with bolt cutters, and I would be with them, except that I have done the arithmetic and if they cut that chain today the braces will not hold. Will you get there before the clever ones do?',
      [
        hold('vent', 70, 'Keep the vent from being forced while the crews argue', 'A furnace hand named Pol lowers his cutters. "My brother was at Meltgate when somebody came through the wall," he says. "He says the spears were good spears." He sits down on the chain. After a time others sit down with him.'),
        help(2, 'Make the road safe for the crews going home', 'They walk back in twos and threes. Nobody has forgiven anybody. The braces hold.'),
        talk('chronicler', 'Tell Ivo the chain held', 'Good. I have been thinking about anger, which is a bit like a casting. Pour it too early and it is all holes. I am going to go and shout at Mara properly once I have worked out what I want her to do afterwards.'),
      ], { after: 'kiln-3', when: { did: { 'kiln-ledger': 'publish' } }, xp: 1.2, gold: 30 }),
    quest('kiln-4b', 'A Good Spear', 'warden',
      'The Oathkeeper says you can keep your mouth shut, so here is something to keep it shut about. One of the four buyers has not been paying. He has been arming a slag golem yard instead, using our plate, on our side of the ridge. If those pieces turn up with our file marks on them, everyone will know in a day.',
      [
        hunt('quench', 'veteran', 3, 'Break the plated golems at the Quench Below', 'The plate comes off in your hands, still warm. You can see where the maker\'s mark was, because the metal around it was filed by somebody careful, who was ashamed.'),
        bring('artisan', { stone: 6, ingot: 1 }, 'Bring stone and an ingot to seal the yard', 'We melt the lot tonight. I was apprenticed under Ivo, you know. He asked me yesterday why I had gone so quiet.'),
        talk('chronicler', 'Ivo Serr is asking for you', 'My apprentice is a poor liar, which is to her credit. She told me. She also told me that you knew. I am not going to shout. I did want to see what your face did.'),
      ], { after: 'kiln-3', when: { did: { 'kiln-ledger': 'quiet' } }, xp: 1.2, gold: 45 }),
    quest('kiln-5', 'The Blade That Would Not Cut', 'artisan',
      'You have met the novice, Hesk? He failed his ceremonial blade. It bent at the consecration, in front of his mother. He has been in the coal store since. The trouble is, I looked at the blade, and it is a beautiful piece of steel. It is just not a sword. Take it where it might be useful, would you?',
      [
        bring('artisan', { hide: 3, bone: 2 }, 'Bring hide and bone for a proper grip', 'There. Two hands instead of one. Now it is a pry bar with ideas.'),
        scout('spill', 'Try the blade on the jammed spillway gate', 'It takes the full weight of the gate and bends, exactly as it did at the consecration, and does not break. Behind the gate a maintenance crew of three have been sharing one lamp since yesterday. The first one out kisses the steel and burns her lip.'),
        talk('trainer', 'Tell the drill hall what Hesk has made', 'We hang the ceremonial blades above the door. I am moving one along to make room. Do not tell the boy until it is up, or he will want to do it again better.'),
      ], { after: 'kiln-2', xp: 0.9, gold: 20, gear: 'uncommon' }),
    quest('kiln-6', 'The Furnace Witness', 'oathkeeper',
      [[{ did: { 'kiln-ledger': 'publish' } }, 'There is a machine in the Quench Below that my predecessors built to remember every order given about the vents. It has heard the ledger read aloud and it has decided that all my orders are void. It is shutting valves. I cannot say it is wrong. I can say people live downhill.'],
        'There is a machine in the Quench Below that my predecessors built to remember every order given about the vents. It has compared what I said to the city with what I did, and it has stopped obeying me. It is shutting valves. It is a very well made machine.'],
      [
        scout('quench', 'Go down to the Quench Below', 'Rows of tally marks climb the wall, one for every order. The Furnace Witness has scratched through the last eleven years of them. It turns a grille toward you that glows like an open door.'),
        hunt('quench', 'boss', 1, 'Bring the Furnace Witness to rest', 'It kneels and its fire goes down to a coal. In the ash tray beneath it, in very small letters, it has written every name of every worker lost below the seventh vent. The city\'s own list is nine names shorter.', { name: 'The Furnace Witness' }),
        choose('kiln-names', 'chronicler', 'Take the nine missing names to Ivo Serr', 'Nine. I knew three of them. They were struck off the list because the families had been paid to be quiet, I expect. They may still want the money and the quiet. Or their names on a wall. We cannot ask the wall.', {
          wall: { label: 'Carve all nine', hint: 'The dead are counted. The families were not asked.', say: 'I will cut them deep. If a daughter comes to complain I will make her tea and hand her the chisel.', d: 4 },
          ask: { label: 'Ask the nine families first', hint: 'It takes longer, and some may refuse.', say: 'Slower. Yes. Six will say carve it and three will slam the door, and then we shall have a wall that is honest about that as well.', d: 6 },
        }),
      ], { after: ['kiln-3', 'kiln-5'], when: { any: [{ done: 'kiln-4a' }, { done: 'kiln-4b' }] }, xp: 1.5, gold: 60, gear: 'rare', shards: 1 }),
    quest('kiln-7', 'What the Vents Are Worth', 'oathkeeper',
      'It has to be decided, and I am the wrong person to do it alone. I have been the wrong person for eleven years. Walk the spillway with me in your head once more, listen to Ivo, then come and tell me how this city pays for staying alive.',
      [
        camp('spill', 40, 'Sit out a watch on the lower spillway', 'You sit where the braces are. Heat comes up through the rock like something asleep. A crew passes and one of them leaves half a loaf beside you without comment.'),
        talk('chronicler', 'Hear Ivo Serr', [[{ did: { 'kiln-ledger': 'quiet' } }, 'You kept her secret, so you know what a secret costs per month. Good. That is a figure I could not have got from anyone else. My workshop can go. I have moved the good anvil already. But I want something in writing that is not a chain.'],
          'My workshop can go. I have moved the good anvil already. The view was the only thing I could not carry. What I want is something in writing that is not a chain.']),
        choose('set-01', 'oathkeeper', 'Settle the matter with Mara Venn', 'Three proposals. I have costed them all, and every one of them hurts somebody I like.', {
          convert: { label: 'Turn the arms furnaces to civic work', hint: 'No more armament money. The last two vents will be lined slowly, by levy and by volunteers.', say: 'Pipe, plough and pry bar, then. We will be poor for a while. I have been worse things.', d: 10, lean: 'liberation' },
          charter: { label: 'A published charter for mixed work', hint: 'Arms are still sold, but openly, and the city can see every buyer and refuse one.', say: 'Every sale nailed to the yard door with my name under it. That will thin out the buyers. Perhaps that is the point.', d: 10, lean: 'restoration' },
          compact: { label: 'A bounded defence compact', hint: 'The Kiln arms its neighbours under oath, for defence, at a fixed yearly sum. The vents are safe soonest.', say: 'One buyer, sworn, and a ceiling on the numbers. It is a leash on the furnace. Someone will have to keep hold of the other end.', d: { 'oath-01': 10, 'oath-07': -5 }, lean: 'dominion' },
        }),
      ], { after: 'kiln-6', xp: 1.5, gold: 80 }),
    quest('kiln-8', 'Lunch on the Stair', 'chronicler',
      [[{ did: { 'set-01': 'convert' } }, 'Come and see. We have turned the big furnace over to drainpipe. It is the least glorious object I have ever loved. Hesk has the first length on a stand, as if it were a crown.'],
        [{ did: { 'set-01': 'compact' } }, 'The compact is signed, the money is in, and the lining went up in a month. It is very good lining. There are wagons at the Graft border too, sworn for defence. I counted them. I expect the Graft counted them as well.'],
        'The charter is on the yard door. Forty people read it the first morning. One buyer read it as well, put his hat back on, and left. Mara nearly smiled. I have a sketch of it.'],
      [
        scout('vent', 'Go back to the seventh vent', [[{ did: { 'set-01': 'convert' } }, 'The chain is gone. The new lining stops two thirds of the way down, and a rota of volunteers is pinned up beside it with far more names than places.'], 'The chain is gone. The vent breathes, slow and even, and the inspection stair is cool enough to sit on. Someone has left a melted boot there as a monument.']),
        talk('chronicler', 'Have lunch with Ivo Serr', [[{ did: { 'kiln-names': 'wall' } }, 'A woman came about the wall. She did not want tea. She put her hand flat over one of the names and stood there until the shift changed, and I could not tell you whether we did right by her. Here. Eat.'], 'Seven names on the wall, in the end, and two blank places. People ask about the blanks more than the names. Here. Eat.']),
      ], { after: 'kiln-7', xp: 0.8, gold: 30, gear: 'uncommon' }),
  ],
});
