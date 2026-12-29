// All Roads. Pure projections shared by the district journal and the authoritative simulation.
// Plate numbers survive edits to names, routes and terrain. Only the server changes a ledger.
import { migration } from './migrations.js';
import { DISTRICTS } from './districts.js';

export const DISTRICT_RANGE = 12;
export const DEPARTURE_RANGE = 36;
export const WATCH_MS = 120000;
export const SOCIETIES = ['The Brass Moths', 'The Unwritten Post', 'The Night Garden', 'The Spare Key'];

// Each road carries one export to another market. The six story trails follow these contracts,
// but completing a story never requires buying cargo. The first approach favours local trust,
// the second a wider network. Both routes eventually earn an invitation.
const stops = [
  // Contact, goods, consignee plate, society, local decision, wider decision, local outcome, wider outcome
  ['Iven', 'pear cuttings', 4, 0, 'Replant the drowned orchard', 'Send cuttings up the ridge', 'A green shoot breaks the water at No. 19.', 'The ridge families have planted the first windbreak.'],
  ['Talla', 'fire tiles', 13, 1, 'Seal the family offering', 'Invite both families to the wall', 'Fresh flowers fill the empty recess.', 'Two sets of footprints lead to the wall.'],
  ['Neri', 'signal wire', 20, 1, 'Teach the lower gallery', 'Send the alphabet to the council', 'The lower rail answers with three taps.', 'Petitions now travel by touch.'],
  ['Oona', 'glass filters', 23, 0, 'Refit the first pool', 'Recall the faulty crates', 'An ibis lands on the clear bed.', 'The next crate bears the sign of a root.'],
  ['Beni', 'red thread', 19, 3, 'Shade the supper lamp', 'Light the bend for travellers', 'The guests have pulled their screens together.', 'A stranger takes the spare chair.'],
  ['Pim', 'mirror foil', 26, 0, 'Keep the dock rehearsal', 'Stage both departures', 'A dockworker is testing the emergency signal.', 'The second departure draws a crowd.'],
  ['Linnet', 'lamp oil', 10, 1, 'Repair the privacy screen', 'Send hot meals on the crane', 'Linnet has sewn her own sign into the screen.', 'Empty bowls come back from the night shift.'],
  ['Hanno', 'brake shoes', 9, 0, 'Restore the drivers’ rest', 'Reopen the old halts', 'Hanno has joined the inn table.', 'The post wagon stops at the old milestones.'],
  ['Seli', 'lift bearings', 3, 0, 'Give each household a brake', 'Elect a night crew', 'One family at a time, the lifts start moving.', 'The service spiral rings with the crew’s signals.'],
  ['Venn', 'vigil candles', 25, 3, 'Keep vigil for the shadows', 'Shatter the false chair', 'The ferryman tends a candle for each shadow.', 'The last traveller is on the ferry home.'],
  ['Dara', 'dressed stone', 2, 3, 'Pay the hand’s keepers', 'Move the lift to the public bank', 'The apprentices ride free after dark.', 'Masons and traders share the morning lift.'],
  ['Kiru', 'ash cones', 18, 2, 'Leave the cone in the orchard', 'Plant a village firebreak', 'A chick has made its nest in the cold kiln.', 'Yellow flowers trace a path to the village.'],
  ['Asta', 'sailcloth', 14, 1, 'Repair the mail skiff', 'Mark the winter post route', 'The skiff flies a sail patched by the crew.', 'Fresh flags mark the fork in the ice.'],
  ['Orris', 'bell castings', 31, 1, 'Preserve the tusk rubbing', 'Send the casting south', 'The archivist has marked the missing summer.', 'A herder has sent back the matching bell.'],
  ['Zia', 'strike glass', 6, 0, 'Choose the raised course', 'Open the practice carts to all', 'The reserve driver leads by touch.', 'Every cart has a raised steering guide.'],
  ['Ravi', 'linen rolls', 5, 3, 'Fit the relatives’ berth', 'Turn the ward into a school', 'A family sleeps beside the pilot.', 'The first class is learning to read storm flags.'],
  ['Kela', 'nacre bells', 27, 2, 'Protect the migration corridor', 'Move the nursery frames', 'The calf returns to the dark pane.', 'The divers meet the calf at the new frames.'],
  ['Oren', 'winch rope', 11, 2, 'Offer a quiet crossing', 'Reroute carts to the canopy', 'A split hoofprint marks the reopened ford.', 'The first cart rises above the herd.'],
  ['Tavi', 'bronze mirrors', 15, 3, 'Send light to the school', 'Light the surface market', 'The children are tracing letters in the light.', 'The sellers hang bright bowls above their stalls.'],
  ['Ena', 'kite silk', 21, 1, 'Give the child the reel', 'Fly the petition on every line', 'The smallest kite takes the lead.', 'The benches fill as the flock answers.'],
  ['Sora', 'resonator pipes', 17, 2, 'Return the nursery stone', 'Keep a beacon for rescuers', 'The mother settles by her old nest.', 'The rescue crew follows her call.'],
  ['Miri', 'folding awnings', 29, 3, 'Shade the pack animals', 'Shelter the market stalls', 'The animals are resting beside the well.', 'The sellers are teaching the portable shade fold.'],
  ['Nima', 'glow caps', 12, 2, 'Build a salamander crossing', 'Reroute the night survey', 'Tiny wet footprints cross the new bridge.', 'Two luminous trails meet under the root.'],
  ['Jori', 'warm sheets', 16, 3, 'Reserve the last hour for porters', 'Set up a rotating public shift', 'The porters have the last pool to themselves.', 'A new name appears on the evening roster.'],
  ['Lio', 'water lilies', 24, 2, 'Leave the dock unmarked', 'Open the visitors’ dock', 'A single lily waits for each night worker.', 'A procession of lanterns floats to the dock.'],
  ['Kino', 'maple stencils', 28, 1, 'Hang the lantern at the theatre', 'Return it to the village', 'The missing scene plays on the stage wall.', 'The fox shadow runs along the village shutters.'],
  ['Tess', 'shore lanterns', 7, 1, 'Keep an anonymous tally', 'Mark the cliff path with lights', 'A point of light stands for every passenger.', 'The lamplighter has left a safe way home.'],
  ['Edda', 'stitched coats', 32, 1, 'Keep the attic hidden', 'Open a rooftop post office', 'The tailor has stitched a shortcut into the hem.', 'Couriers meet at the inverted rail.'],
  ['Fenn', 'station tea', 30, 0, 'Give the conductor a break', 'Carry the cup back to the seller', 'The clock advances a minute at last.', 'The tea seller sets a second cup on the table.'],
  ['Ysra', 'velvet ribbon', 1, 3, 'Let the fawn keep the bell', 'Return the bell to the herd', 'A wooden fawn joins the stag in a duet.', 'A visiting herd opens the performance.'],
  ['Mara', 'felt shelters', 8, 2, 'Mark the family’s winter trail', 'Publish the shelter map', 'The youngest ox wears an empty frame.', 'Travellers are sharing the winter roundhouses.'],
  ['Pell', 'folded petals', 22, 0, 'Deliver the private letters', 'Read aloud with permission', 'The letters have reached their writers.', 'Four new scenes are in rehearsal.'],
];

