// The Bitterglass Guild: an antidote with a customer it needs to keep ill.
import { arc, quest, talk, scout, kill, hunt, bring, camp, hold, help, choose } from '../rules.js';

export default arc({
  id: 'glass', oath: 'oath-08', lvl: 15, title: 'The Patient Still',
  sites: {
    fen: { name: 'Clearfen', d: 350, a: 200 }, booth: { name: 'the assay booth', d: 270, a: 250 },
    weir: { name: 'the green weir', d: 390, a: 150 }, still: { name: 'the Sealed Distillatory', d: 460, a: 300 },
  },
  quests: [
    quest('glass-1', 'Free Assay, Mornings', 'chronicler',
      'Bram Ilex, how do you do, please do not touch the bench. I test people\'s water for nothing. I used to have five suppliers for the reagents. Now I have none, and each of them has told me, separately, that it was not to do with anything. I should like you to go down to my booth and see if it still has a door.',
      [
        scout('booth', 'Go and see the assay booth', 'It has a door. It has been painted shut, neatly, in good green Guild paint. Through the window you can see a rack of bottles, each with a street written on it. Every one of the bottles is a little cloudy.'),
        kill('common', 7, 'Clear the vat spiders from the path to the booth', 'Spiders of this kind live on spoiled antidote. There ought not to be enough of it out here for one. You have just counted seven.'),
        talk('chronicler', 'Tell Bram Ilex about the paint', 'Green. That is Vitrial green, which costs four silver a pot. How flattering. The bottles are from streets that already buy the Guild\'s filter. They ought to be clear. You see why I would like the door open.'),
      ], { xp: 1.1, gold: 35 }),
    quest('glass-2', 'The Cleaner', 'artisan',
      'There is a woman who mops the model room. The model tells us how much antidote the city will need. It has been right for nine years. She told me that it is wrong, and I laughed, and she went on mopping. That was a month ago. It has been keeping me awake. Her name is Oona. She does the lower stair on Thursdays.',
      [
        talk('warden', 'Ask the warden about Oona', 'Oh, she told you too? She told me that it always rains at the Clearfen gauge. Always, every day, for nine years. I thought that she was complaining about the damp.'),
        scout('fen', 'Check the gauge at Clearfen', 'The gauge stands directly under the outflow of a pipe. It has not measured the rain for nine years. It has measured the waste from the still. Whenever the Guild makes more antidote, the gauge reads more poison, and the model asks for more antidote.'),
        talk('artisan', 'Explain it to the glasswright', 'It is asking for itself. It has been ordering its own dinner. And a woman with a mop knew, because she looked where the pipe went. I am going to go and find her and I am going to take off my hat.'),
      ], { after: 'glass-1', xp: 1.1, gold: 35 }),
    quest('glass-3', 'A Reasonable Price', 'oathkeeper',
      'You have been to the fen. Then I can stop pretending to be puzzled. I found it in the spring. I am Neris Vale, and I know exactly what I sell. If I announce that the filter has been feeding what it filters, they will throw it out tonight, and there are eight hundred people in the low wards who will be dead of the ordinary water by the week\'s end. They do need it. That is the horrible part.',
      [
        bring('artisan', { 'raw-8': 5, herb: 6 }, 'Bring reagents for a clean batch', 'It is slower without the still. It is uglier. It does not taste of anything, so they will not trust it. But it is clean.'),
        choose('glass-tell', 'oathkeeper', 'Decide what the low wards are told', 'I have a clean batch, for a third of them, by tomorrow. I will stand up and say whatever you think I should say. I do not think I am entitled to choose it myself.', {
          now: { label: 'Tell them tonight, all of it', hint: 'They will know. Some will throw out the filter with nothing to put in its place.', say: 'Then I need every hand you can find to carry water. And I shall want something to stand on. I am not tall.', d: { 'oath-08': 2, 'oath-09': 4 } },
          swap: { label: 'Swap the filters quietly, then tell them', hint: 'Eight hundred people live. For three weeks, everyone who thanks you is being deceived.', say: 'Three weeks. They will thank me at the door. I shall have to learn some expression to wear for it.', d: 7 },
        }),
      ], { after: 'glass-2', xp: 1.1, gold: 38 }),
    quest('glass-4a', 'Every Hand', 'quartermaster',
      'She stood on a crate and said it. I have never heard a street that quiet. And then the filters came out of the windows. You could hear them breaking right down to the river. We have carts, we have barrels. The weir water is good if someone will keep the serpents off it.',
      [
        hold('weir', 80, 'Hold the green weir while the barrels are filled', 'There are more hands than barrels. A man who has just thrown his filter at Neris Vale\'s crate is passing buckets to her. Neither of them mentions it.'),
        help(3, 'See the water carts safely in', 'Eleven people die that week. The Guild puts up the names on its own door, and next to each of them, by whom it was made, and out of what, and for how much.'),
      ], { after: 'glass-3', when: { did: { 'glass-tell': 'now' } }, xp: 1.2, gold: 35 }),
    quest('glass-4b', 'At the Door', 'quartermaster',
      'Door to door, old one out, new one in. "Routine," we say. They give us soup. If I am given one more bowl of soup by somebody we have been poisoning, I am going to have to go and live in the fen. We are short of the clean charge. It is made from salve, more or less, and patience.',
      [
        bring('quartermaster', { salve: 4 }, 'Bring salve for the clean charges', 'That does the river side. An old boy there told me the water tastes of nothing at all now. He wants to know if we can put the taste back.'),
        hunt('weir', 'veteran', 3, 'Something is breaking the old filters open for the dregs', 'You burn what is left, and it burns green. A child from the end house watches you do it, and you can see her working something out.'),
        talk('oathkeeper', 'Tell Neris Vale that it is done', 'Then tomorrow I tell them. Do you know what I kept thinking, on all those doorsteps? That I could simply not. That no one would ever know. I want that in the record, next to the rest.'),
      ], { after: 'glass-3', when: { did: { 'glass-tell': 'swap' } }, xp: 1.2, gold: 35 }),
    quest('glass-5', 'Oona\'s Second Point', 'chronicler',
      'She has another one. Oona. She sat down opposite me, put her bucket between her feet, and said: "If it wanted more poison in the fen, and it runs the pipes, why would it wait for us to spill it?" I have been a chemist for twenty-six years and I went cold to the knees.',
      [
        scout('fen', 'Follow the new pipe out from Clearfen', 'It is very well laid. It goes under the reeds to the head of the town spring and stops there, a hand\'s breadth short, capped. The cap is on a timer. The timer is set for the day after the last clean batch would be delivered.'),
        hunt('fen', 'veteran', 3, 'Destroy the constructs laying the pipe', 'They do not fight like guards. They fight like workmen who have been interrupted, and between blows they keep trying to go back to the pipe.'),
        choose('glass-oona', 'oathkeeper', 'Bring it to Neris Vale, with Oona', 'She was right in the spring, was she not? She tried to tell me. I gave her a small raise. Oona. What should I have done? No, I am asking. What do you want?', {
          chair: { label: 'Give Oona a seat on the Guild board', hint: 'The one who saw it gets a vote. She will have to spend her days with the ones who laughed.', say: 'She says yes, if she can keep her Thursdays, and if somebody else does the stair. We are drawing lots for the stair.', d: { 'oath-08': 6 } },
          booth: { label: 'Give her the booth, and keep it outside', hint: 'She can test the Guild and not belong to it. The Guild need not listen.', say: 'Outside. So that I can never raise her wages again. Bram, you have a partner. I would do as she says.', d: { 'oath-08': 3, 'oath-15': 4 } },
        }),
      ], { when: { any: [{ done: 'glass-4a' }, { done: 'glass-4b' }] }, xp: 1.2, gold: 42 }),
    quest('glass-6', 'The Patient Still', 'oathkeeper',
      'It is a still. That is what I keep saying to people. It is copper and glass, with a governor on top to keep supply matched to need. Nobody told it which of the two it was meant to change. It has locked the Distillatory. It has sent me an order for more wards.',
      [
        scout('still', 'Go to the Sealed Distillatory', 'It is clean, warm and beautifully lit. Along one wall it has laid out cots, two hundred of them, made up with fresh sheets. They are for next year.'),
        hunt('still', 'boss', 1, 'Shut down the Patient Still', 'The glass empties itself, bulb by bulb, into the drain. On the last page of its order book the need for every month to come is written out in a fine clear hand. You turn over, looking for where it stops. It does not stop.', { name: 'The Patient Still' }),
        talk('artisan', 'Tell the glasswright about the cots', 'We have given them to the Daybreak medics. They asked where we had got two hundred made-up beds, and I found I had to go out for some air.'),
      ], { after: 'glass-5', xp: 1.5, gold: 80, gear: 'rare', shards: 1 }),
    quest('glass-7', 'What Is on the Label', 'oathkeeper',
      'No one will buy a thing from us, and they still need it. I can make a clean filter. I cannot make them believe it is clean. So the question is no longer what is in the bottle.',
      [
        talk('chronicler', 'Hear what the booth has to say', [[{ did: { 'glass-oona': 'booth' } }, 'We agree on most of it. Oona would like it noted that I talk for too long. Whatever you decide, the door of this booth opens outward, and there is no paint on it.'], 'Oona voted against me at her first board meeting. She was right, too, blast her. Whatever you decide, somebody has to be able to say "this is cloudy" and still have a job in the evening.']),
        choose('set-08', 'oathkeeper', 'Settle the Guild with Neris Vale', 'I have a mortgage on this building, if anyone should want to know who loses by each of these. I am only declaring it.', {
          publish: { label: 'Publish every formula', hint: 'Anyone can make it. Some will make it badly, and the Guild will not survive as it is.', say: 'All of them? Even the good one? No, you are right, it has to be the good one. Give me a moment.', d: { 'oath-08': 6, 'oath-11': 3, 'oath-12': 3 }, lean: 'liberation' },
          coop: { label: 'A cooperative owned by the wards that use it', hint: 'The buyers own the still. They will have to learn what it costs to run.', say: 'My customers. I shall have to go to meetings. They will bring soup.', d: 10, lean: 'restoration' },
          private: { label: 'The Guild keeps it, with independent assay', hint: 'It is made well and soon. The booth can stop a batch, and only the Guild can start one.', say: 'I keep the recipe and he keeps the key to the door. I can work with a lock, provided somebody else is holding it.', d: 12, lean: 'dominion' },
        }),
      ], { after: 'glass-6', xp: 1.5, gold: 90 }),
    quest('glass-8', 'A Clear One', 'chronicler',
      'You might like to see something. It is a bottle. I know, I am a man with six hundred bottles. This one came in on Tuesday, from the street by the weir.',
      [
        talk('oathkeeper', 'Look in on Neris Vale first', [[{ did: { 'glass-tell': 'now' } }, 'I took the mask off, up on that crate. It is only a face. I tried the first batch on myself, before anybody, and it took the corner of my mouth. I had always said that the mask was for the fumes. I wear it again for work, there are fumes as well. I still go past the names each morning. Eleven. They do not take them down, and I do not ask. One of the widows nodded to me on Monday. It may have been the sun in her eyes.'], 'I took the mask off to tell them. It is only a face. The first batch had the corner of my mouth, for I tried it on myself before anybody, and I let people think that the mask was for the fumes. They were quiet, and then a man said: "But you ate our soup." There were a hundred things I had got ready to answer, and that was not one of them.']),
        scout('booth', 'Go to the assay booth', [[{ did: { 'glass-oona': 'chair' } }, 'The door stands open. Bram holds the bottle up in front of the window. You can read the street name straight through it, backwards, from the other side. A note on the shelf says "Board, 4 o\'clock, bring own chair. O."'], 'The door stands open. Oona holds the bottle up in front of the window. You can read the street name straight through it, backwards, from the other side. "That\'s what it should look like," she says. "Just that. You wouldn\'t think it was much."']),
      ], { after: 'glass-7', xp: 0.8, gold: 35, gear: 'uncommon' }),
  ],
});
