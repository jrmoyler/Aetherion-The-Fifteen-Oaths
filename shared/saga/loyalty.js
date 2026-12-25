// The clan thread: what your own Oath makes of the road you have taken. It is told by the warden, the trainer and the
// quartermaster at home, in every realm, and reads rank, suspicion, foreign practice and accords. It never holds up Acts II to IV.
import { quest, talk, scout, hunt, bring, camp, hold, help, cast, choose } from './rules.js';

/** What each clan is afraid of when one of its own comes home with a neighbour's craft. Tokens {fear} and {habit}. */
export const CLAN = {
  'oath-01': { fear: 'Fire that has been taught manners by somebody else goes out just when you need it', habit: 'bank the furnace' },
  'oath-02': { fear: 'A cold that has been hurried cracks whatever it was keeping', habit: 'date the page' },
  'oath-03': { fear: 'A second voice on the line and nobody downstream knows which to trust', habit: 'ground the rod' },
  'oath-04': { fear: 'You can put anything into water, and you can never again take it out', habit: 'close the sluice' },
  'oath-05': { fear: 'Mix your mortar and you do not find out for thirty years', habit: 'tap the wall' },
  'oath-06': { fear: 'One strange note and the whole valley follows it off the cliff', habit: 'tune to the low reed' },
  'oath-07': { fear: 'A graft from the wrong tree takes beautifully, and then in the ninth year it does not', habit: 'turn the bed' },
  'oath-08': { fear: 'Two safe things in one bottle. That is how all of the bad stories start', habit: 'label the glass' },
  'oath-09': { fear: 'If the light can come from anywhere, then nobody has to answer for what it shows', habit: 'trim the lamp' },
  'oath-10': { fear: 'Every correction you borrow is an error you did not measure', habit: 'level the glass' },
  'oath-11': { fear: 'A person with two ways of vanishing is a person that we cannot find when they are hurt', habit: 'wipe the slate' },
  'oath-12': { fear: 'There is only so much of you, and they will have had some of it', habit: 'say the names' },
  'oath-13': { fear: 'Once you have shown them how it is done elsewhere, they start looking for the wires', habit: 'strike the set' },
  'oath-14': { fear: 'Somebody else\'s rhythm in the escapement, and it all runs true until the hour it does not', habit: 'wind the clock' },
  'oath-15': { fear: 'A part from another maker. It fits. They always fit', habit: 'chock the wheel' },
};
export const HOME_SITES = { post: { name: 'the boundary post', d: 270, a: 10 }, hut: { name: 'the watch hut', d: 310, a: 190 } };

