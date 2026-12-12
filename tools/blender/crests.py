"""Oath heraldry. Executed in denizens.py's mesh-builder context.

Offsets are local to a socket with the bind orientation removed, +Z forward.
Keep each assembly on its own joint, consolidated by surface (three draws).
"""


def bow(a, b, c, radius, mat=1, taper=.1, flat=1, steps=12):
    """Tapered quadratic spine with an elliptical section. The radius eases
    in from the root and runs out to a fine point instead of a blunt cone."""
    a, b, c = map(Vector, (a, b, c))
    path = []
    for i in range(steps+1):
        t = i/steps
        p = a*(1-t)**2 + b*(2*t*(1-t)) + c*t*t
        swell = .82 + .18*sin(min(1, t*2.2)*pi/2)
        path.append((*p, radius*swell*((1-t)**1.35 + t*taper)))
    sweep(path, mat, 8 if flat > .6 else 7, flat)


def tine(a, b, c, r, mat=0):
    """Fluted keratin with two growth rings at the root."""
    a, b, c = map(Vector, (a, b, c))
    def point(t, f):
        return (*(a*(1-t)**2+b*(2*t*(1-t))+c*t*t), r*f)
    sweep([point(t,(1-t)**.8+.012) for t in (0,.15,.31,.48,.61,.77,.9,1)], mat, 8)
    for t in (.17,.31):
        w = (1-t)**.8
        sweep([point(t-.045,w),point(t,w*1.14),point(t+.03,w)],1,8)


def shard(x,y,z,dx,dy,dz,w,mat=0):
    """Chisel-cut armour with a raised enamel keel."""
    sweep([(x,y,z,w*.47), (x+dx*.22,y+dy*.22,z+dz*.22,w),
           (x+dx*.81,y+dy*.81,z+dz*.81,w*.71), (x+dx,y+dy,z+dz,.002)],mat,4,.55)
    sweep([(x+dx*t,y+dy*t,z+dz*t+w*h,w*f)
           for t,h,f in [(.16,.41,.008),(.35,.48,.155),(.8,.37,.03)]],2,4)


def fan(root, ends, depth, mat=0):
    """Scalloped membrane stretched between curving fin rays."""
    apex = Vector(root)
    ends = [Vector(v) for v in ends]
    def spoke(j, t):
        return apex.lerp(ends[j],t) + Vector((0,0,depth*sin(t*pi)))
    for j, tip in enumerate(ends):
        sweep([(*spoke(j,t),.003 + .023*(1-t)) for t in (0,.29,.58,.83,1)],1,5)
        if j:
            # Convex outer face, concave trailing edge. Close the back as well.
            rows=[]
            for t in (.15,.43,.7,.94):
                row=[]
                for k in range(6):
                    u = k/5
                    q = t*(1-.17*sin(pi*u)*t)
                    p = spoke(j-1,q).lerp(spoke(j,q),u)
                    row.append(p-Vector((0,0,.022*sin(pi*u))))
                rows.append(row+[p-Vector((0,0,.009)) for p in reversed(row)])
            loft(rows if tip.x>apex.x else [r[::-1] for r in rows],mat)
        jewel(*spoke(j,.85),.012,.025)


# Animals carry narrow, backwards-swept crests. Leave the jaws and ears free.
begin('hound','head')
for s in signs:
    # Seven layered quills, longest in the middle, each a thin keeled blade.
    for j in range(7):
        x = s*(.066+.007*sin(j*.8))
        y = .04-.0185*j
        reach = 1-.09*abs(j-2.5)
        bow((x,y,.07),(x*1.9,y-.03,.006),
            (s*(.122-.007*j),y+(.07-.03*j)*reach,-.19*reach),
            .0165,0,.02,.3)
    bow((s*.026,.064,.14),(s*.094,.061,.092),(s*.111,-.016,.015),.009,1,.45)
    jewel(s*.086,.041,.099,.007,.013)
finish()

