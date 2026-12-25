"""Author the two walks in metres. +Y here becomes north (-Z) in glTF."""
from pathlib import Path
from math import pi, tau, cos, sin
from mathutils import Vector
import bpy
import random
import sys
import gzip

HERE = Path(__file__).parent
OUT = HERE.parents[2] / "game/public/assets/estates"
place, mode = sys.argv[-2:]
solar = place == 'sun'
random.seed(791 if solar else 370)
r = random.uniform
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
COLORS = {
    "timber": (.40,.23,.12), "bank": (.32,.35,.24), "path": (.55,.53,.50),
    "cedar": (.11,.041,.018), "lacquer": (.46,.048,.016), "tile": (.05,.065,.08),
    "iron": (.024,.031,.036), "paper": (1,.45,.084), "plaster": (.76,.67,.46),
    "reed": (.25,.19,.077), "moss": (.052,.105,.024), "fern": (.145,.255,.054),
    "ember": (.65,.063,.009), "copper": (.82,.23,.021), "wine": (.275,.014,.008),
    "bark": (.062,.045,.034), "porcelain": (.84,.795,.673), "brass": (.62,.32,.075),
    "sunblind": (.52,.37,.19), "shade": (.018,.074,.107), "cell": (.023,.077,.126), "glass": (.056,.235,.24), "jade": (.012,.119,.091)
}
materials = {}
for key, color in COLORS.items():
    mat = materials[key] = bpy.data.materials.new(key)
    mat.diffuse_color = (*color, 1)
    mat.metallic = .43 if key=='glass' else .78 if key in ('iron','brass','cell') else 0
    mat.roughness = .19 if key in ('glass','cell') else .38 if key in ('tile','lacquer','brass') else .74
    if key == 'sunblind':
        mat.use_nodes = True
        shader = mat.node_tree.nodes.get('Principled BSDF')
        shader.inputs['Emission Color'].default_value = (1,.57,.25,1)
        shader.inputs['Emission Strength'].default_value = .48
    if key == 'paper':
        mat.use_nodes = True
        shader = mat.node_tree.nodes.get('Principled BSDF')
        shader.inputs['Emission Color'].default_value = (1,.32,.047,1)
        shader.inputs['Emission Strength'].default_value = 4.3

batches = {}
templates = {}
survey = []
def face(mat, points):
    verts, faces = batches.setdefault(mat, ([], []))
    faces.append(tuple(range(len(verts), len(verts)+len(points))))
    verts.extend(points)

def box(m,x,y,z,w,d,h):
    ring = [(x-w/2,y-d/2),(x+w/2,y-d/2),(x+w/2,y+d/2),(x-w/2,y+d/2)]
    ends = [[(a,b,z+k*h/2) for a,b in ring] for k in (-1,1)]
    skin(m,*ends)

def skin(m,a,b,closed=True):
    if closed:
        face(m,a[::-1])
        face(m,b)
    for i in range(len(a)):
        face(m,[a[i-1],a[i],b[i],b[i-1]])

def branch(m,p,q,ra,rb=None,n=7):
    v = Vector(q)-Vector(p)
    turn = v.to_track_quat('Z','Y')
    def ring(o,rad):
        return [tuple(Vector(o)+turn@Vector((rad*cos(t*tau/n),rad*sin(t*tau/n),0))) for t in range(n)]
    skin(m,ring(p,ra),ring(q,rb if rb else ra))

def disc(m,x,y,h,radius,thick,n=20):
    branch(m,(x,y,h-thick/2),(x,y,h+thick/2),radius,n=n)

def compile_model(label):
    parts = []
    for key,(v,f) in batches.items():
        mesh = bpy.data.meshes.new(label+'-'+key)
        mesh.from_pydata(v,[],f)
        mesh.update()
        mesh.materials.append(materials[key])
        if key in ('path','bank','timber','lacquer','cedar'):
            uv = mesh.uv_layers.new()
            for poly in mesh.polygons:
                a,b,c = map(abs,poly.normal)
                axes = (0,1) if c >= max(a,b) else (1,2) if a>b else (0,2)
                for li in poly.loop_indices:
                    xyz = mesh.vertices[mesh.loops[li].vertex_index].co
                    uv.data[li].uv = tuple(xyz[j]/(3 if key=='timber' else 4.2) for j in axes)
        parts.append(mesh)
    batches.clear()
    templates[label] = parts

