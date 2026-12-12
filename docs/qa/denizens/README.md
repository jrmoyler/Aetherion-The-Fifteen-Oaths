# Aetherion cast review

[Sanctuary roles](residents.jpg) · [All 60 encounters, grouped by Oath](creatures.jpg)

These are Chromium captures of the Three.js body factory under common studio lighting. Each cell is framed individually. Compare silhouettes and materials here, and judge encounter scale and readability in the world. Each row of the creature sheet ends with that Oath's boss.

## Construction

The native character and creature rigs retain their geometry, skeletons and clips. The four imported KayKit residents have been retired. The six civic roles draw from the same two bodies as the local Oath, with stable identity variations, unarmed tailoring and attached regalia. The first visit may download the second discipline's full character file. The optional shared Blender file contains only original fittings. Rebuild from the repository root with Blender 4.3.

```sh
blender -b -t 4 -P tools/blender/denizens.py
node --test game/src/three/{integration,model-contract,realmCreatures}.test.mjs
```

Parts are named for the role, archetype or boss ID, the attachment joint and the material. Each set adds up to three meshes. Bone attachment keeps rigid details aligned during animation. Long panels do not simulate cloth or collisions. Ambient animals keep their instanced geometry and animation with realm markings painted from the original vertex colors.

## Remaining review

Inspect close conversation poses across the fifteen costume sets for clipping, especially high collars and waist props. Check boss outlines against bright ability effects. Verify crowd frame time and first-load cost on physical mobile hardware.
