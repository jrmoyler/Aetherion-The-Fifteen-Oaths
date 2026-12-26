"""Plaza pieces of realms 01-05. Seven per realm: hero, relic, lamp, seat, rack, urn, post."""
import math, random
from kitlib import Kit, ring, TAU
PI = math.pi


def plinth(p, ink, w, h, steps=2, trim=None, seg=4, surface='stone', ry=None):
    """Stepped foot. seg 4 is a square, more is round."""
    ry = PI / 4 if ry is None and seg == 4 else (ry or 0)
    k = math.sqrt(2) if seg == 4 else 1
    for i in range(steps):
        r = w / 2 * (1 - i * .16) * k
        p.lathe(surface, ink, 0, h * i / steps, 0, [(r - .05, 0), (r, .05), (r, h / steps - .05), (r - .05, h / steps)], seg, ry=ry, flat=seg <= 8)
    if trim: p.lathe('metal', trim, 0, h, 0, [(w / 2 * (1 - (steps - 1) * .16) * k * .97, 0), (w / 2 * (1 - (steps - 1) * .16) * k * .97, .07)], seg, ry=ry, flat=seg <= 8)


def standard(p, metal, cloth, trim, foot, top, h=5.6, w=1.15, drop=3., point=.35, pole='metal'):
    """A realm banner on its own mast: stone foot, collar, yard, hanging cloth; top(p, y) adds the finial."""
    plinth(p, foot, 1., .42, 2, metal)
    p.cyl(pole, metal, 0, .4, 0, .085, .06, h - .4, 8)
    for y in (.52, 1.5, h - .55): p.cyl('metal', trim, 0, y, 0, .13, .13, .09, 10)
    p.tube('metal', metal, [(-w * .62, h - .62, -.1), (0, h - .5, -.1), (w * .62, h - .62, -.1)], .038, 6, smooth=4)
    for s in (-1, 1): p.ball('metal', trim, s * w * .64, h - .62, -.1, .075, 8)
    p.drape(cloth, 0, h - .6, -.1, w, drop, trim=trim, point=point)
    top(p, h)


# ---------------------------------------------------------------- 01 Kiln Oath
K01 = Kit('oath-01')
BAS, TER, TRI, IRO, FIRE, HOT = '#4b4643', '#96523a', '#74392a', '#3b3735', '#ff6a1c', '#ffc25a'


@K01.piece(('round', 2.55, 7.6))
def hero(p):
    """The town kiln: a slatted terracotta drum on iron legs over an open fire."""
    plinth(p, BAS, 5.1, .75, 3, IRO, 8)
    for x, z, a in ring(8, 1.75, TAU / 16): p.box('metal', IRO, x, .7, z, .24, 1.5, .3, ry=a, rx=.12)
    p.lathe('stone', BAS, 0, .72, 0, [(1.2, 0), (1.25, .15), (.9, .3), (0, .3)], 16)
    for i in range(9): a = i * 2.4; p.rock('glow', FIRE if i % 3 else HOT, math.sin(a) * .24 * math.sqrt(i), 1.0, math.cos(a) * .24 * math.sqrt(i), .42, .32, .42, seed=i, detail=1)
    p.flame(FIRE, 0, 1.1, 0, .75, 1.15, 2)
    p.lathe('metal', IRO, 0, 2.05, 0, [(1.62, 0), (2.02, .1), (2.05, .32), (1.9, .42)], 24)
    p.lathe('stone', TRI, 0, 2.4, 0, [(1.62, 0), (1.78, .5), (1.78, 1.9), (1.5, 2.5)], 24)
    for i, (x, z, a) in enumerate(ring(16, 1.86)): p.box('stone', (TER, '#864631', '#a05d42', '#7a3f2e')[i * 7 % 4], x, 2.5, z, .46, 1.95, .2, bevel=.05, ry=a)
    for x, z, a in ring(16, 1.80, PI / 16): p.box('glow', '#c8420e', x, 2.62, z, .13, 1.6, .06, bevel=0, ry=a)
    for y, r in ((2.95, 2.0), (3.95, 2.0)): p.ring('metal', IRO, 0, y, 0, r, .065, 32)
    for x, z, a in ring(4, 2.02, PI / 4):
        p.box('metal', IRO, x, 3.05, z, .3, .7, .16, ry=a); p.ball('metal', TRI, x * 1.05, 3.4, z * 1.05, .1, 8)
    p.lathe('metal', IRO, 0, 4.55, 0, [(1.9, 0), (1.98, .12), (1.5, .5), (1.15, .62)], 24)
    for x, z, a in ring(10, 1.32): p.box('stone', TER, x, 5.02, z, .5, .62, .22, bevel=.05, ry=a, rx=-.28, taper=.8)
    p.lathe('stone', TRI, 0, 5.1, 0, [(1.05, 0), (.92, .9), (.92, 1.3)], 18)
    p.lathe('metal', IRO, 0, 6.3, 0, [(1.02, 0), (1.12, .1), (1.12, .24), (.8, .3)], 18)
    for x, z, a in ring(8, 1.0): p.petal('metal', IRO, x, 6.45, z, 1.15, .42, .9, -.1, ry=a, th=.06)
    p.lathe('glow', FIRE, 0, 6.42, 0, [(.74, 0), (.5, .12), (0, .14)], 12)
    for s in (-1, 1):   # stoke pipes back to the ground
        p.tube('metal', IRO, [(s * 1.7, 3.3, .5), (s * 2.5, 3.2, .7), (s * 2.55, 1.8, .75), (s * 2.35, .6, .7)], .17, 8, smooth=4)
        for y in (1.1, 2.4): p.ring('metal', TRI, s * 2.5, y, .74, .2, .05, 12, 5)


