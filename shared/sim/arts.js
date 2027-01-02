// A technique put to work. One rule for every technique there is: released beside work of its own element, away from any
// fight, it does one part of the job. What counts as its own work is the land it stands in: a realm's gathering places, a
// realm's damaged things, a realm's proving ground. Once for each piece of work, so hands still do the most of it.
//   proving ground   one right step                     once each time the work is laid out (rites.js byArt)
//   damaged thing    one round of mending, free         once until it is whole
//   gathering place  one working comes back             once in ten minutes
import { OATH_BY_ID } from '../oaths.js';
import { NODE_USES } from '../crafting.js';
import { byArt } from './rites.js';
import { mendRound } from './property.js';
import { learn, setUses } from './wilds.js';

const REST = 600000, REACH = 5;
/** resolveAbility calls this as the technique leaves the hand. `aim` is where the player pointed, if anywhere. */
export function atWork(S, p, element, aim, target) {
  if (p.bot || target || p.combatUntil > S.t || p.mount || !p.wilds) return;
  if (p.rite?.way === 'work' && OATH_BY_ID[p.rite.oath].element === element && byArt(S, p)) return;
  const at = aim && Math.hypot(aim.x - p.x, aim.z - p.z) < 12 ? aim : p;
  const mine = (e) => e.pub.oath && OATH_BY_ID[e.pub.oath].element === element && (Math.hypot(e.x - at.x, e.z - at.z) < REACH || Math.hypot(e.x - p.x, e.z - p.z) < REACH);
  // Someone in the middle of breaking a town is not mending it.
  if (S.property && !S.property.acts.has(p.id)) for (const e of S.property.worn) {
    if (e.pub.stage === 'whole' || e.art || !mine(e)) continue;
    e.art = true; e.spare = S.t + 3000; e.spareOf = p.id;
    S.sysTo(p, `Your technique does a share of the mending on the ${e.name}.`);
    mendRound(S, p, e); return;
  }
  for (const e of S.wilds.regrow) {
    if (e.uses >= NODE_USES || S.t < (e.artAt ?? 0) || !mine(e)) continue;
    e.artAt = S.t + REST; setUses(S, e, e.uses + 1);
    S.sysTo(p, `Your technique answers the land it came from. There is another working in the ${e.name}.`);
    learn(S, p, 'gathering', 2); return;
  }
}
