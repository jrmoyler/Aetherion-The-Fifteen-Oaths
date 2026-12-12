"""Finishing pass on packed Blender exports. From repo root, run
python tools/blender/creatures/sculpt_beasts.py after rebuilding the base GLBs.
Requires NumPy. Already finished GLBs are skipped.

All fields use metres in the rest pose (+Y up, +Z muzzle). Apply the same
continuous field to every seam, down to teeth, horns and iris meshes. Leave
armature, gait, non-wing weights, UV layout and baked PBR texture channels intact.
"""
import json
import struct
from pathlib import Path
import numpy as np

MODELS = Path('game/public/assets/creatures')
FAMILIES = {'hound', 'stag', 'boar', 'drake', 'raptor', 'spider', 'serpent'}


def ramp(t, a, b):
    u = np.clip((t-a)/(b-a), 0, 1)
    return u*u*(3-2*u)


def bell(t, center, radius):
    return np.exp(-((t-center)/radius)**2)


def form(family, v):
    """Bind-space reshaping applied on top of the forge export.

    The forge clay now carries the anatomy itself (skull and muzzle, chest, shoulder and hip
    masses, tapered legs on compact feet, smooth tails), so the old broad-brush warps -- splayed
    'slipper' pads, inflated skulls, fattened tails -- are gone.  Only the drake's wing fan is still
    re-lofted here, because stitch_wings() re-seams the membrane in these final coordinates."""
    x, y, z = v.T
    X, Y, Z = v.copy().T
    if family == 'drake':
        # Arch leading spar, lift tips, open negative space between the
        # outer digits and body. Let the tail curve opposite the sweep.
        wing = ramp(abs(x), .34, .88)*ramp(y, .86, 1.54)
        X += .41*x*wing
        Y += wing*(.58+.31*bell(z, -.55, .47))
        Z -= .30*wing*ramp(-z, .12, 1.66)
        tail = ramp(-z, 2.25, 3.41)*ramp(y, 1.1, .72)
        X += .07*tail
        Y += .075*tail
    return np.column_stack((X, Y, Z))


def pigment(family, slot, v):
    """Linear-light, bilateral coat masks stored as normalized RGBA8."""
    x, y, z = v.T
    x = abs(x)
    col = np.ones((len(v), 4))
    def wash(mask, color):
        col[:, :3] *= 1+mask[:, None]*(np.array(color)-1)
    if slot == 'body':
        face = {
            'hound': (.925, .69, .048), 'stag': (1.50, .67, .053),
            'drake': (2.37, 1.42, .11), 'boar': (.856, .805, .073),
            'raptor': (1.665, .935, .067), 'serpent': (1.28, .765, .064)
        }
        if family in face:
            ey, ez, r = face[family]
            wash(bell(y, ey+.18*(ez-z), .69*r)*bell(z, ez-.5*r, 2*r),
                 (.09, .10, .14))
            wash(ramp(z, ez, ez+2.3*r)*bell(y, ey-1.07*r, .22*r),
                 (.29, .21, .19))
        if family in ('hound', 'stag', 'boar'):
            height, nose, dorsal = {
                'hound': (.85, .81, .73), 'stag': (1.19, .85, 1.04),
                'boar': (1.14, 1.02, .96),
            }[family]
            wash(ramp(z, nose-.022, nose+.015)*ramp(y, height*.44, height*.66), (.09,.08,.075))
            wash(ramp(y, height*.44, .055), (.19,.16,.15))
            edge = y-dorsal-.14*z+.026*np.sin(27*z+11*y)+.013*np.sin(48*z-5*y)
            wash(ramp(edge,-.11,.04)*ramp(z, .53, .25), (.30,.32,.40))
            wash(bell(edge,-.125,.04)*ramp(z,.49,.24), (.88,.74,.56))
            if family == 'hound':
                wash(bell(y, .65, .14)*bell(z, .16, .23)*ramp(np.cos(48*z-22*y), .2, 1), (.30,.34,.39))
            if family == 'stag':
                for i in range(8):
                    wash(bell(z,.25-i*.077,.021)*bell(y, .995-.043*(i%2),.024), (.25,.21,.17))
        if family in ('drake', 'raptor'):
            scale = 1 if family == 'drake' else .68
            wash(ramp(y,.56,.08), (.19,.21,.26))
            band = np.cos((z+.21*y+.41*x)*19/scale+.39*np.sin(29*y))
            wash(ramp(band, -.16, .89)*ramp(z, .8*scale, .14*scale)*ramp(y, .41, .78), (.22,.25,.34))
            wash(ramp(x,.34,.85)*ramp(y,.86,1.52), (.23,.19,.15))
        if family == 'serpent':
            wash(ramp(np.sin(z*21+y*26+5*x), .04, .77)*ramp(y,1.22,1.1),(.17,.26,.31))
        if family == 'spider':
            wash(ramp(np.cos(y*21-1.8*x),.08,.74)*ramp(x,.20,.48), (.21,.20,.28))
            wash(ramp(np.cos(z*16+10*x),-.1,.82)*ramp(-z,.02,.23), (.37,.26,.27))
    if slot == 'secondary' and family == 'serpent':
        eye = np.hypot((x-.269)*1.27, y-1.075)
        wash(bell(eye,.087,.034)+.64*bell(eye,0,.031), (.092,.094,.10))
    if slot == 'secondary' and family == 'drake':
        wash(ramp(-z,.73,1.78),(.28,.17,.17))
    if slot == 'accent' and family == 'stag':
        wash(ramp(y,2.07,1.50),(.35,.24,.16))
    return np.rint(np.clip(col, 0, 1)*255).astype('u1')



