"""blender -b --factory-startup -P tools/blender/sanctuary/town.py -- --sculpts DIR [--out DIR]     (or run it with Blender's own Python)

The furniture all fifteen towns share: statues, urns, troughs, crates, barrels, benches, tripods and lamp posts, written to
game/public/assets/sanctuary/town.bin in the form of the plaza pieces. Everything is left pale: the game dyes each surface
with the town's own stone, timber and metal (game/src/three/architecture/townPieces.js), and sets the pieces where the plans
put the plain shapes of architecture/kit.js, whose measures these keep. DIR holds the sculpts named in tools/creatures/bosses/sources.json.
"""
import sys, os, math, argparse
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here); sys.dont_write_bytecode = True
import bpy
from mathutils import Vector
from kitlib import Kit, TAU, SURFACES, lin, carve

args = argparse.ArgumentParser(); args.add_argument('--out'); args.add_argument('--sculpts', required=True)
o = args.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:])
kit = Kit('town')
STONE, SHADE, WOOD, DARK, IRON, SOIL = '#e9e5dc', '#c9c4ba', '#e2d6c4', '#b9aa95', '#e6e2dc', '#6a5846'


def sculpt(p, slug, tall, faces, y, cut=0.): carve(p, os.path.join(o.sculpts, slug + '.glb'), tall, faces, y, cut, ink=STONE)


def pedestal(p):
    p.box('stone', SHADE, 0, 0, 0, 1.7, .16, 1.7, bevel=.03)
    p.box('stone', STONE, 0, .16, 0, 1.52, .14, 1.52, bevel=.05)
    p.box('stone', STONE, 0, .3, 0, 1.22, 1.18, 1.22, bevel=.025)
    for ry in range(4):                                                   # a sunk panel in a raised frame, each side
        with p.push(ry=ry * TAU / 4):
            for x in (-.47, .47): p.box('stone', STONE, x, .4, -.625, .11, .98, .05, bevel=.015)
            for y in (.4, 1.27): p.box('stone', STONE, 0, y, -.625, .83, .11, .05, bevel=.015)
            p.ring('stone', STONE, 0, .89, -.615, .2, .028, 28, 6, rx=TAU / 4)
            for k in range(8): p.ball('stone', STONE, math.sin(k * TAU / 8) * .11, .89 + math.cos(k * TAU / 8) * .11, -.612, .042, 8)
            p.ball('stone', STONE, 0, .89, -.612, .055, 10)
    for y, w, h in ((1.47, 1.32, .06), (1.53, 1.46, .07), (1.6, 1.56, .11)): p.box('stone', STONE, 0, y, 0, w, h, w, bevel=.022)


@kit.piece()
def knight(p): pedestal(p); sculpt(p, 'black-armored-knight', 2.75, 7600, 1.7, .035)


@kit.piece()
def maiden(p): pedestal(p); sculpt(p, 'valkyrie-warrior', 3.0, 7600, 1.7)


@kit.piece()
def saint(p): pedestal(p); sculpt(p, 'angel-with-white-wings', 2.7, 7600, 1.7, .03)


def fluted(p, ink, y, prof, lobes, depth, lo, hi, seg):
    """A turned vessel whose belly between lo and hi swells into lobes."""
    n = p.seg(seg, 24); V, F = [], []
    for r, h in prof:
        k = max(0, math.sin(math.pi * min(1, max(0, (h - lo) / (hi - lo))))) ** .5 if lo < h < hi else 0
        for j in range(n):
            a = j / n * TAU; q = r * (1 + depth * k * (abs(math.cos(a * lobes / 2)) - .6)); V.append((math.sin(a) * q, y + h, math.cos(a) * q))
    for i in range(len(prof) - 1):
        for j in range(n): F.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    F += [tuple(reversed(range(n))), tuple(range(len(V) - n, len(V)))]
    p._mesh(V, F, 'stone', ink)


