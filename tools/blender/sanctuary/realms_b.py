"""Plaza pieces of realms 06-10. Seven per realm: hero, relic, lamp, seat, rack, urn, post."""
import math, random
from kitlib import Kit, ring, TAU
from realms_a import plinth, standard, PI


# ---------------------------------------------------------------- 06 Reed Resonance
K06 = Kit('oath-06')
LIM, LIB, OAK, OAD, REE, CLO, RED, CLA = '#c9bb9f', '#a4947a', '#7e5d3e', '#513c2a', '#b79a62', '#e6dcc6', '#b8402a', '#a8704a'


@K06.piece(('round', 1.7, 9.4))
def hero(p):
    """The great rotor: two ribbons of sailcloth wound round a singing mast."""
    plinth(p, LIB, 3.4, .8, 2, None, 16); p.lathe('wood', OAK, 0, .8, 0, [(1.15, 0), (1.15, .22), (.5, .4), (.34, .9), (.3, 1.2)], 16)
    for x, z, a in ring(6, .95): p.tube('wood', OAD, [(x * 1.35, .7, z * 1.35), (x * .75, 1.3, z * .75), (x * .3, 1.9, z * .3)], .08, 6, smooth=3)
    p.cyl('wood', OAD, 0, 1.6, 0, .19, .11, 7.4, 10)
    steps = 26 if not p.far else 14
    for phase, ink, trim in ((0, CLO, RED), (PI, RED, CLO)):
        rows, spine = [], []
        for i in range(steps + 1):
            t = i / steps; a = phase + t * TAU * 1.4; r = .35 + 1.45 * math.sin(math.pi * (t * .86 + .1)) ** .8; y = 2.1 + 6.2 * t
            rows.append([(math.sin(a - (q - .2) * .5) * r * q, y - .25 * (1 - q) + .1 * math.sin(q * 3), math.cos(a - (q - .2) * .5) * r * q) for q in (.12, .4, .7, 1.)])
            spine.append(rows[-1][-1])
        p.sheet('cloth', ink, rows, th=.03); p.tube('wood', OAK, spine, .055, 6)
        for i in range(2, steps, 3): p.tube('wood', OAK, rows[i], .035, 5)
        p.sheet('cloth', trim, [[(b[0] * .86 + a[0] * .14, b[1] * .86 + a[1] * .14 + .012, b[2] * .86 + a[2] * .14), (b[0] * .985, b[1] + .012, b[2] * .985)] for a, b in ((r[2], r[3]) for r in rows)], th=.05)
    for y in (2.0, 5.2, 8.4): p.ring('metal', '#8c7850', 0, y, 0, .24, .06, 14, 5)
    for x, z, a in ring(6, .62): p.tube('wood', OAK, [(0, 8.55, 0), (x, 8.7, z)], .035, 5); p.cyl('metal', '#a89060', x, 7.75 - .12 * (round(a * 3) % 3), z, .055, .055, .85, 7)
    p.lathe('wood', REE, 0, 8.9, 0, [(.16, 0), (.3, .2), (.1, .5), (0, .95)], 10); p.sheet('cloth', RED, [[(0, 9.6, 0), (0, 9.35, 0)], [(0, 9.62, .6), (0, 9.4, .55)], [(0, 9.5, 1.15), (0, 9.42, 1.15)]], soft=True)


@K06.piece(('box', 2.4, 4.4, 2.0))
def relic(p):
    """The first glider, set to catch whatever wind crosses the square."""
    plinth(p, LIB, 2.2, .7, 2); p.tube('wood', OAD, [(0, .6, .3), (0, 1.8, .15), (0, 2.75, 0)], .13, 8, smooth=3)
    with p.push(0, 2.95, 0, rx=.28):
        p.tube('wood', OAK, [(0, .1, -1.5), (0, 0, -.5), (0, .02, .9), (0, .3, 1.9)], lambda t: .11 - .05 * t, 7, smooth=4)
        for s in (-1, 1):
            tips = [(s * 2.75, .95, .55), (s * 2.6, .7, 1.25), (s * 2.0, .45, 1.5), (s * 1.25, .2, 1.45), (s * .5, .05, 1.3)]
            root, elbow = (s * .06, .06, -.55), (s * 1.25, .72, -.62)
            p.tube('wood', OAD, [root, elbow, tips[0]], lambda t: .075 - .04 * t, 6, smooth=4)
            for t in tips[1:4]: p.tube('wood', OAD, [elbow, tuple((a + b) / 2 + c for a, b, c in zip(elbow, t, (0, .1, 0))), t], .028, 5, smooth=3)
            rows = []
            for u in (0, .25, .5, .75, 1):
                f = [root[0] + (elbow[0] - root[0]) * min(1, u * 2) + (tips[0][0] - elbow[0]) * max(0, u * 2 - 1), 0, 0]
                a = [root[k] + (elbow[k] - root[k]) * min(1, u * 2) + (tips[0][k] - elbow[k]) * max(0, u * 2 - 1) for k in range(3)]
                z1 = 1.35 + .18 * math.sin(u * 7) - .7 * max(0, u - .7)
                rows.append([(a[0] * (1 + .02 * q), a[1] * (1 - q) + (.05 + .35 * u) * q + .12 * math.sin(math.pi * q), a[2] + (z1 - a[2]) * q) for q in (0, .33, .66, 1)])
            p.sheet('cloth', CLO, rows, th=.025); p.sheet('cloth', RED, [[r[2], r[3]] for r in rows], th=.036)
        for s in (-1, 1): p.sheet('cloth', RED, [[(0, .3, 1.6), (s * .1, .3, 1.7)], [(s * .5, .4, 2.2), (s * .65, .4, 1.95)]])


@K06.piece(('round', .5, 3.1))
def lamp(p):
    plinth(p, LIB, .9, .22, 1, None, 10); p.cyl('wood', OAD, 0, .2, 0, .09, .07, 1.25, 8)
    p.lathe('wood', OAK, 0, 1.4, 0, [(.1, 0), (.24, .1), (.2, .16)], 10); p.lathe('glow', '#ffcf7a', 0, 1.6, 0, [(.1, 0), (.22, .3), (.2, .75), (.06, 1.05)], 10)
    for x, z, a in ring(9, 1.): p.tube('wood', REE, [(x * r, y, z * r) for r, y in ((.16, 1.5), (.33, 1.85), (.36, 2.2), (.24, 2.6), (.04, 2.95))], .026, 5, smooth=2)
    p.lathe('wood', OAD, 0, 2.85, 0, [(.1, 0), (.06, .12), (0, .32)], 8); p.sheet('cloth', RED, [[(-.05, 1.45, -.26), (.05, 1.45, -.26)], [(-.07, 1.1, -.28), (.07, 1.1, -.28)], [(-.02, .85, -.27), (.02, .85, -.27)]], soft=True)