def stitch_wings(gltf, data, attrs, points, new):
    """Unify the trailing edge of the arm gusset and fan.

    The forge scallops the gusset even at its inner seam, then binds the
    *whole* matching ray of the fan to the hip. Re-loft the seam in final
    coordinates from back to wrist and share a matching skin gradient.
    """
    names = [gltf['nodes'][i]['name'] for i in gltf['skins'][0]['joints']]
    def groups(key, dtype):
        acc = gltf['accessors'][attrs[key]]
        buf = gltf['bufferViews'][acc['bufferView']]
        return np.frombuffer(data, dtype, 4*len(points), buf['byteOffset']).reshape(-1,4)
    joints = groups('JOINTS_0', 'u1')
    weights = groups('WEIGHTS_0', '<f4')
    seam = []
    for side, sign in [('L', -1), ('R', 1)]:
        upper, fore, spine, hip = [names.index(n) for n in
                                    ('wing1_'+side, 'wing2_'+side, 'spine1', 'hips')]
        x,y,z = points.T
        sx = x*sign
        def influence(b):
            return np.sum(weights*(joints == b), axis=1)
        arm = influence(upper)+influence(fore)
        body = influence(spine)+influence(hip)
        inner = (sx>0) & (z>-.85) & (body>.86) & (influence(hip)>.3)
        gusset = (sx>0) & (z>-.85) & (influence(hip)==0) & (arm>.02)
        ridge = gusset & (arm>.90)
        wrist = new[ridge & (sx>1)].mean(0)
        base = new[inner & (sx<.4)].mean(0)
        # The membrane follows the elbow proximally, the wrist distally.
        for i in np.flatnonzero(gusset):
            t = ramp(sx[i], .47, .84)
            w = arm[i]
            joints[i] = [upper,fore,spine,hip]
            weights[i] = [w*(1-t),w*t,(1-w)*.6,(1-w)*.4]
        center = gusset & (arm>.35) & (arm<.65) & (z<-.59)
        edge = {}
        for i in np.flatnonzero(inner|center):
            # Pin middle knots and both endpoints. Slightly overlap the two
            # skins to cover differential flex between sampled edge knots.
            t = .5 if center[i] else np.interp(sx[i], [.37,.49,.62,.745,.875,.99], [0,.19,.35,.5,.76,1])
            # Keep both faces of the closed membrane distinct. Compute
            # layer from the signed distance to the original edge.
            depth = y[i] - (1.536 if center[i] else .962+.821*sx[i])
            layer = .006 if depth>0 else -.006
            new[i] = base*(1-t) + wrist*t + np.array([-sign*.78, .63, 0])*layer
            new[i,2] += (-.065 if center[i] else .042)*np.sin(t*np.pi)
            if layer > 0:
                if center[i]:
                    mid = i
                else:
                    edge[round(t,1)] = i
            joints[i] = [fore,spine,hip,0]
            weights[i] = [t,.6*(1-t),.4*(1-t),0]
        # A narrow continuous hem from the single gusset knot to the
        # denser fan closes the split during full wing extension.
        knots = [edge[t] for t in sorted(edge)]
        assert len(knots) == 6
        for a,b in zip(knots, knots[1:]):
            seam.append((a,b,mid) if sign>0 else (b,a,mid))
    return np.asarray(seam, dtype='<u2')


