// Acts II to IV. They follow the finished campaign and draw on whatever the regional arcs, or their reviews, have settled.
// Nothing here is gated on standing, rank or a particular choice: a choice changes the road, never whether there is one.
import { quest, talk, scout, kill, hunt, bring, camp, hold, help, cast, rift, choose, attest } from './rules.js';

export const MAIN_SITES = {
  chamber: { name: 'the Confluence Chamber', d: 380, a: 160, oath: 'oath-09' },
  line: { name: 'the wardline', d: 330, a: 60, oath: 'oath-09' },
  bank: { name: 'the far bank', d: 360, a: 210, oath: 'oath-11' },
  desk: { name: 'the readers\' cairn', d: 400, a: 262, oath: 'oath-02' },
  ridge: { name: 'the listening ridge', d: 340, a: 110, oath: 'oath-10' },
  copy: { name: 'the copyists\' road', d: 320, a: 150, oath: 'oath-02' },
  steps: { name: 'the public steps', d: 300, a: 270, oath: 'oath-09' },
  cut: { name: 'the reed cut', d: 300, a: 310, oath: 'oath-11' },
};

const R = 'oath-02', K = 'oath-05', S = 'oath-03', D = 'oath-09', O = 'oath-10', C = 'oath-11', I = 'oath-15', T = 'oath-04', E = 'oath-14';

