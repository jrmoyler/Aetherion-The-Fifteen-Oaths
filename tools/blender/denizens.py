"""Run blender -b -t 4 -P tools/blender/denizens.py from the repository root.
Coordinates are metres relative to the named joint in the GLB rest pose, +Z forward.
Each exported mesh shares a single vertex-shaded metal, textile or enamel finish.
"""
import bpy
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
        rows.append([p + data[3]*(cos(a)*w+sin(a)*flat*axis) for a in angles(sides)])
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
# Civil vestments. Fluted shoulder cape, bias-cut hem, paired piping and a clasp.
for i,key in enumerate(['warden','artisan','quartermaster','trainer','chronicler','oathkeeper']):
    if key in ('artisan','trainer','chronicler'):
        begin(key,'hips')
        # A pleated front panel hung from a pierced belt. Vary cut and
        # accessories so the profession reads even with a common dye.
        length = [.0,.55,0,.38,.65][i]
        for t,u,m in [(0,1,0),(.04,.09,1),(.87,.89,1),(.94,1,1)]:
            rows=[]
            for j in range(14):
                f=t+(u-t)*j/13
                row=[]
                for k in range(33):
                    a=(k/32-.5)*1.47
                    if i==3: a+=.53
                    radius=.227+.08*f+.009*cos(17*a)+.003*m
                    row.append((radius*sin(a),.115-f*(length-.11*abs(a)),radius*cos(a)))
                rows.append(row + [(x,y,z-.008) for x,y,z in reversed(row)])
            loft(rows,m)
        for a in range(-3,4):
            jewel(.048*a,.059,.242-.006*a*a,.011,.025,1)
        if i==4:
            # Leather folio, gilt hinges and an enamel catch.
            for j in range(3):
                x=-.198-j*.028
                sweep([(x,-.242,.09,.109),(x,.041,.09,.109)],1 if j==1 else 0,4,.96)
            for y in [-.19,-.014]:
                sweep([(-.205,y,.192,.016),(-.269,y,.192,.016)],1)
            jewel(-.25,-.1,.192,.021,.047)
        elif i==1:
            for j in range(4):
                x=(j-1.5)*.062
                sweep([(x,-.26,.247,.032),(x,-.155,.247,.032),(x,-.125,.247,.015),(x,-.098,.247,.019)],1)
                jewel(x,-.195,.27,.018,.048)
        else:
            for j in range(3):
                x=.074+.043*j
                jewel(x,.002,.24-.024*j,.023,.075)
        finish()
        continue
    begin(key,'spine2')
    length = [.15,.24,.19,.115,.27,.21][i]
    def mantle(t,offset=0):
        row=[]
        for a in angles(80):
            fold = .009*cos(16*a+t*.7)*t
            rx = .127+.191*sin(t*1.7)+fold+offset
            rz = .125+.092*sin(t*1.7)+fold+offset
            dip = .055*abs(sin(a))**3 + (.07*cos(a) if i in (1,2,3) else 0)
            row.append((rx*cos(a),.174-t*length-t*dip,-rz*sin(a)+.015))
        return row
    # Open underside and neck. Stitch just the annulus, not solid caps.
    for a,b,m in [(0,1,0),(.025,.105,1),(.79,.815,1),(.925,1,1)]:
        loft([mantle(a+(b-a)*k/8,.002*m) for k in range(9)],m)
        del buffers[m][1][-2:]
    y=.174-(length+.055)*.69
    arc(0,y,.227,.044,.008)
    jewel(0,y,.232,.028,.047)
    for s in signs:
        for j in range(3+i%3):
            x=s*(.058+.037*j)
            jewel(x,y+.014*j,.223-.007*j*j,.009,.019,1)
        if i in (0,5):
            for j in range([4,0,0,2,0,6][i]):
                plume((s*.16,.105,-.09),(s*(.24+.032*j),.32-.043*j,-.19),.036,(s*.018,.025,0),1 if i==0 else 0)
        else:
            for j in range(3):
                x=s*(.13+.045*j)
                sweep([(x,.09,-.11,.025),(x,.17,-.17,.025),(x,.22+.024*j,-.21,.023)],0)
                jewel(x,.23+.024*j,-.21,.024,.027,1 if i!=1 else 2)
    finish()

