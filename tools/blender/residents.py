"""Ceremonial headwear, relative to a 220 mm head. Executed by denizens.py.
All body garments are sewn on the wearer's measured rig in residents.js.
"""
def crown(rows, mat=0, ripple=0, facets=32):
    # Each row gives height, radius, depth, asymmetric shift, and brim curl.
    rings = []
    for y, x, z, dx, wave in rows:
        rings.append([(dx + (x+ripple*cos(12*a))*sin(a),
                       y + wave*(sin(a+.5)+.42*cos(3*a+.6)),
                       .007 + (z+ripple*cos(12*a))*cos(a)) for a in angles(facets)])
    loft(rings, mat)
    del buffers[mat][1][-2:]

def chain(x,y,z,h):
    sweep([(x,y,z,.0025),(x,y-h,z+.008,.002)],1,5)
    jewel(x,y-h,z+.008,.007,.017)
    jewel(x,y-h*.55,z+.004,.004,.006,1)

def crest(y,z,r):
    for s in signs:
        sweep([(0,y-r,z,.003),(s*r*.65,y,z+.004,.005),(0,y+r,z,.002)],1,5)
    jewel(0,y,z+.003,r*.33,r*.62)

# Warden: flared travelling kasa, ridged ribs, raised brow and rear ties.
begin('warden','head')
crown([(.16,.094,.11,0,0),(.114,.274,.265,0,.008),(.12,.276,.267,0,.008),
       (.164,.194,.192,0,.004),(.226,.088,.088,0,0),(.25,.022,.022,0,0)],0,.0015,48)
crown([(.113,.275,.267,0,.008),(.118,.28,.271,0,.008),(.124,.275,.267,0,.008)],1,0,48)
for a in angles(16):
    sweep([(r*sin(a),y,.007+r*cos(a),w) for r,y,w in [(.022,.25,.003),(.091,.227,.002),(.193,.168,.0014),(.269,.123+.008*(sin(a+.5)+.42*cos(3*a+.6)),.001)]],1,4)
jewel(0,.251,.007,.025,.024,1)
crest(.178,.181,.029)
for s in signs:
    sweep([(s*.084,.154,-.084,.015),(s*.112,.052,-.106,.019),(s*.135,-.041,-.125,.014),(s*.164,-.09,-.101,.003)],0,6,.25)
finish()

# Artisan: turned brass loupe, articulated bridge and side winding key.
begin('artisan','head')
crown([(.12,.095,.108,0,.014),(.14,.098,.115,0,.014),(.163,.094,.11,0,.014)])
for s in signs:
    x=s*.044
    for z,r in [(.111,.033),(.133,.03)]:
        arc(x,.151,z,r,.005)
    for a in angles(6):
        sweep([(x+.033*cos(a),.151+.033*sin(a),.111,.0025),(x+.03*cos(a),.151+.03*sin(a),.133,.0025)],1,4)
    sweep([(x,.151,.111,.029),(x,.151,.13,.029),(x,.151,.134,.02),(x,.151,.136,.001)],2,14)
    sweep([(s*.074,.15,.113,.006),(s*.104,.136,.051,.005),(s*.096,.13,.004,.01)],1)
sweep([(-.015,.154,.121,.005),(0,.16,.122,.005),(.015,.154,.121,.005)],1)
finish()

# Trainer: folded hachimaki, knot and forked tails following the skull.
begin('trainer','head')
crown([(.119,.091,.111,0,.006),(.125,.096,.118,0,.007),(.144,.098,.116,0,.012),
       (.149,.095,.115,0,.005),(.161,.092,.114,0,.004)])
crown([(.126,.097,.119,0,.007),(.13,.098,.12,0,.007)],1)
for i in range(2):
    sweep([(-.081,.132,-.055,.026),(-.135,.163-i*.05,-.123,.027),
           (-.188,.149-i*.093,-.16,.024),(-.235,.173-i*.157,-.193,.013)],0,7,.26)
crest(.143,.129,.021)
finish()

# Quartermaster: wrapped cloth, asymmetric brooch and cipher chain.
begin('quartermaster','head')
crown([(.122,.092,.115,0,.018),(.155,.114,.133,0,.011),(.206,.116,.119,.007,.012),
       (.232,.086,.091,.014,.009),(.246,.023,.032,.022,.002),(.246,.001,.001,.022,0)])
for i in range(3):
    y=.118+.026*i
    w=.024*(-1)**i
    crown([(y,.107,.123,0,w),(y+.013,.125,.143,0,w),(y+.027,.118,.136,0,w)])
    crown([(y+.012,.126,.144,0,w),(y+.016,.126,.144,0,w)],1)
for j in range(3):
    chain(.117,.146,.025-.015*j,.064+j*.018)
crest(.176,.151,.035)
finish()

# Chronicler: diadem with swept quills, chain drops and sun spindle.
begin('chronicler','head')
crown([(.112,.092,.109,0,-.009),(.135,.097,.118,0,-.012),(.155,.089,.112,0,-.008)])
crown([(.119,.095,.116,0,-.01),(.134,.101,.123,0,-.012),(.142,.096,.12,0,-.01)],1)
for s in signs:
    for j in range(3):
        plume((s*.083,.123,.055),(s*(.116+.018*j),.292-.045*j,-.092),.017,(s*.018,.006,.015),1)
    chain(s*.098,.13,.034,.084)
crest(.128,.133,.034)
finish()

# Oathkeeper: uneven rolled felt brim, crushed crown and crescent ferrule.
begin('oathkeeper','head')
crown([(.168,.097,.115,0,0),(.136,.281,.25,0,.048),(.145,.29,.26,0,.048),
       (.171,.21,.198,0,.02),(.177,.136,.144,0,.009),(.231,.119,.128,.006,.008),
       (.259,.111,.112,.014,-.01),(.268,.097,.098,.008,.009),
       (.353,.07,.071,.036,.01),(.395,.049,.054,.087,.005),
       (.415,.031,.033,.143,.003),(.397,.018,.019,.191,0),(.364,.001,.001,.218,0)],0,.002,48)
crown([(.136,.283,.252,0,.048),(.145,.294,.264,0,.048),(.149,.288,.26,0,.048)],1,0,48)
crown([(.183,.139,.146,0,.009),(.19,.137,.144,0,.009),(.215,.131,.138,0,.01)],1)
for i in range(3):
    chain(-.257+i*.004,.11,.015-.034*i,.068+.043*i)
arc(.222,.352,.009,.025,.004,1,.9,5.7)
jewel(.223,.35,.012,.009,.013)
crest(.207,.155,.04)
finish()