def put(label,x=0,y=0,z=0,yaw=0,scale=1):
    if label.startswith(('Machiya','Gate','Heliotrope','Canopy')):
        survey.append([label,round(x,3),round(-y,3),round(scale,3)])
    for mesh in templates[label]:
        obj = bpy.data.objects.new(mesh.name,mesh)
        scene.collection.objects.link(obj)
        obj.location = (x,y,z)
        obj.rotation_euler.z = yaw
        obj.scale = (scale,)*3

def lantern(x,y,z):
    last = None
    for i in range(13):
        f = i/12
        radius = .133+.095*sin(pi*f)**.58
        ring = [(x+radius*cos(t*tau/16),y+radius*sin(t*tau/16),z-.328+f*.656) for t in range(16)]
        if last:
            skin('paper',last,ring,False)
        last=ring
        if i in (0,12):
            disc('iron',x,y,z-.328+f*.656,.155,.079)
        elif i%2 == 0:
            disc('cedar',x,y,z-.328+f*.656,radius+.003,.008)
    branch('reed',(x,y,z+.36),(x,y,z+.58),.016)

def torii():
    for x in (-2.68,2.68):
        disc('bank',x,0,.15,.48,.5,8)
        disc('iron',x,0,.57,.355,.7)
        branch('lacquer',(x,0,.6),(.95*x,0,6.02),.305,.224,16)
        for h in (1,4.25,5.73):
            disc('brass',x*(1-.009*h),0,h,.316,.06)
        disc('iron',x*.95,0,5.84,.435,.22)
        lantern(x*.69,0,3.96)
    box('lacquer',0,0,4.71,7.45,.38,.34)
    box('lacquer',0,0,5.29,.56,.31,.94)
    box('brass',0,-.23,5.31,.68,.1,1.09)
    box('iron',0,-.295,5.31,.59,.08,1.01)
    for i in range(3):
        branch('brass',(0,-.34,5.03+i*.27),(0,-.37,5.03+i*.27),.101,n=4)
    for m,width,h,t in [('lacquer',4.14,5.99,.3),('iron',4.4,6.23,.24),('brass',4.4,6.349,.022)]:
        for i in range(-14,14):
            ends=[]
            for j in (i,i+1):
                f=j/14
                ends.append([(f*width,d,h+.42*f**4+k*t) for d,k in [(-.4,-.5),(.4,-.5),(.4,.5),(-.4,.5)]])
            skin(m,*ends,False)
    for i in range(-15,15):
        def cord(j): return (j*.163,-.28,3.91+.46*(j/15)**2)
        branch('reed',cord(i),cord(i+1),.048)
        if i%5==0 and abs(i)<14:
            x,y,z=cord(i)
            for k in range(3):
                box('plaster',x+(.06 if k%2 else 0),y,z-.077-k*.119,.124,.017,.146)

