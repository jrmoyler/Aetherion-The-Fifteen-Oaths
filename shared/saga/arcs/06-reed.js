// The Reed Resonance: a licence that assumes everyone can hear, and a singer who would like to stop.
import { arc, quest, talk, scout, kill, hunt, bring, camp, hold, help, cast, choose } from '../rules.js';

export default arc({
  id: 'reed', oath: 'oath-06', lvl: 10, title: 'The Hush in the Vale',
  sites: {
    vale: { name: 'Hush Vale', d: 340, a: 30 }, stage: { name: 'the cliff stage', d: 290, a: 320 },
    marsh: { name: 'the sounding reeds', d: 380, a: 100 }, amphi: { name: 'the Muted Amphitheatre', d: 460, a: 260 },
  },
  quests: [
    quest('reed-1', 'Slate', 'chronicler',
      '(Amri Fell writes quickly, on a slate, and turns it round.) You are staring at my hands, that is fine, it is where the talking is. I failed the wardsinger\'s licence yesterday. Third time. The test is to say which bell rang. I have warded this valley for nine years. Go and see whether it is still there.',
      [
        scout('vale', 'Look at the wards in Hush Vale', 'Strips of cloth hang on the reeds in long rows, all moving. It takes a while to see that they are not moving with the wind. When a stag goes by on the far slope, a ripple crosses the whole vale toward the houses, and in one window after another somebody looks up.'),
        kill('common', 6, 'Turn the restless stags from the vale', 'At the last house a woman raises both hands and shakes them in the air. It takes you a moment. It is applause.'),
        talk('chronicler', 'Tell Amri the valley is still there', '(The slate.) Good. The examiner says if a ward cannot be heard it cannot be inspected. I offered to teach him to look. He wrote that down as "candidate was evasive".'),
      ], { xp: 1, gold: 25 }),
    quest('reed-2', 'Which Bell', 'trainer',
      'I am the examiner. You have a face like someone who has met Amri. I do not dislike Amri. I have a test, and it has kept bad wardsingers off the cliffs for thirty years, and if I bend it for one I like, I will be asked to bend it for one with an uncle. So bring me a reason that is not a person.',
      [
        scout('marsh', 'Try the test yourself among the sounding reeds', 'You shut your eyes and name eleven bells out of twelve. While you are doing it a drake comes down within a spear\'s length of you, and what gives it away is the shaking of the reeds against your sleeve. No bell rang at all.'),
        hunt('marsh', 'veteran', 2, 'Settle with what else is in the reeds', 'You note down for the examiner that you would have passed, and also that you would have been eaten.'),
        choose('reed-test', 'trainer', 'Report to the examiner', 'Eleven of twelve is a good mark. It is a better mark than mine. Hm. And the thing you did not hear? Go on. What would you have me test?', {
          second: { label: 'Add a second paper: signs seen and felt', hint: 'Amri can pass. The old test stands, and so does the old idea of a proper wardsinger.', say: 'A second paper. Two doors into the one room. The board will like it, because it costs only ink.', d: 8 },
          scrap: { label: 'Scrap it. Test whether the ward works', hint: 'Fair to everyone. Thirty years of licences are suddenly in question.', say: 'Including mine. You did think of that? No. Well, I have now. I had better go and find out if I am any good.', d: { 'oath-06': 4, 'oath-13': 4 } },
        }),
      ], { after: 'reed-1', xp: 1.1, gold: 30 }),
    quest('reed-3', 'The Last Season of Wen Aldis', 'quartermaster',
      'You will have heard her. Everyone has; she is what the wards are tuned to. Wen Aldis has sung the evening ward for twenty-six years. She came in for lamp oil and asked me, as if it were nothing, what becomes of a singer\'s lodgings when she stops. I told her the truth. Then she bought the small tin.',
      [
        scout('stage', 'Hear the evening ward from the cliff stage', 'She walks out, and the whole gorge goes quiet to be sung to. It is very beautiful. You are standing at the side, so you see what the gorge does not: how she stops smiling a half breath before the note, and holds the rail for a good while after it.'),
        bring('artisan', { fibre: 6, 'raw-6': 3 }, 'Bring reed and fibre for a practice screen', 'She said it was for the draught. A screen this thick is not for a draught. You put it up when you do not want people to know how often you have to stop.'),
        talk('oathkeeper', 'Ask Lio Senn about the lodgings', 'The house goes with the post. It always has; it is how we could afford to house her at all. If she retires I must put her out, and if I do not, there are eleven apprentices sleeping in a loft who will ask me why. I have been conducting around this for a year. I am very good at conducting around things.'),
      ], { after: 'reed-1', xp: 1, gold: 28 }),
    quest('reed-4', 'An Understudy', 'oathkeeper',
      'There is a third way, naturally. There always is, when one does not want either of the first two. The wards need not follow a single voice. But for a hundred years they have been told that they do. Someone has to sing against them and see what happens. Safely. Fairly safely.',
      [
        cast('stage', 5, 'Sound a note of your own at the cliff stage', 'The wards flinch. Then one, low on the left, tries it. Then its neighbour. It is a little like watching birds decide to leave a field.'),
        hold('stage', 60, 'Hold the stage while the wards relearn', 'Below, on the road, somebody has stopped to listen. She has a small tin of lamp oil in her hand. She stays until it is over and leaves by the lower path.'),
        choose('reed-wen', 'oathkeeper', 'Tell Lio Senn how it went', 'So it can be done without her. I have the news I wanted, and now I should like not to have it. Who tells Wen Aldis?', {
          wen: { label: 'You do. Tonight, and with the lodgings settled', hint: 'She hears it from the one who benefited. It uses up the apprentices\' housing.', say: 'With the deed in my hand, so that she need not ask. Yes. And eleven apprentices to face at breakfast.', d: 5 },
          choose: { label: 'Nobody. Ask her what she wants to sing', hint: 'She may never stop. She may stop tomorrow, in the middle of the ward.', say: 'Ask her. Heavens. In twenty-six years I do not believe that anyone has.', d: { 'oath-06': 5, 'oath-13': 3 } },
        }),
      ], { after: ['reed-2', 'reed-3'], xp: 1.2, gold: 32 }),
    quest('reed-5a', 'Eleven at Breakfast', 'artisan',
      'He gave the old lady her house, and quite right, and there are eleven apprentices in my workshop because the loft roof has come in. They are sleeping under a harp. I am fond of the young. I am less fond of them before noon. There is an empty terrace out past the marsh. It needs a roof and rather fewer drakes.',
      [
        hunt('marsh', 'elite', 1, 'Clear the drake off the empty terrace', 'It had made quite a good nest. There are ribbons in it, and one shoe.'),
        bring('artisan', { timber: 8, fibre: 6 }, 'Bring timber and thatch for the terrace', 'They thatched it themselves. It looks like a bad haircut. They have already had a complaint about noise, from a farm two miles off, and they have framed it.'),
      ], { after: 'reed-4', when: { did: { 'reed-wen': 'wen' } }, xp: 1.1, gold: 30 }),
    quest('reed-5b', 'What Wen Wanted', 'chronicler',
      '(The slate, and a grin.) She said nobody had asked her since she was nineteen. Then she said she wants to sing something rude. In the vale. Where half her audience will watch her hands and the other half will be shocked. Will you help me put up a stage?',
      [
        bring('artisan', { timber: 6, hide: 2 }, 'Bring timber and hide for a small stage', 'What is it for? No, do not tell me. I have heard. I have already bought a ticket.'),
        hold('vale', 70, 'Keep the vale quiet through the performance', 'It is extremely rude. Amri signs it a beat ahead of her, so that the laugh comes in two waves, first from the left and then the right. Wen Aldis has to stop twice. She does not hold on to anything.'),
      ], { after: 'reed-4', when: { did: { 'reed-wen': 'choose' } }, xp: 1.1, gold: 30 }),
    quest('reed-6', 'The Perfect Chorus', 'oathkeeper',
      'Now that the wards have learned to doubt, one of them has not taken it well. In the old amphitheatre there is a chorus of thirty voices, and none of them has breathed for a century. It has begun to correct people. A shepherd went by whistling and he cannot find the tune any more. He came to me in tears. It was only a little tune.',
      [
        scout('amphi', 'Enter the Muted Amphitheatre', 'As soon as you step down you lose the sound of your own feet. Thirty shapes turn. Every one of them is precisely in tune, and all of them are waiting for you to be.'),
        hunt('amphi', 'boss', 1, 'Break the Perfect Chorus', 'One voice goes flat. You can hear the horror of it run round the ring. Then the flat one does it again, on purpose. It ends in something very like laughter, and after that in ordinary wind.', { name: 'The Perfect Chorus' }),
        talk('chronicler', 'Tell Amri how it sounded', '(The slate.) I was up on the rim, watching. I saw it stop being a wall and turn into thirty people. Then the shepherd came by. His mouth was making the shape. Was it a good tune? (You say it was dreadful.) Good.'),
      ], { when: { any: [{ done: 'reed-5a' }, { done: 'reed-5b' }] }, xp: 1.5, gold: 60, gear: 'rare', shards: 1 }),
    quest('reed-7', 'Who Holds the Baton', 'oathkeeper',
      'I am a good conductor. I say it because it is the difficulty. If I were a bad one, this would be easy, and someone would have taken the stick away. Help me to decide what the wards should listen to, after me.',
      [
        help(3, 'Walk the ward line and mend what you find', 'By the end you know which house will wave, and which will look up, and which will pretend it was not looking.'),
        choose('set-06', 'oathkeeper', 'Settle the wards with Lio Senn', 'Take your time. I shall count silently. It is a habit, I do not mean anything by it.', {
          rotate: { label: 'Conductors by rotation', hint: 'A new hand each season, licensed and checked. Some seasons will be worse than others.', say: 'Each spring, somebody else. I shall sit in the third row with my hands folded, and I shall suffer.', d: 10, lean: 'restoration' },
          stages: { label: 'Independent stages', hint: 'Every vale tunes its own ward. Hush Vale need never sit an examination again.', say: 'Every vale its own music. In between there will be places where they clash. I suppose that one could put a bench there.', d: 10, lean: 'liberation' },
          command: { label: 'One conductor, with written limits', hint: 'The wards stay quick and single. Lio stays, and he may be stopped.', say: 'Limits. In writing. "Shall not conduct around things." You had that one ready.', d: { 'oath-06': 12, 'oath-03': 3 }, lean: 'dominion' },
        }),
      ], { after: 'reed-6', xp: 1.4, gold: 70 }),
    quest('reed-8', 'A Bench', 'chronicler',
      [[{ did: { 'reed-test': 'scrap' } }, '(The slate, underlined.) LICENSED. They came and watched the vale for two days and the examiner fell in the marsh. He passed me and failed himself. He is retaking it on Thursday. Come out to the vale?'],
        '(The slate, underlined.) LICENSED. Second paper. I was the only candidate, so I came first and also last. Come out to the vale?'],
      [
        scout('vale', 'Meet Amri in Hush Vale', [[{ did: { 'set-06': 'stages' } }, 'There is a bench where the vale\'s ward meets the next one along. The two patterns cross over it and make a third, which belongs to nobody. Wen Aldis is sitting there with her eyes shut and a tin of lamp oil beside her, unopened.'], 'The cloths have been let out as far as the road. A cart goes by and the ripple crosses the valley, and you catch yourself looking up at it, as everyone else has done.']),
        talk('chronicler', 'Ask Amri to teach you a sign', '(No slate this time. Amri shows you once, slowly: two hands lifted, shaking. You know that one. Then something new, a flat palm brought down gently, like setting down a cup.) (The slate, afterwards.) That one is "stay as long as you like".'),
      ], { after: 'reed-7', xp: 0.8, gold: 25, gear: 'uncommon' }),
  ],
});
