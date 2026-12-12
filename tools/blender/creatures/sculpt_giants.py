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
    """The forge golem is already an armour of plates over a molten core. Frame the heart with a
    gilded pointed arch and bind each wrist cuff with a bronze ring."""
    s = m.sweep
    for side, m.sign in [('L', 1), ('R', -1)]:
        # Arch rails rising either side of the heart gem to a point under the collar.
        s('chest', 'ormolu', [(.012, .585, 2.30, .012, .014), (.07, .58, 2.22, .02, .02),
                              (.085, .575, 2.08, .022, .02), (.05, .57, 1.95, .016, .016),
                              (.006, .565, 1.90, .006, .006)], 6)
        arm = 'forearm_' + side
        s(arm, 'ormolu', [(.84, .280, 1.10, .245, .25), (.84, .284, 1.075, .255, .26),
                          (.84, .288, 1.05, .245, .25)], 12)
        # Studs across the brow course.
        for i in range(3):
            x = .07 + .085 * i
            s('head', 'ormolu', [(x, .715, 2.735 - .012 * i, .022, .016), (x, .735, 2.73 - .012 * i, .016, .012),
                                 (x, .745, 2.725 - .012 * i, .004, .004)], 6)


def construct(m):
    """The forge construct carries its own panels, hinges and trims. Add gilded bolt heads on the
    belt and gorget and a gilded crest edge on each pauldron dome."""
    s = m.sweep

    def stud(bone, x, y, z, r=.016, d=(0, 1, 0)):
        d = np.asarray(d, float)
        p = np.array([x, y, z])
        s(bone, 'ormolu', [(*p, r, r), (*(p + d * r * .6), r * .8, r * .8), (*(p + d * r), r * .25, r * .25)], 6)

    for side, m.sign in [('L', 1), ('R', -1)]:
        for i in range(3):
            stud('hips', .07 + .085 * i, .175 - .01 * i, 1.17)
            stud('chest', .05 + .06 * i, .225 - .02 * i, 1.94)
        # Crest edge riding over the pauldron dome, front to back.
        s('clav_' + side, 'ormolu', [(.58, .25, 1.99, .012, .012), (.60, .14, 2.09, .018, .02),
                                     (.61, .0, 2.13, .02, .022), (.60, -.14, 2.09, .018, .02),
                                     (.58, -.24, 1.99, .012, .012)], 6)


def wisp(m):
    """The forge wisp carries its heart, light lattice, shell plates and ribbons. Gild a hinged
    fork on each orbiting shard (following its own spin)."""
    for i in range(10):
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
