# The road to the second witness

The current local campaign spans seven objectives across **The Broken Ward** and **A Second Witness**. Completing the final conversation records the player's choice and returns tracking to the first regional quest. The checks stop at that handoff. They do not cover the entire open world or multiplayer.

![Daybreak witness court on the final production build, medium quality](court.jpg)

## Coverage

| Check | Result | Scope |
| --- | --- | --- |
| Simulation | 60/60 | 15 Oaths × Ninja and Sorcerer × evidence and relief. Each run clears two road enemies and the guardian, reaches the next sanctuary and restores the completed save in a fresh simulation. |
| High quality, sprint | 60/60 | 420 objectives using the movement controller, gate routing, terrain, water and city colliders |
| Low quality, normal run | 60/60 | Same routes without sprint. Both traversal checks exclude combat, streamed trees and networking. |
| Daybreak, keyboard | Sorcerer, relief | Fresh offline save through the journal entry **The Names on the Wagon** |
| Daybreak, keyboard | Ninja, evidence | Fresh offline save through the journal entry **The Second Record** |

![Relief ending in the Daybreak playthrough](record.jpg)

The browser driver follows the objective with G and keyboard movement, attacks with class abilities and selects dialogue through the UI. It reads live state for steering and checks local storage and the visible journal. On this CPU runner we skipped most scene draws for the long journeys, retaining the client updates and simulation worker. The relief capture comes from the integrated run before the final terrain scheduling and paving refinements. These checks cannot establish hardware frame rate or visual quality across every route.

## Reproduce

Use Node 24 with the repository, server and game dependencies installed. Install Playwright Chromium in the game package or set CHROMIUM_PATH to its executable.

```sh
node --test server/test/campaign-playthrough.test.js
node tools/qa/campaign-traversal.mjs
node tools/qa/campaign-traversal.mjs --low --run
node tools/qa/daybreak-streaming.mjs high
npm run mmo:build
python3 -m http.server 8010 --directory game/dist --bind 127.0.0.1
```

In another terminal, omit OMIT_DRAWS for continuous rendering.

```sh
url='http://127.0.0.1:8010/?q=low&offline=1&oath=oath-09&cinematic=0'
OMIT_DRAWS=1 CAPTURES=1 node tools/qa/campaign-browser.mjs "$url&cls=sorcerer" /tmp/relief relief
OMIT_DRAWS=1 node tools/qa/campaign-browser.mjs "$url&cls=ninja" /tmp/evidence evidence
```

## Daybreak terrain cost

One high-quality CPU comparison against the earlier PR build on this runner. The same 49 terrain tiles finished with the same sampled attribute hash. The work now spans more updates, so the total and peak matter alongside the percentile. Machine load varies.

| Measurement | Before | After |
| --- | ---: | ---: |
| World setup through first update | 13.14 s | 10.25 s |
| Remaining streaming CPU time | 1,109 ms | 547 ms |
| Updates to drain queue | 39 | 156 |
| 95th percentile update | 82.3 ms | 6.1 ms |
| Slowest update | 134.1 ms | 17.2 ms |

GPU time, physical mobile devices, controller feel and long-distance teleport spikes still need hardware testing.
