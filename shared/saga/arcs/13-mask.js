// The Folded Theatre: a kindness paid for by a story that is not true.
import { arc, quest, talk, scout, kill, hunt, bring, camp, hold, help, cast, choose } from '../rules.js';

export default arc({
  id: 'mask', oath: 'oath-13', lvl: 8, title: 'An Audience of One',
  sites: {
    market: { name: 'Plainmarket', d: 290, a: 90 }, shop: { name: 'the shop with no back', d: 250, a: 40 },
    wings: { name: 'the painted wood', d: 350, a: 300 }, house: { name: 'the Unfinished House', d: 430, a: 200 },
  },
  quests: [
    quest('mask-1', 'A Shop With No Back', 'chronicler',
      'You bought something from a shop on the east lane? No? You are the only one. Lovely window. Hats, a bell on the door, a man who says he is just closing. I went round behind it yesterday to deliver, and there is no behind. It is a front. I sell onions, love. I do not mind a front, I only want to know what it is in front of.',
      [
        scout('shop', 'Go round the back of the shop', 'It is held up by two props and a sandbag. Behind it, out of the sight of the lane, there are tents. Thirty or so families, a cooking pot, washing. A woman sees you, picks up her child without any fuss, and starts putting out the fire.'),
        kill('common', 5, 'Clear the mirror spiders from behind the canvas', 'The woman has stopped putting the fire out. After a time she says, "He told us that no one would ever come round." She means the man who is just closing.'),
        talk('chronicler', 'Tell Seli Dorn what is behind it', 'Families. Oh, for pity\'s sake. And there was I about to make a complaint. Why on earth would you hide people behind a hat shop, when you could just say?'),
      ], { xp: 1, gold: 18 }),
    quest('mask-2', 'Just Say', 'oathkeeper',
      'Seli wants to know why we did not just say. Here is what happens if you just say. I did it once, in my twenties, with my whole heart, on a bare stage. "These people have lost their homes." They clapped. They were most moved. We took eleven silver. The year after I told them a story about a lost princess of the Fold, and I raised enough for two hundred tents. There is no princess. Have an orange.',
      [
        talk('quartermaster', 'Ask who pays for the tents', 'The Patron. One gentleman, very grand, very old, sends a purse every month for the Princess\'s relief. He has got it into his head that she will come and thank him one day. I write him her letters. I have rather a good hand for her by now.'),
        scout('wings', 'Find the player who wears the Princess', 'She is up a painted tree with her boots off. Her name is Dilly Roux, she is fifty-three, and she has been the Princess for thirty years. "I would like to be done," she says. "I do not mind the crown. It is that when I go home I cannot find where I have put me." Her understudy is asleep at the foot of the tree. She is nine.'),
        talk('oathkeeper', 'Tell Mirren Fane that Dilly would like to stop', 'I know she would. She has told me every spring for six years, and I have told her that she is marvellous. You see what I do? I have been told a true thing by a friend, and I clapped.'),
      ], { after: 'mask-1', xp: 1, gold: 20 }),
    quest('mask-3', 'Fronts', 'warden',
      'Now that I know about one, I see them everywhere. That wall is painted. My own office has a door that I have never got open. I am meant to walk a beat, and a third of it is flats. Meanwhile, there are actual creatures living in the scenery, on account of nobody goes in. Would you mind?',
      [
        hunt('wings', 'veteran', 2, 'Drive the wraiths out of the painted wood', 'They had been keeping up the play. One of them bows to you, as it goes, so beautifully that you have started to bow back before you catch yourself.'),
        bring('artisan', { fibre: 5, 'raw-13': 2 }, 'Bring fibre and glass blanks to mark the false walls', 'A little glass star on each one, down in the corner, so that the wardens can tell. I put them where the audience will not see. Only then I thought, which ones are the audience?'),
        choose('mask-star', 'warden', 'Decide who gets told about the stars', 'So I will know, and my lads will. If there were a fire, though. If somebody\'s kid was to run at a painted door.', {
          everyone: { label: 'Tell everyone what the star means', hint: 'Nobody will ever run at a painted door. Nobody will ever quite believe one either.', say: 'I will chalk it up at Plainmarket. They will be going round looking for stars for a month. Somebody will draw one on me.', d: { 'oath-13': 3, 'oath-09': 3 } },
          wardens: { label: 'Only the wardens', hint: 'The city keeps its illusion. If a warden is not there, there is only a wall.', say: 'Then I had better be there. I had not thought of it as that sort of a job. All right.', d: 6 },
        }),
      ], { after: 'mask-1', xp: 1, gold: 20 }),
    quest('mask-4', 'The Patron Is Coming', 'quartermaster',
      'He is coming. In person. He has written to say that he is ninety, that he does not think he will manage it another year, and that he would like to meet her before he dies. Tomorrow. He has bought a new coat. I wrote him such a good letter, that is the trouble. I have been sick in a bucket.',
      [
        talk('oathkeeper', 'Ask Mirren Fane what the plan is', 'The plan is that Dilly does it one last time and she is luminous, and he goes home happy, and we have tents until he dies. That is a good plan. Say that it is a good plan. You are doing it again, that thing with your face.'),
        choose('mask-patron', 'oathkeeper', 'Settle what the old man will see', 'He will be at the shop at noon. Whatever it is, I need to know tonight, because someone has to do the lights.', {
          princess: { label: 'Give him the Princess', hint: 'He dies happy and the tents are safe. Dilly must put her on one more time.', say: 'Then it is going to be the best thing that we have ever done. Oh, do not look at me. It can be a kindness and it can be a swindle. I have the lighting for both.', d: 6 },
          tents: { label: 'Take him round the back', hint: 'He sees where thirty years of money went. He also sees that there was never any Princess.', say: 'Through the hat shop. No lights. I shall take him by the arm myself, and I want you on the other side, in case it is his heart.', d: { 'oath-13': 4, 'oath-12': 3 } },
        }),
      ], { after: ['mask-2', 'mask-3'], xp: 0.9, gold: 22 }),
    quest('mask-5a', 'The Best Thing We Have Ever Done', 'artisan',
      'We need a hall by noon. I have got a hall, but it is flat. We need columns, a stair that will hold a real weight, and the snow. There must be snow; it is in the letters. And something has got into the store at the house and is wearing the good curtains.',
      [
        bring('artisan', { timber: 8, fibre: 4 }, 'Bring timber and fibre for a stair that bears weight', 'It is the only real thing on the stage. If you ever want to know what matters in a scene, look at which bit is made of oak.'),
        hold('shop', 60, 'Keep the creatures from the lane while the scene is played', 'Through the canvas you hear him say: "You are older than I thought." And you hear Dilly, after a silence that is not in any script, say: "So are you, my dear." Neither of them says anything for some time after that. Then the snow starts.'),
      ], { after: 'mask-4', when: { did: { 'mask-patron': 'princess' } }, xp: 1.1, gold: 25 }),
    quest('mask-5b', 'Round the Back', 'chronicler',
      'He got as far as the sandbag, love, and he sat down on it in his good coat. He is not saying a word. There is a little lad showing him a beetle. And I have just had it from the market that something is coming down through the wood toward the noise, and I am not going to be the one to tell him to move.',
      [
        hold('shop', 60, 'Hold the lane behind the shop', 'When it is quiet again he is still on the sandbag. The beetle is on his knee. "Thirty years," he says. "I used to wonder what she did with it." He looks at the tents, and counts them, moving his lips.'),
        talk('quartermaster', 'Tell the letter writer that he is asking for her', 'For me? He wants... oh. He wants to know who wrote the letters. He says that he would like to keep getting them. He says I may leave out the Princess, if I am tired of her, and just say how everyone is.'),
      ], { after: 'mask-4', when: { did: { 'mask-patron': 'tents' } }, xp: 1.1, gold: 25 }),
    quest('mask-6', 'The Unfolded', 'oathkeeper',
      'There is an old house that we never finished. All the scenes that were cut are in there, every ending that did not work, all the lines that were too true. It has had no audience in a hundred years, and now it has heard that somebody told a man the truth, or very nearly. It wants to be seen. It has started to fold people in. It keeps them in their seats.',
      [
        scout('house', 'Enter the Unfinished House', 'There are nine people in the stalls, quite unharmed, staring straight ahead. On the stage your own kitchen has been set, the one from when you were small. It has got the crack in the blue plate right.'),
        hunt('house', 'boss', 1, 'Bring down the curtain on the Unfolded', 'It is a very long death. It does it four different ways, watching you between them, to see which you liked. At the last you do the only thing you can think of. You put your hands together. It bows, and there is nothing behind the bow at all.', { name: 'The Unfolded' }),
        talk('oathkeeper', 'Tell Mirren Fane how it ended', 'You clapped. I am not laughing at you. I have been trying to think all my life what it is that I want, and it was in the front row, being quite sincere, and you got there before me.'),
      ], { when: { any: [{ done: 'mask-5a' }, { done: 'mask-5b' }] }, xp: 1.4, gold: 48, gear: 'rare', shards: 1 }),
    quest('mask-6b', 'One Chair', 'oathkeeper',
      [[{ done: 'mask-7' }, 'I took our new rules round to everyone who stages anything. There is one who will not read them. Lucasta Verrade sells a season ticket: twelve evenings in the Finished City, where the Fold is whole and nobody is in want. The nine you brought out of the stalls were hers. I have thanked that woman from a stage, twice, for her charity. She has locked herself in the Unfinished House with the last performance.'],
        'Those nine in the stalls had tickets. Bought ones. A lady called Lucasta Verrade sells a season: twelve evenings in the Finished City, where the Fold is whole and nobody is in want. I have thanked that woman from a stage, twice, for her charity. Now her nine have seen the house with the lights up, and they have asked for their money back, and she has gone in there and locked the door, with the last performance and one chair.'],
      [
        talk('quartermaster', 'Ask what the season tickets pay for', 'Beds. I have been through it three times, because I wanted it to be a swindle. Four hundred and twelve beds, in the old scene docks, with stoves. She tells the subscribers that no one in the Fold sleeps in a scene dock any more. That is the people who are paying for the scene docks. I went and had a lie down.'),
        scout('house', 'Go back to the Unfinished House', 'The flats are up again, and freshly painted: Plainmarket, with every roof mended and a light in every window. You find your own street. At the back stand three people with tickets in their hands. "We know that it is paint," one of them tells you, quite kindly. "We like it." You show them which door is real. They nod, and stay by it.'),
        hunt('house', 'boss', 1, 'Stop the last performance', 'You hear her before you see her. One foot, in the wrong place. The screens stop where they are. She looks at the chair, and then she goes down the steps and sits in it, with her mask on her knee, getting her breath. She is a good deal younger than she plays. She has paint on her cuffs. "I never did see it from here," says Lucasta Verrade. "You can see the joins."', { name: 'The Audience of One', mob: 'audience-of-one' }),
        choose('mask-purse', 'oathkeeper', 'Settle who pays for the beds now', 'She has given me the keys, and she has given me the ledger. She says that she told one lie to eighty rich people, and four hundred poor ones were warm. I have been trying to be angry with her since noon. But it is the end of the month, and the stoves want feeding.', {
          open: { label: 'Nail the ledger to the theatre door', hint: 'Everybody learns what their evenings bought. Most will stop buying, and half the beds will go cold.', say: 'In her own hand, with the dates. Some of them will pay regardless, now that they know. I have seen it happen. I have also seen it not happen. Get me a hammer, and then get me every blanket in wardrobe.', d: { 'oath-13': 3, 'oath-09': 4 } },
          ticket: { label: 'Keep the season, and print the truth on the ticket', hint: 'The beds stay paid for. The city goes on buying a picture of itself, and knows that it is one.', say: '"This is not how things are. Your silver is for how things are." In quite large type. Lucasta says that it will kill the first act. I said, then write a better first act.', d: 7 },
          share: { label: 'One bed in every house in Plainmarket', hint: 'Nobody has to be sold anything. Nobody in Plainmarket was asked if they had the room, either.', say: 'Four hundred doors, and I am to knock on them. They will say yes to me on the step, and mean it, and then it will be February. Well. Then I shall knock again in February.', d: { 'oath-13': 4, 'oath-12': 3 } },
        }),
      ], { lvl: 11, after: 'mask-6', xp: 1.5, gold: 52, gear: 'rare', shards: 1 }),
    quest('mask-7', 'The Small Print', 'oathkeeper',
      [[{ did: { 'mask-purse': 'open' } }, 'Thirty-one of her eighty are still paying. Thirty-one! They come and look at the ledger and they go in and pay. I have two hundred people sleeping in wardrobe, in the costumes, and the little ones will not take them off. I will not give up stories, mind you. But I would like for once to make one that nobody has to be lied to for. Tell me the rules, and I shall see what I can do inside them.'],
        [{ did: { 'mask-purse': 'ticket' } }, 'They have sold out. With the truth on the ticket, in quite large type. Lucasta is not sure if she has been vindicated or insulted. One old lady has framed hers. I will not give up stories, you see. But I would like for once to make one that nobody has to be lied to for, from the start. Tell me the rules, and I shall see what I can do inside them.'],
        [{ did: { 'mask-purse': 'share' } }, 'Seli Dorn has got a family of five in with the onions. She says that they are no trouble, and she says it every time I pass, and a little louder. I will not give up stories. I need one by February. But I would like for once to make one that nobody has to be lied to for. Tell me the rules, and I shall see what I can do inside them.'],
        'I will not give up stories. You might as well ask the tide people to give up wet. But I would like for once to make one that nobody has to be lied to for. Tell me the rules, and I shall see what I can do inside them. I am good with a frame.'],
      [
        cast('wings', 4, 'Show Mirren what your own Oath looks like on a stage', 'It is not a trick, and somehow it looks like less than one. Up in the painted tree somebody whistles through her fingers.'),
        choose('set-13', 'oathkeeper', 'Settle the rules with Mirren Fane', 'Say it slowly. I am picturing it in lights.', {
          council: { label: 'Councils of the audience', hint: 'Those who watch decide what may be staged on them. They have terrible taste.', say: 'They will want dogs. Every single one of them will want a dog in it. Very well. There can be a dog.', d: { 'oath-13': 8, 'oath-15': 3 }, lean: 'liberation' },
          inspect: { label: 'Inspectors, and a glass star on every false thing', hint: 'Anyone can look for the star. The magic will never be quite whole again.', say: 'A star on everything. Even the snow? Even the snow. I shall make it a very small star. That is art, now, that is not cheating.', d: 10, lean: 'restoration' },
          optout: { label: 'The Theatre decides, and anyone may walk out', hint: 'The work stays whole and strange. You have to know that you are in it before you can leave.', say: 'And an exit, lit, in every scene, that really does open. I promise you. You may lean on it.', d: { 'oath-13': 12, 'oath-10': 2 }, lean: 'dominion' },
        }),
      ], { lvl: 11, after: 'mask-6b', xp: 1.4, gold: 52 }),
    quest('mask-8', 'Just Closing', 'chronicler',
      [[{ did: { 'mask-patron': 'princess' } }, 'He died on Sunday, the old gentleman. In his sleep, in his coat. He has left everything to the Princess of the Fold. The lawyers are having kittens. Dilly wants to know if you would walk her round to the shop.'],
        'He is living behind the hat shop. The old gentleman! He has got a tent. He says that he has never slept so well, and he has taken charge of the beetles. Dilly wants to know if you would walk her round to the shop.'],
      [
        scout('shop', 'Walk round to the shop with Dilly Roux', [[{ did: { 'mask-star': 'everyone' } }, 'There is a little glass star in the corner of the window, and the lane is full of children pointing at it. The bell rings. The man says he is just opening. He does not seem to know what comes next, so Dilly buys a hat.'], 'There is a real door at the back of the shop now, and a real back to the door. The man says that he is just opening. He does not seem to know what comes next, so Dilly buys a hat.']),
        talk('oathkeeper', 'Give Mirren Fane the crown', 'She sent it back with you? Is there a message? "It is not heavy, that was never it." No. No, I know, my darling. Put it over there. We will use it for the dog.'),
      ], { lvl: 12, after: 'mask-7', xp: 0.7, gold: 22, gear: 'uncommon' }),
  ],
});