begin('stag','head')
for s in signs:
    # A second, lower beam with drooping willow catkins.
    bow((s*.046,.064,0),(s*.61,.135,-.21),(s*.476,.55,-.2),.027,0)
    for j in range(3):
        t=.18+.153*j
        x=s*(.046*(1-t)**2+1.22*t*(1-t)+.476*t*t)
        y=.064*(1-t)**2+.27*t*(1-t)+.55*t*t
        z=-.42*t*(1-t)-.2*t*t
        bow((x,y,z),(x+s*.062,y+.061,z),(x+s*.029,y+.21,z+.04),.017,0)
        bow((x,y,z),(x,y-.08,z),(x,y-.13+.026*j,z+.025),.004,1,.63)
        jewel(x,y-.129+.026*j,z+.025,.011,.037)
finish()

begin('boar','chest')
for s in signs:
    for j in range(5):
        z=.14-j*.098
        h=.14-.019*j
        tine((s*.113,h,z),(s*.198,h+.19,z-.07),(s*.217,h+.235,z-.25),.051)
        jewel(s*.166,h+.089,z,.012,.019)
finish()

begin('raptor','head')
for s in signs:
    for j in range(5):
        y=.074-.019*j
        bow((s*.046,y,.088),(s*.127,y+.16,-.034),(s*.114,y+.123-.053*j,-.411+.029*j),
            .017,0,.015,.3)
    bow((s*.028,.066,.164),(s*.104,.084,.078),(s*.122,.018,-.062),.014,1)
    jewel(s*.084,.069,.093,.009,.019)
finish()

begin('drake','head')
for s in signs:
    tine((s*.113,.081,.077),(s*.342,.158,-.195),(s*.284,.397,-.69),.068)
    for j in range(3):
        tine((s*.125,.014-.041*j,.066),(s*.32,.03-.064*j,-.046),
             (s*.39,.123-.127*j,-.314+j*.046),.037)
    bow((s*.044,.098,.278),(s*.173,.139,.15),(s*.222,.107,-.045),.014,2)
finish()

begin('serpent','head')
for s in signs:
    fan((s*.071,.002,.044),[(s*.28,.23,-.28),(s*.376,.071,-.276),
                             (s*.359,-.124,-.25),(s*.225,-.257,-.234)],.069)
finish()

begin('spider','abdomen')
for s in signs:
    for j in range(4):
        z = -.19-.137*j
        y = .23+.061*sin(j)
        bow((s*.032,y,z),(s*.284,y+.157,z-.09),(s*.357,.028,z-.068),.046,0,.12,.45)
        bow((s*.041,y+.031,z+.016),(s*.23,y+.18,z-.069),(s*.345,.084,z-.046),.011,1,.48)
        jewel(s*.166,y+.081,z-.024,.024,.034)
finish()

# Upright families. Frame their eye lines instead of extending the shoulders.
begin('golem','head')
for s in signs:
    for j in range(3):
        shard(s*.14,.134-j*.06,.082,s*(.08+.09*j),.316-.086*j,-.169,.071)
    bow((s*.014,.251,.312),(s*.222,.254,.302),(s*.29,.091,.022),.024,1)
finish()

begin('construct','head')
for s in signs:
    bow((s*.11,.087,.041),(s*.263,.182,-.125),(s*.287,.426,-.16),.034,1,.16)
    for j in range(3):
        shard(s*.124,.068-j*.039,0,s*.175,.166-.023*j,-.21,.046)
finish()

begin('treant','head')
for s in signs:
    bow((s*.135,.117,.076),(s*.55,.195,-.057),(s*.29,.651,-.109),.077,0)
    for j in range(4):
        x=s*(.26+.107*sin(j))
        y=.176+j*.083
        plume((x,y,-.017),(x+s*.218,y+.15,-.051),.046,(0,.081,0))
        jewel(x,y,.017,.017,.051)
finish()

