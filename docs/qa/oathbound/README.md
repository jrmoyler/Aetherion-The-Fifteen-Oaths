# Oathbound release checks

See [Realm and combat checks](REALMS.md) for the expanded spell catalog, world captures and current build sizes.

The local story now ends when the player returns to the Oathkeeper after defeating the echo. The second witness closes Act I. The existing chain IDs carry the next eight objectives. The online chain and group-strength lairs remain separate. An older local save at the second witness continues from its recorded chain step. Partial kill credit is capped one short of the new objective so the player can still trigger its resolution.

## Campaign

The playthrough uses validated movement, interaction, travel, equipment, potion, targeting and attack messages. It reads the simulation to find enemies and tracks telegraphs. It never writes health, position, inventory or quest progress. Both save patterns passed for 15 starting Oaths × 2 disciplines × 2 decisions, giving 120 runs at seed 15015. One pattern continues through the boss, the other reloads at the end of Act I and before the echo. Both reload after the ending and check completion, rewards and the absence of a pending story objective.

The browser test starts from a checkpoint earned by that driver. It uses Continue Story and the final interaction in the production client, checks the journal and local save, opens Settings and plays the warning preview. This covers the end of the route with client rendering. The simulation runs omit client-side building collisions and do not exercise every fight through the renderer.

| Relief · Daybreak ninja, keyboard | Evidence · Daybreak sorcerer, emulated touch |
| --- | --- |
| ![Relief ending](relief.jpg) | ![Evidence ending](evidence.jpg) |

## Sound

Chromium rendered the actual Web Audio mix to a stereo buffer at 48 kHz. The first 250 ms of a nearby warning measured −33.6 dBFS RMS, up from −55.5. A normal fire hit measured −41.1. With overlapping attacks, the warning raised the measured 1,150 Hz band by 11.1 dB over the same crowd without a cue during the 100–200 ms window. The full-volume stress scene peaked at 0.680 on a linear sample scale. Master mute and effects mute produced zero in their isolation checks. These measurements exclude the operating system, speakers and headphones.

## Delivery and frame timing

| Production measure | Merged Oathlight | Oathbound |
| --- | ---: | ---: |
| Largest JavaScript file | 13.01 MB | 2.44 MB |
| Title scripts and preloads | 3.93 MB | 2.95 MB |
| Title scripts and preloads, gzip | 1.46 MB | 1.10 MB |
| All asset JavaScript including workers and review | 24.06 MB | 22.75 MB |
| Workbox precache | 72,024 KiB | 70,745 KiB |

The title totals exclude media and subsequent service worker traffic. The terrain module is shared across the main thread and both workers. The full spell library and summon rigs still load before gameplay. The precache remains substantial for a first install.

The browser runs used Chromium software WebGL. No physical device or audio output was connected. In Settings, the Display section reports the most recent 1,800 foreground gameplay frames, elapsed duration, average FPS, render resolution, 95th-percentile frame time and frames at or over 50 ms. Menus that pause the local game, cinematics and background gaps are excluded. No measurements leave the device. For hardware comparison, sample traversal, a crowded fight, a boss phase change and sustained play separately. Preview the warning under Audio to compare speaker and headphone playback at the same settings.

## Reproduction

From the repository root, install the locked game and server dependencies with `npm run mmo:install`. Use Playwright Chromium or set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to the browser binary.

```sh
npm run mmo:build
npm --prefix game run test:release
AETHERION_EXTENDED=1 node --test server/test/campaign-playthrough.test.js
node game/test/mix.browser.mjs
node game/test/ending.browser.mjs
AETHERION_STORY_DEVICE=touch node game/test/ending.browser.mjs
node game/test/three-gameplay.browser.mjs
```
