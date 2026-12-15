# Oathlight playtest

Chromium with SwiftShader, offline Three.js client, low preset. Desktop captures use 1280 × 720 and phone layouts use 390 × 844. The baseline is 43fcba6. Field captures start at the Kiln Oath with the arrival movie and intro camera skipped. The simulation kept running, so actor loading, shadow position and animation timing vary between captures.

| View | Before | After |
| --- | --- | --- |
| Broken Ward | ![Original title](oldtitle.jpg) | ![Inlaid title](finaltitle.jpg) |
| Daybreak hero | ![Original stage](oldpick.jpg) | ![Realm stage](finalpick.jpg) |
| Kiln Oath | ![Original field](oldfield.jpg) | ![Arrival](finalfield.jpg) |
| Portrait | ![Original narrow title](oldphone.jpg) | ![New narrow title](finalphone.jpg) |

## Two rounds of critique

| Weak point | First change | Second change |
| --- | --- | --- |
| Wordmark competes with the traveler | Reduced the scale and shortened the synopsis | Aligned the crest with the chapter and checked its left edge at desktop width |
| Flat gray stage | Revealed the selected realm behind the model | Darkened pillars and put a soft contact shadow under the boots |
| Hero obscured by controls | Moved the status off the model | Stacked touch controls beside the hero in portrait |
| Dark hero against dark paving | Added a cloth bounce term and lifted hemisphere fill | Raised the arrival facets earlier so their silhouette clears the ground and belt |
| Motion competing with control | Smoothed the sprint lens and disabled automatic yaw under reduced motion | Anchored drifting facets in world space, suppressed idle motion during fights and tested lens timing at 30 and 120 Hz |

![Portrait hero controls](finalmobilepick.jpg)

## Reproduction

Run the game with the README instructions. Select Begin Story and rotate the Daybreak hero. For the field route, open /?offline=1&q=low&oath=oath-01&cls=ninja&cinematic=0&nointro=1 after starting the client. Approach Ivo Serr with W, jump with Space and interact with F. A fresh start unfurls the fifteen facets. During quiet exploration they catch gusts. A nearby local kill draws them back toward the hero.

The return capture below uses a staged juice:kill event in the loaded world to isolate the visual. It does not establish a completed combat encounter. Unit tests exercise the proximity cutoff, combat suppression, pause, cleanup and motion preference. Hardware frame rates and audio balance were not measured.

![Staged return](finalarc.jpg)

![Opening conversation reached through movement and interaction](finalspeak.jpg)
