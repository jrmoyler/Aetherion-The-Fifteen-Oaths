# All Roads construction assets

Craft.glb was built with Blender 5.3.1 (6dba84d904e6) from tools/blender/wards.py. The kit contains metre-scale meshes with vertex colours and UVs. The district scenes instance these meshes in Three.js. The original illustrated road plates and World Kit construction notes supplied the design references. Floor plans and hidden faces are inferred.

Canopy.glb adds five Blender 5.3.1 meshes for the overhead arcade, silk, hem, wind rose and pendant. High-detail streets use the jacquard scans below for the wind-driven fabric. Low settings skip this library.

The surfaces folder contains [Poly Haven CC0](https://polyhaven.com/license) scans from the [Hugging Face mirror at the pinned revision](https://huggingface.co/datasets/hanshuo123i/polyhaven-textures-1k/tree/1e9f0c560ef92f1422dbaa3f2e8776f4903648f1). The game uses castle_brick_01, grey_roof_tiles, medieval_wood, metal_plate, monastery_stone_floor and quatrefoil_jacquard_fabric. Each source is NAME/NAME_CHANNEL_1k.jpg. The WebP copies preserve the native dimensions (1024 × 1037 for the jacquard fabric and 1024 × 1024 for the other five scans), with sRGB diffuse, OpenGL normals and linear occlusion, roughness and metalness packed in RGB. No player data goes to the host.

Rebuild from the repository root with Blender on PATH. The texture step requires curl and ImageMagick.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/blender/wards.py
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
