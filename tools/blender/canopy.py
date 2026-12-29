"""Open arcade, silk and enamel for All Roads. Blender 5.3.1.
Run from repo root with blender -b --factory-startup -P tools/blender/canopy.py.
Model origin is the centre of the 8.86 m span at the spring line. +Z up.
"""
from math import cos,sin,tau,pi,sqrt
from pathlib import Path

import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
positions,colours,uv,faces=[],[],[],[]
gold=(.99,.81,.42)
bronze=(.64,.39,.21)
pearl=(1,.94,.78)
verdigris=(.27,.71,.66)


def point(p,tint,u,v):
    positions.append(p)
    colours.append(tint)
    uv.append((u,v))


def grid(offset,w,h,wrap=True):
    for j in range(h):
        row=offset+w*j
        for i in range(w if wrap else w-1):
            a,b=row+i,row+(i+1)%w
            faces.append((a,b,b+w,a+w))


def cord(points,r,tint,k=11):
    """Transport the sweep frame so curls have continuous normals."""
    offset=len(positions)
    path=list(map(Vector,points))
    along=[0]
    for a,b in zip(path,path[1:]): along.append(along[-1]+(b-a).length)
    axis=None
    for i,p in enumerate(path):
        t=(path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
        axis=(t.orthogonal() if axis is None else axis-t*axis.dot(t)).normalized()
        b=t.cross(axis)
        v=i/(len(path)-1)
        radius=r(v) if callable(r) else r
        for j in range(k):
            a=tau*j/k
            point(p+radius*(axis*cos(a)+b*sin(a)),tint,j/k*tau*radius,along[i])  # metres
    grid(offset,k,len(path)-1)


def lathe(x,y,z,profile,tint,k=24):
    offset=len(positions)
    for j,(h,r) in enumerate(profile):
        for i in range(k):
            a=i*tau/k
            point((x+r*cos(a),y+r*sin(a),z+h),tint,i/k*tau*max(q for _,q in profile),h)
    grid(offset,k,len(profile)-1)


def output(name):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(positions,[],faces)
    mesh.update()
    bpy.context.collection.objects.link(bpy.data.objects.new(name,mesh))
    layer=mesh.uv_layers.new()
    tint=mesh.color_attributes.new(name='Tint',type='BYTE_COLOR',domain='POINT')
    for col,c in zip(tint.data,colours):
        col.color_srgb=(*c,1)
    for i,loop in enumerate(mesh.loops):
        layer.data[i].uv=uv[loop.vertex_index]
    for poly in mesh.polygons:
        poly.use_smooth=True
    for seq in (positions,colours,uv,faces):
        seq.clear()


# Bowed beam and hammered bronze strips. Each spring line has an acanthus curl.
for y,r,c in [(0,.14,(.24,.15,.12)),(.109,.05,gold),(-.109,.05,gold)]:
    cord([(4.43*cos(i*pi/72),y,2.86*sin(i*pi/72)) for i in range(73)],r,c)
for s in (-1,1):
    x=s*4.43
    lathe(x,0,0,[(-.36,.16),(-.24,.29),(-.16,.22),(.04,.32),(.16,.32),(.45,.11)],gold)
    cord([(x,0,.05),(x,0,3.24)],.113,bronze)
    lathe(x,0,3.23,[(-.35,.09),(-.21,.25),(-.04,.11),(.14,.17),(.5,.005)],gold)
    cord([(s*(4.43-4.42*i/64),0,.22+3.41*sqrt(i/64)) for i in range(33)],.069,gold)
    for k in range(1,5):
        a=(k+.3)*pi/10
        X,H,T=4.43*cos(a),2.86*sin(a),.22+3.41*sqrt(1-cos(a))
        cord([(X*s,0,H),((X-.18)*s,0,(H+T)/2),(X*s,0,T),((X+.18)*s,0,(H+T)/2),(X*s,0,H)],.037,pearl)
    cord([(s*(3.78+.65*(1-i/70)*cos(tau*i/42)),0,1.71+.65*(1-i/70)*sin(tau*i/42)) for i in range(70)],lambda t:.071-.051*t,gold)
for r,tint in [(.45,bronze),(.33,gold)]:
    cord([(r*cos(tau*i/48),-.09,3.25+r*sin(tau*i/48)) for i in range(49)],.047,tint)
for j in range(8):
    a=tau*j/8
    cord([(0,-.06,3.25),(.3*cos(a),-.09,3.25+.3*sin(a))],.038,pearl)
output('Arcade')


def silk(u,v):
    fullness=sin(u*pi)
    return (8.86*(u-.5),fullness*(.09*sin(u*31*pi+v*2)+.19*sin(v*9)+.29*v),
            -.79*fullness-(.08+fullness*(.87+.14*cos(tau*4*u)))*v)


for j in range(17):
    v=j/16
    for i in range(97):
        u=i/96
        tone=.92+.07*cos(7*v+22*u)
        point(silk(u,v),(tone,tone,tone),u*5,v)
grid(0,97,16,False)
output('Silk')
for v in (0,.78,.97):
    cord([silk(i/96,v) for i in range(97)],.029 if v!=.78 else .014,gold if v else bronze)
for i in range(1,16):
    x,y,z=silk(i/16,1)
    h=.21 if i%2 else .35
    lathe(x,y,z,[(-h,.017),(-h+.02,.045),(-.106,.016),(-.067,.048),(-.026,.025),(0,.014)],gold,10)
output('SilkHem')

for r in [.61,.92,.98]:
    cord([(r*cos(i*tau/72),r*sin(i*tau/72),0) for i in range(73)],.019,gold if r!=.92 else bronze,4)
for j in range(16):
    a=tau*j/16
    r=.86 if j%2==0 else .54
    cord([(k*cos(a+w),k*sin(a+w),.009) for k,w in [(.13,0),(.39,.156),(r,0),(.39,-.156),(.13,0)]],.018,pearl if j%2 else gold,4)
output('Windrose')

lathe(0,0,0,[(-1.45,.006),(-1.31,.084),(-1.23,.063),(-1.18,.22),(-1.1,.18),(-.71,.41),(-.38,.22),(-.29,.1),(-.11,.045),(0,.045)],verdigris,32)
for i in range(8):
    a=tau*i/8
    cord([(r*cos(a),r*sin(a),h) for h,r in [(-1.24,.07),(-1.16,.22),(-1.09,.23),(-.71,.43),(-.38,.25),(-.29,.11)]],.024,gold)
for h,r in [(-.39,.27),(-.74,.44),(-1.11,.27)]:
    lathe(0,0,h,[(-.048,r*.9),(-.03,r),(.03,r),(.048,.89*r)],gold,32)
output('Pendant')

bpy.ops.export_scene.gltf(filepath=str((Path(__import__('os').environ.get('DISTRICT_OUT','game/public/districts'))/'Canopy.glb').resolve()),
    export_format='GLB',export_materials='NONE',export_vertex_color='ACTIVE',
    export_all_vertex_colors=True,export_attributes=True,export_animations=False,export_yup=True)