begin('wraith','head')
for s in signs:
    bow((s*.105,.012,.015),(s*.319,.268,-.043),(s*.104,.511,-.088),.041,1)
    for j in range(3):
        bow((s*.123,.051+j*.053,-.011),(s*.31,.169+j*.079,-.058),
            (s*(.298-.033*j),.328+.087*j,-.096),.021,0,.05,.47)
    jewel(s*.204,.23,-.009,.01,.034)
finish()

begin('wisp','hips')
for j in range(5):
    a=2*pi*j/5
    def petal(r,y,da):
        return (r*cos(a+da),y,r*sin(a+da))
    bow(petal(.19,-.224,0),petal(.54,.158,.52),petal(.082,.502,1.13),.041,0,.025,.46)
    bow(petal(.18,-.231,0),petal(.42,.114,.54),petal(.035,.426,1.11),.016,1,.13)
    jewel(*petal(.082,.492,1.13),.016,.039)
finish()


# Oath 01. Ram horns curling around hot inner filaments.
begin('furnace-wyrm-vahl','head')
for s in signs:
    path=[(s*.074,.069,.071,.086),(s*.079,.174,.044,.095)]
    for j in range(26):
        t=j/25
        a=t*1.68*pi
        r=.338-.153*t
        path.append((s*(.083+.45*t),.26+r*sin(a),-.295+r*cos(a),.102*(1-t)+.003))
    sweep(path,0,10)
    for i in range(4,24,2):
        sweep([(*path[k][:3],path[k][3]*f) for k,f in ((i-1,.97),(i,1.13),(i+1,.98))],1,9)
    sweep([(x*1.11,y,z,r*.196) for x,y,z,r in path],2,6)
    tine((s*.104,.048,.067),(s*.42,.045,-.246),(s*.426,.677,-.618),.094)
    for j in range(3):
        tine((s*.127,.04-j*.047,.126),(s*.35,.013-.06*j,.079),
             (s*.439,.101-.09*j,-.261),.047,1)
    bow((s*.034,.113,.291),(s*.179,.164,.12),(s*.258,.145,-.069),.019,2)
finish()

# Oath 02. A codex of overlapping, gilt-edged glacial tablets.
begin('glacier-librarian','chest')
for s in signs:
    for j in range(5):
        x = s*(.31+.243*j)
        h = 1.8-.157*j
        z = -.52+.071*j
        sweep([(x*.53,.243,-.41,.11),(x,.737,z,.185),(x,h-.183,z,.174),
               (x,h,z,.005)],0,4,.52)
        for side in signs:
            sweep([(x+side*.138,.799,z+.031,.013),(x+side*.14,h-.18,z+.031,.013),
                   (x,h,z,.007)],1,5)
        for i in range(3):
            y = h-.267-.096*i
            sweep([(x-.056,y+.031,z+.096,.011),(x,y,z+.101,.014),
                   (x+.056,y+.031,z+.096,.012)],2,4)
        shard(x,h-.63,z+.053,.015,-.39,.001,.061,1)
finish()

# Oath 03. Split lightning conductors with branching ion trails.
begin('thunderhead-colossus','chest')
for s in signs:
    for j in range(3):
        x=s*(.545+.378*j)
        h=1.975-.31*j
        path=[(s*.27,.167,-.41,.146),(x,.759,-.394,.114),
              (x-s*.219,.933,-.363,.087),(x+s*.257,h-.371,-.298,.067),
              (x+s*.089,h-.257,-.245,.043),(x+s*.307,h,-.176,.002)]
        sweep(path,0,5)
        sweep([(x,y,z+r*.866,r*.194) for x,y,z,r in path],2,5)
        for u in signs:
            bow((x,.72,-.38),(x+s*.348,.937,-.32),
                (x+s*(.413+.128*u),h-.212,-.31),.044,1,.042,.53)
        arc(x,.832,-.223,.117,.021)
        jewel(x,.832,-.211,.048,.108)
finish()

