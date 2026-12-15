// Act I follows the Archivist's succession at Daybreak. Players who begin in another
// realm arrive with the fragment and see the same crisis through that realm's civic services.
import { OATH_BY_ID } from '../oaths.js';
import { OATH_CIVICS, OATH_LEADERS, SEATS } from './data.js';
import { q2 } from './util.js';

const LOCAL_STAKES = [
  'The ash-road signal has failed. The night shift is still outside Cindervault.',
  'A preservation ward went dark. Stillfolio’s chamber attendants are trapped on the road.',
  'The relay went silent mid-signal. The Crownspan repair crew hasn’t come home.',
  'A flood alarm stalled at the quay. The water crews need a clear route to higher ground.',
  'A fault signal broke in two. The survey crew is stranded outside Keystone Hall.',
  'The crossing lost its wind bells. There are ferrymen waiting for an evacuation signal.',
  'The seed houses have gone quiet. Rootmeet’s gardeners are sheltering past the city gates.',
  'Vitrial’s remedy convoy stopped answering. The clinic is waiting on those supplies.',
  'The Archivist died on the plaza steps. You carry the original Weave fragment they put in your hands. The outer ward just failed with evacuees still on the road.',
  'The watch road disappeared from the instruments. The Parallax Crown astronomers are still out there.',
  'The refuge crossing is out of phase. Witness Ford’s last evacuees are stranded beyond the gates.',
  'Kinhold’s relief crew broke off its signal. The volunteers are still outside the walls.',
  'The stage passage has shifted. Manydoor’s ushers are trying to bring the audience home by road.',
  'The Wayclock stopped calling departures. Two road crews missed their return window.',
  'Counterpoise’s safety locks failed together. Workers are stranded at the roadside cut.',
];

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

export function campaignQuest(S, oath, index, decision) {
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
      title: 'The Last Charge', objective: `Speak with ${witness}`,
      text: i === 8 ? LOCAL_STAKES[i] : `Before dying at Daybreak, the Archivist entrusted you with the original Weave fragment. ${LOCAL_STAKES[i]}`,
      dialogue: `${LOCAL_STAKES[i]} Break through the creatures at the Broken Ward. I’ll signal the evacuees when the road is clear.`,
    };
    case 2: return {
      ...basis, kind: 'kill', encounter: 'ambush', oath, goal: 2,
      title: 'The Broken Ward', objective: 'Clear the evacuation road',
      text: 'Two creatures have cut off the marked road. Bring both down so the evacuees can reach the sanctuary.',
      reward: { xpf: 0.55, gold: 10 },
    };
    case 3: return {
      ...basis, kind: 'kill', encounter: 'breach', oath,
      title: 'The Fracture Breach', objective: 'Defeat the fracture guardian',
      text: 'The walking wounded are inside. The others wait by the gate for transport. The fragment pulls toward a tear farther up the road. A guardian stands over a ward record inside it.',
      reward: { xpf: 0.75, gold: 18 },
    };
    case 4: return {
      ...basis, ...talk('oathkeeper'), returning: true,
      title: 'What Broke the Ward', objective: `Bring the record to ${keeper}`,
      text: 'The guardian is down and you have the ward record. The pressure mark matches your fragment. Take both back to the Oathkeeper.',
      dialogue: 'See this thumbprint in the wax? Someone held the ward open. The shrine can send one message before its glass cools. Send the record to catch whoever did this, or call for wagons. We still have people on the roadside who cannot walk.',
      choices: [
        { id: 'story-evidence', label: 'Send the evidence · claim a weapon' },
        { id: 'story-relief', label: 'Call for relief · claim armor' },
      ],
    };
    case 5:
      if (decision === 'relief') return {
        ...basis, ...talk('quartermaster'),
        title: 'Wheels for the Wounded', objective: 'Dispatch the relief wagons',
        text: 'The Oathkeeper sent the call for aid. Find the sanctuary quartermaster and release the wagons before the next shift closes the gate.',
        dialogue: 'I set aside two carts for the injured. Take my spare coat. When you reach the next shrine, ask whether the wagons made it through.',
        reward: { xpf: 0.65, gold: 24, item: 'uncommon', slot: 'chest' },
      };
      return {
        ...basis, kind: 'interact', shrine: oath,
        title: 'A Record for the Road', objective: 'Relay the testimony at the shrine',
        text: `Interact with the shrine in ${seat} to send the recovered record to the neighboring sanctuary.`,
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
        dialogue: decision === 'relief' ? 'Count the blankets hanging from the rail. One for each person the wagons carried here. Someone signed the route order before the ward fell. I copied their seal onto the arrival list for you.' : 'Two records, from two different sanctuaries. The marks start out on the road, before either ward failed. Keep both accounts. The covenants need to hear what happened before anyone decides who gets to hold that fragment.',
        reward: { xpf: 0.85, gold: 35, item: 'uncommon' },
      };
    }
    default: return null;
  }
}
