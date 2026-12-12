"""Minimal glTF skeleton reader (numpy only): node TRS, world matrices, skin joints."""
import json, struct
import numpy as np


def quat_mat(q):
    x, y, z, w = q
    return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)],
                     [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)],
                     [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])


def trs(node):
    m = np.eye(4)
    if 'matrix' in node:
        return np.array(node['matrix']).reshape(4, 4).T
    s = np.array(node.get('scale', [1, 1, 1]))
    m[:3, :3] = quat_mat(node.get('rotation', [0, 0, 0, 1])) * s
    m[:3, 3] = node.get('translation', [0, 0, 0])
    return m


class Glb:
    def __init__(self, path):
        raw = open(path, 'rb').read()
        n = struct.unpack_from('<I', raw, 12)[0]
        self.doc = json.loads(raw[20:20+n])
        self.bin = raw[20+n+8:]
        d = self.doc
        self.parent = {}
        for i, nd in enumerate(d['nodes']):
            for c in nd.get('children', []):
                self.parent[c] = i
        skin = d['skins'][0]
        self.joints = skin['joints']
        self.names = [d['nodes'][j]['name'] for j in self.joints]
        self.ibm = self.accessor(skin['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)

    def accessor(self, i):
        a = self.doc['accessors'][i]
        v = self.doc['bufferViews'][a['bufferView']]
        dt = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}[a['componentType']]
        n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
        off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        return np.frombuffer(self.bin, dt, a['count']*n, off).reshape(a['count'], n)

    def world(self, local=None):
        """World matrix of every node; local overrides {node: 4x4}."""
        local = local or {}
        out = {}
        def w(i):
            if i in out:
                return out[i]
            m = local.get(i, trs(self.doc['nodes'][i]))
            if i in self.parent:
                m = w(self.parent[i]) @ m
            out[i] = m
            return m
        for i in range(len(self.doc['nodes'])):
            w(i)
        return out
