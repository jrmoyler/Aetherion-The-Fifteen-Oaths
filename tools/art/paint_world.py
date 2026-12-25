"""Paint the open-world tiles and the touch controls out of the layers world-layers.mjs cut.

  node tools/art/world-layers.mjs WORK && python3 tools/art/paint_world.py WORK
Writes game/public/ui/world-tiles.webp (200 px cells: 192 px picture, 4 px bleed), game/public/ui/field-controls.webp
(nine 144 px cells on nothing) and the cell table game/src/ui/world-cells.js.
"""
import json, os, sys, zlib
from multiprocessing import Pool
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from paint_lib import *
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
# ramp, gloss, highlight, relief depth, grain (freq, x stretch, y stretch, amount), dome width, glow
M = {
 'wood': (['#2a170b', '#7a4c26', '#b98348', '#ecc88c'], 12, .12, .05, (14, .25, 2.2, .20), .05, 0), 'bark': (['#1c120b', '#523722', '#8a6440', '#cda77a'], 10, .08, .06, (20, 1.8, .4, .26), .06, 0),
 'leaf': (['#12290c', '#36701f', '#78ad3c', '#dcf08e'], 18, .25, .05, (16, 1, 1, .12), .035, 0), 'stone': (['#23252b', '#5f636b', '#9a9c9c', '#dcd8cc'], 10, .10, .075, (13, 1, 1, .24), .07, 0),
 'iron': (['#1c232c', '#5a6774', '#a3b1ba', '#f6fbff'], 34, .9, .055, (30, .3, 1.4, .10), .04, 0), 'copper': (['#3a160c', '#9a4c28', '#dc8a52', '#ffe0bc'], 30, .8, .055, (24, .5, 1.2, .10), .04, 0),
 'gold': (['#4a2a08', '#b57a22', '#efc25a', '#fff6cc'], 32, .95, .055, (26, .5, 1.2, .08), .04, 0), 'bone': (['#5a4a36', '#b09a76', '#e6d8b8', '#fffaf0'], 20, .35, .055, (22, 1, 1, .09), .05, 0),
 'fat': (['#7a4a34', '#d09a78', '#f2d2b0', '#fff4e2'], 24, .45, .05, (14, 1, 1, .10), .05, 0), 'meat': (['#4a0d10', '#a32a28', '#d8604c', '#ffc0a4'], 30, .55, .05, (20, .5, 1.6, .20), .05, 0),
 'roast': (['#2c1207', '#7c3c16', '#c27430', '#f8c880'], 30, .6, .06, (16, 1, 1, .24), .07, 0), 'leather': (['#2b140a', '#76401f', '#ae6c38', '#e4ae74'], 16, .22, .05, (34, 1, 1, .11), .045, 0),
 'fur': (['#2a1c12', '#6f4f34', '#a98360', '#e2c8a2'], 8, .05, .055, (44, 1.6, .5, .30), .06, 0), 'cloth': (['#1c2a3a', '#40607e', '#7fa0b8', '#dce8ec'], 10, .10, .055, (9, .7, 1.4, .20), .05, 0),
 'straw': (['#4a3510', '#a0792e', '#d8b45c', '#fbeab0'], 12, .18, .05, (40, 1.4, .5, .16), .03, 0), 'coal': (['#0b0a0c', '#2b2628', '#5c5452', '#b0a498'], 16, .25, .07, (14, 1, 1, .22), .06, 0),
 'ember': (['#8a1e04', '#f05a10', '#ffb43a', '#fff2b8'], 10, .1, .03, (12, 1, 1, .2), .05, .35), 'flame': (['#a62404', '#f2600e', '#ffa52c', '#ffe07a'], 8, 0, .02, (6, 1.4, .6, .30), .12, .8),
 'core': (['#ff9a20', '#ffc84a', '#ffec9c', '#fffbe0'], 8, 0, .02, (6, 1, 1, .15), .08, .8), 'crystal': (['#2a1a6a', '#6a58d8', '#b8b0ff', '#ffffff'], 40, 1., .07, (7, 1, 1, .20), .06, .35),
 'amber': (['#5a2404', '#c8700e', '#ffb838', '#fff0b0'], 44, 1.1, .06, (6, 1, 1, .14), .09, .25), 'salt': (['#5a7088', '#a8c0d0', '#e0eef4', '#ffffff'], 30, .7, .075, (12, 1, 1, .14), .06, .1),
 'water': (['#06324e', '#1a7ca4', '#6cd0e0', '#f0ffff'], 44, 1.1, .06, (6, 1, .7, .18), .10, .2), 'glass': (['#22485a', '#5c9ab0', '#b4dce4', '#ffffff'], 50, 1.1, .05, (5, 1, 1, .10), .04, .1),
 'venom': (['#20400a', '#5e9a18', '#aee03c', '#f8ffc0'], 40, .9, .05, (7, 1, 1, .16), .07, .35), 'clay': (['#3a1c10', '#8e5232', '#c98a5e', '#f4cfa4'], 14, .22, .055, (20, 1.6, .4, .12), .07, 0),
 'seed': (['#2c1a0c', '#6a4422', '#a87c46', '#ecd09a'], 24, .4, .05, (14, 1, 1, .12), .04, 0), 'paper': (['#7a6444', '#c8b084', '#eaddb8', '#fffcee'], 10, .06, .03, (18, 1, 1, .09), .02, 0),
 'ink': (['#1a120c', '#2e2016', '#4a3626', '#7c6248'], 10, .05, .01, (30, 1, 1, .1), .02, 0), 'wax': (['#4a0810', '#a01c26', '#dc4a48', '#ffc4b4'], 34, .8, .055, (8, 1, 1, .10), .05, 0),
 'blood': (['#4a0814', '#b01828', '#ea4a4c', '#ffd0c4'], 34, .8, .055, (9, 1, 1, .12), .06, .1), 'dark': (['#07080c', '#0e1016', '#1a1d26', '#30343e'], 10, .05, .02, (10, 1, 1, .1), .05, 0),
 'smoke': (['#50586a', '#8a94a4', '#b8c0c8', '#e4e8ea'], 8, 0, .02, (8, 1, 1, .3), .04, 0),
 'ivory': (['#8c7a5c', '#d8c8a4', '#f8eed4', '#ffffff'], 18, .25, .035, (20, 1, 1, .04), .03, 0), 'brass': (['#6e4210', '#c8882e', '#f2bc58', '#fff0c0'], 24, .5, .04, (20, 1, 1, .04), .03, 0), 'steel': (['#3c4c5a', '#7c94a4', '#b4c8d0', '#f4fcff'], 24, .4, .04, (20, 1, 1, .04), .03, 0),
}
ACCENT = dict(zip([f'oath-{i:02d}' for i in range(1, 16)], '#ff7a2a #9fd4f0 #a9b8ff #4fd6d8 #b88af0 #a8e0cc #9ad85a #c0ee3a #ffd878 #9a8cff #a070e8 #f04a54 #c49aff #f0b860 #52e6f2'.split()))

