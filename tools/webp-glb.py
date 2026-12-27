"""Re-encode the PNG and JPEG pictures inside a GLB as WebP (EXT_texture_webp, which three's loader reads by itself).

    python3 tools/webp-glb.py [--max 1024] [--quality 86] model.glb ...

Normal maps are kept a little sharper than colour. Pictures with alpha stay lossless in alpha. Geometry is untouched;
run tools/pack-glb.mjs afterwards to pack that.
"""
import io, json, struct, sys
from PIL import Image

args = sys.argv[1:]
limit = int(args[args.index('--max') + 1]) if '--max' in args else 1024
quality = int(args[args.index('--quality') + 1]) if '--quality' in args else 86
files = [a for i, a in enumerate(args) if a.endswith('.glb')]
for path in files:
    data = open(path, 'rb').read()
    n = struct.unpack('<I', data[12:16])[0]
    doc, blob = json.loads(data[20:20 + n]), data[28 + n:]
    normals = {doc['textures'][m['normalTexture']['index']].get('source') for m in doc.get('materials', []) if 'normalTexture' in m}
    fresh = {}
    for i, image in enumerate(doc.get('images', [])):
        if 'bufferView' not in image or image.get('mimeType') == 'image/webp':
            continue
        view = doc['bufferViews'][image['bufferView']]
        picture = Image.open(io.BytesIO(blob[view.get('byteOffset', 0):][:view['byteLength']]))
        picture = picture.convert('RGBA' if 'A' in picture.getbands() and picture.getchannel('A').getextrema()[0] < 255 else 'RGB')
        if max(picture.size) > limit:
            scale = limit / max(picture.size)
            picture = picture.resize([max(1, round(s * scale)) for s in picture.size], Image.LANCZOS)
        out = io.BytesIO()
        picture.save(out, 'WEBP', quality=quality + 6 if i in normals else quality, method=6, alpha_quality=100)
        if out.tell() < view['byteLength']:
            fresh[image['bufferView']] = out.getvalue()
            image['mimeType'] = 'image/webp'
    if not fresh:
        continue
    body = bytearray()
    for i, view in enumerate(doc['bufferViews']):
        part = fresh.get(i) or blob[view.get('byteOffset', 0):][:view['byteLength']]
        view['byteOffset'], view['byteLength'] = len(body), len(part)
        body += part + b'\0' * (-len(part) % 4)
    doc['buffers'] = [{'byteLength': len(body)}]
    for texture in doc.get('textures', []):
        if doc['images'][texture['source']].get('mimeType') == 'image/webp':
            texture['extensions'] = {**texture.get('extensions', {}), 'EXT_texture_webp': {'source': texture.pop('source')}}
    for key in ('extensionsUsed', 'extensionsRequired'):
        doc[key] = sorted({*doc.get(key, []), 'EXT_texture_webp'})
    text = json.dumps(doc, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(body)) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(body), b'BIN\0') + body)
    print(path.split('/')[-1], len(data), '->', 28 + len(text) + len(body))