@kit.piece()
def urn(p):
    p.box('stone', SHADE, 0, 0, 0, .8, .1, .8, bevel=.02); p.box('stone', STONE, 0, .1, 0, .7, .08, .7, bevel=.03)
    p.box('stone', STONE, 0, .18, 0, .58, .48, .58, bevel=.02)
    for ry in range(4):
        with p.push(ry=ry * TAU / 4):
            for x in (-.225, .225): p.box('stone', STONE, x, .22, -.3, .06, .4, .03, bevel=.01)
            for y in (.22, .56): p.box('stone', STONE, 0, y, -.3, .39, .06, .03, bevel=.01)
    p.box('stone', STONE, 0, .66, 0, .68, .05, .68, bevel=.015); p.box('stone', STONE, 0, .71, 0, .76, .07, .76, bevel=.02)
    prof = [(.19, 0), (.2, .03), (.15, .06), (.095, .11), (.09, .15), (.13, .17), (.12, .19), (.19, .24), (.27, .31), (.335, .39), (.37, .48), (.375, .54), (.36, .58), (.365, .6), (.355, .63), (.3, .72), (.235, .79), (.2, .84), (.2, .88), (.24, .93), (.3, .965), (.315, .99), (.3, 1.005), (.25, 1.0), (.18, .93), (.16, .8)]
    fluted(p, STONE, .78, prof, 18, .1, .18, .58, 108)
    p.ring('metal', IRON, 0, 1.375, 0, .37, .014, 44, 6)
    for s in (-1, 1):
        p.tube('metal', IRON, [(s * .35, 1.38, 0), (s * .47, 1.47, 0), (s * .48, 1.6, 0), (s * .39, 1.7, 0), (s * .27, 1.68, 0), (s * .23, 1.62, 0)], .02, 8, smooth=5)
        p.ball('metal', IRON, s * .36, 1.375, 0, .035, 10)


@kit.piece()
def planter(p):
    p.box('stone', SHADE, 0, 0, 0, 1.78, .1, .93, bevel=.025)
    p.box('stone', STONE, 0, .1, 0, 1.66, .56, .8, bevel=.03, top=(1.02, 1.04))
    for s in (-1, 1):
        for x in (-.55, 0, .55):                                          # three swags of cut leaves a side
            pts = [(x - .22 + .44 * t / 6, .52 - .16 * math.sin(math.pi * t / 6), s * .425) for t in range(7)]
            p.tube('stone', STONE, pts, lambda t: .018 + .022 * math.sin(math.pi * t), 7, smooth=2)
        for x in (-.8, -.275, .275, .8): p.box('stone', STONE, x, .12, s * .405, .07, .5, .05, bevel=.015); p.ball('stone', STONE, x, .54, s * .425, .035, 8)
    for y, g, h in ((.64, 0, .05), (.69, .1, .09)): 
        w, d = 1.76 + g, .9 + g
        for s in (-1, 1): p.box('stone', STONE, 0, y, s * (d / 2 - .07), w, h, .14, bevel=.02); p.box('stone', STONE, s * (w / 2 - .07), y, 0, .14, h, d - .28, bevel=.02)
    p.rock('wood', SOIL, 0, .62, 0, 1.36, .16, .56, seed=4, rough=.12, detail=3, flat_top=True)


def one_crate(p, seed):
    planks = 5; w = .86 / planks; tone = ('#e2d6c4', '#d5c7b2', '#ece2d2', '#cbbda8')
    for k in range(planks):
        a = (k - (planks - 1) / 2) * w
        for s in (-1, 1):
            p.box('wood', tone[(k + seed) % 4], a * 0, .05 + k * w * .96, s * .43, .84, w * .9, .03, bevel=.008, rz=.004 * math.sin(k * 5 + seed + s))
            p.box('wood', tone[(k * 3 + seed + 1) % 4], s * .43, .05 + k * w * .96, 0, .03, w * .9, .84, bevel=.008)
        p.box('wood', tone[(k + seed + 2) % 4], a, .868, 0, w * .93, .03, .9, bevel=.008)
    p.box('wood', DARK, 0, .03, 0, .82, .03, .82, bevel=0); p.box('wood', '#4a3f34', 0, .06, 0, .82, .79, .82, bevel=0)
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.box('wood', DARK, sx * .435, 0, sz * .435, .075, .9, .075, bevel=.012)
            for y in (.05, .83): p.box('metal', IRON, sx * .438, y, sz * .438, .098, .06, .098, bevel=.006)
    for s in (-1, 1):
        for r in (0, 1):
            with p.push(ry=r * TAU / 4): p.beam('wood', DARK, (-.36 * s, .11, s * .458), (.36 * s, .8, s * .458), .075, .022, bevel=.006)
    if not p.far:
        for ry in range(4):
            with p.push(ry=ry * TAU / 4):
                for k in range(planks):
                    for s in (-1, 1): p.ball('metal', IRON, s * .385, .12 + k * w * .96, -.447, .009, 6, rows=3)


@kit.piece()
def crate(p): one_crate(p, 0)