@K01.piece(('box', 2.2, 4.2, 2.0))
def relic(p):
    """The firebird, cast in iron and tile, landing on its perch."""
    plinth(p, BAS, 2.3, 1.1, 2, TRI)
    p.box('stone', TRI, 0, .35, -1.0, 1.1, .5, .08)
    p.rock('stone', BAS, 0, 1.0, 0, 1.3, .8, 1.2, 4)
    for s in (-1, 1): p.tube('metal', IRO, [(s * .2, 1.6, -.2), (s * .22, 1.95, -.05), (s * .16, 2.35, 0)], .06, 6)
    p.tube('stone', TER, [(0, 1.95, .75), (0, 2.3, .3), (0, 2.75, -.1), (0, 3.3, -.38), (0, 3.75, -.42), (0, 3.95, -.6)], lambda t: .06 + .34 * math.sin(math.pi * min(1, t * 1.15 + .08)) ** 1.4 * (1 - .45 * t), 10, smooth=4)
    p.lathe('metal', IRO, 0, 3.95, -.62, [(.12, 0), (.07, .16), (0, .36)], 6, rx=-1.9)
    for i in range(5): p.petal('metal', TRI, 0, 3.95, -.45 + i * .05, .5 + i * .07, .13, .5, -.2 + i * .28, th=.03)
    for s in (-1, 1):
        for row, (n, length, y0, ink) in enumerate(((9, 1.75, 2.95, IRO), (7, 1.15, 3.0, TRI), (5, .7, 3.05, TER))):
            for i in range(n):
                t = i / (n - 1); a = .35 + t * 1.5
                with p.push(s * (.25 + .12 * row), y0 + .05 * row, .05 - row * .07, ry=0, rz=-s * a):
                    p.petal('metal' if row < 2 else 'stone', ink, 0, .15, 0, length * (1 - .25 * abs(t - .35)), .3, .35, .08, th=.035, rows=5)
    for i in range(7):
        a = (i - 3) * .2
        p.petal('metal', IRO if i % 2 else TRI, math.sin(a) * .1, 2.1, .6, 1.5, .26, -.7, 1.9, ry=a, th=.035, rows=5)


@K01.piece(('round', .5, 2.3))
def lamp(p):
    plinth(p, BAS, .95, .22, 1, None, 8)
    for x, z, a in ring(3, .34): p.tube('metal', IRO, [(x, .2, z), (x * .45, .8, z * .45), (x * .5, 1.3, z * .5), (x * 1.25, 1.62, z * 1.25)], .05, 6, smooth=3)
    p.ring('metal', IRO, 0, .82, 0, .19, .035, 12, 5)
    p.lathe('metal', IRO, 0, 1.42, 0, [(.12, 0), (.42, .16), (.5, .42), (.44, .44), (.36, .2), (0, .12)], 14)
    for x, z, a in ring(8, .5): p.box('stone', TER, x, 1.5, z, .24, .5, .07, ry=a, rx=.16, taper=.8)
    p.flame(FIRE, 0, 1.72, 0, .4, .85, 1)


@K01.piece(('box', 2.4, .55, .75))
def seat(p):
    for s in (-1, 1): p.box('stone', BAS, s * .85, 0, 0, .5, .38, .66, bevel=.05)
    for i in range(5): p.box('stone', TER if i % 2 else TRI, -.96 + i * .48, .38, 0, .46, .13, .74, bevel=.035)
    p.box('metal', IRO, 0, .3, -.3, 2.3, .07, .06); p.box('metal', IRO, 0, .3, .3, 2.3, .07, .06)


@K01.piece(('box', 3.6, 1.9, .9))
def rack(p):
    """Heat wall: leaning fired slats in an iron frame."""
    for s in (-1, 0, 1): p.box('stone', BAS, s * 1.55, 0, .1, .4, .4, .95, bevel=.05); p.beam('metal', IRO, (s * 1.55, .3, .45), (s * 1.55, 1.8, -.1), .12)
    for i in range(9):
        p.box('stone', TER if i % 3 else TRI, -1.52 + i * .38, .32, -.28 + .012 * (i % 2), .34, 1.62 - .1 * (i * 7 % 3), .11, bevel=.035, rx=.2)
    for y, z in ((.62, -.29), (1.5, -.1)): p.box('metal', IRO, 0, y, z, 3.5, .12, .08, rx=.2)
    for i in range(8): p.box('glow', '#b83a0c', -1.33 + i * .38, .5, -.21, .04, 1.2, .05, bevel=0, rx=.2)


@K01.piece(('round', .85, 1.1))
def urn(p):
    """Fire pots, cooling."""
    for x, z, s, ink in ((-.36, .05, 1., TER), (.42, -.12, .78, TRI), (.12, .5, .62, BAS)):
        with p.push(x, 0, z, s=s):
            p.lathe('stone', ink, 0, 0, 0, [(.22, 0), (.42, .18), (.52, .5), (.44, .8), (.24, .94), (.27, 1.06), (.19, 1.05), (.17, .9), (0, .85)], 14)
            p.ring('metal', IRO, 0, .5, 0, .53, .035, 16, 5)
            for a in range(6): p.box('metal', IRO, math.sin(a) * .5, .3, math.cos(a) * .5, .04, .42, .04, ry=a, bevel=0)


@K01.piece(('round', .5, 5.6))
def post(p):
    def top(p, h):
        p.lathe('metal', IRO, 0, h, 0, [(.08, 0), (.24, .1), (.26, .24), (.2, .25), (0, .14)], 10); p.flame(FIRE, 0, h + .14, 0, .2, .5, 3)
    standard(p, IRO, '#7a1c14', '#c8783a', BAS, top)


