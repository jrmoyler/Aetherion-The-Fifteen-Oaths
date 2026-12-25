# Campaign validation after PR #41

These are automated simulations and regression tests. No human playthrough, device benchmark
or production network test is included.

## Repeat the combat runs

Run from the repository root with the project's Node version.

```sh
npm run mmo:install
npm --prefix server run test:completion
npm --prefix server run test:completion -- --melee
npm --prefix server run test:completion -- --long
```

Each command starts a fresh Oath 09 character, plays the opening campaign and resumes from its
earned save. The driver sends validated actions at 20 Hz with seed 15015. It walks, travels by
shrine, shops, equips drops, drinks potions, dodges and attacks. The Saga runs with rifts enabled,
no companions and ambient timed events deferred. It reads simulation state to steer and target.
It does not grant levels, insert completed quests, position the player at bosses or issue kills.
It does not exercise renderer collision, camera control or human reaction time.

Each run saves once before `m4-3` and starts three independent copies of that checkpoint. Each
copy confirms a different choice, checks that only its own finale opens, fights that boss, completes
`m4-5`, then reloads and attempts to claim the finale again. The runner checks player hits,
boss death, the saved choice, ending, final act, completed quests and unchanged gold on replay.

| Solo route | Mode | Before decision | Each ending | Deaths before decision | Deaths in finales |
| --- | --- | --- | --- | ---: | ---: |
| Sorcerer | Shared world | 27 quests, level 21 | 30 quests, level 25 | 0 | 0 |
| Ninja | Local | 27 quests, level 21 | 30 quests, level 25 | 0 | 0 |
| Sorcerer, extended | Shared world | 211 quests, level 30 | 214 quests, level 30 | 1 | 0 |

Both short routes reproduced their leg summaries on a second run. The extended run finished all
15 regional arcs and 75 road quests. Its one death came from terrain at level 10. Its three
finales required 5, 8 and 2 potions respectively in the order below.

| Final encounter | Sorcerer hits dealt / received | Ninja hits dealt / received |
| --- | ---: | ---: |
| Restoration | 114 / 48 | 119 / 61 |
| Dominion | 107 / 52 | 117 / 53 |
| Liberation | 102 / 45 | 119 / 47 |

The hit counts come from the two short routes. The extended run recorded the three boss deaths
before the separate hit assertion and Rime guard were added. Separate, pre-equipped solo combat fixtures
finished 16 encounter/class pairs with minimum health ranging from 25% to 56%. These measurements
support solo feasibility for the tested builds. They do not establish difficulty for other builds
or less practiced players. The changes keep the authored solo damage and health curves.

## Focused regression checks

```sh
npm --prefix server test
node --test game/test/offline-pause.test.mjs game/src/three/sagaSeal.test.mjs
node game/test/coop-reconnect.browser.mjs
node --test game/src/three/worldArchitecture.test.mjs
node game/test/open-world.browser.mjs saga
npm --prefix game run build
npm --prefix game run test:release
```

The browser checks use Playwright Chromium. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to use an
existing compatible installation. The rendered journal check uses a level 18 save and starts
near the quartermaster, then reloads the earned journal near the next site. It exercises the
interface separately from the combat runs. Set `AETHERION_DPR=0.5` for software rendering.

- **Quest dependencies.** The graph check covers all 253 definitions, missing links, cycles and
  branch reachability under different conditions. Some choices exclude each other. This is
  graph coverage, not 253 quests played on one character.
- **Reputation.** A fixture starts at zero loyalty, 100 suspicion and −100 foreign standing
  with 50,000 gold. It pays for atonement in person across reloads, checks restored service,
  neutral foreign standing and access to Act II. It measures recovery with funds available.
- **Co-op.** A party and a stranger at one boss site get separate enemies. The pair faces 1.5×
  the solo health. Tests check visibility, targeting, events, progress and timers. The Chromium
  transport test exercises two local worlds, cancelled joins, dropped connections, tab replacement and restart.
  Server tests also cover party recovery after the grace window and world sleep.