def coat(c, mask, matter, seed):
    extra = 0
    if matter.startswith('accent:'): a = np.array([int(ACCENT[matter[7:]][i:i + 2], 16) for i in (1, 3, 5)]); hx = lambda k: '#%02x%02x%02x' % tuple(int(np.clip(v, 0, 255)) for v in k); spec = ([hx(a * .3), hx(a * .75), hx(a * 1.05 + 14), '#ffffff'], 30, .7, .05, (18, 1, 1, .08), .03, .35)
    else: spec = M[matter]
    tones, gloss, shine, depth, (gf, gx, gy, ga), width, glow = spec
    solid = mask > .5; d = nd.distance_transform_edt(solid).astype(np.float32) / S; h = np.sqrt(np.clip(1 - (1 - np.clip(d / width, 0, 1)) ** 2, 0, 1)) + .5 * (1 - np.exp(-d / .12)); grain = fbm(seed, gf, 3, .55, gx, gy)
    if matter in ('stone', 'crystal', 'salt', 'coal', 'ember'): gap, who, v = cells(seed, 46 if matter != 'crystal' else 26)
    n = normals(h + grain * ga * .35 * solid, depth, 1.1)
    if matter in ('stone', 'crystal', 'salt', 'coal'): n = n + v * (.34 if matter != 'crystal' else .5); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    k, s, b = light(n, gloss, shine); t = .10 + .76 * k + ga * .6 * grain + .10 * (1 - Y)
    if glow: t = t + glow * .28 * (1 - np.exp(-d / .06))
    a = np.clip(nd.gaussian_filter(mask, .8), 0, 1); shade = np.clip(nd.shift(nd.gaussian_filter(solid.astype(np.float32), 7), (11, 8)), 0, 1); c = c * (1 - .62 * shade * (1 - a))[..., None]
    if glow: c = c + hexrgb(tones[2]) * (glow * .55 * np.exp(-nd.distance_transform_edt(~solid).astype(np.float32) / S / .06) * (1 - a))[..., None]
    edge = 1 - .45 * np.exp(-d / .007); c = over(c, ramp(t, list(zip((0, .36, .72, 1), tones))) * edge[..., None], a * (.62 if matter == 'glass' else .55 if matter == 'smoke' else 1)); return c + (s * a)[..., None] + hexrgb('#7a90b8') * (.20 * b * a)[..., None]

