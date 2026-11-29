# LumixEngine world streaming in Aetherion

This port uses three techniques from LumixEngine commit [b4490031ca9b](https://github.com/nem0/LumixEngine/tree/b4490031ca9b5e39463a2d86599fec187c60eaff) in Aetherion's Three.js overworld.

| LumixEngine reference | Aetherion implementation |
| --- | --- |
| [Terrain grass quads](https://github.com/nem0/LumixEngine/blob/b4490031ca9b5e39463a2d86599fec187c60eaff/src/renderer/terrain.cpp) | Biome Triad ground cover uses 80 m cells with per-tier activation ranges. The client builds each cell on approach, reuses its instance batches while the terrain tile is resident, and gives each batch its own frustum bounds. Individual clumps thin out across the last quarter of the range. |
| [Camera LOD multiplier](https://github.com/nem0/LumixEngine/blob/b4490031ca9b5e39463a2d86599fec187c60eaff/src/renderer/render_module.cpp) | Full-tree meshes and baked tree cards switch by camera distance to the tile, adjusted by field of view. Separate entry and exit distances stabilize transitions near boundaries. |
| [Spatial culling cells](https://github.com/nem0/LumixEngine/blob/b4490031ca9b5e39463a2d86599fec187c60eaff/src/renderer/culling_system.cpp) | Movement and camera rays query a 24 m grid of trunk footprints. Exact circle and segment intersections use the same footprints at every render LOD. The grid removes a tile's trunks when that tile unloads. |

The player drives terrain residency. The camera drives vegetation detail. Teleports replace queued terrain work before the next tile builds. The scheduler prioritizes nearby detail and missing ground before reducing the resolution of resident tiles.

Aetherion continues to use Biome Triad for biome materials, placement, and terrain heights. Three.js handles rendering and per-pass frustum culling. The Lumix C++ renderer, editor, physics and navigation have their own native runtime and assets.

## Upstream notice

The MIT License (MIT)

Copyright (c) 2013-9001 Mikulas Florek

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
