// Civic reviews: the short way to put a realm's answer on record. They open with Act II and need no standing, no rank and
// no arc, so the main story never waits on a road a player does not care to walk. An arc settled later speaks over its review.
import { quest, talk, scout, choose } from './rules.js';

// [oath, title, site, what the site shows, who is asked, their words, the question, reservation]
const REVIEWS = [
  ['oath-01', 'Heat Enough', 'spill', 'You time the crews on the spillway. In an hour, nobody sits down.', 'warden', 'It has never failed in my time. My time has been nine years. My father\'s was four.', 'You have seen the vents and the people who mind them. Do I enter the heat of this city as sound?', 'It holds because they do not sit down'],
  ['oath-02', 'Cold Enough', 'melt', 'The reading house is open, and warm, and there is a queue. It takes two days to be told that a file is sealed.', 'trainer', 'Everything is in there. That has never been the complaint.', 'Tell me precisely, please. Do we keep the record, or do we keep it from people?', 'Kept, and kept from people'],
  ['oath-03', 'Loud Enough', 'reach', 'You send yourself a message from the Reach. It says HELLO. It has reached you before you have put down the pencil. The man behind you has been waiting since breakfast.', 'artisan', 'The wire does not care who you are. I wish I could say as much for the desk.', 'Is the line fit for everyone who hangs off the end of it? Be quick, there is a queue.', 'Fit, for whoever is at the front'],
  ['oath-04', 'Wet Enough', 'sluice', 'The water at the public tap runs clear. The tap is chained at dusk. The chain has worn a bright ring in the stone.', 'warden', 'I do the chain. I do it a little later in the summer. Do not write that down.', 'Nine thousand joints. How would you enter the water?', 'Clean by day'],
  ['oath-05', 'Steady Enough', 'steps', 'You set a cup down on the oldest wall of the Steps and watch the water. After a while a cart goes by. After a while the water stops.', 'artisan', 'It stands. If you are asking me why it stands, then I shall need a longer form.', 'Would you put your name to the footing of this place?', 'It stands, and we should find out why'],
  ['oath-06', 'Heard Enough', 'vale', 'At dusk the ward goes over, a long soft pressure on the ears. Two doors along, somebody who cannot hear it looks up all the same.', 'trainer', 'If you ask me whether it works, it works. If you ask me whether I know why, then I am going to need to sit.', 'Do the wards reach everyone? I am asking as the one who waves the stick.', 'They reach those they were tuned for'],
  ['oath-07', 'Fed Enough', 'margin', 'You are given soup at eleven doors. You are given it twice at the last, as she had not been told that you had already eaten.', 'quartermaster', 'No one is hungry. I check it every night. There is just the one sort of bean, mind.', 'Shall I say that we are fed? I should like it to be true in a bad year as well.', 'Fed, so long as the bean is well'],
  ['oath-08', 'Clean Enough', 'fen', 'You hold a glass of the fen up to the light. Then a glass from the town pump. You find that you have to look twice.', 'artisan', 'I drink it. I would drink it in front of you. I would want you to notice which tap.', 'Is it safe? That is the only question that anybody has for us, and we have never cared for it.', 'Safe, from the right tap'],
  ['oath-09', 'Lit Enough', 'ward', 'You walk through the ward at midnight, and nothing happens to you at all. Somebody has made quite sure of that, and made a note.', 'warden', 'Quiet night. They are all quiet nights. My wife says that I talk in my sleep and it is all street names.', 'Is this a safe city? And would you say it is a free one? I have been told that they are two questions.', 'Safe, and well observed'],
  ['oath-10', 'Sure Enough', 'haven', 'You stand on the scale at the haven. It gives your weight, and then, a moment later, it thinks again.', 'trainer', 'We are right nearly always. I have been trying to get them to print the "nearly".', 'You may be candid. Can eleven harbours set their gates by us?', 'Nearly always'],
  ['oath-11', 'Hidden Enough', 'lodge', 'There is nothing whatever here. The kettle is still warm.', 'quartermaster', 'We help people. I am not able to say which people, or how many, or that we do.', 'I shall not tell you that there is a refuge. Would you be prepared to say so?', 'I saw a warm kettle'],
  ['oath-12', 'Kept Enough', 'hearth', 'There are two fires lit and there is a bed free. Nobody asks you whose you are. They do ask how long you will be, because of the sheets.', 'warden', 'Somebody will always come. That is all there is to us, really. Somebody will always come, and nobody has ever asked if they minded.', 'Do we look after our own? And you might also say who that is.', 'Yes. Somebody should ask if they mind'],
  ['oath-13', 'Told Enough', 'market', 'You buy an onion at Plainmarket. It is an onion. You check.', 'warden', 'If it has a star on it, it is a lie. If it has no star then you had better ask me. I am usually somewhere about.', 'Would you say that we are honest? Take your time. I love a pause.', 'Honest about most of the walls'],
  ['oath-14', 'Quick Enough', 'rest', 'The wagon is in before its own dust. The driver gets down, very carefully, as you would off a boat.', 'artisan', 'The wagons run. I could tell you about the wagons all day long. You ought to look at the drivers.', 'Does the Road do what it says? I have it as Thursday. Is it Thursday?', 'It arrives, and it costs'],
  ['oath-15', 'Strong Enough', 'shift', 'You try to pick up a bearing by yourself. A gantry comes across, very politely, and does it for you. You were rather hoping to manage it.', 'trainer', 'It never drops anything. I teach people to lift, and I have got two pupils, and I am married to one of them.', 'The lines are up. Everything that ought to move is moving. Would you sign for it?', 'Moving. Ask who is standing still'],
];

export const REVIEW_QUESTS = REVIEWS.map(([oath, title, site, scene, role, words, ask, doubt]) => {
  const n = oath.slice(5);
  return quest(`rev-${n}`, title, 'oathkeeper', 'The assembly wants every realm\'s answer on one table before it will sit. If you have not the time to live here for a season, then have one honest look, ask one honest question, and tell me what to enter.', [
    scout(site, 'Take one honest look', scene),
    talk(role, 'Ask one honest question', words),
    choose(`rev-${n}`, 'oathkeeper', 'Give the entry', ask, {
      sound: { label: 'Enter it as sound', hint: 'The realm stands in the settlement without a mark against it.', say: 'Entered. I have left room underneath, in case you should think of something on the road.', d: 3 },
      doubt: { label: `"${doubt}"`, hint: 'The realm stands in the settlement, with your reservation written beside it.', say: 'Entered, in those words. It will be read out. I expect we shall survive it.', d: 1 },
    }),
  ], {
    realm: oath, lvl: 8, sites: oath, xp: 0.45, gold: 20, review: true,
    when: { done: 'm2-1', not: { chose: `set-${n}` } },
  });
});
