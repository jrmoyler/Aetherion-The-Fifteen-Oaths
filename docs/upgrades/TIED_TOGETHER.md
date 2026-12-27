# Tied together (27 Dec 2026)

One pass over the whole game, judged by three written personas: a 14-year-old who plays everything, a 35-year-old with forty minutes a night, and a 67-year-old executive designer. They were simulated reviewers, not people. Each scored the first merge 6/10 and the second 7/10. A third round answered the lists that came with the 7s; it has not been scored.

## What changed

| Area | Before | Now | Where |
|---|---|---|---|
| Heroes | Damage, cost and cooldown set by the key; an Oath's two classes shared 3.5 of 5 techniques | Thirty one-sentence rules, no technique shared inside an Oath | `shared/oath-identity.js`, `shared/sim/identity.js` |
| Ultimates | As low as 0.4x the hero's own `R` on a lone boss | At least 3x; open at level 5 or at the story's lair step; refused with nobody in reach | `shared/ultimates.js`, `shared/sim/ultimates.js` |
| Danger | Chip damage that could not be avoided and did not matter | Marked blows carry the damage; the opening finale has a mark that must be answered | `shared/sim/moves.js`, `bosses.js` |
| Roads | 1.1 to 1.7 km without a fight in the opening | Ambushes, held scout sites, a shrine ride back | `shared/sim/roads.js` |
| Bag and gold | 40/40 and nothing to buy | Junk is salvaged; artisans temper and reforge | `shared/sim/bag.js`, `armory.js` |
| Saves | A damaged save became a new hero, silently | Rolling backup, recovery, warning, export and import | `game/src/net/` |
| Coming back | One hero on the title, a recap that vanished | Every hero listed; a recap that pauses the world | `game/src/ui/` |
| Readable fights | Effects and summons over the hero | Light capped, thinned round hero, foe and warnings | `game/src/three/fight-clarity.js`, `camera.js` |
| First visit | 106 MB installed at once | About 6 MB; the rest arrives during play | `game/vite.config.js` |
| Losing | The finale healed itself when dodging led it away; rifts only ever grew harder | A story boss fought at arm's length keeps its wounds; a lost rift softens the next; the finale is retried from the road beside it | `shared/sim/mobs.js`, `rifts.js`, `index.js` |
| Boss fights on screen | On wide screens the hero sank behind the hotbar, under pop-ups | The hero is framed first at five screen sizes; nothing unrelated appears until the fight ends | `game/src/three/camera.js`, `game/src/ui/` |

## Rules worth keeping

- **Bosses and heroes are balanced together.** After changing either, run `server/test/kits-balance.test.js` and `boss-fights.test.js`. Tune a hero with `power` in `oath-identity.js`, then `npm run mmo:abilities`. `ULT_REPORT=1` prints the ultimate table; `server/test/stakes.mjs` plays whole sessions at three skill levels.
- **A guardian's helpers are capped** (`BROOD` in `mobs.js`). Without it a slow fight filled with spiders.
- **Metal laid flat in a floor** carries `userData.leaf`. The far-detail meshes fold its thin edges into its face and light it black.
- **Being put back for speed earns nothing.** `correct()` must not refill the movement budget, or cheats at 2x and more pay again.
- **Never write over a save that cannot be read.**
- **Straight after installing, only the title works offline.** The world is stored while the player plays, and not at all on metered or data-saver connections.

## Known limits

- Frame rate, sound, real phones and real controllers were not tested; the work was done on a software renderer.
- Balance comes from scripted players. Average ones fell twice in twelve 40-minute sessions, below the goal of once or twice an hour.
- Some worst frames on medium pass the 300-call budget: Oath 09 gate 340, Oath 15 road 326, Oath 03 gate 314, Oath 09 plaza 312. Dusk was not measured again.
- Hounds inside the thickest shadow smoke are still hard to read.
- A modified client can still run at the sprint limit (about 1.7x walking) all the time.
- In four ultimates a large solid can still cover part of the foe: Perigee, Oath 05 ninja, Hammerfall, Railbreaker.
- The title has about 17 KB of gzip left in its budget.