# ---------------------------------------------------------------- 02 Rime Archive
K02 = Kit('oath-02')
SLA, SLB, SNO, ICE, ICL, STE = '#5b6877', '#414b58', '#d5e0e8', '#3f86a8', '#8fd0ea', '#4a4e55'


def snow(p, x, y, z, w, d, h=.12, seed=0, ry=0.):
    p.rock('stone', SNO, x, y - h * .35, z, w, h * 1.4, d, seed=seed, rough=.3, ry=ry, gloss=.8)


@K02.piece(('round', 2.5, 5.4))
def hero(p):
    """A shell of standing ice leaves round the oldest volume of the archive."""
    plinth(p, SLA, 5., .6, 2, None, 12)
    for x, z, a in ring(12, 2.18, .13): p.box('stone', SLB, x, .28, z, .5, .5, .42, bevel=.05, ry=a)
    for i, (x, z, a) in enumerate(ring(11, 1.55)):
        p.petal('glow', ICE if i % 2 else '#5aa6c4', x, .5, z, 4.7 - (i * 5 % 3) * .5, 1.35, -1.05, .5, ry=a, th=.16, cup=.3, rows=8)
    for i, (x, z, a) in enumerate(ring(7, .95, .3)):
        p.petal('glow', ICL, x, .5, z, 3.1 - (i % 3) * .35, .95, -.9, .34, ry=a, th=.12, cup=.3, rows=7)
    for i, (x, z, a) in enumerate(ring(9, 2.05, .2)): p.crystal('glow', ICL if i % 2 else ICE, x, .5, z, .16 + .05 * (i % 3), .9 + .35 * (i * 3 % 4), 5, .28, a, i)
    p.lathe('stone', SLB, 0, .6, 0, [(.62, 0), (.5, .2), (.36, .5), (.36, .95), (.58, 1.15)], 8, flat=True)
    p.box('glow', '#c8f0ff', 0, 1.9, 0, .8, 1.05, .22, bevel=.05, ry=.35); p.box('metal', STE, 0, 1.82, 0, .9, .1, .3, ry=.35); p.box('metal', STE, 0, 2.92, 0, .9, .1, .3, ry=.35)
    for x, z, a in ring(5, 2.2, .5): snow(p, x, .6, z, .9, .6, .2, int(a * 9), a)


@K02.piece(('box', 1.9, 4.6, 1.9))
def relic(p):
    """Threshold stone: a cut obelisk that the ice has begun to climb."""
    plinth(p, SLB, 2., .5, 2)
    p.box('stone', SLA, 0, .5, 0, 1.0, 3.3, 1.0, bevel=.07, taper=.66)
    p.box('stone', SLA, 0, 3.8, 0, .72, .75, .72, bevel=.04, taper=.05)
    for s in (0, 1, 2, 3):
        with p.push(0, 0, 0, ry=s * PI / 2):
            p.box('glow', ICL, 0, 1.25, -.452, .1, 1.9, .05, bevel=0, rx=.052); p.box('stone', SLB, 0, 1.0, -.475, .56, .12, .1, rx=.05)
            for i in range(3): p.box('glow', ICE, (-.2, .2, -.2)[i], 1.6 + i * .45, -.425 + i * .025, .2, .06, .05, bevel=0)
    for i, (x, z, a) in enumerate(ring(8, .74, .2)): p.crystal('glow', ICE if i % 2 else ICL, x, .4, z, .13 + .04 * (i % 3), .8 + .45 * (i * 5 % 4), 5, .16, a, i + 20)
    snow(p, .1, .5, -.7, 1.1, .5, .22, 3); snow(p, 0, 3.78, 0, .85, .85, .1, 5)


@K02.piece(('round', .42, 2.9))
def lamp(p):
    plinth(p, SLB, .85, .3, 2)
    p.box('stone', SLA, 0, .3, 0, .34, 1.5, .34, bevel=.05, taper=.75)
    p.box('metal', STE, 0, 1.78, 0, .62, .1, .62)
    for x, z, a in ring(4, .34, PI / 4): p.box('metal', STE, x, 1.85, z, .06, .78, .06, bevel=.01)
    p.crystal('glow', '#b4eaff', 0, 1.95, 0, .17, .62, 6, 0, 0, 1); p.crystal('glow', ICL, .1, 1.9, .08, .08, .4, 5, .3, 1, 2); p.crystal('glow', ICL, -.1, 1.9, -.06, .08, .36, 5, .3, 4, 3)
    p.lathe('stone', SLB, 0, 2.6, 0, [(.52, 0), (.5, .08), (.1, .34), (0, .36)], 4, ry=PI / 4, flat=True); snow(p, 0, 2.72, 0, .62, .62, .12, 8)
    for x, z, a in ring(6, .42): p.lathe('glow', ICL, x, 2.6, z, [(0, -.24), (.035, 0)], 5)


@K02.piece(('box', 2.4, .6, .8))
def seat(p):
    for s in (-1, 1): p.box('stone', SLB, s * .8, 0, 0, .42, .42, .62, bevel=.05, taper=.88)
    p.box('stone', SLA, 0, .42, 0, 2.4, .16, .78, bevel=.04)
    snow(p, .75, .58, .12, .75, .5, .12, 2); p.box('cloth', '#d8d5cb', -.4, .575, 0, 1.1, .06, .66, bevel=.02)


