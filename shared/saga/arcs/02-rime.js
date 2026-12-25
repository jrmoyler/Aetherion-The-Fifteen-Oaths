// The Rime Archive: a sleeper, a signature, and who may speak for someone who cannot.
import { arc, quest, talk, scout, kill, hunt, bring, camp, hold, help, choose, cast } from '../rules.js';

export default arc({
  id: 'rime', oath: 'oath-02', lvl: 12, title: 'The Uncatalogued Sleeper',
  sites: {
    melt: { name: 'Meltgate', d: 360, a: 20 }, vault: { name: 'the Uncatalogued Vault', d: 470, a: 110 },
    farm: { name: 'the ice terraces', d: 330, a: 175 }, cairn: { name: 'the readers\' cairn', d: 420, a: 260 },
  },
  quests: [
    quest('rime-1', 'Consent, Page One of Three', 'chronicler',
      'My mother is on the fourth level of the vault. She has been there nineteen years. She is not dead, and people lower their voices as though she were. I have the first page of the form she signed. It says there are three. Would you help me look for a page?',
      [
        talk('quartermaster', 'Ask who files the stasis papers', 'Page two of anything goes to the terraces for copying, because the light is good there. Whether it comes back is a matter of weather and character.'),
        scout('farm', 'Search the copyists\' huts on the ice terraces', 'The huts are empty and the wolves have been in them. Under a frozen inkwell you find page two. In a small upright hand it says: wake me when it can be cured. Beneath that, in a different ink, somebody has added: or when the Archive judges it useful.'),
        kill('common', 6, 'Thin out the wolves around the terraces', 'The copyists come back up in a line, carrying their lamps. They thank you, then ask whether you touched anything.'),
        talk('chronicler', 'Give Nemi Or the page', 'That is her hand, down to "cured". That is not her hand, after. Thank you. I had got used to thinking I was unreasonable.'),
      ], { xp: 1.1, gold: 30 }),
    quest('rime-2', 'Conditions of Temperature', 'oathkeeper',
      'If the second ink is a forgery, then the Archive has kept one hundred and twelve people beyond their consent. If it is a lawful amendment, then it has not. You will understand that I would like to know which before I speak to any of the families. The cabinets need salts while I find out, and I am short of both salts and people who can wait.',
      [
        bring('artisan', { 'raw-2': 4, herb: 4 }, 'Bring cold salts and herbs for the cabinets', 'These will hold the fourth level for a season. She is on the fourth level, is she not, Nemi\'s mother. I always say good morning to that one. I could not tell you why.'),
        scout('vault', 'Read the vault door register', 'The register shows the same clerk altering forms on eleven nights, all in one winter, all in the grain failure. He was a careful man. He dated everything.'),
        talk('oathkeeper', 'Report the dates to Sera Pell', 'That winter we had four physicians and nine hundred sick. If he had woken the sleepers then, they would have died awake. If he had asked them, they would have said so themselves. He did not ask. I knew him. I was his student. I will need a moment.'),
      ], { after: 'rime-1', xp: 1.1, gold: 30 }),
    quest('rime-3', 'The Barley Tables', 'trainer',
      'The school wants a thing and is too polite to be loud about it. The harvest records for the grain failure are sealed. Our students compute famine from invented numbers and get it wrong, because the invented numbers are kinder. The records are at Meltgate, in a locked chest, under a warden who is very fond of the word "context".',
      [
        scout('melt', 'Go to the reading house at Meltgate', 'The chest is where they said. The tables show that the Archive knew by midsummer the barley would fail, and told nobody until the first frost. The margin says: panic would cost more than silence. Then a sum. Then, smaller: check this sum.'),
        choose('rime-tables', 'trainer', 'Decide what the students get to read', 'So we knew. My grandmother queued at Meltgate for three days that year. Before I hand these to a room of fourteen-year-olds, tell me how you would do it.', {
          whole: { label: 'All of it, margins included', hint: 'The students see exactly what was decided. So will everyone they tell.', say: 'Then they will learn arithmetic and one other thing. I shall stand at the back.', d: { 'oath-02': 2, 'oath-07': 4 } },
          figures: { label: 'The figures now, the margins when they ask', hint: 'Good sums, and no riot at the school gate. But someone has decided for them again.', say: 'They will ask. The good ones ask by the second week. I will not pretend I do not know.', d: 6 },
        }),
        help(2, 'See the grain road through Meltgate safe', 'Three carts of barley come through while you stand there. The carters do not know what any of this is about, and one of them gives you an apple.'),
      ], { after: 'rime-1', xp: 1, gold: 25 }),
    quest('rime-4', 'Page Three', 'chronicler',
      'I know where page three is. It was never lost. It is in the possession of my mother\'s physician, who retired to the readers\' cairn, and who has written to say he will give it to anyone but me. I would rather you did not tell me what he says about me. You may tell me what he says about her.',
      [
        scout('cairn', 'Find the physician at the readers\' cairn', 'There is a chair at the cairn with a blanket on it, and a letter under a stone. "She did not want waking for a cure," it says. "She wanted waking when her child was old enough not to need her. She said that was the harder illness. I ought to have said so nineteen years ago. I was fond of her, and I was afraid Nemi would stop visiting."'),
        hunt('cairn', 'veteran', 2, 'Something has been reading over his shoulder', 'The wraiths come apart into loose words. The blanket is still warm. A line of old, careful footprints goes on down toward Meltgate, unhurried.'),
        choose('rime-page', 'chronicler', 'Tell Nemi what page three says', 'You have it. You are holding it as though it were hot. Is it about her or about me?', {
          all: { label: 'Hand over the letter', hint: 'Nemi learns why the physician kept silent, and whom he was protecting.', say: 'Old enough not to need her. I am forty-one. I went every week. I thought I was being good.', d: 4 },
          her: { label: 'Tell only what she asked for', hint: 'Nemi hears her mother\'s wish without the physician\'s excuse.', say: 'When I no longer needed her. That is like her. She always did leave a thing until it was properly finished. What did he say about me? No. I asked you not to.', d: 6 },
        }),
      ], { after: 'rime-2', xp: 1.2, gold: 35 }),
    quest('rime-5a', 'A Question Put to the Ice', 'oathkeeper',
      'If we are to wake anyone, we must ask first, and there is a way to ask. A sleeper surfaces for a few minutes if the cold is lifted evenly and slowly. It has been done twice. It needs heat, patience, and no interruptions. You supply the last.',
      [
        cast('vault', 5, 'Lend your technique to the slow thaw', 'The frost on the glass goes clear in a widening circle. Behind it a woman\'s eyes move. Nemi says one word, very quietly. The woman\'s hand opens, and closes again. Sera writes down the time.'),
        hold('vault', 70, 'Keep the vault quiet while she surfaces', 'It is over in four minutes. "She asked if I had eaten," Nemi says. Sera Pell is still writing, and her writing is not good.'),
        talk('oathkeeper', 'Ask Sera Pell what she recorded', 'Subject oriented to time. Subject expressed a preference. I have struck out "subject". I am too old to have needed striking it out.'),
      ], { after: 'rime-4', alternative: 'rime-5b', when: { standing: ['oath-02', 15] }, xp: 1.3, gold: 40 }),
    quest('rime-5b', 'The Night Desk', 'warden',
      'The Oathkeeper would like to ask the sleepers. The council would like her not to, and does not know you well enough to trust you with a door. So tonight there is nobody on the night desk between the second bell and the third. I am telling you this as a complaint about staffing.',
      [
        camp('vault', 45, 'Wait out the second bell by the vault', 'Between the bells the cold settles and the building talks to itself. Nemi comes at last with a lamp under a cloth. Through the glass, for perhaps a minute, a hand opens against the frost.'),
        hunt('vault', 'veteran', 3, 'The open door has let the old wraiths wander', 'Quiet again. "She asked if I had eaten," Nemi says, and laughs, and then does not stop when you expect.'),
        talk('warden', 'Return the key nobody lent you', 'I have no idea what you are giving me. It goes on the third hook.'),
      ], { after: 'rime-4', alternative: 'rime-5a', when: { not: { standing: ['oath-02', 15] } }, xp: 1.3, gold: 40 }),
    quest('rime-6', 'The Unthawing Custodian', 'oathkeeper',
      'There is one more person to ask, and he is awake. The Custodian has kept the lowest level alone for longer than the register runs. A patient there once refused to be woken, and he swore to see that respected. He has heard we mean to open the levels. He has closed the stair.',
      [
        scout('vault', 'Go to the closed stair', 'He has written on the door in frost, the same sentence over and over, as a man does to stay awake. She said no. She said no. She said no.'),
        hunt('vault', 'boss', 1, 'Get past the Unthawing Custodian', 'He goes down on one knee, still between you and the stair. You tell him that no still means no. He makes you say it again. Then he gives you the key, and it has worn the shape of his hand.', { name: 'The Unthawing Custodian' }),
        talk('chronicler', 'Bring Nemi the Custodian\'s key', [[{ did: { 'rime-page': 'all' } }, 'Everyone in this building has been protecting somebody by not telling them something. He at least wrote his on the door.'], 'He kept one person\'s no for all that time. I would like him to be given a chair. And a window, if he can stand it.']),
      ], { after: 'rime-3', when: { any: [{ done: 'rime-5a' }, { done: 'rime-5b' }] }, xp: 1.5, gold: 70, gear: 'rare', shards: 1 }),
    quest('rime-7', 'Three Ways to Wake', 'oathkeeper',
      'One hundred and twelve people. Some asked for a cure that now exists. Some asked for things that will never happen. I have drafted three procedures. I would trust any of them if I were running it, and I will not always be running it.',
      [
        talk('chronicler', 'Ask Nemi Or what the families want', 'They want to be asked. After that they want nineteen different things. Please do not tell anyone the families want closure. I should like to meet the person who first said that.'),
        bring('quartermaster', { salve: 2, broth: 1 }, 'Bring salve and broth for the first who wake', 'Broth. Nobody else thought of broth. We had forty pages on temperature.'),
        choose('set-02', 'oathkeeper', 'Settle the waking with Sera Pell', 'If I use the wrong word here, someone will be cold for another nineteen years. Which one?', {
          release: { label: 'A staged release, asked one by one', hint: 'Every sleeper is surfaced and asked. It will take years, and some will die of the asking.', say: 'One by one, then, and in their own words. I will begin with the ones who frighten me.', d: 10, lean: 'liberation' },
          audit: { label: 'An outside audit behind a seal', hint: 'Every form is checked by people who do not work here. Until they finish, nobody moves.', say: 'Strangers in my vault, with pencils. If they find what I expect, it should not be me who gets to phrase it.', d: 10, lean: 'restoration' },
          copies: { label: 'Verified copies under Archive authority', hint: 'The Archive keeps the decision, but families hold a true copy and can compare.', say: 'We keep the key and they keep the proof. It is less than they deserve and more than we have ever given.', d: { 'oath-02': 12, 'oath-09': 3 }, lean: 'dominion' },
        }),
      ], { after: 'rime-6', xp: 1.5, gold: 80 }),
    quest('rime-8', 'Whether She Has Eaten', 'chronicler',
      [[{ did: { 'set-02': 'release' } }, 'She was the ninth. She was awake for an hour and a half. I have been trying to write it down, and I find I am only writing down what we had for lunch.'],
        [{ did: { 'set-02': 'audit' } }, 'The auditors are very thorough. They have reached the second level. She is on the fourth. I bring them tea, and I do not ask, and they look at me as though I had asked.'],
        'I have the copy. Three pages, certified, with a seal on each. I read it on the days I do not go down. I go down less. I think that might be what she had in mind.'],
      [
        scout('melt', 'Walk to Meltgate with a letter for the school', [[{ did: { 'rime-tables': 'whole' } }, 'The students have pinned the barley tables to the reading house wall and corrected the sum. Panic would have cost less. Someone has drawn a neat box around the answer and someone else has drawn a face in it.'], 'The students have asked. It took them eight days. The margins are pinned to the reading house wall under a sign in several hands that reads: WE WOULD HAVE SHARED.']),
        talk('chronicler', 'Come back to Nemi Or', 'I am putting your name in the register. Visitors, fourth level. There is a column for relation. I have written "witness". I hope that is all right.'),
      ], { after: 'rime-7', xp: 0.8, gold: 30, gear: 'uncommon' }),
  ],
});
