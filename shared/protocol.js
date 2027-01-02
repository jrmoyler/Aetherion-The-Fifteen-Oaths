// Wire protocol shared by server/, shared/sim/ and game/src/net/.
// Transport: JSON text frames over WebSocket (path /ws). The same message objects flow
// through the in-browser LocalServer (offline mode) without serialization.
//
// CLIENT -> SERVER
//   { t:'hello', name, oath, cls, token?, world?, host? }   join; token resumes a persisted character. world = join code of a
//                                                    hosted world, host:true founds one, neither = the open world
//   { t:'peek', world?, token? }                     before hello: can I enter this world / host one? -> 'peek' or 'error'
//   { t:'move', x, y, z, ry, anim, seq }             client-predicted movement, ~12 Hz
//   { t:'cast', slot, target?, aim?:{x,y,z}, dir?:{x,z} }   slot 0..5 of hotbarFor(oath, cls)
//   { t:'target', id|null }                          select target
//   { t:'chat', text, channel?:'say'|'world'|'oath' }
//   { t:'interact', id }                             NPC / shrine / loot
//   { t:'district', n, op, quote? }                   1..32, visit/keep/share/return/trace/join/buy/deliver/work/start/quit
//                                                     buy requires the displayed quote in gold. The server checks
//                                                     distance, availability and price. Ledger sent in you.districts.
//                                                     start/quit carry no checkpoint, height, time or payout. A live
//                                                     you.districts.trial has n, index, startedAt and enteredAt (server ms).
//                                                     visits[n].runs and .best (ms) survive a cold reconnect.
//                                                     .last (ms) is the latest result until another start or cold reload.
//   { t:'travel', shrine }                           fast-travel to a discovered shrine (oath id)
//   { t:'respawn', at?:'shrine' }                   'shrine' when a stuck hero who could wake beside the fight would rather not
//   { t:'ping', c }                                  c = client time ms
//
// SERVER -> CLIENT
//   { t:'welcome', id, token, tick, serverTime, you:PlayerState, world:{seed, timeOfDay} }
//   { t:'snap', time, timeOfDay, ents:EntityState[], gone:string[] }   ~10 Hz, interest-managed
//   { t:'ev', e:GameEvent }                          discrete gameplay events (see below)
//   { t:'you', you:PlayerState }                     private stats (xp, inventory, cooldowns, quests)
//   { t:'pong', c, s }
//   { t:'error', msg, code? }                        code when a hello/peek is refused: bad-code | world-full | server-busy | slow-down
//   { t:'peek', name?, code?, players?, cap }
//   { t:'world', code, name, cap, players:[{id,name,oath,cls,lvl,away}] }   who is here; also in welcome.world.room
//
// EntityState (compact, every snapshot for entities in interest radius):
//   { id, k:'p'|'m'|'n', name, oath, cls, model, lvl, x, y, z, ry, anim, hp, mhp, tgt?, fx? }
//   k: p = player, m = mob, n = npc. model = asset id (see game/src/actors/README). fx = active status ids.
//
// GameEvent.type values:
//   'cast'   {src, ability, slot, aim:{x,y,z}, dir:{x,z}, target?, castTime}
//   'hit'    {src, dst, ability, amount, crit, element, x, y, z}
//   'heal'   {src, dst, amount}
//   'status' {dst, status, dur}
//   'death'  {id, killer}
//   'xp'     {id, amount, total, next}
//   'level'  {id, level}
//   'loot'   {id, items:[{id,name,rarity,qty}]}
//   'quest'  {id, quest:{id,title,text,progress,goal,done}}
//   'chat'   {from, name, text, channel}
//   'system' {text}
//   'label' {id, oath, label, name, tone, was, why} a town gives, changes or lifts a name; 'warden' {id, oath, warn, text} a warden speaks to you
//   'discover' {id, shrine}
//   'teleport' {id, x, y, z, ry}                    authoritative reposition (respawn, travel, correction)
//   'npc'    {id, npc, name, role, text, options:[{id,label}]}   NPC dialogue for the interacting player
//
// ---------------------------------------------------------------------------------------------
// ADDITIONS (server agent; all backwards compatible - existing fields keep their meaning)
//
// Framing: a server frame is either one message object or a JSON ARRAY of message objects
// (messages produced in the same tick window are batched). game/src/net unpacks both.
//
// Snapshot deltas (wire only; game/src/net re-hydrates so `net:snap` always carries full
// EntityState objects for every entity in the interest radius):
//   - an entry WITH `k` is a full EntityState (entity new to this client): replace.
//   - an entry WITHOUT `k` is a delta {id, ...changed fields}: merge into the known entity.
//   - entities that did not change since the last snapshot are omitted entirely.
//   - entities that left the interest radius / despawned are listed in `gone`.
// EntityState extra fields: role (mob role 'common'|'veteran'|'elite'|'boss'|'pet', or NPC role),
//   el (mob element), own (owner player id for summoned pets, k:'m'), scale (model scale for bosses).
//   fx = active status ids (see shared/sim/data.js STATUSES: burn chill shock soak root stagger poison
//   bleed weaken expose sunder shield haste empower regen slow gravity freeze invuln ...).
//
// CLIENT -> SERVER additions
//   { t:'dialog', npc, option }                      choose an NPC dialogue option (ids from the 'npc' event);
//                                                    { t:'interact', id:npcId, option } is accepted as the same thing
//   { t:'equip', item } / { t:'unequip', slot } / { t:'use', item } / { t:'drop', item }   inventory (item = item id)
//   hello may carry `spawn:{x,z}` (honoured only by the offline LocalServer, for ?spawn=x,z) and `v` (protocol version).
//   chat text starting with '/' is a command: /who /where /stuck /events
//
// SERVER -> CLIENT additions
//   welcome.world also has: daySeconds, protocol, tickHz, snapHz, interest, events:[{kind,region,until,text}],
//     sanctuaries:[{oathId, center:[x,z], y, shrine:{x,y,z}, spawn:{x,y,z,ry}, npcs:[{role,id,x,y,z,ry}]}],
//     lairs:[{oath, boss, x,y,z, level}], storySites:[{kind,x,z}] in local Story.
//   welcome.resumed = true when a token resumed a live character (reconnect within the grace window).
//   'you' may be PARTIAL (`partial:true`): inventory/equipment and quests/discovered are omitted when unchanged;
//     game/src/net merges partial updates so `net:you` always carries the full PlayerState.
//   PlayerState: {id, name, oath, cls, lvl, xp, next, gold, hp, mhp, mp, mmp, alive, x,y,z,ry,
//     stats:{power, armor, crit, haste, speed}, cooldowns:[6 x server-ms ready time | 0], gcd, casting:{slot,until}|null,
//     inventory:[Item], equipment:{slot: Item}, quests:[Quest], discovered:[oathId], combat:bool, fx:[status]}
//   Quest: {id, title, text, progress, goal, done, kind, waypoint:{x,z,label}|null}.
//     Local campaign quest snapshots include campaignStep, wardDecision, actOneComplete and campaignComplete on PlayerState.
//     Story also sends chapter, objective, storyStep, storyTotal. The waypoint can carry a sanctuary
//     approach {origin, inner, gate} (each {x,z}), a matching arrival route, and returning:true when entering via the approach gate.
//   Item: {id, kind:'gear'|'consumable'|'material', name, rarity:'common'|'uncommon'|'rare'|'epic'|'legendary', qty,
//     value, slot?:'weapon'|'head'|'chest'|'hands'|'legs'|'feet'|'trinket', lvl?, oath?, stats?:{power,armor,hp,mp,crit,haste}, key?}
//
// GameEvent additions / extra fields
//   'cast'   + element, shape, radius, speed (projectile/line travel m/s), release:true (end of a cast-time cast),
//            telegraph:true (mob/world AoE warning; resolve after castTime at aim with radius), phase (boss phase change).
//            Mob/world ability ids: mob/claw mob/bolt mob/slam mob/nova mob/roar mob/phase pet/strike world/meteor item/<key>.
//            src is null for world hazards.
//   'hit'    + rx (element reaction name, e.g. 'Overload'), absorbed (shield), dot:true (status tick), ward:true (armoured front, link or boss ward took most of it)
//   'loot'   + gold, src (killed mob id)
//   'teleport' + reason: 'speed'|'teleport'|'bounds'|'height' (movement correction) |'respawn'|'travel'|'stuck'
//   'interrupt' {id, slot, reason}                   a cast-time cast was cancelled (moved, stunned, travel)
//   'fail'   {id, slot, reason}                       private: cast rejected ('cooldown'|'gcd'|'mana'|'range'|'stunned'|'casting'|'dead')
//   'world'  {kind:'storm'|'meteors'|'worldboss'|'surge', region, state:'start'|'end', until?, x?, z?, text?, success?}
//   'chat'   + oath (sender's Oath)
//
// ---------------------------------------------------------------------------------------------
// SOCIAL: parties, duels, PvP flag + war zones, honor, trading (additive; PROTOCOL_VERSION unchanged -
// old clients ignore the new fields/events). Server-authoritative: every request is schema-checked
// (server/lib/validate.js) AND re-validated in shared/sim/social.js (also offline). Social requests
// share a per-player token bucket (8 burst, 2/s) on top of the connection rate limit.
//
// CLIENT -> SERVER
//   { t:'party', op:'invite'|'accept'|'decline'|'leave'|'kick'|'lead'|'disband', target?, from? }
//        target = entity id or player name (invite/kick/lead); from = inviter id (accept/decline; omit = newest)
//   { t:'duel',  op:'challenge'|'accept'|'decline'|'forfeit', target?, from? }
//   { t:'trade', op:'request'|'accept'|'decline'|'offer'|'lock'|'unlock'|'confirm'|'cancel', target?, from?,
//        items?:[itemId x <=6], gold?:int }    offer replaces your whole offer (whole stacks); any offer change unlocks BOTH sides
//   { t:'pvp', on:bool }                       raise/lower the PvP banner (10 s toggle cooldown; can't lower during PvP combat)
//   chat channel 'party' (members) and 'whisper' (+ to: id|name). Chat commands: /invite /leave /kick /lead /disband
//        /duel /forfeit /trade /pvp [on|off] /p <text> /w|/tell <name> <text>
//
// EntityState additions (players only; deltas as usual, null/0 when cleared):
//   pvp: 0|1|2   effective PvP state (1 = flagged, 2 = inside a war zone; always 0 inside a sanctuary)
//   party: id|null   duel: id|null
// PlayerState additions: pvp (flag), pvpEff, pvpCd (server ms when the flag may change), pvpCombat, honor, pvpKills,
//   party, duel, trade, war (war zone id|null)
// welcome.world additions: warZones:[{id, name, between:[oathA, oathB], x, z, r}],
//   social:{partyMax, tradeMaxItems, tradeRange, duelRing, pvpDamageMul, pvpToggleCdMs, safeRadius}
//
// GameEvent additions (private unless noted)
//   'invite'  {kind:'party'|'duel'|'trade', from, name, lvl, oath, until, state:'open'}   (30 s timeout)
//             {kind, from, state:'closed', reason?:'expired'|'logout'}               remove the prompt
//   'party'   {id, party:{id, leader, members:[{id,name,oath,cls,lvl,hp,mhp,mp,mmp,alive,x,z,pvp,tgt}]}|null}
//             sent on every change and at 2 Hz while values change: members are shown on the maps regardless of interest
//   'duel'    {id, a, b, an, bn, x, z, r, state:'countdown', at}  (fight starts at server time `at`, 3 s)
//             {..., state:'fight'} | {..., state:'end', winner?, loser?, reason:'defeat'|'fled'|'forfeit'|'death'|'logout'|'timeout'|'cancelled'}
//             to both duellists and spectators within 120 m. Duels end at 1 HP (no death); leaving the ring (r) forfeits.
//   'pvp'     {id, on, cd}
//   'warzone' {id, zone:{id,name,x,z,r}|null}            entered / left a contested border (everyone auto-flagged)
//   'honor'   {id, victim, name, honor, total, kills}     PvP kill credit (0 honor for repeat kills within 10 min / far lower level)
//   'trade'   {id, state:'open'|'update', with, name, ver, you:{items:[Item],gold,locked,confirmed}, them:{...}}
//             {id, state:'done', gave:[item], got:[item], goldGave, goldGot} | {id, state:'cancelled', reason, by?}
//             reasons: cancelled distance(>12 m) combat death logout invalid(re-validation failed at commit) full duel
//
// RULES (shared/sim/social.js + combat.js): party max 5; XP, personal loot rolls and quest kill credit are shared by party
// members alive within 110 m of the kill (XP split by recipient count with the group bonus). Players can damage each other only
// when (a) duelling each other after the countdown, or (b) both are effectively flagged (flag or war zone), neither is inside a
// sanctuary's 150 m safe radius, and they are not in the same party (pets follow their owner). PvP damage x0.6; stun/root/slow
// from players diminish x1, x0.5, x0.25 then immune (15 s window). PvP death: normal shrine respawn, no item loss.
//
// ---------------------------------------------------------------------------------------------
// LOADOUT, ITEMS AND THE OPEN WORLD (additive; old clients ignore them). Each is schema-checked in
// server/lib/validate.js and re-validated by the system that owns it in shared/sim/.
//
// CLIENT -> SERVER
//   { t:'loadout', ids:[abilityId x5] }             set technique slots 1..5 at once (slot 0 is the basic attack)
//   { t:'loadout', slot:1..5, ability }             set one slot
//   { t:'equip', item } { t:'unequip', slot } { t:'use', item } { t:'drop', item }   bag and gear; use = drink a consumable
//   { t:'covenant', op, id?, oath? }                shared/sim/covenant.js: op 'learn'|'forget' (id = ability), 'accord'|'atone' (oath), ...
//   { t:'wilds', op:'gather', id } | { op:'craft', kind, n } | { op:'eat', kind }      shared/sim/wilds.js
//   { t:'camp', op:'place', kind, x, z, ry } | { op:'upgrade'|'dismantle'|'rest', id, kind? } | { op:'store'|'take', kind, n }   shared/sim/camp.js
//   { t:'saga', op:'accept'|'track', id } | { op:'choose', id, option }                shared/sim/saga.js
//   { t:'ladder', op:'seen' | 'watch', id? } | { op:'familiar', option:'home'|'walk'|'shape', oath? }   shared/sim/ladder.js
//   { t:'beasts', op:'mount', kind } | { op:'shape', kind|null } | { op:'tend', id }   shared/sim/beasts.js: what answers { t:'mount' }, and work on worn ground
//   { t:'records', op:'board' }                     ask for this world's standings -> 'records' event
//   { t:'records', op:'difficulty', value:'story'|'standard'|'veteran' }   refused in combat (a 'system' line says so)
//   { t:'rescue', op:'accept'|'decline', key } | { op:'help', on }   shared/sim/rescue.js: answer the one offer that stands open; turn help on or off
//   { t:'finisher', target }   execute a creature whose stance is broken, at blade's reach (shared/sim/prowess.js)
//   covenant, wilds, camp, saga and ladder share one shape: { op, id?, kind?, oath?, option?, x?, z?, ry?, n? }.
//   Menu messages - loadout, equip, unequip, use, mastery, covenant, wilds, camp, saga, records, rescue, ladder - are answered while the
//   offline world is paused, without advancing time (game/src/net/menuMessages.js). Everything else waits for the world.
//
// SERVER -> CLIENT
//   PlayerState additions, one key per plug-in system (shared/sim/systems.js), sent when changed:
//     covenant, wilds, camp, saga, records, ladder. An old save has none of them and loads with each system's empty state.
//   PlayerState.records { diff, rifts:{[tier]:{ms,n,noHit}}, bosses:{[key]:{name,ms,n,noHit,rank?}},
//                         streaks:{life,seal,hunt:{cur,best}}, ach:{[id]:serverMs}, prog:{dodges,reactions[],classes[],shrines} }
//     boss key = creature id, 'herald:<oath>' for a world-event Herald, or 'warden:<creature id>' for a rift's last foe. ms = best time; noHit = done once untouched.
//   PlayerState.rescue { help, offer:{key, title, text, cost}|null, aid:[{key, kind:'ward'|'time', name}] }   help for a stuck hero
//   welcome.world.events: [{id, kind, region, until, x, z, mob, text}]   world events already running (same fields as 'world' below)
//   GameEvents:
//   'opening'  {src, dst}                           near src: player dst out-stepped src's strike and may counter (1.6 s)
//   'rest'     {id, camp, night}                    near the camp: player id slept there; night = it passed the night
//   'gather'   {id, node, obj, sub, oath}           near the node: player id harvested it
//   'world'    {kind:'storm'|'meteors'|'surge'|'worldboss', region, state:'start', id, until, x, z, mob, text}   global
//              a surge also carries phase:'forecast'|'ready'|'response', name, done:[n,n,n] and sends state:'phase' when they change
//              {kind, region, state:'end', id, success, until}                                                global; until = a surge's rebuilding
//   'road'     {op:'close'|'open', key:'oath-AA:oath-BB', from, until}   a covenant road closed to carts (shared/trade.js); global
//   welcome.world.closed: [{key, from, until}]      roads closed now or lately, so every client puts the carts in the same place
//   {t:'interact', id:'coach-<line>'} board or leave a public car; PlayerState.coach {line|null}: shared/sim/coach.js
//   {t:'interact', id:'car-<flow>-<cart>', option?} a cart met on the road; PlayerState.goods and PlayerState.regional: shared/sim/trade.js, regional.js
//              until = server ms when it ends; x,z = where to go (a Herald's place when it started; mob = its entity id,
//              so a client that can see it draws it where it walks); text = what a surge is made of
//   'record'   {kind:'rift', key:tier, ms, prev, best, noHit, n}        private: a rift sealed; best = a new personal best
//              {kind:'boss', key, name, ms, prev, best, noHit, n,       private: a boss felled, timed from the first blow;
//               rank?:'D'..'S', prevRank?, gold?, xp?, shards?}         rank = the style grade, the rest = what it paid;
//               shards only when the grade is a new best for that foe
//              {kind:'streak', key:'life', n, best:true, shards?}       private: 10/25/50/100/250 foes without falling
//              {kind:'achievement', key, name, shards}                  private: a feat earned (shared/sim/records.js ACHIEVEMENTS)
//              a boss felled under a ward carries helped:true and best:false, and changes no record
//   'rescue'   {op:'hint', key, text} | {op:'aid', key, kind, name} | {op:'won', key, text, n, gold, shards, helped}   private (shared/sim/rescue.js)
//   'death'    gains wake:[x,z] and again:true when a hero stuck on that fight will wake beside it, whole
//   'records'  {board:[{id, name, oath, lvl, me, top, topMs, rifts:{[tier]:ms}, bosses, flawless, ach, streak}]}   private, answers op 'board'
//   'riftClear' gains record:{ms, prev, best, noHit, streak}             the same result, on the reward card
//
// ---------------------------------------------------------------------------------------------
// RIFTS & MASTERY: the repeatable loop (shared/sim/rifts.js, shared/sim/mastery.js). Additive; old clients ignore it.
// Fracture Rifts open near players in the wilds (one ~6 s after the story's opening fight - campaign step 4 - then
// every 90-150 s while outside a sanctuary; <= 2 per region, <= 24 world-wide). Stepping within 9 m starts it: 3 waves of
// the region's creatures (the last led by a "Rift Warden" elite) under a 150 s limit; participants are players inside
// the 48 m arena. Tier = 1 + floor((level-1)/3), max 10. Clear: XP, gold, 1-2 gear items (uncommon..legendary by tier) and
// Weave Shards; fail (timeout / every participant dead / nobody in the arena for 8 s): +1 shard and a little XP.
// Only kills clear a wave: a wave creature that leash-resets is replaced.
//
// CLIENT -> SERVER
//   { t:'mastery', op:'buy', perk }     buy the next rank of a perk (validated: unknown/max/locked/shards)
//   { t:'mastery', op:'get' }           re-send the 'mastery' event
//   Per-player token bucket: 4 burst, 2/s. Answered while the offline world is paused (like loadout/equip).
//   Offline-only chat command /rift opens a rift next to you (QA).
//
// SERVER -> CLIENT
//   welcome.world.rifts: [RiftState]   RiftState {id, x, y, z, tier, oath, expiresAt, active, wave, waves, timeLimit, deadline}
//     (expiresAt/deadline are server ms like cooldowns; deadline 0 while open)
//     from = the neighbouring realm it opened on, when not the ground's own: its creatures and gear are from there
//   PlayerState.mastery {shards, perks:{[perkId]: rank}}, PlayerState.riftClears (sent when changed)
//   GameEvents:
//   'riftOpen'     {id, x, y, z, tier, oath, expiresAt, from?}                       global
//   'riftStart'    {id, waves, timeLimit, deadline, tier, x, z}                  global
//   'riftWave'     {id, wave, waves, count}                                      near the rift (interest radius)
//   'riftProgress' {id, wave, left, total}                                       near the rift: a wave creature died
//   'riftClear'    {id, tier, xp, shards, gold, first, items:[{id,name,rarity,slot}]}   private, each participant
//   'riftFail'     {id, reason:'timeout'|'defeat'|'fled', xp, shards}            private, each participant
//   'riftClose'    {id, reason:'clear'|'fail'|'expired'}                         global: remove the marker
//   'mastery'      {id, shards, perks, result?:{ok, perk, rank?, cost?, reason?:'unknown'|'max'|'locked'|'shards'}}
//                  private: on join/resume, after every purchase attempt, and whenever shards change
// ultimates (shared/sim/ultimates.js, definitions in shared/ultimates.js):
//   client -> server  {t:'ult', aim?, dir?, target?}   fire the Oath Ultimate, or the second press of one that takes input
//                     {t:'ult', op:'steer', aim}        aim update for a steered one (at most ~10 a second)
//   you.ult           {id, unlocked, charge, max, active, level}
//   'ult'          {op:'start', src, id, x, z, dx, dz, target, windup, duration} | {op:'stage', src, id, stage, ...}
//                  | {op:'end', src, id, cancelled?} | private {op:'fail', reason} and {op:'ready', id}
// Perks (shared/sim/mastery.js PERKS; tiers unlock at 0 / 5 / 12 ranks bought; cost per rank 2,4,6,9,13 + 2 per tier above 1):
//   vigor +4% max HP, edge +4% damage, bulwark +6% armor (tier 1, 5 ranks); focus -3% cooldowns, sight +2% crit (5 ranks),
//   binder +15% shards (3) (tier 2); hunger heal 3% max HP on kill (3), riftborn +5% damage & HP (2) (tier 3).
//   One choice per tier (a pair, one held at a time, change free): answer | slipstream, threefold | clean, spoken | unbroken.