@K02.piece(('box', 3.4, 2.4, .9))
def rack(p):
    """Open shelves of ice tablets."""
    for s in (-1, 1): p.box('stone', SLB, s * 1.5, 0, 0, .34, 2.25, .8, bevel=.05, taper=.92); p.box('stone', SLA, s * 1.5, 2.22, 0, .5, .14, .9)
    for y in (.32, 1.2, 2.05): p.box('stone', SLA, 0, y, 0, 2.8, .1, .7)
    rnd = random.Random(4)
    for y in (.42, 1.3):
        x = -1.25
        while x < 1.2:
            w = rnd.uniform(.07, .15); h = rnd.uniform(.48, .7)
            if rnd.random() < .82: p.box('glow' if rnd.random() < .7 else 'stone', rnd.choice((ICE, ICL, '#6fb4d0')) if w < .13 else SNO, x + w / 2, y, rnd.uniform(-.04, .06), w, h, .5, bevel=.012, rz=rnd.uniform(-.06, .12))
            x += w + .035
    snow(p, -.3, 2.15, 0, 2.3, .7, .16, 6)
    for i in range(9): p.lathe('glow', ICL, -1.3 + i * .32, 2.05, -.33, [(0, -.2 - .16 * (i * 3 % 4) / 3), (.04, 0)], 5)


@K02.piece(('round', .95, 1.3))
def urn(p):
    snow(p, 0, .05, 0, 2., 1.7, .34, 11)
    for i in range(7): a = i * 2.4; r = .2 * math.sqrt(i); p.crystal('glow', (ICE, ICL, '#5aa6c4')[i % 3], math.sin(a) * r, .05, math.cos(a) * r, .2 - .014 * i, 1.35 - .13 * i, 5, .13 * i / 2, a, i + 40)
    p.rock('stone', SLA, .62, 0, .3, .8, .5, .6, 5)


@K02.piece(('round', .5, 5.6))
def post(p):
    standard(p, STE, '#3a4350', '#c9d3da', SLB, lambda p, h: (p.crystal('glow', ICL, 0, h, 0, .11, .6, 6, 0, 0, 2), p.crystal('glow', ICE, .08, h, 0, .06, .34, 5, .4, 1.6, 3), p.crystal('glow', ICE, -.08, h, 0, .06, .34, 5, .4, 4.7, 4)))


# ---------------------------------------------------------------- 03 Storm Relay
K03 = Kit('oath-03')
GRA, GRB, COP, CER, NAV, VOL, ARC = '#565f6d', '#3b424e', '#b4703e', '#e3ddd0', '#24324f', '#c3b4ff', '#fff0b0'


def insulator(p, x, y, z, r, n, ink=CER):
    for i in range(n):
        k = 1 - i * .06
        p.lathe('stone', ink, x, y + i * r * .62, z, [(r * .45 * k, 0), (r * k, r * .16), (r * .92 * k, r * .3), (r * .42 * k, r * .62)], 14, gloss=.45)
    return y + n * r * .62


@K03.piece(('box', 3.4, 10.2, 3.4))
def hero(p):
    """The town's own relay: a braced mast, three stacks of insulators and a live globe."""
    plinth(p, GRB, 3.6, 1.2, 3, COP)
    legs = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    at = lambda sx, sz, y: (sx * (1.15 - .75 * (y - 1.2) / 6.0), y, sz * (1.15 - .75 * (y - 1.2) / 6.0))
    for sx, sz in legs:
        p.box('stone', GRA, sx * 1.12, 1.15, sz * 1.12, .62, .8, .62, bevel=.05, taper=.85); p.beam('metal', GRB, at(sx, sz, 1.6), at(sx, sz, 7.2), .19)
    hs = (1.9, 3.3, 4.6, 5.8, 7.0)
    for y0, y1 in zip(hs, hs[1:]):
        for (a, b) in zip(legs, legs[1:] + legs[:1]):
            p.beam('metal', COP, at(*a, y1), at(*b, y1), .1); p.beam('metal', GRB, at(*a, y0), at(*b, y1), .07, bevel=0); p.beam('metal', GRB, at(*b, y0), at(*a, y1), .07, bevel=0)
    p.cyl('metal', COP, 0, 1.2, 0, .3, .22, 5.9, 10)
    for y in (2.3, 3.1, 3.9, 4.7): p.ring('metal', '#8a5230', 0, y, 0, .34, .07, 16, 5)
    p.lathe('metal', COP, 0, 7.1, 0, [(.5, 0), (.78, .1), (.78, .24), (.3, .4)], 12)
    top = insulator(p, 0, 7.4, 0, .5, 4)
    for x, z, a in ring(3, 1.15, .5):
        p.beam('metal', COP, (0, 7.2, 0), (x, 7.35, z), .1); insulator(p, x, 7.35, z, .24, 3); p.ball('metal', COP, x, 7.95, z, .13, 8)
        p.chain('metal', COP, (x, 7.95, z), (0, 9.2, 0), .14, .02, 8)
    p.ball('glow', VOL, 0, top + .52, 0, .42, 16); p.ball('glow', ARC, 0, top + .52, 0, .43, 6, rows=4)
    for ax in (0, 1, 2): p.ring('metal', COP, 0, top + .52, 0, .72, .045, 28, 6, rx=PI / 2 if ax else 0, ry=ax * 1.3 + .2)
    p.lathe('metal', COP, 0, top + 1.2, 0, [(.1, 0), (.05, .2), (0, 1.0)], 6)
    p.box('metal', COP, 0, 1.45, -1.5, .9, .5, .06)


