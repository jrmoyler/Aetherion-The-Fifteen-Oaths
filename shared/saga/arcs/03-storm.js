// The Storm Relay: who climbs the tower in winter, and whose message waits.
import { arc, quest, talk, scout, kill, hunt, bring, camp, hold, help, rift, choose } from '../rules.js';

export default arc({
  id: 'storm', oath: 'oath-03', lvl: 14, title: 'The Order of Messages',
  sites: {
    tower: { name: 'the ninth tower', d: 390, a: 200 }, reach: { name: 'Grounding Reach', d: 330, a: 280 },
    junction: { name: 'the Silent Junction', d: 470, a: 235 }, saddle: { name: 'the Shared Saddle', d: 420, a: 130 },
  },
  quests: [
    quest('storm-1', 'Who Climbs the Tower', 'chronicler',
      'You. Can you climb? Doesn\'t matter, neither can the people who sign the climbing rota. Nine crews have had wages held back since the frost, for messages the Relay says arrived late. I say they were sent late. There is a log at the ninth tower. Fetch it before somebody tidies it.',
      [
        kill('common', 7, 'Clear the raptors nesting on the tower line', 'With the nests down you can see how many of the rungs have been mended with rope.'),
        scout('tower', 'Take the log from the ninth tower', 'The log is wedged behind the stove, dry and exact. Next to each late message somebody has written two times: when it came, and when they were told they could send it. The second is always hours after the first.'),
        talk('chronicler', 'Give Oda Kesh the log', 'Held. Look at that. Held, held, held. Somebody upstairs is deciding who gets to hurry. And then they fine the crew for the wait. I want to say something rude and I want it relayed.'),
      ], { xp: 1.1, gold: 30 }),
    quest('storm-2', 'The Rank of a Flood Warning', 'oathkeeper',
      'So Oda has the log. Good. I was going to have to tell someone. There is an order of messages, and I wrote it. When the line is full, a flood warning goes before a wedding. Somebody must decide that, in advance, while calm. I never published it, because the first question would be where each person\'s own message stands, and I would have to answer.',
      [
        talk('quartermaster', 'Ask to see the order itself', 'Forty-one ranks. Floods first. Relay business is second, which I notice you have noticed. "Wage disputes" is forty.'),
        scout('reach', 'Hear how the order lands at Grounding Reach', 'At the Reach they keep the late messages on a nail by the door. You read the top one. "Come if you can, she is asking for you." It was sent on the third and it arrived on the ninth. Nobody here wants anything from you. They only thought someone should read it.'),
        talk('oathkeeper', 'Tell Tal Ren what is on the nail', 'Rank seventeen, personal. I remember that night. There was a dam. I would rank it the same way again, and I will go and take it off the nail myself, and I do not know what to say to them when I do.'),
      ], { after: 'storm-1', xp: 1, gold: 30 }),
    quest('storm-3', 'Paper', 'artisan',
      'Do you know why Oda sends everything important by hand? She does not trust a wire she can\'t see the other end of. I cannot blame her and I build the wire. Her courier is due over the saddle, on foot, with testimony from the coastal crews. The weather up there is not weather. Go and be company.',
      [
        scout('saddle', 'Meet the paper courier on the Shared Saddle', 'The courier is a boy of about sixteen, with the satchel strapped on under his shirt. He has been told to eat the letters if he is caught. He asks whether you think he could manage it. There are sixty letters.'),
        rift('saddle', 'Close the tear that has opened over the pass', 'The air closes with a snap and all the hair on your arms lies down. "Do they always do that?" the boy asks. He has kept hold of the satchel with both hands the whole time.'),
        choose('storm-paper', 'chronicler', 'Bring the courier to Oda Kesh', 'Sixty statements, signed. Real names, because I told them to use real names. If I nail these up, the Relay can\'t call us liars. It can call us in, one at a time.', {
          names: { label: 'Publish them signed', hint: 'It cannot be dismissed. Some of the sixty will pay for it.', say: 'Signed it is. I\'ll put mine on top in big letters. They can start with me.', d: { 'oath-03': 2, 'oath-06': 4 } },
          redact: { label: 'Publish copies without the names', hint: 'The crews are covered. The Relay will say anyone could have written it.', say: 'I hate it. Do it. Keep the real ones somewhere dry, and somewhere I don\'t know about.', d: { 'oath-03': 4, 'oath-11': 4 } },
        }),
      ], { after: 'storm-1', xp: 1.2, gold: 35 }),
    quest('storm-4a', 'Called In, One at a Time', 'warden',
      'I have been told to bring in the people who signed. Sixty. I have known some of them since they were small enough to carry. My orders say "invite". So I am inviting you to be standing at the Reach when I get there, and to be difficult.',
      [
        hold('reach', 75, 'Stand with the crews at Grounding Reach', 'Wisps come in first, drawn by the crowd, and for a while wardens and wages crews are on the same side of something. When it is over, the warden counts heads, writes "sixty, all present" and goes home.'),
        talk('oathkeeper', 'Ask Tal Ren to withdraw the order', 'I have withdrawn it. It was my council\'s order, issued in my name, on my line. Rank two: relay business. I am beginning to see what is wrong with rank two.'),
      ], { after: ['storm-2', 'storm-3'], when: { did: { 'storm-paper': 'names' } }, xp: 1.2, gold: 35 }),
    quest('storm-4b', 'Anyone Could Have Written It', 'chronicler',
      'You know what they said? "Anyone could have written it." So now we have to be boring. We need the tower bolts. Every crew stamps its own bolts. If the bolts on the ninth were set on the night the log says they were set, then the log is true and nobody has to be named.',
      [
        hunt('tower', 'veteran', 3, 'Get the constructs off the tower footings', 'They were bolting the footings when their orders ran out, and they have been bolting ever since. There are four hundred bolts in one plate.'),
        bring('artisan', { ore: 6, 'raw-3': 3 }, 'Bring ore and conductor to test the stamps', 'Same alloy, same frost line, same night. The log is good. I will sign for that, because I am the one who has to look at the thing.'),
        talk('oathkeeper', 'Put the bolts in front of Tal Ren', 'Well. A bolt is hard to call in for questioning. The council has accepted the log. I accepted it a month ago, and did nothing about it, which I am also entering.'),
      ], { after: ['storm-2', 'storm-3'], when: { did: { 'storm-paper': 'redact' } }, xp: 1.2, gold: 35 }),
    quest('storm-5', 'The Blackout', 'chronicler',
      'I\'m going to tell you something and you can walk away. There is a place where all the lines cross. The Silent Junction. It isn\'t broken. It was switched off, on purpose, by a crew who then sat down beside it. They say they will switch it on when somebody asks them properly. Nobody has. I need to know if they are all right.',
      [
        scout('junction', 'Find the crew at the Silent Junction', 'Five people and a kettle. They have not wrecked anything; every switch is tagged with a name and a time. "There\'s a storm due," the eldest says. "We know what happens if it\'s off when that comes in. We\'ve been waiting for one of them to know it too."'),
        bring('quartermaster', { stew: 1, timber: 6 }, 'Bring stew and firewood for the crew', 'I shall write this up as "maintenance of junction staff". Which it is.'),
        choose('storm-dark', 'oathkeeper', 'The storm is four hours out. Speak to Tal Ren', 'If I order it on and they obey, I have learned nothing. If I go up there and ask, I have admitted who holds the switch. Four hours. The coast is under that storm.', {
          ask: { label: 'Go and ask them', hint: 'The crew keeps its power to refuse, and everyone will know it exists.', say: 'Then get my coat. I have not climbed in eleven years. If I am sick on the ladder, that is not to be relayed.', d: { 'oath-03': 6 } },
          order: { label: 'Order it on, and answer for it after', hint: 'The coast is warned for certain. The crew has been told what its strike was worth.', say: 'On my authority, and I want that written down in ink. They will never forgive me. The coast will not notice, which is how it is meant to feel.', d: { 'oath-03': 4, 'oath-04': 6 } },
        }),
      ], { when: { any: [{ done: 'storm-4a' }, { done: 'storm-4b' }] }, xp: 1.2, gold: 40 }),
    quest('storm-6', 'The Unanswered Circuit', 'artisan',
      [[{ did: { 'storm-dark': 'ask' } }, 'He climbed it. I saw him. They made him hold the kettle. So the line is live, and now that it is live we can hear the thing that has been on it all along. One call, the same call, looping since before any of us. It has started to answer itself.'],
        'The line is live and nobody at the junction is speaking to anybody. And now that it is live we can hear the thing that has been on it all along. One call, the same call, looping since before any of us. It has started to answer itself.'],
      [
        scout('junction', 'Listen at the junction', 'You put your ear to the insulator. "Is anyone receiving," it says. "Is anyone receiving." Then the same voice, a little lower: "Yes. Yes. Go ahead." It has got quite good at it.'),
        hunt('junction', 'boss', 1, 'Break the Unanswered Circuit', 'It comes down in a long bright sigh. In the quiet afterwards one last repeat goes out along the line. You find you have said "Received" aloud, to a piece of wire.', { name: 'The Unanswered Circuit' }),
        camp('junction', 40, 'Stay until the line is steady', 'The first message through is from a lighthouse. It wants to know if anybody has a spare wick.'),
      ], { after: 'storm-5', xp: 1.5, gold: 70, gear: 'rare', shards: 1 }),
    quest('storm-7', 'Rank Forty-One', 'oathkeeper',
      'I looked up what was at the bottom of the list. Rank forty-one is "messages of no practical consequence". I wrote that. I was thirty. Come and help me write something better, or help me stop being the one who writes it.',
      [
        talk('chronicler', 'Hear Oda Kesh', [[{ did: { 'storm-dark': 'ask' } }, 'He climbed the damn tower. So I\'ll be civil. I want the wages back, and a say. I\'m not asking for the moon. I\'d like the moon on record as having been asked about.'], 'He gave an order. It was the right order. That\'s what makes me want to spit. I want the wages back, and I want a day to come when it isn\'t one man in one tower being right.']),
        help(3, 'Clear the tower roads before the frost', 'The crews go up in daylight, for once, with new rope.'),
        choose('set-03', 'oathkeeper', 'Settle the order of messages', 'Whatever we choose, there will be a night when the line is full. Who decides, that night?', {
          central: { label: 'One office, one published order', hint: 'Fast and clear. The Relay still decides, in the open, and can be voted out.', say: 'The whole list on the door, all forty-one ranks, and my name over it to be thrown at. Very well.', d: 10, lean: 'dominion' },
          federate: { label: 'Each tower keeps its own order', hint: 'The crews decide where they stand. Two towers may not agree on the worst night.', say: 'Nine lists. They will quarrel. They will also be the people who can see the water rising. Good.', d: { 'oath-03': 8, 'oath-06': 4 }, lean: 'liberation' },
          licence: { label: 'Licensed operators, open appeal', hint: 'Trained, answerable, and slow to change. Anyone fined may see the log.', say: 'Licences, logs, a bench to appeal to. It is dull. I have had enough of the other thing.', d: 10, lean: 'restoration' },
        }),
      ], { after: 'storm-6', xp: 1.5, gold: 80 }),
    quest('storm-8', 'Of No Practical Consequence', 'chronicler',
      [[{ did: { 'set-03': 'federate' } }, 'Two towers had a blazing row last night about whether a birth beats a cattle auction. Went on for an hour, on an open line. Best thing I\'ve ever heard. Take something up to the ninth for me?'],
        [{ did: { 'set-03': 'central' } }, 'It\'s one office. It\'s his list. But it\'s on the door, and somebody has already crossed out rank two, and he left the crossing out up. Take something up to the ninth for me?'],
        'I am a licensed operator. I had to sit an examination, at my age, set by people I trained. Take something up to the ninth for me? It\'s just paper.'],
      [
        scout('tower', 'Carry Oda\'s letter up to the ninth tower', [[{ did: { 'storm-paper': 'names' } }, 'It is sixty wage slips, paid, with each name in Oda\'s large blunt hand. At the bottom of the bundle there is one for "the kid who offered to eat them".'], 'It is sixty wage slips, paid, each marked only with a number. The crew chief reads them out. At every number somebody in the room says "here", and there is no other sound.']),
        talk('chronicler', 'Tell her it arrived', 'I know. They wired. "Received, all sixty, come if you can." I might. I\'ve never been up there when nothing was wrong.'),
      ], { after: 'storm-7', xp: 0.8, gold: 30, gear: 'uncommon' }),
  ],
});
