// What the road companion says. He is Tarin Esh, the travelling courier and route historian of the canon (CHARACTER_REGISTRY,
// character-02-wayfarer): Rime-bound, an ordinary man with a document case, who writes facts in one column and what he only
// remembers in the other. He walks the same road a sensible way behind. Rules for a new line: he is dry and on your side, he never
// says how to play, he knows nothing secret about the Archivist, the fragment or the Fracture, and it fits two lines on a phone.

export const SPEAKER = 'Tarin Esh';

/** Said once to each hero, in the first quiet moment. */
export const HELLO = [
  'Tarin Esh, courier. I am going your way. I am fairly sure it is your way.',
  'I am Tarin. I carry the post, and I write down what I see. Mostly it is mud.',
  'Tarin Esh. I walk behind people who know where they are going. You will do.',
  'Do not mind me. Tarin Esh, with the letters. I shall keep a sensible way back.',
];

export const LINES = {
  /** A hard landing. */
  fall: [
    'Fact: you jumped. Recollection: it was going well.',
    'The ground here is well known. It has been here the whole time.',
    'I take the stairs. People laugh at the stairs.',
    'Are your knees all right? I ask as a man who walks for a living.',
    'I have delivered parcels like that. We do not speak of it.',
    'You landed on your feet. I shall write down that part.',
    'That is one way to shorten a road.',
    'I heard it from back here. It was mostly boots.',
    'The map does not show that drop. I shall add it, and a small cross.',
    'Somewhere a cobbler has just sat up in bed.',
  ],
  /** Into the water from a height or at a run. */
  splash: [
    'I keep my letters in a sealed case for exactly this reason.',
    'Well, now you have been in it. Is it as cold as it looks?',
    'I shall wait here and guard the dry part.',
    'There was a bridge in this story when I was told it.',
    'Your boots will forgive you by Thursday.',
    'Fact: water. I had you down as taking the path.',
    'If you meet my other glove in there, it is grey.',
    'A fish just looked at me as if I had sent you.',
    'You float better than my last parcel did.',
    'Do not shake yourself next to the post, please.',
  ],
  /** Struck by a blow that was marked on the ground beforehand. */
  caught: [
    'The ground did give notice. I only mention it for the record.',
    'I saw that one coming. Then again, I was not in it.',
    'It took so long about it that I had time to worry.',
    'Ow. I am only watching, and ow.',
    'I have put "was briefly elsewhere". You may correct it.',
    'That will be a fine colour by the morning.',
    'I have seen sacks of post treated more gently.',
    'You took all of it. You might have left some for the wall.',
    'Get up slowly. I shall look at this interesting tree.',
    'It is a big thing and it has had a long day. So have you.',
  ],
  /** A dodge at the last moment. */
  slip: [
    'It hit the place where you were. You had moved out.',
    'I breathed in for that. I may breathe out now.',
    'Nobody will believe me. I shall write it small.',
    'By the width of a coat. I have measured coats.',
    'Did you see its face? It had made such plans.',
    'If I could step aside like that, I would still have my hat.',
    'It went to the right address. You were simply not at home.',
    'That was so neat that I nearly folded it.',
    'I blinked, and now I shall have to ask a crow what happened.',
    'Fact: missed. I have underlined it twice.',
  ],
  /** A blow stopped on the guard. */
  guard: [
    'It knocked. You did not let it in.',
    'I felt that in my teeth, and I am over here.',
    'Solid. I have leaned on worse walls.',
    'That is the sound of somebody changing their mind.',
    'Return to sender. I do enjoy it when that works.',
    'You have a new dent. It suits you.',
    'My staff would have been two staffs.',
    'Every bird in that tree has moved to another tree.',
    'It will need a moment. So will my ears.',
    'I once stopped a cart like that. The cart had already stopped.',
  ],
  /** A finishing blow, or the fall of something large. */
  finisher: [
    'Well. That is a closed account.',
    'I shall leave the rest of that page blank, out of respect.',
    'I was going to shout a warning to it. There was no time.',
    'In my version I helped. In the true one I held my bag.',
    'Please do not ever be cross with me.',
    'I looked down to sharpen my pencil. What did I miss?',
    'Somebody will tell that in an inn, and get it wrong.',
    'I have written "settled". It seemed the kindest word.',
    'That echoed. I have walked this road for years, and it never echoes.',
    'You may put your shoulders down now. That one is done.',
  ],
  /** Nearly gone. */
  low: [
    'I would like you to stay. I have only just got used to you.',
    'That is a lot of red for one coat.',
    'I have bandages here, and two hands that shake. Do come by.',
    'There is no shame in a step back. I live there.',
    'I have put my pencil down. That is how serious this is.',
    'Breathe. You were always rather good at it.',
    'You look like a letter that has been through a mill.',
    'I am not worried. I am holding on to this rock for other reasons.',
    'Not here, please. I would have to write it down.',
    'If you fall over I shall be very polite about it, and very upset.',
  ],
  /** Awake again at the shrine or the camp. */
  back: [
    'There you are. I had got as far as "was".',
    'Nothing to sign for. You simply arrived.',
    'I kept your place. It is the warm part of the step.',
    'You look better than the last time. That was not hard.',
    'I told nobody. One dog, but he is discreet.',
    'I have crossed out the last line. We go on from here.',
    'Good. I do so hate writing to families.',
    'How was it? No. Tell me when you have had something hot.',
    'You were gone for a page and a half. It was a dull page.',
    'It is still out there. It thinks that it has won. Let it have the evening.',
  ],
  /** Away from a fight that is not over. */
  flee: [
    'I was already leaving. I am glad of the company.',
    'Running is only walking with an opinion.',
    'The old couriers had a word for this. It was "Tuesday".',
    'We did not run. We were expected elsewhere.',
    'Fact: they have more teeth. I think that we did the sum correctly.',
    'I have met many people who left early. They were all alive.',
    'Do not look back. I looked back. Do not.',
    'I have never known this path go by so quickly.',
    'They will tell it their way. We shall have to tell it first.',
    'My bag feels lighter. Oh. No, there is the bag.',
  ],
  /** Standing still for a long while. */
  idle: [
    'I have sorted the post by town, by colour, and by how it smells.',
    'No hurry. This letter has been late since the spring.',
    'I think that cloud has been here before.',
    'You are either thinking or asleep. I shall whisper.',
    'If we stand here much longer, somebody will hang a lamp on us.',
    'I have named this stone. I will not tell you what. You would laugh.',
    'A beetle has overtaken us twice.',
    'I could recite the toll rates of six roads. No? They nearly rhyme.',
    'It is a good spot. I have stood in much worse ones for much longer.',
    'I have begun a letter to my mother. So far you are standing in it.',
  ],
  /** At a full gallop. */
  ride: [
    'Go on! I shall catch up! I always do! Eventually!',
    'All I can see of you is mud, and it is arriving.',
    'That stag has never once asked what the hurry is.',
    'The best time on this road used to be mine. I did say used to.',
    'You went by that milestone so fast that it turned round.',
    'I can hear you from a valley away. So can everybody.',
    'If you find a hat up ahead, it is mine.',
    'On foot this is a day. I do not care to say what it is on that.',
    'Do mind the bends. They have never minded anyone.',
    'Somebody\'s washing has just waved at you.',
  ],
  /** Under the wing. */
  glide: [
    'I shall stay down here and keep the road company.',
    'From below, you look like a very determined umbrella.',
    'I delivered a man a kite once. This is what he must have wanted.',
    'If you can see my hat from up there, do point.',
    'I do not look at heights, even from the bottom.',
    'Birds do that for a living, and they start as children.',
    'There is a very good path down here. It has flowers.',
    'I am running along with my arms out. I do not know why either.',
    'Tell me what the weather is doing. I only ever get it second-hand.',
    'Your shadow has just been chased off by a goat.',
  ],
  /** Several enemies, all far above the hero's level. */
  outmatched: [
    'I count several of them, and they are all bigger than in the story.',
    'We could be anywhere else. I have a list.',
    'I have just remembered a delivery. Behind us. A long way behind.',
    'Perhaps they have not seen us. Let us treasure that.',
    'The last traveller to come this way wrote a very short account.',
    'I do admire you. I would like to go on doing it.',
    'That one has a scar that is taller than I am.',
    'Some roads say "later". I can read it from here.',
    'Is there a plan? You need not tell me. I should just like there to be one.',
    'My staff is for hills. I want that understood.',
  ],
  /** The first sight of a guardian, a warden or a herald. */
  boss: [
    'Oh. I had been told that it was a hill.',
    'I have a parcel for that. I am going to keep the parcel.',
    'In the drawings it was smaller, and it was asleep.',
    'I shall be behind this rock, cheering very quietly.',
    'The receipt says "one". It does not say how much of one.',
    'I have read four accounts of it. None of them has an ending.',
    'It is looking at you. I checked. It is definitely you.',
    'Do you think that it knows how tall it is?',
    'I came for the footnotes. I seem to have walked into the chapter.',
    'If you win, I saw all of it. If not, I was looking for my hat.',
  ],
  /** And when it is down. */
  victory: [
    'It is down. I am going to sit down as well.',
    'I saw the whole thing, through my fingers.',
    'It belongs in the histories. I shall leave out the part where I screamed.',
    'It is so quiet now. I can hear my own knees.',
    'You did that. I was here, and I shall say so to anyone who asks.',
    'I had written two endings. I am glad to burn the other.',
    'I ought to charge more for this one. I will not. But I ought to.',
    'Somebody had better tell the rest of the road that it is open.',
    'I shall need a longer page, and something to drink.',
    'Look at it. Now look at you. I would have lost money.',
  ],
};