def one_barrel(p):
    n, rows = 18, p.seg(9, 5); tone = ('#e2d6c4', '#d8cab6', '#eadfce', '#cfc1ac', '#dfd2bf')
    R = lambda t: .285 + .08 * math.sin(math.pi * t)
    for k in range(n):                                                    # each stave its own plank, a hair apart
        V, F = [], []; a0, a1 = (k + .02) / n * TAU, (k + .98) / n * TAU
        for i in range(rows + 1):
            t = i / rows; r = R(t)
            for a, q in ((a0, r), ((a0 + a1) / 2, r * 1.008), (a1, r), (a1, r - .035), (a0, r - .035)): V.append((math.sin(a) * q, t * .9, math.cos(a) * q))
        for i in range(rows):
            for j in range(5): F.append((i * 5 + j, i * 5 + (j + 1) % 5, i * 5 + 5 + (j + 1) % 5, i * 5 + 5 + j))
        F += [tuple(range(5)), tuple(range(rows * 5, rows * 5 + 5))]
        p._mesh(V, F, 'wood', tone[(k * 3) % 5])
    for k in range(5): p.box('wood', tone[k], (k - 2) * .1, .845, 0, .096, .02, 2 * math.sqrt(.262 ** 2 - (abs(k - 2) * .1 + .03) ** 2 if k != 2 else .262 ** 2 - .003), bevel=.004)
    for t in (.07, .24, .76, .93):
        r = R(t); p.lathe('metal', IRON, 0, t * .9 - .026, 0, [(R(t - .03) + .001, 0), (R(t - .03) + .011, .002), (R(t + .03) + .011, .05), (R(t + .03) + .001, .052)], 36)
        p.ball('metal', IRON, math.sin(.3) * (r + .012), t * .9, math.cos(.3) * (r + .012), .012, 6, rows=3)
    p.cyl('wood', DARK, .12, .862, .06, .04, .036, .03, 12, bevel=.005)


@kit.piece()
def barrel(p): one_barrel(p)


@kit.piece()
def crates(p):
    with p.push(0, 0, 0, .1, s=1.0): one_crate(p, 0)
    with p.push(1.0, 0, .15, -.2, s=.9): one_crate(p, 1)
    with p.push(.45, .9, .05, .35, s=.85): one_crate(p, 2)
    with p.push(-.95, 0, .2): one_barrel(p)


@kit.piece()
def bench(p):
    p.box('stone', STONE, 0, .47, -.02, 2.24, .12, .62, bevel=.035); p.box('stone', SHADE, 0, .42, -.02, 2.06, .05, .5, bevel=.012)
    for x in (-.82, .82):
        p.box('stone', SHADE, x, 0, 0, .3, .07, .56, bevel=.015)
        for s in (-1, 1): p.tube('stone', STONE, [(x, .07, s * .2), (x, .16, s * .24), (x, .27, s * .13), (x, .36, s * .16), (x, .43, s * .24)], .062, 8, smooth=4, flat=1.)
        p.box('stone', STONE, x, .07, 0, .17, .36, .28, bevel=.02)
    arch = [(-1.08, .57), (1.08, .57), (1.08, .92)] + [(1.02 - 2.04 * t / 14, .95 + .13 * math.sin(math.pi * t / 14)) for t in range(15)] + [(-1.08, .92)]
    p.plate('stone', STONE, arch, 0, 0, .27, .1, bevel=.02)
    p.tube('stone', STONE, [(1.08 - 2.16 * t / 14, .955 + .13 * math.sin(math.pi * t / 14), .27) for t in range(15)], .04, 8)
    for x in (-.7, 0, .7):
        p.ring('stone', STONE, x, .78 + (.05 if x == 0 else 0), .213, .11, .016, 24, 6, rx=TAU / 4)
        for k in range(6): p.ball('stone', STONE, x + math.sin(k * TAU / 6) * .055, .78 + (.05 if x == 0 else 0) + math.cos(k * TAU / 6) * .055, .216, .026, 8, rows=4)


@kit.piece()
def brazier(p):
    for k in range(3):
        with p.push(ry=k * TAU / 3):                                      # legs bowed like a hound's, on clawed feet
            p.tube('metal', IRON, [(0, .03, .46), (0, .12, .42), (0, .38, .27), (0, .66, .25), (0, .92, .33), (0, 1.12, .44)], lambda t: .03 + .014 * abs(math.cos(t * 5)), 9, smooth=4)
            p.ball('metal', IRON, 0, .035, .47, .05, 12, sy=.75)
            for s in (-1, 0, 1): p.tube('metal', IRON, [(s * .025, .05, .49), (s * .045, .045, .545), (s * .05, .005, .575)], lambda t: .017 * (1 - .7 * t), 6, smooth=2)
            p.ball('metal', IRON, 0, 1.13, .5, .035, 10)
            p.ring('metal', IRON, 0, 1.07, .52, .05, .009, 18, 6, rx=TAU / 4)
        a, b = k * TAU / 3, (k + 1) * TAU / 3
        p.tube('metal', IRON, [(math.sin(a) * .26, .5, math.cos(a) * .26), (math.sin((a + b) / 2) * .06, .46, math.cos((a + b) / 2) * .06), (math.sin(b) * .26, .5, math.cos(b) * .26)], .011, 6, smooth=5)
    p.ball('metal', IRON, 0, .47, 0, .035, 10)
    p.lathe('metal', IRON, 0, .92, 0, [(0, -.03), (.04, -.02), (.05, .01), (.12, .03), (.26, .085), (.38, .17), (.46, .27), (.485, .34), (.53, .36), (.545, .385), (.53, .405), (.49, .4), (.46, .37), (.42, .27), (.3, .2), (0, .17)], 40)
    for k in range(24):
        a = k * TAU / 24; p.ball('metal', IRON, math.sin(a) * .5, 1.275, math.cos(a) * .5, .017, 6, rows=4)
    for k in range(13):
        a = k * 2.4; r = .1 * math.sqrt(k); p.rock('stone', '#3a3230', math.sin(a) * r, 1.14, math.cos(a) * r, .17, .13, .15, seed=k, detail=1)


