// The Fault Choir: a crack beneath a childhood hall, and a standard nobody checked.
import { arc, quest, talk, scout, kill, hunt, bring, camp, hold, help, cast, choose } from '../rules.js';

export default arc({
  id: 'fault', oath: 'oath-05', lvl: 6, title: 'The Hall That Hums',
  sites: {
    hall: { name: 'the old singing hall', d: 260, a: 150 }, steps: { name: 'Talus Steps', d: 330, a: 80 },
    cave: { name: 'the mushroom galleries', d: 300, a: 215 }, counter: { name: 'the Counterweight Halls', d: 430, a: 280 },
  },
  quests: [
    quest('fault-1', 'A Note Below Hearing', 'oathkeeper',
      'When I was seven I sang in the lower hall, and the floor sang back. I was told that was the blessing. I have now had fourteen years of engineering, and I should like someone else to stand there and tell me what it is.',
      [
        scout('hall', 'Stand in the old singing hall', 'It comes up through your boots before you hear it: one long low note, and under it, about twice a minute, a small dry tick. There is a hairline across the floor. Someone has filled it with gold leaf. It has opened again, on both sides of the gold.'),
        kill('common', 5, 'Move the shale boars off the terraces above', 'Without the boars rooting overhead the ticking is a little slower. Only a little.'),
        talk('oathkeeper', 'Tell Deren Korr what you heard', 'Twice a minute. When I was seven it was once a verse. I had hoped you would say it was the boars.'),
      ], { xp: 1, gold: 15 }),
    quest('fault-2', 'The Farmer\'s Air', 'chronicler',
      'They will tell you this is about a hall. I have four galleries of mushrooms and thirty people who sleep next to them, and we breathe through one shaft. The Choir wants that shaft for a lift, so that singers with bad knees can get to the hall. I have nothing against knees. Come and breathe for a bit.',
      [
        scout('cave', 'Breathe in the mushroom galleries', 'It smells of rain and cellars. A strip of ribbon hangs under the shaft, and it leans, just barely, the right way. A boy is posted to watch it. He has a bell. He tells you, quite seriously, that he is allowed to look at you but only for a moment.'),
        bring('artisan', { timber: 4, fibre: 4 }, 'Bring timber and fibre to brace the shaft', 'It will hold for this year. I drew the lift, you know. I drew it from the hall downwards. It never crossed my mind that somebody might be at the bottom.'),
        talk('chronicler', 'Tell Pella Ust the shaft is braced', 'That buys the ribbon some time. Deren will do the right thing if it is put to him as a load. If it is put to him as a farm he gets sorry, and then he is no use to anyone.'),
      ], { after: 'fault-1', xp: 1, gold: 18 }),
    quest('fault-3', 'The Standard', 'trainer',
      'Every beam in this city is cut to the Standard. My teacher gave it to me and hers gave it to her. I went to check the hall against it, and the hall is perfect. So I checked the Standard. There is a copy of the first one, cut in stone, out at Talus Steps. Take my rule and measure it. I would go myself, but I do not think I want to be alone when I find out.',
      [
        scout('steps', 'Measure the first Standard at Talus Steps', 'You measure it three times. The stone is a thumb\'s breadth longer. Somebody, once, copied it with a worn rule, and everyone since has copied that person with great care.'),
        hold('steps', 45, 'Raptors have come for the ledge. Hold it', 'They wheel off. Among the footings you notice that the oldest walls on the Steps, the ugly ones, cut before the Standard was fixed, have not one crack in them.'),
        choose('fault-rule', 'trainer', 'Give the trainer her rule back', 'A thumb. Two hundred years of buildings, all short by a thumb. If I say so at noon there will be people sleeping in the fields by night, and most of those houses will stand another century. Some will not. I cannot tell you which.', {
          tell: { label: 'Tell them all at once', hint: 'Everyone can choose for themselves. Some will be hurt in the choosing.', say: 'At noon, then. With my rule in my hand, so that they can see how small it is.', d: 4 },
          survey: { label: 'Survey first, then tell them', hint: 'Nobody panics. If one falls before you reach it, you knew.', say: 'Worst first, then, and quickly. I will not sleep, and I will not have you telling me that I ought to.', d: 6 },
        }),
      ], { after: 'fault-1', xp: 1.1, gold: 20, gear: 'uncommon' }),
    quest('fault-4a', 'Sleeping in the Fields', 'warden',
      'She told them. I have four hundred people in blankets on the lower terrace, a frost coming, and a golem that thinks they are a rockslide. They are being very good about it. That is what worries me. People are only ever that good for about one night.',
      [
        hunt('steps', 'veteran', 2, 'Turn the creatures away from the field camp', 'A little boy asks whether it was a house. You say no. He says it looked like it had been a house.'),
        camp('steps', 40, 'Share the watch with the field camp', 'Late on, someone starts a song, badly, too low. One terrace after another picks it up. You feel for a hum underneath it, but there is only earth.'),
        talk('trainer', 'Tell the trainer they are all right', 'Were they angry? Good. I was afraid that they would thank me.'),
      ], { after: 'fault-3', when: { did: { 'fault-rule': 'tell' } }, xp: 1.1, gold: 20 }),
    quest('fault-4b', 'Worst First', 'trainer',
      'Nineteen done. The twentieth is the infants\' school on the Steps. The figure for the lintel is bad. I have read it upside down in case that helped. We can shore it tonight, without telling anyone why, if I have the stone.',
      [
        bring('artisan', { stone: 8 }, 'Bring stone to shore the school', 'We told the caretaker it was decorative. He said it was the ugliest decoration he had ever seen, and he held the lamp for us until three.'),
        hold('steps', 60, 'Hold the ledge while the crew sets the last prop', 'The prop takes the load. There is a crack like a slammed door, right over the coat pegs, and then nothing at all happens, which is what you came for.'),
        talk('trainer', 'Tell the trainer the lintel held', 'Then I will tell them the rest on Friday. I got away with it. I would like you to know that I know that is all it was.'),
      ], { after: 'fault-3', when: { did: { 'fault-rule': 'survey' } }, xp: 1.1, gold: 20 }),
    quest('fault-5', 'Knees', 'quartermaster',
      'There is an old bass called Orrin who has not been down to the hall in six years. Those knees. He heard the lift was off because of the mushrooms and he has gone quiet, and Orrin is not a quiet man; he used to rattle my jars. Could you ask him about it? Ask him about the lift. Do not let him tell you he is fine.',
      [
        talk('artisan', 'Ask what else could carry an old man down', 'A counterweight chair. On a rail, by the outer stair, where it is nobody\'s air. It would be slow. He would have to be seen, sitting down, being lowered like a piano. I do not know if he would stand for it. So to speak.'),
        bring('artisan', { timber: 5, hide: 2 }, 'Bring timber and hide for the chair', 'There. I have padded the arms. If he complains it is ugly, tell him that it is load-bearing.'),
        scout('hall', 'Ride down with Orrin to the hall', 'He grumbles for the whole descent. At the bottom he gets up without help, finds a spot on the floor with his foot, and sings one note. The hall answers. He listens to the tick inside it, right to the end. "Ah," he says. "She\'s going, then." He pats the wall as you would a horse.'),
      ], { after: 'fault-2', xp: 0.9, gold: 18 }),
    quest('fault-6', 'The Buried Adjudicator', 'oathkeeper',
      'Under the Counterweight Halls there is a judge. My order carved it to rule on disputes of footing, and fed it the Standard. It has woken up. It is going from house to house in the dark, measuring, and what does not match it pulls down. By its own lights it is quite correct. It is just that it was given the wrong thumb.',
      [
        scout('counter', 'Go down into the Counterweight Halls', 'Great stones hang here in balance, turning very slightly. On the floor somebody has laid out in rubble a perfect model of the city, with gaps in it. The gaps are where it has already been.'),
        hunt('counter', 'boss', 1, 'Stop the Buried Adjudicator', 'It holds out one flat hand. You lay the worn rule across the palm, and then, beside it, a string cut at the first stone. It looks from one to the other for a long while. Then it sits down among the rubble, and begins putting the little houses back.', { name: 'The Buried Adjudicator' }),
        talk('oathkeeper', 'Tell Deren Korr that it can be corrected', [[{ did: { 'fault-rule': 'tell' } }, 'It took a piece of string. I have a hundred and forty people upstairs still arguing with the string.'], 'It took a piece of string. I wish that I had been handed the string before I was handed the hall.']),
      ], { after: 'fault-5', when: { any: [{ done: 'fault-4a' }, { done: 'fault-4b' }] }, xp: 1.4, gold: 45, gear: 'rare', shards: 1 }),
    quest('fault-7', 'Where the Load Goes', 'oathkeeper',
      'The hall will not last. That is not a feeling, I have it in figures. I can spend everything and save it, or I can let it go and move what it holds. When I shut my eyes I am seven, so I am asking you to keep yours open.',
      [
        cast('hall', 4, 'Test the hall\'s answer with your own technique', 'The hall takes what you give it and hands back something lower and rougher. The tick has a second tick inside it now.'),
        talk('chronicler', 'Ask Pella Ust what she thinks he should do', 'Do not ask the farmer. The farmer would fill it with mushrooms. Well, I would. It is damp and dark and it has beautiful air. But Orrin sang in there on Tuesday, and my lot came out of the galleries to listen. So now I do not know either, and I blame you.'),
        choose('set-05', 'oathkeeper', 'Settle the hall with Deren Korr', 'Say it plainly, please. I will work out how to hold it.', {
          reinforce: { label: 'Reinforce the hall', hint: 'The Choir keeps its heart, under one roof and one hand. The terraces wait for their repairs.', say: 'Then I am going to put a great deal of ugly iron in a beautiful room. Thank you. I am ashamed of how glad I am.', d: 10, lean: 'dominion' },
          relocate: { label: 'Move the Choir to sound ground', hint: 'Safe, properly measured, and new. The old hall is sealed with a true record of why.', say: 'Sound ground. I will carry the first stone across, and I expect that I will make a speech, and I ask you to forgive it.', d: 10, lean: 'restoration' },
          terraces: { label: 'Let every terrace keep its own hall', hint: 'No single hall to lose. No single choir either.', say: 'Thirty small rooms. They will all be out of tune with each other. My teacher would weep. Well. She had the wrong thumb too.', d: 10, lean: 'liberation' },
        }),
      ], { after: 'fault-6', xp: 1.4, gold: 50 }),
    quest('fault-8', 'Leaning the Right Way', 'chronicler',
      [[{ did: { 'set-05': 'reinforce' } }, 'He has put so much iron into that hall that it buzzes on the high notes. They have written a piece that needs the buzz. Come down and look at my ribbon.'],
        [{ did: { 'set-05': 'relocate' } }, 'They moved on Sunday. A line of people all the way up the hill, passing stones hand to hand, and not one of them in time. Come down and look at my ribbon.'],
        'There is a choir in my third gallery now. Nine of them. They are dreadful. The mushrooms have never done so well. Come down and look at my ribbon.'],
      [
        scout('cave', 'Look at Pella\'s ribbon', 'It leans. The boy with the bell has been given a stool. He tells you that he may now look at people for as long as he likes, provided he keeps one hand on the ribbon.'),
        talk('oathkeeper', 'Say goodnight to Deren Korr', [[{ did: { 'set-05': 'terraces' } }, 'I walked home along the terraces last night, and I went through about eleven different songs. I stopped trying to correct them at the fourth.'], 'It ticked, last night. I was listening for it. And then I noticed that I had been asleep.']),
      ], { after: 'fault-7', xp: 0.7, gold: 20, gear: 'uncommon' }),
  ],
});
