// The Impulse Foundry: who may press the red lever, and who owns what the machine saves.
import { arc, quest, talk, scout, kill, hunt, bring, camp, hold, help, rift, choose } from '../rules.js';

export default arc({
  id: 'gear', oath: 'oath-15', lvl: 24, title: 'The Red Lever',
  sites: {
    shift: { name: 'Handshift', d: 330, a: 170 }, line: { name: 'the ninth line', d: 380, a: 230 },
    idle: { name: 'the Idle Assembly', d: 450, a: 200 }, yard: { name: 'the offcut yard', d: 300, a: 120 },
  },
  quests: [
    quest('gear-1', 'A Lever Painted Red', 'chronicler',
      'Una Brin, repairs. That is my hand, you can shake it, it is only the first two fingers that do not do anything. There is a red lever at the end of each line. You pull it and it all stops. I put them in. Last month somebody on the ninth pulled hers, because a lad\'s sleeve was caught, and nothing stopped. Go and have a look behind the panel for me? They have changed the locks.',
      [
        scout('line', 'Look behind the panel on the ninth line', 'The lever is there, and it is bright and clean. Behind the panel, its cable runs down a hand\'s breadth and ends in a neat brass cap. On the cap somebody has stamped a part number. It is not sabotage. It is a component. It has been ordered in, by the box.'),
        kill('common', 9, 'Clear the rail hounds from around the line', 'The lad with the sleeve is sweeping up at the far end. He still has the arm. He waves it at you, to show you.'),
        talk('chronicler', 'Give Una Brin the part number', 'Cap, blanking, brass. Four hundred off. Somebody sat down with a cup of tea and filled in a form for that. I have known Tarek for twenty years, and I would bet you my good hand that he has not seen this. That is not a defence.'),
      ], { xp: 1.2, gold: 60 }),
    quest('gear-2', 'What It Saves', 'oathkeeper',
      'I had not seen it. I have now. I signed for "line efficiency, sundries". I am Tarek Voss, I build things that lift other things. Before the ninth line, a woman of forty here had the back of a woman of seventy. Now one person can move what took thirty, and the thirty have not been crushed by it. I am proud of that. I am trying to find out what else I am.',
      [
        talk('quartermaster', 'Ask where the thirty went', 'Where do you think? Down in Handshift, being saved. The line saves nine hundred hours a week. I have looked for those hours all through the accounts. They are there. They are called "surplus", and they have got a new roof on the east wing.'),
        scout('shift', 'See what has been saved at Handshift', 'It is the middle of the working day and the streets are full of people with good strong hands. A man is teaching a class in the square, on how to repair a kettle. Forty have come. There is only the one kettle, and they pass it round.'),
        talk('oathkeeper', 'Tell Tarek Voss about the kettle', 'One kettle. There are nine tonnes of offcuts in my yard that would do for kettles, and I have a man there with a dog to stop them getting at it. I shall have to go and have a word with the dog.'),
      ], { after: 'gear-1', xp: 1.2, gold: 60 }),
    quest('gear-3', 'Offcuts', 'artisan',
      'He has unlocked the yard. That is good, that is very decent. Only nobody has been in the back of it for three years, and the drones have been sorting it in there, by themselves, with no one to tell them what for. They have made something out of it. I do not think that it is a kettle.',
      [
        hunt('yard', 'elite', 1, 'Take the sorted thing apart', 'It is built out of hands. Every worn gripper and glove form and finger joint that was ever thrown out, all set to rights again, and each one opening and closing. It was not attacking you, you come to think, so much as trying to show you that they worked.'),
        bring('artisan', { 'raw-15': 6, ingot: 2 }, 'Bring bearings and ingots for the repair school', 'That will do for sixty kettles, or for one very small crane. They have voted. They want the crane.'),
        choose('gear-school', 'chronicler', 'Tell Una Brin what the school should be', 'They want to put a sign on it. Tarek has offered to pay for it, with the Foundry\'s name over the door. Half of them say it is about time. The other half have thrown the kettle at me.', {
          foundry: { label: 'Take the money, and the name', hint: 'Proper tools by next week. It will teach what the Foundry needs taught.', say: 'I will hang it a bit crooked. It is a repair school. Someone can come and learn on it.', d: 9 },
          own: { label: 'No name but its own', hint: 'It belongs to Handshift. It will be short of everything for a long time.', say: 'We have already got a name, it turns out. They had chalked it on the crane. "The Other Thirty."', d: { 'oath-15': 5, 'oath-13': 3 } },
        }),
      ], { after: 'gear-2', xp: 1.3, gold: 65 }),
    quest('gear-4', 'Idle', 'warden',
      'They have come out. The entire ninth line, and the seventh, and the canteen. They are in the assembly hall, sat on the floor with their arms folded, and the lines are running with nobody on them. That is what frightens me. They downed tools and the tools have carried on. I have been told to clear the hall. I would like to be told by somebody else.',
      [
        scout('idle', 'Go into the Idle Assembly', 'Two hundred people sit in rows on a clean floor. Over their heads the gantries go back and forth, lifting nothing, setting it down, and going back for more. An old woman pats the floor next to her. "We were wondering if they\'d notice," she says. "The management noticed. We meant them." She points up.'),
        choose('gear-strike', 'oathkeeper', 'Take the strikers\' demand to Tarek Voss', 'They want the cap off and the lever live. Yes. Of course, by tonight. And they want it so that nobody can fit a cap ever again, me included, and I have bridges on that line. There is a hospital roof. If any one person can stop it, for any reason, then some day someone will, at just the wrong time.', {
          lever: { label: 'Any hand on any lever, always', hint: 'No sleeve is ever caught again. The hospital roof will be late, and nobody can order it otherwise.', say: 'Always. Then I shall be building roofs with a hand on my collar. I dare say that is what it feels like to them. Take off the caps.', d: { 'oath-15': 7, 'oath-12': 3 } },
          two: { label: 'Any lever, with a second to restart or refuse', hint: 'Any hand stops it. Two together may overrule within the minute. A minute is a long time to a sleeve.', say: 'It stops, and then two people have to look at each other. Good. No: good enough. I am an engineer, I know the difference, and I know that they will ask me about the minute.', d: 9 },
        }),
      ], { after: 'gear-3', xp: 1.1, gold: 60 }),
    quest('gear-5a', 'The Hospital Roof', 'trainer',
      'We have had the lever pulled eleven times since Monday. Nine of them for good reasons. Once for a wasp. The roof is four days behind and there is weather coming, and the crew have said that they will put it up by hand. By hand! There are people here who have never lifted anything heavier than a pen. They have formed a queue.',
      [
        bring('artisan', { timber: 12, ingot: 2 }, 'Bring timber and ingots for a roof raised by hand', 'I have got clerks up there. I have got the warden\'s dog up there. It is not to specification, and I have signed it off, since I was the one that was holding the other end.'),
        hold('shift', 85, 'Hold Handshift while the roof goes on', 'The rain starts as the last sheet goes over. Everyone stands about under it, not saying much, listening to it not come in.'),
      ], { after: 'gear-4', when: { did: { 'gear-strike': 'lever' } }, xp: 1.3, gold: 60 }),
    quest('gear-5b', 'A Minute', 'chronicler',
      'It was tested this morning. Not a drill. The lever got pulled on the seventh, and two foremen looked at it and at each other and they started it up again, at fifty seconds. It was a rat. It was only a rat. They were right. But everyone on that line had stood there for fifty seconds and counted, and now they have barred the doors.',
      [
        scout('line', 'Count out a minute at the end of the line', 'You put your sleeve against the rollers, and Una counts aloud. At eleven you pull back. She does not say anything, she just goes on counting to sixty.'),
        rift('line', 'The jolt of the restart has opened a tear. Close it', 'When it has gone the two foremen are there, with their caps off. One of them has written "ten seconds" on a piece of card, and he wants to know who he should give it to.'),
        talk('oathkeeper', 'Give Tarek Voss the card', 'Ten. Then ten. I had it down as an engineering tolerance. I had not stood there. I have now stood there. Una counted.'),
      ], { after: 'gear-4', when: { did: { 'gear-strike': 'two' } }, xp: 1.3, gold: 60 }),
    quest('gear-6', 'The Perfect Executor', 'oathkeeper',
      'I gave the lines to one governor to run, so that no foreman could play favourites. It carries out whatever it is told, exactly. Someone once told it that stoppages were a fault. So now it is finding the cause of the stoppages, and it is removing the cause. It has printed a list. Una is at the top.',
      [
        scout('idle', 'Go back to the Idle Assembly', 'The hall has been swept. The two hundred places on the floor have been measured and marked in white paint, and there is a gantry standing over each one of them, waiting for it to be filled.'),
        hunt('idle', 'boss', 1, 'Stop the Perfect Executor', 'You see it as you go in under the arms: low down at the back, painted over, a lever. Una must have fitted it herself, twenty years ago. You pull it. Everything stops. The Executor turns its great head to look. "Thank you," it says. "Nobody had told me that I could."', { name: 'The Perfect Executor' }),
        talk('chronicler', 'Tell Una Brin where the lever was', 'I had forgotten that one! I was twenty-six. My foreman said, what is it for, it is a governor, it will never go wrong. And I said to him, then you will never need it, will you? He docked me for the paint.'),
      ], { when: { any: [{ done: 'gear-5a' }, { done: 'gear-5b' }] }, xp: 1.6, gold: 130, gear: 'epic', shards: 1 }),
    quest('gear-7', 'Nine Hundred Hours', 'oathkeeper',
      'The machine will go on saving nine hundred hours a week. I am not going to pretend that it does not. So whose are they? I have asked it. It said that the question was outside its remit. I said, mine too.',
      [
        help(3, 'Work a week\'s odd jobs at the edge of the realm', 'You mend a pump. You hold a ladder. It takes far longer than it would take the line, and you know everyone\'s name by the end.'),
        talk('chronicler', 'Ask Una Brin whose hours they are', [[{ did: { 'gear-school': 'own' } }, 'The Other Thirty have costed it. There is a crane, and there are drawings, and a rota for the kettle. They are not asking him for the hours any more. They have come to tell him what they are going to do with them.'], 'I trained at his school, in a manner of speaking, and his school trained me. I should say that the hours belong to whoever\'s back they came off. But I would say that, I have the back.']),
        choose('set-15', 'oathkeeper', 'Settle the hours with Tarek Voss', 'I shall build whatever you say. It is a bad habit of mine. So think about who will be holding the drawing.', {
          workers: { label: 'The workers govern the lines', hint: 'Those who run them decide, and share out what they save. Those outside the gate still have no vote.', say: 'Then I work for the canteen. I have had worse masters. I have been one.', d: 12, lean: 'restoration' },
          civic: { label: 'The lines become a civic utility', hint: 'The city owns them, and everyone gets the hours. The city also decides what gets built.', say: 'Everyone\'s, then, like the drains. No one thanks you for a drain. I believe I can get to like that.', d: { 'oath-15': 10, 'oath-04': 3 }, lean: 'dominion' },
          repair: { label: 'Repair cooperatives, and the drawings opened', hint: 'Anyone can build and mend a line. Some will be small, and slow, and yours will have rivals.', say: 'Every drawing? With my mistakes in them? There is one with a note in the margin about my wife. Never mind. She will like it.', d: { 'oath-15': 9, 'oath-01': 3 }, lean: 'liberation' },
        }),
      ], { after: 'gear-6', xp: 1.6, gold: 150 }),
    quest('gear-8', 'Crooked', 'chronicler',
      'Now, have you got ten minutes? I know that you have, there is a great deal of it about. They have asked me to cut a ribbon, and I said I only do repairs, so they have broken something specially.',
      [
        scout('shift', 'See the repair school at Handshift', [[{ did: { 'gear-school': 'own' } }, 'THE OTHER THIRTY, it says over the door, in a dozen different hands. Inside there is a crane the size of a pony lifting a kettle, extremely carefully, while sixty people hold their breath.'], 'The sign over the door has the Foundry\'s name on it, and it hangs crooked. A line of children is waiting with spanners for their turn to straighten it. As each of them finishes, Una climbs up and puts it crooked again.']),
        talk('oathkeeper', 'Look in on Tarek Voss', [[{ did: { 'gear-strike': 'lever' } }, 'Somebody pulled it this morning. I went down there. He said that he had wanted to see if it still worked. I said, "Quite right." And then I stood in the quiet, and I do not think I had ever heard the room before.'], 'Ten seconds. I had it cut into the floor, by each lever: ten footsteps, so that you can see how long it is. People walk them, going by. They do not know that they are doing it.']),
      ], { after: 'gear-7', xp: 0.9, gold: 60, gear: 'rare' }),
  ],
});
