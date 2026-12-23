# Open-source tools behind the characters

| Project | Licence | What Aetherion uses |
| --- | --- | --- |
| [Humanoit](https://github.com/azakhary/humanoit) | MIT | Studied for facial zones and skin relief. No code, models or data copied. |
| [charbaby](https://github.com/directed-games/charbaby) | MIT | Approach to eyes (iris seen through a refracting cornea) and to skin zones, rewritten in `src/three/character/head.js`. |
| [Mesh2Hair](https://github.com/vibegameengine/mesh-2-hair) | MIT | Approach to splitting a lock into tapering strands, rewritten in `src/three/character/sheets/material.js`. Its optional GPL solver is not used. |
| [Handcraft](https://github.com/kevintngo/handcraft) | MIT | Finger motion of twelve takes: `src/three/character/sheets/hand-bank.generated.js`. |
| [Motion Lab](https://patch.gg/blendi/motion-lab) | MIT (source) | Joint motion of eight body moves: `src/three/motion-bank.generated.js`. No mesh, texture or footage. |

The licence texts ship with the game in `game/public/licenses/character-tools.txt`.

Motion Lab's notices say its reference footage and characters are AI-generated and that its MIT licence covers the
source and documentation. If that matters for a release, remove moves from the `MOVES` table in `bake_moves.py`
and re-bake: heroes fall back to their authored clips for any move the bank lacks.

## Re-baking

Both banks are written by Blender (5.3.1 was used). Never edit the generated files.

```sh
# DIR holds the performer GLBs exported from Motion Lab (Ninja.glb, Vigil.glb)
blender --background --python tools/blender/motion/bake_moves.py -- DIR game/src/three/motion-bank.generated.js
blender --background --python tools/blender/motion/bake_hands.py -- hands.glb game/src/three/character/sheets/hand-bank.generated.js
```

`src/three/motion-moves.js` lays a take on each hero's own skeleton, keeps the feet on the ground and lines the blow up
with the combat timing. `src/three/character/sheets/digits.js` plays the hand takes.
