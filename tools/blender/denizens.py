"""Run blender -b -t 4 -P tools/blender/denizens.py from the repository root.
Coordinates are metres relative to the named joint in the GLB rest pose, +Z forward.
Each exported mesh shares a single vertex-shaded metal, textile or enamel finish.
"""
import bpy
import os
import subprocess
import tempfile
import sys
from math import pi, sin, cos
from mathutils import Vector
from pathlib import Path

bpy.ops.wm.read_factory_settings(use_empty=True)
mats = []
for name, metallic, rough in [('weave', .12, .68), ('ormolu', .68, .34), ('inlay', .21, .25)]:
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bs = mat.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Metallic'].default_value = metallic
    bs.inputs['Roughness'].default_value = rough
    mats.append(mat)

def begin(key, bone):
    global buffers, prefix
    buffers = [([], [], []) for _ in mats]
    prefix = key + '__' + bone

def finish():
    for mat, (vertices, faces, shades) in zip(mats, buffers):
        if not vertices:
            continue
        name = prefix + '__' + mat.name
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([(x,-z,y) for x,y,z in vertices], [], faces)
        for polygon in mesh.polygons:
            polygon.use_smooth = True
        mesh.materials.append(mat)
        attr = mesh.color_attributes.new(name='patina', type='BYTE_COLOR', domain='POINT')
        for d, shade in zip(attr.data, shades):
            d.color = (shade, shade, shade, 1)
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)

def loft(rows, mat):
    verts, faces, shades = buffers[mat]
    n = len(rows[0])
    for j, row in enumerate(rows):
        base = len(verts)
        for i,p in enumerate(row):
            verts.append(p)
            shades.append(.66 + .29*j/(len(rows)-1) + .05*cos(i*2.4))
            if j:
                a,b = base+i,base+(i+1)%n
                faces.append((a-n,b-n,b,a))
    faces.extend([tuple(reversed(range(base-n*(len(rows)-1),base-n*(len(rows)-2)))),tuple(range(base,base+n))])

def sweep(path, mat=1, sides=7, flat=1):
    rows = []
    points = [Vector(p[:3]) for p in path]
    axis = Vector((0,0,1))
    for j, (p, data) in enumerate(zip(points,path)):
        t = (points[min(j+1,len(path)-1)]-points[max(j-1,0)]).normalized()
        if abs(t.dot(axis))>.995:
            axis = t.orthogonal().normalized()
        w = t.cross(axis).normalized()
        axis = w.cross(t)
        rows.append([p + data[3]*(cos(a)*w+sin(a)*flat*axis) for a in reversed(angles(sides))])
    loft(rows, mat)

def angles(n):
    return [i*2*pi/n for i in range(n)]

def jewel(x,y,z,r,h,mat=2):
    sweep([(x,y-h,z,.002),(x,y-.16*h,z,r),(x,y+.4*h,z,.85*r),(x,y+h,z,.001)],mat,5)

def arc(x,y,z,r,width,mat=1,start=0,end=2*pi):
    sweep([(x+r*cos(a),y+r*sin(a),z,width) for a in [start+(end-start)*i/48 for i in range(49)]],mat,6)

def plume(start,end,width,bend,mat=0):
    a,b = Vector(start),Vector(end)
    def line(t):
        return a.lerp(b,t)+Vector(bend)*sin(t*pi)
    sweep([(*line(t),width*f) for t,f in [(0,.32),(.25,.96),(.55,1),(.83,.54),(1,.012)]],mat,5,.32)
    sweep([(*(line(t)+Vector((0,0,.29*width))),width*f) for t,f in [(0,.13),(.33,.105),(.68,.07),(.94,.01)]],1,4)

signs = [-1,1]
folder = Path(__file__).resolve().parent
sys.path.insert(0, str(folder))
for module in ('residents.py', 'crests.py'):
    path = folder / module
    exec(compile(path.read_text(), str(path), 'exec'))

from denizen_surfaces import prepare_finishes
prepare_finishes(mats)

out=Path(__file__).resolve().parents[2]/'game/public/assets/denizens.glb'
# Keep named nodes and unused UV channels (runtime materials use these).
# Floating point positions avoid adding quantization transforms to joint offsets.
with tempfile.TemporaryDirectory() as temp:
    raw = Path(temp) / 'raw.glb'
    packed = Path(temp) / 'packed.glb'
    bpy.ops.export_scene.gltf(filepath=str(raw), export_format='GLB',
                              export_vertex_color='ACTIVE', export_animations=False)
    subprocess.run([os.environ.get('GLTFPACK', 'gltfpack'), '-cc', '-kn', '-kv',
                    '-vpf', '-vtf', '-vp', '16', '-vt', '16',
                    '-i', str(raw), '-o', str(packed)], check=True)
    out.write_bytes(packed.read_bytes())