@K03.piece(('round', 1.15, 3.8))
def relic(p):
    """Armillary: three copper rings turning about a caught spark."""
    plinth(p, GRB, 2.3, .55, 2, COP, 8)
    p.lathe('stone', GRA, 0, .55, 0, [(.55, 0), (.42, .15), (.3, .6), (.42, .95), (.5, 1.05)], 8, flat=True)
    for x, z, a in ring(4, .5): p.petal('metal', COP, x * .7, 1.45, z * .7, .75, .2, -.5, .9, ry=a, th=.05)
    for R, rx, ry, r in ((1.22, PI / 2, 0, .075), (1.08, PI / 2, PI / 2, .06), (1.0, .42, .3, .055), (.72, 1.1, 1.0, .045)): p.ring('metal', COP if R > 1.01 else '#d09058', 0, 2.62, 0, R, r, 40, 6, rx=rx, ry=ry)
    p.cyl('metal', COP, 0, 1.4, 0, .035, .035, 2.5, 6); p.ball('glow', VOL, 0, 2.62, 0, .3, 14); p.ball('metal', COP, 0, 3.9, 0, .1, 8)
    for x, z, a in ring(8, 1.18, .2): p.ball('metal', '#d09058', x, 2.62 + math.sin(a * 1.) * .0, z, .07, 6, rows=4)


@K03.piece(('round', .42, 3.4))
def lamp(p):
    plinth(p, GRB, .85, .35, 2, COP)
    p.cyl('metal', GRB, 0, .4, 0, .11, .08, 1.5, 8); top = insulator(p, 0, 1.8, 0, .24, 3)
    p.lathe('metal', COP, 0, top, 0, [(.14, 0), (.3, .06), (.3, .13), (.12, .16)], 12)
    p.lathe('glow', VOL, 0, top + .14, 0, [(.15, 0), (.2, .12), (.2, .5), (.12, .62)], 12); p.tube('glow', '#ffffff', [(0, top + .14, 0), (.06, top + .3, .03), (-.05, top + .46, 0), (.03, top + .64, 0)], .025, 4)
    for x, z, a in ring(4, .24): p.box('metal', COP, x, top + .1, z, .035, .72, .035, bevel=0)
    p.lathe('metal', COP, 0, top + .78, 0, [(.32, 0), (.3, .07), (.08, .22), (.04, .5), (0, .7)], 12)


@K03.piece(('box', 2.4, .55, .7))
def seat(p):
    for s in (-1, 1): p.box('stone', GRB, s * .82, 0, 0, .5, .12, .6); insulator(p, s * .82, .12, 0, .24, 2)
    p.box('wood', '#4a3a30', 0, .42, 0, 2.4, .1, .68, bevel=.03); p.box('metal', COP, 0, .4, -.35, 2.42, .08, .03); p.box('metal', COP, 0, .4, .35, 2.42, .08, .03)


@K03.piece(('box', 3.2, 2.7, 1.2))
def rack(p):
    """Condenser bank: glass jars wired between copper plates."""
    p.box('stone', GRB, 0, 0, 0, 3.2, .4, 1.2, bevel=.06); p.box('metal', COP, 0, .4, 0, 2.95, .08, 1.)
    for i in range(4):
        x = -1.08 + i * .72
        p.lathe('glow', '#6a5cc0' if i % 2 else '#8474dc', x, .5, 0, [(.24, 0), (.27, .08), (.27, .95), (.14, 1.12)], 14, gloss=.3)
        for y in (.62, 1.0, 1.4): p.ring('metal', COP, x, y, 0, .285, .028, 16, 5)
        insulator(p, x, 1.6, 0, .17, 3); p.ball('metal', COP, x, 2.0, 0, .09, 8)
    for i in range(3): p.chain('metal', COP, (-1.08 + i * .72, 2.0, 0), (-.36 + i * .72, 2.0, 0), .1, .02, 6)
    for s in (-1, 1): p.box('stone', GRA, s * 1.45, .4, 0, .22, 2., .9, bevel=.04); p.box('metal', COP, s * 1.45, 2.38, 0, .3, .1, 1.); p.ball('metal', COP, s * 1.45, 2.58, 0, .12, 8)
    p.box('metal', GRB, 0, 2.3, .3, 2.8, .07, .1)


@K03.piece(('round', .8, 1.4))
def urn(p):
    """A drum of spare cable, and its insulators."""
    with p.push(-.1, .62, 0, ry=.3, rz=PI / 2):
        for y in (-.42, .36): p.cyl('wood', '#5c4736', 0, y, 0, .62, .62, .07, 18, bevel=.02)
        p.cyl('metal', COP, 0, -.36, 0, .4, .4, .74, 18)
        for i in range(8): p.ring('metal', COP if i % 2 else '#8a5230', 0, -.3 + i * .085, 0, .41, .045, 20, 5)
    insulator(p, .62, 0, .45, .24, 3); insulator(p, .72, 0, -.35, .2, 2)


@K03.piece(('round', .5, 5.6))
def post(p):
    def top(p, h):
        y = insulator(p, 0, h, 0, .15, 3); p.ball('glow', VOL, 0, y + .1, 0, .12, 8); p.lathe('metal', COP, 0, y + .2, 0, [(.04, 0), (0, .55)], 5)
    standard(p, COP, '#1e2a44', '#c58a4a', GRB, top)


# ---------------------------------------------------------------- 04 Tidal Covenant
K04 = Kit('oath-04')
LIM, LIB, NAC, BRA, SEA, DEP, BON = '#d6cbb6', '#b3a68d', '#e8dccb', '#b08a4a', '#2f8fa8', '#1f5f7c', '#cfc4ae'


