"""From the repository root, run blender -b -t 2 -P tools/blender/saga_seal.py.

The central 404 px of game/public/icons/icon-512.png define a one-unit
medallion. Only the relief depth and back are inferred. Front faces +Z in
Three.js after export. No image planes or texture dependencies.
"""
from math import cos, sin, tau
from pathlib import Path
import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
output = Path(__file__).resolve().parents[2] / 'game/public/assets/saga-seal.glb'


def surface(name, color, metal, rough):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.metallic = metal
    mat.roughness = rough
    return mat


enamel = surface('Midnight', (.008, .013, .026), .12, .45)
gold = surface('Gilt', (.94, .62, .24), .62, .27)
bronze = surface('Inlay', (.19, .135, .064), .5, .44)


def finish(name, mat, width=0):
    obj = bpy.context.object
    obj.name = obj.data.name = name
    obj.data.materials.append(mat)
    if name in ('rim', 'fillet', 'rivet'):
        for face in obj.data.polygons:
            face.use_smooth = True
    if width:
        bevel = obj.modifiers.new('Coin edge', 'BEVEL')
        bevel.width, bevel.segments = width, 2
        bevel.limit_method = 'ANGLE'
    return obj


def group(parts, name):
    bpy.ops.object.select_all(action='DESELECT')
    for part in parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    bpy.context.object.name = name


def profile(name, paths, depth, z, mat):
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions, curve.fill_mode, curve.extrude = '2D', 'BOTH', depth / 2
    for path in paths:
        spline = curve.splines.new('POLY')
        spline.points.add(len(path) - 1)
        for pt, (x, y) in zip(spline.points, path):
            pt.co = (x - 256, 256 - y, 0, 1)
        spline.use_cyclic_u = True
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    obj.location.z = z
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    return finish(name, mat, min(depth / 4, 1.2))


def ring(name, radius, tube, z, mat):
    bpy.ops.mesh.primitive_torus_add(major_segments=64, minor_segments=6,
                                    major_radius=radius, minor_radius=tube, location=(0, 0, z))
    return finish(name, mat)


bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=201, depth=23)
finish('enamel', enamel, 4)
ring('rim', 199, 3, 11, gold)
group([ring('fillet', r, 1, 11.8, bronze) for r in (187, 135)], 'rings')
studs = []
for i in range(15):
    angle = i * tau / 15
    bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=5, radius=6.25,
                                        location=(177 * sin(angle), 177 * cos(angle), 12))
    studs.append(finish('rivet', gold))
group(studs, 'studs')


def rays(outer, inner):
    return [(256 + r * sin(i * tau / 30), 256 - r * cos(i * tau / 30))
            for i in range(30) for r in [outer if i % 2 == 0 else inner]]


profile('star', [rays(155, 38), rays(143, 35)], 1.2, 11.8, bronze)
profile('letter', [[(188, 360), (256, 141), (324, 360), (297, 360),
                    (283, 312), (229, 312), (215, 360)],
                   [(236, 289), (276, 289), (256, 218)]], 8, 15, gold)
profile('bar', [[(161, 369), (249, 369), (256, 361), (263, 369),
                 (351, 369), (351, 374), (263, 374), (256, 382),
                 (249, 374), (161, 374)]], 5, 13.5, gold)

for obj in bpy.context.scene.objects:
    obj.rotation_euler.x = tau / 4
    obj.location = (obj.location.x / 404, -obj.location.z / 404, obj.location.y / 404)
    for vertex in obj.data.vertices:
        vertex.co /= 404
    for modifier in obj.modifiers:
        modifier.width /= 404
bpy.ops.export_scene.gltf(filepath=str(output), export_format='GLB', export_apply=True,
                          export_animations=False, export_texcoords=False)