# Wild species. Crests sweep back from the skull, ridges follow the scapula.
for key in ['hound','boar','raptor','stag','drake','serpent','spider','treant','golem','construct','wraith','wisp']:
    begin(key,{'spider':'abdomen','wisp':'hips','boar':'chest'}.get(key,'head'))
    for s in signs:
        if key=='stag':
            for j in range(5):
                plume((s*(.09+.053*j),.19+.065*j,-.02),(s*(.23+.079*j),.33+.074*j,-.12),.035,(0,.038,0))
                jewel(s*(.15+.056*j),.24+.064*j,-.015,.014,.039)
        elif key in ('spider','boar','wisp'):
            h={'spider':.46,'boar':.18,'wisp':.26}[key]
            for j in range(5):
                z=-.04-j*.095
                jewel(s*.097,h-.05+.055*sin(j*.8),z,.077,.155+.05*sin(j*.8),1)
                jewel(s*.098,h+.055+.083*sin(j*.8),z,.028,.061)
        elif key in ('wraith','construct','golem','treant'):
            for j in range(3):
                plume((s*.09,.05,-.04),(s*(.24+.074*j),.53-.12*j,-.23),.065,(s*.032,.01,0))
        else:
            k={'hound':.8,'raptor':1,'drake':1.65,'serpent':1.1}[key]
            for j in range(5):
                plume((s*.071*k,(.074-.033*j)*k,0),(s*(.12+.014*j)*k,(.22-.064*j)*k,(-.39+.015*j)*k),.043*k,(s*.025*k,.02,0))
            jewel(s*.095*k,.057*k,.034*k,.016*k,.041*k)
    finish()

# Sovereigns. Each silhouette has a distinct centre of mass and negative space.
for key in ['furnace-wyrm-vahl','crimson-rite','abyssal-maw','mother-of-vials']:
    begin(key,'abdomen' if key=='mother-of-vials' else 'head')
    for s in signs:
        if key=='mother-of-vials':
            for j in range(5):
                x,z=s*(.24+.12*sin(j*.8)),-.12-.17*j
                h=.57+.26*sin(j*.8)
                sweep([(x*.5,.16,z,.07),(x,.4,z,.134),(x,h,z,.11),(x,h+.08,z,.055),(x,h+.17,z,.068)],1)
                jewel(x,h-.08,z+.074,.055,.112)
                jewel(x,h+.175,z,.055,.065)
        elif key=='abyssal-maw':
            for j in range(11):
                a=.22+j*.22
                plume((s*.09,-.16,-.08),(s*.74*sin(a),.72*cos(a)-.09,-.42),.088,(s*.05,.02,.09))
                jewel(s*.69*sin(a),.67*cos(a)-.09,-.37,.028,.055)
        elif key=='furnace-wyrm-vahl':
            for j in range(4):
                sweep([(s*.12,.1-j*.071,0,.117),(s*.39,.21-j*.13,-.15,.11),(s*.54,.38-j*.17,-.37,.065),(s*.47,.73-j*.23,-.51,.002)],1)
                jewel(s*.39,.24-j*.13,-.07,.037,.096)
        else:
            for j in range(8):
                plume((s*.09,.02,-.05),(s*(.32+.09*j),1-.158*j,-.75),.108,(s*.16,0,.04))
                jewel(s*(.34+.08*j),.78-.132*j,-.51,.024,.09)
    finish()

