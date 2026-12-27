// The story's second act shares the eight chain IDs with older saves. Characters from before the
// campaign keep the plain chain and its group-strength lairs.
import { OATH_BY_ID, MAX_LEVEL } from '../oaths.js';
import { CREATURES } from '../creatures.js';
import { ORIGINS } from './origins.js';
import { OATH_LEADERS, OATH_CIVICS, SEATS } from './data.js';
import { createMob } from './mobs.js';

export function returnQuest(p, step, prior = null) {
  const oath = p.oath, i = OATH_BY_ID[oath].index - 1;
  const leader = OATH_LEADERS[i], seat = SEATS[i];
  const relief = p.wardDecision === 'relief';
  const origin = ORIGINS[oath];
  const base = {
    id: `chain-${oath}-${step}`, oath, step, goal: 1,
    chapter: step <= 4 ? 'The Counterseal' : 'No Single Witness',
    storyStep: (step - 1) % 4 + 1, storyTotal: 4,
    reward: { xpf: 1, gold: 40 },
  };
  const talk = (title, objective, text, dialogue) => ({
    ...base, title, objective, text, dialogue, kind: 'talk', role: 'oathkeeper', returning: true,
  });
  const fight = (title, objective, text, role, goal, site, reward) => ({
    ...base, kind: 'kill', encounter: 'return-' + step, site, title, objective, text,
    goal, target: CREATURES.find(c => c.oath === oath && c.role === role).id, reward,
  });
  switch (step) {
    case 1: return talk('An Order in My Hand', `Return to ${leader}`,
      `Open the map and travel to the attuned shrine at ${seat}, or retrace the covenant road. Show the Oathkeeper the seal.`,
      relief ? `“${origin.rescue}.” I gave that order once, when you asked me to. How did they get it yesterday? Find the pair at the broken signal. Look for wax in their tracks.`
        : `I saw ${origin.clue} for the first time when you brought it here. Both marks are mine. Find the pair at the broken signal. Look for wax in their tracks.`);
    case 2: return fight('Wax in the Dust', 'Drive the pair from the signal',
      'Break up the pack at the Broken Ward. Recover the pieces of the seal they carry.',
      'common', 2, 'ambush', { xpf: .9, gold: 25 });
    case 3: {
      const reward = { xpf: 1, gold: 40, item: 'uncommon' };
      // Daybreak retains the original shrine rite. Elsewhere a scout traces a
      // physical witness, while a sorcerer can read the impression in the glass.
      if (p.cls === 'ninja' && oath !== 'oath-09' && prior?.kind !== 'interact') {
        const witness = relief ? 'the quartermaster' : OATH_CIVICS[i];
        return {
          ...base, kind: 'talk', role: relief ? 'quartermaster' : 'chronicler', returning: true,
          title: 'A Second Impression', objective: `Compare the wax with ${witness}`,
          text: relief ? `Find the copy of “${origin.rescue}” at the quartermaster’s stall on the plaza.`
            : `Take the wax to ${witness}. The mark may still be on the copy from ${seat}.`,
          dialogue: `Turn it over. See that? The mark is backwards. ${origin.discovery} A second die could have signed both orders. Take it from the creature at the breach.`,
          reward,
        };
      }
      return {
        ...base, kind: 'interact', shrine: oath, returning: true,
        title: 'The Other Side', objective: 'Press the wax to the home shrine',
        text: `Channel the ${OATH_BY_ID[oath].elementLabel.toLowerCase()} of ${seat} through the shrine glass to reveal the die beneath the wax.`,
        reward,
      };
    }
    case 4: return fight('A Borrowed Hand', 'Recover the missing die',
      p.cls === 'ninja' && oath !== 'oath-09'
        ? 'The reverse impression points to a second die. Defeat its carrier at the breach.'
        : 'The glass showed a second hand moving under the road. Follow its reflection to the breach and take back the stolen die.',
      'veteran', 1, 'breach', { xpf: 1, gold: 50 });
    case 5: return talk('The Price of a Signature', `Show the die to ${leader}`,
      'Someone cut a second seal in reverse. Take it to the Oathkeeper.',
      'A child made that die for our first night watch. We used to let one keeper open the ward alone. The fracture learned the gesture. Break its two anchors and face what answers. I’ll need your hand beside mine when you get back.');
    case 6: return fight('The Night Watch', 'Break both living anchors',
      'Two sentries hold the old signal open. Defeat them at the roadside. The die will draw out the creature behind the glass.',
      'elite', 2, 'ambush', { xpf: 1.5, gold: 120, item: 'rare' });
    case 7: {
      const boss = CREATURES.find(c => c.oath === oath && c.role === 'boss');
      return fight('The Hand Beneath', `Defeat the echo of ${boss.name}`,
        'The breach has taken the shape of the regional guardian. Step outside each marked strike. At each change of phase, watch for a second attacker.',
        'boss', 1, 'breach', { xpf: 2, gold: 250, item: 'epic' });
    }
    case 8: return talk('Two Hands on the Glass', `Seal the ward with ${leader}`,
      'The echo is gone. Carry the fragment back to the plaza and lend your hand to the new ward.',
      relief ? `Hear those wheels? The last wagon is home. ${origin.aid} From this night on, the gate needs a voice from each side. Welcome home, Oathbound.`
        : `I’ve filed both records in ${seat}. ${origin.proof} No keeper may open a gate without a witness again. Welcome home, Oathbound.`);
    default: return null;
  }
}

/**
 * step: [lowest level, levels under the hero, health]. The act is met between level five and ten by one player and at
 * twenty by another who went exploring first, so its fights stand at the hero's own level: a finale that dies in one
 * blow is no finale. Health is for one pair of hands (tools/qa/first-hour.mjs, "story fights").
 */
export const RETURN_STRENGTH = { 2: [3, 1, 1.2], 4: [4, 0, 1.1], 6: [3, 3, .34], 7: [4, 1, .76] };

/** One defender of a return encounter at `site` ({x, z, direction}), for a hero of level `lvl`. */
export function returnMob(S, site, q, member, fields, lvl = 1) {
  const [floor, under, hpMul] = RETURN_STRENGTH[q.step], level = Math.min(MAX_LEVEL, Math.max(floor, lvl - under));
  const offset = q.goal === 1 ? 0 : member ? 4 : -4;
  return createMob(S, q.target, site.x + site.direction.x * offset, site.z + site.direction.z * offset, level, {
    hpMul, fields: { camp: site, storyMember: member, respawnMs: 24000, echo: q.step === 7, finale: q.step === 7, ...fields },
  });
}

// Reuse the surveyed shoulders of the covenant road. Only the active
// encounter exists, and a checkpoint never resurrects a credited member.
export function stageReturn(S, q, lvl) {
  if (!q.site || S.sharedStory) return; // shared worlds stage per company (encounters.js)
  const road = S.storyEncounters.find(s => s.oath === q.oath && s.storyEncounter === q.site);
  const site = {
    x: road.x, z: road.z, oath: q.oath, approach: road.approach, direction: road.direction,
    storyEncounter: q.encounter, label: q.title, mobs: [],
  };
  S.storyEncounters.push(site);
  for (let member = 0; member < q.goal; member++) {
    if (q.storyMembers?.includes(member)) continue;
    site.mobs.push(returnMob(S, site, q, member, null, lvl));
  }
}