def house(storeys):
    # Front is local -Y. Hip gables, lifted eaves, ridge caps and dark gutters.
    box('bank',0,0,.08,7.84,6.46,.62)
    for level in range(storeys):
        z = .38+level*2.8
        box('plaster',0,0,z+1.37,7.2,5.9,2.74)
        for y in (-3,3):
            for j in range(-3,4):
                box('timber',1.19*j,y,z+1.4,.18,.23,2.8)
            for h in (.16,2.13,2.66):
                box('cedar',0,y,z+h,7.62,.27,.158)
        for sign in (-1,1):
            for j in range(-2,3):
                box('timber',sign*3.6,1.43*j,z+1.4,.2,.16,2.8)
            for j in range(3):
                box('timber',sign*(.62+j*1.18),-3.085,z+1.12,1.04,.11,2)
        for j in range(-3,3):
            x=(j+.5)*1.19
            if j in (-1,0) and level==0:
                for i in range(10):
                    box('cedar',x+(i-4.5)*.1,-3.16,z+1.1,.056,.066,1.91)
            else:
                box('iron',x,-3.17,z+1.37,.94,.06,1.28)
                for i in range(-3,4):
                    box('timber',x+i*.137,-3.209,z+1.37,.032,.047,1.26)
                for h in (.74,1.16,1.59,2):
                    box('cedar',x,-3.24,z+h,1.03,.1,.055)
        if not level:
            for i in range(6):
                box('timber',0,-3.28-i*.177,.36,7.68,.167,.12)
            for x in (-3.5,3.5,-1.38,1.38):
                box('cedar',x,-4.12,1.57,.124,.124,2.47)
            lantern(-2.6,-4.16,2.13)
        if level < storeys-1:
            for j in range(6):
                box('tile',0,-3.19-.23*j,z+2.76-.061*j,8.37,.29,.12)
    z = .38+storeys*2.8
    for side in (-1,1):
        def roof(x,t):
            return (x*(3.74+.79*t),side*4.45*t,z+1.62-2.68*t+1.04*t*t+.43*t*abs(x)**4)
        for i in range(12):
            for j in range(12):
                a,b = i/6-1,(i+1)/6-1
                t,u = j/12,(j+1)/12
                p=[roof(a,t),roof(b,t),roof(b,u),roof(a,u)]
                face('tile',p if side==1 else p[::-1])
            branch('cedar',roof(a,1),roof(b,1),.122)
        for i in range(-18,19):
            for j in range(4):
                branch('tile',roof(i/18,j/4),roof(i/18,(j+1)/4),.057,n=5)
        for j in range(9):
            for sign in (-1,1):
                x,y,h=roof(sign,j/9)
                X,Y,H=roof(sign,(j+1)/9)
                face('timber',[(x,y,z-.1),(X,Y,z-.1),(X,Y,H),(x,y,h)])
                branch('iron',(x,y,h),(X,Y,H),.111)
    branch('iron',(-4,0,z+1.7),(4,0,z+1.7),.18,n=10)

def tower():
    disc('bank',0,0,.24,4.75,.94,32)
    for floor in range(5):
        h=.65+3.2*floor
        rad=3.47-.18*floor+.32*sin(floor*2)
        # Recess alternating bays behind exterior fins. A lower opaque spandrel
        # covers the rainwater plumbing and connects the planted floor rings.
        disc('shade',0,0,h+1.59,rad-.17,3.16,24)
        disc('porcelain',0,0,h+.64,rad+.044,.31,24)
        disc('brass',0,0,h+.83,rad+.062,.043,24)
        disc('iron',0,0,h+2.66,rad+.04,.073,24)
        for i in range(24):
            a=i*tau/24
            b=a+tau/24
            def bay(angle, z, offset=0):
                return ((rad+offset)*cos(angle),(rad+offset)*sin(angle),h+z)
            closed=(i*7+floor*13)%11
            face('shade' if closed<3 else 'glass', [bay(a,.74),bay(b,.74),bay(b,3.1),bay(a,3.1)])
            if closed in (4,7,9):
                bottom=.89 if closed==7 else 1.75
                face('sunblind',[bay(a,bottom,.011),bay(b,bottom,.011),bay(b,2.63,.011),bay(a,2.63,.011)])
                for j in range(5):
                    top=2.53-.12*j
                    face('brass',[bay(a,top,.16),bay(b,top,.16),bay(b,top+.066,.01),bay(a,top+.066,.01)])
            if i%3==floor%3:
                face('porcelain',[bay(a,.78,.02),bay(a,.86,.48),bay(a,3,.23),bay(a,3,.02)])
            branch('brass',(rad*cos(a),rad*sin(a),h),(rad*cos(a),rad*sin(a),h+3.2),.042,n=5)
        for dz,m,t in [(0,'porcelain',.38),(.24,'brass',.08),(.39,'jade',.22)]:
            disc(m,0,0,h+dz,rad+1.23,t,32)
        for i in range(44):
            a=i*tau/44
            x,y=(rad+1.12)*cos(a),(rad+1.12)*sin(a)
            if sin(a*3+floor)<-.05: continue
            for j in range(4):
                leaf((x,y,h+.62),(x+r(-.55,.55),y+r(-.55,.55),h+r(-1.7,.94)),.16,'fern' if j%2 else 'moss')
    for i in range(10):
        a=tau*i/10
        def panel(t,w):
            d=.52+5.25*t
            return (d*cos(a)-w*d*sin(a),d*sin(a)+w*d*cos(a),16.5+2.65*t*t-.8*w*w)
        for j in range(7):
            t,u=j/7,(j+1)/7
            for k in range(-2,2):
                l,b=k*.14+.002,(k+1)*.14-.002
                face('cell',[panel(t,l),panel(u,l),panel(u,b),panel(t,b)])
            for w in (-.286,.286):
                branch('porcelain',panel(t,w),panel(u,w),.089)
            branch('brass',panel(u,-.28),panel(u,.28),.024,n=4)
        branch('porcelain',panel(.78,0),(.1*cos(a),.1*sin(a),12.7),.19)