// creature-sim (shared/sim/moves.js, bosses.js, mobs.js). Everything hostile does is a move; each emits one `cast` event per
// painted instance, `wind` seconds before it lands:
//   'cast'      {src, ability:'mob/<as>', move, as, label (display name), wind, castTime (= wind), slot:-1, target, aim:{x,y,z}, dir:{x,z}, element,
//                strike?:{x,z,reach,halfAngle}            one target in a frontal arc (basic attacks)
//                telegraph?:true, shape:'zone'|'ring'|'cone'|'line', radius (line: its length),
//                inner? (ring: safe inside), angle? (cone half-angle, rad), length?, width? (line),
//                h?:'low'|'tall'  low reaches 0.6 m (jump it), tall any height; otherwise 2.5 m
//                linger? seconds the ground stays dangerous, follow? id the mark follows until `locked`, locked?:true,
//                breakable? share of max health that breaks the cast, i?, n? instance i of n in a sequence}
//               `as` is one of claw bite bolt slam nova roar charge dive breath sweep summon burrow phase.
//               Moves with no shape (move 'intro', 'vent', 'image-burst', '<obj>-bloom') carry wind 0 or their own wind and no telegraph.
//   'interrupt' {id, slot:-1, reason:'stunned'|'broken'|'cleared'|'reset'|'cancelled', move}   drop that creature's telegraphs
//   'opening'   {src, dst}                       a missed committed move: dst may counter src
//   'hit'       adds kb?:{x,z,up} (metres) on heavy strikes against players: the client applies the shove
//   'boss'      {op:'intro'|'phase'|'enrage'|'down'|'break'|'reset'|'shield', id, name, title, phase, phases,
//                text? (intro beat, phase name), marks? (health fractions where each later phase starts, on intro), enrageIn? (seconds, on intro when an enrage is scheduled), sec?, why?:'broken'|'cleared'|'clean'|'grounded'|'poise' (break), on? (shield), ms? (down)}
//   'poise'     {id, v, op?:'broken'|'closed', sec?, why?, reach?}   stagger meter of an elite or scripted creature, 0-100. broken = a
//               finisher is open for sec to a hero within reach metres of its centre; closed = it ran out, was taken, or the creature left the fight
//   'finisher'  {op:'start', src, dst, wind, x, z}   near src: lands wind seconds later as a 'hit' with ability 'finisher'
//               {op:'fail', reason}   private: dead|mounted|stunned|casting|target|closed|range
//   'style'     {v, rank, why?}       private: the hero's style meter, 0-100, D to S
//   'hit'       adds heavy?:true on every fourth basic strike in a row
//   'affix'     {id, afx:'linked'|'frenzied', link?}   an affix changed state
//   'fall'      {id}                              a flier knocked out of the sky hit the ground
// Public state of a creature adds: air (true while more than 2.5 m up; also sent in deltas), sc (scale multiplier on top of the
// creature's own), afx:[affix ids], prop ('wardstone'|'pod'|'sac'|'anchor'|'sentry': draw the prop, not the creature),
// shielded (a boss ward is up), and for pets ab (the summoning ability). y is real altitude for fliers and hoverers.
export const CREATURE_EVENTS = ['boss', 'affix', 'fall', 'opening'];
export const MOVE_FAMILIES = ['claw', 'bite', 'bolt', 'slam', 'nova', 'roar', 'charge', 'dive', 'breath', 'sweep', 'summon', 'burrow', 'phase'];

