# Sixteen more cards, and the effects pass (2 January 2027)

Sixteen picture cards (five on game systems, three on melee hits, eight on grass and trees) checked against the game, then
filled in where it fell short, plus a pass over every effect. Nothing here is downloaded art or code from another project.
The round before this one: [JUICE_AND_LIGHT.md](JUICE_AND_LIGHT.md).

## Systems

| Card | Before | Now |
|---|---|---|
| Stuck player | Nothing counted failures; heroes woke 430 to 690 m from a boss at 60 % health | `shared/sim/rescue.js`: tries 1 and 2 are left alone; from the third fall one hint, drawn from the blow that felled the hero, and "Try again" 52 to 88 m from the fight, whole; at the fifth one free offer (a ward, 35 % off that foe's blows, or a quarter more time on a ward trial). A helped win sets no record, and the offer says so. No quick return while a companion still holds the fight. Setting: Help when stuck |
| Progression | Levels opened something at 3, 8, 10, 12, 15, 20, 25 and no screen said so | One table, `shared/unlocks.js`, held to the enforcing systems by a test: something at every level from 2 to 8, never more than 3 levels apart after. The road ahead (window), a next line by the experience bar, an unlock card. New: a familiar, camp pieces, the Night Watch, a fourth camp, a place nobody mentions |
| Core loop (a café, read as this game's own) | The next step was not offered when one ended | Spoils name their use, the next camp piece is offered, sittings are summed up in the Menu and Previously. `node server/test/loop.mjs`: bare hands to self-made gear in 6.1 to 8.5 minutes in four realms |
| Economy | Never measured; a heavy player ended 30 days with 1.53 million coins | `node server/economy.mjs` (1.5 s). Gifts that change a town for good (`shared/gifts.js`), new gear past level 15 sells for less. Heavy now ends near 69,000, normal near 26,000, light near 2,300 |
| Daily loop | None | `shared/daily.js`, `ui/daily.js`: one gift in one press, three tasks, an offer, tomorrow. A missed day ends the run, but one in seven is free and the best run is kept. The day turns at 04:00. A setting hides it |

## Hits

| Card | Before | Now |
|---|---|---|
| Hit-stop | 160 ms of everything on a boss kill | Only the two bodies, never over 120 ms, sparks fly on; the struck one shivers along the blow (`juice-react.js`) |
| Hit flash | Materials swapped for each hit | One uniform a body (`hit-flash.js`), warm white, cyan where a shield or armour took it, none on burns |
| Slash arc | A straight ribbon | The blade's measured path as one fitted crescent, 160 degrees for a slash and 18 % past the steel, torn from the tail; knives and fists stay narrow (`fx-trail.js`) |

## Grass, trees, air

| Card | Before | Now |
|---|---|---|
| Terrain colour | Near grass 1.3 to 2.3 times brighter than its soil | Roots take the terrain shader's own colour and slope, then blend to the tip |
| Bending | The player only | A bend map (`ground/bend.js`) fed by every foot, landing and spell hit; down about 1.3 s, up by 6.5 s |
| Root shade | Grey | Cool teal, shared by blades, stems and soil (`ground/shade.js`) |
| Distance | Faded by count | Blades sink to nothing; the far ground carries matching tufts |
| Backlight | Each crown's own shadow hid it | Thin edges glow lime at a low sun, trunks stay dark (`flora/leafLight.js`) |
| Canopy clusters | Small leaves, 18.6 layers of overdraw | Sprays of 5 to 7 big leaves in 4 to 6 masses, 11.8 layers |
| Sway | One layer | Slow lean with height, quick flutter at the tips; grass and trees share one gust (`wind.travel`) |
| Petals | None | 12, 24 or 35 by tier, by realm, none under a roof or in heavy rain (`airPetals.js`) |

## Effects

Every move was drawn on dark, pale and green ground and scored from its pixels (`game/qa/fx-score.mjs`).

| Set | Measured | Weak before | Weak after |
|---|---|---|---|
| Techniques | 607 | 98 | 14 |
| Kit casts | 150 | 1 | 0 |
| Strikes, hits, statuses, reactions, creature attacks | 197 | 84 | 3 |
| Ultimates | 30 | 2 | 1 |

The last two rows use the second version of the score, which draws the real hit and counts how much of the foe is lost to sight; the first two rows still use the first version.

- `fx-volume.js`: smoke, dust, steam and fire with a body, lit by the sun, 9, 7, 3 or 1 steps by tier.
- `fx-status.js`: a solid mark for every status; five drew nothing before.
- Spray is thrown sheets, not puffs. A newer zone of the same caster fades the older one (`zone-overlap.js`). Worn kits are warmed at loading, so a first cast does not hitch.
- `fx-pace.js`, `fx-facts.js`: the picture against the simulation. About 91 spells ran over .3 s late; of 394 checked none is now more than .2 s out.

## Known limits

- No real graphics card or phone was used: frame rate is unmeasured, and the long-run balance numbers come from a model of play.
- The economy holds only if late players give freely to towns. Levels 22 to 30 are still slow.
- Grass trails are faint on medium and nearly lost on low.
- The ward, the extra time and the comeback purse are first guesses.

## Pictures

![The board, the road ahead, a market given to a town, the next line on a phone](sixteen-more/systems.jpg)
![A trail in the grass, the meadow, and trees against a low sun](sixteen-more/grass-and-trees.jpg)
![Slashes of frost, void and earth, and the flash on the struck body](sixteen-more/slashes.jpg)
