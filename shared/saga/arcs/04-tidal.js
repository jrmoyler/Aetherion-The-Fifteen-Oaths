// The Tidal Covenant: what water costs, and who is allowed to owe it.
import { arc, quest, talk, scout, kill, hunt, bring, camp, hold, help, choose } from '../rules.js';

export default arc({
  id: 'tidal', oath: 'oath-04', lvl: 20, title: 'The Undertide Ledger',
  sites: {
    spring: { name: 'Kavi\'s spring', d: 320, a: 60 }, sluice: { name: 'Brackensluice', d: 400, a: 20 },
    ferry: { name: 'the ferry stage', d: 350, a: 100 }, nursery: { name: 'the kelp nursery', d: 460, a: 45 },
  },
  quests: [
    quest('tidal-1', 'A Cup With a Number On It', 'quartermaster',
      'Every household that draws from the aqueduct has a page here. Litres drawn, silver owed. Most pages balance. Then there are forty cups a day going out of the hill spring to people who do not have a page, and the Quay wants to know who they are. I want to know a little less than that. Would you go and be thirsty up there?',
      [
        scout('spring', 'Drink at the hill spring', 'There is a queue. Nobody in it looks at you. A man with rolled sleeves hands you a tin cup with a number scratched on it, waits until you have finished, washes it and gives it to the next person. That is Kavi Sen. He has not asked who you are, and he would clearly like it if you did the same.'),
        kill('common', 8, 'Clear the serpents out of the spring gully', 'A girl who had been pretending not to be frightened comes down and picks up the snake you left. "Can we eat it?" she asks. You find that you do not know.'),
        talk('chronicler', 'Speak to Kavi Sen in the city', 'You were quiet up there, thank you. They have no papers. Some of them have no papers because we washed the papers off them, when the lower sluices were opened to save this quarter. So when the Quay asks me who these people are, I say: ours.'),
      ], { xp: 1.2, gold: 50 }),
    quest('tidal-2', 'Interest', 'oathkeeper',
      'Let me say how it stands and you may dislike me afterwards. The aqueduct is held up by repayments. If a page is never paid, a pipe is never mended, and it will be a poor quarter\'s pipe, because it always is. Kavi thinks I count people. I count joints. There are nine thousand, and I know which ones weep.',
      [
        scout('sluice', 'See the weeping joints at Brackensluice', 'Water stands in the lane. A family has laid a door across it and put flowerpots along both sides as if it were a bridge that had always been there. The page number of the house is painted by the bell. The sum beside it has been repainted so many times that it stands out from the wall.'),
        bring('artisan', { 'raw-4': 6, ore: 5 }, 'Bring marine fibre and ore to repack the joints', 'Eleven joints off the list. I could kiss you. I shall put it on someone\'s page as "materials" and forget whose.'),
        talk('oathkeeper', 'Tell Elen Voss what the sum looked like', 'The original debt on that house was for a christening. Two barrels. It has been paid, I think, five times over. The interest was my grandfather\'s idea. It rebuilt the harbour. I do not know how to say both of those things in one breath.'),
      ], { after: 'tidal-1', xp: 1.2, gold: 50 }),
    quest('tidal-3', 'The Bridge Toll', 'warden',
      'There has been a ferry as long as there has been a river. Now the Quay will have a bridge, with a toll, and the ferry families have cut the mooring lines of the survey boat. Nobody hurt. I should arrest somebody. I would much rather somebody did something clever.',
      [
        scout('ferry', 'Go down to the ferry stage', 'The oldest ferrywoman is Benna. She rows you over and back for nothing, so that you will have been rowed. "The bridge is a good idea," she says in the middle, resting. "I would cross it. I am seventy-one. Ask them who takes the ones who cannot pay. I always did it at dusk, so they need not be seen."'),
        hold('ferry', 75, 'Hold the stage while the boats come in', 'All the boats are in. Benna counts them twice, and then once more for the survey boat, which she has tied up next to her own.'),
        choose('tidal-toll', 'oathkeeper', 'Bring an answer to Elen Voss', 'The bridge will carry grain in weather that sinks boats. I will not apologise for it. But tell me what you think I have not counted.', {
          bridge: { label: 'Build it, with no toll at dusk', hint: 'Grain moves in winter. The ferry families lose their living, though not their customers.', say: 'Free from the evening bell. The clerks will ask why, and I will say it saves on lamp oil.', d: 8 },
          ferry: { label: 'Keep the ferry and wait on the bridge', hint: 'The families keep the river. In a bad month some grain will not cross.', say: 'Then I shall need Benna to teach a dozen people what she knows, before the winter proves you wrong.', d: { 'oath-04': 5, 'oath-11': 5 } },
        }),
      ], { after: 'tidal-1', xp: 1.2, gold: 50 }),
    quest('tidal-4', 'Forty Without a Page', 'chronicler',
      'The Quay has asked for the names. Politely. If I give them, forty people get a page each, and a debt each, and a visit. If I do not, the spring is "unlicensed" and they cap it. Would you talk to the people themselves? I find I have started deciding for them, and I promised I would not.',
      [
        scout('spring', 'Ask the people at the spring', 'They talk for a long time. A roofer wants a page, because without one he cannot be paid. A woman with twins says that the last time she was on a list, the list came to the door. The girl from the gully wants to know whether you have to pay for the page itself.'),
        choose('tidal-names', 'oathkeeper', 'Answer the Quay\'s letter', 'I sent the letter because the law obliges me. I would be glad of a reply that let me stop.', {
          some: { label: 'Names of those who want a page', hint: 'The roofer can work. The others are plainly missing from the list, and the Quay can count.', say: 'Fourteen names and a gap. I can read a gap. I shall choose to read it slowly.', d: 6 },
          none: { label: 'No names. A count, and nothing else', hint: 'Nobody can be visited. Nobody can be paid either.', say: 'Forty persons, thirsty. That is a figure I can enter. The roofer will be cross with you.', d: { 'oath-04': 3, 'oath-11': 5 } },
        }),
      ], { after: 'tidal-2', xp: 1, gold: 40 }),
    quest('tidal-5a', 'The Roofer\'s First Page', 'artisan',
      'You sent me a roofer with a clean new page. He is good. He is so good that I have three buildings half open to the sky and a storm of skitterers coming up the gutters after the warm. He will not come down. He says it is the first job he has had in his own name.',
      [
        hunt('sluice', 'veteran', 3, 'Get the skitterers off the rooftops at Brackensluice', 'He never stopped hammering. "Is it safe?" he calls, when it has been quiet for some time.'),
        bring('artisan', { timber: 10, stone: 4 }, 'Bring battens and slate before the rain', 'Dry. He has scratched his name under a slate where nobody will ever see it. I pretended to be looking at the weather.'),
      ], { after: 'tidal-4', when: { did: { 'tidal-names': 'some' } }, xp: 1.1, gold: 50 }),
    quest('tidal-5b', 'After the Evening Bell', 'chronicler',
      'He was cross. The roofer. He said a count cannot hold a hammer. So we are doing it the old way, which is that he works at night, and I vouch for him to a man who pretends not to see me. It would go better if the lane were not full of wraiths.',
      [
        hunt('sluice', 'veteran', 3, 'Clear the drowned wraiths from the lane', 'A lantern goes on moving along the ridge of the roof, stopping, then moving. At some hour of the night it is joined by a second.'),
        camp('sluice', 45, 'Keep watch in the lane till he comes down', 'He comes down at first light and gives you a coin. You begin to refuse. He looks at you until you take it.'),
      ], { after: 'tidal-4', when: { did: { 'tidal-names': 'none' } }, xp: 1.1, gold: 40 }),
    quest('tidal-6', 'The Debt Leviathan', 'oathkeeper',
      'My grandfather made one more thing besides the interest. He bound a guardian in the Undertide to hold the ledger, and told it to keep whatever was owed. It has lain across the food channel since the spawning began, and the barges cannot pass. I believed it was being cruel. Kavi says I should go and look at what it is lying on.',
      [
        scout('nursery', 'Look at what the Leviathan is lying on', 'Under the great coils the kelp is thick with fry, thousands of them, silver, turning together. The barges would have gone straight through. It has been counting them. You can hear it. It is somewhere past sixty thousand, and it does not want to be interrupted.'),
        hunt('nursery', 'boss', 1, 'Turn the Debt Leviathan from the channel', 'It gives ground at last, a length at a time, always on the side away from the nursery. The barges go through at walking pace. Above the kelp the great head sinks down again, and goes back to one.', { name: 'The Debt Leviathan' }),
        help(3, 'Make the bank safe until the fry have gone downriver', 'On the third evening the whole channel turns silver and empties itself toward the sea.'),
        talk('oathkeeper', 'Tell Elen Voss what it was counting', 'Whatever was owed. He told it to keep whatever was owed. And it looked about and decided that was fish. I have run this city on that man\'s arithmetic for twenty years, and the only one who understood him was the monster.'),
      ], { after: ['tidal-3'], when: { any: [{ done: 'tidal-5a' }, { done: 'tidal-5b' }] }, xp: 1.6, gold: 110, gear: 'rare', shards: 1 }),
    quest('tidal-7', 'What Is Owed', 'oathkeeper',
      'I have taken down the ledger, all of it. It fills the floor. I walked on it in my stockings, looking for the place where it stops being fair. There is no line. I hoped for a line.',
      [
        talk('chronicler', 'Ask Kavi Sen what he would accept', [[{ did: { 'tidal-names': 'none' } }, 'I would accept being bored. I would like the spring to be a spring. I do not need her to be sorry; she is the only one in that building who ever came up and looked. You kept the names back. I have not forgotten it.'], 'I would accept being bored. I would like the spring to be a spring. Fourteen people have a page now, and nobody has been visited. I check every evening. I should like to stop checking.']),
        choose('set-04', 'oathkeeper', 'Settle the ledger with Elen Voss', 'Pipes are not sentimental. Whichever you pick, tell me how the ninth thousand joint gets mended.', {
          cancel: { label: 'Cancel it all, and fund the pipes by levy', hint: 'Every page is cleared. Those who never owed will pay toward those who did.', say: 'Everyone pays for water, and nobody owes for it. The merchants will howl. They have lovely pipes. Let them howl near the pipes.', d: 10, lean: 'liberation' },
          cap: { label: 'Cap the interest and open the books', hint: 'Old debts end at twice the first sum. Anyone may read any page of the Quay\'s own.', say: 'Twice. Then it stops, whatever my grandfather says. And let them read. I have nothing to hide but the handwriting.', d: 10, lean: 'restoration' },
          service: { label: 'Work in place of silver, at the debtor\'s choosing', hint: 'The joints are mended by those who owe. The Covenant keeps the books, and the call on their time.', say: 'They choose the work and the hours. And I hold the rota. You see that I hold the rota. Good, so long as somebody has seen it.', d: { 'oath-04': 12, 'oath-12': 3 }, lean: 'dominion' },
        }),
      ], { after: 'tidal-6', xp: 1.6, gold: 130 }),
    quest('tidal-8', 'Two Barrels', 'chronicler',
      'You remember the house with the door laid across the puddle? They have had another christening. They sent up to the Quay for two barrels, and then the whole family stood about, not saying anything, waiting to hear what it would cost.',
      [
        scout('sluice', 'Take the barrels to Brackensluice', [[{ did: { 'set-04': 'cancel' } }, 'You tell them it costs nothing. The grandmother asks you to say so again, with the neighbours listening. The lane is dry. They have kept the door and the flowerpots where they were.'],
          [{ did: { 'set-04': 'cap' } }, 'You tell them the price, and that it can never become more than twice that. The grandmother has you write it on the wall under the old sum. The old sum she leaves. "So they can see," she says.'],
          'You tell them it can be worked off. The father has already put his name down for the joint in his own lane, first thing Monday. He is pleased. The grandmother watches the clerk write it, and says nothing, and pours you a cup.']),
        talk('chronicler', 'Bring Kavi a slice of the cake', [[{ did: { 'tidal-toll': 'ferry' } }, 'It has come by ferry. I can tell, it is damp. Benna has six pupils now, and they are all terrified of her.'], 'It has come over the bridge. Benna walked across it on the first evening, after the bell, very slowly, down the exact middle. Then she went home and mended a net.']),
      ], { after: 'tidal-7', xp: 0.9, gold: 50, gear: 'rare' }),
  ],
});
