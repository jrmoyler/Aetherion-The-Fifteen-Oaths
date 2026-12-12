"""Blender 5.3.1: render the baked art mesh from the turnaround angles for review.

blender -b --factory-startup -noaudio --python-exit-code 1 -P render_art.py -- bake_dir out.png [height]
"""
import sys
from math import radians
from pathlib import Path
import numpy as np
import bpy

args = sys.argv[sys.argv.index('--') + 1:]
d, out = Path(args[0]), args[1]
H = float(args[2]) if len(args) > 2 else 2.04
ZOOM = [float(x) for x in args[3].split(',')] if len(args) > 3 else None  # centre height, frame height
z = np.load(d / 'low.npz')
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
pos = z['pos'][:, [0, 2, 1]] * [1, -1, 1]            # glTF Y-up -> Blender Z-up
lv, tri, uv = z['loop_vert'], z['tri'], z['uv']
me = bpy.data.meshes.new('m'); me.vertices.add(len(pos)); me.vertices.foreach_set('co', pos.ravel())
fv = lv[tri]
me.loops.add(fv.size); me.loops.foreach_set('vertex_index', fv.ravel())
me.polygons.add(len(tri)); me.polygons.foreach_set('loop_start', np.arange(0, fv.size, 3)); me.polygons.foreach_set('loop_total', np.full(len(tri), 3))
me.update()
ul = me.uv_layers.new(); ul.data.foreach_set('uv', uv[tri].ravel())
for p in me.polygons: p.use_smooth = True
ob = bpy.data.objects.new('hero', me); sc.collection.objects.link(ob)
mat = bpy.data.materials.new('m'); mat.use_nodes = True; nt = mat.node_tree
bs = nt.nodes['Principled BSDF']; t = nt.nodes.new('ShaderNodeTexImage')
t.image = bpy.data.images.load(str(d / 'albedo.png')); nt.links.new(t.outputs[0], bs.inputs['Base Color'])
bs.inputs['Roughness'].default_value = .75
me.materials.append(mat)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .56, .58, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .9
for rot, e in (((50, 0, 30), 2.2), ((60, 0, 200), 1.0)):
    l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'SUN')); l.data.energy = e
    l.rotation_euler = [radians(a) for a in rot]; sc.collection.objects.link(l)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = ZOOM[1] if ZOOM else H * 1.08
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.render.resolution_x = 330 if not ZOOM else 400; sc.render.resolution_y = 600 if not ZOOM else 400
sc.render.film_transparent = False
frames = []
for az in (0, 45, 90, 180, 270):
    a = radians(az)
    # Azimuth toward the character's right (-X glTF = -X Blender); front faces glTF +Z = Blender -Y.
    dirv = np.array([-np.sin(a), -np.cos(a), 0.])
    cam.location = (dirv * 6) + np.array([0, 0, ZOOM[0] if ZOOM else H / 2])
    cam.rotation_euler = (radians(90), 0, np.arctan2(dirv[0], -dirv[1]))
    f = f'/tmp/_art_{az}.png'; sc.render.filepath = f; bpy.ops.render.render(write_still=True); frames.append(f)
imgs = [bpy.data.images.load(f) for f in frames]
W = sum(i.size[0] for i in imgs); Hh = imgs[0].size[1]
canvas = np.zeros((Hh, W, 4), np.float32); x = 0
for i in imgs:
    px = np.array(i.pixels[:], np.float32).reshape(i.size[1], i.size[0], 4)
    canvas[:, x:x + i.size[0]] = px; x += i.size[0]
o = bpy.data.images.new('o', W, Hh); o.pixels = canvas.ravel(); o.filepath_raw = out; o.file_format = 'PNG'; o.save()
print('RENDERED', out)
