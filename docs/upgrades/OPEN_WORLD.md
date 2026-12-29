# Open-world oaths: shared contract

Direction: *Aetherion* is a story-driven open world for one player or a small co-op group, not an MMORPG.
You follow your Oath and master its element. You may learn other elements, and what you learn, what you
destroy and whom you help decide how your own clan and the other fourteen treat you. You hunt, gather,
build camps and foundries, and rest as you travel.

Hard rules (canon, `AETHERION_CANON/07_GAMEPLAY_SYSTEMS`): holding an element is never villainy by itself;
no kill-on-sight in sanctuaries; nothing here may lock a player out of the main story, shrine travel or
respawn; every fall from grace has a way back. Shared code is pure and deterministic given the sim's RNG.

## Plug-in points
`shared/sim/systems.js` lists the hooks. Modules: `covenant`, `wilds`, `camp`, `saga`. A module keeps player
state in `p[id]`, public state in `you[id]` (`sig` must change whenever `view` changes) and saves in `save[id]`.
After changing state set `p.youDirty = true; p.saveDirty = true`. `join` must accept missing or malformed saves.
Bots never reach these hooks. Client messages: `{t:'covenant'|'wilds'|'camp'|'saga', op, id?, kind?, oath?, option?, x?, z?, ry?, n?}`
(whitelisted in `server/lib/validate.js`; option ids in NPC dialogue are at most 32 characters).

`S.deed(p, {kind, oath?, x?, z?, weight?, detail?})` announces a consequential act. `oath` is the affected realm:
| kind | raised by | meaning |
|---|---|---|
| `aid` | wilds, saga | helped the people of a realm |
| `defend` | covenant (from `kill`) | hostile killed near a sanctuary or settlement |
| `restore` | camp, saga | repaired, replanted, cleansed |
| `riftClear` | rifts | rewarded player at a closed tear, with the tear’s `x` and `z` |
| `harm` | covenant (from `cast`), saga | destructive technique in a sanctuary or living ground |
| `overhunt` | wilds | took past a realm's renewable quota |
| `trespass` | camp | built where a clan forbids it without its accord |
| `build` | camp | raised a camp or foundry |
| `story` | saga | a story choice; `detail.delta` = signed standing change |

## Pure shared data (client may import)
- `shared/covenant.js`: `relation(ownOath, otherOath)` -> `'own'|'kin'|'neutral'|'opposed'`; `RANKS`, `rankOf(loyalty)`,
  `standingTier(value)`, `learnRequirements(...)`, `MAX_FOREIGN_SLOTS`.
- `shared/crafting.js`: `MATERIALS`, `RECIPES`, `STRUCTURES`, `NODE_KINDS`, `GAME_ANIMALS`.
- `shared/saga/`: arcs, quests, text.

## Player views
```
you.covenant = { loyalty: 0..100, rank: {id,name,index}, suspicion: 0..100,
  standing: {'oath-01': -100..100, ...}, accords: [oathId],            // accord: clan sanctions both elements
  attune: {oathId: {xp, tier 0..4}}, learned: [abilityId], foreignSlots: n,
  log: [{at, text, oath, delta}] (newest first, <=12) }
you.wilds = { materials: {id: n}, known: [recipeId], quota: {oathId: {taken, limit}}, food: {id, until}|null, skills:{hunting,gathering,crafting} }
you.camp = { camps: [{id, kind, x, z, oath, level, stations:[..], mine}], rested: until|0, storage: {id:n}, nearCamp: id|null }
you.saga = { act, active: [{id, title, realm, arc, book, lvl, kind, who?, at?, step, objective, waypoint:{x,z}|null, progress, need, choice?:{text,options:[{id,label,hint}]}}],
  available: [{id,title,realm,giver,arc,book,lvl}], done: [id], choices: {id: option}, ending: null|id, tracked: id|null }
```
Messages: covenant `learn{id}`, `forget{id}`, `accord{oath}`, `atone{oath}`; wilds `gather{id}`, `craft{kind,n}`, `eat{kind}`;
camp `place{kind,x,z,ry}`, `upgrade{id,kind}`, `rest{id}`, `store{kind,n}`, `take{kind,n}`, `dismantle{id}`;
saga `accept{id}`, `track{id}`, `choose{id,option}`. Failures answer with `S.sysTo(p, text)`; never silent.

