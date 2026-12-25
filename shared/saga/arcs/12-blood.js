// The Sanguine Covenant: a promise somebody else made on your behalf.
import { arc, quest, talk, scout, kill, hunt, bring, camp, hold, help, cast, choose } from '../rules.js';

export default arc({
  id: 'blood', oath: 'oath-12', lvl: 10, title: 'The Inherited Term',
  sites: {
    hearth: { name: 'the Open Hearth', d: 300, a: 70 }, stones: { name: 'the name stones', d: 350, a: 200 },
    thorn: { name: 'the thorn terraces', d: 380, a: 130 }, engine: { name: 'the Inheritance Engine', d: 450, a: 20 },
  },
  quests: [
    quest('blood-1', 'Eleven Years Left', 'chronicler',
      'My grandfather promised forty years of service from the family. He managed nineteen. My mother did ten, and I have eleven to go. I do not mind the work, I run a care hall, I would do that for nothing. It is only that on the first of the month somebody comes and thanks me for keeping his word. Would you come and see the hall? We are short of wood and I am in the mood to be looked at.',
      [
        scout('hearth', 'Visit the Open Hearth', 'It is one long room with a fire at each end. Old people, a man with no legs carving spoons, four babies in a drawer. Nobody asks whose family you are. On the door frame, under the paint, you can just feel the letters of an older sign: KIN ONLY.'),
        bring('quartermaster', { timber: 8 }, 'Bring firewood for the hall', 'For the Hearth? Then it is not on the kin account, so I must charge it to charity. Or I could drop the pen. Oh dear. There it goes.'),
        talk('chronicler', 'Tell Oren Sol the wood is in', 'That is the fire at the far end lit. That was my mother\'s end. She used to say that a promise is like a coat: it is very kind of someone to leave it to you, and it does not follow that it fits.'),
      ], { xp: 1, gold: 22 }),
    quest('blood-2', 'Kin', 'oathkeeper',
      'I know what Oren thinks of the terms. I was bound at birth as well; I got the chair. Look, when the red fever came, no one in Kinhold died alone. No one. It was because each of us could turn to somebody and say "you must". Not "please". I have seen what happens in towns that only have "please". Come out to the stones with me and I will show you.',
      [
        scout('stones', 'Read the name stones', 'Each family has a stone, and cords run from one stone to another, red, some of them new, some worn to a thread. One stone at the edge has a name but no cords. Fresh flowers lie on it. The name is Ismay. There is no family name after it.'),
        kill('common', 6, 'Drive the blood hounds off the stones', 'One of them had dug a hollow for itself against the lone stone, out of the wind.'),
        talk('oathkeeper', 'Ask Adra Kest who Ismay is', 'She came to us at four years old. She is twenty-six. She nursed half this town through the fever. At the rites she stands outside, because the rites are for blood. I bring the flowers. I know. I am the one person who could change it, and I bring flowers.'),
      ], { after: 'blood-1', xp: 1, gold: 24 }),
    quest('blood-3', 'Standing Outside', 'warden',
      'It is the rite of cords tonight, and Ismay usually keeps watch for us while we are in there. Up on the thorn terraces, in the cold. It strikes me that this year I could have a watchman who is not Ismay. If you happened to be free. I have not said anything to anybody. I am only a warden.',
      [
        hold('thorn', 60, 'Keep the watch on the thorn terraces', 'You can see the light in the hall from up here, and hear the singing, and when the wind drops you can make out how it stops at each name. You understand what it is that she has been listening to every year.'),
        choose('blood-rite', 'oathkeeper', 'The door to the rite is open. Adra Kest looks to you', 'She is standing there, just inside. Nobody has ever stood there. Forty people are looking at me, and three of the old ones have put down their cords. I can call her in or I can call her out, and I have to do it now.', {
          cord: { label: 'Give her a cord', hint: 'She is kin tonight. The three elders will walk out, and take their families\' service with them.', say: 'Ismay. Come here to me. Hold out your hand. No, the left; it goes to the heart. Let them walk.', d: { 'oath-12': 3, 'oath-09': 3 } },
          ask: { label: 'Ask her what she would like', hint: 'She may not want your cord. You will have asked her in front of everybody.', say: 'What would you like? I do not think that I have ever... She says she would like to sit down. She has been on her feet since six. Will somebody move up?', d: 6 },
        }),
      ], { after: 'blood-2', xp: 1.1, gold: 26 }),
    quest('blood-4a', 'Three Families Fewer', 'quartermaster',
      'They have gone up to the stones and cut their cords, all three. I have got nobody for the wells, nobody for the night kitchen, and half the wall. It turns out that you can count on "you must" right up to the minute when somebody says "no, I mustn\'t". The things on the terraces have noticed the wall.',
      [
        hunt('thorn', 'veteran', 3, 'Hold the gap in the wall', 'Ismay came up with a spear halfway through, and so did the man with no legs, on his cart, with a sack of carving knives. No one had told them that they must.'),
        bring('artisan', { stone: 6, timber: 6 }, 'Bring stone and timber to close the wall', 'One of the three was up here this morning. He passed me stones for an hour. He did not say anything, and I said nothing about it. Is he back? I should not go as far as that.'),
      ], { after: 'blood-3', when: { did: { 'blood-rite': 'cord' } }, xp: 1.1, gold: 26 }),
    quest('blood-4b', 'What Ismay Wanted', 'chronicler',
      'After she had sat down for a while she told them. She does not want a cord. She wants the word taken off the door of my hall. It is under the paint, everybody can feel it. The old ones were so relieved that it was not a cord that they said yes, and only thought about it afterwards. Have you ever taken paint off oak?',
      [
        bring('artisan', { stone: 3, herb: 4 }, 'Bring pumice and lye herbs to strip the door', 'You would think it would be only the two words. But I have got down to the wood, and there is another line, older. It says: UNTIL WE KNOW YOU.'),
        scout('hearth', 'Help hang the door', 'They argue for an hour about whether to leave that line on. Ismay settles it. She takes the chisel and she cuts off the first word. It says WE KNOW YOU. Then somebody wants the door shut, there is a draught.'),
      ], { after: 'blood-3', when: { did: { 'blood-rite': 'ask' } }, xp: 1.1, gold: 26 }),
    quest('blood-5', 'The Clause', 'artisan',
      'I bind the contracts. I mean the actual books. I had Oren\'s in to be mended, his grandfather\'s, and I found that a page had been pasted over. I steamed it. It is a clause. The term may be ended at any time, by asking. It is in all of them. Somebody pasted over all of them, very neatly, about ninety years ago. It was one of us. I know the paste.',
      [
        talk('trainer', 'Ask the drill master who would have done it', 'The fever before the last one. Ninety years back. People were leaving in the night. I expect that somebody thought, just until it is over. And then I expect that it was over.'),
        camp('stones', 45, 'Read the books by the name stones', 'You go through them by lantern. Four hundred terms, and in every one of them a page that is a little too thick. In the last, the paster has written along the inside edge, where it would never be seen: Forgive me, they are all still here.'),
        choose('blood-clause', 'oathkeeper', 'Bring the pasted page to Adra Kest', 'By asking. All of them could, at any time, only by asking. My own as well. I could have. I am going to sit down. Who else has seen it?', {
          read: { label: 'Read it aloud at the stones', hint: 'Four hundred people are free by evening. Nobody can say how many will still be here by morning.', say: 'Every one of them. I shall read out mine first. And then I shall find out whether I am the sort of person who stays.', d: { 'oath-12': 4, 'oath-04': 3 } },
          slow: { label: 'Tell each family, with a season\'s notice', hint: 'The wells and the hall can be covered in time. Some will say you hid it for a season.', say: 'House by house. I shall say it at each door, and I shall say how long I have known it. It will be longer at every door.', d: 7 },
        }),
      ], { when: { any: [{ done: 'blood-4a' }, { done: 'blood-4b' }] }, xp: 1.2, gold: 30 }),
    quest('blood-6', 'The First Creditor', 'oathkeeper',
      'There is an engine under the hill where the terms are kept, and there is somebody in it. He was the first. He took on the whole town\'s debts in a bad year, of his own will, so that nobody else need be bound. The cords go down to him. When people started asking, today, he felt it. He thinks that we are being taken from him. He is holding on.',
      [
        scout('engine', 'Go down to the Inheritance Engine', 'All the cords in Kinhold come down through the roof here, hundreds of them, and pass into one pair of hands. They are not chains. He is holding them the way that you would hold a child\'s mittens.'),
        hunt('engine', 'boss', 1, 'Make the First Creditor let go', 'One at a time his fingers open. The cords slide up through the roof, and go slack. "But who will," he says, and stops, and looks at his hands. You wait. He seems to be trying to remember what he was going to do with them.', { name: 'The First Creditor' }),
        talk('chronicler', 'Ask Oren Sol for a bed at the Hearth', 'For whom? Him? There is one by the far fire. He would have to share with the spoon carver, who talks. Is he any good with babies?'),
      ], { after: 'blood-5', xp: 1.5, gold: 60, gear: 'rare', shards: 1 }),
    quest('blood-7', 'You Must, Please', 'oathkeeper',
      [[{ did: { 'blood-clause': 'read' } }, 'A hundred and sixty went. I counted them out through the gate; I made myself. Two hundred and forty did not. I have no idea why, and I am trying very hard not to call it loyalty. So. What are we now?'],
        'I have been to all of the doors. Mostly they gave me tea. One old man asked if he was obliged to be free. So. What are we now?'],
      [
        help(2, 'Do a day\'s service nobody has asked you for', 'Somebody thanks you. Not on anyone\'s behalf. It is oddly hard to know where to look.'),
        choose('set-12', 'oathkeeper', 'Settle the terms with Adra Kest', 'I still want there to be somebody who comes when the fever does. I will not be talked out of that. Tell me how.', {
          renew: { label: 'Pacts by choice, renewed each year', hint: 'No one inherits a term. In a bad year, some will not renew.', say: 'Every year, at the stones, out loud. And I shall be sick with fright every year until the last one has spoken.', d: 10, lean: 'restoration' },
          pool: { label: 'A public pool of care, open to all', hint: 'Anyone may draw on it, and anyone may give. Kinship buys you nothing extra.', say: 'So Ismay is as good as my own sister, and my sister is no better than Ismay. She is going to be furious. My sister, I mean.', d: { 'oath-12': 8, 'oath-09': 3 }, lean: 'liberation' },
          kin: { label: 'Kin terms, with the right to leave', hint: 'The families keep their "you must", with the clause in plain sight. The unbound will always come second.', say: 'We keep the word, and we cut the clause into the lintel, over the door, where you have to walk under it. Yes. I can hold that.', d: { 'oath-12': 12, 'oath-01': 2 }, lean: 'dominion' },
        }),
      ], { after: 'blood-6', xp: 1.4, gold: 65 }),
    quest('blood-8', 'The First of the Month', 'chronicler',
      'Nobody came. It was the first of the month, and I had put on a clean shirt out of habit, and nobody came to thank me. I sat there. And then I thought, well, I had better get on. I got on. It is the same work. Come and have a look at it.',
      [
        scout('hearth', 'Go and look at the work', [[{ did: { 'blood-rite': 'cord' } }, 'The First Creditor is in a chair by the far fire with a baby along each arm. He sits absolutely still. Ismay passes behind him with a tray, a worn red cord on her left wrist, and tucks in his blanket without breaking her stride.'], 'The First Creditor is in a chair by the far fire with a baby along each arm. He sits absolutely still. Over his head the door stands propped, and you can read it from here. WE KNOW YOU.']),
        talk('oathkeeper', 'Say goodbye to Adra Kest', 'I asked to be let go, you know. I did it properly, at the stones, as the clause says. I was free for the whole of an afternoon. I went and looked at the river. Then I came back and applied for the post.'),
      ], { after: 'blood-7', xp: 0.8, gold: 25, gear: 'uncommon' }),
  ],
});