GROUND = {'material': ('#0d0e12', '#4a3a28'), 'station': ('#0b0f14', '#33465a'), 'rank': ('#0d0b14', '#4a2f3c'), 'verb': ('#0a100e', '#33503f')}
def paint(item):
    seed = zlib.crc32((item['kind'] + item['id']).encode()); masks = [(m, np.asarray(Image.open(f"{item['work']}/{p}").convert('L'), np.float32) / 255) for m, p in item['layers']]
    if item['kind'] == 'control': # painted on transparency: colour spreads under the edge so no dark fringe appears
        c = np.zeros((S, S, 3), np.float32) + hexrgb('#8a7a5c'); alpha = np.zeros((S, S), np.float32)
        for i, (m, k) in enumerate(masks): c = coat(c, k, m, seed + i * 7); alpha = np.maximum(alpha, k)
        x = np.clip(c, 0, 1) ** (1 / 2.2); im = Image.fromarray((np.dstack([x, alpha]) * 255 + .5).astype(np.uint8), 'RGBA'); return np.asarray(im.resize((144, 144), Image.LANCZOS))
    lo, hi = map(hexrgb, GROUND[item['kind']]); mist = .5 + .5 * fbm(seed, 3, 5, sx=1.5, sy=.8); c = lo + (hi - lo) * np.clip(smooth(.1, 1, mist) * (1.1 - 1.5 * np.hypot(X - .45, Y - .42)), 0, 1)[..., None]
    c = c + hi * (.35 * np.exp(-(((X - .5) / .4) ** 2 + ((Y - .88) / .07) ** 2)))[..., None]
    for i, (m, k) in enumerate(masks): c = coat(c, k, m, seed + i * 7)
    rgb = finish(c * 1.12, None, 2, 256, .42, seed); return np.asarray(Image.fromarray(rgb).resize((192, 192), Image.LANCZOS))

if __name__ == '__main__':
    work = sys.argv[1]; items = json.load(open(f'{work}/world.json')); [i.update(work=work) for i in items]
    with Pool(3) as pool: tiles = pool.map(paint, items, chunksize=2)
    world = [(i, t) for i, t in zip(items, tiles) if i['kind'] != 'control']; W = 10; rows = -(-len(world) // W); out = np.zeros((rows * 200, W * 200, 3), np.uint8); table = {}
    for n, (i, t) in enumerate(world): y, x = n // W * 200, n % W * 200; out[y:y + 200, x:x + 200] = np.pad(t, ((4, 4), (4, 4), (0, 0)), mode='edge'); table.setdefault(i['kind'], {})[i['id']] = n
    Image.fromarray(out).save(f'{ROOT}/game/public/ui/world-tiles.webp', quality=82, method=6)
    Image.fromarray(np.concatenate([t for i, t in zip(items, tiles) if i['kind'] == 'control'], 1), 'RGBA').save(f'{ROOT}/game/public/ui/field-controls.webp', quality=88, method=6)
    open(f'{ROOT}/game/src/ui/world-cells.js', 'w').write(f'// Generated by tools/art/paint_world.py: cell of each tile in public/ui/world-tiles.webp ({W} columns).\nexport const WORLD_ROWS = {rows};\nexport const WORLD_CELLS = Object.freeze({json.dumps(table)});\n')
