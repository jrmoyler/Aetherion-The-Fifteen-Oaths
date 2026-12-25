// The Tidal Observatory: a forecast that cannot afford to say "perhaps".
import { arc, quest, talk, scout, kill, hunt, bring, camp, hold, help, cast, rift, choose } from '../rules.js';

export default arc({
  id: 'star', oath: 'oath-10', lvl: 22, title: 'Error Bars',
  sites: {
    haven: { name: 'Ballast Haven', d: 400, a: 250 }, dish: { name: 'the cracked mirror', d: 330, a: 190 },
    fall: { name: 'the Falling Meridian', d: 460, a: 290 }, field: { name: 'the shed-iron field', d: 420, a: 140 },
  },
  quests: [
    quest('star-1', 'How Much It Weighed', 'chronicler',
      'I weigh stones. That is all a ballast master does. On any night the pull is a bit more or a bit less, so I put stones on or I take them off, and I write it down. Thirty years. The Observatory puts out a table that says what I ought to have written. This year it is not even close. I am not saying they are wrong. I am saying that my back hurts.',
      [
        scout('haven', 'Read the ballast logs at Ballast Haven', 'Thirty years in the one hand. On each page is a number, and beside it a small drawing of what he had for dinner. You lay the published table next to it. They agree until the spring. After that Cal\'s numbers walk slowly off the edge of the chart, and the published ones go straight on, like a man who has not noticed that his dog has stopped.'),
        kill('common', 8, 'Put down the void hounds that are circling the haven', 'They were circling the ballast stones. When you try to lift one, to see, it seems to weigh nothing, and then a great deal.'),
        talk('chronicler', 'Tell Cal Ro when the two part company', 'The ninth of spring. I remember. We had eels. I thought to myself, I shall just write what it is and let the clever ones sort it out. You are the first who has come to look.'),
      ], { xp: 1.2, gold: 55 }),
    quest('star-2', 'Perhaps', 'oathkeeper',
      'Of course I knew. I would like you to understand the position. Eleven harbours set their gates by my table. If I print a number, they act. If I print a number with "perhaps" beside it, seven of them act and four hold a meeting. I have watched what happens to the four. So I took out the perhaps. I thought that I should have found the error before it mattered.',
      [
        talk('trainer', 'Ask the navigator who signed the table', 'I signed it. I am the one who said "certain". You know, before I came here I took a boat across the strait on a guess and a smell, and brought back eighteen people. It was the best thing I have done. I told them that I was not sure, and they got in all the same.'),
        scout('dish', 'Inspect the great mirror', 'There is a crack across it finer than a hair. It has been measured, dated and initialled, by the Oathkeeper herself, on the ninth of spring. Beneath the initials she has written: find the money. Beneath that: find the time.'),
        talk('oathkeeper', 'Tell Iria Deyn that you have seen the mirror', 'Then you have seen the most expensive hair in the world. It will be two years before it can be recast. I have been correcting for it by hand, each night, alone. I am quite good. I was off by a day and a half last week. No one noticed. Cal noticed.'),
      ], { after: 'star-1', xp: 1.2, gold: 55 }),
    quest('star-3', 'A Day and a Half', 'warden',
      'I will tell you what a day and a half does. The table said the fall would come on Thursday, out in the empty ground. We had it Tuesday night, in the shed-iron field, where my sister grazes her goats. Nobody hurt. One goat, unbearably smug. But the pieces are still humming, and something has moved in with them.',
      [
        rift('field', 'Close the tear among the fallen iron', 'It shuts like an eye. In the middle of the burned ground the smug goat is eating the only thistle.'),
        bring('artisan', { 'raw-10': 5, stone: 6 }, 'Bring star iron and stone for a stopgap brace', 'A brace on the mirror, out of the thing that it failed to see coming. I do like it when a job has manners.'),
        choose('star-table', 'oathkeeper', 'The next table goes out at dusk. Speak to Iria Deyn', 'It is here. Eleven harbours. There is a gap beside each number about as wide as one word. I have had the pen in my hand since noon.', {
          perhaps: { label: 'Print the doubt beside the number', hint: 'It is true. Four harbours will hold a meeting, and the tide will not wait for them.', say: '"Give or take a day." There. It looks naked. I feel as though I had gone out without my shoes.', d: { 'oath-10': 4, 'oath-04': 3 } },
          wide: { label: 'Print the early date as certain', hint: 'All eleven will close their gates in time. They will not know that you chose for them.', say: 'So I am to be wrong on the safe side, and sound sure. It is a lie with a lifebelt on. All right.', d: 8 },
        }),
      ], { after: 'star-2', xp: 1.3, gold: 60 }),
    quest('star-4a', 'The Four Harbours', 'trainer',
      'Seven have shut their gates. Four are holding a meeting. I know this meeting. Somebody is saying "but on the other hand". I am going to go down there and tell them about the strait. I am not an orator. I would like somebody beside me who looks as if they have been somewhere.',
      [
        scout('haven', 'Stand up with the navigator at Ballast Haven', '"I don\'t know," she says to them. "I\'ve never known. I\'ll tell you what I\'d do if it was my kids." The gates shut within the hour. Later a harbour master says to you that in twenty years no one from up there had ever once said I don\'t know, and that he had begun to think they were not all there.'),
        hold('haven', 80, 'Hold the haven while the gates close', 'The surge goes by with a sound like furniture being moved upstairs. The gates stay shut. The chains hold.'),
      ], { after: 'star-3', when: { did: { 'star-table': 'perhaps' } }, xp: 1.2, gold: 55 }),
    quest('star-4b', 'All Eleven', 'quartermaster',
      'All eleven shut, on the dot, a full day early. Splendid. Only I have a fleet of forty outside the bar that was told by the same table it had until tomorrow. They are lying off in the dark looking at a shut gate. They are going to want food, and somebody to shout at. I have the food.',
      [
        bring('quartermaster', { 'dried-meat': 4, timber: 6 }, 'Bring dried meat and signal timber for the stranded boats', 'Good, that goes out on the raft. I have told them that it was a mistake in the printing. I do not like it that they believed me.'),
        hunt('haven', 'veteran', 3, 'Keep the shore clear for the landing', 'They come in at dawn, one after another, wet through. The last skipper shakes your hand. "Lucky the table was early," she says. You say that it was. It seems to take you a long time to say.'),
      ], { after: 'star-3', when: { did: { 'star-table': 'wide' } }, xp: 1.2, gold: 55 }),
    quest('star-5', 'Something Is Pulling Back', 'chronicler',
      'I have been doing sums. Do not tell anyone, they will want me in a robe. If the crack were all of it, the error would wobble. It does not wobble. It leans. Every night it leans a bit more to the same side. I put a stone on a string over my kitchen table and it is pointing at the Falling Meridian. It has gone off my dinner drawings by a foot.',
      [
        cast('field', 6, 'Throw your technique at the sky, and mark which way it bends', 'It bends. Not much: a hand\'s breadth in sixty paces, always toward the same black patch of nothing. After the sixth one the nothing seems to shift a little, like a sleeper with a light shone in its face.'),
        camp('field', 50, 'Watch the patch until it crosses the ridge', 'It is not a hole. Stars go behind it, and they come out on the other side very slightly rearranged. Around the edge there are smaller patches, keeping close, all moving at the pace of the smallest.'),
        talk('oathkeeper', 'Tell Iria Deyn that it has young', 'It has what? No. Sit down. Say it again more slowly, and begin with the pace of the smallest. Oh. Oh, it is not an error at all. It is somebody passing.'),
      ], { when: { any: [{ done: 'star-4a' }, { done: 'star-4b' }] }, xp: 1.3, gold: 60 }),
    quest('star-6', 'The Unmoored Atlas', 'oathkeeper',
      'We call it the Atlas. It is a colony. It goes round by here every four hundred years or so, by what I can find, and last time it was recorded as "a season of bad harvests". But now one of our own machines has caught hold of the largest and is trying to put it back where the chart says that it belongs. The Gravemass. We built it to correct the sky. It will pull down both of them before it admits to a mistake. I sympathise, rather.',
      [
        scout('fall', 'Go up to the Falling Meridian', 'Your feet leave the ground at every step for a moment too long. Overhead something vast is straining, and making no sound at all. The small dark shapes have come right down over the ridge and gathered about it, and they press in close.'),
        hunt('fall', 'boss', 1, 'Break the machine\'s hold', 'The line parts. You drop an inch or so, and so does the whole of the mountain. Above you the great dark shape rolls over once, slowly, gathers in the small ones, and goes on. Every loose stone on the ridge leans after it as it leaves.', { name: 'The Gravemass' }),
        talk('chronicler', 'Tell Cal Ro that it has gone by', 'I know. The stone on the string swung round at ten past four, and it pointed at my dinner again. I stood there and I waved. At the ceiling. My wife came in.'),
      ], { after: 'star-5', xp: 1.6, gold: 120, gear: 'rare', shards: 1 }),
    quest('star-7', 'The Next Table', 'oathkeeper',
      'I shall be cleverer next time, and I shall be just as sure, and it will be about something else. That is what frightens me. Not the crack. So who ought to have the pen?',
      [
        talk('trainer', 'Ask the navigator', 'I would have her keep it, and I would have somebody rude stand behind her. But I am biased. I was the one who signed it.'),
        choose('set-10', 'oathkeeper', 'Settle the table with Iria Deyn', 'You may be as unsure as you like. I am told that it is a strength.', {
          review: { label: 'Independent review, before printing', hint: 'Every table is checked by people who can say no. It will come out a day later.', say: 'A day later and in two colours. Cal is to have the red ink. He does not know it yet.', d: 10, lean: 'restoration' },
          spread: { label: 'Many small observatories', hint: 'The havens take their own readings and share them. Some will be nonsense, and nobody will be blind at once.', say: 'Eleven kitchen tables, with a stone on a string over each. It is a dreadful instrument. It would have been right.', d: { 'oath-10': 8, 'oath-04': 3 }, lean: 'liberation' },
          centre: { label: 'One table, until the mirror is recast', hint: 'Two years of a single voice, with the doubt printed. Then it lapses, unless somebody extends it.', say: 'Two years. I shall write the end date myself, now, in ink, while I still mean it.', d: 12, lean: 'dominion' },
        }),
      ], { after: 'star-6', xp: 1.6, gold: 130 }),
    quest('star-8', 'Dinner Drawings', 'chronicler',
      'I am published. Look at that. "Thirty years of ballast observations at one station, C. Ro." They have put the dinners in as an appendix. A young man came here all the way from Stillfolio, to ask me about the eels.',
      [
        scout('dish', 'See what has been done at the mirror', [[{ did: { 'star-table': 'perhaps' } }, 'The brace of star iron is in place across the crack. Under the initials there is a third line now: GIVE OR TAKE. Visitors have begun to touch it for luck.'], 'The brace of star iron is in place across the crack. Beside it there is a frame, holding the table that was printed a day early, and beneath it, in the Oathkeeper\'s hand: I SAID I WAS SURE.']),
        talk('oathkeeper', 'Look up, with Iria Deyn', 'It has another four hundred years to go before it comes back. I have written them a note, whoever they are. It says: do not correct it. It has children. Move the harbour.'),
      ], { after: 'star-7', xp: 0.9, gold: 50, gear: 'rare' }),
  ],
});
