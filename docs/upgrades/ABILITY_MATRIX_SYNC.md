# Ability Matrix sync

Stream: matrix-sync. Upstream: `jrmoyler/Ability-Matrix`. This page says what moved, what came in, what stayed
out, and how to repeat it.

## Pins

| | Commit |
| --- | --- |
| Source the game carried before | `3accb7454477a3d96a4f34a57b443d2669092a22` (the frozen snapshot beneath it is `4c4a1eb6de6b17fba94c6a074d28cb6b9f32d451`) |
| Matrix technique data before | `cc2b508a` (`shared/matrix.generated.js`) |
| **Now, for both** | **`a8e5e05b02a4213f8beb7688a8157e483d760796`** |

The brief for this work named `c16da3c` as the old pin and 279 as the old cast count. Neither matches the
repository: the manifest recorded `3accb745`, and the game already carried 423 source casts. The "607
techniques" are those 423 plus 184 Matrix techniques (23 schools, five mechanics and three foundry skills each).
Upstream's "722 gameplay entries" are the same 607 plus 115 reactions and mutations, which are rules, not casts.

## What changed upstream (53 commits)

The whole upstream tree at the new pin is 7,440 files and 776 MB; 2,780 files and 317 MB of that is `docs/`.
Inside the scope the game imports, 2,974 files (58.9 MB):

| Area | Files added | Files changed | Note |
| --- | ---: | ---: | --- |
| Eteru renderer, vendored (`packs/sandbox/src/vendor/eteru/`) | 153 | 0 | 3.44 MB of split ES modules; the effect recipes for all 4,930 casts |
| Eteru runtime (`packs/sandbox/src/eteru/`) | 8 | 0 | the ability class, the visual factory, upstream's registry |
| Eteru catalogue and rules (`presets/eteru/`) | 3 | 0 | `catalog.json` 2.78 MB: one row per cast with school, shape, power, cooldown |
| Spellbook thumbnails (`packs/sandbox/public/spellbook-art/`) | 13 | 0 | 2.72 MB WebP: upstream's own render of every cast, 400 to a sheet |
| Licence notices (`packs/sandbox/public/licenses/`) | 1 | 0 | `eteru.txt` |
| Sandbox source (materials, abilities, combat, atelier, foundry, UI, core) | 0 | 261 | the "updated abilities": edits to existing casts and their shaders |
| Other packs (linear, linear-ext, linear-extended, handcast) | 0 | 17 | shader and effect fixes |
| Generators (`scripts/eteru-*.mjs`, `tools/vendor-eteru.mjs`) | 3 | 0 | kept for provenance; not run by the game |

Totals: **173 added, 277 replaced byte for byte, 1 re-merged** (`createShotRuntime.js`, which carries a recorded
integration patch). Fifteen integration patches are on record, as before. Nothing was removed.

Repository growth from the import: `runtime/ability-matrix` 357,460,148 to 366,905,129 bytes, **+9.44 MB**.

### The new casts: Eteru

4,930 casts across upstream's 23 elements: 1,325 along a path, 2,422 on a circle, 1,183 on the caster; 18 are
ultimates. They come from a third-party library, `SunneV/Eteru-ThreeJS-VFX` at `3b8ed653`, which upstream vendored and
then reviewed cast by cast.

**Licence: Apache-2.0.** The notice also names NixieFX (MIT), Watercolor plants (MIT) and three.js (MIT); upstream
left the library's fonts, audio and studio out, and so does this import. Apache-2.0 and MIT allow this use. The
notice ships with the game at `game/public/licenses/eteru.txt`. No vendored effect was found with a licence that
forbids use; none was left out for that reason.

**Upstream's gate.** `docs/eteru-review/arena.csv` scores every cast out of 10. 1,032 first scored below 8.5; all
were revised, and at the pin **0 of 4,930 remain below 8.5**. The scores are upstream's own judgement. The game
records the file's hash and the result in `docs/upgrades/eteru-gate.json` and does not import the review itself.

## What is imported and what is left out

Imported: `packs/sandbox/src/`, the `src/` of the linear, linear-ext, linear-extended, casting, handcast and
collective packs, `presets/eteru/`, the two public folders above, and the three generator scripts.

Left out, and why:

| Left out | Why |
| --- | --- |
| `docs/` (317 MB), `evidence/`, review sheets and images | review material, not runtime; the brief forbids it |
| `tests/`, `tools/` other than `vendor-eteru.mjs` | upstream's own harness; the game has its own tests |
| The standalone vfx-shots packs | already carried under their own import and unchanged in scope |
| Other presets (`presets/` outside `eteru/`) | editor presets for upstream's sandbox; the game tunes from its own side |
| `packs/*/public` other than the two folders above | models and textures the game already serves from its own asset tree |
| Eteru's fonts, audio and studio | upstream excluded them; nothing in the game needs them |

## How to repeat it

