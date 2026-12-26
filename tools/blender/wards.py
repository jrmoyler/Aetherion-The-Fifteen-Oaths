"""All Roads | metre-scale construction library. Run from the repository root in Blender 5.3.1."""
import bpy
from math import sin, cos, pi, tau, sqrt
from mathutils import Vector, Matrix
from pathlib import Path
from random import Random
bpy.ops.wm.read_factory_settings(use_empty=True)
rng = Random(174)
V,F,C=[],[],[]
bone='ebd6af'
brass='d49a49'
gold='ffe19b'
ink='2f2830'
oak='784630'
red='9b3231'
leaf='66804a'
teal='4ba6a8'
blue='355976'
iron='4a515c'
ivory='fff6d9'
clay='aa6850'
def end(name):
    m=bpy.data.meshes.new(name)
    m.from_pydata(V,[],F)
    m.update()
    ob=bpy.data.objects.new(name,m)
    bpy.context.collection.objects.link(ob)
    uv=m.uv_layers.new()
    rgb=m.color_attributes.new(name='Tint', type='BYTE_COLOR', domain='POINT')
    for item,col in zip(rgb.data,C):
        item.color_srgb=(*[v/255 for v in bytes.fromhex(col)],1)
    for p in m.polygons:
        a,b,c=map(abs,p.normal)
        for i in p.loop_indices:
            x,y,z=V[m.loops[i].vertex_index]
            uv.data[i].uv=(x/2 if a<max(b,c) else y/2, y/2 if c>=max(a,b) else z/2)
    V.clear(); F.clear(); C.clear()
def add(vertices,faces,color):
    n=len(V)
    V.extend(vertices)
    C.extend([color]*len(vertices))
    F.extend([tuple(n+i for i in f) for f in faces])
def box(x,y,z,w,d,h,color=oak,angle=0):
    add([(x+u*w*cos(angle)-v*d*sin(angle),y+u*w*sin(angle)+v*d*cos(angle),z+t*h)
         for t in [-.5,.5] for u,v in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]],
        [(3,2,1,0),(4,5,6,7)]+[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)],color)
def tube(a,b,r,color=brass,R=None,n=8):
    a,b=Vector(a),Vector(b)
    axis=(b-a).normalized()
    u=axis.orthogonal().normalized()
    v=axis.cross(u)
    add([tuple(p+(u*cos(i*tau/n)+v*sin(i*tau/n))*size) for p,size in [(a,r),(b,r if R is None else R)] for i in range(n)],
        [tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],color)
def lathe(x,y,z,profile,col,n=12):
    for (h,r),(H,R) in zip(profile,profile[1:]):
        if h!=H: tube((x,y,z+h),(x,y,z+H),r,col,R,n)