- **Saves.** Fixtures exercise legacy and malformed input, fractional progress, retry relief,
  paused menu changes, backing out of a decision, disk failure and recovery. Forced write errors
  in the failure tests are expected. These fixtures are separate from the completion runs.

## Quest marker

The nearby tracked Saga marker uses a Blender relief of the existing app icon, with inferred
depth and back. The original pointer remains at distance, in combat and while the model is
unavailable. The GLB is precached for offline use. Rebuild from the root with
`blender -b -t 2 -P tools/blender/saga_seal.py` (authored with Blender 4.3.2).

## Origins and return journeys

An Oath determines the bearer's home, local emergency, witness, evidence and
regional invitation. The class changes the memory shown in the picker and
how the hero investigates. The ward decision changes who receives help and
what the hero hears on returning. Daybreak keeps its shrine rite. After the
final audience, the player can take the next available home quest or continue
the common campaign. The three continental endings are still shared.

The server reconstructs the journal from the saved Oath and decision.
A saved shrine objective stays at the shrine. An active hunt reacquires a
camp in the current world. A full pack pays the existing gear conversion in
gold, and the reward message includes that payment.

```sh
npm --prefix server test
node tools/qa/campaign-traversal.mjs --run --low
node tools/qa/campaign-traversal.mjs --run
node game/test/oath-stage.browser.mjs
```

The server suite includes the 60 combinations of 15 Oaths, two classes and
two decisions. The two separate movement runs each cover 420 legs through
city collision and terrain. They do not run AI, combat, tree streaming or
rendering. Character selection exercises two Oaths, both classes, rotation
and stance at 1440 × 900, 390 × 844 and 320 × 568.

## Movement and combat visibility

```sh
node --test game/src/three/cameraTravel.test.mjs game/src/three/postprocessing.test.mjs game/test/mobile-models.test.mjs
node --test game/src/three/fx-visibility.test.js game/src/combat/combat-route.test.mjs
node game/test/foreground.browser.mjs
node game/test/touch-gameplay.browser.mjs
node game/test/spell-visibility.browser.mjs
npm --prefix game run build
npm --prefix game run test:release
node game/test/field-visibility.browser.mjs
node game/test/field-visibility.browser.mjs --webkit
```

- The camera regression exercises 36,000 sprint frames across 15 cities.
  The foreground fixture tests a selected group of decorative materials.
- The server checks damage, statuses and summons for 607 techniques in both
  classes and all five selectable slots. The client projects the moving
  geometry at low and high quality. The gallery compares each original effect
  with a clean 160 × 100 stage and requires 20 changed pixels in a sampled
  frame. To limit peak memory, pass a batch of ability IDs as arguments.
  These are separate automated checks. A visible pixel count cannot tell us
  whether a player can read a particular attack in a crowded fight.
- The production field test boots a fresh offline hero. It checks six painted
  controls, sprints, casts the first technique and basic attack, waits for
  simulation confirmation and compares the draw with the moving traces
  hidden at the same pose. It checks the composited page during movement,
  forces a WebGL loss where supported, checks pause and recovery, and checks
  the page again. The WebKit case uses the iPhone profile with a pointer drag
  on the stick and touch taps. The Chromium case uses a keyboard. Set
  `AETHERION_EVIDENCE` to a writable filename prefix to retain captures.
  Software runs use `AETHERION_DPR=0.5`. No frame-rate claim follows.

### Physical Apple device check still needed

After deployment, accept **Restart & update** on an installed copy. Keep the
existing save. Run diagonally through the plaza and out across the city gate
while turning, then rotate the device, open and close the map, background
and resume the app. Check that the hero, world, HUD and action icons stay
visible. Try a moving basic, a stationary ultimate and an interrupted
ultimate. Repeat in Safari and the installed app with a second player in
the same world. Record the model, OS, graphics tier and location of any
blackout. WebKit automation cannot reproduce the iOS compositor, memory
termination or a particular device's thermal limits.