# Oath 04. Anglerfish lure over a translucent-looking ribbed gill fan.
begin('abyssal-maw','head')
for s in signs:
    rays=[]
    for i in range(10):
        a=.208+i*.245
        r=.694+.116*cos(1.61*i)
        rays.append((s*r*sin(a),r*cos(a)-.074,-.386-.101*sin(a)))
    fan((s*.079,-.02,.029),rays,.17)
    for j in range(3):
        bow((s*.117,-.071,.127),(s*(.53+j*.076),-.16-j*.122,.086),
            (s*(.46+.147*j),-.705+.096*j,-.33),.026,0)
bow((0,.071,.057),(0,.751,.257),(0,.267,.611),.022,1,.37)
jewel(0,.238,.611,.047,.079)
finish()

# Oath 05. Broken geode with inward-growing amethyst teeth.
begin('geode-titan','chest')
for s in signs:
    for j in range(9):
        a=.128+.217*j
        x,y = s*1.31*sin(a), .573+1.274*cos(a)
        r=.24+.079*cos(j*2.4)
        shard(x*.773,.51+(y-.51)*.784,-.521,x*.284,(y-.51)*.34,-.023,r)
        shard(x,y,-.409,-x*.328,(.531-y)*(.223+.11*sin(j)),.06,r*.46,1)
        jewel(x,y,-.365,r*.267,r*.55)
    bow((s*.34,.223,-.437),(s*1.68,-.03,-.33),(s*1.25,.648,-.476),.185,0,.42)
finish()

# Oath 06. Six empty votive masks on red processional banners.
begin('hollow-chorus','chest')
for s in signs:
    bow((s*.12,.121,-.16),(s*.55,1.69,-.49),(s*1.109,.146,-.263),.032,1,.47)
    for j in range(3):
        x,y,z = s*(.357+.308*j),1.061-.149*j*j,-.295+.096*j
        bow((s*.097,.217,-.117),(x,y+.12,z-.3),(x,y,z),.018,1,.43)
        sweep([(x,y-.226,z,.016),(x,y-.08,z,.11),(x,y+.072,z,.142),
               (x,y+.187,z-.037,.109),(x,y+.232,z-.072,.012)],1,9,.68)
        for u in signs:
            bow((x+u*.012,y+.006,z+.088),(x+u*.069,y+.021,z+.098),
                (x+u*.091,y+.051,z+.067),.018,2,.37)
            bow((x+u*.082,y+.143,z),(x+u*.187,y+.199,z),(x+u*.102,y+.389,z-.171),.032,0)
        jewel(x,y-.102,z+.071,.022,.071,0)
        bow((x,y-.139,z),(x+s*.18,y-.434,z-.113),
            (x+s*.062,y-.92,z-.19),.069,0,.036,.14)
finish()

# Oath 07. Branching crown with hanging seedpods, old wood and new growth.
begin('elder-graft-behemoth','chest')
for s in signs:
    bow((s*.19,.028,-.145),(s*1.661,.658,-.679),(s*1.443,1.91,-.289),.232,0)
    for j in range(5):
        t=.25+.15*j
        x=s*(.19*(1-t)**2+3.322*t*(1-t)+1.443*t*t)
        y=.028*(1-t)**2+1.316*t*(1-t)+1.91*t*t
        u=s*(-1 if j%2 else 1)
        end=(x+u*.464,y+.615,-.328)
        bow((x,y,-.446),(x+u*.628,y+.207,-.628),end,.092,0,.19)
        for k in range(4):
            plume((end[0]-u*.019,end[1]-.046,-.347),
                  (end[0]+u*.408*cos(k*1.156),end[1]+.334*sin(k*1.156),-.276-.097*k),
                  .078,(0,.073,.064))
        bow((x,y,-.429),(x+u*.459,y+.199,-.192),(x+u*.387,y-.214,-.165),.014,1,.27)
        jewel(x+u*.387,y-.214,-.165,.035,.096)
finish()

