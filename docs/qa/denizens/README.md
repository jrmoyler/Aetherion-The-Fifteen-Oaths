# The Fifteen Oaths · cast review

[Bosses](bosses.jpg) · [All 60 encounters](creatures.jpg) · [Six residents](residents.jpg) · [All 30 playable outfits](heroes.jpg) · [Motion study](motion.webp)

The sheets use the Three.js body factory, animation graph, a studio floor and fixed lighting in Chromium. Each portrait is framed independently. Creature rows follow campaign order, with the boss at right. The motion study shows 14 samples at 100 ms intervals, played back at 7 fps for inspection. The top row shows Furnace Wyrm Vahl, the Glacier Librarian and the Archive Wraith. Below are the Warden, Oathkeeper and Kiln Ninja. These are staged views. They do not measure world scale or frame rate.

## Blender 5.3.1 review

The fitting library was rebuilt with Blender 5.3.1 (Linux build 6dba84d904e6). The creature pass uses Blender’s BVH to cast short rays across neighboring layers in bind space. The result is baked into vertex color, excluding emissive surfaces. The runtime cost is a color attribute on previously uncolored opaque primitives. The bake adds no texture samples or draw calls. It records its version in asset.extras.cavityBake to avoid accumulating shading on repeat runs.

Hero clothes are generated at runtime. The shared tailoring shader follows each hero’s torso proportions and uses the realm palette for woven piping. Ninjas have an angular motif and sorcerers a curved one. The source hero GLBs were imported and checked in 5.3.1, with their original skinning and clip data retained. Re-exporting those bodies would leave the visible garments unchanged.

The Blender gate evaluated 1,091 clip midpoints across 53 rigs. It checks finite vertex positions and gross deformation bounds. It cannot detect every collision between layers. The browser check loaded six residents and fifteen bosses in an offline low-quality world.

## Asset pipeline

The 60 encounters use 23 skinned GLBs from 12 families. The finishing scripts reshape animal meshes in bind space and add joint-weighted parts to giants and spirits. They preserve the native skeletons and actions. Six resident garments use the character rig and its skin weights. The 30 playable costumes retain their own designs and share the revised fabric shading. The Blender library supplies rigid headwear and creature ornamentation, with a separate set for every boss. Fittings use three material groups per set. Metric UVs and vertex shading ship in the GLB. Three.js adds shared normal, color and packed occlusion, roughness and metalness textures. At runtime `creatureSkin.js` gives each family its own bind-space surface (fur with strand highlights, scale, chitin, stone, crystal, bark, painted metal, cloth) and turns broad wisp glows into a rim-weighted, turbulent emission that stays under the bloom cap. It adds one program per surface kind and no textures or draws. Resident outfits use five dyed layers per role (coat, sash, edge band, under-layer, metal) with leather tanned per role.

From the repository root, use Blender 5.3.1 and gltfpack 1.3.0 for the fittings. The python scripts require NumPy and work on fresh creature forge exports. They skip already finished bodies. To change an existing sculpt, restore the corresponding unprocessed forge export in a clean worktree before running the finishing scripts.

```sh
npm install --prefix /tmp/denizen-tools gltfpack@1.3.0
GLTFPACK=/tmp/denizen-tools/node_modules/.bin/gltfpack blender -b -t 4 --python-exit-code 1 -P tools/blender/denizens.py
python3 tools/blender/creatures/sculpt_beasts.py
python3 tools/blender/creatures/sculpt_giants.py
blender -b -t 4 --python-exit-code 1 -P tools/blender/creatures/cavity.py
blender -b -t 4 --python-exit-code 1 -P tools/blender/check_cast.py
blender -b -t 2 --python-exit-code 1 -P tools/blender/creatures/deform_gate.py -- hound hound-oath-01 hound-oath-02 hound-oath-15 drake drake-oath-01 boar stag serpent spider raptor
```

## Review commands

The reconstruction tests also need the historical commit 3c991ee6e83dce6bd13a8bade714fc463e4263be. Use Playwright Chromium or set CHROMIUM to a compatible local executable. The capture harness starts a temporary Vite server.

```sh
npm ci --prefix runtime/ability-matrix
cd game
npm ci
node --test $(find src -name '*.test.mjs' -o -name '*.test.js')
npm run build
node qa/world-check.mjs
CAST_FRAMES=/tmp/cast-review node qa/world-check.mjs warden oathkeeper furnace-wyrm-vahl glacier-librarian thunderhead-colossus
node qa/capture.mjs
node qa/capture.mjs oath-{01..15}-{ninja,sorcerer}
node qa/sheets.mjs
FRAMES=14 OUT=/tmp/actions node qa/capture.mjs furnace-wyrm-vahl glacier-librarian archive-wraith warden oathkeeper oath-01-ninja
```

The offline world check spawns each role and boss separately, validates the loaded attachments and graph, advances a greeting or attack and renders a low-tier frame. It does not exercise campaign progression, multiplayer replication or a populated mobile battlefield. Inspect layered cuffs, robes, hand clearance and wing edges during blended actions. The contact pass approximates a local ground plane, so steep ledges and uneven stairs still warrant inspection on device.
