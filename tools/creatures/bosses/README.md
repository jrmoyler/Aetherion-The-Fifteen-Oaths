# The fifteen Oath bosses

    BOSS_CACHE=/some/dir python3 tools/creatures/bosses/build.py [id part ...]

Needs numpy, scipy and Pillow. `DRAFT=1` paints at half size. About a minute a boss. Writes
`game/public/assets/creatures/bosses/<id>.glb` and the manifest beside it.

Each boss is one sculpt from a free library, made into a creature of this game:

1. **Source** (`sources.json`): fetched once and checked by sha256. All fifteen are from the mint.gg free 3D library, CC0 1.0.
2. **Rig** (`rig.py`, joints in `cast.py`): the sculpt is hung on the skeleton of its creature family (same joint names), so
   the runtime, the strikes and the code-driven motion work unchanged. Weights are measured through the inside of the body, so
   a sleeve that hangs by a coat does not pull the coat. Staffs and shoulder pods are bound to one joint (`held`, `bolted`).
3. **Clips**: the family's seven takes, carried over joint by joint with the same length and the same contact frame. The
   seraph's wings have a flap of their own; the chorus holds its scythe with both hands (`grip`).
4. **Paint** (`paint.py`): colour, roughness, metal and relief for the Oath, painted in the space of the body, and a map of
   what glows. The game drives that map with the fight (`src/three/creature/bossSkin.js`, `patchSculpt`).

What grows, burns, turns and falls off is not in the file: see `src/three/creature/bosses.js`.

| Boss | Sculpt |
| --- | --- |
| furnace-wyrm-vahl | [Black Dragon](https://mint.gg/free-3d-models/black-dragon) |
| glacier-librarian | [Lich Undead Sorcerer](https://mint.gg/free-3d-models/lich-undead-sorcerer) |
| thunderhead-colossus | [Battle Robot](https://mint.gg/free-3d-models/battle-robot) |
| abyssal-maw | [Sea Serpent Monster](https://mint.gg/free-3d-models/sea-serpent-monster) |
| geode-titan | [Stone Golem](https://mint.gg/free-3d-models/stone-golem) |
| hollow-chorus | [Grim Reaper Character](https://mint.gg/free-3d-models/grim-reaper-character) |
| elder-graft-behemoth | [Treant Tree Creature](https://mint.gg/free-3d-models/treant-tree-creature) |
| mother-of-vials | [Giant Spider Monster](https://mint.gg/free-3d-models/giant-spider-monster) |
| seraph-last-light | [Angel with White Wings](https://mint.gg/free-3d-models/angel-with-white-wings) |
| gravemass | [Giant Kaiju Monster](https://mint.gg/free-3d-models/giant-kaiju-monster) |
| absent-magistrate | [Hades Greek God](https://mint.gg/free-3d-models/hades-greek-god) |
| crimson-rite | [Wyvern Creature](https://mint.gg/free-3d-models/wyvern-creature) |
| the-unfolded | [Insectoid Alien](https://mint.gg/free-3d-models/insectoid-alien) |
| escapement-engine | [Giant Robot](https://mint.gg/free-3d-models/giant-robot) |
| bulwark-prime | [Heavy Combat Mech](https://mint.gg/free-3d-models/heavy-combat-mech) |
