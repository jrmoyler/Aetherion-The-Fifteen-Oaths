# Open world rebuild: captures

Rendered with `game/qa/world-stage.mjs` in a software renderer. The stage loads the production world modules without actors or UI.

- `before-after.jpg`: main at ce80574 (left) and this branch (right), same cameras and hours: coast, forest, marsh, meadow.
  Main has no stage of its own, so a copy ran there with the lights and outdoor HDR from its `main.js`.
  Left is the high tier at 720p; right is the ultra tier scaled down from 1080p.
- `final-stills.jpg`: alpine, coast, crimson, forest, highland, marsh, meadow, plateau, sky islands, stilt hut, terraces. Ultra tier.

## Still weak

- Crimson: washed-out paving; dark cypresses and bushes are close to black.
- Dark city towers are plain up close. Snowy crags show flat facets.
- Clouds look streaky at full size. Distant tree lines are soft. The far meadow hill goes grey.
- Canyon is sparse, and its cottonwood leaves look like coins.
- Marsh snags have ribbed, too regular bark. Alpine firs seen close up have flat sprays.
- Low and medium water has no true reflections. Detail fades show a dither mesh on medium.
- First load does more work than main (software renderer: first tile about 1.2 s against 0.3 s).

Not measured: frame rate on a real GPU, phones, sound, a live multiplayer session.
