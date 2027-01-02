// Act I opens at home. The Daybreak succession is a shared event, but the
// people on the road, the evidence and the relief order belong to this realm.
import { ORIGINS } from './origins.js';
import { OATH_BY_ID } from '../oaths.js';
import { OATH_CIVICS, OATH_LEADERS, SEATS } from './data.js';
import { q2 } from './util.js';

// Existing saves use 8 as the handoff to the chain. Keep that sentinel stable.
export const CAMPAIGN_END = 8;
export const LAST_STEP = 8;
export const campaignFinished = p => p.campaignStep === CAMPAIGN_END && p.chainStep > LAST_STEP;

// The plaza approach is an open route shared by all fifteen generated city layouts.
// Move the offline witness off the upper hall steps to meet the player there.
export function stageCampaignWitnesses(sanctuaries) {
  for (const sanctuary of sanctuaries) {
    const witness = sanctuary.npcs.find(n => n.role === 'chronicler');
    if (!witness) continue;
    const { spawn, shrine } = sanctuary;
    const dx = shrine.x - spawn.x, dz = shrine.z - spawn.z;
    const distance = Math.hypot(dx, dz);
    if (distance === 0) continue;
    // In the local campaign, dispatch relief from the open plaza. The market
    // stall sits behind a counter, and several roads face its walled side.
    // Stay clear of the chronicler and the shrine's interaction radius.
    const quartermaster = sanctuary.npcs.find(n => n.role === 'quartermaster');
    if (quartermaster) Object.assign(quartermaster, {
      x: q2(spawn.x + (dx * 28 + dz * 14) / distance),
      z: q2(spawn.z + (dz * 28 - dx * 14) / distance),
      y: spawn.y,
      ry: Math.atan2(-dz, dx),
    });
    Object.assign(witness, {
      x: q2(spawn.x + (dx * 11 + dz * 3) / distance),
      z: q2(spawn.z + (dz * 11 - dx * 3) / distance),
      y: spawn.y,
      ry: spawn.ry + Math.PI,
    });
  }
}

export function nextCovenant(sanctuary) {
  const [x, z] = sanctuary.center;
  let nearest = null, bestDistance = Infinity;
  for (const id of sanctuary.neighbours) {
    const oath = OATH_BY_ID[id];
    const distance = Math.hypot(oath.center[0] - x, oath.center[1] - z);
    if (distance < bestDistance) { nearest = oath; bestDistance = distance; }
  }
  return nearest;
}

export function campaignStart(saved) {
  if (!saved) return 1;
  if (Number.isInteger(saved.campaignStep) && saved.campaignStep >= 1 && saved.campaignStep <= CAMPAIGN_END) return saved.campaignStep;
  const movedBeyondOpening = (saved.chainStep ?? 1) !== 1 || (saved.lvl ?? 1) > 2 ||
    (saved.discovered?.length ?? 0) > 1 || (saved.bountiesDone ?? 0) > 0 ||
    (Array.isArray(saved.quests) && saved.quests.some(q => (q?.step ?? 0) > 1 || q?.progress > 0 || q?.done));
  return movedBeyondOpening ? null : 1;
}