def orb(x,y,z,a,b,c,col,n=12):
    rows=max(4,n//2)
    add([(x+a*cos(tau*i/n)*sin(pi*j/rows),y+b*sin(tau*i/n)*sin(pi*j/rows),z+c*cos(pi*j/rows))
         for j in range(rows+1) for i in range(n)],
        [(j*n+i,(j+1)*n+i,(j+1)*n+(i+1)%n,j*n+(i+1)%n) for j in range(rows) for i in range(n)],col)
def path(points,r,col,n=6):
    for a,b in zip(points,points[1:]): tube(a,b,r,col,n=n)
def circle(x,y,z,r,s,col,axis=0,n=24):
    path([(x+r*cos(i*tau/n),y+(r*sin(i*tau/n) if axis else 0),z+(0 if axis else r*sin(i*tau/n))) for i in range(n+1)],s,col)
def vase(x,y,z,size,col):
    lathe(x,y,z,[(size*h,size*r) for h,r in [(0,.22),(.11,.26),(.56,.39),(.74,.32),(.93,.15),(.99,.2),(1,.18)]],col,9)
    tube((x,y,z+size*.7),(x,y,z+size*.74),size*.34,gold)
def board(x,y,z,w,d,h):
    box(x,y,z,w,d,h,oak)
    box(x,y,z+h*.5,w+.04,d+.04,.04,brass)
def table():
    board(0,0,.87,2.6,1,.13)
    for x in [-1.08,1.08]:
        for y in [-.32,.32]:
            lathe(x,y,0,[(0,.12),(.15,.09),(.27,.13),(.52,.07),(.79,.11),(.84,.14)],oak)
        box(x,0,.23,.12,.8,.12,brass)
    box(0,0,.24,2.2,.1,.1,oak)
def chair(x,y,z):
    for s in (-1,1):
        box(x+s*.29,y-.25,z+.24,.065,.065,.48,oak)
        box(x+s*.29,y+.26,z+.62,.07,.07,1.24,oak)
        orb(x+s*.29,y+.26,z+1.24,.061,.061,.075,brass,8)
    board(x,y,z+.46,.68,.63,.08)
    box(x,y+.265,z+.94,.52,.07,.48,red)
    box(x,y+.265,z+1.18,.68,.085,.08,brass)
chair(0,0,0)
end('Chair')
table()
for x in [-.86,.74]:
    lathe(x,-.11,.96,[(0,.2),(.04,.26),(.06,.25)],ivory)
    vase(x+.22,.19,.96,.23,teal)
vase(0,.12,.96,.55,blue)
for i in range(7):
    orb(.22*cos(i*2),-.22+.12*sin(i*2),1.05+i*.014,.10,.1,.1,[red,leaf,brass][i%3],8)
end('Supper')
table()
for i in range(8):
    vase(-1+i*.28,.14*sin(i*3),.96,rng.uniform(.24,.63),[teal,blue,clay,bone][i%4])
end('Apothecary')
table()
for i in range(7):
    box(.73,0,.99+.074*i,.59,.44,.068,[red,blue,oak][i%3],sin(i)*.22)
    box(.73,0,1+.074*i,.56,.45,.043,bone,sin(i)*.22)
for s in [-1,1]:
    tube((-.96,s*.3,1.045),(-.1,s*.3,1.045),.084,bone)
box(-.53,0,.978,.83,.58,.03,ivory)
end('Desk')
table()
circle(0,0,1.57,.53,.045,brass)
for i in range(12):
    t=i*tau/12
    tube((0,0,1.57),(.53*cos(t),0,1.57+.53*sin(t)),.013,gold)
    box(-1+i*.093,-.25,1,.075,.19,.082,iron)
for s in [-1,1]:
    tube((0,0,1.57),(.88*s,.22,.96),.04,iron)
    vase(s*.92,.24,.96,.41,brass)
end('Bench')
for i in range(6):
    board(0,0,.14+i*.51,2.32,.54,.066)
    if i==5:break
    for j in range(13):
        x=-.96+j*.16
        h=rng.uniform(.23,.41)
        box(x,0,.2+i*.51+h/2,.145,.41,h,rng.choice([oak,teal,blue,red,clay,ink]))
        box(x,-.21,.28+i*.51,.14,.015,.027,brass)
for s in [-1,1]:
    box(s*1.16,0,1.41,.14,.62,2.82,oak)
end('Archive')
for i in range(5):
    board(0,0,.12+i*.57,2.42,.68,.08)
    if i<4:
        for j in range(5):
            vase(j*.46-.92,0,.18+i*.57,rng.uniform(.27,.49),rng.choice([clay,bone,teal,blue]))
for s in [-1,1]: box(s*1.18,0,1.25,.13,.72,2.5,ink)
end('Pantry')
lathe(0,0,0,[(0,.52),(.17,.52),(.2,.44),(.4,.41),(.55,.3),(3.62,.265),(3.75,.36),(3.94,.42),(4,.56)],bone)
for j in range(12):
    a=j*tau/12
    tube((.282*cos(a),.282*sin(a),.55),(.248*cos(a),.248*sin(a),3.64),.034,ivory,n=5)
for h,r in [(.21,.45),(.5,.37),(3.65,.34),(3.89,.47)]: tube((0,0,h),(0,0,h+.066),r,brass,n=16)
end('Pillar')
for i in range(19):
    t=i*pi/19+.004
    u=(i+1)*pi/19-.004
    r=2.46 if i!=9 else 2.65
    add([(k*cos(a),y,k*sin(a)) for y in (-.26,.26) for a,k in [(t,2),(t,r),(u,r),(u,2)]],
        [(0,1,2,3),(7,6,5,4)]+[(i,4+i,4+(i+1)%4,(i+1)%4) for i in range(4)],brass if i==9 else [bone,'d8bd96',ivory][i%3])
    tube((1.96*cos(t),-.26,1.96*sin(t)),(1.96*cos(u),-.26,1.96*sin(u)),.048,brass)
end('Voussoirs')
for i in range(8):
    a=tau*i/8
    tube((.16*cos(a),.16*sin(a),.04),(.24*cos(a),.24*sin(a),.67),.021,ink)
lathe(0,0,0,[(0,.05),(.05,.18),(.12,.18),(.58,.23),(.66,.32),(.69,.31),(.89,.065),(1,.02)],brass,8)
tube((0,0,.11),(0,0,.59),.195,ivory,.238)
end('Sconce')
# Silk canopy held by its two seams.
for i in range(12):
    def point(j,s):
        t=j/12
        return (t-.5,s*.5,.19*t-.13*sin(t*pi)+.012*cos(s*pi))
    for j in range(8):
        v=j/8
        add([point(i,v),point(i+1,v),point(i+1,v+1/8),point(i,v+1/8)],[(0,1,2,3)],ivory if i not in (1,10) else brass)
end('Sail')
# A six-bough windbreak. Irregular lobes and small leaf clusters.
def canopy(col):
    tube((0,0,-.48),(.15,0,2.7),.38,oak,.22)
    for i in range(6):
        a=i*2.4
        q=(cos(a)*1.63,sin(a)*1.63,3.3+i*.41)
        tube((.1,0,1.43+i*.22),q,.16,oak,.052)
        for j in range(7):
            t=j*2.4
            x,y,z=q[0]+.76*cos(t),q[1]+.76*sin(t),q[2]+rng.uniform(-.5,.6)
            tube(q,(x,y,z),.05,oak,.017,5)
            # Broken canopy edge with overlapping, angled leaf sprays.
            for k in range(48):
                w=t+k*2.4
                radius=.13+.67*rng.random()
                u,v=x+radius*cos(w),y+radius*sin(w)
                h=z+rng.uniform(-.41,.91)
                width=rng.uniform(.086,.25)
                length=rng.uniform(.2,.51)
                delta=rng.uniform(-.32,.36)
                add([(u-length*cos(w),v-length*sin(w),h),
                     (u+width*sin(w),v-width*cos(w),h+.085),
                     (u+length*cos(w),v+length*sin(w),h+delta),
                     (u-width*sin(w),v+width*cos(w),h+.08),
                     (u,v,h+.12)],[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],col[k%len(col)])
canopy(['345335','537234','899a42','76904c'])
end('Orchard')
canopy(['a33734','d65f34','eaba59','bb4732'])
end('Maple')
# Varieties share the same root, so the wind and flower passes can instance them.
for i in range(21):
    a=i*2.4
    u,v=cos(a)*.39,sin(a)*.31
    h=rng.uniform(.25,.68)
    for k in range(5):
        t=tau*k/5
        r=.18
        add([(u*.33,v*.33,0),(u-r*sin(t),v+r*cos(t),h*.59),
             (u+.25*cos(t),v+.25*sin(t),h),(u+r*sin(t),v-r*cos(t),h*.41)],
            [(0,1,2),(2,3,0)],['29552f','417938','779844','557332','718242'][k])
    for k in range(5):
        t=tau*k/5
        add([(u,v,h),(u+.057*cos(t-.71),v+.057*sin(t-.71),h+.088),
             (u+.128*cos(t),v+.128*sin(t),h+.12),(u+.059*cos(t+.69),v+.059*sin(t+.69),h+.08)],
            [(0,1,2),(2,3,0)],['ffb03a','c7343b','fcf3ca','ffe284'][i%4])
end('Wildflowers')
for j in range(9):
    x=(j-4)*.22
    N=rng.randrange(8,26)
    for i in range(N):
        a=x+.083*cos(i*1.41+j)
        z=-i*.09
        u=(-1)**i*.079
        add([(a,0,z),(a+u,-.082,z+.02),(a+u*1.76,-.128,z-.156),(a,-.066,z-.134)],
            [(0,1,2),(2,3,0)],rng.choice(['26371e','36582d','68803a','8c9449']))
end('Ivy')
# Brass pendant with a ribbed diffuser and punched collar.
for j in range(16):
    a=tau*j/16
    for k in range(5):
        def rim(i):
            r=.27+.12*sin(i*pi/5)
            return (cos(a)*r,sin(a)*r,.17+.145*i)
        tube(rim(k),rim(k+1),.013,brass,n=5)
for z in [.16,.9]:
    tube((0,0,z-.036),(0,0,z+.036),.28,ink,n=16)
    tube((0,0,z-.01),(0,0,z+.01),.29,gold,n=16)
lathe(0,0,0,[(0,.065),(.15,.25)],brass)
lathe(0,0,.9,[(0,.27),(.14,.08)],brass)
end('Lattice')
# Wrought bracket scrolls and pierced sunburst for a guild doorway.
for s in [-1,1]:
    pts=[]
    for i in range(26):
        t=i*.36
        r=.36-i*.012
        pts.append((s*(.56+r*sin(t)),0,.09+r*cos(t)))
    path(pts,.024,brass)
    tube((0,0,.02),(.56*s,0,.45),.025,gold)
    tube((0,0,-.07),(.96*s,0,-.07),.026,gold)
for i in range(12):
    t=i*tau/12
    tube((.13*cos(t),0,.05+.13*sin(t)),(.3*cos(t),0,.05+.3*sin(t)),.034,gold,.004,5)
circle(0,0,.05,.13,.026,brass,n=12)
end('Filigree')
# Slender cable wheel with a pierced core.
for i in range(16):
    t=i*pi/8
    tube((0,0,0),(cos(t),0,sin(t)),.022,brass)
    box(1.02*cos(t),0,1.02*sin(t),.14,.3,.14,oak)
circle(0,0,0,1,.07,iron,n=32)
circle(0,-.1,0,.91,.032,brass,n=32)
tube((0,-.22,0),(0,.22,0),.18,brass)
end('Wheel')
# Curved hull, mast and a billowing triangular panel.
for i in range(20):
    def section(i,s,h):
        t=i/10-1
        return (t*3,s*(.1+.92*(1-t*t))*(.4+.6*h),.58*t*t+h)
    for s in (-1,1):
        for j in range(4):
            add([section(i,s,j/4),section(i+1,s,j/4),section(i+1,s,(j+1)/4),section(i,s,(j+1)/4)],[(0,1,2,3)],brass if j==3 else oak)
        tube(section(i,s,1),section(i+1,s,1),.052,ink)
    add([section(i,-1,.8),section(i+1,-1,.8),section(i+1,1,.8),section(i,1,.8)],[(0,1,2,3)],clay)
tube((-.8,0,.6),(-.8,0,5.4),.093,oak,.04)
for j in range(12):
    def panel(i,k):
        t=i/12
        return (-.76+(1-t)*k*2.99,.54*sin(k*pi)*(1-t),1.44+t*3.8+.4*k*(1-t))
    for k in range(8):
        add([panel(j,k/8),panel(j+1,k/8),panel(j+1,(k+1)/8),panel(j,(k+1)/8)],[(0,1,2,3)],red if j in (2,3,9) else bone)
end('Dhow')
# Anatomy studies. Long axis is X, socket at ground level below the thorax.
def beast(stag):
    hide='a06034' if stag else '674535'
    orb(0,0,1.42,1.28,.44,.56,hide,20)
    for s in [-1,1]:
        orb(.84*s,0,1.47,.5,.45,.56,hide,12)
        for k in [-1,1]:
            x=.83*s
            y=.28*k
            tube((x,y,1.44),(x-.17*s,y,.7),.25,hide,.105)
            tube((x-.17*s,y,.7),(x+.07*s,y,.14),.112,hide,.078)
            orb(x+.09*s,y,.12,.16,.12,.14,ink,8)
    tube((.8,0,1.52),(1.36,0,2.36),.42,hide,.27)
    orb(1.46,0,2.38,.4,.26,.28,hide)
    tube((1.56,0,2.4),(1.99,0,2.17),.238,hide,.14)
    orb(2,0,2.17,.11,.15,.11,ink)
    for s in [-1,1]:
        orb(1.61,s*.225,2.43,.054,.042,.054,ink)
        tube((1.38,.18*s,2.44),(1.13,.47*s,2.71),.116,hide,.015)
        if stag:
            a=(1.43,.17*s,2.55)
            for i in range(6):
                b=(1.35-.17*i,.35*s+.11*i*s,2.73+.16*i)
                tube(a,b,.077-.008*i,brass)
                tube(b,(b[0]+.11,b[1]+.05*s,b[2]+.18+.033*i),.044,gold,.007)
                a=b
        else:
            path([(1.51,.18*s,2.45),(1.38,.5*s,2.67),(1.56,.72*s,2.9)],.076,bone)
    path([(-1.2,0,1.52),(-1.56,.04,1.19),(-1.69,.1,.78)],.067,hide)
    if not stag:
        for x in [-.68,0,.68]:
            for s in [-1,1]:
                box(x,s*.41,1.55,.12,.13,1,brass)
        board(0,0,2.04,2.05,1.27,.12)
        box(0,0,2.47,1.7,1.16,.75,red)
        for i in range(6):
            box(i*.26-.69,-.595,2.54,.16,.06,.3,gold)
        lathe(0,0,2.85,[(0,1.27),(.52,.27),(.61,.13)],ink)
beast(True)
end('Stag')
beast(False)
end('Carrier')
for i in range(13):
    t=i*.23-1.3
    a=1.5-.44*t*t
    path([(t*1.7,s*.81*a*sin(j*pi/16),2.1+a*cos(j*pi/16)) for s in [1] for j in range(13)],.061,bone)
    path([(t*1.7,-.81*a*sin(j*pi/16),2.1+a*cos(j*pi/16)) for j in range(13)],.061,bone)
    orb(t*1.7,0,2.05+a,.24,.16,.19,ivory,8)
orb(2.91,0,2.93,.8,.69,.94,bone)
for s in [-1,1]:
    orb(3.37,s*.47,3,.27,.19,.25,ink)
    path([(3.07+1.24*sin(i*.25),s*(.51+.033*i),1.93+.87*cos(i*.25)) for i in range(19)],.11,bone)
end('Fossil')
for ray in (False,True):
    for j in range(24):
        def loft(i,k):
            t=i/24
            m=max(.01,sin(pi*t))**.58
            w=m*(1.12-.67*t)
            return (3.6-7.6*t,w*cos(k*tau/16),.57*t*t+w*sin(k*tau/16)*(.5 if ray else 1))
        for k in range(16):
            add([loft(j,k),loft(j+1,k),loft(j+1,k+1),loft(j,k+1)],[(0,1,2,3)],(blue if not ray else '605690') if k<8 else bone)
    for s in [-1,1]:
        orb(2.39,s*.61,.01,.083,.05,.08,ink)
        for i in range(14):
            def fin(j,k):
                t=j/14
                return (1.98-t*3.64-3*k*(1-t),s*(.43+(4 if ray else 1.6)*t),t*t-.6*t+.4*sin(pi*k)*t)
            for k in range(6):
                add([fin(i,k/6),fin(i+1,k/6),fin(i+1,(k+1)/6),fin(i,(k+1)/6)],[(0,1,2,3)],teal if k==0 else blue)
        add([(-3.2,0,.54),(-4,s*1.36,.62),(-4.56,s*1.56,.73),(-4.27,0,.54)],[(0,1,2,3)],blue)
    end('Ray' if ray else 'Whale')
# Flared iron locomotive with a lit cab, lap siding and connecting rods.
board(0,0,1,10,2.9,.3)
tube((-2,0,2.21),(4.7,0,2.21),1.16,iron,n=20)
for i in range(7):
    tube((i-1.45,0,2.21),(i-1.35,0,2.21),1.2,brass,n=20)
box(-3.55,0,2.32,2.9,2.84,2.72,red)
box(-3.55,0,3.82,3.35,3.14,.24,ink)
lathe(3.6,0,3.24,[(0,.46),(.75,.35),(1.35,.81),(1.43,.84)],ink)
for s in [-1,1]:
    for x in [-4.21,-2.99]: box(x,s*1.43,2.91,.91,.05,.96,gold)
    for i in range(6):
        x=-4.22+1.62*i
        tube((x,1.27*s,.75),(x,1.56*s,.75),.74,ink,n=16)
        circle(x,1.57*s,.75,.61,.052,brass,n=12)
    box(0,1.63*s,.65,8.6,.082,.12,brass)
end('Locomotive')
# Double-sided enamel trade reliefs. The lane is readable before the interaction prompt.
for mark in range(4):
    tube((0,-.044,0),(0,.044,0),.65,ink,n=32)
    for s in (-1,1):
        y=s*.065
        circle(0,y,0,.64,.043,brass)
        circle(0,y,0,.54,.012,gold)
        if mark==0:
            for u in [-1,1]:
                for j in range(5):
                    a=.07*j
                    box(u*(a+.041),y,.039*sin(j*.8),.084,.04,.48,bone)
                for j in range(4):
                    box(u*.18,y*1.37,.12-.07*j,.21,.018,.023,ink)
        if mark==1:
            for j in range(10):
                a=j*tau/10
                tube((.14*sin(a),y,.14*cos(a)),(.45*sin(a),y,.45*cos(a)),.033,gold,.06)
            circle(0,y,0,.31,.059,brass)
            circle(0,y,0,.14,.041,ivory)
        if mark==2:
            lathe(0,y*1.56,-.32,[(0,.12),(.16,.29),(.29,.38)],clay)
            lathe(0,y*1.56,-.075,[(0,.39),(.046,.39)],gold)
            for j in range(-1,2):
                path([(.15*j+.041*sin(.81*i),y*1.88,.03+.046*i) for i in range(8)],.021,ivory)
        if mark==3:
            lathe(0,y*1.81,-.35,[(0,.17),(.19,.29),(.4,.14),(.66,.12)],teal)
            lathe(0,y*1.81,.31,[(0,.16),(.069,.16)],gold)
            box(0,y*6.23,-.11,.26,.018,.075,bone)
            box(0,y*6.23,-.11,.073,.018,.26,bone)
    end(['Codex','Cog','Broth','Remedy'][mark])
# A chased and riveted votive mask. Front looks toward local -Y.
for side in [-1,1]:
    def shell(j,k):
        h,w,d=[(-3.6,.15,.41),(-2.49,1.28,1.1),(-1.26,1.93,1.52),
               (-.29,2.49,1.45),(.38,2.35,1.41),(1.8,2.04,1.31),(2.9,.6,.81)][j]
        t=pi*.53*k/10
        return (side*w*sin(t),-d*cos(t),h)
    for j in range(6):
        for k in range(10):
            add([shell(j,k),shell(j+1,k),shell(j+1,k+1),shell(j,k+1)],[(0,1,2,3)],
                ['211725','322435','3b343f','2f2231','201c2a'][(k+j)%5])
    for k in [0,3,7,10]:
        path([shell(j,k) for j in range(7)],.052,brass)
    for i in range(7):
        x=side*(.16+i*.29)
        tube((x,-1.47+.073*i,.09+i*.133),(x*1.58,-.58,2+i*.39),.28,iron if i%2 else brass,.04)
        tube((x,-1.47+.067*i,-.88+i*.079),(x*.66,-1.59,-3.29+i*.22),.13,brass if i%2 else ink,.015)
    for i in range(29):
        def horn(k):
            t=k*pi/28
            return (side*(1.73+2.79*sin(t)+t*.24),.11-.76*sin(t*2),.47+2.66*(1-cos(t)))
        r=.79-.026*i
        tube(horn(i),horn(i+1),r,ivory if i%5 else brass,r-.019,14)
        if i%3==0: orb(*horn(i),r*1.03,r*1.03,r*1.03,bone if i%2 else brass)
    for j in range(4):
        circle(side*(2.4+.51*j),0,-.8-.27*j,.23,.047,brass)
        path([(side*(2.4+.51*j),0,-.79-.27*j),(side*(2.4+.51*j),0,-3-.51*j)],.023,gold)
        orb(side*(2.4+.51*j),0,-3-.51*j,.09,.11,.32,red)
orb(0,-1.5,.87,.32,.18,.62,red)
end('Votive')
# Shadow-play receiver. Relief knots form ears, muzzle, paws and nine tapering tails.
orb(0,0,0,1.51,.06,.53,ink,20)
orb(-1.36,0,.41,.75,.064,.61,ink)
tube((-1.53,0,.39),(-2.68,0,.18),.4,ink,.061)
for s in [-1,1]:
    tube((-1.49+s*.29,0,.77),(-1.41+s*.55,0,1.59),.19,ink,.01)
    for x in [-1,1]:
        knee=(x+.28*s,0,-.64)
        tube((x,0,0),knee,.27,ink,.12)
        tube(knee,(x+.49*s-.44,0,-1.09+.23*s),.12,ink,.06)
for j in range(9):
    def tail(i):
        t=i/16
        return (1+(.67+j*.36)*t+.14*sin(t*6),0,.11+(.94-j*.25)*t+1.09*sin(t*pi)+.21*sin(t*9))
    for i in range(16):
        tube(tail(i),tail(i+1),.035+.129*sin(i*pi/16),ink,.035+.129*sin((i+1)*pi/16),5)
end('Fox')
# The procedural components have local coordinates and zeroed transforms.
bpy.ops.export_scene.gltf(filepath=str(Path('game/public/districts/Craft.glb').resolve()),
    export_format='GLB',export_materials='NONE',export_vertex_color='ACTIVE',export_all_vertex_colors=True,
    export_attributes=True,export_animations=False,export_yup=True)
