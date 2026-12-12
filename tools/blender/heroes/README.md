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
# 3. replace the head: lofted from the face portrait and side profile, relief from the portrait's shading,
#    ears from its outline, and a beard (beard_cards.py): a volume shaped by heroes.json with locks of fine
#    strands laid on it, all lit by the volume's normal
$PY head_from_art.py base/oath-02-sorcerer.reshaped.glb work/art 2.02 base/oath-02-sorcerer.head.glb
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

`base/oath-02-sorcerer.glb` is the untouched original; `art_hull.py`, `bake_art.py` and `export_art_glb.py` hold the
first, visual-hull approach (kept for its helpers).
