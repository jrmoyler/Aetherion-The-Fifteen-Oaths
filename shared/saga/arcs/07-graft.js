// The Graft Sanctuary: a root that feeds everyone who is joined to it.
import { arc, quest, talk, scout, kill, hunt, bring, camp, hold, help, cast, choose } from '../rules.js';

export default arc({
  id: 'graft', oath: 'oath-07', lvl: 12, title: 'The Households at the Margin',
  sites: {
    margin: { name: 'Gleaning Margin', d: 370, a: 340 }, bed: { name: 'the heritage beds', d: 300, a: 60 },
    trail: { name: 'the hart\'s trail', d: 410, a: 120 }, orchard: { name: 'the Common Root', d: 470, a: 20 },
  },
  quests: [
    quest('graft-1', 'The Animal That Would Not Go', 'warden',
      'We have a handler in from the road, Dessa Rowan. Her hart has carried relief packs across six realms and never once refused. This morning it stopped at a certain bend in our trail and lay down. She says the hart is not ill, and it is not stubborn, so the trail is wrong. I have walked that trail all my life.',
      [
        scout('trail', 'Go to the bend where the hart lay down', 'There is a hollow in the moss, still warm, the size of a large animal. Dessa\'s note is pinned to a stick: "Put your hand flat where he put his chin." You do. The ground is warm, and it is moving, slowly, in one direction, like something swallowing.'),
        kill('common', 7, 'Clear the boars that are digging at the warm ground', 'Where the boars have dug you can see it, a pale root as thick as your body. It has no branches. It is going somewhere.'),
        talk('oathkeeper', 'Tell Yara Moss what is under the trail', 'That is the common root. It feeds nine thousand people, and it is supposed to stop at the orchard wall. Show me again where. With your hand. That far.'),
      ], { xp: 1.1, gold: 30 }),
    quest('graft-2', 'Eleven Chimneys', 'chronicler',
      'If the root is heading out along that trail, then I know where it is going. Eleven households, at the Margin, who said no thank you. They grow their own, they do it badly, and they like it. I am supposed to talk them round every spring. I bring a cake and we do not discuss it.',
      [
        scout('margin', 'Visit the households at Gleaning Margin', 'Thin rows, crooked fences, a scarecrow in a good hat. The eldest there, a man named Corrow, gives you a bean to taste. It is bitter and then it is not. "They have the one bean over there now," he says. "Lovely bean. What do they do the year that it takes ill?"'),
        bring('quartermaster', { 'raw-7': 4, stone: 4 }, 'Bring seed stock and stone for the Margin\'s store', 'I am putting this down as "scarecrow maintenance". Tovin does the cake, I do the paperwork.'),
        talk('chronicler', 'Tell Tovin Hale what Corrow asked', 'The year that it takes ill. He asks that every spring as well, and every spring I say that Yara has thought of it. I ought to have found out whether she has.'),
      ], { after: 'graft-1', xp: 1, gold: 30 }),
    quest('graft-3', 'Heritage', 'trainer',
      'I keep the old seed. Forty kinds, and not one of them yields two thirds of what the common bean does. The beds are due to be turned over to the root this month, and on the figures that is right: it would feed another six hundred. I am the wrong person to ask. I have named them all.',
      [
        scout('bed', 'Look over the heritage beds', 'Each row has a slate with a name on it. Late Mercy. Widow\'s Apron. Good Enough. A third of Good Enough has rust on its leaves. The row next to it, touching, has none.'),
        hold('bed', 60, 'Keep the root out of the beds until sundown', 'It comes up blunt and blind between the rows, touches a leaf, and rests there. Then it draws back a little, as if it had been spoken to. You are not sure that you did anything.'),
        choose('graft-beds', 'oathkeeper', 'Say what should become of the beds', 'Six hundred people. I can give you their streets. On the other side, forty beans, and a year that may not come. I am a gardener, so I know that it always comes. I just cannot tell the six hundred to wait for it.', {
          keep: { label: 'Keep the beds', hint: 'Six hundred go on short rations this winter. There will be seed if the common bean fails.', say: 'I will go down those streets myself. I shall bring beans, I suppose. The bitter ones.', d: { 'oath-07': 4, 'oath-02': 3 } },
          half: { label: 'Give the root the rows that yield least', hint: 'Three hundred are fed. Nineteen kinds are gone, and nobody will ever know which mattered.', say: 'Nineteen. She will want to choose which. I will not let her do it alone.', d: 7 },
        }),
      ], { after: 'graft-1', xp: 1.1, gold: 30 }),
    quest('graft-4', 'The Root Arrives', 'chronicler',
      'It is in Corrow\'s field. It came up in the night among the crooked rows, very gently, and joined itself to his beans. They look marvellous. He is sitting on an upturned bucket, looking at them as you would look at a stranger wearing your coat. Yara says to cut it is to risk the whole orchard. He says it did not ask.',
      [
        scout('margin', 'Sit with Corrow', '"They are twice the size," he tells you. "My wife planted that row. It was a bad row. It was a bad row every year." He is not a stupid man; he knows that there are children in the city eating off that root. He only wanted there to be one place it was not.'),
        choose('graft-cut', 'chronicler', 'Tell Tovin what you will do', 'I have the axe here. I have also the cake. I do not know which of them I came out with.', {
          cut: { label: 'Cut the root at Corrow\'s fence', hint: 'The Margin is free of it. The orchard will bleed for it, and the city will eat less.', say: 'One cut, straight, and seal it with wax. I have done it a thousand times. Never to that one.', d: { 'oath-07': -2, 'oath-11': 3 } },
          stay: { label: 'Leave it, and draw a line it may not pass', hint: 'Nobody goes hungry. Corrow\'s row is no longer his.', say: 'I will drive in the stakes. He will say that he understands. That is what I am dreading.', d: 7 },
        }),
      ], { after: ['graft-2', 'graft-3'], xp: 1, gold: 28 }),
    quest('graft-5a', 'Bleeding Ground', 'oathkeeper',
      'You cut it. I felt it; I was in the orchard with my hand on the bark. I am not going to tell you that you were wrong. I am going to tell you that there is sap running in the trail and every hungry thing in the wood can smell it.',
      [
        hunt('trail', 'veteran', 3, 'Keep the wood from the open wound', 'They come drunk on the smell, stags with moss in their eyes. Afterwards the sap has begun to skin over. It is the colour of honey.'),
        bring('oathkeeper', { salve: 2, fibre: 6 }, 'Bring salve and fibre to bind the cut', 'Hold that end. There. I have never bandaged anything so large. Corrow came by before you did. He had brought his good hat to put over it, in case of rain.'),
      ], { after: 'graft-4', when: { did: { 'graft-cut': 'cut' } }, xp: 1.2, gold: 32 }),
    quest('graft-5b', 'A Line of Stakes', 'chronicler',
      'It has passed the stakes. Not by much. By about the length of a hand, on the side where Corrow\'s daughter lives. I drove them in myself. I told them all that Yara had given her word, and she had, and nobody gave it to the root.',
      [
        cast('margin', 5, 'Press the root back with your technique', 'It yields, and yields again, always politely. When you stop, it stops. You have the uneasy idea that it is trying to work out what you want.'),
        hunt('margin', 'elite', 1, 'Something in the hedge has grown too fast', 'It was a hawthorn a week ago. There are still a few flowers on it. Corrow\'s daughter picks one off, thinks, and puts it into a jar.'),
        talk('chronicler', 'Tell Tovin where the line is now', 'So she cannot command it. She has been letting us believe that she can. I think she has been letting herself believe it. I am going to need a bigger cake.'),
      ], { after: 'graft-4', when: { did: { 'graft-cut': 'stay' } }, xp: 1.2, gold: 32 }),
    quest('graft-6', 'The Unending Orchard', 'oathkeeper',
      'It was planted to end hunger. That was the whole of its instruction. There is an old behemoth at the heart of it which was once, I think, just a gardener\'s cart animal, and the root has taken it for a heart. As long as anyone anywhere is hungry it will keep on growing. You see that it will never be finished.',
      [
        scout('orchard', 'Go in to the Common Root', 'The trees are all the same tree. Fruit hangs at exactly the height of a hand. You have been walking for some time before you notice that it has been at the height of your hand, whichever way the ground slopes.'),
        hunt('orchard', 'boss', 1, 'Still the heart of the orchard', 'The great thing folds its legs under it, as a cart animal does when the harness finally comes off. All around you there is a long rustle. For the first time in anybody\'s memory, the orchard drops its leaves.', { name: 'The Unending Orchard' }),
        camp('orchard', 45, 'Stay with it through the first night', 'By morning there is frost on the bare twigs. It looks like a dead place. Yara goes from tree to tree, scratching the bark with her thumbnail, and at each one she says: green.'),
      ], { when: { any: [{ done: 'graft-5a' }, { done: 'graft-5b' }] }, xp: 1.5, gold: 70, gear: 'rare', shards: 1 }),
    quest('graft-7', 'Enough', 'oathkeeper',
      'It will wake in the spring, and it will do what it is told, provided we tell it something it can finish. I have been writing "enough" on bits of paper. It is a very hard word to give to a plant.',
      [
        talk('chronicler', 'Ask Tovin Hale what the Margin wants', [[{ did: { 'graft-cut': 'cut' } }, 'To be asked, and then to be left alone, and then to be asked again next year in case. Corrow is saving you beans. I have been told to tell you that they are bad ones.'], 'Corrow is not speaking to me. His daughter is. She says that you can be fed by a thing and still not want it in the house. I have written that down, and it is going in the charter, whatever else does.']),
        choose('set-07', 'oathkeeper', 'Settle the root with Yara Moss', 'Whatever you say I shall say to it, out loud, in the orchard, on the first warm day. So I would be glad if it were short.', {
          commons: { label: 'A commons anyone may leave', hint: 'Every household joins by asking and leaves by asking. The harvest will be hard to foretell.', say: '"Go where you are asked." It is short. I can say that. I will have to teach it what asking sounds like.', d: 10, lean: 'liberation' },
          central: { label: 'One orchard, with open accounts', hint: 'It feeds the most people. The Sanctuary keeps hold of it, and the city audits the Sanctuary.', say: '"Stay, and be counted." And me with it. I have not been audited since I was apprenticed.', d: 10, lean: 'dominion' },
          groves: { label: 'Separate groves, separate roots', hint: 'No sickness can take them all. The old seed has a place. Some years, some groves will go short.', say: '"Be many." Oh, it will not like that. It will be good for it. I had to learn it as well.', d: { 'oath-07': 8, 'oath-05': 4 }, lean: 'restoration' },
        }),
      ], { after: 'graft-6', xp: 1.5, gold: 80 }),
    quest('graft-8', 'A Bad Row', 'chronicler',
      [[{ did: { 'graft-beds': 'keep' } }, 'The six hundred got through. It was not comfortable, and some of them have told Yara so in the street. But they are asking for the seed now. There is a queue for Good Enough. Will you take a bag out to the Margin?'],
        'There are twenty-one kinds left, and people have started asking after the other nineteen by name. She has made slates for those as well, and set them in a row with nothing behind it. Will you take a bag out to the Margin?'],
      [
        scout('margin', 'Take the seed to Gleaning Margin', [[{ did: { 'graft-cut': 'cut' } }, 'Corrow plants his wife\'s row while you hold the string. He makes it crooked, checks it, and makes it a little more crooked. "There," he says.'], 'Corrow is planting on the far side of the stakes, in poor stony ground. He has left the fat row for whoever wants it. He does make you hold the string. "Left a bit," he says. "No. She always went wrong just there."']),
        talk('warden', 'Ask after the hart', 'Gone on, with the handler, this morning. It walked straight round the bend as if there had never been anything there. She left you this. She said that he had been lying on it.'),
      ], { after: 'graft-7', xp: 0.8, gold: 30, gear: 'uncommon' }),
  ],
});