@K04.piece(('round', 2.6, 6.2))
def hero(p):
    """The great shell: a nautilus standing in its own spring."""
    p.lathe('stone', LIB, 0, 0, 0, [(2.6, 0), (2.6, .18), (2.4, .3), (2.45, .62), (2.6, .74), (2.6, .86), (2.3, .86), (2.2, .6), (0, .6)], 32)
    for x, z, a in ring(16, 2.44, .1): p.box('stone', LIM, x, .28, z, .16, .38, .14, ry=a, bevel=.03)
    p.lathe('glow', DEP, 0, .7, 0, [(2.25, 0), (0, .02)], 28)
    p.rock('stone', LIB, 0, .45, .1, 2.3, 1.1, 1.8, 6); p.rock('stone', LIB, 1.0, .5, -.5, 1., .7, .9, 9); p.rock('stone', LIB, -1.1, .5, .4, .9, .7, 1., 12)
    # Logarithmic spiral in the XY plane, mouth low and forward.
    pts, turns = [], 2.35
    n = 46 if not p.far else 26
    for i in range(n + 1):
        t = i / n; a = -1.05 + t * turns * TAU; r = 2.05 * math.exp(-.205 * t * turns * TAU / 1.18)
        pts.append((math.cos(a) * r * 1.02, 3.55 + math.sin(a) * r, .05))
    w = lambda t: 1.12 * math.exp(-.205 * t * turns * TAU / 1.18)
    p.tube('stone', NAC, pts, w, 14, flat=.92, gloss=.45)
    for i in range(0, 27 if not p.far else 0):
        t = i / n * 1.0; a = -1.05 + t * turns * TAU; k = math.exp(-.205 * t * turns * TAU / 1.18)
        with p.push(math.cos(a) * 2.05 * k * 1.02, 3.55 + math.sin(a) * 2.05 * k, .05, rz=a): p.ring('stone', '#a8744e' if i % 2 else '#c99a72', 0, 0, 0, 1.125 * k, .045 * k + .008, 18, 5, rx=0, oval=.93, gloss=.5)
    a = -1.05
    with p.push(math.cos(a) * 2.09, 3.55 + math.sin(a) * 2.05, .05, rz=a):
        p.lathe('metal', BRA, 0, -.1, 0, [(1.13, 0), (1.24, .06), (1.24, .16), (1.1, .2)], 20); p.lathe('glow', SEA, 0, -.12, 0, [(1.05, .06), (0, .1)], 18)
    for s in (-1, 1): p.petal('metal', BRA, 0, .9, s * .8, 1.7, .5, -.8, .15, ry=0 if s > 0 else PI, th=.07)
    p.sheet('glow', '#79c6d8', [[(1.0 + .62 * u + .25 * v, 1.95 - 1.3 * v, -.55 + 1.1 * u * 0 + (u - .5) * 1.1) for u in (0, .33, .66, 1)] for v in (0, .3, .65, 1)], th=.05)


@K04.piece(('box', 3.1, 3.6, 3.6))
def relic(p):
    """Jaw of the leviathan the harbour was built around."""
    p.rock('stone', LIB, 0, 0, .3, 2.7, .8, 2.3, 21, flat_top=True)
    for s, lift, n in ((1, 0, 9), (-1, 1, 9)):
        pts = []
        for i in range(n):
            t = i / (n - 1); a = (t - .5) * 2.7
            pts.append((math.sin(a) * 1.12, .75 + lift * (1.25 + .75 * math.cos(a)), .95 - math.cos(a) * (1.75 if not lift else 1.5)))
        p.tube('stone', BON, pts, lambda t: .2 + .1 * math.sin(math.pi * t), 8, smooth=2)
        for i in range(1, 16):
            t = i / 16; q = t * (n - 1); k = min(int(q), n - 2); f = q - k; b = [pts[k][j] * (1 - f) + pts[k + 1][j] * f for j in range(3)]
            p.lathe('stone', '#efe6d4', b[0] * .97, b[1] + (.12 if not lift else -.12), b[2], [(.1, 0), (.06, s * .26), (0, s * (.46 + .22 * math.sin(math.pi * t)))], 6, rx=-.25 * s)
    p.tube('stone', BON, [(1.1, .8, 1.2), (1.2, 1.4, 1.3), (1.05, 2.1, 1.2)], .2, 7, smooth=3); p.tube('stone', BON, [(-1.1, .8, 1.2), (-1.2, 1.4, 1.3), (-1.05, 2.1, 1.2)], .2, 7, smooth=3)
    p.rock('stone', BON, 0, 2.25, .55, 2.1, 1.25, 1.7, 31, rough=.15)
    for s in (-1, 1): p.ball('stone', '#4a4438', s * .72, 2.85, -.12, .24, 10)
    for i in range(5): p.ring('metal', BRA, 0, .78, .6, 1.35 + .0 * i, .03, 24, 5) if i == 0 else None


@K04.piece(('round', .48, 2.9))
def lamp(p):
    plinth(p, LIB, .95, .25, 2, None, 8)
    p.lathe('stone', LIM, 0, .25, 0, [(.26, 0), (.17, .15), (.13, .8), (.13, 1.3), (.24, 1.5)], 12)
    p.ring('metal', BRA, 0, 1.05, 0, .16, .035, 12, 5)
    for x, z, a in ring(7, .16): p.petal('stone', NAC, x, 1.7, z, .72, .4, -.6, 1.0, ry=a, th=.035, gloss=.5)
    p.ball('glow', '#c8f4ff', 0, 2.18, 0, .27, 14); p.lathe('metal', BRA, 0, 2.42, 0, [(.13, 0), (.06, .12), (0, .3)], 8)