@K06.piece(('box', 2.4, 1.2, .8))
def seat(p):
    for s in (-1, 1): p.box('stone', LIB, s * .8, 0, 0, .38, .4, .6, bevel=.05); p.tube('wood', OAD, [(s * 1.05, .4, .28), (s * 1.1, .85, .36), (s * 1.0, 1.25, .48)], .05, 6, smooth=3)
    for i in range(3): p.box('wood', OAK, 0, .4, -.23 + i * .23, 2.4, .09, .2, bevel=.025)
    for i in range(13): p.tube('wood', REE, [(-.96 + i * .16, .46, .3), (-.94 + i * .157, 1.12 + .1 * math.sin(i / 12 * PI), .44)], .035, 5)
    p.tube('wood', OAD, [(-1.02, 1.1, .43), (0, 1.27, .47), (1.02, 1.1, .43)], .045, 6, smooth=4)


@K06.piece(('box', 3.4, 3.1, .9))
def rack(p):
    """Wind chimes tuned to the pass."""
    for s in (-1, 1): p.box('stone', LIB, s * 1.4, 0, 0, .5, .35, .8, bevel=.05); p.tube('wood', OAD, [(s * 1.4, .3, 0), (s * 1.45, 1.6, 0), (s * 1.25, 2.75, 0)], .085, 7, smooth=3)
    p.tube('wood', OAK, [(-1.75, 2.55, 0), (-.9, 2.85, 0), (0, 2.95, 0), (.9, 2.85, 0), (1.75, 2.55, 0)], .09, 7, smooth=3)
    # A cord through the bow carries the striker behind the centre pipe.
    brass = '#c99551'
    p.tube('wood', OAD, [(0, 2.94, 0), (0, 2.81, .15), (0, .95, .15)], .016, 5)
    for i in range(9):
        x = (i - 4) * .28
        top = 2.94 - .146 * x * x
        bottom = top - .25 - (1.75 - .13 * i)
        p.tube('wood', OAD, [(x, top, 0), (x, top - .27, 0)], .014, 4)
        p.cyl('metal' if i % 2 else 'wood', '#b59a62' if i % 2 else REE,
              x, bottom, 0, .075, .075, top - .25 - bottom, 10)
        p.cyl('metal', brass, x, top - .29, 0, .09, .053, .068, 9)
        if not p.far:
            p.ring('cloth', RED, x, top, 0, .097, .023, 10, 4, rz=PI / 2)
            for dy in (.026, .092):
                p.cyl('metal', OAD, x, bottom + dy, 0, .079, .079, .019, 10)
            p.cyl('wood', '#271609', x, bottom - .002, 0, .059, .059, .005, 9)
    p.ball('stone', CLA, 0, .95, .15, .16, 12)
    p.ring('metal', brass, 0, .95, .15, .16, .018, 16, 5)
    p.cyl('metal', brass, 0, .72, .15, .025, .062, .1, 8)
    p.plate('cloth', RED, [(-.025, .26), (-.12, .06), (-.065, -.09), (0, -.26),
                           (.065, -.09), (.12, .06), (.025, .26)], 0, .48, .15, .016, bevel=0)
    for side in (-1, 1):
        p.ring('metal', brass, 0, .52, .15 + side * .012, .054, .009, 10, 4, rx=PI / 2)


@K06.piece(('round', .85, 2.4))
def urn(p):
    rnd = random.Random(8)
    p.lathe('stone', CLA, -.2, 0, 0, [(.28, 0), (.48, .25), (.5, .55), (.32, .8), (.38, .9), (.28, .88), (0, .7)], 14); p.lathe('stone', '#c9986a', .5, 0, -.25, [(.2, 0), (.32, .2), (.3, .42), (.18, .55), (.22, .6), (0, .5)], 12)
    p.ring('stone', RED, -.2, .52, 0, .5, .03, 16, 4)
    for i in range(13):
        a = rnd.random() * TAU; r = rnd.random() * .22; h = rnd.uniform(1.0, 1.6); k = .28 + r
        p.tube('wood', REE if i % 3 else '#8f8a4e', [(-.2 + math.sin(a) * r, .7, math.cos(a) * r), (-.2 + math.sin(a) * k, .7 + h * .6, math.cos(a) * k), (-.2 + math.sin(a) * k * 1.6, .7 + h, math.cos(a) * k * 1.6)], .016, 4, smooth=2)
        if i % 2 == 0: p.lathe('wood', '#8a5a34', -.2 + math.sin(a) * k * 1.55, .62 + h, math.cos(a) * k * 1.55, [(0, 0), (.045, .05), (.045, .26), (0, .32)], 6)


@K06.piece(('round', .5, 6))
def post(p):
    def top(p, h):
        for x, z, a in ring(3, .3, .3): p.sheet('cloth', RED if a < 1 else CLO, [[(0, h + .1, 0), (0, h + .5, 0)], [(x, h + .1, z), (x * 1.2, h + .42, z * 1.2)]])
        p.cyl('wood', OAD, 0, h - .1, 0, .04, .02, .85, 6)
    standard(p, OAD, '#c0402a', '#efe6d6', LIB, top, pole='wood')


# ---------------------------------------------------------------- 07 Graft Sanctuary
K07 = Kit('oath-07')
BAR, BAD, MOS, LEA, LEB, AMB, AMH, ROC, FUN = '#6b4f33', '#49341f', '#5f7030', '#54762c', '#7d9a3c', '#ff9a22', '#ffd070', '#857558', '#c98a4a'


def root(p, pts, r0, r1, ink=None, sides=6, smooth=2):
    p.tube('wood', ink or BAR, pts, lambda t: r0 + (r1 - r0) * t, sides, smooth=smooth, flat=.85)