const routes = [
  ['A letter with no address', [13, 14, 31], [
    'Find the lost sled under the ice.', 'Trace the bell in the fossil gallery.', 'Follow the casting to a home on the move.', 'The family stitched your sail into a travelling postmark.']],
  ['The missing lantern scene', [26, 28, 32], [
    'Match the maple cutout from the Empty Approach to a fox shadow.', 'Send the tailor’s envelope upstairs.', 'Look for a folded letter among the petals.', 'The missing lantern scene plays again in spring.']],
  ['Heat after sundown', [24, 16, 5], [
    'Trace the surplus heat from Heliotrope Gardens.', 'Take warm sheets to the airship.', 'Bring the pilot’s red thread to supper.', 'The pilot’s place is set beside the spare chair.']],
  ['A light for every crossing', [27, 7, 10], [
    'Count the missing passengers without recording names.', 'Find the lamplighter’s trail.', 'Follow the shadow into the counterfeit court.', 'The ferryman lights a candle for every passenger.']],
  ['The ripple from the sluice', [1, 4, 23], [
    'Read the number on the flooded doorway.', 'Trace the stencil on the filter crates.', 'Track the salamander carrying a numbered cap.', 'Clear water reaches the nursery under the root.']],
  ['The unfinished performance', [22, 29, 30], [
    'Ask the tea seller about the empty chair.', 'Recover a cup from the ghost train.', 'Find the fifth puppeteer beneath the stag.', 'The missing passenger steps out for the curtain call.']],
];

