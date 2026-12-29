"""Read and write the few parts of GLB the boss builder needs."""
import io
import json
import struct

import numpy as np
from PIL import Image

KIND = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
CODE = {'i1': 5120, 'u1': 5121, '<i2': 5122, '<u2': 5123, '<u4': 5125, '<f4': 5126}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


class Glb:
    def __init__(self, path):
        raw = open(path, 'rb').read()
        size = struct.unpack('<I', raw[12:16])[0]
        self.json, self.bin = json.loads(raw[20:20 + size]), raw[28 + size:]

    def accessor(self, i):
        a = self.json['accessors'][i]
        view, kind, width = self.json['bufferViews'][a['bufferView']], KIND[a['componentType']], WIDTH[a['type']]
        start = view.get('byteOffset', 0) + a.get('byteOffset', 0)
        step, item = view.get('byteStride'), np.dtype(kind).itemsize * width
        if step and step != item:
            rows = np.lib.stride_tricks.as_strided(np.frombuffer(self.bin, 'u1', offset=start), (a['count'], item), (step, 1))
            data = np.frombuffer(rows.tobytes(), kind)
        else:
            data = np.frombuffer(self.bin, kind, a['count'] * width, start)
        data = data.reshape(-1, width)
        if a.get('normalized'):
            data = np.maximum(data / np.iinfo(data.dtype).max, -1)
        return data

    def image(self, texture):
        t = self.json['textures'][texture]
        source = t.get('source', t.get('extensions', {}).get('EXT_texture_webp', {}).get('source'))
        view = self.json['bufferViews'][self.json['images'][source]['bufferView']]
        start = view.get('byteOffset', 0)
        return Image.open(io.BytesIO(self.bin[start:start + view['byteLength']])).convert('RGB')


class Writer:
    def __init__(self):
        self.blob, self.views, self.accessors = bytearray(), [], []

    def view(self, data, target=None):
        while len(self.blob) % 4:
            self.blob.append(0)
        entry = {'buffer': 0, 'byteOffset': len(self.blob), 'byteLength': len(data)}
        if target:
            entry['target'] = target
        self.blob += data
        self.views.append(entry)
        return len(self.views) - 1

    def add(self, array, kind, shape, target=None, normalized=False, bounds=False):
        array = np.ascontiguousarray(array, dtype=kind)
        entry = {'bufferView': self.view(array.tobytes(), target), 'componentType': CODE[kind], 'count': array.size // WIDTH[shape], 'type': shape}
        if normalized:
            entry['normalized'] = True
        if bounds:
            rows = array.reshape(-1, WIDTH[shape])
            entry['min'], entry['max'] = rows.min(0).tolist(), rows.max(0).tolist()
        self.accessors.append(entry)
        return len(self.accessors) - 1

    def save(self, path, doc):
        while len(self.blob) % 4:
            self.blob.append(0)
        doc = {'asset': {'version': '2.0', 'generator': 'aetherion boss forge'}, **doc, 'bufferViews': self.views, 'accessors': self.accessors, 'buffers': [{'byteLength': len(self.blob)}]}
        text = json.dumps(doc, separators=(',', ':')).encode()
        text += b' ' * (-len(text) % 4)
        with open(path, 'wb') as f:
            f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(self.blob)))
            f.write(struct.pack('<I4s', len(text), b'JSON') + text)
            f.write(struct.pack('<I4s', len(self.blob), b'BIN\0') + bytes(self.blob))