def tuft(p, x, y, z, n, size, seed, inks=(LEA, LEB, '#3f5c24')):
    """A crown of real leaves, not a ball."""
    rnd = random.Random(seed)
    for i in range(n if not p.far else n // 2):
        a = i * 2.4 + rnd.random(); p.petal('cloth', inks[i % len(inks)], x + math.sin(a) * size * .12, y + rnd.uniform(-.05, .1) * size, z + math.cos(a) * size * .12, size * rnd.uniform(.7, 1.1), size * .34, 1.0, rnd.uniform(.25, 1.3), ry=a, th=.012, rows=4, cup=.35)


@K07.piece(('round', 3.0, 6.8))
def hero(p):
    """The heartseed: a pod taller than a house, open on its amber."""
    p.rock('stone', ROC, 0, -.1, 0, 4.8, .7, 4.8, 4, flat_top=True, detail=3)
    for i in range(9):
        a = i * TAU / 9 + .2; k = 2.25 + .35 * (i * 5 % 3) / 2
        root(p, [(math.sin(a) * .55, 1.5, math.cos(a) * .55), (math.sin(a + .12) * 1.25, .95, math.cos(a + .12) * 1.25), (math.sin(a + .3) * k * .8, .45, math.cos(a + .3) * k * .8), (math.sin(a + .42) * k * 1.12, -.1, math.cos(a + .42) * k * 1.12)], .3, .1, BAR if i % 2 else BAD)
    for i, (x, z, a) in enumerate(ring(6, .72, .25)): p.petal('wood', '#83643f' if i % 2 else BAR, x, .7, z, 4.5 - .9 * (i % 2), 1.55, -1.0, .72, ry=a, th=.16, cup=.42, rows=9)
    for i, (x, z, a) in enumerate(ring(6, .55, .77)): p.petal('cloth', LEA if i % 2 else '#6d8a34', x, .9, z, 2.7, 1.1, .5, .75, ry=a, th=.08, cup=.4, rows=7)
    p.lathe('glow', AMB, 0, 1.3, 0, [(.35, 0), (.95, .8), (1.12, 1.7), (.8, 2.8), (.3, 3.6), (0, 3.9)], 14); p.lathe('glow', AMH, 0, 1.9, 0, [(.5, 0), (.9, .5), (.9, .8), (.5, 1.3)], 9)
    for k in range(5):
        a0 = k * TAU / 5; p.tube('wood', BAD, [(math.sin(a0 + t * 2.0) * (.9 * math.sin(math.pi * (.2 + t * .72)) + .08), 1.4 + t * 3.4, math.cos(a0 + t * 2.0) * (.9 * math.sin(math.pi * (.2 + t * .72)) + .08)) for t in (0, .2, .4, .6, .8, 1)], .06, 5, smooth=3)
    for i, (x, z, a) in enumerate(ring(5, .5, .3)): root(p, [(x * .4, 4.6, z * .4), (x * 1.1, 5.5, z * 1.1), (x * (1.9 + .3 * (i % 2)), 6.1 + .25 * (i % 3), z * 1.9)], .09, .03, BAD); tuft(p, x * 1.95, 6.05 + .25 * (i % 3), z * 1.9, 9, .75, i)
    for i, (x, z, a) in enumerate(ring(8, 1.9, .1)): tuft(p, x, .5, z, 6, .5, i + 30)
    for i in range(7): a = i * 1.9; p.lathe('stone', FUN, math.sin(a) * 1.55, .45, math.cos(a) * 1.55, [(.04, 0), (.04, .18), (.19, .16), (.12, .29), (0, .31)], 8)


@K07.piece(('box', 2.4, 3.9, 3.1))
def relic(p):
    """Root stag."""
    p.rock('stone', ROC, 0, -.1, .1, 2.6, .7, 3.5, 9, flat_top=True); y = .45
    for s in (-1, 1):
        root(p, [(s * .3, y, -.95), (s * .36, y + .6, -.8), (s * .3, y + 1.05, -.9), (s * .26, y + 1.5, -.65)], .075, .15); root(p, [(s * .3, y, 1.05), (s * .38, y + .5, 1.2), (s * .34, y + 1.0, .95), (s * .24, y + 1.55, .75)], .075, .2)
    root(p, [(0, y + 1.75, 1.15), (0, y + 1.72, .5), (0, y + 1.6, -.2), (0, y + 1.75, -.75), (0, y + 2.25, -1.1), (0, y + 2.6, -1.25)], .3, .15, BAR, 9)
    for i in range(5): a = i * TAU / 5; root(p, [(math.sin(a) * .3, y + 1.7 + math.cos(a) * .28, 1.0), (math.sin(a + .9) * .33, y + 1.62 + math.cos(a + .9) * .3, .2), (math.sin(a + 1.8) * .27, y + 1.7 + math.cos(a + 1.8) * .26, -.7)], .06, .05, BAD, 5)
    root(p, [(0, y + 2.68, -1.15), (0, y + 2.6, -1.45), (0, y + 2.45, -1.75)], .17, .07)
    for s in (-1, 1):
        root(p, [(s * .08, y + 2.75, -1.1), (s * .4, y + 3.1, -.95), (s * .55, y + 3.5, -1.0), (s * .4, y + 3.95, -1.15)], .055, .02, BAD, 5)
        root(p, [(s * .42, y + 3.12, -.95), (s * .8, y + 3.3, -.8), (s * .95, y + 3.65, -.8)], .04, .016, BAD, 5); root(p, [(s * .5, y + 3.3, -.98), (s * .45, y + 3.55, -1.35)], .03, .012, BAD, 5)
        p.ball('glow', AMB, s * .12, y + 2.65, -1.42, .035, 6, rows=4); tuft(p, s * .95, y + 3.6, -.8, 5, .32, 3 + s); p.petal('cloth', LEA, s * .12, y + 2.72, -1.05, .3, .13, .3, 1.2, ry=s * 1.7, th=.02)
    p.ball('glow', AMB, 0, y + 1.62, -.55, .2, 10)
    for i in range(6): tuft(p, (.2 if i % 2 else -.2), y + 1.92, 1.0 - i * .3, 5, .3, i + 60)


@K07.piece(('round', .5, 3.1))
def lamp(p):
    for i, (x, z, a) in enumerate(ring(4, .45)): root(p, [(x, -.05, z), (x * .4, .2, z * .4), (0, .7, 0)], .06, .07, BAD, 5)
    root(p, [(0, .3, 0), (.08, 1.2, .05), (-.06, 2.1, .05), (0, 2.75, -.05), (.05, 2.95, -.4), (0, 2.75, -.62)], .12, .04)
    p.tube('wood', BAD, [(0, 2.75, -.62), (0, 2.5, -.62)], .014, 4); p.lathe('glow', AMB, 0, 1.92, -.62, [(0, 0), (.17, .16), (.2, .32), (.1, .55), (0, .6)], 10)
    for x, z, a in ring(5, 1.): p.tube('wood', BAD, [(x * r, 1.88 + h, -.62 + z * r) for r, h in ((.02, 0), (.19, .15), (.23, .34), (.1, .6), (0, .66))], .018, 4, smooth=2)
    tuft(p, 0, 2.9, -.25, 7, .4, 2); tuft(p, .05, .2, .2, 5, .3, 3)


@K07.piece(('box', 2.4, .6, .85))
def seat(p):
    root(p, [(-1.35, -.05, .25), (-.95, .28, .1), (-.3, .36, .02), (.4, .34, .04), (1.0, .26, -.08), (1.35, -.05, -.25)], .15, .15, BAD, 8); root(p, [(-.9, -.05, -.3), (-.5, .24, -.1), (.5, .24, .12), (.95, -.05, .3)], .12, .12, BAR, 7)
    p.box('wood', '#8f6d47', 0, .42, 0, 2.25, .13, .72, bevel=.05); p.rock('cloth', MOS, .7, .5, .2, .8, .12, .45, 3); tuft(p, -1.1, .15, .1, 5, .35, 5)


@K07.piece(('box', 3.4, 3.2, 1.1))
def rack(p):
    """Living arch, grafted from three saplings."""
    for k, (r, ink) in enumerate(((.17, BAR), (.13, BAD), (.1, BAR))):
        n = 13; root(p, [(-1.5 * math.cos(math.pi * i / (n - 1)) * (1 + .05 * math.sin(i * 2.1 + k * 2)), .1 + 2.75 * math.sin(math.pi * i / (n - 1)) ** .75 + .13 * math.sin(i * 1.7 + k * 2.1), .17 * math.cos(i * 1.5 + k * 2.1)) for i in range(n)], r, r * .9, ink, 7, 3)
    for s in (-1, 1):
        for a in (-.9, .2, 1.4): root(p, [(s * 1.5, .5, 0), (s * (1.5 + .4 * math.cos(a)), .12, .5 * math.sin(a)), (s * (1.5 + .75 * math.cos(a)), -.1, .85 * math.sin(a))], .1, .04, BAD, 5)
        tuft(p, s * 1.5, .3, -.3, 6, .4, 3 + s)
    for i in range(9): t = .12 + i * .095; tuft(p, -1.5 * math.cos(math.pi * t), .22 + 2.78 * math.sin(math.pi * t) ** .75, 0, 6, .42, i + 11)
    for x, l in ((-.55, .7), (.1, 1.0), (.65, .55)): p.tube('wood', BAD, [(x, 2.75, 0), (x, 2.75 - l, 0)], .012, 4); p.lathe('glow', AMB, x, 2.75 - l - .3, 0, [(0, 0), (.1, .1), (.08, .22), (0, .32)], 8)


@K07.piece(('round', .95, 1.5))
def urn(p):
    p.lathe('wood', BAD, 0, 0, 0, [(.7, 0), (.78, .1), (.74, .5), (.8, .62), (.66, .6), (.6, .42), (0, .42)], 10)
    for i in range(10): a = i * TAU / 10; root(p, [(math.sin(a) * .8, -.05, math.cos(a) * .8), (math.sin(a) * .8, .3, math.cos(a) * .8), (math.sin(a + .2) * .78, .62, math.cos(a + .2) * .78)], .07, .05, BAR if i % 2 else BAD, 5, 0)
    for i in range(16):
        a = i * 2.4; r = .1 * math.sqrt(i); p.petal('cloth', (LEA, LEB, '#3f5c24')[i % 3], math.sin(a) * r, .45, math.cos(a) * r, 1.05 - .1 * math.sqrt(i), .24, 1.1, .15 + .2 * math.sqrt(i) * .9, ry=a, th=.012, rows=5, cup=.3)
    for i in range(4): a = i * 1.7 + .4; p.lathe('stone', FUN, math.sin(a) * .72, .55, math.cos(a) * .72, [(.03, 0), (.03, .1), (.12, .09), (.08, .17), (0, .18)], 7); p.ball('glow', AMH, math.sin(a) * .3, .95 + .1 * (i % 2), math.cos(a) * .3, .055, 6, rows=4)


@K07.piece(('round', .5, 6))
def post(p):
    def top(p, h): root(p, [(0, h - .1, 0), (.1, h + .3, 0), (-.05, h + .6, .05)], .06, .02, BAD, 5); tuft(p, 0, h + .3, 0, 12, .55, 5); p.ball('glow', AMB, 0, h + .05, -.12, .1, 8)
    standard(p, BAD, '#3a4a2a', '#c89a40', ROC, top, pole='wood')


# ---------------------------------------------------------------- 08 Bitterglass Guild
K08 = Kit('oath-08')
GRE, GRD, BRS, BRD, VEN, VEH, PUR, IRO = '#8a857a', '#56524a', '#a68a4e', '#6e5a32', '#7fb41c', '#d0ff4a', '#4c2c48', '#35332e'


@K08.piece(('round', 2.6, 8.2))
def hero(p):
    """The still: three vats feeding one column of bitter glass."""
    plinth(p, GRD, 5.2, .6, 2, BRD, 10)
    p.lathe('metal', BRS, 0, .6, 0, [(1.25, 0), (1.3, .12), (1.15, .3), (1.2, 1.3), (1.32, 1.4), (1.32, 1.55), (1.0, 1.75), (.6, 2.1), (.5, 2.3)], 20)
    for x, z, a in ring(10, 1.22): p.box('metal', BRD, x, .95, z, .07, 1.0, .06, ry=a, bevel=0); p.ball('metal', BRS, x * 1.05, 1.98, z * 1.05, .05, 6, rows=4)
    p.lathe('glow', VEN, 0, 2.85, 0, [(.42, 0), (.58, .15), (.58, 1.75), (.42, 1.9)], 16); p.lathe('glow', VEH, 0, 3.0, 0, [(.6, 0), (.6, .5)], 9)
    for x, z, a in ring(6, .63): p.box('metal', BRS, x, 2.8, z, .08, 2.05, .07, ry=a, bevel=.015)
    for y in (2.75, 3.8, 4.75): p.lathe('metal', BRS, 0, y, 0, [(.6, 0), (.74, .05), (.74, .15), (.6, .2)], 16)
    p.lathe('metal', BRS, 0, 4.95, 0, [(.62, 0), (.78, .4), (.7, .85), (.3, 1.25), (.2, 1.6), (.22, 2.0)], 16); p.ring('metal', BRD, 0, 5.35, 0, .79, .05, 20, 5)
    p.tube('metal', BRS, [(0, 6.9, 0), (0, 7.5, 0), (.5, 7.85, 0), (1.25, 7.4, 0), (1.75, 5.6, 0), (1.85, 3.4, 0), (1.85, 2.3, 0)], lambda t: .2 - .07 * t, 8, smooth=4)
    p.tube('metal', BRD, [(-.5, 4.0, 0), (-1.3, 4.05, .1), (-1.75, 3.4, .1), (-1.8, 2.3, .1)], .11, 7, smooth=4); p.tube('metal', BRD, [(0, 1.6, 1.1), (0, 2.3, 1.7), (0, 1.9, 1.9)], .11, 7, smooth=4)
    for x, z, s, ink in ((1.85, 0, 1., VEN), (-1.8, .1, 1.1, '#9ac430'), (0, 1.85, .9, VEN)):
        with p.push(x, .55, z, s=s):
            p.lathe('metal', BRD, 0, 0, 0, [(.62, 0), (.62, .14), (.5, .22)], 14); p.lathe('glow', ink, 0, .2, 0, [(.4, 0), (.58, .3), (.52, .85), (.3, 1.1)], 14); p.lathe('metal', BRS, 0, 1.28, 0, [(.34, 0), (.3, .15), (.14, .4)], 12)
            for q, w, a in ring(4, .55, .4): p.tube('metal', BRS, [(q, .1, w), (q * 1.12, .6, w * 1.12), (q * .6, 1.32, w * .6)], .035, 5, smooth=3)
    with p.push(.0, 1.7, -1.24): p.ring('metal', BRS, 0, 0, 0, .22, .04, 16, 5, rx=PI / 2); p.lathe('stone', '#e8e0c8', 0, 0, 0, [(.2, 0), (0, .01)], 12, rx=-PI / 2)


@K08.piece(('round', 1.55, 3.4))
def relic(p):
    """Guild vat under its dome of green glass."""
    plinth(p, GRD, 3.1, .4, 1, BRD, 10); p.lathe('metal', BRD, 0, .45, 0, [(1.3, 0), (1.36, .1), (1.28, .22), (1.3, .7), (1.4, .8), (1.3, .92)], 20)
    p.lathe('glow', '#6b9a1a', 0, 1.3, 0, [(1.22, 0), (1.2, .5), (.98, 1.0), (.55, 1.32), (.2, 1.42)], 16)
    for x, z, a in ring(8, 1.): p.tube('metal', BRS, [(x * r, y, z * r) for r, y in ((1.29, 1.2), (1.27, 1.82), (1.04, 2.34), (.6, 2.68), (.2, 2.8))], .05, 5, smooth=2)
    p.ring('metal', BRS, 0, 1.85, 0, 1.27, .045, 28, 5); p.lathe('metal', BRS, 0, 2.72, 0, [(.3, 0), (.34, .1), (.2, .2), (.1, .45), (.16, .55), (0, .75)], 12)
    for s in (-1, 1): p.tube('metal', BRS, [(s * 1.3, .8, 0), (s * 1.62, .85, 0), (s * 1.6, .35, 0), (s * 1.6, 0, 0)], .1, 7, smooth=3)
    for i, (x, z, a) in enumerate(ring(3, 1.33, 2.8)): p.lathe('metal', BRS, x, .85, z, [(.14, 0), (.14, .06), (.1, .08)], 10, rx=PI / 2 * math.cos(a), rz=-PI / 2 * math.sin(a))


@K08.piece(('round', .45, 3.1))
def lamp(p):
    plinth(p, GRD, .85, .3, 2, BRD, 6); p.cyl('metal', IRO, 0, .3, 0, .08, .06, 1.6, 8); p.ring('metal', BRS, 0, 1.0, 0, .1, .035, 10, 5)
    p.lathe('metal', BRS, 0, 1.85, 0, [(.08, 0), (.27, .1), (.24, .2)], 12); p.lathe('glow', VEH, 0, 2.05, 0, [(.16, 0), (.22, .15), (.2, .45), (.12, .6)], 10)
    for x, z, a in ring(5, .235): p.tube('metal', BRS, [(x, 2.0, z), (x * 1.1, 2.3, z * 1.1), (x * .6, 2.68, z * .6)], .02, 4, smooth=2)
    p.lathe('metal', BRS, 0, 2.64, 0, [(.24, 0), (.2, .1), (.07, .22), (.05, .35), (0, .5)], 12)


@K08.piece(('box', 2.3, 1.0, .75))
def seat(p):
    for s in (-1, 1): p.tube('metal', IRO, [(s * .95, 0, -.3), (s * .98, .25, -.22), (s * .92, .42, 0), (s * .98, .7, .3), (s * .92, 1.02, .4), (s * .98, .98, .52)], .04, 6, smooth=3); p.tube('metal', IRO, [(s * .95, 0, .35), (s * .95, .4, .1)], .035, 5)
    for i in range(5): p.box('wood', '#5a4636', 0, .42, -.27 + i * .125, 2.2, .05, .1, bevel=.015)
    for i in range(3): p.box('wood', '#5a4636', 0, .6 + i * .14, .27 + i * .05, 2.1, .1, .04, bevel=.012)
    p.ring('metal', BRS, 0, .78, .33, .16, .02, 14, 4, rx=PI / 2)


@K08.piece(('box', 3.0, 2.7, .9))
def rack(p):
    """Reagent shelves, stoppered and labelled."""
    p.box('stone', GRD, 0, 0, 0, 3., .25, .9, bevel=.04); rnd = random.Random(6)
    for s in (-1, 1): p.box('metal', IRO, s * 1.38, .25, -.32, .08, 2.1, .08, bevel=.01); p.box('metal', IRO, s * 1.38, .25, .32, .08, 2.1, .08, bevel=.01)
    for y in (.5, 1.25, 1.98): p.box('wood', '#4b3a30', 0, y, 0, 2.9, .07, .74, bevel=.015); p.box('metal', BRS, 0, y + .18, -.36, 2.8, .03, .025, bevel=0)
    # Alternate bulb flasks, cylindrical jars and sloping alembic bottles.
    # Leave the centre of the top board clear for the maker's seal.
    parchment, wax = '#ead39d', '#792331'
    for row, y in enumerate((.57, 1.32, 2.05)):
        for i in range(8):
            if row == 2 and i in (3, 4):
                continue
            x, z = (i - 3.5) * .318, rnd.uniform(-.175, -.118)
            h = rnd.uniform(.29, .49) if row != 2 else rnd.uniform(.27, .395)
            r = rnd.uniform(.104, .144)
            kind = (i + row) % 3
            neck = r * (.33, .61, .26)[kind]
            ink = rnd.choice((VEN, VEH, '#91bb23', PUR, '#743a89', '#16857b'))
            shoulder = ((.94, .58), (.99, .76), (.66, .54))[kind]
            with p.push(x, y, z):
                p.lathe('stone' if ink == PUR else 'glow', ink, 0, 0, 0,
                        [(.72*r, 0), (r, .14*h), (r, .43*h), (shoulder[0]*r, shoulder[1]*h),
                         (neck, .84*h), (neck, h)], 12, gloss=.46)
                p.cyl('wood', '#9c5e39', 0, h-.004, 0, neck*.92, neck*1.08, .046, 8)
                if p.far:
                    continue
                p.cyl('metal', BRS, 0, h-.028, 0, neck+.011, neck+.011, .032, 12)
                p.cyl('wood', parchment, 0, .19*h, 0, r+.003, r+.003, .21*h, 12)
                p.cyl('stone', wax, 0, .29*h, -r, .023, .019, .012, 7, rx=-PI/2)
                if kind == 0:
                    p.ring('metal', BRS, r*.63, h*.72, 0, r*.48, .013, 10, 4, rx=PI/2)
    for hand in (-1, 1):
        p.beam('metal', BRS, (hand*1.38, 2.33, -.32), (hand*1.38, 2.33, .32), .085, .08)
    p.plate('metal', BRD, [(-1.5, 0), (1.5, 0), (.9, .32), (0, .5), (-.9, .32)], 0, 2.35, 0, .08)
    for side in (-1, 1):
        z = .062 * side
        p.ring('metal', '#ecc675', 0, 2.57, z, .187, .022, 24, 5, rx=PI/2)
        p.plate('glow', VEN, [(-.085, 0), (0, -.11), (.085, 0), (0, .14)], 0, 2.57, z, .038)
        for hand in (-1, 1):
            p.beam('metal', BRS, (.2*hand, 2.49, z), (1.23*hand, 2.42, z), .038, .05, bevel=0)
            for i in range(4):
                p.ball('metal', BRS, hand*(.34+i*.18), 2.6-.034*i, z, .052-.006*i, 7, rows=4)


@K08.piece(('round', .9, 1.4))
def urn(p):
    for x, z, s in ((-.32, 0, 1.), (.48, .18, .8), (.22, -.5, .66)):
        with p.push(x, 0, z, s=s):
            p.lathe('metal', BRD, 0, 0, 0, [(.36, 0), (.42, .06), (.42, .9), (.36, 1.0), (.16, 1.08), (.16, 1.2), (0, 1.2)], 14)
            for y in (.1, .48, .86): p.ring('metal', BRS, 0, y, 0, .425, .03, 16, 4)
            p.box('glow', VEN, 0, .22, -.425, .09, .52, .03, bevel=0)


@K08.piece(('round', .5, 5.6))
def post(p):
    def top(p, h): p.lathe('glow', VEN, 0, h, 0, [(.06, 0), (.15, .12), (.12, .28), (.04, .4)], 8); p.lathe('metal', BRS, 0, h + .38, 0, [(.08, 0), (.03, .1), (0, .3)], 8)
    standard(p, IRO, '#4a2a46', '#b89a50', GRD, top)


# ---------------------------------------------------------------- 09 Oath of Daybreak
K09 = Kit('oath-09')
MAR, MAB, GOL, SUN, SUH, CYP = '#d2c9b8', '#ab9f8a', '#c39a48', '#ffb93c', '#ffe6a8', '#3f5a34'


@K09.piece(('round', 2.6, 4.1))
def hero(p):
    """The Daybreak lotus: gilded stone petals opening round a captive sunrise."""
    plinth(p, MAR, 5.2, .7, 3, GOL, 16); p.lathe('stone', MAB, 0, .7, 0, [(1.35, 0), (1.05, .15), (.72, .45), (.85, .7), (1.25, .85)], 20); p.ring('metal', GOL, 0, 1.12, 0, .78, .05, 24, 5)
    for n, r, length, width, curl, lean, ink, y in ((10, 1.0, 2.5, 1.2, -.55, 1.12, MAR, 1.35), (10, .8, 2.6, 1.05, -.75, .74, MAR, 1.45), (8, .5, 2.5, .95, -.75, .42, MAB, 1.5)):
        for i, (x, z, a) in enumerate(ring(n, r, .31 * (n + r * 10))):
            p.petal('stone', ink, x, y, z, length, width, curl, lean, ry=a, th=.07, cup=.32, rows=7, gloss=.55); p.petal('metal', GOL, x * 1.02, y - .015, z * 1.02, length * 1.045, width * .2, curl, lean, ry=a, th=.1, cup=.0, rows=7)
    p.ball('glow', SUN, 0, 2.95, 0, .72, 18); p.ball('glow', SUH, 0, 2.95, 0, .735, 6, rows=5)
    # A solar calendar around the equator. Long hands mark the four quarters.
    if not p.far:
        for i, (x, z, a) in enumerate(ring(24, 1.)):
            length = .21 if i % 6 == 0 else .105 if i % 3 == 0 else .058
            with p.push(x, 2.95, z, ry=a):
                p.box('metal', GOL, 0, -.024, length*.5, .056, .048, length+.038, bevel=.008)
                if i % 6 == 0:
                    p.ball('glow', SUH, 0, 0, length, .066, 8, rows=4)
    for k in range(3): p.ring('metal', GOL, 0, 2.95, 0, 1.0 + .13 * k, .032, 36, 5, rx=(0, 1.1, -1.1)[k], ry=k * .5)
    for x, z, a in ring(12, 1.0): p.lathe('metal', GOL, x * .35, 2.0, z * .35, [(.02, 0), (.02, .5), (.05, .56), (0, .62)], 5, rx=.3 * math.cos(a), rz=-.3 * math.sin(a))


@K09.piece(('round', 1.2, 4.6))
def relic(p):
    """Reliquary lantern of the first watch."""
    plinth(p, MAR, 2.4, .6, 2, GOL, 6); p.lathe('stone', MAB, 0, .65, 0, [(.8, 0), (.62, .2), (.55, .7), (.85, .95)], 6, flat=True); p.lathe('metal', GOL, 0, 1.58, 0, [(.92, 0), (.96, .06), (.9, .14)], 6, flat=True)
    p.lathe('glow', SUN, 0, 1.72, 0, [(.5, 0), (.6, .3), (.6, 1.3), (.42, 1.6)], 6, flat=True); p.lathe('glow', SUH, 0, 2.0, 0, [(.2, 0), (.62, .35), (.2, .9)], 6, flat=True)
    # Pierced bronze lancets around the six windows of the reliquary.
    if not p.far:
        for x, z, a in ring(6, .65, PI/6):
            with p.push(x, 1.73, z, ry=a):
                for side in (-1, 1):
                    p.tube('metal', GOL, [(side*.28, 0, 0), (side*.28, .83, 0),
                           (side*.19, 1.11, 0), (0, 1.36, 0)], .025, 5)
                p.ring('metal', GOL, 0, .82, 0, .176, .022, 16, 5, rx=PI/2)
                p.beam('metal', GOL, (0, 0, 0), (0, .65, 0), .04, .04, bevel=0)
                p.beam('metal', GOL, (0, .99, 0), (0, 1.37, 0), .04, .04, bevel=0)
    for x, z, a in ring(6, .74): p.lathe('stone', MAR, x, 1.7, z, [(.13, 0), (.09, .1), (.08, 1.4), (.14, 1.55)], 8, gloss=.6); p.petal('metal', GOL, x * 1.1, 3.3, z * 1.1, .75, .32, -.7, .8, ry=a, th=.05)
    p.lathe('metal', GOL, 0, 3.25, 0, [(.95, 0), (.98, .1), (.6, .3), (.45, .65), (.14, .95), (.18, 1.05), (0, 1.5)], 6, flat=True)


@K09.piece(('round', .45, 3.2))
def lamp(p):
    plinth(p, MAB, .85, .28, 2, GOL, 8); p.lathe('stone', MAR, 0, .3, 0, [(.18, 0), (.11, .14), (.09, 1.5), (.16, 1.65)], 12, gloss=.6)
    p.lathe('metal', GOL, 0, 1.92, 0, [(.18, 0), (.2, .05), (.08, .14)], 12); p.lathe('glow', SUH, 0, 2.42, -.03, [(.2, 0), (.2, .1)], 16, rx=PI / 2); p.ring('metal', GOL, 0, 2.42, .02, .27, .035, 22, 6, rx=PI / 2)
    # A cradle between the stem and its halo, with fine radial spokes to the lens.
    p.lathe('metal', GOL, 0, 2.01, .02, [(.066, 0), (.038, .075), (.067, .15)], 10)
    for x, y, a in ring(6):
        p.beam('metal', GOL, (x*.18, 2.42+y*.18, .02), (x*.28, 2.42+y*.28, .02), .024, .026, bevel=0)
    for x, y, a in ring(12, .34): p.box('metal', GOL, x, 2.42 + y, .02, .06, .22 if round(a * 12 / TAU) % 2 else .13, .03, rz=-a, bevel=0, taper=.2)


@K09.piece(('box', 2.4, .6, .75))
def seat(p):
    for s in (-1, 1): p.lathe('metal', GOL, s * .85, 0, 0, [(.24, 0), (.14, .1), (.1, .25), (.2, .42)], 10)
    p.box('stone', MAR, 0, .42, 0, 2.4, .14, .7, bevel=.05, gloss=.6); p.box('metal', GOL, 0, .46, 0, 2.43, .035, .73, bevel=0); p.box('cloth', '#e6dcc2', 0, .55, 0, 1.7, .07, .56, bevel=.03)
    for s in (-1, 1): p.cyl('cloth', '#c8a050', s * .72, .68, -.28, .08, .08, .56, 10, rx=PI / 2)


@K09.piece(('box', 3.6, 2.8, 1.2))
def rack(p):
    """Folding screen of dawn hours."""
    p.box('stone', MAB, 0, 0, 0, 3.5, .16, 1.15, bevel=.04)
    for i in range(4):
        x = -1.23 + i * .82; a = .42 if i % 2 else -.42; h = 2.2 + (.28 if i in (1, 2) else 0)
        with p.push(x, .16, 0, ry=a):
            p.box('stone', MAR, 0, 0, 0, .88, h, .09, bevel=.025, gloss=.6); p.box('metal', GOL, 0, .1, -.05, .72, .03, .03, bevel=0); p.box('metal', GOL, 0, h - .16, -.05, .72, .03, .03, bevel=0)
            for s in (-1, 1): p.box('metal', GOL, s * .44, 0, 0, .05, h + .05, .12, bevel=.01)
            for k in range(7): b = (k - 3) * .3; p.beam('metal', GOL, (0, .35, -.055), (math.sin(b) * .5 if abs(math.sin(b) * 1.5) < .34 else math.copysign(.34, b), .35 + min(1.5, .34 / max(.2, abs(math.tan(b)))) * (.98 if k % 2 else .8), -.055), .03, .02, bevel=0)
            p.lathe('metal', GOL, 0, .35, -.05, [(.15, 0), (0, .03)], 12, rx=-PI / 2); p.plate('stone', MAR, [(-.44, 0), (.44, 0), (0, .3)], 0, h, 0, .09, gloss=.6)


@K09.piece(('round', .75, 3.4))
def urn(p):
    """Clipped cypress in a gold-banded tub."""
    p.lathe('stone', MAR, 0, 0, 0, [(.42, 0), (.5, .08), (.62, .5), (.68, .58), (.68, .68), (.56, .66), (0, .6)], 16, gloss=.6); p.ring('metal', GOL, 0, .42, 0, .6, .03, 20, 4)
    p.cyl('wood', '#5a4630', 0, .55, 0, .07, .05, .5, 6)
    p.lathe('cloth', '#2f4527', 0, .9, 0, [(.18, 0), (.42, .25), (.36, 1.1), (.18, 1.9), (0, 2.35)], 10)
    n = 84 if not p.far else 26
    for i in range(n):
        t = i / n; a = i * 2.4; r = .43 * (1 - t) ** .7 * (1 if t > .08 else .8); p.petal('cloth', (CYP, '#4f6d3c', '#33502c')[i % 3], math.sin(a) * r, .95 + t * 2.15, math.cos(a) * r, .34, .2, -.5, .5, ry=a, th=.02, rows=3)


@K09.piece(('round', .5, 6))
def post(p):
    def top(p, h):
        p.lathe('glow', SUH, 0, h + .3, -.02, [(.13, 0), (.13, .06)], 12, rx=PI / 2)
        for x, y, a in ring(8, .23): p.box('metal', GOL, x, h + .3 + y, 0, .05, .2, .03, rz=-a, bevel=0, taper=.1)
        p.ring('metal', GOL, 0, h + .3, 0, .17, .03, 16, 5, rx=PI / 2)
    standard(p, GOL, '#ece4d2', '#c8a050', MAB, top)


# ---------------------------------------------------------------- 10 Tidal Observatory
K10 = Kit('oath-10')
NIG, NIB, SIL, VIO, VIH, VOI = '#5d6276', '#3b3f50', '#aab0c4', '#7a63d8', '#b9a8ff', '#1a1828'


@K10.piece(('round', 2.4, 6.2))
def hero(p):
    """A moon that broke, and has not been told: shards held about a dark core."""
    plinth(p, NIB, 4.8, .7, 3, SIL, 12); p.lathe('stone', NIG, 0, .7, 0, [(1.0, 0), (.7, .25), (.5, .9), (.8, 1.3), (1.2, 1.45)], 12); p.ring('glow', VIO, 0, 2.12, 0, 1.02, .05, 28, 5)
    for x, z, a in ring(3, 1.5, .4): p.petal('metal', SIL, x * .72, 1.8, z * .72, 2.6, .46, -1.5, 1.15, ry=a, th=.1, rows=8)
    p.ball('stone', VOI, 0, 4.4, 0, .85, 18, gloss=.3); p.ball('glow', VIO, 0, 4.4, 0, .6, 10); rnd = random.Random(12)
    for i in range(30 if not p.far else 18):
        u = 1 - 2 * (i + .5) / (30 if not p.far else 18); a = i * 2.4; q = math.sqrt(1 - u * u); R = 1.35 + .75 * rnd.random() ** 2; k = .72 - .22 * (R - 1.35)
        p.rock('stone', NIG if i % 3 else NIB, math.sin(a) * q * R, 4.4 + u * R, math.cos(a) * q * R, k, k * .85, k * .8, i + 5, detail=1, ry=a, rx=u)
    for i in range(9): a = i * 2.4 + .5; p.rock('glow', VIH, math.sin(a) * 1.05, 4.4 + math.cos(i * 1.7) * .75, math.cos(a) * 1.05, .22, .2, .2, i, detail=1)
    p.ring('metal', SIL, 0, 4.4, 0, 2.3, .05, 48, 6, rx=.38, rz=.25); p.ring('metal', SIL, 0, 4.4, 0, 2.05, .035, 44, 5, rx=-.5, rz=.7)
    for x, z, a in ring(3, 2.3): p.ball('metal', SIL, x, 4.4 - z * math.sin(.38) * .93 + x * .25, z * .93, .12, 8)


@K10.piece(('round', 1.2, 4.6))
def relic(p):
    """Tide mark: the crescent that names the hour of high water."""
    plinth(p, NIB, 1.9, .6, 2, SIL); p.box('stone', NIG, 0, .6, 0, .7, 1.5, .5, bevel=.06, taper=.75); p.box('metal', SIL, 0, 1.0, -.25, .1, .8, .05, bevel=0); p.box('metal', SIL, 0, 2.05, 0, .72, .1, .5)
    n = 17; out = [(math.sin(a) * 1.15, math.cos(a) * 1.15) for a in (PI * (.16 + 1.68 * i / (n - 1)) for i in range(n))]; inn = [(math.sin(a) * .86, .16 + math.cos(a) * .86) for a in (PI * (1.86 - 1.72 * i / (n - 1)) for i in range(n))]
    p.plate('stone', NIG, out + inn, 0, 3.25, 0, .26, bevel=.05)
    # Silver crescent outer & inner rims + astrolabe collars
    m = 22 if not p.far else 12
    p.tube('metal', SIL, [(math.sin(a) * 1.17, 3.25 + math.cos(a) * 1.17, 0) for a in (PI * (.16 + 1.68 * i / m) for i in range(m + 1))], .045, 5)
    if not p.far:
        p.tube('metal', SIL, [(math.sin(a) * .85, 3.41 + math.cos(a) * .85, 0) for a in (PI * (.14 + 1.72 * i / 18) for i in range(19))], .026, 5)
        # Graduated astrolabe degree studs along the crescent outer spine
        for i in range(9):
            a = PI * (.32 + 1.36 * i / 8)
            p.ball('metal', '#d0d6e8', math.sin(a) * 1.22, 3.25 + math.cos(a) * 1.22, 0, .032 if i % 2 == 0 else .022, 6, rows=3)
        # Astrolabe pedestal collars and crescent cradle brackets
        for y, sx, sz in ((1.02, .68, .50), (1.62, .62, .46)):
            p.box('metal', SIL, 0, y, 0, sx, .065, sz, bevel=.01)
        for s in (-1, 1):
            p.tube('metal', SIL, [(s * .28, 2.08, 0), (s * .46, 2.18, 0), (s * .68, 2.34, 0)], .028, 5, smooth=2)
        p.ring('metal', '#d0d6e8', 0, 3.4, 0, .74, .02, 28, 4, rx=.45, ry=.8)
    p.ball('stone', VOI, 0, 3.4, 0, .42, 16, gloss=.3); p.ring('glow', VIO, 0, 3.4, 0, .5, .035, 28, 5, rx=PI / 2); p.ring('metal', SIL, 0, 3.4, 0, .62, .03, 30, 5, rx=1.1, rz=.3)
    for s in (-1, 1): p.lathe('metal', SIL, s * .58, 4.28, 0, [(.09, 0), (0, .4)], 6, rz=s * .5)


@K10.piece(('round', .42, 3.0))
def lamp(p):
    plinth(p, NIB, .8, .3, 2, SIL, 8); p.box('stone', NIG, 0, .3, 0, .22, 1.5, .22, bevel=.04, taper=.7); p.tube('metal', SIL, [(0, 1.75, .02), (.3, 2.1, .02), (.32, 2.55, .02), (.02, 2.9, .02)], lambda t: .045 - .025 * t, 6, smooth=4); p.tube('metal', SIL, [(0, 1.75, .02), (-.2, 1.95, .02), (-.3, 2.2, .02)], lambda t: .04 - .025 * t, 6, smooth=3)
    p.ball('glow', VIH, 0, 2.33, 0, .18, 12); p.ring('metal', SIL, 0, 2.33, 0, .26, .016, 22, 4, rx=.4, rz=.3)


@K10.piece(('box', 2.5, .6, .9))
def seat(p):
    for a in (-.5, 0, .5): p.box('stone', NIB, math.sin(a) * 1.7, 0, 1.7 - math.cos(a) * 1.7 - .05, .42, .4, .55, bevel=.05, ry=-a)
    n = 9; f = [(math.sin(a) * 2.05, 1.7 - math.cos(a) * 2.05) for a in ((-.62 + 1.24 * i / (n - 1)) for i in range(n))]; b = [(math.sin(a) * 1.4, 1.7 - math.cos(a) * 1.4) for a in ((.62 - 1.24 * i / (n - 1)) for i in range(n))]
    p.plate('stone', NIG, f + b, 0, .48, 0, .15, bevel=.035, standing=False); p.tube('metal', SIL, [(math.sin(a) * 1.72, .56, 1.7 - math.cos(a) * 1.72) for a in ((-.56 + 1.12 * i / 8) for i in range(9))], .02, 4)


@K10.piece(('box', 3.0, 3.3, 1.0))
def rack(p):
    """Transit ring, for timing the low stars."""
    p.box('stone', NIB, 0, 0, 0, 2.7, .35, 1., bevel=.06)
    for s in (-1, 1): p.box('stone', NIG, s * .95, .3, 0, .6, .85, .8, bevel=.07, rz=s * .22, taper=.85)
    n = 28 if not p.far else 14; p.plate('stone', NIG, [(math.sin(a) * 1.42, math.cos(a) * 1.42) for a in (TAU * i / n for i in range(n))], 0, 1.85, .045, .18, bevel=.02)
    p.ring('stone', NIG, 0, 1.85, 0, 1.3, .24, 30, 8, rx=PI / 2); p.ring('metal', SIL, 0, 1.85, -.2, 1.3, .04, 36, 5, rx=PI / 2)
    for x, y, a in ring(12, 1.3): p.box('metal', SIL, x, 1.85 + y, -.24, .07, .18, .05, rz=-a, bevel=0)
    # Inset orbits and star fixes on both faces of the transit clock.
    for side in (-1, 1):
        z = -.049 if side < 0 else .139
        with p.push(0, 1.85, z, ry=0 if side < 0 else PI):
            p.ring('glow', VIO, 0, 0, 0, .98, .035, 36, 5, rx=PI/2)
            for radius, pitch in ((.53, .55), (.89, -.36)):
                with p.push(rz=pitch):
                    p.ring('metal', SIL, 0, 0, 0, radius, .014, 36, 4, rx=PI/2, oval=.72)
            for i, (x, y, a) in enumerate(ring(48, 1.125)):
                if i % 4 and p.far:
                    continue
                p.box('metal', SIL, x, y, -.035, .027, .068 if i % 4 else .136, .033, rz=-a, bevel=0)
            with p.push(.25, .2, 0, rz=-.34):
                p.lathe('stone', VOI, 0, 0, 0, [(.36, -.012), (.35, .08), (.31, .16), (.24, .23),
                                              (.14, .28), (0, .30)], 24, rx=-PI/2, gloss=.32)
                p.ring('metal', SIL, 0, 0, -.08, .465, .022, 32, 5, rx=1.16)
            p.ball('metal', SIL, -.42, -.35, -.02, .12, 10)
            p.ball('glow', VIH, .55, -.45, -.02, .08, 8)
            if not p.far:
                stars = [(-.78, .05), (-.47, .24), (-.59, .52), (-.32, .65), (-.15, .82)]
                for i, (x, y) in enumerate(stars):
                    p.ball('glow', VIH, x, y, -.014, .036 if i % 2 else .052, 8, rows=4)
                    if i:
                        p.beam('metal', SIL, (*stars[i-1], -.008), (x, y, -.008), .015, .019, bevel=0)


@K10.piece(('round', .7, 1.7))
def urn(p):
    """Chart table with its orrery."""
    p.lathe('stone', NIB, 0, 0, 0, [(.42, 0), (.3, .12), (.18, .5), (.3, .8)], 8, flat=True); p.lathe('stone', NIG, 0, .8, 0, [(.66, 0), (.7, .05), (.66, .11)], 16); p.ring('metal', SIL, 0, .92, 0, .6, .022, 24, 4)
    p.cyl('metal', SIL, 0, .9, 0, .03, .02, .55, 6); p.ball('glow', VIH, 0, 1.42, 0, .1, 10); p.ring('metal', SIL, 0, 1.3, 0, .3, .012, 22, 4); p.ring('metal', SIL, 0, 1.2, 0, .46, .012, 26, 4); p.ball('stone', '#8892b8', .3, 1.3, 0, .06, 8); p.ball('stone', '#6a5a8a', -.3, 1.2, .35, .08, 8)
    p.box('cloth', '#d8d2c0', -.2, .92, -.35, .5, .012, .3, bevel=0, ry=.4)


@K10.piece(('round', .5, 6))
def post(p):
    def top(p, h): p.ring('metal', SIL, 0, h + .32, 0, .27, .04, 20, 6, rx=PI / 2, start=.7 , arc=TAU - 1.4); p.ball('glow', VIH, 0, h + .3, 0, .1, 8)
    standard(p, SIL, '#1c1f3a', '#a8acb8', NIB, top)


KITS = [K06, K07, K08, K09, K10]