## Cross-module API
- covenant exports `standing(p, oath)`, `adjust(S, p, oath, delta, reason)`, `hasAccord(p, oath)`, `foreignTier(p, oath)`.
- wilds exports `count(p, id)`, `give(S, p, id, n)`, `spend(p, {id:n}) -> bool`.
- Built beyond the first contract: `p.respawnAt`/`greet`/`respawnAt` hooks and `S.price()` (see systems.js), `you.covenant.attune[].next`, `you.wilds.edge/xp`, `you.camp.stations`, camp `parts/wake`, events `gather` and `rest`.
- Call these through `import * as covenant from './covenant.js'` and use `covenant.standing?.(…)` so a missing export degrades.

## World objects
Entity kind `k:'o'`: `{id, k:'o', name, x, y, z, ry, pub:{obj:'node'|'carcass'|'camp'|'foundry'|…, sub, oath, stage, owner}}`,
created in `S.ents`/`S.grid` like NPCs, `team: 0`, never targetable by abilities. Change `pub`, then `S.republish(e)`.
Interact with `{t:'interact', id}` or the system message. The client draws them in `game/src/three/openworld.js`
from `net:snap` (`ctx.actors` skips them). Everything must be drawn on all four tiers.

## Campaign and co-op guarantees

- In a shared world, the current party owns its quest encounters. A solo traveller owns their own.
  The encounter key includes the company, quest, step and site. Other companies cannot increase its
  difficulty, target it, receive its combat events or collect its spoils. Public rifts remain public.
- A rift objective listens for a rewarded clear within 150 m of the site. Lifetime totals and ordinary
  kills do not count. Only worlds explicitly running without rifts use the 60-second watch.
  Camp time accrues per player. A party of four does not rest four times faster.
- The Rime standing fork checks its sibling on acceptance and when building offers. Changing standing
  cannot open both branches. Existing journals retain their recorded quests and choices.
- On a step change, set `p.checkpoint` and mark the save dirty. The simulation snapshots the player
  at the end of the tick. Offline menu actions also save while gameplay is paused. The existing
  journal accepts fractional progress and an optional `ease` value from 0 to 12 for retries.
  A missing value means zero. No save migration or reset is required.
- A replaced socket closes with code 4001. The displaced client stops reconnecting. Ordinary drops
  still use backoff. The server retains failed character and world snapshots in memory, retries on
  flush and reports a failed shutdown if it cannot write them. Process loss during a disk outage
  can still lose unflushed changes.

See [Campaign validation](CAMPAIGN_VALIDATION.md) for the three combat routes, repeatable checks
and the limits of the evidence.

## Property, renown and path
- **Deeds:** `wreck` `{text, element, defending, n}`, once per technique, weight up to 5; `mend` `{text, own, beast}`. Raise them through `S.deed` with `x` and `z`; the covenant weighs them first, then renown and path.
- **Property entities** are `k:'o'` with `pub:{obj:'prop', sub, oath, stage:'whole'|'cracked'|'broken'}`. Event `{type:'prop', op:'hit'|'break'|'mend', id, sub, oath, src, el, stage, x, z}`; cracking is `hit` with stage `cracked`, and `src` is null when the town repairs.
- **`you.renown`** = `{name, towns:{[oathId]:{label, name, tone, heat, why, clear, rumour?}}}`. Events `{type:'label', id, oath, label, name, tone, was, why}` and `{type:'warden', id, oath, warn, text}`.
- **`you.path`** = `{calling, rank, aspects, techniques, unlocks}`. Event `{type:'path', id, kind:'calling'|'rank'|'unlock'|'technique', ...}`.
- **Townsfolk** exist on the client only and read `you.renown`, `label` and `prop`.
