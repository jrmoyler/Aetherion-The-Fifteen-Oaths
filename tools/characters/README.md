# Character mesh refinement

`refine_glb.py` changes the shipped GLB vertex buffers; these are not runtime costume overlays. Source revision `4080e58d17d56bb5a92dfe3556630258d0762205` is pinned so repeating the build does not accumulate deformations.

Changes include bounded cheek/jaw corrections using the existing reference profiles, submillimetre relief on the original exposed hair cap, physical head-skinned iris/pupil geometry, and charcoal/silver vertex tint for the Kiln sorcerer's previously white cap. The exported head pose differs from the procedural rest pose; eye placement uses sampled visible eye texture islands in exported coordinates.

Run from the repository root (Python, NumPy and Pillow):

```sh
python tools/characters/refine_glb.py
python tools/characters/verify_refinement.py
```

Validation compares all animation accessors and inverse bind matrices byte-for-byte with the source, retains nodes/skins/clips, and checks finite unit normals, valid indices/weights, and bounded geometry displacement. `refinement-report.json` records source/output hashes and changed-vertex counts. The client attachment guards recognize GLTFLoader's multi-primitive mesh suffixes, preserving embedded costumes and weapons.

`docs/qa/character-refinement/` contains deterministic CPU triangle rasterizations of the actual GLBs. These use base-color textures, interpolated normals and simple directional lighting; they are **not Three.js screenshots, PBR render acceptance, or reference-exact sign-off**. `rasterize_review.py input.glb output.png` reproduces those diagnostic images. Browser/PBR validation belongs to the separate Three.js capture harness.

The original reference faces and hair silhouettes remain substantially more detailed than the mesh. This pass does not claim reference-exact facial reconstruction, final hair grooming or AAA character acceptance. Existing UV/texture and topology limitations remain visible in the closeups.

# Re-rig, skin repair and animation (anim-forge)

The 30 heroes are re-rigged and re-animated by a Blender + Node pipeline that never touches mesh, UVs,
materials or textures:

```sh
# Blender 5.2: rig extension, skin repair, clip bake, deformation gate -> tools/blender/characters/build/
blender -b --factory-startup --python tools/blender/characters/rerig.py -- all [--review]
# transplant bones / weights / clips into the shipped GLBs, validate, update manifest + report
node tools/characters/anim-forge.mjs all          # --check validates the shipped files only
node --test tools/characters/anim-forge.test.mjs
```

Both steps start from the forge GLBs pinned at `SOURCE_REV` in `rerig.py` (read with `git show`), so
re-running is idempotent and byte-for-byte deterministic.

* `skin_rig.py` adds 18 deform bones (`upperarm_twist`, `forearm_twist`, `thigh_twist`, `thumb.01-03`,
  `fingers.01-03`, each `.L/.R`; the forge hands are mittens, so the four fingers are one chain), welds
  seam weights, despikes, splits limb weight into the twist/finger bones, smooths only the shoulder,
  elbow, wrist, hip and knee regions and limits to 4 influences. Rigid islands (held weapons,
  bracers, eyes) are never edited, so the runtime's held-weapon detection still works.
* `anim_forge.py` / `anim_clips.py` author 31 clips on that rig: hip-led poses with per-channel lag
  (overlap), IK legs (planted feet, automatic hip drop), phase-driven gaits whose stance feet move at
  `GAIT_SPEED`, optional arm IK, twist bones derived from hand/upper-arm/thigh roll.
* `deform_gate_heroes.py` compares the source and repaired weights with linear-blend skinning on
  extreme poses and every baked clip (region volume, twist-ring radius, inverted triangles).
* `anim-forge.mjs` appends the new bones after the 23 forge joints (existing joint indices, inverse
  binds and rest transforms unchanged), rewrites `JOINTS_0`/`WEIGHTS_0`, stores rotations as
  normalized int16 quaternions (60 fps for gaits and strikes, 30 fps elsewhere) and writes
  `anim-forge-report.json` (sizes, skin audit, gate, foot speeds, clip durations and contact times).

`verify_refinement.py` compares animation accessors with the pre-anim-forge source, so it no longer
applies to the shipped files.

# Hero surfaces and mended cloth

```sh
python3 tools/characters/bake_surfaces.py [hero ...]        # needs numpy, scipy, Pillow; about 2 minutes for all 30
python3 tools/characters/tuck_under.py oath-09-sorcerer     # once, on a freshly exported file; see its header
python3 tools/characters/tuck_under.py --sleeves oath-09-sorcerer   # once, after the line above
```

`bake_surfaces.py` reads each hero's paint and writes `game/public/assets/characters/surfaces/<hero>.webp` (512, AO / roughness /
metalness) and `<hero>-normal.webp` (1024, relief; green points up the picture's v axis, so `normalScale` is (1, 1)). The occlusion is
taken from `masks/`, the first bake by `tools/blender/heroes`. `hero_materials.py` marks metal, glass and enamel on each body.
