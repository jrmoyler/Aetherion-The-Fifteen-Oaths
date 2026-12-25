// The Missing Court: a refuge that depends on nobody being able to prove it is there.
import { arc, quest, talk, scout, kill, hunt, bring, camp, hold, help, choose } from '../rules.js';

export default arc({
  id: 'court', oath: 'oath-11', lvl: 18, title: 'Witness Ford',
  sites: {
    ford: { name: 'Witness Ford', d: 340, a: 180 }, reeds: { name: 'the drowned milestone', d: 380, a: 230 },
    palace: { name: 'the Unfiled Palace', d: 440, a: 140 }, lodge: { name: 'the lamplighter\'s lodge', d: 300, a: 280 },
  },
  quests: [
    quest('court-1', 'There Is No Ford', 'chronicler',
      'Morning. I am a ferryman and there is no ford, so I do not know what you will have been told. If there were one, it would want its marker posts looked at, after the rain. And if you were to meet anyone on the bank, you would not have. That is the whole job. It pays what it pays.',
      [
        scout('ford', 'Look at the posts where there is no ford', 'The posts are sound. In the mud between them there are footprints, a great many, all going the one way: boots, clogs, a small pair with a hole in the left sole. A bit above the water line somebody has built a very low bench. It is the right height for a child.'),
        kill('common', 8, 'Clear the shade hounds from the bank', 'One of the hounds had a strip of blue cloth in its teeth. It is only cloth. You look about for a good while, to be sure that it is only cloth.'),
        talk('chronicler', 'Tell Rell An about the posts', 'I am glad to hear about the posts that are not there. The left sole, you said. I shall look out some leather. For no one.'),
      ], { xp: 1.2, gold: 45 }),
    quest('court-2', 'What the Seat Is For', 'oathkeeper',
      'You will notice the seat is empty. Visitors always ask me when the magistrate will return, and I say that it is being looked into. The truth is that it was left empty on purpose, so that no one could ever compel this court to produce a name. It is a lie that has kept four hundred people alive. Now the other realms want proof that the ford exists before they will protect it. You see where that leaves us.',
      [
        talk('warden', 'Ask what proof would do', 'If there is a map there will be a raid. If there is no map, then the next time somebody drowns, it is nobody\'s fault, because it was nowhere. I have fished out two this year. I did not write them down. I do remember them.'),
        scout('reeds', 'Find where the two were laid', 'Behind a drowned milestone there are two mounds, well kept. There are no names. On each of them is a stone from somewhere else, a piece of red shale and a lump of glass, so that whoever knew them might know.'),
        talk('oathkeeper', 'Tell Veya Noll about the stones', 'The warden thinks that I do not know about those. I chose the red one. He was from Kinhold. That is as much as I will say about him to anyone, and now I have said it to you, so you will understand that I am tired.'),
      ], { after: 'court-1', xp: 1.2, gold: 45 }),
    quest('court-3', 'An Ally', 'quartermaster',
      'I am going to say something about our books. We have a friend, a merchant at the lamplighter\'s lodge, who pays for the boats. Pays for nearly all of it. In the last year seven people have crossed who had been carrying valuables when they set off, and were not when they landed. I put this to the Oathkeeper. She said: "I know." And then she asked me to leave the room.',
      [
        scout('lodge', 'Search the lamplighter\'s lodge', 'It is a pleasant room. In a drawer, wrapped in blue cloth, are seven small bundles, each with a tag. He has not sold them. There is a wedding cup. There is a child\'s silver spoon. The tags say how much each of them would fetch, and then on every one, struck through: not yet.'),
        hunt('lodge', 'veteran', 3, 'His hired blades would like the drawer shut', 'The merchant sits down on the step. "I was always going to give them back once we were ahead," he says. "Do you know what a boat costs?" He tells you what a boat costs. It is more than you would think.'),
        choose('court-ally', 'oathkeeper', 'Put the seven bundles in front of Veya Noll', 'I have known since the winter. If I name him, the boats stop, and he knows every crossing by heart. If I do not, then I have robbed seven people who had nothing else. I decided. I decided every morning. I would like not to be the one who decides it tomorrow.', {
          expose: { label: 'Name him before the Court', hint: 'The seven are answered. The ford loses its money, and gains a man who knows too much.', say: 'In the hall, then, before the empty seat. It will be the first time that it has been used in a century. I will want you by the door.', d: { 'oath-11': 3, 'oath-12': 4 } },
          bind: { label: 'Make him pay it back, in silence', hint: 'The boats go on. The seven get their things, and never learn who took them.', say: 'By hand. He is to go himself to every one of the seven doors, and say that it was found. He will have to look at their faces. It is not justice, but it may be worse.', d: 9 },
        }),
      ], { after: 'court-1', xp: 1.2, gold: 50 }),
    quest('court-4a', 'A Man Who Knows Too Much', 'warden',
      'He was named and he was shamed and he was let go, because we have not got a prison. And he has gone off up the bank with a map in his head. I do not think he means any harm. I think he means to get drunk. In the wrong town it comes to the same thing. The boats must cross tonight, all of them, and then we move the ford.',
      [
        hold('ford', 85, 'Hold the bank while the last boats cross', 'There are nineteen in the last boat. The girl with the mended shoe goes over sitting upright in the bow, like a figurehead. By dawn the posts have been pulled, the bench is gone, and there never has been any ford.'),
        bring('artisan', { timber: 10, fibre: 6 }, 'Bring timber and cord for new posts', 'Where shall I put them? No. Do not tell me. Leave them on the step, and someone will come.'),
      ], { after: ['court-2', 'court-3'], when: { did: { 'court-ally': 'expose' } }, xp: 1.3, gold: 45 }),
    quest('court-4b', 'Seven Doors', 'quartermaster',
      'He has done five. At the sixth, there was nobody. They have moved on again, further in, up past the milestone; they do not trust a knock. He came back here and he sat on my floor and he asked me what he should do with the spoon. I said that I knew somebody who could find people who did not want to be found, without frightening them.',
      [
        scout('reeds', 'Leave the spoon where they will find it', 'You put it on the milestone and go and stand a long way off with your back turned. When you look again it is not there. There is an onion. It is a good one, with the soil still on.'),
        hunt('reeds', 'veteran', 3, 'The wraiths have been following them', 'Somewhere behind you in the reeds a child laughs, just once, and is hushed.'),
        talk('oathkeeper', 'Tell Veya Noll that all seven are done', 'Seven of seven. He has paid for two more boats, I gather, and he will not come in to be thanked. He asked me whether it was finished now. I said that it was not that sort of thing.'),
      ], { after: ['court-2', 'court-3'], when: { did: { 'court-ally': 'bind' } }, xp: 1.3, gold: 45 }),
    quest('court-5', 'The Name Before', 'artisan',
      'I make locks. Nine years here. Everyone knows me as I am now, and I would like it kept so. Before that I had another name, and under that name I opened a gate in Lantern Ward, for money, and I did not ask what for. Thirty-one people. I have found out that a man called Reeve has been carrying it for me. I do not want to be brave. I want somebody to tell me what to do.',
      [
        camp('lodge', 45, 'Sit with the locksmith through the evening', 'She tells it in the wrong order, and then she tells it again in the right one. She was nineteen. She was told that it was for smugglers. She has a daughter now, asleep upstairs, who is learning the trade.'),
        choose('court-name', 'artisan', 'Answer the locksmith', 'If I say it aloud, the Court has given shelter to that. Every realm that ever said so will have been right about us. If I do not, he is up that ladder until he dies.', {
          speak: { label: 'Give the testimony, with your name', hint: 'Reeve is cleared entirely. The Court will be shamed for having hidden you, and you may be sent for.', say: 'Yes. I knew when I asked. Will you wait while I put out the lamp? She does not like to wake up in the dark.', d: { 'oath-11': -3, 'oath-09': 8 } },
          sealed: { label: 'Give it sealed, with the name withheld', hint: 'Reeve can be told that it was not only him. Some will say the Court invented it.', say: 'That he was not the only one. Would that be enough? It would be something. It would be a rung.', d: { 'oath-11': 6, 'oath-09': 3 } },
        }),
      ], { when: { any: [{ done: 'court-4a' }, { done: 'court-4b' }] }, xp: 1.1, gold: 50 }),
    quest('court-6', 'The Nameless Bailiff', 'oathkeeper',
      'You cannot run a court for a century with nobody in the chair. Something sits in it. We left a space where the authority should be, and it has come to serve its papers. It knows no names, so it has started serving them on everyone. My ferryman was handed one this morning. It says that he is to be removed. It does not say from what.',
      [
        scout('palace', 'Enter the Unfiled Palace', 'Corridors of doors, and on every door a card with nothing on it. You can hear a pen. As you go by, the cards begin, one after another, to have your description on them.'),
        hunt('palace', 'boss', 1, 'Refuse the summons of the Nameless Bailiff', 'It reaches out for you, and asks in a hundred clerks\' voices who you are. You could tell it. You think of the bench by the water, and you say: a visitor. The robe goes down with nothing in it at all.', { name: 'The Nameless Bailiff' }),
        talk('chronicler', 'Bring Rell An his summons, torn', 'Obliged to you. I had started to pack. It is a funny thing. I have told folk for thirty years that there was no ford, and it gave me a turn to be told there was no me.'),
      ], { after: 'court-5', xp: 1.5, gold: 95, gear: 'rare', shards: 1 }),
    quest('court-7', 'Proof', 'oathkeeper',
      'They want to know if there is a ford. I am going to answer them. I have never answered a direct question in this room, so you must forgive me if I do it badly.',
      [
        talk('chronicler', 'Ask Rell An what he can bear to have known', [[{ did: { 'court-name': 'speak' } }, 'That locksmith stood up and said her own name in front of the lot of them. If she can do that, I suppose I can say "river". But you are not having the children. You are not having one single child.'], 'That there is a river. That people get across it. I would go so far as that. You are not having the children. You are not having one single child.']),
        choose('set-11', 'oathkeeper', 'Settle the proof with Veya Noll', 'Whichever it is, it must still work when there is somebody worse than me sitting beside that chair.', {
          sealed: { label: 'Sealed oversight', hint: 'Three trusted outsiders may see everything, and may say only yes or no. It all rests on the three.', say: 'Yes or no. I know a medic, and a very boring archivist. And I think Benna, from the ferry stage. She will not even say good morning.', d: 12, lean: 'dominion' },
          many: { label: 'Many witnesses who each know a little', hint: 'No single person can betray the ford. No single person can vouch for it either.', say: 'One knows the posts, and one knows the hour. One knows only that there are shoes to be mended. We have been doing that all along. I had thought it was a weakness.', d: { 'oath-11': 9, 'oath-06': 3 }, lean: 'liberation' },
          open: { label: 'Public judgments, protected names', hint: 'The Court sits again, in the open. People will come to watch, and some will come to look for faces.', say: 'Somebody will have to sit in the chair. I suppose that I had better dust it. Everyone will know what we did, and nobody will know for whom.', d: 10, lean: 'restoration' },
        }),
      ], { after: 'court-6', xp: 1.5, gold: 110 }),
    quest('court-8', 'A Good Onion', 'chronicler',
      'There is still no ford, mind. But you might care to walk down and see it.',
      [
        scout('ford', 'Walk down to the water', [[{ did: { 'court-ally': 'expose' } }, 'It is not where it was. You find it by the bench. Sitting on it there is a man that you know from the lodge, sober, with a bag of tools, waiting to be told if he is allowed to mend a boat.'], 'The bench has been painted. Somebody has put up a second one next to it, a proper height, for whoever has to sit with the child.']),
        talk('oathkeeper', 'Call on Veya Noll', [[{ did: { 'court-name': 'sealed' } }, 'A letter came from Daybreak, for "whoever it was". Four lines. He says that he has come down from the ladder. He says thank you, and he says do not write back. The locksmith has it. She has fitted a lock to the box she keeps it in, the best I ever saw, and then left the key in it.'], 'Daybreak did send for her. She went. She came home after nine days. She says that they shouted, and then that somebody asked her about the lock. Reeve walked her back as far as the milestone. I do not know what they said.']),
      ], { after: 'court-7', xp: 0.9, gold: 45, gear: 'rare' }),
  ],
});
