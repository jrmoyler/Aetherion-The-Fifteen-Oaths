// The Escapement Road: every hour it saves has been taken out of somebody.
import { arc, quest, talk, scout, kill, hunt, bring, camp, hold, help, cast, choose } from '../rules.js';

export default arc({
  id: 'clock', oath: 'oath-14', lvl: 16, title: 'The Returned Mile',
  sites: {
    rest: { name: 'Restmile', d: 320, a: 150 }, brake: { name: 'the long brake', d: 390, a: 90 },
    loop: { name: 'the Returned Mile', d: 450, a: 200 }, bridge: { name: 'the inspectors\' bridge', d: 360, a: 260 },
  },
  quests: [
    quest('clock-1', 'Forty Minutes', 'chronicler',
      'Are you waiting for the noon wagon? It is in. It came in at twenty past eleven. They all do now. Lovely, isn\'t it. I keep the rest house at Restmile, and my beds have been empty since the spring, because nobody has to stop. And last night I had a driver walk in, sit down at my table, and ask me what year it was. She was not joking.',
      [
        scout('rest', 'Sit with the driver at Restmile', 'She is about thirty. She has been on the road for eight days, by the calendar. She has had a hundred and four sleeps, she says; she keeps a tally on her sleeve. "It\'s only forty minutes a trip," she says. "You don\'t notice it. Only my boy has got new teeth."'),
        kill('common', 8, 'Clear the clockwork raptors off the rest road', 'One of them goes on running, on its side, for quite a while. You wait with it, for some reason, till the spring has finished.'),
        talk('chronicler', 'Tell Tessa Wren about the sleeve', 'A hundred and four. So where does it come from, the forty minutes? That is what I would like to ask him. It is not lying about loose. He has been getting it from somewhere.'),
      ], { xp: 1.1, gold: 40 }),
    quest('clock-2', 'Where It Comes From', 'oathkeeper',
      'It comes out of the margins. There used to be an hour to check the brakes, and we fold it to twenty minutes. There was a rest at Restmile; we fold that. Nobody is robbed. The driver lives it, you see, she merely lives it elsewhere. I can carry grain to Kinhold in a day and a half. There are children in Kinhold who are alive because of that. I have been very tired for some time. Is it Tuesday?',
      [
        scout('bridge', 'Look in on the brake inspectors', 'They work inside a bubble of folded time, so that from where you stand they are only a blur and a smell of oil. Then it opens, and an old man climbs out. He has got the hands of somebody who has been filing for a week without a break. By your watch he was in there for nine minutes. "All good," he says, and he does not recognise his own lunch.'),
        bring('artisan', { 'raw-14': 5, ore: 6 }, 'Bring gear blanks and ore for the brakes he passed', 'He passed eleven, and four of them were cracked. He is the best inspector that we have. Four. I have pulled the wagons, and I will tell the Oathkeeper that it was the weather.'),
        talk('oathkeeper', 'Tell Jalen Rusk about the four', 'It was not the weather. No, she is a good girl, she would say that. Four of eleven. I have the figures on that too, if I am honest. I put them in a drawer. I folded the drawer.'),
      ], { after: 'clock-1', xp: 1.2, gold: 42 }),
    quest('clock-3', 'The Same Rescue', 'trainer',
      'I need you to find a courier of mine. Hanno. He pulled nine people off the long brake when the wagon went, last autumn. He was magnificent. So we kept it; we put that one mile by, folded, so that it could be studied. He goes back in to demonstrate. And he has asked me if he could stop, and I said just the new intake, and then I said just the spring intake.',
      [
        scout('brake', 'Find Hanno on the long brake', 'He shows you where he stood. He shows you where the ninth one was, and how he got to her. He has done it two hundred and six times. "They all live," he tells you. "Every time. You would think that I would get used to it." His hands are shaking so hard that he has put them in his pockets.'),
        choose('clock-hanno', 'trainer', 'Tell the trainer what Hanno wants', 'We have not lost a wagon crew since we began using that mile. Not one. They come out of it white as paper, and they never forget their chocks. If I close it, I will be going to a funeral by the summer. What do I say to him?', {
          close: { label: 'Close the mile', hint: 'Hanno is done with it. Next year\'s crews will learn it from a book.', say: 'Then I shall write the book. I will have to ask him for it one more time. No. No, I shall just write what I remember.', d: { 'oath-14': 4, 'oath-12': 3 } },
          other: { label: 'Keep it, and never send Hanno in again', hint: 'The crews go on living. Inside, he still goes on doing it, whether or not he is there.', say: 'Somebody else can hold the lamp, then. He will hear that it is still running. He will lie there of a night and hear it. I know. I heard you.', d: 8 },
        }),
      ], { after: 'clock-1', xp: 1.1, gold: 42 }),
    quest('clock-4', 'All the Teeth', 'chronicler',
      'I have forty drivers in my rest house. They have stopped. They did not plan it. The one with the sleeve told another one about the teeth, and then they were all counting. They want to know how old they are. Could you find somebody who can tell them? I have only soup.',
      [
        bring('chronicler', { stew: 1, 'dried-meat': 2 }, 'Bring stew and dried meat for forty drivers', 'Bless you. They have not sat down at the same table before. They keep looking at one another. There is a pair of brothers there, and the younger one is not, any more.'),
        choose('clock-count', 'oathkeeper', 'Ask Jalen Rusk to open the logs', 'I can tell them to the minute. I could always have told them. If I do, I am going to have to pay for it, and I should be paying for years, there is not enough silver on the road. Or else I could just give them their rest back from here on, and say nothing about what is gone.', {
          truth: { label: 'Tell each of them the figure', hint: 'They will know what they are owed, and that it cannot be paid. The grain will stand while they take it in.', say: 'One at a time, sitting down. I am going to begin with the brothers. Will you wait outside the door? I might want to come out.', d: 6 },
          rest: { label: 'Give them rest from now, and say why', hint: 'The road can carry it. They will have to ask you for the number, and some will be afraid to.', say: 'If they ask, I shall say it. If they do not, I shall see them not asking. I had thought that this was the easier one.', d: { 'oath-14': 8, 'oath-12': -2 } },
        }),
      ], { after: ['clock-2', 'clock-3'], xp: 1, gold: 42 }),
    quest('clock-5a', 'The Grain Stands', 'quartermaster',
      'Forty wagons, and forty drivers who have just been told. No one is moving. I am not asking them to. But that is Kinhold\'s bread, stood in the yard, and I can hear the constructs coming up the road for the axles. If someone were to stop them, then at least the drivers would have something to go back to. If they go back.',
      [
        hold('rest', 85, 'Hold the yard at Restmile through the night', 'At dawn the woman with the sleeve comes out and looks the wagons over. "Not for him," she says, meaning the Oathkeeper. "There\'s kids at the other end." She checks her own brakes. It takes her an hour. Nobody hurries her.'),
        help(2, 'See the slow wagons down the road', 'They get to Kinhold in five days. It is nobody\'s best time. The bread is a little stale, and it is all there.'),
      ], { after: 'clock-4', when: { did: { 'clock-count': 'truth' } }, xp: 1.2, gold: 45 }),
    quest('clock-5b', 'Not Asking', 'warden',
      'They have gone back out, and they are getting their nights at Restmile, and it has all been very civil. But some of them did ask. One of the brothers. He went off by himself after, up to the inspectors\' bridge. I am not worried. I would just sooner that he had some company, and I am not the right company, I am in the uniform.',
      [
        camp('bridge', 50, 'Sit with the younger brother on the bridge', 'He is the older one now, by two years. He has been trying to work out what he should call it. "I was going to be taller than him," he says. "I used to go on about it." A while later he says that he is getting cold, and then you both go down.'),
        hunt('bridge', 'veteran', 3, 'Clear the road back for him', 'His brother is waiting at the bottom with two coats. He holds out the big one, looks at it, and hands over the other.'),
      ], { after: 'clock-4', when: { did: { 'clock-count': 'rest' } }, xp: 1.2, gold: 45 }),
    quest('clock-6', 'The Escapement Engine', 'artisan',
      'I have been over the mainspring. The fold does not run on nothing. There is an engine out at the Returned Mile with one order, to get the relief convoy through on time. It was a real convoy. It was ninety years ago. It got through. And no one ever told the engine, so it has been stealing minutes for them, ever since, from everybody who goes by.',
      [
        scout('loop', 'Walk the Returned Mile', 'You pass the same milestone three times. On the third there is a wagon beside it, laden, all in the old livery, with the horses in mid stride. The driver is looking anxiously at the sun. She has not blinked in ninety years.'),
        hunt('loop', 'boss', 1, 'Stop the Escapement Engine', 'It winds down with a noise like a great many people letting out a breath. The horses finish their stride. You go up to the driver, and you tell her that they got there. They all got there. She says, "Oh, good," and then she is not there, and neither is the wagon, and it is some time in the afternoon.', { name: 'The Escapement Engine' }),
        camp('loop', 45, 'Wait there until a whole hour has gone by', 'It is a very long hour. You had forgotten. A beetle crosses the road. It goes all the way over.'),
      ], { when: { any: [{ done: 'clock-5a' }, { done: 'clock-5b' }] }, xp: 1.5, gold: 85, gear: 'rare', shards: 1 }),
    quest('clock-6b', 'Eleven Wagons', 'quartermaster',
      [[{ done: 'clock-7' }, 'Our number held for a month, and now there is fever at Kinhold, and Marshal Berit Corrin has eleven wagons of physic to take there. She is going through the Returned Mile. It has been coming down ever since you stopped the Engine, slowly, like a tent. It is the last day that anyone will get through. And there are people in there, who went in for the short way. She knows. She is not going to stop.'],
        'You stopped the Engine, and now the Mile is coming down. Slowly, like a tent. And there is fever at Kinhold, and Marshal Berit Corrin has eleven wagons of physic, and she is going through while there is still a through. I would say good luck to her. But there are people in there, who went in on Tuesday for the short way. She knows. She has got the times written down. She is not going to stop.'],
      [
        talk('chronicler', 'Ask Tessa Wren who went into the Mile', 'Nineteen. I gave them their breakfast. There is a cooper with his mother, and a wedding, and a boy who has only gone to see what it is like. I told them that it was quicker to walk. I always say that, and it is never true, so why should they have listened?'),
        scout('loop', 'Find the convoy in the Returned Mile', 'The wagons are coming at a trot, with their lamps lit at midday. Along the verge people sit where they stopped, as slow as plants. The bride has one shoe off. The marshal is running beside the lead horse with a book open in her hand, and every one of the nineteen is in it, by name, with the minute at which she will pass them.'),
        hunt('loop', 'boss', 1, 'Make the marshal stop', 'The staff comes down and this time she leans on it. Behind her the whole line has pulled up, and no one has told it to. Then she sits down in the road, in her harness, and the wheels on her arms run on for a bit. "Forty minutes," says Berit Corrin. "That is what is left of it. I had every one of them spent." She unpins the watch, and holds it out to you. "Go on, then. You spend them."', { name: 'The Final Schedule', mob: 'final-schedule' }),
        choose('clock-convoy', 'oathkeeper', 'Settle what the last forty minutes are for', 'I can hold the Mile up from here. I am holding it now, in point of fact, so excuse me if I do not get up. Forty minutes. I have done the figures four ways. There is not a way in which nobody waits. Tell me who.', {
          people: { label: 'Unload four wagons and bring out the nineteen', hint: 'Everyone in the Mile comes home today. Kinhold gets seven wagons, and it asked for eleven.', say: 'The physic is going on the verge, in the rain. Berit is carrying the cooper\'s mother. I shall write to Kinhold tonight, and I shall say seven, and I shall say why, and I will put my own name on it.', d: { 'oath-14': 3, 'oath-12': 4 } },
          physic: { label: 'Send all eleven, and go back in on foot', hint: 'Kinhold has its physic by night. The nineteen are fetched out by hand, and lose the better part of a year.', say: 'They are through. I felt them go. Now I need walkers, with ropes, and it will be slow in there. The boy who only went to look is going to be taller than his father expects. I shall be the one to meet the father.', d: 7 },
          drivers: { label: 'Ask the drivers to give back their rest', hint: 'The wagons and the nineteen all get out. It is paid for by the forty who were promised never again.', say: 'I had to go down to the yard and ask them. I said that it was the last time, and I heard myself. Thirty-eight of them said yes. I would like you to know that the other two were right, as well.', d: { 'oath-14': 8, 'oath-12': -2 } },
        }),
      ], { lvl: 19, after: 'clock-6', xp: 1.6, gold: 95, gear: 'rare', shards: 1 }),
    quest('clock-7', 'The Timetable', 'oathkeeper',
      [[{ did: { 'clock-convoy': 'people' } }, 'Kinhold has written. Seven wagons, they say, and thank you, and then there is a list with six names on it. They do not say that four more would have done it. They say that they do not know. The bride has sent cake. I have them both on the desk. Help me to write down a number for this road that nobody is hidden inside.'],
        [{ did: { 'clock-convoy': 'physic' } }, 'The fever is down at Kinhold, all of it, in a week. And the last of the nineteen came out on Sunday. The boy has come back with the beginnings of a moustache. He thinks that it is very funny, and his father is trying to. Help me to write down a number for this road that nobody is hidden inside.'],
        [{ did: { 'clock-convoy': 'drivers' } }, 'They all got out. The wagons, and the wedding, everybody. I have thirty-eight drivers asleep in Restmile and I have told them not to get up until they want to, and it has been four days. Two of them have handed in their whips. Help me to write down a number for this road that nobody is hidden inside.'],
        'I slept. I lay down on Friday and it was Sunday when I got up, and they were the real ones. Kinhold still wants its grain, mind you. A day and a half was too fast. Five days is too slow in a fever. Help me to write down a number that nobody is hidden inside.'],
      [
        talk('chronicler', 'Ask Tessa Wren for her terms', [[{ did: { 'clock-hanno': 'close' } }, 'Everyone who drives past my door comes in through it. That is all. Hanno is in the kitchen, he is doing the potatoes. He is very slow. He says it is marvellous.'], 'Everyone who drives past my door comes in through it. That is all. Hanno is in the kitchen, he is doing the potatoes. Now and again he stops, and he has got his head on one side. And then he goes on.']),
        choose('set-14', 'oathkeeper', 'Settle the timetable with Jalen Rusk', 'I am going to write it on the big clock, by hand, so do take care with your spelling.', {
          charter: { label: 'A rest charter over the whole road', hint: 'One rule for every wagon: so many hours driven, so many slept. In a fever it cannot be bent.', say: 'Cannot be bent. Not even by me, when I am sure? No. Especially then. Yes. I see who it is that you have in mind.', d: 10, lean: 'restoration' },
          routes: { label: 'Route communes', hint: 'Each crew runs its own stretch and sets its own hours. The timetable will be more of a hope.', say: '"About Thursday." I am to put up "about Thursday" on the tallest clock in the world. Very well. Tell me how it is spelt.', d: { 'oath-14': 8, 'oath-12': 3 }, lean: 'liberation' },
          concession: { label: 'Regulated concessions', hint: 'The Road keeps the fold, for emergencies, by licence, and pays double for every minute.', say: 'Double, and logged, and in daylight. It will be used less. It will be used. I would rather you knew that I know that.', d: 12, lean: 'dominion' },
        }),
      ], { lvl: 19, after: 'clock-6b', xp: 1.5, gold: 95 }),
    quest('clock-8', 'About Noon', 'chronicler',
      'You are just in time. Or else you are late, I have rather given up. The noon wagon is not in yet. I have got eleven for supper and I have only laid ten, because one of them never used to count herself.',
      [
        scout('rest', 'Have supper at Restmile', [[{ did: { 'clock-count': 'truth' } }, 'By the door there is a list of names, each with a number of days beside it, and under it a jar. People drop in what they can. Nobody thinks that it will ever be enough. The woman with the sleeve has cut the sleeve off and pinned it up next to it.'], 'The woman with the sleeve has got her boy with her. He shows you all of his teeth. She is still looking at him as if there might be a test.']),
        talk('oathkeeper', 'Tell Jalen Rusk what time it is', 'Is it? As late as that? And nobody came to get me. How very nice.'),
      ], { lvl: 20, after: 'clock-7', xp: 0.8, gold: 40, gear: 'uncommon' }),
  ],
});
