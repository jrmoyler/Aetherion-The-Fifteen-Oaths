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