for key in ['glacier-librarian','thunderhead-colossus','geode-titan','gravemass','bulwark-prime','elder-graft-behemoth','hollow-chorus','seraph-last-light','absent-magistrate','the-unfolded','escapement-engine']:
    begin(key,'chest')
    if key in ('gravemass','escapement-engine','absent-magistrate','hollow-chorus'):
        r={'gravemass':1.56,'escapement-engine':1.04,'absent-magistrate':.77,'hollow-chorus':.86}[key]
        arc(0,.43,-.37,r,.043)
        arc(0,.43,-.37,r*.86,.016)
        for a in angles({'gravemass':9,'escapement-engine':36,'absent-magistrate':4,'hollow-chorus':7}[key]):
            x,y=r*cos(a),r*sin(a)
            if key=='hollow-chorus':
                jewel(x,.43+y,-.33,.158,.236,0)
                for s in signs:
                    jewel(x+s*.052,.46+y,-.185,.017,.044)
            elif key=='escapement-engine':
                if abs(sin(6*a)) < .01: jewel(x*.88,.43+y*.88,-.307,.038,.072)
                sweep([(x*.89,.43+y*.89,-.37,.055),(x*1.1,.43+y*1.1,-.37,.061)],1,4)
            else:
                jewel(x,.43+y,-.34,.126,.31,0)
                jewel(x,.43+y,-.24,.04,.16)
    for s in signs:
        if key=='seraph-last-light':
            for k in range(3):
                for j in range(8):
                    plume((s*.14,.32-k*.24,-.11),(s*(.83+j*.13),2.21-.176*j-k*.91,-.48),.118,(s*.015,.27,.06))
            if s==1: arc(0,.56,-.29,.56,.022)
        elif key=='elder-graft-behemoth':
            for j in range(6):
                x=s*(.42+j*.22)
                sweep([(s*.29,.21,-.08,.185),(x,.59,-.27,.09),(x*.89,1.15+.43*cos(j),-.36,.014)],0)
                for k in range(5):
                    plume((x,.57,-.26),(x+s*(k-2)*.17,1.08+.31*cos(k+j),-.19),.108,(0,.09,.02))
                jewel(x,.78+.19*cos(j*2),-.15,.041,.102)
        elif key=='the-unfolded':
            for j in range(7):
                x=s*(.64+.177*j)
                plume((s*.29,.18,-.17),(x,1.62-.223*j,-.44),.149,(0,0,.04))
                plume((s*.29,.16,-.17),(x,-1.12+.17*j,-.44),.116,(0,0,.04))
        elif key in ('glacier-librarian','thunderhead-colossus','geode-titan','bulwark-prime'):
            for j in range(6):
                x=s*(.39+.202*j)
                if key=='geode-titan':
                    jewel(x,.73,-.27,.236,.73+.36*cos(j*2),0)
                    jewel(x,.81,-.115,.094,.52+.28*cos(j*2))
                elif key=='thunderhead-colossus':
                    sweep([(s*.35,.31,-.29,.12),(x,.82,-.22,.114),(x-s*.18,1.02,-.21,.082),(x+s*.36,1.96-j*.21,-.23,.003)],1,5)
                    jewel(x,.83,-.12,.042,.13)
                else:
                    h=1.72-j*.145 if key=='glacier-librarian' else .94+.24*(j%2)
                    sweep([(s*.27,.11,-.22,.1),(x,.59,-.28,.155),(x,h,-.23,.146),(x,h+.17,-.21,.012)],0,4)
                    jewel(x,h-.23,-.095,.052,.24)
                    sweep([(x-.1,h-.025,-.119,.022),(x+.1,h-.025,-.119,.022)],1)
        elif key=='absent-magistrate':
            for j in range(4):
                x=s*(.52+.097*j)
                sweep([(x,.52,-.31,.045),(x,-.82+j*.14,-.32,.032)],0,4)
                jewel(x,-.82+j*.14,-.32,.048,.155)
    finish()

out=Path(__file__).resolve().parents[2]/'game/public/assets/denizens.glb'
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',export_vertex_color='ACTIVE',export_animations=False)