def leaf(p,q,w,m):
    p,q=Vector(p),Vector(q)
    side = (q-p).cross(Vector((.08,.25,1))).normalized()*w
    mid=p.lerp(q,.48)
    face(m,[tuple(p),tuple(mid-side),tuple(q),tuple(mid+side)])

def tree():
    top=(.32,.2,3.26)
    branch('bark',(0,0,-.29),top,.325,.19,9)
    for j in range(8):
        a=2.4*j
        h=3+j*.56
        mid=(1.31*cos(a),1.31*sin(a),h)
        branch('bark',top if j<4 else (0,0,4.53),mid,.133,.067)
        if j==4: branch('bark',top,(0,0,4.53),.175,.14)
        for k in range(4):
            b=a+k*.54-.86
            point=(r(2,3.18)*cos(b),r(2,3.18)*sin(b),h+r(.35,1.68))
            branch('bark',mid,point,.075,.017,n=5)
            m=random.choice(('moss','fern','jade') if solar else ('ember','wine','copper','ember'))
            for _ in range(82):
                x,y,z=point
                theta=r(0,tau)
                rad=r(0,1.55)
                x+=rad*cos(theta)
                y+=rad*sin(theta)
                z+=r(-.21,.56)-.27*rad
                leaf((x,y,z),(x+.38*cos(theta),y+.38*sin(theta),z+r(-.3,.32)),r(.05,.138),m)

def shrub():
    for j in range(25):
        x,y=r(-.9,.9),r(-.89,.89)
        for i in range(12):
            a=i*2.4
            leaf((x,y,-.032),(x+r(.2,.62)*cos(a),y+r(.2,.62)*sin(a),r(.155,.84)),r(.03,.085),random.choice(['moss','fern','reed']))