// Two of the trails set out from an estate rather than a district.
const starts = { 1: 'maple', 2: 'sun' };
export function trails(state) {
  return routes.map(([name, steps, clues], i) => {
    const progress = state?.progress?.[i] ?? 0;
    return { name, steps, progress, text: clues[progress], start: starts[i] ?? null };
  });
}

export const nextMarket = (n) => stops[n - 1]?.[2];
export const societyOf = (n) => stops[n - 1]?.[3];
export function favorOf(state, group) {
  let total = 0;
  for (const [key, entry] of Object.entries(state?.visits ?? {})) {
    if (societyOf(Number(key)) !== group) continue;
    if (entry.choice) total += entry.choice === 'share' ? 2 : 1;
    if (entry.returned) total++;
    if (entry.deliveries) total++;
  }
  return total;
}

export function districtStatus(state, n) {
  const [contact, goods, next, group, keep, share, local, wider] = stops[n - 1];
  const visit = state?.visits?.[n], seen = !!visit, choice = visit?.choice ?? null;
  const returned = !!visit?.returned, stage = returned ? 3 : choice ? 2 : seen ? 1 : 0;
  const trust = Math.min(5, (choice === 'keep' ? 2 : choice ? 1 : 0) + Number(returned) + (visit?.deliveries ?? 0));
  const favor = favorOf(state, group), member = !!state?.members?.includes(group);
  const society = choice || member ? SOCIETIES[group] : 'Unknown circle';
  const watch = state?.watch ?? 0;
  // Caravans replenish every watch. Inbound cargo, local investment and the need for supplies
  // affect the same stock used to quote a price. No wall clocks or client-provided quantities.
  const flock = migration(n, watch);
  const flow = visit?.watch === watch ? visit.flow : 0;
  const stock = Math.max(0, 1 + ((n + watch) % 3) + Number(returned) + Number(flock.inbound) + flow);
  const price = Math.max(3, 13 + (n % 3) - stock - Math.min(3, trust) - (member ? 2 : 0));
  const cargo = state?.cargo, canDeliver = nextMarket(cargo) === n;
  const payout = canDeliver ? 18 + (cargo % 3) + Math.max(0, 4 - stock) + trust : 0;
  const actions = [], lines = [];
  const decision = choice === 'keep' ? keep : choice === 'share' ? share : null;
  if (!seen) actions.push({ op: 'visit', label: 'Meet ' + contact });
  if (seen) lines.push(flock.count + ' ' + flock.species + (flock.inbound ? ' arrive with the caravan. One extra crate this watch.' : ' are leaving for the next sanctuary.'));
  if (seen && !choice) {
    actions.push({ op: 'keep', label: keep }, { op: 'share', label: share });
    lines.push('Choose once. The first path earns more local trust, the second more favour on the road.');
  }
  if (choice && !returned) {
    if (visit.departed) actions.push({ op: 'return', label: 'See what changed' });
    lines.push(visit.departed ? 'Your hosts are ready for a return visit.' : 'Travel 36 m from the gate and come back to see what changed.');
  }
  // A previously resolved district may be visited out of sequence. Let the player
  // pick up its clue later without changing their decision or repeating any reward.
  if (choice && trails(state).some((t) => t.steps[t.progress] === n)) {
    actions.push({ op: 'trace', label: 'Follow the trail clue' });
  }
  const outcome = returned ? (choice === 'keep' ? local : wider) : null;
  if (outcome) lines.push(outcome);
  if (choice && !member && favor >= 3) actions.push({ op: 'join', label: 'Join ' + society });
  if (member) lines.push('Circle member · reduced prices on every linked road.');
  else if (choice) lines.push('Earn 3 favour for an invitation. Return visits and deliveries count.');
  if (canDeliver && seen) actions.push({ op: 'deliver', label: 'Deliver ' + stops[cargo - 1][1] + ' · ' + payout + 'g' });
  if (cargo) lines.push('Carrying ' + stops[cargo - 1][1] + ' to ' + DISTRICTS[nextMarket(cargo) - 1].name + '.');
  else if (seen && stock > 0) actions.push({ op: 'buy', label: 'Buy ' + goods + ' · ' + price + 'g for ' + DISTRICTS[next - 1].name });
  else if (seen) lines.push('Sold out until the next caravan.');
  return { seen, choice, found: !!visit?.found, decision, returned, outcome, stage, trust, society, favor, member, contact, goods, price, stock, next, payout, actions, description: lines.join(' ') };
}
