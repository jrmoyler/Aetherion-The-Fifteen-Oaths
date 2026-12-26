// One watch per leg. Each flock retraces a continuous A → gate → B → gate circuit.
// Subterranean cities have only one surface host, so the flight turns at their entrance.
const species = [
  'Cinder kites', 'Snow petrels', 'Storm swifts', 'Reef gulls', 'Copper rooks',
  'Cliff swallows', 'Orchard doves', 'Marsh terns', 'Dawn kites', 'Pearl gulls',
  'Veil ravens', 'Rose finches', 'Paper swifts', 'Hour rooks', 'Soot starlings',
];
import { DISTRICTS } from './districts.js';
import { OATHS } from './oaths.js';

export function migration(n, watch = 0) {
  const { ids, x, z } = DISTRICTS[n - 1];
  const leg = (n + watch) % 4;
  const inbound = leg % 2 === 0;
  const origin = ids[0], far = ids.at(-1);
  const realm = leg === 0 || leg === 3 ? origin : far;
  const center = OATHS[realm - 1].center;
  const gate = [x, z];
  return {
    species: species[origin - 1], count: 5 + n % 5, inbound,
    from: inbound ? center : gate, to: inbound ? gate : center,
  };
}
