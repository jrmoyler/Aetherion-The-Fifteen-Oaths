"""Finish forged giants/spirits without rebaking their atlases or retargeting clips.
Run with Python + NumPy after forge.py. Source dimensions are Blender design
coordinates (right, forward, up). Inverse binds recover the scale of each variant.
"""
import json
from math import cos, sin, tau, pi
from pathlib import Path
import struct
import numpy as np

ROOT = Path(__file__).resolve().parents[3] / 'game/public/assets/creatures'
FINISHES = {
    # Canonical slot, offline sRGB, metallic, roughness. Three adds shared detail tiles.
    'ormolu': ('accent', 'd7ac72', .84, .32),
    'iron': ('secondary', '495165', .68, .40),
    'rock': ('body', '574f4a', .04, .78),
    'weave': ('accent', '594066', .01, .72),
    'wood': ('body', '624427', .01, .83),
}
TYPES = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
SIZES = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def unit(a):
    return a / np.maximum(1e-9, np.linalg.norm(a, axis=-1, keepdims=True))


class Sculpture:
    def __init__(self, path, hip_height):
        self.path = path
        raw = path.read_bytes()
        size = struct.unpack_from('<I', raw, 12)[0]
        self.doc = json.loads(raw[20:20 + size])
        self.bin = bytearray(raw[28 + size:])
        skin = self.doc['skins'][0]
        self.names = [self.doc['nodes'][j]['name'] for j in skin['joints']]
        binds = self.array(skin['inverseBindMatrices']).reshape(-1, 4, 4)
        self.origins = np.linalg.inv(binds.transpose(0, 2, 1))[:, :3, 3]
        self.scale = self.origins[self.names.index('hips'), 1] / hip_height
        self.mesh = self.doc['meshes'][0]
        self.layers = {}
        self.sign = 1

    def array(self, idx):
        a = self.doc['accessors'][idx]
        view = self.doc['bufferViews'][a['bufferView']]
        assert 'byteStride' not in view
        width = SIZES[a['type']]
        return np.frombuffer(self.bin, TYPES[a['componentType']], a['count'] * width,
                             view.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, width)

    def design(self, xyz):
        return xyz[:, [0, 2, 1]] * [-1, 1, 1] / self.scale

    def gltf(self, xyz):
        return xyz[:, [0, 2, 1]] * [-1, 1, 1] * self.scale

    def sculpt(self, fn):
        """Warp the source skin, transporting normals with the local inverse transpose."""
        for p in self.mesh['primitives']:
            attrs = p['attributes']
            pos, normals = self.array(attrs['POSITION']), self.array(attrs['NORMAL'])
            joints, weights = self.array(attrs['JOINTS_0']), self.array(attrs['WEIGHTS_0'])
            bone = np.array(self.names)[joints[np.arange(len(pos)), weights.argmax(axis=1)]]
            slot = self.doc['materials'][p['material']]['name']
            base = self.design(pos)
            def warp(points):
                return self.gltf(fn(points.copy(), bone, slot))
            target = warp(base)
            eps = .0001
            jac = np.stack([(warp(self.design(pos + e)) - target) / eps for e in np.eye(3)*eps], axis=-1)
            normals[:] = unit(np.einsum('nji,nj->ni', np.linalg.pinv(jac), normals))
            pos[:] = target
            a = self.doc['accessors'][attrs['POSITION']]
            a.update(min=pos.min(0).tolist(), max=pos.max(0).tolist())

    def sweep(self, bone, finish, rows, sides=8, axis=(1, 0, 0), shade=1., crisp=False, radial=False):
        """Loft elliptical cross sections along a spine. Rows are x,y,z,width,depth (radii)."""
        data = np.array(rows, float)
        center, diam = data[:, :3], data[:, 3:]
        tangent = unit(np.gradient(center, axis=0))
        basis = []
        u = np.asarray(axis, float)
        for t, coord in zip(tangent,center):
            if radial:
                u = np.array([coord[0],coord[1]-.047,0])
            u = unit(u - t * (t @ u))
            basis.append((u, np.cross(t, u)))
        theta = np.arange(sides) * tau / sides
        circle = np.stack([np.cos(theta), np.sin(theta)], axis=1)
        vert = center[:, None, :] + ((circle * diam[:, None, :]) @ np.array(basis))
        faces = []
        for k in range(len(rows) - 1):
            for j in range(sides):
                a, b = k*sides+j, k*sides+(j+1)%sides
                faces.extend([(a,b,b+sides), (a,b+sides,a+sides)])
        last = sides * (len(rows)-1)
        for j in range(1, sides-1):
            faces.extend([(0,j+1,j), (last,last+j,last+j+1)])
        vert = vert.reshape(-1, 3)
        vert[:, 0] *= self.sign
        f = np.array(faces)[:, ::self.sign]
        xyz = self.gltf(vert)
        a,b,c = xyz[f].transpose(1,0,2)
        face = unit(np.cross(b-a,c-a))
        colors = np.broadcast_to(shade, (len(rows),)).repeat(sides)
        if crisp:
            xyz = xyz[f.ravel()]
            colors = colors[f.ravel()]
            normals = face.repeat(3, axis=0)
            f = np.arange(len(xyz)).reshape(-1, 3)
        else:
            normals = np.zeros_like(xyz)
            np.add.at(normals, f.ravel(), face.repeat(3, axis=0))
            normals = unit(normals)
        uv = np.stack([np.arange(len(rows)).repeat(sides) / (len(rows)-1), np.tile(theta/tau, len(rows))], axis=1)
        if crisp:
            uv = np.take_along_axis(xyz, np.array([[2,1],[0,2],[0,1]])[np.abs(normals).argmax(1)], axis=1)
        else:
            uv *= [np.linalg.norm(np.diff(center, axis=0), axis=1).sum(), tau * diam.mean()]
        joint = self.names.index(bone)
        self.layers.setdefault(finish, []).append((xyz, normals, uv, colors, joint, f))

    def accessor(self, data, component=5126, bounds=False):
        data = np.asarray(data, dtype=TYPES[component])
        self.bin.extend(bytes(-len(self.bin) % 4))
        view = dict(buffer=0, byteOffset=len(self.bin), byteLength=data.nbytes,
                    target=34963 if component == 5123 else 34962)
        self.bin.extend(data.tobytes())
        a = dict(bufferView=len(self.doc['bufferViews']), componentType=component,
                 count=len(data), type=('SCALAR' if data.ndim == 1 else 'VEC'+str(data.shape[1])))
        if bounds:
            a.update(min=data.min(0).tolist(), max=data.max(0).tolist())
        self.doc['bufferViews'].append(view)
        self.doc['accessors'].append(a)
        return len(self.doc['accessors']) - 1

    def save(self):
        for finish, pieces in self.layers.items():
            slot, color, metal, rough = FINISHES[finish]
            tint = (np.frombuffer(bytes.fromhex(color), 'u1') / 255.) ** 2.2
            material = dict(name=slot, extras=dict(finish=finish), pbrMetallicRoughness=dict(
                baseColorFactor=[*tint.tolist(), 1], metallicFactor=metal, roughnessFactor=rough))
            self.doc['materials'].append(material)
            verts, norms, uv, shades, joints, faces = zip(*pieces)
            xyz = np.concatenate(verts)
            assert len(xyz) < 65536
            starts = np.cumsum([0] + [len(v) for v in verts])
            indices = np.concatenate([f+start for f,start in zip(faces,starts)]).ravel()
            js = np.zeros((len(xyz), 4), 'u1')
            js[:,0] = np.repeat(joints, np.diff(starts))
            ws = np.zeros_like(js, dtype=float)
            ws[:,0] = 1.
            rgb = np.repeat(np.concatenate(shades)[:,None], 3, axis=1)
            attrs = dict(POSITION=self.accessor(xyz, bounds=True), NORMAL=self.accessor(np.concatenate(norms)),
                         TEXCOORD_0=self.accessor(np.concatenate(uv)), JOINTS_0=self.accessor(js, 5121),
                         WEIGHTS_0=self.accessor(ws), COLOR_0=self.accessor(rgb))
            self.mesh['primitives'].append(dict(attributes=attrs, indices=self.accessor(indices,5123),
                                                material=len(self.doc['materials'])-1))
        self.bin.extend(bytes(-len(self.bin)%4))
        self.doc['buffers'][0]['byteLength'] = len(self.bin)
        js = json.dumps(self.doc, separators=(',', ':'), allow_nan=False).encode()
        js += b' ' * (-len(js)%4)
        buf = struct.pack('<4sIII4s', b'glTF', 2, 28+len(js)+len(self.bin), len(js), b'JSON') + js
        buf += struct.pack('<I4s', len(self.bin), b'BIN\0') + self.bin
        tris = sum(self.doc['accessors'][p['indices']]['count']//3 for p in self.mesh['primitives'])
        print(self.path.stem, tris, len(buf))
        assert tris <= 20000 and len(buf) <= 3*1024*1024
        self.path.write_bytes(buf)
        return dict(tris=tris, bytes=len(buf))


def golem(m):
    iron = 'oath-15' in m.path.stem
    ice = 'oath-02' in m.path.stem
    shell = 'iron' if iron else 'rock'

    def carve(p, bone, slot):
        x,y,z = p.T
        # Tuck the flank beneath a projecting shoulder and shorten the rectangular furnace slit.
        waist = np.exp(-((z-1.52)/.34)**2)
        x *= 1 - .24*waist*np.isin(bone, ['hips','spine1'])
        x *= 1 + np.where(np.char.startswith(bone, 'clav_'), .13, 0)
        arm = np.char.startswith(bone, 'forearm_')
        x += arm * np.sign(x) * (np.abs(x)-.84) * (.14 + .65*(z-1.25))
        head = bone == 'head'
        x[head] *= 1.10
        y[head] += .046
        if slot == 'glow':
            core = (bone == 'chest')
            x[core] *= 1.48
            z[core] = 2.16 + .71*(z[core]-2.16)
            z[head] += .36*(np.abs(x[head])-.085)
            y[head] += .035
        return p
    m.sculpt(carve)
    s = m.sweep
    for side, m.sign in [('L',1),('R',-1)]:
        arm, hand = 'forearm_'+side, 'hand_'+side
        # Stone courses meet as a pointed arch around the exposed furnace.
        for i in range(3):
            d = .132*i
            s('chest', shell, [
                (.64-.05*i,.28,2.39-d,.085,.09),(.46-.05*i,.49,2.37-d,.13,.11),
                (.27-.04*i,.58,2.35-d*1.1,.11,.089),(.088,.61,2.29-d*1.2,.042,.037)],
              7, axis=(0,0,1), shade=[.44,.94,1,.60], crisp=True)
        s('chest','ormolu',[(.023,.61,2.39,.012,.018),(.14,.649,2.23,.028,.022),
                            (.109,.65,2.08,.02,.021),(.01,.607,1.91,.006,.008)], 6)
        for k in range(3):
            z = 1.88 - .158*k
            s('spine1',shell,[(.35,.16,z+.02,.06,.05),(.23,.39-.045*k,z,.09,.07),
                              (.002,.46-.046*k,z-.11,.036,.034)], 6, axis=(0,0,1), crisp=True)
        # Anvil brow, cheek tusks and jaw flutes.
        s('head', shell,[(.005,.751,2.63,.03,.036),(.147,.702,2.72,.068,.085),
                         (.235,.51,2.77,.062,.078),(.24,.33,2.79,.011,.01)], 7, axis=(0,0,1), crisp=True)
        s('head', 'ormolu',[(.114,.668,2.431,.038,.042),(.167,.716,2.51,.043,.038),
                            (.192,.73,2.65,.003,.004)], 7)
        for i in range(3):
            x = .019 + .032*i
            s('head', shell,[(x,.685,2.57,.024,.03),(x,.763,2.49,.02,.026),
                              (x,.74,2.34+.029*i,.006,.006)], 6, crisp=True)
        for i in range(3):
            dx = .10*i
            s('clav_'+side, shell, [
                (.59+dx,.38-.14*i,2.29,.13,.11),(.78+dx,.31-.18*i,2.5,.20,.155),
                (.91+dx,.20-.18*i,2.61,.145,.14),
                ((1.02 if ice else 1.23)+dx*.53,-.015-.18*i,2.79-.061*i,.012,.016)],
                8, shade=[.34,.65,1,.84], crisp=True)
        # Overlapping vambrace, prominent hooked knuckles and opposing thumb.
        for i in range(3):
            h = .169*i
            s(arm,shell,[(.91,.31,1.02+h,.146,.15),(.94,.28,1.20+h,.235,.24),
                         (1.15,.13,1.32+h,.12,.132),(1.29,.03,1.43+h,.008,.009)],
              7, shade=[.38,.84,1,.7], crisp=True)
        s(arm,shell,[(.84,.275,1.139,.21,.20),(.84,.316,1.008,.183,.182),
                     (.84,.351,.89,.137,.134)],8,crisp=True)
        s(arm,'ormolu',[(.84,.311,1.037,.192,.201),(.84,.318,.999,.197,.202),
                        (.84,.321,.97,.182,.189)],10)
        s('upperarm_'+side,shell,[(.82,.155,1.54,.15,.149),(.803,.212,1.78,.234,.218),
                                 (.716,.182,2.033,.176,.163)],8,crisp=True)
        s('thigh_'+side,shell,[(.348,.186,.81,.147,.131),(.386,.154,1.106,.214,.196),
                              (.437,.083,1.367,.249,.245),(.515,.002,1.479,.162,.179)],8,crisp=True)
        s('foot_'+side,shell,[(.401,.122,.083,.228,.238),(.401,.08,.205,.204,.227),
                             (.401,.012,.347,.175,.164)],8,crisp=True)
        for i in range(4):
            x = .674+.113*i
            z = .054*(i-1.3)**2
            s(hand,shell,[(x,.5,.84,.055,.073),(x,.62,.69,.08,.077),
                          (x,.636,.482+z,.066,.061),(x,.498,.43+z,.042,.048)],
              7, shade=[.47,.86,.96,.30], crisp=True)
        s(hand,shell,[(.706,.36,.89,.093,.084),(.568,.47,.73,.085,.096),
                      (.573,.561,.587,.048,.053)], 7, crisp=True)
        s('shin_'+side,shell,[(.42,.18,.21,.077,.075),(.422,.30,.55,.165,.121),
                              (.42,.373,.72,.188,.124),(.436,.392,.94,.012,.021)],
          8, shade=[.58,.85,1,.65], crisp=True)
        for i in range(3):
            x = .266+.14*i
            s('toe_'+side,shell,[(x,.35,.157,.078,.074),(x,.516,.134,.084,.094),
                                 (x,.65-.03*abs(i-1),.052,.047,.033)], 6, crisp=True)


def construct(m):
    folded = 'oath-13' in m.path.stem

    def carve(p, bone, slot):
        x,y,z = p.T
        # Pronounced V-shaped cuirass. Recess the brick face and widen the upper arms.
        trunk = bone == 'chest'
        x[trunk] *= 1 + .6*np.clip(z[trunk]-1.75,-.4,.15)
        y[trunk] -= .37*x[trunk]**2
        x[bone == 'head'] *= 1.16
        for part, radius, gain in [('upperarm_',.535,.24),('forearm_',.58,.16),('shin_',.26,.18)]:
            mask = np.char.startswith(bone,part)
            x[mask] += gain * (x[mask]-np.sign(x[mask])*radius)
        return p
    m.sculpt(carve)
    s = m.sweep
    for side,m.sign in [('L',1),('R',-1)]:
        # Hip gimbals sit behind the faulds, with paired femoral actuators.
        s('thigh_'+side,'iron',[(.189,.009,1.139,.128,.125),(.209,.042,1.018,.151,.145),
                                (.252,.106,.773,.119,.133),(.26,.135,.622,.1,.106)],10)
        for i in range(2):
            x=.182+.089*i
            s('thigh_'+side,'ormolu',[(x,.163,1.049,.031,.025),(x+.026,.201,.95,.033,.022),
                                      (x+.048,.243,.72,.017,.018)],7)
            s('foot_'+side,'iron',[(x+.029,.069,.093,.076,.158),(x+.029,.107,.134,.076,.137),
                                   (x+.023,.045,.203,.06,.072)],7,crisp=True)
        s('upperarm_'+side,'iron',[(.499,.009,1.88,.123,.137),(.526,.05,1.679,.147,.144),
                                   (.575,.061,1.377,.09,.098)],8,crisp=True)
        # Engraved cheek and swept kabuto-shaped brow.
        s('head','iron',[(.003,.30,2.134,.017,.019),(.084,.30,2.155,.055,.047),
                         (.145,.195,2.166,.073,.08),(.092,.019,2.121,.062,.061)],8,axis=(0,0,1),crisp=True)
        s('head','ormolu',[(.04,.305,1.941,.017,.016),(.106,.289,2.045,.039,.021),
                            (.161,.15,2.091,.048,.042),(.212,.063,2.234,.008,.007)],6,crisp=True)
        for k in range(3):
            s('head','iron',[(.021+.019*k,.292,2.04,.008,.013),(.016+.018*k,.314,1.933+.019*k,.006,.007)],6)
        # Rib plates and a machined open iris around the core.
        for i in range(3):
            z = 1.88 - .117*i
            s('chest','iron',[(.49-.057*i,.095,z,.083,.06),(.308-.029*i,.245,z-.01,.079,.083),
                              (.151,.32,z-.059,.062,.043),(.073,.342,z-.091,.019,.017)],
              8, axis=(0,0,1), crisp=True, shade=[.42,1,.85,.38])
        for i in range(6):
            t = pi*i/6
            s('chest','ormolu',[(sin(a)*r,y,1.62+cos(a)*r,w,w) for a,r,y,w in
                    [(t,.113,.36,.011),(t+.18,.13,.371,.027),(t+.43,.185,.333,.008)]],
              6,axis=(0,1,0),crisp=True)
        for k in range(3):
            s('clav_'+side, 'iron' if k%2==0 else 'ormolu', [
                (.34+.068*k,.016,1.95-.11*k,.124,.144),(.509+.069*k,.014,2.022-.115*k,.133,.245),
                (.657+.057*k,-.02,2.029-.119*k,.072,.194),
                ((.867 if folded else .731)+.044*k,-.085,2.09-.123*k,.012,.049)],
              8, axis=(0,0,1), crisp=True, shade=[.56,1,.84,.55])
        for i in range(3):
            z = 1.197 - i*.103
            s('thigh_'+side,'iron',[(.233,.071,z,.094,.117),(.309,.067,z-.035,.093,.174),
                                    (.383+.028*i,.053,z-.171,.022,.115)],8,crisp=True)
        # Shells over each hydraulic actuator; retain the open windows on the reverse.
        for bone,x,y,z,h,r in [('forearm_',.59,.16,1.,.4,.175),('shin_',.262,.10,.13,.52,.146)]:
            s(bone+side,'iron',[(x,y+.09,z,.101,.062),(x,y+.102,z+h*.75,r,.124),
                                (x,y+.11,z+h,r*.87,.094),(x+.035,y+.158,z+h+.091,.018,.013)],
              9, shade=[.44,.83,1,.87], crisp=True)
            s(bone+side,'ormolu',[(x,y+.157,z,.012,.012),(x,y+.23,z+h*.75,.019,.017),
                                  (x,y+.176,z+h+.084,.009,.009)],6)
        for i in range(3):
            x=.484+.091*i
            s('hand_'+side,'iron',[(x,.288,.957,.044,.042),(x,.353,.872,.046,.048),
                                   (x,.36,.753,.043,.042),(x,.259,.697,.022,.027)],7,crisp=True)
        s('hand_'+side,'ormolu',[(.488,.22,.952,.054,.065),(.398,.255,.858,.056,.05),
                                (.424,.332,.763,.026,.031)],7)


def wisp(m):
    def carve(p,bone,slot):
        x,y,z = p.T
        if slot == 'glow':
            heart = bone == 'core'
            x[heart] *= 1.05
            z[heart] = 1 + (z[heart]-1)*1.22
            tail = ~heart
            x[tail] += .053*np.sin(12*z[tail]) * (.86-z[tail])
            z[tail] = .89 + 1.38*(z[tail]-.89)
        return p
    m.sculpt(carve)
    # Articulated petals leave a luminous vertical eye between their blades.
    for i in range(10):
        t = tau*i/10
        def polar(r, z, w, d, a):
            return (r*sin(t+a),r*cos(t+a),z,w,d)
        m.sweep('core','iron',[polar(.055,.739,.025,.019,-.4),polar(.168,.829,.028,.021,-.15),
                               polar(.21,1,.021,.02,0),polar(.167,1.16,.027,.025,.15),
                               polar(.064,1.298,.012,.017,.5)],8,axis=(cos(t),-sin(t),0),
                shade=[.42,.8,.74,1,.52],crisp=True)
        m.sweep('core','ormolu',[polar(.082,.747,.005,.006,-.4),polar(.207,.828,.014,.015,-.15),
                                 polar(.246,1,.011,.012,0),polar(.212,1.16,.016,.021,.15),
                                 polar(.068,1.304,.004,.007,.5)],6,axis=(cos(t),-sin(t),0))
        # Hinged forks root at each individual orbiting shard and follow its own local spin.
        bone = 'shard'+str(i+1)
        center = m.design(m.origins[[m.names.index(bone)]])[0]
        direction = unit(center-[0,0,1])
        side = unit(np.cross(direction,[0.,0.,1.]))
        for g in [-1,1]:
            m.sweep(bone,'ormolu',[
                (*center,.014,.011),(*(center+.04*direction+.046*g*side),.022,.014),
                (*(center+.11*direction+.035*g*side),.012,.009),
                (*(center+.175*direction+.014*g*side),.002,.002)],6,axis=side,crisp=True)


def treant(m):
    def carve(p,bone,slot):
        x,y,z = p.T
        waist = np.exp(-((z-1.62)/.45)**2)
        chest = np.exp(-((z-2.39)/.32)**2)
        x *= 1 + np.clip(1.2-np.abs(x)*1.7,0,1)*(.19*chest-.28*waist)
        y += np.clip(1.2-np.abs(x)*1.7,0,1)*.153*chest
        return p
    m.sculpt(carve)
    s = m.sweep
    for side,m.sign in [('L',1),('R',-1)]:
        # A gnarl folds over each eye, smaller roots draw down to a bifurcated beard.
        s('head','wood',[(.012,.529,2.93,.035,.036),(.114,.528,3,.058,.064),
                         (.24,.383,3.06,.056,.051),(.33,.203,3.25,.006,.009)],7)
        for k in range(4):
            x = .024+k*.039
            s('head','wood',[(x,.488,2.837,.032,.036),(x+.024,.585-.012*k,2.708,.039,.047),
                             (x,.638-.016*k,2.539+.021*k,.027,.023),
                             (x+.032,.745-.021*k,2.31+.08*k,.006,.008)],7,
              shade=[.45,.9,1,.53])
        for i in range(4):
            d = .141*i
            s('chest','wood',[(.68-.066*i,.064,2.67-d,.087,.104),(.42,.441,2.57-d,.118,.084),
                              (.243,.721,2.451-d,.081,.087),(.014,.722-.021*i,2.253-d,.027,.022)],
              7,axis=(0,0,1),shade=[.44,.77,1,.47])
        for i in range(3):
            s('shin_'+side,'wood',[(.349+.081*i,.224,.09,.043,.051),(.363+.072*i,.117,.376,.078,.076),
                                   (.37+.082*i,.283,.675,.069,.074),(.424+.064*i,.312,.831,.013,.015)],7)
        # Split crown and willow growth across the upper arm.
        for k in range(3):
            a=.16*k
            s('clav_'+side,'wood',[(.5,.06-a,2.55,.091,.088),(.773,.124-a,2.74,.109,.082),
                                   (1.097,.121-a,2.793+a,.077,.06),(1.28,.125-a,3.134+a,.009,.006)],7)
            for i in range(5):
                x=.81+i*.068
                z=2.78+a*.6
                h=.25+.22*cos(2*i+k)
                s('clav_'+side,'weave',[(x,.149-a,z,.012,.012),(x+.03,.195-a,z-h*.53,.033,.021),
                                         (x+.08,.225-a,z-h,.003,.005)],5,shade=[.37,.87,1])
        for i in range(4):
            x=.92+i*.056
            s('forearm_'+side,'wood',[(x,.42,1.16,.055,.051),(x+.032,.398,1.48,.083,.059),
                                      (x+.087,.276,1.72,.052,.052),(x+.201,.078,1.94+.045*i,.009,.007)],6)


def wraith(m):
    radiant='oath-09' in m.path.stem
    def carve(p,bone,slot):
        x,y,z = p.T
        if slot == 'secondary':
            # Hollow pointed cowl with a longer swept crown, tight bodice, trailing skirts.
            crown = np.clip((z-1.928)/.47,0,1)
            skirt = np.clip((1.544-z)/1.34,0,1)
            waist = np.exp(-((z-1.5)/.18)**2)
            x *= 1 - .32*crown - .17*waist + .43*skirt**2
            y -= .19*crown**3 + .39*skirt**2
            # Rear tattered panels in the original forge dipped 21 cm below the rest plane.
            z += .12*crown**2 + .23*skirt*np.clip(y+.18,0,1) + .32*skirt**2
        if slot=='glow':
            eyes = bone=='head'
            x[eyes] *= 1.32
            y[eyes] += .054
            z[eyes] += .28*(np.abs(x[eyes])-.04)
        return p
    m.sculpt(carve)
    s=m.sweep
    for side,m.sign in [('L',1),('R',-1)]:
        # Mask of split gold with black inset, pointed temples and downturned bill.
        s('head','iron',[(.019,.214,2.015,.021,.033),(.037,.199,2.111,.063,.05),
                         (.042,.169,2.197,.055,.047),(.018,.148,2.234,.041,.044)],9)
        s('head','ormolu',[(.004,.271,2.146,.008,.011),(.074,.245,2.181,.023,.024),
                           (.121,.177,2.22,.015,.019),(.175,.121,2.378,.003,.004)],8)
        s('head','ormolu',[(.083,.211,2.136,.017,.018),(.054,.258,2.088,.026,.023),
                           (.019,.281,2.046,.018,.016),(.003,.291,1.984,.003,.003)],7,crisp=True)
        # Split mantle extending along clavicles, curled tips and a layered, fitted gorget.
        for i in range(3):
            d=.059*i
            s('clav_'+side,'weave',[(.089,.124,1.91-d,.071,.07),(.237,.047,1.965-d,.086,.164),
                                    (.376,-.068,2.057-.089*i,.065,.112),
                                    (.462+d,-.199,2.223-.124*i,.005,.006)],9,
              axis=(0,0,1), shade=[.44,1,.83,.52])
            s('clav_'+side,'ormolu',[(.078,.186,1.91-d,.009,.008),(.237,.21,1.954-d,.013,.011),
                                     (.376,.047,2.057-.089*i,.01,.008),
                                     (.462+d,-.199,2.223-.124*i,.003,.004)],6,axis=(0,0,1))
            s('chest','ormolu',[(.213,.155,1.861-d,.009,.009),(.112,.247,1.817-d,.016,.014),
                                 (.002,.293,1.708-d,.005,.006)],6,axis=(0,0,1))
        s('upperarm_'+side,'weave',[(.216,.024,1.869,.09,.093),(.279,.078,1.794,.104,.098),
                                    (.338,.167,1.606,.064,.055),(.362,.20,1.506,.038,.034)],10,
          shade=[.43,.73,.65,.34])
        for k in range(3):
            z=1.607+.046*k
            x=.342-.013*k
            y=.163-.022*k
            r=.069+.009*k
            s('upperarm_'+side,'ormolu',[(x,y,z,r,r),(x-.004,y-.005,z+.012,r+.002,r+.002)],10)
        s('forearm_'+side,'weave',[(.358,.184,1.522,.05,.045),(.362,.277,1.443,.075,.061),
                                    (.34,.438,1.301,.041,.046)],9)
        for k in range(3):
            x=.348+.033*k
            s('forearm_'+side,'weave',[(x,.236,1.49,.032,.033),(x+.02,.291,1.342,.052,.043),
                                       (x+.073,.18,1.134,.033,.042),(x+.114,.017,.951+.091*k,.004,.005)],
              7,shade=[.41,.86,.72,.4])
        # Long brocade split stole rooted to each front cloth chain.
        panel='cloth'+('0' if m.sign==1 else '9')
        s(panel+'_1','weave',[(.071,.185,1.609,.063,.038),(.091,.222,1.424,.085,.038),
                              (.114,.306,1.183,.098,.031),(.143,.36,1.02,.014,.012)],8)
        s(panel+'_1','ormolu',[(.045,.21,1.588,.009,.008),(.087,.267,1.417,.012,.011),
                               (.111,.342,1.172,.009,.009),(.143,.371,1.021,.004,.006)],6)
    m.sign=1
    if not radiant:
        # A bent, pleated witch's hat with a turned brim.
        s('head','weave',[(0,.042,2.263,.197,.204),(0,.02,2.346,.177,.183),
                          (.038,-.028,2.506,.106,.128),(.129,-.085,2.648,.049,.056),
                          (.278,-.155,2.626,.008,.011)],18,shade=[.47,.91,.78,.63,.55])
        brim = []
        for a in np.linspace(0,tau,41):
            brim.append((.326*cos(a),.047+.328*sin(a),2.306+.042*cos(3*a)+.032*sin(a),.137,.015))
        # Close the brim directly in radial coordinates to avoid twist around the opening.
        s('head','weave',brim,8,radial=True)
        s('head','ormolu',[(x*1.39,.047+(y-.047)*1.39,z,.009,.009) for x,y,z,*_ in brim],6,axis=(0,0,1))


def main():
    recipes = {'golem': (1.35,golem), 'construct': (1.12,construct),
               'wisp': (1.,wisp), 'wraith': (1.20,wraith), 'treant': (1.45,treant)}
    updates = {}
    for path in sorted(ROOT.glob('*.glb')):
        family = path.stem.split('-')[0]
        if family not in recipes:
            continue
        height, fn = recipes[family]
        model = Sculpture(path, height)
        if any(m.get('extras',{}).get('finish') for m in model.doc['materials']):
            continue
        fn(model)
        updates[path.stem] = model.save()
    index = ROOT / 'manifest.json'
    items = json.loads(index.read_text())
    for item in items:
        item.update(updates.get(item['id'],{}))
    index.write_text(json.dumps(items, indent=1)+'\n')


if __name__ == '__main__':
    main()