def compose():
    tree()
    compile_model('Canopy')
    shrub()
    compile_model('Understory')
    if solar:
        tower()
        compile_model('Heliotrope')
    else:
        torii()
        compile_model('Gate')
        for i in (1,2):
            house(i)
            compile_model('Machiya'+str(i))
        for y in (-11,18):
            put('Gate',0,y)
    for sign in (-1,1):
        for j,y in enumerate((-21,-10,1,12,23)):
            if solar:
                put('Heliotrope',sign*10.3,y,0,r(0,tau),r(.76,1.13))
            else:
                put('Machiya'+str(1+(j+(sign==1))%2),sign*9.25,y,0,-sign*pi/2,r(.95,1.06))
        for i,y in enumerate((-26,-16,-5,6,17,28)):
            put('Canopy',sign*r(4.18,5.17),y,0,r(0,tau),r(.38,.63) if solar else r(.74,.98))
        for i in range(48):
            put('Understory',sign*r(3.38,4.78),r(-29,29),0,r(0,tau),r(.55,1.11))
        for i in range(60):
            box('bank',sign*3.05,i-29.5,r(.085,.13),.36,.965,.29)
    if not solar:
        for j in range(23):
            put('Canopy',r(-18,18),r(32,44),0,r(0,tau),r(.88,2.31))
    else:
        for sign in (-1,1):
            put('Heliotrope',sign*16,21,0,r(0,tau),1.92)
    box('bank',0,0,-.116,34,60,.267)
    box('path',0,0,-.066,5.93,60,.26)
    if not solar:
        for j in range(320):
            x=r(-2.95,2.95)
            y=r(-29.9,29.9)
            if abs(x)<1.6 and j%4: continue
            a=r(0,tau)
            for i in (-1,0,1):
                leaf((x,y,.089),(x+.137*cos(a+i),y+.137*sin(a+i),r(.085,.118)),.039,'copper' if j%2 else 'wine')
    compile_model('Walk')
    put('Walk')
    if solar:
        for y in (-10,12,23):
            box('porcelain',0,y,7.72,16.5,1.69,.41)
            for side in (-1,1):
                for i in range(46):
                    box('brass',i*.32-7.2,y+side*.82,8.35,.043,.072,1.05)
            for sign in (-1,1):
                for z in (8,8.88):
                    box('porcelain',0,y+sign*.82,z,15,.13,.13)
                branch('porcelain',(6.5*sign,y,.13),(6.5*sign,y,7.65),.27)
                branch('porcelain',(6.5*sign,y,3.54),(1.36*sign,y,7.6),.18)
        compile_model('Aqueduct')
        put('Aqueduct')
        put('Heliotrope',0,38.8,0,0,1.55)

compose()
if mode == 'game':
    target = OUT / (place+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(target), export_format='GLB', export_animations=False, export_yup=True)
    target.with_suffix('.bin').write_bytes(gzip.compress(target.read_bytes(),compresslevel=9,mtime=0))
    target.unlink()
    import json
    (HERE.parents[2]/'shared'/f'{place}-layout.json').write_text(json.dumps(survey,indent=1)+'\n')