export const MAIN = [
  // ---------- Act II: Terms of Power ----------
  quest('m2-1', 'The Archivist\'s Desk', 'oathkeeper',
    [[{ ward: 'relief' }, 'You sent for the wagons, and let the record wait. I had an opinion about that, when I heard. I have since met two of the people who were on them. We have been clearing the Archivist\'s desk. I would like you to see it before anybody tidies it, and that includes me.'],
      [{ ward: 'evidence' }, 'Your record reached us with the wax unbroken. I have read it eleven times. We have been clearing the Archivist\'s desk, and there is a gap in the dust there, the shape of the thing you carry. I would like you to see it before anybody tidies it, and that includes me.'],
      'You carry the fragment. We have been clearing the Archivist\'s desk, and there is a gap in the dust there, the shape of the thing you carry. I would like you to see it before anybody tidies it, and that includes me.'],
    [
      scout('desk', 'Go up to the Archivist\'s desk at the readers\' cairn', 'There is a cup. There is a stub of candle, and three charters lie open side by side: the Kiln\'s, the Choir\'s and the Court\'s. One line is underscored in all of them. Each realm holds its power "until the breaking is mended". In the margin, in a quick and tired hand: who told them that it could be?'),
      talk('trainer', 'Hear how the Fault Choir reads that line', 'Until the breaking is mended. We carve it over the door. I always took it as a promise. You could take it as a date, I suppose, that nobody would like to arrive.', { realm: K }),
      talk('warden', 'Hear how the Missing Court reads it', 'We have it as well. Only the copy here has got one word scratched out and then put back. You can feel it with your thumb. Somebody, once, tried it without the "until".', { realm: C }),
      talk('oathkeeper', 'Take what you have heard back to Sera Pell', 'So fifteen governments rest upon a repair that not one of them has scheduled. I have drafted a letter to the other fourteen. It says: what would you do if it were mended tomorrow? I expect that the silence will be instructive.'),
    ], { act: 2, realm: R, lvl: 9, when: { finished: true }, xp: 1.4, gold: 40 }),
  quest('m2-2', 'Reading the Break', 'oathkeeper',
    'Sera\'s letter arrived. I thought that it was impertinent and then I could not sleep. You have a piece of the thing itself, and you are allowed to touch it. We keep one here as well, and I am not. We have been looking at the break for six hundred years as you would look at weather. I would like for once to ask it something.',
    [
      cast('ridge', 6, 'Use your technique beside the break, and watch what answers', 'Each time it leans toward you, and each time it takes up the shape of what you did, clumsily, like a child copying a word. It is not attacking. It has been trying for six hundred years to do what we do.'),
      rift('ridge', 'Close the tear that has learned from you', 'It closes. Just at the last it seems to hold out an edge to you, in order that you might do it more easily.'),
      talk('chronicler', 'Ask Cal Ro what it weighed', 'Less, after you had shut it. But here is a thing. It was a good bit less at the haven, and a good bit more at the Kinhold wells, all in the same minute. You mended it here and it sat down over there. On somebody.'),
      choose('m-record', 'oathkeeper', 'Decide where the finding is to be kept', 'Whenever one realm mends its own piece, another pays for it. If that is true, then every ward on the continent is a shove. It has to be written down, and somebody who can use it as a weapon is going to have to keep it.', {
        rime: { label: 'A public copy, at Stillfolio', hint: 'Anyone may read it. That includes whoever broke the ward in the first place.', say: 'Everyone, then. Including the worst person that I can think of. All right. I would sooner that they read it in good light.', d: { 'oath-02': 5 } },
        dawn: { label: 'Witnessed, at Daybreak', hint: 'Read aloud once before judges, and then sealed. It can be used in law, by those the law likes.', say: 'Sworn and sealed. Helia will read it out as if it were a list of the dead. It is one, I suppose.', d: { 'oath-09': 5 } },
        court: { label: 'Protected, with the Missing Court', hint: 'Safe from everyone. You would have to be believed without it.', say: 'Where nobody can prove that it exists. I am a scientist, you know, that actually hurts. But the people at the wells would be safe. Yes.', d: { 'oath-11': 5 } },
      }),
    ], { act: 2, realm: O, lvl: 10, after: 'm2-1', xp: 1.5, gold: 45 }),
  quest('m2-3a', 'Fair Copies', 'trainer',
    'A public copy means a public reading, and that means copies for people who cannot climb to Stillfolio. We have thirty students, and a cramped hand each. The first cart goes down the copyists\' road tonight. There are people who would prefer that it did not. I have told my students that this is what a library is for.',
    [
      hold('copy', 75, 'Guard the cart on the copyists\' road', 'A bundle has burst. The students go after the pages on their hands and knees, by lamplight, and one of them stops, and sits back, and begins to read. The others let her.'),
      talk('chronicler', 'Hand Oda Kesh her copy, at the Relay', 'So they push it on to each other. Every one of them. And they all know. I am going to read this out on the open line at supper time, and I\'m going to go slowly.', { realm: S }),
      talk('oathkeeper', 'Tell Sera Pell that it has been read', 'Four realms have written to deny it. Not one of them has denied the same part. I have pinned up the letters side by side. It makes quite a good confession.'),
    ], { act: 2, realm: R, lvl: 11, after: 'm2-2', when: { did: { 'm-record': 'rime' } }, xp: 1.4, gold: 45 }),
  quest('m2-3b', 'Read Once Aloud', 'oathkeeper',
    'I shall read it myself. All of it, in one sitting, before the bench. After that it goes under seal. You ought to know that two of the judges have asked if the page about the wells might be summarised. I said that they could be summarised.',
    [
      bring('chronicler', { herb: 6, fibre: 4 }, 'Bring supplies for the people from the wells', 'They have walked here for it. Eleven of them. One of them is not going to get much further. She wants to sit at the front.'),
      hold('steps', 75, 'Keep the public steps while it is read', 'It takes two hours. At the page about the wells an old woman in the front row says, not loudly, "That was a Tuesday." Helia stops, takes up her pen, and writes it in.'),
      talk('oathkeeper', 'See it sealed', 'It is sealed. I have put down eleven names as witnesses, and not one of them is a judge. Let somebody try to have that struck out.'),
    ], { act: 2, realm: D, lvl: 11, after: 'm2-2', when: { did: { 'm-record': 'dawn' } }, xp: 1.4, gold: 45 }),
  quest('m2-3c', 'Taken on Trust', 'oathkeeper',
    'I have a document that does not exist, saying a thing that nobody will thank us for. It is as safe as anything in the world. Now you will have to go and be believed, with nothing in your hands. I can tell you how we do it. You do not argue. You go to the one who has the most to lose, and tell them first.',
    [
      talk('oathkeeper', 'Tell Adra Kest, whose wells they are', 'The minute that you shut it. I was at the well head. I saw the water jump. I did not say anything to anyone, for I thought that I would not be believed. Sit down. You look the way I felt.', { realm: 'oath-12' }),
      hunt('cut', 'veteran', 3, 'Somebody has followed you as far as the reed cut', 'There is a paper on one of them, a decent copy of your own face. Someone does think that it exists.', { realm: C }),
      talk('oathkeeper', 'Tell Veya Noll that you were believed', 'By one person. It is generally one person. After that it is two. I shall move it tonight, all the same. No, I am not going to tell you where.'),
    ], { act: 2, realm: C, lvl: 11, after: 'm2-2', when: { did: { 'm-record': 'court' } }, xp: 1.4, gold: 45 }),
  quest('m2-4', 'Three Honest Answers', 'oathkeeper',
    'You are asking fifteen powers to consider that they may be shoving each other into the sea. They will ask what you know of any of them. At the moment you know what the brochure says. Go and be of some use somewhere. Settle something. When there are three realms that will speak for you, I shall call a hearing, and I will see to it that it is a mixed one.',
    [
      attest(3, 'Settle three realms, by their long road or by a civic review', 'Three. I have the letters here. One of them is mostly about soup.'),
      talk('oathkeeper', 'Bring the answers to Helia Mar', 'Then I am calling it. The Confluence Chamber, by the last light. It has got fifteen doors, so that nobody need come in behind anyone else. That was the only thing they could agree on when they built it.'),
    ], { act: 2, realm: D, lvl: 12, when: { any: [{ done: 'm2-3a' }, { done: 'm2-3b' }, { done: 'm2-3c' }] }, xp: 1.2, gold: 50 }),
  quest('m2-5', 'The Mixed Hearing', 'oathkeeper',
    'They are arriving. The Kiln has brought its own chairs. Somebody will have to have the last word tonight, and it cannot be me, it is my roof. I have two ways to seat them, and I like neither. Go down there first, will you, and see that the room is still empty.',
    [
      hunt('chamber', 'veteran', 3, 'Clear the Confluence Chamber', 'It is a round room, open to the sky, with a dry basin in the middle where the fifteen floors slope together. You realise that anything spilled at any of the doors would end up there.', { realm: D }),
      choose('m-hearing', 'oathkeeper', 'Choose who has the last word', 'Well?', {
        bench: { label: 'The fifteen leaders', hint: 'They can bind their realms tonight. They will be careful of one another.', say: 'Then by midnight there will be a paper, and it will be a cautious one. I shall make sure that there is a paper.', d: { 'oath-09': 3, 'oath-01': 2 } },
        floor: { label: 'Whoever came through the doors', hint: 'Cooks, drivers and widows. It will be true. It may not be enforceable.', say: 'Cal has brought eels. All right, the floor. If this goes wrong then I was never here, and if it goes right I was at the back.', d: { 'oath-10': 3, 'oath-14': 2 } },
      }),
      scout('chamber', 'Stand in the basin and say what you found', [[{ did: { 'm-hearing': 'bench' } }, 'You say it. No one moves. Then Mara Venn says, "Ours goes on to the Graft. We measured it. In my mother\'s time." Yara Moss does not look round. "I know," she says. "We felt it." By midnight there is a paper. It is cautious. All fifteen have signed.'],
        'You say it. A woman stands up at the Kinhold door with a jug, and pours it out over the floor. It runs down to the basin. A man at the Tidal door does the same. No one has asked them to. By midnight you are standing in water up to the ankles, and they are all still talking.']),
      talk('oathkeeper', 'Close the hearing with Helia Mar', 'It is a quarter to one. They know, now, and they know that the others know. Tomorrow each one of them will remember what it is that they have to lose. So sleep. I am going to have to ask you something, and you ought not to be tired when I do.'),
    ], { act: 2, realm: D, lvl: 13, after: 'm2-4', xp: 1.8, gold: 80, gear: 'rare', shards: 1 }),

  // ---------- Act III: Promises at the Wardline ----------
  quest('m3-1', 'An Offer in Good Faith', 'oathkeeper',
    'I said I would ask. Somebody opened a ward from the inside, on the night that this began, and they are still about. You go around by yourself, with that thing in a bag. I can offer you Daybreak: our name, our roads, a guard when you sleep. In return, you tell me before you act within sight of my wards. I mean both halves of it. If you say no then I shall still pass you the salt.',
    [
      talk('chronicler', 'Ask Sorin Kes what Helia\'s promises are like', 'They hold. That is the good news and it is also the warning. She has never broken one in her life. She does not altogether understand people who bend.'),
      choose('m-offer', 'oathkeeper', 'Answer Helia Mar', 'Take as long as you want. I would like it to be a real yes or a real no. I have a drawer full of the other thing.', {
        accept: { label: 'Accept, and promise to tell her first', hint: 'Daybreak will guard you and vouch for you. You will have given your word.', say: 'Thank you. I shall write down what I promised, on this side, and what you did, on that. Here. You keep the one with mine on it.', d: { 'oath-09': 8 } },
        decline: { label: 'Decline, and promise nothing', hint: 'You owe her nothing. If it goes badly you will be alone in it.', say: 'No. All right. I am sorry, and I am a little relieved, and I should not have told you the second part. Would you pass the salt?', d: { 'oath-09': 1, 'oath-11': 3 } },
      }),
    ], { act: 3, realm: D, lvl: 15, after: 'm2-5', xp: 0.9, gold: 50 }),
  quest('m3-2', 'A Ward With Too Much On It', 'chronicler',
    'Do you see the light over the wardline, how it is a little bit yellow? It ought to be white. That is my ward, my clinic hangs from it. It has been taking the shove from four realms since the hearing, for each of them has turned theirs down out of good manners. It will hold until something large leans on it. I have sixty beds.',
    [
      scout('line', 'Look at the wardline', 'It hums like a kettle that is thinking about it. At the foot of it, on the outer side, somebody has set down a neat row of stones and an oar.'),
      hold('line', 80, 'Take the weight off the line for as long as you can', 'For a while it goes nearly white. Then you have to stop, and you watch the yellow come back.'),
      talk('chronicler', 'Ask Rell An about the oar', 'Ah. That would be a signal. If there were a ford. There are forty-one on the far side, and they have come all the way from the wells. We have the one window, tomorrow, when the river drops. It is a pity where the wardline runs. It is a pity that a boat would lean on it.', { realm: C }),
    ], { act: 3, realm: D, lvl: 16, after: 'm3-1', xp: 1.4, gold: 60 }),
  quest('m3-3', 'The Window', 'chronicler',
    'So you have seen it. If my forty-one cross without a word, the ward takes it cold, and that good medic has sixty beds under it. If I give notice, there is a paper, with a time and a place on it, and somebody has been buying papers. The river drops at dusk. I do not like asking. I am asking.',
    [
      scout('bank', 'Go over to the far bank', 'They are sitting quite still among the reeds, as they have been told to. A man is holding a baby and a clock. It is the kind of clock that you would only bring if you had been told that you could bring one thing.'),
      choose('m-window', 'chronicler', 'Settle how the forty-one will cross', [[{ did: { 'm-offer': 'accept' } }, 'You gave her your word, I heard. I would not hold it against you, whichever it is. I would just like to know before I get the oars wet.'], 'You promised nobody anything, I heard. That must be nice. I would just like to know before I get the oars wet.'], {
        notice: { label: 'Tell Sorin: a weight, at dusk, no more than that', hint: 'He can clear the beds under the line. He will not know why, and he will know that he does not.', say: '"A weight, at dusk." He will work it out. He is not going to say so. All right, that is a decent man\'s sort of a paper.', d: { 'oath-11': 4, 'oath-09': 2 } },
        exception: { label: 'Ask Helia for a witnessed exception', hint: 'All of it lawful. She will do it properly, and properly has a clerk in it.', say: 'With a clerk. My lot are going to love that. No, no. If it is written that it was allowed, then it was allowed. It could be used again.', d: { 'oath-09': 5, 'oath-11': 1 } },
        secret: { label: 'Cross in secret, and tell no one', hint: 'The safest thing for the forty-one. The ward will take it with sixty people underneath.', say: 'That is how we have always done it. I shall go slow. It is all I can do about the beds. I will go as slow as I can.', d: { 'oath-11': 7 } },
      }),
      hold('bank', 95, 'See the boats over', 'There are three boats, and then the last one. The man with the clock is in it. In the middle of the river it strikes seven. Everyone on both of the banks hears it, and nobody breathes, and it stops.'),
      talk('chronicler', 'Ask Sorin Kes about the beds', [[{ did: { 'm-window': 'secret' } }, 'It came down on us at seven. We held it. We held it with our hands, more or less. An old man called Tobin fell, getting out of the way, and he has broken his hip. He is all right. He wanted to know what it was. I said the wind. It was not the wind, was it?'],
        'I had them all out from under it by six. Everyone thought it was a drill. It went as yellow as a yolk at seven, and it held, and nobody was in the way. I shall not ask. I would like to say, though, thank you for telling me there was something not to ask.'], { realm: D }),
    ], { act: 3, realm: C, lvl: 17, after: 'm3-2', xp: 1.7, gold: 75 }),
  quest('m3-4a', 'Your Half of the Paper', 'warden',
    'I am to ask you to come to the Oathkeeper, and to bring the bag. I am to be polite about it. She has been sitting there since seven o\'clock last night with a bit of paper in front of her. It is the one with what you promised on it.',
    [
      talk('oathkeeper', 'Face Helia Mar', 'You said that you would tell me first. I am not asking about the boats. I would have said yes to the boats. A man has broken his hip because you decided that I would not. I am taking the fragment into custody. It is going to be in a box, on this table, and I shall be sitting next to it, and nobody is going to be hurt. Leave the bag.'),
      talk('oathkeeper', 'Tell Veya Noll what has happened', 'So she has it. I am sorry. We let you do that for us, and then went home. My people could have it out of there by morning. You will notice that I have not told them to. How would you feel, on the day after?', { realm: C }),
      bring('chronicler', { timber: 4, salve: 2 }, 'Do something for Tobin\'s hip', 'He is delighted. He would like one with a spike in it. I have told him that you did not know that he was there. He said, "Well, now they do." I thought you had better have that.'),
      choose('m-mend', 'oathkeeper', 'Go back to Helia Mar', 'He has shown me his stick. The spike is a great success. The box is there. I have not opened it. I should like to know what we are to each other, before I give it back to you, for I am going to give it back to you. That was never the question.', {
        renew: { label: 'Renew the promise, but smaller', hint: 'You will tell her when people under her wards are at risk. Nothing else.', say: 'When people are underneath. Yes. That is what it should have said the first time. I wrote it too large. I do that.', d: { 'oath-09': 8 } },
        end: { label: 'End it, and say so', hint: 'No promise, and so none to break. She will be fair to you, and that is all she will be.', say: 'Then here is my half back. I shall not think the worse of you. I shall just think of you as somebody that I have to watch. You see? I am telling you first.', d: { 'oath-09': 2, 'oath-11': 3 } },
      }),
    ], { act: 3, realm: D, lvl: 18, after: 'm3-3', when: { did: { 'm-offer': 'accept', 'm-window': 'secret' } }, xp: 1.6, gold: 70 }),
  quest('m3-4b', 'Forty-One at Supper', 'chronicler',
    [[{ did: { 'm-window': 'secret' } }, 'They are over. All forty-one. That medic\'s old fellow with the hip has had a pie sent to him, and no one can say who by. I would take it kindly if you would carry the next one. And then there is a matter of the ward.'],
      'They are over. All forty-one. They are eating as though somebody might take away the table. The clock is up on the shelf. I would like you to come and be thanked, and then there is a matter of the ward.'],
    [
      bring('quartermaster', { timber: 6, 'raw-9': 2 }, 'Bring what Sorin needs to splint the ward', 'Sun metal and good oak. He is out there with a bucket and a ladder. I said, are there not people whose job that is? He said, "Yes, hello."', { realm: D }),
      cast('line', 6, 'Put your own strength into the wardline', 'It takes the weight and passes on a part of it. You feel exactly where it goes. You could follow it with a finger, all the way to somebody else\'s well.'),
      talk('chronicler', 'Tell Sorin Kes where the weight went', 'You could feel it? Which way? Then it is not that there is too much of it. There is the right amount, and no one is holding their share. We have been treating this as a wound, and it is a rota.'),
    ], { act: 3, realm: C, lvl: 18, after: 'm3-3', when: { not: { did: { 'm-offer': 'accept', 'm-window': 'secret' } } }, xp: 1.6, gold: 70 }),
  quest('m3-5', 'Oda\'s Report', 'chronicler',
    'You again. Good. I\'ve been working it out from the other end. I\'ve got nine years of ward readings, off nine towers, and every single dip lands on somebody poor. I\'m publishing. You\'ve been to all of the places and I\'ve only got the numbers. We could do one report. Or you could do yours and I could do mine, and see which one of us they try to stop.',
    [
      kill('any', 10, 'Open up the tower roads for the last readings', 'Three more towers report in. One of the readings is only a drawing of a bucket, and an arrow. It is the clearest of the lot.', { realm: S }),
      choose('m-report', 'chronicler', 'Answer Oda Kesh', 'So? I\'m rude, and I can\'t spell "interstitial". I\'m also right.', {
        joint: { label: 'One report, both names', hint: 'Stronger, and slower. Each of you will have to sign what the other one says.', say: 'Both names. Alphabetical. I looked. I\'m first. We are going to have such a fight about the second page.', d: { 'oath-03': 6 } },
        apart: { label: 'Two reports, a day apart', hint: 'They cannot say that you agreed on a story. They can say that you differ.', say: 'Two witnesses who can\'t stand each other. That is about the best kind. I\'ll go second. I like to have the last word.', d: { 'oath-03': 3, 'oath-09': 3 } },
      }),
      attest(8, 'Bring eight realms to the table, by arc or by review', 'Eight. That is more than half. You can hear it in how the letters are phrased: they have stopped asking whether.'),
      talk('chronicler', 'Hand Oda the last of it', [[{ did: { 'm-report': 'joint' } }, 'It\'s out. Forty pages, and one of them\'s all in capitals, and you let me keep it. Tal ranked it. Rank one. He says he made up a new one. Soft beggar.'], 'Yours went at noon. Mine\'s just gone. We disagree on eleven things, and none of them is the wells. I read yours. It\'s very fair. I\'ve written "very fair" on it in red.']),
    ], { act: 3, realm: S, lvl: 19, when: { any: [{ done: 'm3-4a' }, { done: 'm3-4b' }] }, xp: 1.8, gold: 90, gear: 'rare', shards: 1 }),

  // ---------- Act IV: The Covenant ----------
  quest('m4-1', 'Fifteen Chairs', 'chronicler',
    'They have asked me to do the chairs. For the assembly. I told them, I mend things, and they said yes, precisely. There are fifteen, and the Kiln\'s are on loan, and I have not one that matches. But they will not sit until every realm has an answer on the table. Go on and finish what you began. I will be sanding.',
    [
      attest(15, 'Put every realm\'s answer on the table, by arc or by review', 'Fifteen. The last one comes in by a boy on a mule. He asks if there is any reply. You find that there is not. It has all been said. Now somebody has got to do it.'),
      bring('artisan', { timber: 12, leather: 2 }, 'Bring timber and leather for the last chairs', 'That is fifteen. And I have made one more, a plain one. I thought, somebody is sure to turn up.'),
      talk('chronicler', 'Tell Una Brin that they are ready', 'I have sat in every one. The Court\'s creaks. I could mend it. I have decided to leave it, so that people will know there is somebody there.'),
    ], { act: 4, realm: I, lvl: 23, after: 'm3-5', xp: 1.6, gold: 120 }),
  quest('m4-2', 'Three Ways Down From Here', 'oathkeeper',
    'There are three proposals. People whom I respect have written each of them, and if you put them in one room they would throw things. I want you to hear every one from somebody who believes it. After that you will be asked. You have carried it, and you are the last Unbound, the one person here whom no realm can send for and instruct. So it must be your hand. I am so sorry. I looked for a clause.',
    [
      talk('oathkeeper', 'Hear Sera Pell on Restoration', 'Mend it. If the Weave is whole then nobody has to shove. But a mended Weave would answer to whoever wrote its charter, so I ask for three things: that its scope be written, that it be reviewed by people whom it does not employ, and that those who pay for the crossing be paid. I do not say that it will be as it was. I have read what it was.', { realm: R }),
      talk('warden', 'Hear the Kiln\'s warden on Dominion', 'One hand on the wheel. I know how it sounds. But I was at the seventh vent, and I have seen what fifteen good people do in an emergency, they hold a meeting. Let one Oath carry it, and bind that Oath so tight that it squeaks. Somebody has to be the one who gets blamed. That is what power is, or it is what it ought to be.', { realm: 'oath-01' }),
      talk('chronicler', 'Hear Kavi Sen on Liberation', 'Let it go. All of it, slowly, a valley at a time. Let every place hold its own share, and know whose hands the rest is in. It will be worse, to begin with. I have run a spring with nobody\'s permission for eleven years. What I can tell you is that people do bring back the cup.', { realm: T }),
      camp('chamber', 60, 'Sit by yourself in the Confluence Chamber', 'Fifteen floors slope down to where you are sitting. It has rained, and there is a little water in the basin. You take the fragment out of the bag. It is fifteen pieces, and you can no longer find the joins. It does not say anything. It never has. The Archivist gave it to you, and did not have the time to tell you why, and you see now that you have stopped waiting to be told.'),
    ], { act: 4, realm: D, lvl: 24, after: 'm4-1', xp: 1.5, gold: 120 }),
  quest('m4-3', 'The Covenant Decision', 'oathkeeper',
    'They are all sitting down. The Court\'s chair creaked, and four people drew their weapons, and then it was rather easier. No one will hurry you. When you have said it I shall ask you if you are sure. I will only ask once.',
    [
      choose('m-ending', 'oathkeeper', 'Say what is to be done with the Weave', 'Say it to me, and I will say it to them. You may still change your mind until I ask you if you are sure.', {
        restoration: { label: 'Restoration: mend the Weave, under a charter', hint: 'The break is closed. A shared charter governs what it may do, who reviews it, and who is paid for the crossing.', say: [[{ lean: ['restoration', 5] }, 'Restoration. A good many of the realms have already settled themselves by something like it: charters, benches, open books. They know what it costs.'], 'Restoration. Few of the realms have tried to live by a charter as yet. They will have to be taught it on the way. It can be done.'] },
        dominion: { label: 'Dominion: one Oath carries the Weave, bound by law', hint: 'The break is held by a single hand. Others get guarantees, limits on its emergencies, and a say in who comes after.', say: [[{ lean: ['dominion', 5] }, 'Dominion. You have left strong hands in a good many of the realms, and they know how to be held to account. They will know what they are being asked for.'], 'Dominion. You have not left many strong hands behind you. Whoever takes it is going to be watched like a pot. That may be as well.'] },
        liberation: { label: 'Liberation: release the Weave, valley by valley', hint: 'The break is let go in stages, and each place holds its own share. Leaving, and helping, are written in from the first.', say: [[{ lean: ['liberation', 5] }, 'Liberation. Half of the continent has been practising while we talked. The vales, the towers, the kitchen tables. They will know what to do with their hands.'], 'Liberation. Hardly anybody has had any practice at it. The first winter is going to need carts, and a great many of them.'] },
      }),
      choose('m-sure', 'oathkeeper', 'Confirm it, or think again', 'This cannot be called back. The other two ways are going to close. The people whom you have met will live in it, and so will you. Are you sure?', {
        sure: { label: 'I am sure', hint: 'The decision is final.', say: 'Then it is said. Listen to that. Fifteen of them, and not one is talking.' },
        back: { label: 'Not yet. Let me think again', hint: 'Nothing is decided. You may choose again.', say: 'Good. I should have been worried if nobody had ever said that. Sit down. Have some water.', back: 'm-ending' },
      }),
    ], { act: 4, realm: D, lvl: 25, after: 'm4-2', xp: 1, gold: 100 }),
  quest('m4-4r', 'The Mended Thing', 'oathkeeper',
    'We are going to need to do it in one night, and it is going to fight us. It has been broken for longer than it was ever whole. And while you are holding it, I shall need you to tell me what to write. I had hoped for a desk.',
    [
      choose('m-r-review', 'oathkeeper', 'Decide who reviews the charter', 'First. Somebody must be able to say that the charter has failed. Who?', {
        lots: { label: 'People drawn by lot, each year', hint: 'No one can own the review. Some years it will be a very odd committee.', say: 'By lot. It will be a baker, two shepherds, and somebody who never opens the letter. I have met worse benches. I have been on them.', d: 0 },
        rivals: { label: 'Each realm reviews its rival', hint: 'Nothing will be missed. Nothing will be forgiven, either.', say: 'The Kiln, to be read by the Tides. They are going to need more red ink than I have got in the building.', d: 0 },
      }),
      talk('quartermaster', 'Put the crossing costs to the Tidal Covenant', 'Those who have to turn off a ward before the mending will need paying until it is done. We can carry the realms who have been shoving, or the ones that were shoved. She says the shoved. She did not even look it up.', { realm: T, if: { lean: ['restoration', 5] } }),
      help(4, 'The realms do not yet trust a charter. Go and show them one being kept', 'You find that you have been reciting it, out loud, to a man with a goat. He has two questions, and they are both good ones.', { if: { not: { lean: ['restoration', 5] } } }),
      hold('chamber', 110, 'Hold the Confluence Chamber while the first seam closes', 'It pulls in from fifteen doors at once. Somebody has got hold of your sleeve, and somebody has got hold of theirs.'),
      hunt('chamber', 'boss', 1, 'What the break has learned of us comes to meet you', 'It has the shape of every ward that was ever pushed on to a neighbour, and it is frightened. You do not cut it. You hold out an edge, as it once did for you. It takes it. There is a sound like a very large book being shut, softly, so as not to wake someone.', { mob: 'seraph-last-light', name: 'The Shape of the Break', realm: D }),
      talk('oathkeeper', 'Find Sera Pell', 'It is quiet, is it not? I keep on listening for it. Six hundred years. I have the charter here. There is a blot, at the third article, where the floor moved. I am going to leave it in.'),
    ], { act: 4, realm: R, lvl: 26, after: 'm4-3', when: { did: { 'm-ending': 'restoration' } }, ending: 'restoration', xp: 2.4, gold: 250, gear: 'epic', shards: 3 }),
  quest('m4-4d', 'One Hand on the Wheel', 'oathkeeper',
    'You have said that it shall be one. You had better say which. After that I am going to read you four pages of limits, and whoever it is has to stand there and listen to them. I wrote them last night, imagining that it would be me. They are quite severe.',
    [
      choose('m-d-oath', 'oathkeeper', 'Name the Oath that will carry it', 'Whom?', {
        own: { label: 'My own Oath', hint: 'You will answer for them, for they are yours. Everyone will say that you planned it.', say: 'Your own. Well, then you will know where to find them. So will everybody else.' },
        dawn: { label: 'Daybreak', hint: 'Helia did not ask for it. The lamps are out. She would light them only for cause.', say: 'I had hoped that you would not. Give me the pages. No, I shall read them out myself. They ought to hear it in my voice.', d: { 'oath-09': 6 } },
        fault: { label: 'The Fault Choir', hint: 'They think of power as a load. They have been wrong by a thumb before, and they know it.', say: 'Deren? He will ask how much it weighs. That is not a bad thing to ask. That is a rather good thing to ask.', d: { 'oath-05': 6 } },
        tidal: { label: 'The Tidal Covenant', hint: 'They already carry water to everyone. They also keep the books.', say: 'Elen has got nine thousand joints to look after, and she knows which of them weep. Yes. I could sleep, under that.', d: { 'oath-04': 6 } },
      }),
      choose('m-d-end', 'oathkeeper', 'Decide how it comes to an end', 'And the last page. An emergency makes a tyrant quicker than wickedness does. What stops it?', {
        clock: { label: 'Seven years, and then it lapses', hint: 'It must be given again, or lost. Even in the middle of a flood.', say: 'Seven. I have asked Jalen to put it on the big clock. He says that he can promise me that they will be real ones.' },
        recall: { label: 'Any five realms may recall it', hint: 'It can end tomorrow. It can also be threatened with that every day.', say: 'Any five. Then it is going to have to be civil to people. Good heavens. We may have invented manners.' },
      }),
      talk('trainer', 'Have the limits read at the Missing Court', 'We have read it, all the four pages. We have put it with the things that do not exist. If it should ever lose its own copy, you see, there would be another.', { realm: C, if: { lean: ['dominion', 5] } }),
      help(4, 'The realms do not trust one hand. Go and be answerable, in person', 'You are shouted at in three marketplaces. In the fourth, someone brings you a chair first.', { if: { not: { lean: ['dominion', 5] } } }),
      hold('chamber', 110, 'Hold the Confluence Chamber while the weight is handed over', 'You can feel it changing hands. For the length of one breath nobody has it at all.'),
      hunt('chamber', 'boss', 1, 'What the break has learned of us comes to be ruled', 'It has the shape of every ward that was ever pushed on to a neighbour, and it wants very much to be told what to do. You could tell it anything. You read it the four pages. It lies down at the end of the third, like a dog that has at last been given a rule it can keep.', { mob: 'seraph-last-light', name: 'The Shape of the Break', realm: D }),
      talk('oathkeeper', 'Find Helia Mar', 'It is done. There is one hand on it. I have been watching the hand. It shook, a little, just now. I cannot tell you how much better I feel.'),
    ], { act: 4, realm: D, lvl: 26, after: 'm4-3', when: { did: { 'm-ending': 'dominion' } }, ending: 'dominion', xp: 2.4, gold: 250, gear: 'epic', shards: 3 }),
  quest('m4-4l', 'Bring Back the Cup', 'chronicler',
    'So, we are letting go. It wants doing gently. You do not take your hands off a thing like that, you take off one finger, and then you wait. There are eleven valleys who will go first. They have asked if you will come, and they have asked if you will please not make a speech.',
    [
      choose('m-l-first', 'chronicler', 'Decide who holds a share first', 'Somebody goes first, and somebody is last. The last ones have it easiest. They get to see where all of us fell in.', {
        strong: { label: 'The strong valleys first', hint: 'They can take the fall. They will also get to say how it is done.', say: 'The ones with good roofs. That is sense. We must watch that they do not begin to think that they thought of it.' },
        wells: { label: 'Those who were shoved', hint: 'They have waited the longest. They have also got the least to fall back on.', say: 'The wells, then. I shall go with them. I had rather hoped that you would say that, and I am frightened to death.', d: { 'oath-12': 5 } },
      }),
      talk('trainer', 'Ask the wardsingers of the Reed to teach the others', 'It is not hard. You listen for next door and you hold up your end. We have got nine who have done it. We could send them all, and let them argue about it on the way.', { realm: 'oath-06', if: { lean: ['liberation', 5] } }),
      help(4, 'Hardly anyone has done this. Go and help the first valleys to find their hands', 'In one of them they have hung up a bell, to be rung by whoever is tired. In the first week it rings all the time. In the second week people have started coming before it does.', { if: { not: { lean: ['liberation', 5] } } }),
      hold('chamber', 110, 'Hold the Confluence Chamber while the first share is let out', 'It goes out by fifteen doors. You can hear it go, along the roads, like somebody walking home.'),
      hunt('chamber', 'boss', 1, 'What the break has learned of us does not want to be alone', 'It has the shape of every ward that was ever pushed on to a neighbour, and no idea how to be anything smaller. You take off one finger, and wait. In the end there is only a little light in the basin, about a cupful. Someone comes down from the Tidal door with a tin cup, and carries it out.', { mob: 'seraph-last-light', name: 'The Shape of the Break', realm: D }),
      talk('chronicler', 'Find Kavi Sen', 'The light has gone out in two of the valleys, and come on again in one. There is a cart on its way to the other. No one sent it. I went and asked. No one sent it at all.'),
    ], { act: 4, realm: T, lvl: 26, after: 'm4-3', when: { did: { 'm-ending': 'liberation' } }, ending: 'liberation', xp: 2.4, gold: 250, gear: 'epic', shards: 3 }),
  quest('m4-5', 'The Work After', 'chronicler',
    'I thought that there would be a day when it was over. I have still got sixty beds. If you are not doing anything, there are some people who would like to see you, and one who would not. I should start with that one.',
    [
      talk('warden', 'Go to the one who would not like to see you', [[{ did: { 'm-ending': 'restoration' } }, 'My village lived by the break. We sold guides. It is shut, and there is a charter, and article nine says I am to be compensated, and a very nice girl came to see me about it. I would like it noted that I was happy. Yes. Put that. Thank you for writing it down.'],
        [{ did: { 'm-ending': 'dominion' } }, 'You have gone and put somebody over us. I know. Bound hand and foot, four pages. My granddad was ruled by somebody with four pages. I shall be going to every recall and every reading till I die, and if you did it right then I will have wasted my life. I do hope so. I truly do.'],
        'We were one of the two valleys. The lights went out. There was a cart, yes. It came on the fourth day. My sister died on the third. I do not say that you were wrong. I just think that you ought to have to know her name. It was Bettany.'], { realm: 'oath-01' }),
      talk('chronicler', 'Look in on Nemi Or', [[{ did: { 'set-02': 'release' } }, 'I went to put flowers on the Archivist\'s desk, and somebody had already done it. There was a card. It was from my mother. She had been awake for an hour and a half and she had found time to do that.'], 'We have left the Archivist\'s desk as it was. There is a new gap in the dust, where you leaned. People ask whether we ever learned why it was you. I say no. I say that we have stopped needing to file it.'], { realm: R }),
      talk('chronicler', 'Look in on Tessa Wren', [[{ did: { 'set-14': 'routes' } }, 'About Thursday, it says on the clock. It has said it for a month. I have never seen so many people arrive so pleased.'], 'I keep on laying a place too many. Not for anyone. In case. It is the one thing I learned off the road: that somebody is always just coming in.'], { realm: E }),
      scout('chamber', 'Go back to the Confluence Chamber', [[{ did: { 'm-ending': 'restoration' } }, 'It is a round room with a dry floor. A baker, two shepherds and an empty chair are having a dreadful argument about article three. They ask you to go away, as it is a closed session. You close the door after you.'],
        [{ did: { 'm-ending': 'dominion' } }, 'There is a single lamp lit. Under it somebody is reading four pages out loud, to nobody, as they have to on the first of each month. They get to the end. They turn round, see you, and start again from the beginning.'],
        'It is only a place where the ground is low. There is grass in the basin. Somebody has left a tin cup on the edge, clean, upside down, for the next one.']),
      talk('chronicler', 'Tell Sorin Kes who you saw', 'Good. You look dreadful. Sit. I am going to do my round, and when I come back there will be some soup, and we need not talk about any of it. Una\'s sixteenth chair is over there. Nobody has claimed it. I think that it may be just the right height for you.'),
    ], { act: 5, realm: D, lvl: 28, when: { any: [{ done: 'm4-4r' }, { done: 'm4-4d' }, { done: 'm4-4l' }] }, xp: 1.6, gold: 200, gear: 'epic' }),
];
