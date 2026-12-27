// Story encounters in a shared world. Offline there is one hero, so the thirty roadside sites are
// simply populated once (index.js populate) and closed for good when their quest ends. In a co-op
// world (`campaign: 'shared'`) every company, a party or one unpartied hero, meets its own copy:
// staged when a member who needs it comes near, struck when none does. A copy is seen, fought and
// fled only by its company, so nobody can clear, spoil or wander into another player's chapter.
import { ORIGINS } from './origins.js';
import { createMob } from './mobs.js';
import { returnMob } from './return.js';
import { inScope } from './social.js';

const STAGE_R = 230;  // just beyond the interest radius: defenders are standing before anyone sees the spot
const KEEP_R = 260;
const NEAR_R = 100;   // inside PARTY_RANGE: whoever is this close shares credit for the fight
const RESPAWN_MS = 12000;

/** One defender of an opening site (the Broken Ward pair or the Fracture Breach champion). */
export function openingMob(S, site, storyMember, fields) {
  const champion = site.storyEncounter === 'breach';
  const offset = champion ? 0 : (storyMember * 2 - 1) * 4;
  const extra = { hpMul: champion ? .8 : 1.4, fields: { camp: site, storyMember, respawnMs: champion ? 32000 : 24000, ...fields } };
  if (champion) {
    extra.name = ORIGINS[site.oath].sentinel;
    extra.fields.armor = 5;
  }
  return createMob(S, site.members[storyMember], site.x + site.direction.x * offset, site.z + site.direction.z * offset, site.level, extra);
}

const rank = (q) => (q.site ? q.step : 0);
const lacks = (q, member) => member < q.goal && !q.storyMembers?.includes(member);

function strike(S, m) {
  for (const add of S.mobs.filter((o) => o.encounterOwner === m.id)) S.despawnMob(add);
  m.respawnAt = 0; m.respawnMs = 0;
  // A fallen defender keeps its death animation; the corpse timer removes it.
  if (m.alive || !S.corpses.includes(m)) S.despawnMob(m);
}

/** Quests that call for a fight near their holder, grouped by company and roadside spot. */
function gather(S) {
  const groups = new Map();
  for (const p of S.players.values()) {
    if (p.bot || p.campaignStep == null) continue;
    for (const q of p.quests.values()) {
      if (!q.encounter || q.done) continue;
      const spot = q.site ?? q.encounter;
      const road = S.storyEncounters.find((s) => s.oath === q.oath && s.storyEncounter === spot);
      const d = road ? Math.hypot(p.x - road.x, p.z - road.z) : Infinity;
      if (d > KEEP_R) continue;
      const company = p.party ?? p.id, key = `${company}|${q.oath}|${spot}`;
      if (!groups.has(key)) groups.set(key, { company, road, needs: [] });
      groups.get(key).needs.push({ p, q, d });
    }
  }
  return groups;
}

/** Stage, keep and strike the companies' encounters (4 Hz). */
export function tickEncounters(S) {
  if (!S.sharedStory || S.tickN % 5) return;
  const groups = gather(S);
  const holds = (site) => [...groups.values()].some((g) => g.company === site.company && g.road === site.road);
  const kept = new Set();
  for (const { company, road, needs } of groups.values()) {
    let site = S.staged.find((s) => s.company === company && s.road === road);
    if (!site) {
      // Joining or leaving a party mid-fight carries the fight along.
      site = S.staged.find((s) => s.road === road && !kept.has(s) && !holds(s) && needs.some(({ p, q }) => q.encounter === s.storyEncounter && s.needers.has(p.id)));
      if (site) site.company = company;
    }
    // Companions on different chapters share one stretch of road: the earlier chapter plays first.
    needs.sort((a, b) => rank(a.q) - rank(b.q) || a.d - b.d);
    const current = site && needs.find((n) => n.q.encounter === site.storyEncounter);
    const engaged = current && site.mobs.some((m) => m.alive && m.state === 'chase');
    const pick = engaged ? current : needs.find((n) => n.p.alive && n.d < NEAR_R) ?? current ?? needs.find((n) => n.d < STAGE_R);
    if (!pick) continue;
    if (site && site.storyEncounter !== pick.q.encounter) { site.mobs.forEach((m) => strike(S, m)); S.staged.splice(S.staged.indexOf(site), 1); site = null; }
    if (!site) {
      site = { ...road, road, company, storyEncounter: pick.q.encounter, label: pick.q.title, mobs: [], needers: new Set() };
      S.staged.push(site);
    }
    kept.add(site);
    const same = needs.filter((n) => n.q.encounter === site.storyEncounter);
    site.needers = new Set(same.map((n) => n.p.id));
    for (const m of site.mobs) for (const id of m.threat.keys()) { const e = S.ents.get(id); if (!e || !inScope(site, e)) m.threat.delete(id); }
    for (let member = 0; member < pick.q.goal; member++) {
      const wanted = same.some((n) => lacks(n.q, member));
      const m = site.mobs.find((o) => o.storyMember === member && (o.alive || o.respawnMs > 0));
      if (wanted && !m) {
        const fields = { scope: site, respawnMs: RESPAWN_MS };
        site.mobs.push(pick.q.site ? returnMob(S, site, pick.q, member, fields, pick.p.lvl) : openingMob(S, site, member, fields));
      } else if (!wanted && m) strike(S, m);
    }
    site.mobs = site.mobs.filter((m) => m.alive || m.respawnMs > 0);
  }
  for (const site of S.staged) if (!kept.has(site)) site.mobs.forEach((m) => strike(S, m));
  S.staged = S.staged.filter((s) => kept.has(s));
}