# Oath 08. Distillery harness. Six raised ampoules fed by ribbed brass lines.
begin('mother-of-vials','abdomen')
for s in signs:
    for j in range(3):
        x,z = s*(.231+.109*sin(j*1.42)),-.173-.252*j
        h = .546+.211*j
        sweep([(x*.44,.132,z,.106),(x,.362,z,.13),(x,h,z,.119),
               (x,h+.069,z,.048),(x,h+.132,z,.051)],0,10)
        for y,w in [(.377,.135),(h,.124),(h+.122,.067)]:
            sweep([(x,y-.022,z,w*.924),(x,y,z,w*1.031),(x,y+.015,z,w)],1,10)
        for a in angles(5):
            sweep([(x+r*cos(a),y,z+r*sin(a),.015) for y,r in
                   [(.377,.123),(h-.05,.126),(h,.116)]],2,5)
        jewel(x,h+.154,z,.04,.063)
        bow((x,h+.131,z),(x*1.758,h+.276,z-.043),(x*1.081,.189,z-.085),.023,1,.84)
finish()

# Oath 09. Six articulated-looking pinions. Elbows define negative spaces
# between the high primaries and low train instead of one radial disc.
begin('seraph-last-light','chest')
arc(0,.493,-.286,.441,.019)
arc(0,.493,-.282,.493,.006,2)
for s in signs:
    for j,(x,y,dx,dy) in enumerate([(.671,1.42,.54,.74),(1.203,.54,.762,.046),(.901,-.311,.265,-.796)]):
        root = (s*.117,.25-.148*j,-.114)
        bow(root,(s*x*.561,y+.206,-.525),(s*x,y,-.379),.113,0,.49,.51)
        for i in range(10):
            t=i/10
            u=1-t*.656
            p=(s*x*u,y*u+.173*t,-.388)
            q=(s*(x*u+dx+.21*sin(t*pi)),y*u+dy-.783*t,-.529-.141*t)
            plume(p,q,.091-.031*t,(s*.068,.138,.04))
            bow(root,(s*x*.54,y+.091,-.339),p,.022,1,.26,.37,5)
        jewel(s*x,y,-.318,.051,.126)
        arc(s*x,y,-.316,.11,.013)
finish()

# Oath 10. Broken, mutually inclined orbits around a collapsing dark core.
begin('gravemass','chest')
for i in range(3):
    r=1.57-.123*i
    def orbit(a):
        return (r*cos(a),.46+r*sin(a)*(.79+.072*i),-.914+.641*cos(a+i*2.1))
    for j in range(3):
        start = 2*pi*j/3+.51*i
        sweep([(*orbit(start+1.897*k/22),.028 if i<2 else .012) for k in range(23)],1 if i<2 else 2,6)
        for k in range(3):
            x,y,z=orbit(start+.271*k)
            w=.19-.062*k
            sweep([(x-w,y-w,z,w*.13),(x,y,z,w),(x+w,y+w,z,w*.61),
                   (x+.77*w,y+1.93*w,z,.002)],0,5)
            jewel(x,y,z+w*.862,w*.219,w*.584)
finish()

# Oath 11. The empty tribunal. A peaked canopy, two suspended scales and
# a hanging curtain of decreasing links.
begin('absent-magistrate','chest')
for s in signs:
    bow((s*.162,.138,-.188),(s*.924,.762,-.457),(0,1.483,-.411),.065,0,.34,.66)
    bow((s*.321,.232,-.132),(s*.987,.682,-.346),(0,1.483,-.334),.019,1,.58)
    bow((0,.928,-.146),(s*.698,.693,-.145),(s*1.203,1.096,-.218),.035,1,.41)
    for j in range(5):
        x = s*(.47+j*.086)
        t = x*s/1.298
        h = .928*(1-t)**2 + 1.386*t*(1-t) + 1.096*t*t
        bow((x,h,-.146-.072*t*t),(x,h-.79,-.263),(x,-.95+.216*j,-.16),.022,0,.22,.64)
        jewel(x,-.95+.216*j,-.161,.021,.091)
    for u in signs:
        sweep([(s*1.109,1.028,-.205,.009),(s*1.109+u*.178,.293,-.188,.006)],1,5)
    sweep([(s*1.109,.208,-.188,.017),(s*1.109,.258,-.188,.141),
           (s*1.109,.293,-.188,.196)],1,12)
    jewel(s*1.109,.434,-.188,.046,.136)