def sculpt(path, family):
    source = path.read_bytes()
    size = struct.unpack_from('<I', source, 12)[0]
    gltf = json.loads(source[20:20+size])
    primitives = gltf['meshes'][0]['primitives']
    if all('COLOR_0' in p['attributes'] for p in primitives):
        return
    data = bytearray(source[28+size:])
    def view(i):
        acc = gltf['accessors'][i]
        buf = gltf['bufferViews'][acc['bufferView']]
        assert acc['type']=='VEC3' and acc['componentType']==5126 and 'byteStride' not in buf
        start = buf.get('byteOffset',0)+acc.get('byteOffset',0)
        return np.frombuffer(data, '<f4', 3*acc['count'], start).reshape(-1,3)
    for prim in primitives:
        attrs = prim['attributes']
        assert 'COLOR_0' not in attrs
        points = view(attrs['POSITION']).astype(float)
        slot = gltf['materials'][prim['material']]['name']
        colors = pigment(family, slot, points)
        if family == 'hound' and '02' not in path.stem and slot == 'body':
            colors = np.rint(255 - (255-colors)*.56).astype('u1')
        # Inverse transpose of the local deformation gradient preserves
        # authored split normals at UV seams. Reject any local foldover.
        delta = 1e-5
        jac = np.stack([(form(family,points+d)-form(family,points-d))/(2*delta)
                        for d in delta*np.eye(3)], axis=1)
        assert np.linalg.det(jac).min() > 0, (family, slot, np.linalg.det(jac).min())
        normals = np.linalg.solve(jac, view(attrs['NORMAL'])[:,:,None])[:,:,0]
        view(attrs['NORMAL'])[:] = normals/np.linalg.norm(normals,axis=1,keepdims=True)
        new = form(family, points).astype('<f4')
        if family == 'drake' and slot == 'secondary':
            seam = stitch_wings(gltf, data, attrs, points, new)
            indices = gltf['accessors'][prim['indices']]
            assert indices['componentType'] == 5123
            buf = gltf['bufferViews'][indices['bufferView']]
            start, length = buf['byteOffset'], buf['byteLength']
            strip = data[start:start+length] + seam.tobytes()
            buf.update(byteOffset=len(data),byteLength=len(strip))
            indices['count'] += seam.size
            data.extend(strip)
        assert np.isfinite(new).all()
        view(attrs['POSITION'])[:] = new
        gltf['accessors'][attrs['POSITION']].update(min=new.min(0).tolist(), max=new.max(0).tolist())
        attrs['COLOR_0'] = len(gltf['accessors'])
        gltf['accessors'].append(dict(bufferView=len(gltf['bufferViews']), count=len(points),
                                      componentType=5121, normalized=True, type='VEC4'))
        gltf['bufferViews'].append(dict(buffer=0,byteOffset=len(data),byteLength=colors.nbytes,target=34962))
        data.extend(colors.tobytes())
    gltf['buffers'][0]['byteLength'] = len(data)
    meta = json.dumps(gltf,separators=(',',':'),allow_nan=False).encode()
    meta += b' '*(-len(meta)%4)
    header = struct.pack('<4sIII4s', b'glTF', 2, 28+len(meta)+len(data), len(meta), b'JSON')
    path.write_bytes(header+meta+struct.pack('<I4s',len(data),b'BIN\0')+data)
    return sum(gltf['accessors'][p['indices']]['count']//3 for p in primitives)


if __name__ == '__main__':
    manifest = MODELS/'manifest.json'
    entries = json.loads(manifest.read_text())
    for entry in entries:
        if entry['archetype'] in FAMILIES:
            path = MODELS/(entry['id']+'.glb')
            entry['tris'] = sculpt(path, entry['archetype']) or entry['tris']
            entry['bytes'] = path.stat().st_size
    manifest.write_text(json.dumps(entries,indent=1)+'\n')
