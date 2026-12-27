# Showcase capture

Renders the presentation stills and the showcase film from the game's own modules: the shipped heroes, creatures, townsfolk, spells, animation graph and finishing chain, stepped at a fixed 1/30 s. Nothing here is loaded by the game.

Run everything from `game/`. Needs `npm install`, Playwright's Chromium (or `CHROMIUM=/path`), and `ffmpeg` and ImageMagick on the path. Output goes to `qa/out/showcase` (ignored by git) unless `SHOWCASE_OUT` says otherwise.

## Full render

```sh
node qa/showcase-plates.mjs                  # 1. realm plates, once: about 2 min each, 15 of them
node qa/showcase.mjs all --jobs 3            # 2. every film frame and every still
node qa/showcase-ui.mjs --shot covenant      # 3. the two interface shots
node qa/showcase-ui.mjs --shot field
node qa/showcase.mjs sheet                   # 4. lineup-full.jpg and lineup-face.jpg, 5 rows of 6
node qa/showcase.mjs encode                  # 5. aetherion-showcase.mp4, H.264 yuv420p, 30 fps, silent
```

Every finished frame is a whole file and is never drawn again, so any command can be stopped and repeated. In a shell with a time limit use `node qa/showcase.mjs all --jobs 3 --minutes 9` until it stops saying "More to do" (exit code 3). `node qa/showcase.mjs status` counts what is on disk.

After art changes, delete `film/` and `stills/` (or pass `--force` to a single shot). Keep `plates/`: they only change when the world does.

Jobs share one dev server if `BASE` names it, for example `BASE=http://127.0.0.1:5185/` with `npx vite --port 5185` running. Otherwise `all` starts one for its jobs. Do not edit sources while a capture runs against a server with hot reload.

## One shot at a time

```sh
node qa/showcase.mjs list
node qa/showcase.mjs film --shot spell-kraken --from 0 --to 40
node qa/showcase.mjs film --shot open --every 10 --size 960x540 --dir /tmp/look --force   # quick look
node qa/showcase.mjs stills --only 07-ninja,12 --view face
```

Or open `/qa/showcase.html?shot=open&at=1.5` on a dev server that serves the plates.

## How it works

- `showcase-plates.*` photograph each realm's sanctuary court in the production world: six faces round the standing point and a plan of the paving. The full world takes tens of seconds a frame in a software renderer, so it is drawn once per realm.
- `showcase-stage.js` puts the cast in front of a plate, out of focus, on a really lit floor that carries the plate's paving, shadows and spell light. It holds the lights, the cast, the spells and the fixed step.
- `showcase-shots.js` is the shot list: framing, moves, light, captions and cut order. Change the film here.
- `showcase.mjs` runs jobs, sheets and the encode; `showcase-ui.mjs` films the real interface with the page clock held.

A job starting at frame N plays the shot from its settling time up to N without drawing, so chunks of one shot join without a seam. One frame is drawn and thrown away first, so late textures cannot pop.

## Before and after

```sh
node qa/before-after.mjs BEFORE_DIR AFTER_DIR --out qa/out/before-after --title "Heroes"
```

Pairs images by name (any mix of png, jpg and webp), and writes one labelled pair per name plus paged sheets. Options: `--match text`, `--rows 3`, `--width 900`, `--labels "Before,After"`. To compare two versions of the heroes, render stills in each checkout with the same `plates/` and point this at the two `stills/` folders.

## Listening with numbers

```sh
PLAYWRIGHT_CHROMIUM_EXECUTABLE=/path/to/chromium node qa/audio-probe.mjs [out.json]
```

Renders every procedural sound alone through the real engine in an `OfflineAudioContext` and prints its loudness, peak, spectral centroid, share of harsh energy (2.5 to 6 kHz), length, and how alike two takes are. It finds sounds that clip, vanish, hiss or repeat; it does not replace ears.

## Frame ledger

```sh
npx vite preview --port 4184 &                       # a finished build
TIERS=low,medium,high OATHS=1,9,13 node qa/perf.mjs qa/out/perf.json
```

Plays the real game with every GPU draw stubbed out and books each frame's calls and triangles by pass (main, near shadow, far shadow, screen) and subsystem on the plaza, at the gate and on the road, then walks the road and reports script time per frame, long tasks, garbage and memory. Budgets: low 0.7 M triangles and 200 calls, medium 1.8 M and 300, high 3.5 M. It says nothing about GPU time; nothing in it is a frame rate.

`qa/world-stage.mjs` photographs the open country from a list of eyes and hours.
