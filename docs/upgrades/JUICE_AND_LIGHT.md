# Juice and light: three sets of cards, put into the game

1 January 2027. The cards: twelve on game feel, nineteen on making a picture look real. Much was already here, so each was
first held against what the game did; the column "Before" says what that was.

## Feel

| Card | Before | Now |
| --- | --- | --- |
| Hit stop | 50 to 130 ms, but tiers close together | 50 / 80 / 110 ms, a kill 120; none for burns and scratches; your own walking is never held (`combat/juice-logic.js`) |
| Every hit explodes, impact particles | Glow points at the victim's middle, on some hits | Lit slivers from the contact point along the blow: 8 or 9 light, 18 heavy, 34 to 40 finisher, gone in .4 s (`three/juice-death.js`), with a warm light, a camera push of .1 to .26 m and, on heavy blows, a softer background |
| Screen shake | Some ran over a second | All gone within .5 s, scaled by size and distance, under the slider |
| Knockback | Only through stagger | .2 to 1.6 m by share of health, after the freeze; bosses, rooted bodies and marked casts stand (`shared/sim/combat-knock.js`) |
| Anticipation | .35 s and up | Unchanged; a test now walks every table (`server/test/blows.test.js`) |
| Coyote time | .12 s | Unchanged, now tested |
| Input buffering | Attack held .25 s; jumps pressed in a stagger were lost | .15 s and .14 s, and a press in a stagger counts |
| Squash and stretch | None for movement | Constant volume, feet planted, a spring for the recovery (`three/squash.js`) |
| Landings, stops, stumbles | None | Hard landing, run to stop, two stumbles, visual only (`three/anim-beats.js`) |
| Smooth camera | Modest lead, no dead zone | .24 m dead zone, 1.15 m lead, and a cap so that the hero never leaves the picture |
| Layered sound | Layered, but 2 % pitch and no dip | One 5 % draw a blow shared by its layers; music dips 6 dB on big hits; missing layers filled |
| Damage numbers | 1.15 s and more, gold crits | .6 s, merged within .2 s, big red crits; what you take is pale on a dark torn tag |
| Juicy buttons | Different per sheet | One system for mouse, touch, keys: .92, 1.05, 1 in .15 s, one click (`ui/press.js`) |
| Interface as an object | Gradients and round cards | Slate and oak boards, iron corners, struck metal plates, paper tickets, lit by the scene (`ui/objects.js`, `objects.css`) |
| Let someone comment | Nobody | Tarin Esh, the courier, walks behind you: 14 events of 10 lines, none again within five minutes (`ui/companion-*.js`; Settings can quieten him) |

## Picture

| Card | Before | Now |
| --- | --- | --- |
| Volumetric light | Shafts on high and ultra | The same, with dust lit only where the sun reaches (`three/airMotes.js`) |
| Depth of field | None | Far side only, never the hero; stronger in talks and at a vista; slider, high and ultra (`three/depthOfField.js`) |
| Fog distance | One colour | Bluer, then lighter with distance, warm towards the sun (`three/aerial.js`) |
| Warm against cold | Mild | Colder moon, flickering fires that reach further, lit windows seen from afar |
| Nothing is clean | Clean buildings, tools and boots | One weathering layer: streaks, rust, moss, dust, snow, by realm (`three/weathering.js`); mud and snow on moving bodies (`bodySoil.js`) |
| Give metal a sky | A smooth dome | Reflections hold lit land, a treeline and hills |
| Hot things glow | Lava and fire never passed the threshold, which measured luminance | Strong colours count as heat in the dark, and lava lights its banks |
| Show how big it is | Little | Huts, ladders, boats, scaffolds and travellers beside the giants (`landmarkScale*.js`) |
| Footprints | None | 75 s in snow, sand and mud, for everybody that walks; weather fills them (`three/ground/prints.js`) |
| Ground pattern | One baked ripple | Wind ripples, snow ridges, cracks, ruts, combed grass; clods behind a runner |
| Darken the corners | Per realm | Stronger at night, indoors, by a hearth |
| Blur the speed | Camera blur | Plus a streak towards the edges with pace, hero masked out |
| Low sun | Long flat noon | Over half the day is low and golden; the simulation's hours are untouched |
| Leaf translucency | Forest only, partly | Every foliage material, brighter against the sun (`flora/leafLight.js`) |
| Two colours | Moods, not pairs | A tested complementary pair for each of the fifteen realms |
| Above the clouds | None | A sea of cloud over the high realms, with a white veil on the way through (`three/cloudSea.js`) |
| Something huge in the dark | None | Walker, ray and leviathan, rare, far, timed by world time; the sound comes first (`three/giants.js`) |

## Taken from the three repositories

- **ajian-motion** (MIT): landing, stop and stumble tracks, retargeted. Its character has a separate non-commercial licence and is not used.
- **neko-animator** (MIT): the spring step in `squash.js`.
- **GameDev-AI** (MIT): the order and fan of the impact sparks, as an idea. No code, model or texture.

## Evidence

- Server 584, client 1167, terrain 43 and cinematic 49 pass, none fail. The abilities check, the build and the size check pass.
- In headless Chromium: the gameplay, phone layout and button suites pass; live runs on low, medium and high show no page or shader errors.
- `juice-and-light/`: footprints from the running game; cloud sea, leviathan and low sun from the world stage.
- The live walk found a bug that the unit tests had missed. The terrain's `plaza` weight reaches 270 m from a city, and was read
  as paving, so nobody left prints where players start. `footingAt` in `shared/biome-ground.js` now answers for feet.

## Short of the card, or not judged

- **Anticipation:** a basic attack lands .16 to .3 s after the press. The card asks for under .1 s; the swings need their wind-up.
- **Cards never received:** visual cards 01 and 13 to 17, and Visual Tricks pages 1 to 13.
- Volcanic and industrial ground is stone and keeps no prints.
- Frame rate on a real GPU, tablet or phone, and every sound by ear. All of it was seen on a software renderer, as stills or at about a frame a second.
- The giants were seen in the world stage, not met by chance in play. Dust in the beams is small, and mud building up on a body was not seen live.