@K04.piece(('box', 2.5, 1.1, .85))
def seat(p):
    for s in (-1, 1): p.lathe('stone', LIB, s * .85, 0, 0, [(.3, 0), (.2, .12), (.18, .3), (.28, .42)], 10)
    p.box('stone', LIM, 0, .42, 0, 2.5, .13, .76, bevel=.05)
    for i in range(9): a = (i - 4) * .33; p.petal('stone', NAC if i % 2 else LIM, math.sin(a) * .3 + (i - 4) * .1, .5, .3, .78 - abs(i - 4) * .05, .3, .2, .15, ry=0, th=.05, gloss=.6)
    p.box('stone', LIB, 0, .52, .33, 2.1, .1, .12)


@K04.piece(('box', 3.6, 3.2, .9))
def rack(p):
    """Tide gate: sea glass held between limestone piers."""
    p.box('stone', LIB, 0, 0, 0, 3.6, .3, .95, bevel=.05)
    for s in (-1, 1):
        p.box('stone', LIM, s * 1.45, .3, 0, .52, 2.3, .7, bevel=.05, taper=.9); p.box('stone', LIB, s * 1.45, 2.58, 0, .68, .16, .85); p.lathe('stone', NAC, s * 1.45, 2.74, 0, [(.24, 0), (.3, .12), (.16, .34), (0, .44)], 12, gloss=.5)
    for i in range(5):
        x = -.92 + i * .46; h = 2.2 - .3 * abs(i - 2)
        p.box('glow', SEA if i % 2 else DEP, x, .3, 0, .36, h, .08, bevel=.02); p.box('metal', BRA, x + .23, .3, 0, .06, h + .12, .14, bevel=.01) if i < 4 else None
        p.lathe('metal', BRA, x, .3 + h, 0, [(.18, 0), (.12, .1), (0, .22)], 6)
    p.ring('metal', BRA, 0, 1.45, -.08, .55, .05, 24, 6, rx=PI / 2); p.ring('metal', BRA, 0, 1.45, -.08, .28, .035, 20, 5, rx=PI / 2)


@K04.piece(('round', .85, 1.2))
def urn(p):
    for x, z, s, ink, tilt in ((-.35, .1, 1., LIM, 0), (.42, -.1, .82, '#7fa3ad', 0), (.15, .55, .7, LIB, .0)):
        with p.push(x, 0, z, s=s, rz=tilt):
            p.lathe('stone', ink, 0, 0, 0, [(.16, 0), (.2, .08), (.4, .5), (.36, .8), (.15, 1.0), (.14, 1.14), (.22, 1.2), (.12, 1.19), (0, 1.0)], 14, gloss=.7)
            for q in (-1, 1): p.tube('stone', ink, [(q * .14, 1.1, 0), (q * .36, 1.08, 0), (q * .37, .82, 0)], .035, 5, smooth=3)
            p.ring('metal', BRA, 0, .52, 0, .405, .022, 16, 4)


@K04.piece(('round', .5, 5.6))
def post(p):
    def top(p, h):
        for x, z, a in ring(6, .05): p.petal('metal', BRA, x, h, z, .5, .2, -.8, .9, ry=a, th=.03)
        p.ball('glow', '#c8f4ff', 0, h + .3, 0, .13, 10)
    standard(p, BRA, '#1d3352', '#b08a4a', LIB, top)


# ---------------------------------------------------------------- 05 Fault Choir
K05 = Kit('oath-05')
SAN, SAB, SHA, AME, AML, IRN = '#b88d60', '#94704a', '#6f5846', '#6b3fb8', '#a87cf0', '#4a4038'


def spire(p, x, z, w, h, ry, seed, crystal=True):
    """Split sandstone shard with a seam of crystal up its broken face."""
    rnd = random.Random(seed)
    with p.push(x, 0, z, ry=ry, rx=rnd.uniform(-.05, .05), rz=rnd.uniform(-.06, .06)):
        y, k = -.2, 1.
        parts = max(2, round(h / 1.35))
        for i in range(parts):
            hh = h / parts * rnd.uniform(.85, 1.15); k2 = k * rnd.uniform(.78, .9)
            p.box('stone', (SAN, SAB, '#c69c6c')[i % 3], rnd.uniform(-.06, .06) * w, y, rnd.uniform(-.06, .06) * w, w * k, hh + .06, w * k * .82, bevel=.09, ry=rnd.uniform(-.13, .13), taper=k2 / k * rnd.uniform(1., 1.08)); y += hh; k = k2
        p.box('stone', SAN, .05 * w, y - .06, 0, w * k * .8, .75 * w, w * k * .6, bevel=.06, rz=.14, taper=.25)
        if crystal:
            for i in range(round(h * 1.6)):
                t = (i + .5) / (h * 1.6); s = w * (1 - t * .55)
                p.crystal('glow', AME if i % 3 else AML, rnd.uniform(-.2, .2) * s, t * h * .92, -.36 * s, .09 + .06 * rnd.random(), .3 + .34 * rnd.random(), 5, -1.2 + rnd.uniform(-.35, .5), rnd.uniform(-.7, .7), i + seed)


@K05.piece(('round', 3.1, 8.8))
def hero(p):
    """The choir: five split stones that ring when the ground moves."""
    p.rock('stone', SHA, 0, -.1, 0, 5.6, .8, 5.2, 2, rough=.18, flat_top=True, detail=3)
    spire(p, 0, .5, 1.6, 7.9, 0, 5); spire(p, -1.35, -.1, 1.15, 5.5, .5, 9); spire(p, 1.3, .0, 1.2, 6.1, -.55, 14); spire(p, -.75, -1.25, .8, 3.0, .3, 22); spire(p, 1.0, -1.35, .75, 2.4, -.3, 31)
    for i, (x, z, a) in enumerate(ring(9, 1.75, .4)): p.crystal('glow', AML if i % 3 == 0 else AME, x, .25, z, .16 + .05 * (i % 3), .8 + .3 * (i * 5 % 4), 5, .3, a, i + 3)
    for i, (x, z, a) in enumerate(ring(7, 2.3, .1)): p.rock('stone', SAB if i % 2 else SAN, x, .05, z, .7, .6, .6, i + 40, ry=a)


