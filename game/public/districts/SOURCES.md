# All Roads construction assets

The 32 roadside scenes (`01.glb` to `32.glb`) are built by tools/blender/districts.py and the pieces the settlements share (`Craft.glb`) by tools/blender/craft.py, both with Blender 5.3.1. Each part is one of a few stuffs, such as oak, iron, limestone or cloth; the game draws its grain (src/three/districtFinish.js). The original illustrated road plates and World Kit construction notes supplied the design references. Floor plans and hidden faces are inferred.

Animals, boats, the tram and some furniture are CC0 1.0 sculpts from the mint.gg free library, fetched once and checked by sha256 (tools/blender/districts.sources.json): [Medieval Wooden Chair](https://mint.gg/free-3d-models/medieval-wooden-chair), [Brass Refracting Telescope](https://mint.gg/free-3d-models/brass-refracting-telescope), [Open Palm Hand](https://mint.gg/free-3d-models/open-palm-hand), [Medieval Wooden Bucket](https://mint.gg/free-3d-models/medieval-wooden-bucket), [Arabian Dhow](https://mint.gg/free-3d-models/arabian-dhow), [Elephant Skull](https://mint.gg/free-3d-models/elephant-skull), [Apatosaurus](https://mint.gg/free-3d-models/apatosaurus), [Taiko Drum](https://mint.gg/free-3d-models/taiko-drum), [Giant Manta Ray](https://mint.gg/free-3d-models/giant-manta-ray), [White Lotus Flower](https://mint.gg/free-3d-models/white-lotus-flower), [Green Vintage Tram](https://mint.gg/free-3d-models/green-vintage-tram), [Highland Cow](https://mint.gg/free-3d-models/highland-cow), [Elk Bull](https://mint.gg/free-3d-models/elk-bull), [Humpback Whale](https://mint.gg/free-3d-models/humpback-whale), [Black Steam Locomotive](https://mint.gg/free-3d-models/black-steam-locomotive), [Red Fox](https://mint.gg/free-3d-models/red-fox), [Medieval Wooden Barrel](https://mint.gg/free-3d-models/medieval-wooden-barrel), [Medieval Wooden Throne](https://mint.gg/free-3d-models/medieval-wooden-throne), [Whale Skeleton](https://mint.gg/free-3d-models/whale-skeleton), [Japanese Oni Mask](https://mint.gg/free-3d-models/japanese-oni-mask).

The courts at the end of the streets (`courts/01.glb` to `courts/32.glb`, one a district, none for Axis Deep) are built by tools/blender/courts.py after the plates in the district atlas, and fetched on the way there. They add these CC0 1.0 sculpts from the same library, pinned in the same file: [Camel](https://mint.gg/free-3d-models/camel), [Fire Phoenix Bird](https://mint.gg/free-3d-models/fire-phoenix-bird), [Spotted Salamander](https://mint.gg/free-3d-models/spotted-salamander), [Woolly Mammoth Skeleton](https://mint.gg/free-3d-models/woolly-mammoth-skeleton), [Covered Pioneer Wagon](https://mint.gg/free-3d-models/covered-pioneer-wagon), [Whale Shark](https://mint.gg/free-3d-models/whale-shark), [Nomad Yurt Tent](https://mint.gg/free-3d-models/nomad-yurt-tent), [Elkhorn Coral](https://mint.gg/free-3d-models/elkhorn-coral), [Sea Fan Coral](https://mint.gg/free-3d-models/sea-fan-coral), [Rooster](https://mint.gg/free-3d-models/rooster), [Bull Skull With Horns](https://mint.gg/free-3d-models/bull-skull-with-horns), [Man Kneeling Pose](https://mint.gg/free-3d-models/man-kneeling-pose), [Grey Heron](https://mint.gg/free-3d-models/grey-heron). The design sheets in `ui/roads/sheets` are the atlas plates at their native 1536 × 1024.

Canopy.glb adds five Blender 5.3.1 meshes for the overhead arcade, silk, hem, wind rose and pendant. High-detail streets use the jacquard scans below for the wind-driven fabric. Low settings skip this library.

The surfaces folder contains [Poly Haven CC0](https://polyhaven.com/license) scans from the [Hugging Face mirror at the pinned revision](https://huggingface.co/datasets/hanshuo123i/polyhaven-textures-1k/tree/1e9f0c560ef92f1422dbaa3f2e8776f4903648f1). The game uses castle_brick_01, grey_roof_tiles, medieval_wood, metal_plate, monastery_stone_floor and quatrefoil_jacquard_fabric. Each source is NAME/NAME_CHANNEL_1k.jpg. The WebP copies preserve the native dimensions (1024 × 1037 for the jacquard fabric and 1024 × 1024 for the other five scans), with sRGB diffuse, OpenGL normals and linear occlusion, roughness and metalness packed in RGB. No player data goes to the host.

Rebuild from the repository root, with Blender on PATH or its Python module (`pip install bpy==5.3.1 numpy`). DISTRICT_CACHE is a folder for the sculpts. The texture step requires curl and ImageMagick.

```sh
DISTRICT_CACHE=/some/dir blender -b --factory-startup --python-exit-code 1 -P tools/blender/districts.py -- 1 2 3   # and so on to 32
DISTRICT_CACHE=/some/dir blender -b --factory-startup --python-exit-code 1 -P tools/blender/craft.py
python3 tools/webp-glb.py game/public/districts/Craft.glb && node tools/pack-glb.mjs game/public/districts/Craft.glb   # likewise each scene
DISTRICT_CACHE=/some/dir python3 tools/blender/courts.py 1 2 3   # then webp-glb.py --max 512 and pack-glb.mjs on each courts/NN.glb
blender -b --factory-startup --python-exit-code 1 -P tools/blender/canopy.py
base=https://huggingface.co/datasets/hanshuo123i/polyhaven-textures-1k/resolve/1e9f0c560ef92f1422dbaa3f2e8776f4903648f1
for name in castle_brick_01 grey_roof_tiles medieval_wood metal_plate monastery_stone_floor quatrefoil_jacquard_fabric
do
  for channel in diff nor_gl arm
  do
    file=${name}_${channel}
    curl -fsSL "$base/$name/${file}_1k.jpg" | convert jpg:- -quality 86 -define webp:method=6 "game/public/districts/surfaces/$file.webp"
  done
done
```