export const LOYALTY = [
  quest('loy-1', 'Somebody Has to Do It', 'quartermaster',
    'You have been a long way. We hear about it. "One of ours," people say, as if they had made you out of flour. I wonder if you would like to do something for us that nobody will hear about. The watch hut has not been swept since the last watchman, and he was not a sweeper.',
    [
      scout('hut', 'See to the watch hut', 'There is a stove, a cot, and a great deal of him. On the lintel, watchmen going back a hundred years have cut their marks. Under the last of them is a space about the width of a thumb.'),
      bring('quartermaster', { timber: 5, stone: 3 }, 'Bring fuel and hearthstone for the hut', 'That will do nicely. You did not ask what it was for. I like that in a person. I also like it when they do ask. I am quite easy to please.'),
      camp('hut', 45, 'Keep the watch until somebody comes', 'You do as they do at home, and {habit}, out of nothing but habit. The next watch is a boy of about fifteen. He asks what happens out here. You tell him: this. He is so visibly relieved.'),
    ], { lvl: 8, when: { lvl: 8 }, xp: 0.9, gold: 25 }),
  quest('loy-2', 'The Inquiry', 'warden',
    'It is only a few questions. Sit there. No, there, it is the comfortable one. You have been seen to do a thing that we do not teach. I have to ask, and I have been putting it off, as I expect that you have noticed me doing. They say in the hall: "{fear}." I do not say it. I am telling you what is said.',
    [
      talk('trainer', 'Ask your own trainer what they have been told', 'That you have been learning from strangers. I was cross for a day, I will admit. I thought, what is wrong with what I taught? Then I went and stood in the yard, and tried to do it from the description. I nearly had my eyebrows off.'),
      choose('l-answer', 'warden', 'Answer the inquiry', 'You can say what you like. I shall write it down as you say it. Whatever it is, you are going to eat in the hall tonight, the same as always.', {
        open: { label: 'Say what you learned, and offer to show it', hint: 'The clan will see it for itself. Some will admire it, and some will move their chairs.', say: 'To show it. In front of them. Hm. Well, it is hard to be frightened of a thing once you have seen somebody trip over while they do it. Were you planning to trip?', d: 5 },
        hearing: { label: 'Ask for a hearing, with someone from outside', hint: 'It will be done properly, and be on the record. It takes the clan\'s business out of the clan.', say: 'An outsider in that hall. They will be so angry with you that they will quite forget the first thing. I will arrange it.', d: 3 },
        refuse: { label: 'Decline to answer', hint: 'It is your right. They will go on wondering, and so will you.', say: '"Declined." I have written it nice and small. You know that I shall have to come by, now and again? I will bring a pie. I will still have to come by.', d: -2 },
      }),
    ], { lvl: 6, when: { any: [{ suspicion: 10 }, { foreign: 1 }] }, xp: 0.9, gold: 25 }),
  quest('loy-3a', 'In Front of Them', 'trainer',
    'It is to be out at the post, where there is nothing that you can break. Half of the hall has found some reason to be walking by. I am going to stand next to you. If it goes wrong, I taught you. If it goes right, I am going to say that I taught you as well.',
    [
      cast('post', 5, 'Show them what you have learned', 'Nobody moves a chair, there not being any. An old man at the back says that his mother could do that. No one believes him. He is quite right, as it turns out: she married in.', { foreign: true }),
      talk('trainer', 'Hear what they made of it', 'Three of them have asked me when I am teaching it. I said, I am not. And then I lay awake. I can show you your own craft for another ten years, and I would still only be showing you one side of the wall.'),
    ], { lvl: 7, after: 'loy-2', when: { did: { 'l-answer': 'open' } }, xp: 1, gold: 30 }),
  quest('loy-3b', 'Someone From Outside', 'warden',
    'He is coming tonight, the outside witness. He is a circuit clerk, he does all the realms, he does not like any of them. It would be as well if he were to get here in one piece. It would look very bad for you if he did not, and it would look worse for me.',
    [
      hold('post', 65, 'See the clerk safe past the boundary post', '"Charming," says the clerk, looking at what is left. He has written it down.'),
      talk('warden', 'Hear the clerk\'s finding', 'He says that he has got no fault to find in you. He says that there is a rule against it in all the fifteen realms, and that he has done forty of these, and that in his opinion fifteen halls have been teaching the same fear in different hats. Then he sent us a bill.'),
    ], { lvl: 7, after: 'loy-2', when: { did: { 'l-answer': 'hearing' } }, xp: 1, gold: 30 }),
  quest('loy-3c', 'I Shall Still Have to Come By', 'warden',
    'It is me. I did say. This is the pie. I have been told to walk with you for a day and to see what you get up to, and it struck me that you might as well get up to something useful, and then I can put that.',
    [
      help(3, 'Get up to something useful', 'The warden keeps a decent distance back and writes in a little book. When you look over at the end you find that it is a drawing of a duck.'),
      talk('warden', 'Read the report', '"Subject was observed to help people. Subject shared pie." That is all I am sending. If you should ever feel like telling me, I would like to know. Not for the book.'),
    ], { lvl: 7, after: 'loy-2', when: { did: { 'l-answer': 'refuse' } }, xp: 1, gold: 30 }),
  quest('loy-4', 'A Quiet Word', 'quartermaster',
    'You have some standing here now. I am sorry about it, for this is what it is for. There is a girl in the hall called Perrin, nineteen, clever. She is out by the post three nights a week, and what she does there is not ours. She learned it from a letter. If I know it, then the warden will by the end of the month. I thought that you might like to know it first.',
    [
      scout('post', 'Watch what Perrin does at the boundary post', 'She is dreadful at it. She has got the letter propped against the post with a stone, and she does it wrong, and reads the line again, and does it wrong. She is as happy as anyone you have ever seen.'),
      choose('l-report', 'quartermaster', 'Decide what to do with what you know', 'I am only the stores. I have got no opinion. I have put aside an apple for her, but that is a matter of apples.', {
        report: { label: 'Tell the warden, and stand beside her', hint: 'It will be in the open. She did not ask for that, and it was hers to say.', say: 'Better that it comes from you than from the hall. She is going to hate you till about the spring. I shall go and get the comfortable chair out.', d: 6 },
        warn: { label: 'Tell Perrin that she has been seen', hint: 'She gets to choose. You will have kept a secret from your own clan.', say: 'She will say "seen by whom?", and you will have to say it. All right. Give her the apple.', d: 1 },
        teach: { label: 'Go out there and correct her stance', hint: 'If it is wrong, there will be two of you doing it.', say: 'Will you? I never heard that. I did not hear it in the least. Would you take two apples?', d: -1 },
      }),
      hunt('post', 'veteran', 2, 'Something else has been watching her practise', [[{ did: { 'l-report': 'teach' } }, 'She gets it right for the first time in the middle of it all, by accident, and says a word that you did not teach her.'], 'She is sitting on the ground with the letter held over her head like an umbrella. "I had nearly got it," she says.']),
    ], { lvl: 14, when: { rank: 5, lvl: 14 }, xp: 1.2, gold: 45 }),
  quest('loy-5', 'Two Signatures', 'chronicler',
    'An accord! With both names on it! I have not entered one of these since I had this job. It is a paper to say that you belong here, and that you may also be from somewhere else. There is no box for it on the form. I have drawn one. I should like you to do one small thing to christen it.',
    [
      bring('artisan', { stone: 6, timber: 4 }, 'Bring stone and timber for a two-faced post', 'It is a post with an arm on either side. I had only ever made them to say "keep out". Do you know that it uses exactly the same amount of wood?'),
      scout('post', 'See it set up at the boundary', 'One arm points home, and one points away. A farmer, going past, wants to know what it means. You say that it is a road sign. He gives this some thought. "About time," he says.'),
    ], { lvl: 10, when: { accords: 1 }, xp: 0.9, gold: 40 }),
  quest('loy-6', 'The Long Way Back', 'chronicler',
    'They are not selling to you, I hear. The hall goes quiet. I have been here for longer than anyone, and I can tell you what generally happens now. They will wait for you to say sorry, and you will wait for them to say it, and you will all be dead. Or else you can come with me and carry some water.',
    [
      help(3, 'Do what needs doing, where they can see it', 'No one says a word. On the third day, somebody has left a pair of gloves on the wall, about your size.'),
      bring('chronicler', { timber: 6, herb: 4 }, 'Bring wood and herbs for the oldest house', 'She was the loudest against you, that one. She has asked me who it was that brought the wood. I said that I could not recall. She said: "Tell them the herbs were a bit old."'),
      choose('l-back', 'chronicler', 'Say something in the hall', 'They have asked if you have got anything to say. They have gone and kept you a seat. It is by the draught. But it is a seat.', {
        sorry: { label: 'Say that you were wrong', hint: 'If you think so.', say: 'That was well said. That was short. Half of them had got an answer ready for a long one, and now they do not know where to put it. Come and eat.', d: 12 },
        stand: { label: 'Say why, and that you would do it again', hint: 'If you think so.', say: 'Well. That was not what they had wanted. But old Marrow has moved up, do you see? She has never been able to abide an apology. Come and eat.', d: 8 },
      }),
    ], { lvl: 6, when: { rankBelow: 3 }, xp: 1, gold: 20 }),
  quest('loy-7', 'What It Is For', 'oathkeeper',
    [[{ did: { 'l-answer': 'refuse' } }, 'The assembly has written to each of the clans, and asks us who is to speak for us. You once declined to answer this hall. I find that I am going to propose you all the same. I should like to know what you would say.'],
      [{ rank: 6 }, 'The assembly has written to each of the clans, and asks us who is to speak for us. There was not a great deal of discussion. I should like to know what you would say.'],
      'The assembly has written to each of the clans, and asks us who is to speak for us. There was some discussion. It was fairly loud. And then the quartermaster said your name, and it stopped. I should like to know what you would say.'],
    [
      camp('hut', 50, 'Think it over in the watch hut', 'Somebody has swept. On the lintel, in the space that was about a thumb wide, somebody has cut your mark. It is not very well done. It is the hand of a boy of fifteen.'),
      choose('l-voice', 'oathkeeper', 'Tell your Oathkeeper what the Oath is for', 'It need not be grand. They are going to be there for a week.', {
        keep: { label: 'It is a thing we look after', hint: 'The clan first. Its craft, kept whole and kept well, and lent with care.', say: 'We look after it. And it looks after us. And then we get up in the morning. Yes. You could say that, and sit down.', d: 8 },
        lend: { label: 'It is a thing we are lent', hint: 'The craft was never only ours. It should be easier to teach, and easier to leave.', say: 'Lent. So that somebody might want it back. You know that there are a few in there who are going to choke on their bread. Say it to them anyway, and say it in just that voice.', d: 4 },
      }),
      talk('trainer', 'Say goodnight to your trainer', [[{ done: 'loy-3a' }, 'I have begun a class. It is the other thing. The one that you showed us. I am a day ahead of them, and they have not noticed. If you should be passing, I am having trouble with the second part.'], 'Speaking for us! I remember when you could not {habit} without somebody holding the other end. Go to bed. Stand up straight when you do it. That is all I have ever really known.']),
    ], { lvl: 20, after: 'loy-1', when: { lvl: 20 }, xp: 1.3, gold: 80, gear: 'rare' }),
].map((q) => ({ realm: 'own', sites: 'home', clan: true, ...q }));
