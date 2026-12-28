# Heroes from turnaround art (Blender 5.3.1, local only)

Builds a hero GLB from its concept sheet in `assets/references/<ref>/original.png`. Nothing leaves the machine.
Per-hero settings (reference, height, eye landmarks in the face panel, iris and collar-lining colours, `bald`,
`art_cutouts` for art regions the mesh must ignore, `props` with `bracer` and `props_style`) live in `heroes.json`.

```
PY=/opt/blender/blender-5.3.1-linux-x64/5.3/python/bin/python3.13
BL=/opt/blender/blender-5.3.1-linux-x64/blender
# 1. cut the sheet into views and masks
$PY art_masks.py reference-088 work/art
# 2. fit the rigged base mesh to the art's outline in every view (skin and clips untouched)
$PY reshape_base.py base/oath-02-sorcerer.glb work/art 2.02 base/oath-02-sorcerer.reshaped.glb 14
# 3. replace the head with a real human from MPFB (CC0 MakeHuman assets): mpfb_head.py builds the old man from
#    heroes.json "human" (macros, face targets, skin, eyes, brows, lashes) and dumps the parts; human_from_mpfb.py
#    places the head on the base by its eyes, closes the neck into a column, removes the old head, neck and
#    collar, paints the scalp stubble out of the skin texture, builds a stand-up collar (heroes.json
#    human.collar: closed at the throat, V-open to the chin, high at the back, teal lining) and grows the beard
#    (beard_cards.py: strand locks that lie on the cheeks and jaw, then hang; heroes.json "beard")
$BL -b --factory-startup -noaudio --python-exit-code 1 -P mpfb_head.py -- oath-02-sorcerer work/mpfb/human.blend
$PY human_from_mpfb.py base/oath-02-sorcerer.reshaped.glb work/mpfb/human.npz base/oath-02-sorcerer.head.glb
# 4. model the props from heroes.json: the caged folio at the hip (replaces the base model's fused book box and
#    patches the robe under it) and wrap-and-plate bracers sized to each forearm, all skinned to the rig
$PY props_from_art.py base/oath-02-sorcerer.head.glb base/oath-02-sorcerer.props.glb
# 5. dress it: the art's pixels are read as materials (heroes.json dress.rules, then dress.zones, sleeve and
#    look), not pasted; per-material albedo, roughness and height (quilting, twill, weave, leather grain,
#    piping) are made at ~1.7 mm a texel, height baked to a tangent normal map, AO baked with the props as
#    occluders. The face keeps the portrait; the bald scalp is plain skin shaded by its normal.
$BL -b --factory-startup -noaudio --python-exit-code 1 -P paint_base.py -- base/oath-02-sorcerer.props.glb work/art 2.02 work/paint
# 6. write the authored-v1 GLB the game loads (albedo, normal and AO/roughness/metal maps; welded, smooth normals)
$PY export_paint_glb.py base/oath-02-sorcerer.props.glb work/paint ../../../game/public/assets/characters/oath-02-sorcerer.glb
# 7. look at it in the game: front, side, back and a walk frame
cd ../../../game && node qa/hero-shot.mjs /tmp/hero.png oath-02-sorcerer front side rear front:walk:9
```

MPFB setup (once): install MPFB 2.0.18 as a Blender 5.3 extension (`$BL --command extension install-file -r user_default
mpfb.zip`), then unzip the CC0 asset packs `makehuman_system_assets_cc0`, `skins01_cc0`..`skins03_cc0` and
`eyebrows01_cc0` into its user data folder (`~/.config/blender/5.3/extensions/.user/user_default/mpfb/data`).
`base/oath-02-sorcerer.head.skin.jpg` is a build product of step 3 (the de-stubbled skin).

`base/oath-02-sorcerer.glb` is the untouched original; `head_from_art.py` is the earlier lofted head (kept for
reference); `art_hull.py`, `bake_art.py` and `export_art_glb.py` hold the
first, visual-hull approach (kept for its helpers).

`transfer_albedo.py` re-projects a painted albedo from one UV layout to another when a mesh is rebuilt after step 5.

## Companion maps for the shipped painted roster

The current thirty single-material rigs use the existing albedo, UVs, joints and clips.
From the repository root, regenerate the small material maps with the project’s Blender
MCP bridge. Use a Python environment with `mcp`, Blender with NumPy, and ImageMagick
with WebP support and the `convert` command. The bake was tested with Blender 4.5.3.

```sh
BLENDER=/path/to/blender python tools/blender/estates/bridge.py heroes
node --test game/src/three/heroSurfaces.test.mjs
node game/test/mirror.browser.mjs
```

`bake_surfaces.py` here made the first masks, now kept in `tools/characters/masks/`. The shipped files come from
`tools/characters/bake_surfaces.py`, which keeps their occlusion. The first bake reads the GLBs and writes 512 × 512 WebP files under
`game/public/assets/characters/surfaces/`. Red stores bind-pose contact occlusion
from twelve rays per vertex. Green and blue estimate roughness and metallic trim
from each costume recipe, paint contrast and joint weights. These are artistic
estimates. Inspect the results after changing a costume or UV layout. Existing
normal, occlusion, metallic or roughness maps in a replacement rig take precedence.

The local hero streams one map. Nearby visible players share maps on desktop.
Handheld remote actors keep their original painted material. Connection failures
leave the dry material in place. Set `SHOTS` to an existing directory to capture
the browser test’s two hero rigs, resident, construct and mirror codex.
