"""Bakes what the light needs to know about each finished hero, from the painting on its body.

  python3 tools/characters/bake_surfaces.py [--out DIR] [--masks DIR] [hero ...]

Reads  game/public/assets/characters/<hero>.glb (never changed)
       tools/characters/masks/<hero>.webp       the first mask, whose occlusion (red) is kept
Writes game/public/assets/characters/surfaces/<hero>.webp         512  occlusion, roughness, metalness
       game/public/assets/characters/surfaces/<hero>-normal.webp  1024 relief, tangent space, y pointing DOWN the picture

The heroes came with one painted picture each, so material and relief are read out of the paint: metal is what shows hard
bright glints on a metal's colour, leather is brown and smooth, skin and hair go by colour and by the bones that carry them.
hero_materials.py says where on
each body metal, glass and enamel are, because grey cloth and grey steel are the same paint. Needs numpy, scipy and Pillow.
"""
import io, json, struct, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from hero_materials import GILT, PLAIN, ZONES

ROOT = Path(__file__).resolve().parents[2]
CAST = ROOT / 'game/public/assets/characters'
FIRST = ROOT / 'tools/characters/masks'


def glb(path):
    b = path.read_bytes(); n = struct.unpack('<I', b[12:16])[0]
    return json.loads(b[20:20 + n]), b[28 + n:]


def accessor(j, b, i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]
    t = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]
    w = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); size = np.dtype(t).itemsize * w; stride = v.get('byteStride', size)
    raw = np.frombuffer(b, 'u1', stride * (a['count'] - 1) + size, o)
    at = np.arange(a['count'])[:, None] * stride + np.arange(size)
    out = raw[at].copy().view(t).reshape(a['count'], w)
    return out / np.iinfo(t).max if a.get('normalized') else out