export const PROTOCOL_VERSION = 1;
export const TICK_HZ = 20;
export const SNAP_HZ = 10;
export const MOVE_HZ = 12;
export const INTEREST_RADIUS = 220;
export const DEFAULT_PORT = 8787;

export const ANIMS = ['idle', 'walk', 'run', 'sprint', 'jump', 'fall', 'dodge', 'attack', 'cast', 'hit', 'dead', 'swim', 'emote', 'glide', 'ride']; // motion: glide, ride

// ---------- THE WAR GROUNDS (shared/sim/wars.js; grounds and rules shared/wars.js)
//   client -> server  {t:'war', op:'join', id:ground, n:side, pledge?:0..6 loads, practice?}  sign up, or step into a running match
//                     {t:'war', op:'ready'|'leave'|'look'}   {t:'war', op:'aim', option:'gate'|'wall'}
//                     {t:'interact', id}                     engine, gate, wall, cart, store, post
//   you.wars          {grounds:[{id, phase, until, rest, practice, seats, lease}], match|null, won, fought, full, open}
//   player snapshots  mw: '' | side number, with '+' while carrying a load
//   ev 'war'          op: 'phase' 'act' 'shot' 'land' 'hit' 'breach' 'engine' 'taking' 'take' 'load' 'wave' 'overtime' 'end'
// Social (see "SOCIAL" above). Authoritative values live in shared/sim/social.js; welcome.world.social mirrors them.
export const SOCIAL_MESSAGES = ['party', 'duel', 'trade', 'pvp'];
export const SOCIAL_EVENTS = ['invite', 'party', 'duel', 'pvp', 'warzone', 'honor', 'trade'];
export const RIFT_EVENTS = ['riftOpen', 'riftStart', 'riftWave', 'riftProgress', 'riftClear', 'riftFail', 'riftClose', 'mastery'];
export const CHAT_CHANNELS = ['say', 'world', 'oath', 'party', 'whisper'];