export function campaignQuest(S, oath, index, decision, cls = 'ninja', prior = null) {
  const origin = ORIGINS[oath];
  const i = OATH_BY_ID[oath].index - 1;
  const witness = OATH_CIVICS[i], keeper = OATH_LEADERS[i], seat = SEATS[i];
  const basis = {
    id: `story-${oath}-${index}`,
    campaignIndex: index,
    chapter: index < 6 ? 'The Broken Ward' : 'A Second Witness',
    storyStep: index < 6 ? index : index - 5,
    storyTotal: index < 6 ? 5 : 2,
    goal: 1,
    reward: { xpf: 0.28 },
  };
  const talk = (role, targetOath = oath) => ({ kind: 'talk', role, oath: targetOath });
  switch (index) {
    case 1: return {
      ...basis, ...talk('chronicler'),
      title: origin.title, objective: `Speak with ${witness}`,
      text: `${origin.alarm} ${origin[cls]} The Archivist was the last Unbound. Now you are, and you carry the Weave fragment they gave you at Daybreak.`,
      dialogue: origin.appeal,
    };
    case 2: return {
      ...basis, kind: 'kill', encounter: 'ambush', oath, goal: 2,
      title: origin.title, objective: origin.road,
      text: `${origin.alarm} Defeat the two creatures on the marked road so ${witness} can give the signal.`,
      reward: { xpf: 0.55, gold: 10 },
    };
    case 3: return {
      ...basis, kind: 'kill', encounter: 'breach', oath,
      title: origin.sentinel, objective: `Defeat the ${origin.sentinel}`,
      text: `The signal is up. Beyond the gate the fragment pulls toward ${origin.clue}. Defeat the guardian at the breach to recover it.`,
      reward: { xpf: 0.75, gold: 18 },
    };
    case 4: return {
      ...basis, ...talk('oathkeeper'), returning: true,
      title: 'What Broke the Ward', objective: `Bring the evidence to ${keeper}`,
      text: `You recovered ${origin.clue}. Show it to the Oathkeeper at ${seat}.`,
      dialogue: `${origin.discovery} The shrine has enough light for one message. Send the evidence before the trail goes cold, or send for help. Some of our people are still outside.`,
      witnessCopy: origin.witnessCopy,
      choices: [
        { id: 'story-evidence', label: 'Send the evidence · claim a weapon' },
        { id: 'story-relief', label: `${origin.rescue} · relief armor` },
      ],
    };
    case 5:
      if (decision === 'relief') return {
        ...basis, ...talk('quartermaster'),
        title: origin.rescue, objective: 'Give the quartermaster the order',
        text: `The order reads “${origin.rescue}”. Find the quartermaster in ${seat} to release the wagons.`,
        dialogue: `“${origin.rescue}.” I can do that. I’ll send two wagons with the supplies. Take my spare coat and check the arrivals at the next sanctuary.`,
        reward: { xpf: 0.65, gold: 24, item: 'uncommon', slot: 'chest' },
      };
      // Paper, cloth and blank tokens need a living witness. An in-flight
      // shrine objective from the earlier campaign keeps its original target.
      if (origin.witnessCopy && prior?.kind !== 'interact') return {
        ...basis, ...talk('chronicler'),
        title: 'The Witness Copy', objective: `Have ${witness} certify the copy`,
        text: `The shrine cannot read ${origin.clue}. Bring it to ${witness} for a witnessed copy before the glass cools.`,
        dialogue: `I’ll read it to the shrine myself. ${origin.discovery} Take this weapon. Our neighbor should have my copy by the time you arrive.`,
        reward: { xpf: 0.65, gold: 24, item: 'uncommon' },
      };
      return {
        ...basis, kind: 'interact', shrine: oath,
        title: 'A Record for the Road', objective: 'Relay the testimony at the shrine',
        text: `Your testimony describes ${origin.clue}. Send it from the shrine in ${seat} before the glass cools.`,
        reward: { xpf: 0.65, gold: 24, item: 'uncommon' },
      };
    case 6:
    case 7: {
      const roadTo = S.storyEncounters?.find(site => site.oath === oath && site.storyEncounter === 'ambush')?.roadTo;
      const neighbor = OATH_BY_ID[roadTo] ?? nextCovenant(S.sanctuaries[i]);
      const j = neighbor.index - 1, destination = SEATS[j], secondWitness = OATH_CIVICS[j];
      if (index === 6) return {
        ...basis, kind: 'discover', shrine: neighbor.id,
        title: 'An Open Road', objective: `Reach the shrine at ${destination}`,
        text: decision === 'relief' ? `The wagons left at first light. Travel to ${destination} and attune at its shrine to find out who arrived.` : `${secondWitness} saw the same pattern before your relay arrived. Follow the covenant road to ${destination} and attune at its shrine. You can explore along the way.`,
        reward: { xpf: 0.65, gold: 20 },
      };
      return {
        ...basis, ...talk('chronicler', neighbor.id),
        title: decision === 'relief' ? 'The Names on the Wagon' : 'The Second Record',
        objective: decision === 'relief' ? `Check the arrivals with ${secondWitness}` : `Present the record to ${secondWitness}`,
        text: decision === 'relief' ? 'The wagons reached the plaza. Find the chronicler and compare the arrival list with the names from the road.' : 'An independent account may reveal whether both sanctuaries were struck by the same fracture. Find the chronicler on the plaza approach.',
        dialogue: decision === 'relief'
          ? `Count the blankets on the rail. One for each person the wagons carried here. “${origin.rescue}.” That order arrived twice. The first copy predates the breach. Take its wax back to ${keeper}.`
          : `Two records, from two different sanctuaries. Both describe ${origin.clue}. My copy arrived before the breach. Take both back to ${keeper} and ask who had the seal.`,
        reward: { xpf: 0.85, gold: 35, item: 'uncommon' },
      };
    }
    default: return null;
  }
}