def lamp(p, h):
    p.lathe('metal', IRON, 0, 0, 0, [(.2, 0), (.2, .05), (.17, .08), (.155, .16), (.12, .3), (.105, .36), (.125, .39), (.12, .42), (.07, .47), (.058, .52)], 28)
    for k in range(8):
        a = k * TAU / 8; p.tube('metal', IRON, [(math.sin(a) * .165, .09, math.cos(a) * .165), (math.sin(a) * .15, .2, math.cos(a) * .15), (math.sin(a) * .115, .34, math.cos(a) * .115)], .014, 5)
    V, F = [], []; n = p.seg(32, 12)                                       # a fluted shaft, slimmer to the top
    for i in range(3):
        t = i / 2; r = .058 - .016 * t
        for j in range(n): V.append((math.sin(j / n * TAU) * r * (1 - .13 * (j % 4 == 0)), .5 + (h - .86) * t, math.cos(j / n * TAU) * r * (1 - .13 * (j % 4 == 0))))
    for i in range(2):
        for j in range(n): F.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    p._mesh(V, F, 'metal', IRON)
    p.lathe('metal', IRON, 0, h - .38, 0, [(.045, 0), (.07, .015), (.07, .035), (.045, .055), (.04, .1), (.06, .16), (.1, .25), (.16, .3), (.24, .325), (.245, .35), (.22, .37), (0, .37)], 28)
    for y in (1.35, h * .62): p.lathe('metal', IRON, 0, y, 0, [(.045, 0), (.07, .012), (.074, .03), (.07, .048), (.045, .06)], 22)
    for s in (-1, 1): p.tube('metal', IRON, [(s * .05, h - .62, 0), (s * .19, h - .56, 0), (s * .25, h - .42, 0), (s * .17, h - .33, 0), (s * .1, h - .39, 0), (s * .14, h - .45, 0)], .0125, 7, smooth=5)
    for x in (-.18, .18):
        for z in (-.18, .18): p.box('metal', IRON, x, h - .02, z, .03, .66, .03, bevel=.006)
    for ry in range(4):
        with p.push(ry=ry * TAU / 4):
            for y in (.0, .6): p.box('metal', IRON, 0, h + y, -.18, .36, .03, .026, bevel=.005)
            p.tube('metal', IRON, [(-.165, h + .46, -.176), (-.09, h + .57, -.176), (0, h + .6, -.176), (.09, h + .57, -.176), (.165, h + .46, -.176)], .009, 6, smooth=3)
            p.box('metal', IRON, 0, h + .02, -.176, .012, .57, .012, bevel=0)
    p.lathe('metal', IRON, 0, h + .62, 0, [(.36, 0), (.365, .02), (.33, .04), (.25, .085), (.17, .16), (.11, .26), (.09, .29), (.1, .31), (.06, .33)], 4, ry=TAU / 8, flat=True)
    p.lathe('metal', IRON, 0, h + .93, 0, [(.04, 0), (.055, .02), (.04, .045), (.06, .075), (.05, .11), (.02, .15), (0, .22)], 14)
    for x in (-1, 1):
        for z in (-1, 1): p.ball('metal', IRON, x * .25, h + .635, z * .25, .024, 8, rows=4)


@kit.piece()
def lamp34(p): lamp(p, 3.4)


@kit.piece()
def lamp36(p): lamp(p, 3.6)


kit.build()
size, report = kit.export(o.out or os.path.normpath(os.path.join(here, '../../../game/public/assets/sanctuary')))
print(f'town {size / 1024:.0f} KB', {n: (r['tris'], r['far'], r['span']) for n, r in report.items()})