jewel(0,1.409,-.341,.065,.173)
finish()

# Oath 12. Crown of two hooked crescents with a bridge of suspended rubies.
begin('crimson-rite','head')
for s in signs:
    tine((s*.083,.088,.055),(s*.729,.298,-.493),(s*.136,.948,-.541),.104,1)
    bow((s*.121,.06,.084),(s*.747,.28,-.405),(s*.136,.941,-.494),.025,2)
    for j in range(4):
        tine((s*.112,.044-.046*j,.062),(s*.476,.044-.051*j,-.015),
             (s*(.594+.046*j),.521-.215*j,-.462),.052)
    bow((s*.328,.624,-.416),(s*.249,.459,-.396),(0,.447,-.371),.012,1,.48)
    jewel(s*.188,.483,-.381,.021,.073)
jewel(0,.416,-.369,.037,.118)
finish()

# Oath 13. Segmented concertina folds with enamel on the inner crease only.
begin('the-unfolded','chest')
for s in signs:
    for u in signs:
        root=Vector((s*.219,.132,-.207))
        for j in range(5):
            a=.079+j*.297
            def fold(t,b,z):
                return root+Vector((s*cos(b)*t,u*sin(b)*t,z))
            left=fold(1.26-.109*j,a,-.224)
            top=fold(1.765-.074*j,a+.156,.056)
            right=fold(1.151-.109*j,a+.297,-.224)
            rows=[]
            for t in (.037,.47,1):
                row=[root.lerp(p,t) for p in (left,top,right)]
                row+=[p-Vector((0,0,.016)) for p in row[::-1]]
                rows.append(row if s*u<0 else row[::-1])
            loft(rows,0)
            sweep([(*left,.012),(*top,.02),(*right,.011)],1,5)
            sweep([(*root,.009),(*top,.006)],2,4)
finish()

# Oath 14. Two satellite escapements and a crossed minute hand.
begin('escapement-engine','chest')
for x,y,r,n,z in [(0,.516,.921,34,-.488),(-.882,.419,.451,16,-.275),(.882,.419,.451,16,-.275)]:
    arc(x,y,z,r,.051,0)
    arc(x,y,z+.038,.96*r,.012)
    arc(x,y,z+.033,.26*r,.021)
    for i,a in enumerate(angles(n)):
        def radial(t):
            return (x+r*t*cos(a),y+r*t*sin(a),z)
        sweep([(*radial(.983),.042),(*radial(1.10),.052)],1,4)
        if i%4==0:
            sweep([(*radial(.24),.027),(*radial(.91),.019)],1,5)
            jewel(*radial(.858),.018,.048)
for s in signs:
    shard(0,.535,-.366,s*.69,1.046+.283*s,.046,.061,1)
finish()

# Oath 15. Armoured gantry, twin exhausts and induction ribs.
begin('bulwark-prime','chest')
for s in signs:
    for j in range(3):
        x=s*(.494+j*.314)
        h=1.717-.302*j
        sweep([(x*.65,.249,-.525,.183),(x,.669,-.496,.219),
               (x,h,-.489,.201),(x,h+.058,-.489,.169)],0,8)
        for y in (.747,h-.128,h):
            sweep([(x,y-.036,-.489,.191),(x,y,-.489,.233),(x,y+.029,-.489,.202)],1,8)
        for a in angles(6):
            sweep([(x+.201*cos(a),y,-.489+.201*sin(a),.014)
                   for y in (.767,h-.151)],2,5)
        sweep([(x,h+.047,-.489,.142),(x,h+.067,-.489,.14)],2,8)
    for j in range(3):
        y=.12+j*.145
        sweep([(s*.336,y,-.46,.084),(s*1.014,y+.16,-.417,.102),
               (s*1.394,y+.461,-.34,.051)],1,5)
finish()