```sh
git clone https://github.com/jrmoyler/Ability-Matrix /path/to/clone      # read only; the tools never write to it
node tools/import-ability-matrix.mjs /path/to/clone --pin <40-character commit>
node tools/import-ability-matrix.mjs /path/to/clone --check               # exits non-zero on any drift
node tools/build-ability-supplement.mjs /path/to/clone --expansion && node tools/generate-mmo-abilities.mjs
node tools/sync-matrix.mjs /path/to/clone && node tools/generate-ability-palettes.mjs
node tools/build-eteru-catalog.mjs --gate /path/to/clone                  # compact tables + upstream gate
node tools/audit-ability-elements.mjs --clone /path/to/clone              # element audit
```

`import-ability-matrix.mjs` reads upstream through git objects at the pin (never the working tree), copies each
in-scope file byte for byte, re-applies each recorded patch by three-way merge, removes strays, and rewrites
`docs/upgrades/ability-source-import.json` (pin, previous pin, SHA-256 of every file that differs from the
frozen snapshot: 1,739) and `docs/upgrades/source-integration-patches.json`. Run twice, it changes nothing.

## From import to playable

| Stage | Casts |
| --- | ---: |
| Upstream Eteru total | 4,930 |
| Pass upstream's 8.5 gate | 4,930 |
| Imported (source, catalogue row, thumbnail) | 4,930 |
| Given an element and a school | 4,930 |
| Checked in the game's own scene | 4,930 |
| **Playable** (passed that check) | **4,930** |
| Reference-only (listed in the spellbook, cannot be slotted) | 0 |

A cast is playable only when it has passed the game's own check: it is cast through the game's effect adapter on
the review stage of the production build, and must construct, draw, not white out the frame, keep a sane
footprint and not sit wholly under ground. The check (`tools/qa/eteru-render-check.mjs`) resumes where it stopped;
`tools/qa/eteru-verified-merge.mjs` folds its parts into `eteru-verified.json`, and the catalogue generator reads
that list. A cast that has not been checked is not shipped as playable. The check is a floor (headless Chromium on
SwiftShader, 480x300): 65 passing casts change under 1% of the frame. A sample of 87 was looked at by eye. The current numbers are in the matrix-sync
section of [CONNECT_AND_PLAY.md](CONNECT_AND_PLAY.md).

## How a cast becomes a game ability

Data and one generator, not hand-written entries. `tools/build-eteru-catalog.mjs` turns `catalog.json` into
`shared/eteru/rows.generated.js` (414 KB, one JSON string parsed on first use) and `text.generated.js` (457 KB of
hints, loaded by the spellbook only). `shared/eteru/index.js` builds an ability from a row on demand:

| Upstream action | Casts | In the game |
| --- | ---: | --- |
| line (attack) | 1,325 | `line`: a corridor along the aim, the cast's own reach and travel speed |
| zone (attack) | 1,543 | `zone`: the cast's own reach and radius |
| debuff | 213 | `zone` at 40% damage; its element's status takes hold three times as readily |
| terrain | 667 | `zone` at 50% damage, pulsing three times a second apart |
| heal | 37 | `self` with healing: 8% of health (16% as an ultimate) and three seconds of mending |
| ward, sanctuary, empower | 546 | `self`: the caster's element boon (ward, empowerment), as native self casts give |
| haste, dash | 437 | `self`: the element boon, plus haste for four seconds |
| focus | 162 | `self`: the element boon, plus one second off the other cooldowns |

Cooldown and mana are the slot's own (the class kit's), so a spellbook cast costs what the technique it replaces
cost. Damage is the slot's budget (32, 40, 52, 64, and 95 for the ultimate; 85% on a circle), leaned by upstream's
power within 15% either way. An upstream ultimate takes the ultimate slot and nothing else does. A cast outside
your own element counts as a foreign technique, so the Covenant's limits on foreign slots apply unchanged.

### Unlocks

No new save data: what a character may slot follows from what the save already holds, so old saves keep
everything and lose nothing.

| Tier | Upstream scale | Level | Another Oath's element needs | Rifts closed |
| --- | --- | ---: | --- | ---: |
| Cantrip | small | 3 | Acquainted | 0 |
| Working | medium | 8 | Acquainted | 0 |
| Great Working | epic | 15 | Practised | 1 |
| Ultimate | ultimate | 25 | Mastered (and the Covenant's leave, as for any foreign ultimate) | 3 |

Discoveries in the wilds and saga rewards do not grant casts yet; see what remains in the hand-off section.

### The picture

`game/src/three/source-abilities.js` routes `eteru/<n>` to the sandbox session and loads
`game/src/three/source-packs/eteru.js` on the first Eteru cast. That file registers one upstream `EteruAbility` per
cast from the game's compact row; the imported source is not edited. Upstream's renderer and its 34 effect packs
arrive by dynamic import, so only the packs a cast needs are fetched. Light is capped at the game's bloom rule from
the game side; on the low quality tier the source's own lean budget thins secondary spray. If a cast cannot load,
the game's elemental effect plays instead and the hit still resolves.
