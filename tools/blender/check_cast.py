"""Run with blender -b -t 4 --python-exit-code 1 -P tools/blender/check_cast.py."""
from pathlib import Path
import bpy
import numpy as np


def check(file):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(file))
    objects = bpy.context.scene.objects
    arm, = [o for o in objects if o.type == 'ARMATURE']
    skins = [o for o in objects if o.type == 'MESH' and o.find_armature() == arm]
    actions = list(bpy.data.actions)
    assert skins and len(actions) >= 6, file
    for action in actions:
        arm.animation_data.action = action
        # The importer may create several slots on a layered action.
        if not arm.animation_data.action_slot:
            arm.animation_data.action_slot = action.slots[0]
        bpy.context.scene.frame_set(round(sum(action.frame_range) / 2))
        graph = bpy.context.evaluated_depsgraph_get()
        for skin in skins:
            vertices = skin.evaluated_get(graph).data.vertices
            xyz = np.empty(len(vertices)*3, dtype=np.float32)
            vertices.foreach_get('co', xyz)
            assert np.isfinite(xyz).all() and np.abs(xyz).max() < 20, (file, action.name)
    print('CHECKED', file.stem, len(actions), flush=True)
    return len(actions)


root = Path(__file__).resolve().parents[2] / 'game/public/assets'
files = sorted(p for folder in ('characters', 'creatures') for p in (root / folder).glob('*.glb'))
assert len(files) >= 53
print('POSES', sum(map(check, files)))
