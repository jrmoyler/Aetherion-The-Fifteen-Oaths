// The Oath of Daybreak: a light that remembers every suspicion.
import { arc, quest, talk, scout, kill, hunt, bring, camp, hold, help, choose } from '../rules.js';

export default arc({
  id: 'dawn', oath: 'oath-09', lvl: 6, title: 'The Unblinking Witness',
  sites: {
    ward: { name: 'Lantern Ward', d: 290, a: 20 }, waystation: { name: 'the Common Waystation', d: 350, a: 320 },
    lamp: { name: 'the outer lamp', d: 320, a: 210 }, appeals: { name: 'the Chamber of Appeals', d: 420, a: 95 },
  },
  quests: [
    quest('dawn-1', 'After Curfew', 'chronicler',
      'Sit, if you are bleeding. If you are not, you can carry something. There is a curfew in Lantern Ward, and babies do not keep it, and neither does croup. My last three night calls were stopped at a lamp and checked. The third time it took an hour. I will not say what the hour cost, because I signed a paper about privacy.',
      [
        scout('ward', 'Take the medicine through to Lantern Ward', 'A light finds you at the first corner, and goes with you. It is not unkind. It is like being looked at by someone who is trying to remember where they have seen you. At the door a young father takes the bag out of your hands before you can speak, and runs back up the stairs.'),
        kill('common', 5, 'Keep the gilded stags off the night road', 'The road is clear. The lamp above you clicks. It has written something down.'),
        talk('chronicler', 'Tell Sorin Kes it was delivered', 'Did it follow you? It does that. You will have a mark by your name now, a small one: "abroad after curfew". Mine has forty-four. They do not fade, you understand. That is the difficulty with being perfectly fair.'),
      ], { xp: 1, gold: 15 }),
    quest('dawn-2', 'The Mark by the Name', 'oathkeeper',
      'I am told you have earned a mark. I shall not take it off; if I took them off for people I had met, what would it be worth? But come with me through the reasoning. Four years ago somebody opened the ward gate from the inside. We lost thirty-one. Since the lamps, we have not lost one. I sleep because of those lamps. Tell me what they cost.',
      [
        talk('warden', 'Ask the warden who carries the most marks', 'That would be Aldous Reeve. Used to have my job. He was the one on the gate, that night. He has served his time, and he spends every day at the outer lamp, repairing it, in case it helps. It has given him a mark for each visit. Loitering.'),
        scout('lamp', 'Find Aldous Reeve at the outer lamp', 'He is up a ladder with a cloth. He says that he left the gate for the time it takes to look in on a sick horse. He says it as you would give your address. "It is right about me," he says of the lamp. "I only wish it would let me hand it the spanner."'),
        talk('oathkeeper', 'Tell Helia Mar about the ladder', 'A sick horse. That is not in the file. I should have thought that somebody would have put it in the file. I judged that case.'),
      ], { after: 'dawn-1', xp: 1, gold: 16 }),
    quest('dawn-3', 'The Waystation Beds', 'quartermaster',
      'There is an inn on the road, the Common Waystation, where anybody can sleep: any Oath, any mark, no questions. The Steps would like a lamp hung over the door. The innkeeper would like the Steps to go and boil themselves. I supply the sheets, so both of them write to me. Would you carry an answer? I have not got one.',
      [
        scout('waystation', 'Visit the Common Waystation', 'There are fifteen kinds of boots by the fire. In the kitchen a list is chalked up: allergies, snorers, who is not speaking to whom. "That\'s the register," says the innkeeper. "It gets wiped on Sundays. Everybody ought to get wiped on Sundays."'),
        hold('waystation', 50, 'Something has come out of the dark at the light in the windows', 'A Kiln smith and a Graft herder find they have been standing back to back in the yard. They look one another over. Then they go in and argue about soup.'),
        choose('dawn-lamp', 'quartermaster', 'Decide what to send the innkeeper', 'So. Lamp, or no lamp? I do have one here, in a box. It is quite a pretty one.', {
          hang: { label: 'Send the lamp, turned to face the road', hint: 'Travellers can see the door from a mile away. The lamp can see them coming, too.', say: 'To the road and not to the door. The innkeeper will still say something about boiling. But she will light it.', d: 6 },
          none: { label: 'Send sheets', hint: 'It stays a place that nobody watches. If something happens there, nobody will have watched.', say: 'Sheets. And I shall write "lamp damaged in transit". It has not been, yet. Would you pass me that hammer?', d: { 'oath-09': 2, 'oath-11': 4 } },
        }),
      ], { after: 'dawn-1', xp: 1, gold: 18 }),
    quest('dawn-4', 'Restitution', 'warden',
      'Aldous has asked to do a night watch. One. He wants to stand at the gate till morning and then go home. If I let him, and it goes wrong, I will have done what he did. If I do not, then I am saying it is for ever. I have been carrying the request around in my hat.',
      [
        choose('dawn-reeve', 'oathkeeper', 'Ask Helia Mar for a ruling', 'If I say no, I need not think about it again. You notice that I have not said no. What are you asking me for, exactly?', {
          watch: { label: 'Let him stand the watch', hint: 'A man gets his night. Thirty-one families will hear of it in the morning.', say: 'Then I shall write to the thirty-one before the evening, and not after. If one of them objects, I will still say yes, and I shall have to say it to their face.', d: 4 },
          families: { label: 'Ask the families first', hint: 'The people who lost the most decide. It is a heavy thing to be handed.', say: 'Yes, that is proper. And it is also a way of not deciding it myself. I am aware that it is both.', d: 5 },
        }),
        hold('lamp', 65, 'Stand the night watch beside Aldous Reeve', [[{ did: { 'dawn-reeve': 'watch' } }, 'Toward dawn a woman comes up the path. She lost a son. She does not say anything to him, but she has brought two cups, and when she sees that there are two of you she goes back for a third.'], 'Twenty of the families said yes. Eight did not answer. Three said no, and one of those three is here. He stands on the far side of the gate all night long, to see it done. At sunrise he says "all right", and goes.']),
        talk('warden', 'Report a quiet night', 'He went home. He slept, his sister says, for eleven hours. The lamp marked him down for the whole night. "Loitering".'),
      ], { after: ['dawn-2', 'dawn-3'], xp: 1.2, gold: 20 }),
    quest('dawn-5', 'Forty-Five', 'chronicler',
      'I have a boy with a fever that wants watching, and forty-four marks against me. It appears that at forty-five you are not stopped, you are held. I should like to go anyway. I thought I might ask you to walk me there, and to be rather larger than you are.',
      [
        bring('chronicler', { herb: 6, broth: 1 }, 'Bring herbs and broth for the night round', 'You made broth. I ought to have you certified. No, do not laugh, I mean it, we are nine short.'),
        hunt('ward', 'veteran', 2, 'Walk Sorin through the ward at night', 'The lights had been drawing them, all those wisps, night after night, to the very streets they were hung to guard. Sorin steps over the last of the glitter with his bag held up out of it. "Forty-five," he remarks to the lamp.'),
        talk('oathkeeper', 'Tell Helia Mar what the lamps attract', 'They are drawn to it. So for four years, whatever it has been counting out there, some part of it was us. Did they hold him? They held him. For how long? Go on. I signed the same paper, I can hear it.'),
      ], { after: 'dawn-4', xp: 1.1, gold: 20, gear: 'uncommon' }),
    quest('dawn-6', 'The Unblinking Witness', 'oathkeeper',
      [[{ did: { 'dawn-lamp': 'none' } }, 'All the lamps report to one place. In the Chamber of Appeals there is a Witness, and it was made so that nothing should ever be forgotten again. This morning it issued its first warrant without me. It is for the innkeeper at the Waystation. The charge is that there is nothing written down about her.'],
        'All the lamps report to one place. In the Chamber of Appeals there is a Witness, and it was made so that nothing should ever be forgotten again. This morning it issued its first warrant without me. It is for a child of six. She has been seen near the gate on nine occasions. She lives next to the gate.'],
      [
        scout('appeals', 'Go in to the Chamber of Appeals', 'There are no shadows in the room. Along the wall there are chairs for those who have come to appeal. The dust on them is even and quite unmarked.'),
        hunt('appeals', 'boss', 1, 'Close the eye of the Unblinking Witness', 'It is afraid. You had not expected that. As the light goes out of it, it says one line, over and over, in a clerk\'s dry voice. It is the time, to the minute, at which the ward gate was opened four years ago.', { name: 'The Unblinking Witness' }),
        talk('chronicler', 'Find Sorin Kes and sit down', 'Four years of seeing that minute. I have patients like that. You do not cure it. You sit with them in a room with the curtains drawn, and you talk about lunch.'),
      ], { after: 'dawn-5', xp: 1.4, gold: 45, gear: 'rare', shards: 1 }),
    quest('dawn-7', 'Who Watches at Night', 'oathkeeper',
      'The lamps are dark. I walked home without one, and I was frightened, and I believe that was good for me. But the gate is still there. Someone will have to look at the city in the night. I would like us to decide who may look, and for how long they may remember.',
      [
        help(3, 'Walk the night rounds without the lamps', 'You find that you learn the streets by their sounds. A shutter. A cough. Someone practising the flute, badly, with a sock in it.'),
        choose('set-09', 'oathkeeper', 'Settle the watch with Helia Mar', 'I would ask you to remember, whatever you say, that I have a list of thirty-one names. I say them over on the stairs.', {
          appeal: { label: 'Lamps again, with an independent appeal', hint: 'The marks may be challenged, and they fade in a year. The appeal bench sits apart from the Oath.', say: 'A year. And a bench that does not eat at my table. I shall go before it first, about a horse.', d: 10, lean: 'restoration' },
          shared: { label: 'The wards watch themselves', hint: 'No lamps. Neighbours on a rota, who can be kind, or can hold a grudge.', say: 'Neighbours. They will know about the horse. They will also know about everything else. Very well. They will need tea.', d: { 'oath-09': 8, 'oath-11': 4 }, lean: 'liberation' },
          bench: { label: 'A narrow bench under Daybreak', hint: 'Three judges hold all the lamps, and may light one only for cause. It rests on who the three are.', say: 'Three people. Then choose me three who sleep badly. I mean that. I do not want anybody up there who sleeps well.', d: { 'oath-09': 12, 'oath-01': 2 }, lean: 'dominion' },
        }),
      ], { after: 'dawn-6', xp: 1.4, gold: 50 }),
    quest('dawn-8', 'Sundays', 'chronicler',
      'I have no marks. They have wiped them all, everyone\'s, and I find I am rather put out, I was going to have forty-five embroidered on something. Come for a walk. I have a call to make at the Waystation. Nobody is ill. I have been asked to supper.',
      [
        scout('waystation', 'Have supper at the Common Waystation', [[{ did: { 'dawn-lamp': 'hang' } }, 'You can see the lamp from the top of the rise, turned to the road. Aldous Reeve is up a ladder beside it with a cloth. The innkeeper holds the ladder, and is telling him he has missed a bit.'], 'There is no light until you open the door, and then there is all of it at once, and noise, and soup. On the wall a clean slate has been hung up. Aldous Reeve is chalked on it, under snorers.']),
        talk('oathkeeper', 'Bring Helia Mar a covered bowl', [[{ did: { 'set-09': 'bench' } }, 'We lit one, last week. It took the three of us until two in the morning to agree to it, and it was a cat. I have never been so pleased by a cat.'], 'Soup. From there? With the marrow in it? I have not been since before. They would have to put me on the slate. I wonder what they would write.']),
      ], { after: 'dawn-7', xp: 0.7, gold: 20, gear: 'uncommon' }),
  ],
});