@K05.piece(('round', 1.45, 3.5))
def relic(p):
    """Hand of the first singer, risen as far as the wrist."""
    p.rock('stone', SHA, 0, -.05, 0, 2.7, .8, 2.5, 3, flat_top=True)
    p.box('stone', SAB, 0, .3, 0, 1.05, 1.1, .85, bevel=.12, taper=1.12); p.box('stone', IRN, 0, 1.0, 0, 1.22, .16, 1.0)
    p.box('stone', SAN, 0, 1.35, 0, 1.55, 1.1, .85, bevel=.16, taper=1.05)
    for i in range(4):
        x = -.57 + i * .38; h = (.95, 1.15, 1.05, .8)[i]
        p.box('stone', SAN, x, 2.4, .02, .35, h * .55, .4, bevel=.08, rx=-.12); p.box('stone', SAB, x, 2.4 + h * .5, -.12, .33, h * .5, .36, bevel=.08, rx=-.75); p.crystal('glow', AME, x, 2.42, -.2, .06, .22, 5, -1.4, 0, i)
    p.box('stone', SAN, .86, 1.6, -.12, .4, .7, .42, bevel=.1, rz=-.6); p.box('stone', SAB, 1.12, 2.1, -.25, .34, .6, .36, bevel=.09, rz=.12, rx=-.3)
    for i in range(6): p.crystal('glow', AML if i % 2 else AME, -.35 + i * .14, 1.5 + .1 * (i % 3), -.42, .09, .42, 5, -1.25, (i - 2.5) * .3, i + 60)
    p.crystal('glow', AML, 0, 2.55, -.05, .2, .95, 6, -.1, 0, 7)


@K05.piece(('round', .48, 2.5))
def lamp(p):
    p.rock('stone', SHA, 0, -.05, 0, 1.0, .35, .95, 8, flat_top=True)
    p.box('stone', SAN, 0, .2, 0, .5, .8, .46, bevel=.07, taper=.92); p.box('stone', SAB, .02, 1.0, 0, .48, .22, .44, bevel=.05, ry=.12)
    for i in range(5): a = i * TAU / 5; p.crystal('glow', AML if i % 2 else '#c8a4ff', math.sin(a) * .1, 1.15, math.cos(a) * .1, .1, .75 - .08 * (i % 3), 5, .2, a, i)
    for s in (-1, 1): p.box('stone', SAN, s * .22, 1.18, .04, .16, .9 + s * .12, .34, bevel=.05, rz=-s * .06, taper=.6)


@K05.piece(('box', 2.4, .6, .85))
def seat(p):
    p.box('stone', SAB, -.75, 0, 0, .6, .4, .7, bevel=.07, ry=.08); p.box('stone', SHA, .78, 0, 0, .55, .4, .66, bevel=.07, ry=-.1)
    p.box('stone', SAN, -.05, .4, 0, 2.4, .2, .82, bevel=.06, ry=.02); p.crystal('glow', AME, 1.05, .05, -.3, .08, .4, 5, .3, 2.4, 3); p.crystal('glow', AML, 1.2, .05, -.15, .06, .28, 5, .4, 1.6, 4)


@K05.piece(('box', 4.1, 2.2, 1.6))
def rack(p):
    """A fallen course of the old wall, stitched together by amethyst."""
    rnd = random.Random(3); y = 0
    for row, n in enumerate((5, 5, 4, 2)):
        x = -1.75 + row * .16
        for i in range(n):
            w = rnd.uniform(.58, .78); p.box('stone', rnd.choice((SAN, SAB, '#c69c6c', SHA)), x + w / 2, y, rnd.uniform(-.07, .07), w - .02, .54, rnd.uniform(.72, .92), bevel=.06, ry=rnd.uniform(-.05, .05)); x += w
        y += .55
    for i in range(11): p.crystal('glow', AME if i % 3 else AML, -1.3 + i * .25 + rnd.uniform(-.1, .1), .2 + rnd.random() * 1.3, -.4, .08 + .05 * rnd.random(), .42 + .2 * rnd.random(), 5, -1.1 + rnd.uniform(-.3, .3), rnd.uniform(-.6, .6), i)
    p.rock('stone', SAB, 1.9, 0, -.4, .7, .5, .6, 5); p.rock('stone', SAN, -1.9, 0, -.35, .5, .4, .5, 6)


@K05.piece(('round', .8, 1.1))
def urn(p):
    """Cut geode."""
    p.rock('stone', SHA, 0, 0, 0, 1.6, .5, 1.4, 14, flat_top=True)
    p.lathe('stone', SAB, 0, .3, 0, [(.35, 0), (.62, .22), (.7, .55), (.58, .62), (.45, .4), (0, .28)], 12, rx=-.28)
    for i in range(12): a = i * 2.4; r = .125 * math.sqrt(i); p.crystal('glow', AML if i % 4 == 0 else AME, math.sin(a) * r, .55 + r * .1, math.cos(a) * r - .08, .075, .42 - .02 * i, 5, .35 * r / .4, a, i)


@K05.piece(('round', .5, 5.6))
def post(p):
    standard(p, IRN, '#7a2a22', '#c8a77a', SAB, lambda p, h: (p.crystal('glow', AML, 0, h, 0, .1, .55, 6, 0, 0, 2), p.box('stone', SAN, 0, h - .12, 0, .3, .16, .3)), pole='wood')


KITS = [K01, K02, K03, K04, K05]