def raster(uv, tris, values, n):
    """Paints per-vertex values into the atlas. Returns the picture and which texels a triangle covers."""
    out = np.zeros((n, n, values.shape[1]), 'f4'); hit = np.zeros((n, n), bool); p = uv * n - .5
    for t in tris:
        a, b, c = p[t]; x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int)
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, n - 1), min(y1, n - 1)
        d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9 or x1 < x0 or y1 < y0: continue
        y, x = np.mgrid[y0:y1 + 1, x0:x1 + 1]
        v = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / d; w = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / d
        m = (v >= -.01) & (w >= -.01) & (v + w <= 1.01)
        if not m.any(): continue
        vv, ww = v[m][:, None], w[m][:, None]
        out[y[m], x[m]] = values[t[0]] * (1 - vv - ww) + values[t[1]] * vv + values[t[2]] * ww; hit[y[m], x[m]] = True
    return out, hit


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def bake(hero, out, masks):
    j, b = glb(CAST / f'{hero}.glb'); prim = j['meshes'][0]['primitives'][0]; at = prim['attributes']
    v = j['bufferViews'][j['images'][0]['bufferView']]; o = v.get('byteOffset', 0)
    paint = np.asarray(Image.open(io.BytesIO(b[o:o + v['byteLength']])).convert('RGB').resize((2048, 2048)), 'f4') / 255
    uv, pos = accessor(j, b, at['TEXCOORD_0']), accessor(j, b, at['POSITION']); tris = accessor(j, b, prim['indices']).reshape(-1, 3)
    names = [j['nodes'][i].get('name', '') for i in j['skins'][0]['joints']]; joints, weights = accessor(j, b, at['JOINTS_0']), accessor(j, b, at['WEIGHTS_0'])
    share = lambda *keys: (np.array([n.startswith(keys) for n in names], 'f4')[joints] * weights).sum(1)
    info = np.c_[share('head', 'neck', 'jaw'), share('hand', 'thumb', 'finger', 'forearm', 'upperarm'), pos].astype('f4')
    # At half size, then up: the edges only need to be right to a texel of the 1024 map.
    where, hit = raster(uv, tris, info, 1024)
    near = nd.distance_transform_edt(~hit, return_distances=False, return_indices=True); where = where[tuple(near)]
    big = lambda a: np.repeat(np.repeat(a, 2, 0), 2, 1)
    inside = big(hit); fill = nd.distance_transform_edt(~inside, return_distances=False, return_indices=True); paint = paint[tuple(fill)]
    border = nd.distance_transform_edt(inside)
    head, limb = big(where[..., 0]), big(where[..., 1])

    # --- what is it made of
    hi, lo = paint.max(2), paint.min(2); r, g, bl = np.moveaxis(paint, 2, 0); sat = (hi - lo) / np.maximum(hi, .02); L = paint @ np.array([.3, .59, .11], 'f4')
    cover = inside.astype('f4')
    def soft(a, s): return nd.gaussian_filter(a * cover, s, mode='wrap') / np.maximum(nd.gaussian_filter(cover, s, mode='wrap'), 1e-3)
    mean = soft(L, 9); spread = np.sqrt(np.maximum(soft(L * L, 9) - mean ** 2, 0)); glint = soft(np.maximum(L - soft(L, 14) - .10, 0), 7)
    hue = np.where((r >= hi - 1e-3) & (bl <= g + .03), (g - lo) / np.maximum(hi - lo, .01), 0)
    reach = np.maximum(step(.25, .75, head), step(.25, .75, limb))
    skin = reach * step(.16, .30, hue) * (1 - step(.70, .84, hue)) * step(.12, .22, sat) * (1 - step(.62, .76, sat)) * step(.2, .34, hi)
    skin = soft(skin, 5); skin *= step(.35, .65, skin)
    hair = step(.5, .8, head) * (1 - step(.22, .36, mean)) * (1 - step(.3, .5, soft(sat, 6))) * (1 - skin)
    warm = step(.03, .07, soft(np.clip(r - bl, 0, 1), 3)) * step(.36, .5, soft(hue, 4)) * (1 - step(1.02, 1.1, soft(hue, 4)))
    tint = soft(sat, 3); grey = 1 - step(.22, .36, tint)
    gold = step(.08, .16, spread) * step(.004, .016, glint) * warm * step(.26, .42, tint) * step(.24, .36, mean) * (1 - skin) * (hero in GILT)
    # What each kind of zone looks for in the paint, whether it is metal, and how rough it is.
    KINDS = {
        'steel': (grey * step(.14, .24, L), 1, .42), 'light': (grey * step(.36, .48, L), 1, .40), 'gold': (warm * step(.18, .3, tint) * step(.14, .24, L), 1, .40),
        'copper': (step(.34, .48, tint) * step(.13, .2, soft(hue, 3)) * (1 - step(.62, .75, soft(hue, 3))) * step(.16, .26, L), 1, .42),
        'plate': ((1 - step(.3, .45, tint)) * (1 - step(.03, .06, soft(bl - r, 6))) * step(.03, .07, soft(L, 3)), 1, .54), 'beard': (grey * step(.3, .42, soft(L, 3)), 0, .47), 'enamel': (grey * step(.36, .5, soft(L, 3)), 0, .27),
        'lacquer': (step(.45, .6, tint) * (r > g * 1.4) * step(.2, .32, hi), 0, .42), 'gloss': (np.ones_like(L), 0, .24), 'glass': (step(.4, .55, soft(L, 4)), 0, .12),
        'ice': (step(.42, .55, soft(L, 4)), 0, .16), 'gem': (step(.08, .16, soft(bl - np.minimum(r, g), 3)) * step(.2, .3, hi), 0, .12),
        'vial': (step(.45, .6, soft(sat, 3)) * step(.5, .7, hi) * (g > r * .85), 0, .12), 'redglass': (step(.7, .8, tint) * step(.25, .4, hi), 0, .14)}
    x, y, z = (big(where[..., i]) for i in (2, 3, 4)); hard, hard_rough, bright = np.zeros_like(L), np.full_like(L, .5), gold.copy(); middle = np.median(pos[:, 2])
    for what, x0, x1, y0, y1, *side in ZONES.get(hero, []):
        paint_, metal_, rough_ = KINDS[what.lstrip('|')]; at_ = np.abs(x) if what[0] == '|' else x
        w = ((at_ > x0) & (at_ < x1) & (y > y0) & (y < y1)).astype('f4')
        if side: w *= (z > middle) if side[0] == 'f' else (z < middle)
        w = step(.35, .65, soft(w * paint_, 1.5))
        if what == 'beard': hair = np.maximum(hair, w); continue
        hard_rough = hard_rough * (1 - w) + rough_ * w; hard = np.maximum(hard, w); bright = np.maximum(bright * (1 - w), w * metal_)
    skin = skin * (1 - hard); hair = hair * (1 - hard); metal = step(.3, .62, soft(bright, 1.2)); hard = np.maximum(hard, metal)
    hard_rough = np.where(hard_rough == .5, .42, hard_rough)
    leather = step(.2, .34, soft(sat, 6)) * step(.25, .4, soft(hue, 6)) * (1 - step(.45, .6, mean)) * (1 - skin) * (1 - hard) * PLAIN.get(hero, 1)
    black = (1 - step(.10, .2, mean)) * (1 - step(.25, .4, soft(sat, 6))) * (1 - hair) * (1 - metal)

    # --- roughness: the material first, then its own wear: rubbed edges shine, creases stay dull
    first = np.asarray(Image.open(FIRST / f'{hero}.webp').convert('RGB').resize((1024, 1024), 1), 'f4') / 255
    wear = np.clip((L - soft(L, 6)) / .12, -1, 1)
    rough = np.full_like(L, .84); rough += (.70 - rough) * black; rough += (.56 - rough) * leather; rough += (.47 - rough) * hair; rough += (.52 - rough) * skin; rough += (hard_rough - rough) * hard
    rough -= wear * (.05 + .10 * leather + .06 * metal) * (1 - .7 * skin)
    small = lambda a, n: np.asarray(Image.fromarray(a.astype('f4')).resize((n, n), Image.BOX))
    ao = small(np.asarray(Image.fromarray(first[..., 0]).resize((2048, 2048), 1)), 512)
    orm = np.stack([ao, small(np.clip(rough, .1, .95), 512), small(metal * .72, 512)], 2)

    # --- relief: threads and stitches, then seams and straps, then folds. Paint edges are soft-clipped, or a dyed stripe would be a cliff.
    h = np.zeros_like(L); T = np.sqrt(np.maximum(L, 0)); a = T
    for s, amount, limit in ((1.4, .9, .05), (3.2, 1.5, .08), (7, 2.6, .10), (17, 4.2, .12)):
        c = soft(T, s); band = a - c; a = c; band = np.sign(band) * np.maximum(np.abs(band) - .006 - .016 * black, 0); h += amount * limit * np.tanh(band / limit) * (1 - .5 * black) * (1 - hard * (.55 if s < 3 else .82))  # a painted reflection is not a dent
    h *= (1 - .8 * skin) * (1 + .35 * leather - .25 * hair) * step(1, 5, border)
    h = small(h, 1024)
    dx, dy = nd.sobel(h, 1, mode='wrap') / 8, nd.sobel(h, 0, mode='wrap') / 8; slope = np.stack([-dx, -dy], 2) * 9.5
    slope /= np.maximum(1, np.linalg.norm(slope, axis=2, keepdims=True) / .95)
    n = np.dstack([slope, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    save = lambda a, p, q: Image.fromarray(np.uint8(np.clip(a * 255 + .5, 0, 255))).save(p, quality=q, method=6)
    out.mkdir(parents=True, exist_ok=True)
    save(orm, out / f'{hero}.webp', 88); save(n * .5 + .5, out / f'{hero}-normal.webp', 84)
    if masks:
        masks.mkdir(parents=True, exist_ok=True); save(np.stack([small(metal, 1024), small(np.maximum(leather, hard * (1 - metal)), 1024), small(np.maximum(hair, skin), 1024)], 2), masks / f'{hero}.png', 100)
    return f"{hero} metal {metal[inside].mean():.3f} skin {skin[inside].mean():.3f} leather {leather[inside].mean():.3f} hair {hair[inside].mean():.3f} normal {(out / f'{hero}-normal.webp').stat().st_size // 1024}k mask {(out / f'{hero}.webp').stat().st_size // 1024}k"


if __name__ == '__main__':
    args = sys.argv[1:]; opt = {}
    while args and args[0].startswith('--'): opt[args[0]] = Path(args[1]); args = args[2:]
    heroes = args or [p.stem for p in sorted(CAST.glob('oath-*.glb'))]
    with ProcessPoolExecutor(4) as pool:
        for line in pool.map(bake, heroes, [opt.get('--out', CAST / 'surfaces')] * len(heroes), [opt.get('--masks')] * len(heroes)): print(line, flush=True)
