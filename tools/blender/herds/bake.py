"""Refine the actual Biome Triad geometry in Blender. Run via estates/bridge.py herds."""
import json
import math
from pathlib import Path
import subprocess
import bpy
import bmesh
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[2] / 'game/public/assets/herds.glb'
STOCK = json.loads(subprocess.check_output(['node', str(HERE / 'source.mjs')]))
bpy.ops.wm.read_factory_settings(use_empty=True)


def triples(data):
    return [tuple(data[i:i+3]) for i in range(0, len(data), 3)]


def sculpt(name, data):
    # The source is Y up. Stay in these axes through export.
    pts = [Vector(x) for x in triples(data['p'])]
    colors = [Vector(c) if None not in c else Vector((.36, .27, .16)) for c in triples(data['c'])]
    faces = triples(data['i'])
    tree = BVHTree.FromPolygons(pts, faces, all_triangles=True)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(pts, [], faces)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    b = bmesh.new()
    b.from_mesh(mesh)
    bmesh.ops.remove_doubles(b, verts=list(b.verts), dist=.00001)
    bmesh.ops.holes_fill(b, edges=[e for e in b.edges if e.is_boundary])
    bmesh.ops.recalc_face_normals(b, faces=list(b.faces))
    r, length, leg, head = (data[k] for k in ('r', 'body', 'leg', 'head'))
    k = data.get('k')
    domestic = name in ('brown', 'cow', 'sheep')
    if k:
        skull = Vector((0, 2.25*k, 1.58*k))
        nose = Vector((0, (1.8 if k == 1 else 1.95)*k, 2.35*k))
    else:
        skull = Vector((0, data['pivotY'] + data['neck']*math.sin(data['neckA']),
                        data['pivotZ'] + data['neck']*math.cos(data['neckA'])))
        nose = skull + Vector((0, -.45 if domestic else -.5, .9 if domestic else .88))*head

    def shape(center, radii, tilt=0, axis='X', rings=8):
        mat = Matrix.Translation(center) @ Matrix.Rotation(tilt, 4, axis) @ Matrix.Diagonal((*radii, 1))
        return bmesh.ops.create_uvsphere(b, u_segments=12, v_segments=rings, radius=1, matrix=mat)['verts']

    # Build up the gaskins, haunches, chest, jaw and pinnae before fusing the seams.
    cheek = .39 if k else .365 if domestic else .32
    shape(skull.lerp(nose, .18), (cheek*r, .36*r, .43*r), .41)
    shape(skull.lerp(nose, .76), (.205*r, .2*r, .33*head), .45)
    muzzle = .29 if domestic or k else .22
    shape(nose, (muzzle*r, .208*r, .163*head), .45)
    shape(skull.lerp(nose,.52), (.28*r,.255*r,.51*head),.46)
    if k == 1:
        shape((0, 1.948, 1.735), (.112,.26,.115), -.22)
    neck = Vector((0, 2.04*k, .98*k)) if k else Vector((0,data["pivotY"],data["pivotZ"]))
    length_neck = (skull-neck).length
    shape(neck.lerp(skull,.31), (.51*r,.63*r,length_neck*.59),
          -math.atan2(skull.y-neck.y, skull.z-neck.z))
    shape((0,leg+.86*r,-length*.42),(.89*r,.87*r,.34*length))
    shape((0,leg+.8*r,length*.34),(.84*r,.87*r,.26*length))
    for side in [-1, 1]:
        shape(skull + Vector((.34*side, .31, -.075))*r, (.104*r, .39*r, .077*r),
              -side*(1.19 if domestic else .81), 'Z')
        for end in [-1, 1]:
            x = side * (.48 if domestic else .47)*r
            z = end * (.38 if k else .36) * length
            shape((x, leg+.45*r, z), (.34*r, .79*r, (.51 if end < 0 else .39)*r),
                  .19 if end < 0 else -.13)
            # Find each hoof on its actual, sometimes staggered leg.
            tip = [v for v in pts if v.y < leg*.1 and v.x*side > 0 and v.z*end > 0]
            if tip:
                center = sum(tip, Vector())/len(tip)
                center.y = .086*r
                center.z += .04*r
                shape(center, (.146*r, .13*r, .204*r), -.16)
    b.to_mesh(mesh)
    b.free()
    mesh.remesh_voxel_size = r*.036
    bpy.ops.object.voxel_remesh()
    for kind, props in [('SMOOTH', dict(factor=.69, iterations=10)),
                        ('DECIMATE', dict(ratio=min(1, (5000 if k else 3960) / (2*len(mesh.polygons)))))]:
        mod = obj.modifiers.new('Fit', kind)
        for key, value in props.items():
            setattr(mod, key, value)
        bpy.ops.object.modifier_apply(modifier=mod.name)

    b = bmesh.new()
    b.from_mesh(mesh)
    bmesh.ops.triangulate(b, faces=list(b.faces))
    b.normal_update()
    dye = b.verts.layers.float_color.new('coat')
    for v in b.verts:
        p = v.co
        q, _, face, _ = tree.find_nearest(p)
        ids = faces[face]
        c = barycentric_transform(q, *[pts[i] for i in ids], *[colors[i] for i in ids])
        if not all(math.isfinite(x) for x in c):
            c = colors[ids[0]]
        if name == 'sheep' and p.z < .5 and p.y > .31:
            p += v.normal * (.012 * math.sin(p.x*70+p.y*53) * math.sin(p.z*78-p.y*45))
        p.y = max(0, p.y)
        if (p-nose).length < muzzle*r*1.05:
            c *= .23
        if p.y < .18*r:
            c = Vector((.039, .028, .019))
        shade = .84 + .16*v.normal.y
        v[dye] = (*[min(1, max(.003, a*shade)) for a in c], 1.)
    # Socket, dark wet limbus, corneal glint, and nostril on each side.
    for side in [-1, 1]:
        eye = skull.lerp(nose,.23) + Vector((side*(cheek-.018),.104,.028))*r
        for center, radii, pigment in [
            (eye, (.032,.078,.114), (.105,.061,.037)),
            (eye + Vector((side*.018,0,.005))*r, (.044,.052,.068), (.012,.007,.004)),
            (eye + Vector((side*.061,.019,.024))*r, (.01,.014,.014), (.83,.86,.87)),
            (nose + Vector((side*(muzzle-.024),.031,.093))*r, (.04,.051,.081), (.019,.012,.009))
        ]:
            for v in shape(center, [s*r for s in radii], .38, rings=5):
                v[dye] = (*pigment, 1.)
    b.to_mesh(mesh)
    b.free()
    for poly in mesh.polygons:
        poly.use_smooth = True
    mesh.update()
    print(name, len(mesh.vertices), len(mesh.polygons))
    obj.select_set(False)


for species, source in STOCK.items():
    sculpt(species, source)
bpy.ops.export_scene.gltf(filepath=str(OUT), export_format='GLB', export_yup=False,
                         export_vertex_color='ACTIVE', export_materials='NONE', export_animations=False)
print(OUT, OUT.stat().st_size)