else:
    # Render the same authored meshes with the masters rather than the web mip.
    full = mode=='final'
    for key,name in [('cedar','weathered_planks'),('lacquer','weathered_planks'),('path','cobblestone_floor_08'),('timber','weathered_planks'),('bank','mossy_rock')]:
        mat = materials[key]
        mat.use_nodes = True
        tree = mat.node_tree
        add = tree.nodes.new
        link = tree.links.new
        shader = tree.nodes.get('Principled BSDF')
        def tex(suffix):
            texnode=add('ShaderNodeTexImage')
            texnode.image=bpy.data.images.load(str(HERE / 'masters' / f'{name}_{suffix}_4k.jpg'),check_existing=True)
            if suffix != 'diff':
                texnode.image.colorspace_settings.name='Non-Color'
            return texnode.outputs[0]
        normal=add('ShaderNodeNormalMap')
        link(tex('nor_gl'),normal.inputs['Color'])
        link(normal.outputs[0],shader.inputs['Normal'])
        channels = add('ShaderNodeSeparateColor')
        link(tex('arm'),channels.inputs[0])
        mul=add('ShaderNodeMixRGB')
        mul.blend_type='MULTIPLY'
        mul.inputs[0].default_value=.79
        link(tex('diff'),mul.inputs[1])
        link(channels.outputs[0],mul.inputs[2])
        if key in ('cedar','lacquer'):
            stain=add('ShaderNodeMixRGB')
            stain.blend_type='MULTIPLY'
            stain.inputs[0].default_value=.81
            stain.inputs[1].default_value=(*COLORS[key],1)
            link(mul.outputs[0],stain.inputs[2])
            link(stain.outputs[0],shader.inputs[0])
        else:
            link(mul.outputs[0],shader.inputs[0])
        rough=add('ShaderNodeMath')
        rough.operation='MULTIPLY'
        rough.inputs[1].default_value=.76 if solar or key!='path' else .28
        link(channels.outputs[1],rough.inputs[0])
        link(rough.outputs[0],shader.inputs['Roughness'])
        height=tex('disp')
        if key=='path':
            shader.inputs['Coat Weight'].default_value=.12 if solar else .64
            shader.inputs['Coat Roughness'].default_value=.11
            mat.displacement_method='BOTH'
            disp=add('ShaderNodeDisplacement')
            disp.inputs['Scale'].default_value=.045
            link(height,disp.inputs['Height'])
            link(disp.outputs[0],tree.nodes.get('Material Output').inputs['Displacement'])
            obj=bpy.data.objects.get('Walk-path')
            sub=obj.modifiers.new('Stone relief','SUBSURF')
            sub.subdivision_type='SIMPLE'
            sub.render_levels=7 if full else 5
    def light(kind,loc,power,color):
        data=bpy.data.lights.new('Practical',kind)
        data.energy=power
        data.color=color
        lamp=bpy.data.objects.new('Practical',data)
        scene.collection.objects.link(lamp)
        lamp.location=loc
        return lamp
    sun=light('SUN',(0,1,26),4.1 if solar else 2.15,(1,.79,.56))
    sun.rotation_euler=(.74,.43,-.47) if solar else (1.04,-.32,.74)
    sun.data.angle=.095
    bpy.context.view_layer.update()
    for obj in list(scene.objects):
        if obj.name.startswith('Gate-paper'):
            for side in (-1,1):
                light('POINT',(side*1.85,obj.location.y-.42,3.7),112,(1,.28,.053)).data.shadow_soft_size=.5
        if obj.name.startswith('Machiya') and '-paper' in obj.name:
            light('POINT',obj.matrix_world @ Vector((-2.6,-4.55,1.95)),143,(1,.25,.045)).data.shadow_soft_size=.48
    world=scene.world=bpy.data.worlds.new('After rain')
    world.use_nodes=True
    bg=world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value=(.60,.81,1,1) if solar else (.25,.45,.71,1)
    bg.inputs[1].default_value=.91 if solar else .95
    bpy.ops.mesh.primitive_cube_add(size=2,location=(0,10,17))
    mist=bpy.context.object
    mist.scale=(45,60,20)
    volume=bpy.data.materials.new('Mist')
    volume.use_nodes=True
    nt=volume.node_tree
    nt.nodes.remove(nt.nodes.get('Principled BSDF'))
    scatter=nt.nodes.new('ShaderNodeVolumeScatter')
    scatter.inputs['Density'].default_value=.003 if solar else .008
    scatter.inputs['Anisotropy'].default_value=.32
    nt.links.new(scatter.outputs[0],nt.nodes.get('Material Output').inputs['Volume'])
    mist.data.materials.append(volume)
    bpy.ops.object.camera_add(location=(-.86,-26.8,1.56))
    cam=scene.camera=bpy.context.object
    cam.data.lens=24 if solar else 35
    cam.rotation_euler=(Vector((.7,0,7.13 if solar else 4.03))-cam.location).to_track_quat('-Z','Y').to_euler()
    if not solar:
        light('AREA',(-2,-20,6.8),545,(.53,.77,1)).data.size=7.4
    scene.render.engine='CYCLES'
    scene.cycles.samples=256 if full else 10
    scene.cycles.use_adaptive_sampling=True
    scene.cycles.adaptive_threshold=.085
    scene.cycles.sample_clamp_indirect=6
    scene.cycles.adaptive_min_samples=4
    scene.cycles.max_bounces=6
    scene.cycles.use_denoising=True
    try:
        scene.cycles.denoiser='OPENIMAGEDENOISE'
    except TypeError:
        if full: raise
        scene.cycles.use_denoising=False
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.render.use_motion_blur=full
    scene.render.motion_blur_shutter=.26
    scene.render.resolution_x=2560
    scene.render.resolution_y=1440
    scene.render.resolution_percentage=100 if full else 32
    scene.render.fps=60
    scene.render.filepath=str(HERE / 'masters' / (place+'-'+mode+'.png'))
    bpy.ops.render.render(write_still=True)
