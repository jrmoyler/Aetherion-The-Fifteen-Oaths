"""Plaza pieces of realms 11-15. Seven per realm: hero, relic, lamp, seat, rack, urn, post."""
import math, random
from kitlib import Kit, ring, TAU
from realms_a import plinth, standard, PI


# ---------------------------------------------------------------- 11 The Missing Court
K11 = Kit('oath-11')
ASH, ASD, BLA, VOI, WIN, VLT, PAL = '#a5a19a', '#7c7873', '#2a292c', '#100e14', '#7a2630', '#8d63e8', '#cbc7bf'


def broken(p, x, z, w, d, h, ry, seed, ink=ASH, y=0):
    """Pier whose top has been bitten away."""
    rnd = random.Random(seed)
    with p.push(x, y, z, ry=ry):
        p.box('stone', ink, 0, 0, 0, w, h * .62, d, bevel=.05); p.box('stone', ASD, 0, h * .3, 0, w * 1.05, .1, d * 1.05)
        n = 3
        for i in range(n):
            hh = h * (.38 * rnd.uniform(.25, 1.)); p.box('stone', ink, (i - 1) * w / n, h * .62 - .03, rnd.uniform(-.03, .03), w / n - .01, hh, d * rnd.uniform(.8, .98), bevel=.05, rz=rnd.uniform(-.03, .03), taper=rnd.uniform(.7, 1))


@K11.piece(('box', 4.6, 8.0, 2.4))
def hero(p):
    """The empty seat: two halves of a court door, a high judicial throne, and ward-chains."""
    for i in range(3): p.box('stone', ASD if i % 2 else ASH, 0, i * .24, 0, 5.2 - i * .7, .26, 3.0 - i * .5, bevel=.04)
    for s in (-1, 1):
        p.box('stone', ASH, s * 1.45, .7, .1, 1.1, 5.0 + (s > 0) * .9, 1.0, bevel=.07, taper=.88); p.box('stone', ASD, s * 1.45, 1.1, -.42, .7, 3.6, .08, bevel=.02)
        for i in range(5): p.box('stone', PAL, s * 1.45, 1.35 + i * .66, -.48, .46, .4, .06, bevel=.015)
        broken(p, s * 2.2, .35, .55, .8, 2.7 + (s < 0) * 1.0, 0, 5 + s, ASD, .3)
        rnd = random.Random(s + 3)
        for i in range(4): p.rock('stone', ASH if i % 2 else ASD, s * (1.05 + .32 * i), 5.75 + (s > 0) * .85 + .45 * rnd.random(), .1 + rnd.uniform(-.3, .3), .5 - .06 * i, .45, .45, i + 7, detail=1)
    p.ball('stone', VOI, 0, 4.2, .05, .92, 20, gloss=.15); p.ring('glow', VLT, 0, 4.2, .05, 1.0, .03, 40, 5, rx=PI / 2); p.ring('metal', BLA, 0, 4.2, .05, 1.2, .07, 36, 6, rx=PI / 2)
    for i in range(6): a = i * TAU / 6 + .2; p.tube('metal', BLA, [(math.sin(a) * 1.18, 4.2 + math.cos(a) * 1.18, .05), (math.sin(a) * 1.45, 4.2 + math.cos(a) * 1.5, .12), (math.copysign(1.1, math.sin(a)), 4.2 + math.cos(a) * 2.1, .1)], .04, 5)
    # Ward-chains anchoring the suspended void ring to the fractured court piers
    if not p.far:
        for s in (-1, 1):
            p.chain('metal', BLA, (s * 1.18, 4.2, .05), (s * 1.02, 2.65, -.38), .34, .026, 10)
            p.chain('metal', BLA, (s * 1.05, 3.65, .05), (s * .76, 1.95, .72), .26, .022, 8)
            p.ring('metal', '#5c5a5e', s * 1.02, 2.65, -.42, .09, .022, 10, 4, rx=PI / 2)
    p.drape(WIN, 0, 2.95, -.05, .9, 2.0, trim='#5a1a22', point=.3); p.box('metal', BLA, 0, 2.95, -.05, 2.3, .08, .08)
    # Sculpted high-backed judicial throne with carved armrests and gothic pediment
    p.box('stone', ASD, 0, .7, .55, 1.5, .18, .92, bevel=.03)
    p.box('stone', ASH, 0, .86, .55, 1.28, .62, .72, bevel=.05)
    p.box('stone', ASD, 0, 1.48, .84, 1.32, 1.42, .22, bevel=.04)
    p.plate('stone', ASH, [(-.72, 0), (.72, 0), (0, .52)], 0, 2.86, .84, .24, bevel=.03)
    for s in (-1, 1):
        # Carved armrests & high throne side pilasters
        p.box('stone', ASD, s * .68, 1.46, .52, .16, .34, .78, bevel=.03)
        p.box('stone', PAL, s * .68, 1.78, .50, .2, .09, .84, bevel=.02)
        p.box('stone', ASH, s * .66, 1.48, .84, .18, 1.46, .28, bevel=.03)
        p.lathe('metal', BLA, s * .66, 2.94, .84, [(.08, 0), (.05, .14), (0, .34)], 6)
    if not p.far:
        p.box('stone', PAL, 0, 1.66, .71, .86, 1.02, .06, bevel=.015)
        p.ring('metal', BLA, 0, 3.06, .70, .14, .022, 14, 4, rx=PI / 2)
        p.box('cloth', WIN, 0, 1.49, .46, .92, .05, .56, bevel=.02)
        for s in (-1, 1):
            p.ball('metal', BLA, s * .68, 1.84, .11, .055, 7, rows=4)


@K11.piece(('round', 1.5, 4.0))
def relic(p):
    """What came up through the floor."""
    for i, (x, z, a) in enumerate(ring(9, 1.3, .2)): p.box('stone', ASH if i % 2 else ASD, x, -.12, z, .8, .24, .62, ry=a, rx=.38 + .1 * (i % 3), bevel=.04)
    rnd = random.Random(2)
    for i in range(7):
        a = i * TAU / 7; h = (4.0, 2.4, 3.3, 1.8, 3.6, 2.2, 2.9)[i]; r = .6; tw = 1 if i % 2 else -1
        pts = [(math.sin(a) * r * .5, -.2, math.cos(a) * r * .5)]
        for k in range(1, 8): t = k / 7; b = a + tw * t * 1.1; q = r * (.6 + 1.1 * math.sin(t * 2.4)); pts.append((math.sin(b) * q, h * (t if t < .8 else .8 + (t - .8) * -.3), math.cos(b) * q))
        for k in range(3): b = a + tw * (1.4 + k * .9); q = r * (1.15 - .28 * k); pts.append((math.sin(b) * q * .8, h * (.72 - .06 * k), math.cos(b) * q * .8))
        p.tube('stone', BLA, pts, lambda t: .2 * (1 - t) ** .8 + .012, 8, smooth=3, gloss=.45)
        if not p.far:
            for k in range(2, 7): q = pts[k]; p.ball('glow', '#5b3fa0', q[0] * .86, q[1], q[2] * .86, .05 - .005 * k, 5, rows=4)


@K11.piece(('round', .45, 2.8))
def lamp(p):
    """Wrought-iron gothic court lantern with hanging shackle chains and peaked finial."""
    p.box('stone', ASD, 0, 0, 0, .82, .24, .82, bevel=.05, ry=.05)
    p.box('stone', ASH, .02, .24, 0, .36, 1.2, .36, bevel=.05, taper=.9, rz=.02)
    p.lathe('metal', BLA, 0, 1.38, 0, [(.26, 0), (.36, .08), (.34, .16)], 4, ry=PI / 4, flat=True)
    p.crystal('glow', VLT, 0, 1.6, 0, .13, .64, 6, 0, 0, 3)
    for x, z, a in ring(4, .33, PI / 4): p.box('metal', BLA, x, 1.5, z, .05, .92, .05, bevel=0)
    if not p.far:
        # Gothic lancet cage ribs and hanging iron shackle chains
        for x, z, a in ring(4, .24):
            with p.push(x, 1.54, z, ry=a):
                for side in (-1, 1):
                    p.tube('metal', BLA, [(side * .18, 0, 0), (side * .18, .54, 0), (side * .1, .76, 0), (0, .86, 0)], .016, 4)
                p.box('metal', BLA, 0, .42, 0, .36, .024, .024, bevel=0)
        for x, z, a in ring(4, .36, PI / 4):
            p.tube('metal', BLA, [(x, 2.38, z), (x * 1.04, 2.02, z * 1.04)], .012, 4)
            p.ring('metal', '#5c5a5e', x * 1.04, 1.97, z * 1.04, .048, .012, 10, 4, rx=PI / 2, ry=a)
    p.lathe('metal', BLA, 0, 2.4, 0, [(.46, 0), (.44, .06), (.22, .24), (.06, .42), (0, .64)], 4, ry=PI / 4, flat=True)
    if not p.far:
        p.box('metal', BLA, 0, 2.86, 0, .18, .03, .03, bevel=0)
        p.box('metal', BLA, 0, 2.86, 0, .03, .03, .18, bevel=0)


@K11.piece(('box', 2.4, .6, .8))
def seat(p):
    """Fractured court bench on volute console legs, moulded plinths, and draped wine cloth."""
    for sx in (-.8, .72):
        p.box('stone', ASD, sx, 0, 0, .54, .1, .74, bevel=.025)
        p.box('stone', ASD, sx, .1, 0, .42, .32, .6, bevel=.045)
        if not p.far:
            for z in (-.31, .31):
                p.cyl('stone', ASH, sx - .18, .3, z, .075, .075, .36, 8, rz=-PI / 2)
            p.box('metal', BLA, sx, .36, 0, .46, .035, .64, bevel=0)
    p.box('stone', ASH, -.28, .42, 0, 1.75, .16, .74, bevel=.05)
    p.box('stone', ASH, .98, .3, .04, .62, .16, .7, bevel=.05, rz=-.34)
    p.rock('stone', ASH, 1.3, -.05, -.25, .35, .3, .3, 5); p.rock('stone', ASD, .3, -.03, -.5, .22, .2, .22, 6)
    # Draped court cloth over the intact left span
    xs = [-.96 + .16 * j for j in range(5)] if not p.far else [-.96, -.64, -.32]
    prof = [(.4, .26, .016), (.4, .48, .01), (.34, .592, .005), (0, .594, 0), (-.34, .592, .005), (-.4, .46, .012), (-.39, .22, .02)]
    rows = [[(x, y + .006 * math.sin(j * 2.1 + i), z + amp * math.sin(j * 2.6)) for j, x in enumerate(xs)] for i, (z, y, amp) in enumerate(prof)]
    p.sheet('cloth', WIN, rows, th=.02)
    if not p.far:
        p.sheet('cloth', '#5a1a22', [rows[-2], rows[-1]], th=.026)


@K11.piece(('box', 3.6, 3.0, .8))
def rack(p):
    """A wall with its door still in it."""
    broken(p, -1.4, 0, .8, .7, 3.0, 0, 4); broken(p, 1.35, .05, .9, .7, 2.2, .04, 8)
    p.box('stone', ASH, -.55, 0, 0, .9, .8, .55, bevel=.05); p.box('stone', ASD, -.6, .8, 0, .7, .45, .5, bevel=.06, rz=.05); p.box('stone', ASH, .45, 0, .02, 1.0, .42, .55, bevel=.05, rz=-.03)
    p.box('metal', BLA, 0, 0, -.42, .95, 2.0, .09, bevel=.02, rx=.14, rz=-.07)
    for i in range(3): p.box('metal', '#4a474c', .02 - .04 * i, .35 + i * .6, -.44 + .085 * i, .8, .09, .05, rz=-.07, rx=.14)
    for i in range(7): p.rock('stone', ASD if i % 2 else ASH, -1.7 + i * .55, -.05, -.6 + .12 * (i % 3), .38, .3, .34, i + 20)
    p.drape(WIN, -1.4, 2.3, -.4, .5, 1.3, point=.2, trim='#5a1a22')


@K11.piece(('round', .9, .85))
def urn(p):
    """Evidence, iron-bracketed, padlocked, and stacked with bound court folios."""
    with p.push(-.1, 0, .05, ry=.15):
        p.box('stone', ASD, 0, 0, 0, 1.2, .62, .85, bevel=.05)
        p.box('stone', ASH, 0, .62, 0, 1.28, .12, .92, bevel=.04)
        for x in (-.34, .3): p.box('cloth', WIN, x, 0, 0, .06, .76, .96, bevel=0)
        p.ball('glow', '#b32634', -.02, .74, 0, .07, 8, sy=.5)
        if not p.far:
            # Forged iron corner brackets + front padlock hasp
            for sx in (-1, 1):
                for sz in (-1, 1):
                    p.box('metal', BLA, sx * .59, .02, sz * .42, .12, .6, .12, bevel=.01)
                p.box('metal', BLA, sx * .63, .62, 0, .05, .13, .95, bevel=.008)
            p.box('metal', BLA, 0, .48, -.455, .14, .26, .035, bevel=.006)
            p.box('metal', '#4a474c', 0, .35, -.48, .12, .14, .06, bevel=.01)
            p.ring('metal', '#6c6a70', 0, .49, -.47, .048, .012, 10, 4, rx=PI / 2)
    p.box('stone', PAL, .72, 0, -.3, .5, .5, .5, bevel=.05, ry=-.4)
    p.cyl('cloth', WIN, .72, .5, -.3, .15, .15, .3, 10); p.cyl('wood', BLA, .72, .47, -.3, .19, .19, .04, 10); p.cyl('wood', BLA, .72, .79, -.3, .19, .19, .04, 10)
    if not p.far:
        # Stacked bound court folios leaning beside the sealed chest
        for i, (y, ry, ink) in enumerate(((0, -.12, '#3a2d2b'), (.09, .06, '#5c2428'), (.18, -.22, '#423836'))):
            p.box('wood', ink, -.52, .74 + y, .14, .36, .08, .28, bevel=.01, ry=ry)
            p.box('stone', PAL, -.52, .75 + y, .14, .33, .06, .25, bevel=0, ry=ry)
    p.tube('cloth', WIN, [(.8, .55, -.42), (.95, .2, -.6), (.7, .02, -.75), (.35, .02, -.7)], .015, 4, smooth=3)


@K11.piece(('round', .5, 5.6))
def post(p):
    standard(p, BLA, '#8a2a30', '#5c5a5e', ASD, lambda p, h: (p.ball('stone', VOI, 0, h + .2, 0, .17, 12, gloss=.2), p.ring('metal', '#6c6a70', 0, h + .2, 0, .25, .025, 20, 5, rx=PI / 2)), drop=2.5, point=.7)


# ---------------------------------------------------------------- 12 Sanguine Covenant
K12 = Kit('oath-12')
RED, RED2, SAN, SAB, GOL, BLO, BLH, LAC = '#8a3e32', '#66291f', '#b08263', '#87604a', '#b98d48', '#c4101e', '#ff4a48', '#5c1512'


def tassel(p, x, y, z, l=.7, ink='#a01c24'):
    p.tube('cloth', GOL, [(x, y, z), (x, y - l * .35, z)], .014, 4); p.ball('metal', GOL, x, y - l * .38, z, .05, 7, rows=4); p.lathe('cloth', ink, x, y - l, z, [(.075, 0), (.06, l * .3), (.03, l * .58)], 7)


@K12.piece(('round', 2.35, 6.4))
def hero(p):
    """The Covenant bowl. Every name in the city is in it."""
    plinth(p, RED2, 4.7, .75, 3, GOL, 8); p.lathe('stone', RED, 0, .75, 0, [(1.1, 0), (.85, .2), (.6, .7), (.72, 1.1), (1.3, 1.45)], 16)
    p.lathe('metal', LAC, 0, 2.1, 0, [(1.0, 0), (1.75, .35), (2.05, .85), (2.12, 1.0), (1.96, 1.02), (1.6, .75)], 28, gloss=1.2); p.lathe('metal', GOL, 0, 2.98, 0, [(2.08, 0), (2.2, .06), (2.2, .16), (2.0, .2)], 28); p.lathe('glow', '#8e0c16', 0, 2.92, 0, [(1.95, 0), (0, .03)], 24)
    for x, z, a in ring(8, 1.0):
        p.tube('metal', GOL, [(x * .7, 1.3, z * .7), (x * 1.35, 1.75, z * 1.35), (x * 1.95, 2.35, z * 1.95), (x * 2.17, 3.05, z * 2.17)], .07, 6, smooth=3); p.ball('metal', GOL, x * 2.2, 3.28, z * 2.2, .11, 8); tassel(p, x * 2.24, 2.95, z * 2.24, 1.0)
    for i in range(17): a = i * 2.4; r = .25 * math.sqrt(i); p.crystal('glow', (BLO, '#e01c2c', BLH)[i % 3], math.sin(a) * r, 2.8, math.cos(a) * r, .3 - .012 * i, 3.4 - .17 * i, 6, .05 * i * .7, a, i)


@K12.piece(('round', 1.4, 3.6))
def relic(p):
    """A vow that was broken, and set hard."""
    p.rock('stone', RED2, 0, -.1, 0, 2.8, .7, 2.6, 7, flat_top=True); rnd = random.Random(9)
    for i in range(20): a = i * 2.4; r = .19 * math.sqrt(i); p.crystal('glow', (BLO, '#8e0c18', BLH, '#d41826')[i % 4], math.sin(a) * r, .2, math.cos(a) * r, .24 - .006 * i, 3.4 * (1 - .03 * i) * rnd.uniform(.65, 1.05), 5, .09 * math.sqrt(i) * 1.4, a, i)
    for x, z, a in ring(3, 1.05, .5): p.tube('metal', GOL, [(x, .25, z), (x * 1.05, .9, z * 1.05), (x * .75, 1.5, z * .75)], .05, 6, smooth=3)
    p.ring('metal', GOL, 0, 1.3, 0, .92, .045, 26, 5, rx=.12)


@K12.piece(('round', .42, 3.1))
def lamp(p):
    plinth(p, RED2, .8, .28, 2, GOL, 8); p.lathe('metal', LAC, 0, .3, 0, [(.18, 0), (.08, .15), (.13, .55), (.07, .7), (.07, 1.35), (.2, 1.55)], 10); p.ring('metal', GOL, 0, .86, 0, .13, .03, 10, 5)
    p.lathe('glow', BLH, 0, 1.92, 0, [(.13, 0), (.21, .2), (.19, .5), (.1, .72)], 8); p.lathe('metal', GOL, 0, 1.86, 0, [(.2, 0), (.26, .05), (.22, .1)], 12)
    for x, z, a in ring(4, .25): p.box('metal', GOL, x, 1.9, z, .035, .76, .035, bevel=0)
    p.lathe('metal', LAC, 0, 2.62, 0, [(.33, 0), (.3, .06), (.1, .2), (.05, .36), (0, .52)], 12)
    for x, z, a in ring(4, .32, PI / 4): tassel(p, x, 2.63, z, .42)


@K12.piece(('box', 2.4, .6, .8))
def seat(p):
    for s in (-1, 1):
        p.box('stone', RED, s * .88, 0, 0, .4, .4, .66, bevel=.05)
        p.box('metal', GOL, s * .88, .18, 0, .43, .05, .69, bevel=.01)
    p.box('wood', LAC, 0, .4, 0, 2.4, .11, .76, bevel=.035); p.box('metal', GOL, 0, .43, 0, 2.43, .03, .79, bevel=0); p.box('cloth', '#8c1a22', 0, .5, 0, 1.95, .1, .62, bevel=.045)
    for s in (-1, 1):
        # Lacquer scroll bolster ends with gilded caps
        p.cyl('wood', LAC, s * 1.18, .55, -.37, .095, .095, .74, 10, rx=PI / 2, gloss=1.1)
        if not p.far:
            for z in (-.38, .38): p.cyl('metal', GOL, s * 1.18, .55, z, .072, .072, .025, 10, rx=PI / 2)
            p.tube('wood', LAC, [(s * 1.06, .48, -.37), (s * 1.24, .52, -.37), (s * 1.22, .63, -.37)], .028, 5, smooth=2)
            p.tube('wood', LAC, [(s * 1.06, .48, .37), (s * 1.24, .52, .37), (s * 1.22, .63, .37)], .028, 5, smooth=2)
        tassel(p, s * 1.1, .46, -.41, .34)


@K12.piece(('box', 3.4, 3.4, 1.0))
def rack(p):
    """Bell frame with upturned eaves rafters, suspension cannon, and suspended striker beam."""
    p.box('stone', RED2, 0, 0, 0, 3.4, .28, 1.0, bevel=.05)
    for s in (-1, 1): p.box('stone', RED, s * 1.35, .28, 0, .46, 2.35, .6, bevel=.05, taper=.85); p.box('metal', GOL, s * 1.35, 2.58, 0, .56, .1, .68); p.box('metal', GOL, s * 1.35, .7, 0, .5, .06, .64)
    p.box('wood', LAC, 0, 2.7, 0, 3.7, .2, .4, bevel=.04)
    p.plate('wood', LAC, [(-1.95, .04), (-1.75, -.12), (1.75, -.12), (1.95, .04), (1.5, .14), (0, .44), (-1.5, .14)], 0, 3.0, 0, .54, bevel=.03)
    p.lathe('metal', GOL, 0, 3.42, 0, [(.1, 0), (.05, .12), (0, .3)], 8)
    # Upturned eaves rafters & ridge horns
    if not p.far:
        for s in (-1, 1):
            p.tube('wood', LAC, [(s * 1.48, 3.04, 0), (s * 1.88, 3.08, 0), (s * 2.12, 3.24, 0)], .055, 6, smooth=2)
            p.ball('metal', GOL, s * 2.14, 3.26, 0, .068, 7, rows=4)
        for i in range(9):
            rx = -1.44 + i * .36
            p.box('wood', RED2, rx, 2.86, 0, .06, .07, .66, bevel=0)
    # Bell body + ornate gilded suspension cannon crown
    p.lathe('metal', GOL, 0, 1.4, 0, [(.52, 0), (.46, .1), (.4, .6), (.26, .85), (0, .92)], 18); p.ring('metal', '#8a6630', 0, 1.62, 0, .455, .03, 22, 4)
    p.tube('metal', LAC, [(0, 2.3, 0), (0, 2.72, 0)], .05, 6); p.ball('metal', LAC, 0, 1.36, 0, .13, 8)
    if not p.far:
        for s in (-1, 1):
            p.tube('metal', GOL, [(s * .16, 2.24, 0), (s * .22, 2.48, 0), (s * .08, 2.66, 0)], .036, 5, smooth=2)
        p.ring('metal', GOL, 0, 2.48, 0, .14, .03, 14, 5, rx=PI / 2)
        # Suspended lacquer striker beam hung beside the bell
        p.cyl('wood', LAC, -.58, 1.66, .48, .085, .085, 1.16, 10, rz=-PI / 2, gloss=1.0)
        for s in (-1, 1):
            p.cyl('metal', GOL, s * .58, 1.66, .48, .092, .092, .08, 10, rz=-PI / 2)
            p.tube('cloth', GOL, [(s * .38, 1.72, .48), (s * .42, 2.74, .22)], .014, 4)
    for x in (-.95, -.72, .72, .95): tassel(p, x, 2.7, -.05, 1.35 if abs(x) < .8 else 1.0)


@K12.piece(('round', .8, 1.4))
def urn(p):
    for x, z, s, ink in ((-.3, .08, 1., LAC), (.45, -.1, .75, RED), (.1, .55, .62, SAB)):
        with p.push(x, 0, z, s=s):
            p.lathe('metal' if ink == LAC else 'stone', ink, 0, 0, 0, [(.2, 0), (.24, .08), (.42, .5), (.4, .85), (.2, 1.05), (.16, 1.2), (.24, 1.28), (.1, 1.3), (0, 1.5)], 12, gloss=.8); p.ring('metal', GOL, 0, .55, 0, .43, .025, 18, 4); tassel(p, 0, .95, -.42, .4)


@K12.piece(('round', .5, 5.8))
def post(p):
    def top(p, h): p.crystal('glow', BLH, 0, h + .05, 0, .1, .5, 6, 0, 0, 3); p.lathe('metal', GOL, 0, h - .05, 0, [(.08, 0), (.16, .08), (.12, .16)], 8); tassel(p, .74, h - .64, -.1, .8); tassel(p, -.74, h - .64, -.1, .8)
    standard(p, LAC, '#6a1016', '#c8a060', RED2, top)


# ---------------------------------------------------------------- 13 The Folded Theatre
K13 = Kit('oath-13')
CRE, CRD, NAV, NAL, GOL, ROS, MIR, LAV = '#d4c8b4', '#a99d8a', '#2a3757', '#46598a', '#b98f45', '#a8475a', '#8d9ab4', '#cf9cff'


def fold(p, x, z, w, h, ry, k, slope=.35):
    """One leaf of a folding screen: a mirror or painted panel in a gold frame, its head cut on the slant."""
    with p.push(x, 0, z, ry=ry):
        a, b = (h, h - slope) if k % 2 else (h - slope, h)
        p.plate('metal' if k % 3 == 1 else 'wood', (MIR, NAV, CRE)[(k * 2 + 1) % 3] if k % 3 != 1 else MIR, [(-w / 2, 0), (w / 2, 0), (w / 2, b), (-w / 2, a)], 0, .1, 0, .07, bevel=.015, gloss=.55)
        for s, t in ((-1, a), (1, b)): p.box('metal', GOL, s * w / 2, .04, 0, .07, t + .1, .12, bevel=.012)
        p.beam('metal', GOL, (-w / 2, a + .1, 0), (w / 2, b + .1, 0), .09, .12, bevel=.012); p.box('metal', GOL, 0, .04, 0, w, .09, .12, bevel=.012)
        if k % 3 == 0:   # a folded star, inlaid
            for i in range(4): p.plate('metal', GOL if i % 2 else ROS, [(0, 0), (.2 * w, .12 * h), (0, .3 * h)], 0, h * .48, -.045, .02, bevel=0, rz=i * PI / 2)
        if k % 3 == 2: p.plate('wood', NAL, [(-w * .4, .3), (w * .4, .3), (0, h * .55)], 0, .1, -.045, .02, bevel=0); p.plate('wood', ROS, [(-w * .4, h * .85), (0, h * .55), (w * .4, h * .8)], 0, 0, -.045, .02, bevel=0)


@K13.piece(('round', 2.6, 6.6))
def hero(p):
    """The seventh act: a folding stage with footlights, gilded ring-tie arches, and origami chandelier."""
    plinth(p, CRD, 5.3, .5, 2, GOL, 12); n = 8
    # Perimeter brass footlights around the stepped circular stage apron
    for i, (x, z, a) in enumerate(ring(12, 2.48, PI / 12)):
        if p.far and i % 2: continue
        with p.push(x, .48, z, ry=a):
            p.box('metal', GOL, 0, 0, 0, .26, .16, .18, bevel=.02, rx=-.25)
            p.ball('glow', '#ffe4b8', 0, .09, -.06, .06, 6, rows=3)
    with p.push(0, .45, 0):
        for k in range(n):
            a = -.35 + k * TAU / n * .93; r = 1.95 - .1 * k; b = a + (.52 if k % 2 else -.52); fold(p, math.sin(a) * r, math.cos(a) * r, 1.32 - .035 * k, 3.3 + .36 * k, b, k)
        for i in range(3): p.lathe('stone', NAV if i % 2 else CRE, 0, .12 * i, 0, [(.75 - .12 * i, 0), (.75 - .12 * i, .12)], 8, flat=True)
        n2 = 12
        for i in range(n2): a = i * TAU / n2; p.crystal('glow' if i % 3 == 0 else 'metal', LAV if i % 3 == 0 else MIR, math.sin(a) * .1, 1.5 + .22 * math.cos(i * 2.1), math.cos(a) * .1, .12, .75, 4, .6 + 1.7 * (i % 4) / 3, a, i, bevel=0)
        p.cyl('metal', GOL, 0, .36, 0, .05, .03, 1.2, 6)
        # Upper gilded ring-tie arches uniting the folding screens
        p.ring('metal', GOL, 0, 5.15, 0, 1.62, .055, 32, 5)
        for x, z, a in ring(4, 1.62, .2):
            p.tube('metal', GOL, [(x, 5.15, z), (x * .58, 5.88, z * .58), (0, 6.08, 0)], .042, 5, smooth=2)
        p.lathe('metal', GOL, 0, 6.06, 0, [(.14, 0), (.07, .18), (0, .42)], 8)
        # Suspended multi-tiered origami mask/chandelier descending from the crown
        p.cyl('metal', GOL, 0, 3.55, 0, .025, .025, 2.5, 6)
        for y, R, m, ink in ((4.72, .82, 8, MIR), (4.12, .56, 6, ROS), (3.58, .32, 6, LAV)):
            p.ring('metal', GOL, 0, y, 0, R, .025, 20, 4)
            if not p.far:
                for j, (qx, qz, qa) in enumerate(ring(m, R)):
                    p.plate('glow' if ink == LAV or j % 2 else 'metal', LAV if ink == LAV else (GOL if j % 2 else ink), [(-.09, 0), (.09, 0), (0, -.34)], qx, y, qz, .02, bevel=0, ry=qa)


@K13.piece(('round', 1.35, 3.2))
def relic(p):
    """Three figures of the company, jointed, waiting for a hand."""
    plinth(p, NAV, 2.7, .5, 2, GOL, 8)
    def figure(x, z, ry, pose, ink):
        with p.push(x, .52, z, ry=ry):
            J = lambda *q: p.ball('metal', GOL, *q, .055, 7, rows=4)
            hip, chest, neck = (0, 1.08, 0), (pose * .06, 1.5, 0), (pose * .09, 1.72, 0)
            p.lathe('wood', ink, 0, 1.02, 0, [(.08, 0), (.15, .08), (.1, .2)], 8, gloss=.6); p.lathe('wood', ink, pose * .05, 1.24, 0, [(.09, 0), (.17, .26), (.17, .36), (.06, .47)], 8, gloss=.6); p.ball('wood', CRE, pose * .1, 1.92, 0, .13, 10, sy=1.25, gloss=.6)
            for s, kx, kz, fx, fz in ((-1, -.12, -.12, -.16, .1), (1, .3 * abs(pose) + .1, -.3 * abs(pose), .28 * abs(pose) + .12, .25 * abs(pose))):
                a, b, c = (s * .08, 1.06, 0), (kx, .56, kz), (fx, .06, fz); p.tube('wood', ink, [a, b], lambda t: .075 - .02 * t, 7, gloss=.6); p.tube('wood', CRE, [b, c], lambda t: .058 - .02 * t, 7, gloss=.6); J(*b); p.box('wood', NAV, c[0], 0, c[2] - .06, .09, .07, .24, bevel=.02)
            for s, e, h in ((-1, (-.45, 1.75 + .1 * pose, -.05), (-.62, 2.2 * .98, -.12)), (1, (.42, 1.4, -.12), (.68, 1.52 - .15 * pose, -.35))):
                a = (s * .17 + pose * .05, 1.62, 0); p.tube('wood', ink, [a, e], .042, 6, gloss=.6); p.tube('wood', CRE, [e, h], lambda t: .038 - .012 * t, 6, gloss=.6); J(*a); J(*e); p.ball('wood', CRE, *h, .045, 6, rows=4)
            p.sheet('cloth', NAV if ink != NAL else ROS, [[(math.sin(q) * r, y, math.cos(q) * r) for q in (PI * (-.62 + 1.24 * i / 6) for i in range(7))] for r, y in ((.12, 1.18), (.22, .95), (.36, .62))], soft=True)
    figure(-.02, -.5, .1, 1., CRD); figure(-.62, .35, .9, -.8, NAL); figure(.62, .35, -.9, .7, ROS)


@K13.piece(('round', .42, 3.0))
def lamp(p):
    """Theatrical sconce lamp with gilded scroll brackets, faceted brass cage ribs, and spire finial."""
    plinth(p, NAV, .8, .28, 2, GOL, 8)
    p.box('metal', GOL, 0, .3, 0, .12, 1.4, .12, bevel=.03, ry=PI / 4)
    # Turned capital collar and theatrical sconce scroll brackets
    p.lathe('metal', GOL, 0, 1.62, 0, [(.11, 0), (.18, .08), (.28, .18), (.24, .24)], 6, flat=True)
    if not p.far:
        p.lathe('metal', GOL, 0, .3, 0, [(.22, 0), (.18, .08), (.11, .16)], 6, flat=True)
        for x, z, a in ring(3, 1., .35):
            p.tube('metal', GOL, [(x * .08, 1.28, z * .08), (x * .24, 1.42, z * .24), (x * .26, 1.62, z * .26), (x * .20, 1.76, z * .20)], .018, 4, smooth=2)
        for x, z, a in ring(6, 1.):
            p.tube('metal', GOL, [(x * .22, 1.84, z * .22), (x * .28, 2.24, z * .28), (x * .18, 2.66, z * .18), (0, 2.86, 0)], .015, 4)
    p.lathe('glow', '#f0dcff', 0, 1.9, 0, [(0, 0), (.24, .32), (.14, .72), (0, .92)], 6, flat=True); p.lathe('glow', LAV, 0, 1.94, 0, [(0, 0), (.21, .4), (0, .8)], 5, flat=True)
    for x, z, a in ring(3, .3): p.plate('metal', MIR, [(-.12, 0), (.12, 0), (.16, .7), (-.04, .95)], x, 1.82, z, .025, bevel=0, ry=a + .35, gloss=.5)
    # Gilded diamond finial crowning the lantern
    p.lathe('metal', GOL, 0, 2.82, 0, [(.05, 0), (.11, .1), (.04, .22), (0, .38)], 6, flat=True)


@K13.piece(('box', 2.4, 1.25, .85))
def seat(p):
    """Theatre banquette with scrolled gilded armrests and scalloped medallion apron."""
    for s in (-1, 1):
        p.plate('wood', NAV, [(-.32, 0), (.32, 0), (.24, .42), (-.24, .42)], s * .92, 0, 0, .1, ry=PI / 2, gloss=.6)
        # Scrolled gilded armrests tying seat edge into the folding backrest
        p.tube('metal', GOL, [(s * 1.12, .48, -.32), (s * 1.16, .66, -.28), (s * 1.14, .74, .02), (s * 1.1, .76, .30)], .034, 5, smooth=2)
        if not p.far:
            p.ball('metal', GOL, s * 1.12, .64, -.30, .048, 6, rows=3)
            p.tube('metal', GOL, [(s * 1.12, .46, -.12), (s * 1.14, .68, -.08)], .02, 4)
    p.box('wood', NAL, 0, .4, 0, 2.4, .1, .74, bevel=.03, gloss=.6); p.box('cloth', ROS, 0, .49, -.04, 2.1, .1, .56, bevel=.045)
    # Scalloped theatre apron with brass medallions under the front seat rail
    if not p.far:
        for i in range(5):
            ax = -.84 + i * .42
            p.plate('wood', NAV, [(-.2, .12), (.2, .12), (.16, 0), (0, -.06), (-.16, 0)], ax, .28, -.37, .035, bevel=0)
            p.ball('metal', GOL, ax, .33, -.395, .042, 7, rows=3)
    for i in range(8): p.plate('wood', CRE if i % 2 else NAV, [(-.15, 0), (.15, 0), (.15, .62 + .1 * math.sin((i + 1) / 9 * PI)), (-.15, .62 + .1 * math.sin(i / 9 * PI))], -.98 + i * .28, .5, .3, .03, bevel=0, ry=.42 if i % 2 else -.42, gloss=.6)
    p.box('metal', GOL, 0, .5, .3, 2.3, .04, .05, bevel=0)


@K13.piece(('box', 3.4, 3.0, 1.0))
def rack(p):
    """Flats from the last production, braced with rear A-frames, hinges, pediment, and footlights."""
    for k in range(4): fold(p, -1.22 + k * .82, 0, .86, 2.3 + .28 * (k in (1, 2)), .42 if k % 2 else -.42, k + 1, .25)
    p.box('wood', CRD, 0, 0, 0, 3.4, .06, 1.0, bevel=.02)
    # Proscenium crown pediment above the tall centre flats
    p.plate('metal', GOL, [(-.82, 0), (.82, 0), (.56, .24), (0, .46), (-.56, .24)], 0, 2.66, -.12, .06, bevel=.012)
    p.ball('glow', LAV, 0, 2.86, -.16, .085, 8, rows=4)
    # Front footlight trough with glowing stage lamps
    p.box('metal', GOL, 0, .06, -.44, 2.5, .1, .16, bevel=.015)
    for i in range(5):
        p.ball('glow', '#ffe4b8', -.92 + i * .46, .16, -.41, .055, 6, rows=3)
    if not p.far:
        # Brass knuckle hinges on the 3 vertical fold seams
        for hx, hz in ((-.81, .17), (0, -.17), (.81, .17)):
            for hy in (.55, 1.35, 2.1):
                p.cyl('metal', GOL, hx, hy, hz, .032, .032, .16, 6)
        # Rear A-frame stage braces anchored to weighted counterblocks
        for sx in (-1.05, 0, 1.05):
            p.beam('wood', NAV, (sx, 1.85, .18), (sx, .08, .72), .07, .07, bevel=.01)
            p.box('metal', GOL, sx, .06, .72, .26, .16, .24, bevel=.02)


@K13.piece(('round', .8, 1.5))
def urn(p):
    """Properties: a paper star cradled on a gilded tripod over an open brass-strapped prop trunk."""
    with p.push(0, 0, 0, ry=.2):
        p.box('wood', NAV, 0, 0, 0, 1.0, .5, .8, bevel=.04, gloss=.6)
        p.box('metal', GOL, 0, .46, 0, 1.04, .05, .84, bevel=.01)
        # Open hinged trunk lid tilted behind the star
        with p.push(0, .5, .4, rx=1.18):
            p.box('wood', NAV, 0, 0, -.4, 1.0, .1, .8, bevel=.025, gloss=.6)
            p.box('metal', GOL, 0, .02, -.4, 1.04, .05, .84, bevel=.01)
        if not p.far:
            # Brass corner straps, front clasp, and rear knuckle hinges
            for sx in (-1, 1):
                for sz in (-1, 1):
                    p.box('metal', GOL, sx * .49, .02, sz * .39, .1, .46, .1, bevel=.008)
                p.cyl('metal', GOL, sx * .32, .48, .41, .028, .028, .12, 6, rz=PI / 2)
            p.box('metal', GOL, 0, .32, -.42, .12, .18, .035, bevel=.006)
            # Gilded tripod wire cradle supporting the origami star
            p.lathe('metal', GOL, 0, .5, 0, [(.18, 0), (.12, .06), (.07, .16)], 8)
            for x, z, a in ring(3, 1.):
                p.tube('metal', GOL, [(x * .06, .62, z * .06), (x * .28, .72, z * .28), (x * .34, .92, z * .34)], .018, 4, smooth=2)
    g = (1 + 5 ** .5) / 2
    import itertools
    with p.push(0, .98, 0, rx=.3, ry=.5, s=.29):
        P = [(0, a, b * g) for a in (-1, 1) for b in (-1, 1)] + [(a, b * g, 0) for a in (-1, 1) for b in (-1, 1)] + [(b * g, 0, a) for a in (-1, 1) for b in (-1, 1)]
        D = lambda a, b: sum((q - r) ** 2 for q, r in zip(a, b)); k = 0
        for a, b, c in itertools.combinations(range(12), 3):
            if D(P[a], P[b]) < 4.1 and D(P[b], P[c]) < 4.1 and D(P[a], P[c]) < 4.1:
                m = tuple(sum(P[i][j] for i in (a, b, c)) / 3 * 1.42 for j in range(3)); ink = (CRE, NAV, MIR, ROS, GOL)[k % 5]; k += 1
                p._mesh([P[a], P[b], P[c], m], [(0, 1, 3), (1, 2, 3), (2, 0, 3), (0, 2, 1)], 'metal' if ink in (MIR, GOL) else 'wood', ink, gloss=.55)


@K13.piece(('round', .5, 6))
def post(p):
    def top(p, h):
        for i in range(5): p.plate('metal' if i % 2 else 'wood', GOL if i % 2 else NAV, [(-.05, 0), (.05, 0), (.13, .5), (-.02, .56)], 0, h, 0, .025, bevel=0, rz=(i - 2) * .42, gloss=.6)
    standard(p, GOL, '#b84a5a', '#c8a050', NAV, top)


# ---------------------------------------------------------------- 14 Escapement Road
K14 = Kit('oath-14')
SLA, SLD, BRA, BRD, SND, CLK, INK = '#616875', '#3f444e', '#b8904a', '#7a5a2c', '#ffc46a', '#e6dcc4', '#26282e'


def gear(p, x, y, z, R, th, teeth, ink=BRA, rx=PI / 2, ry=0., phase=0., spokes=5, hub=.18):
    with p.push(x, y, z, ry, rx):
        m = teeth if not p.far else teeth // 2 * 2
        for q, w, a in ring(m, R, phase): p.box('metal', ink, q, -th / 2, w, TAU * R / m * .5, th, R * .16, bevel=0, ry=a)
        p.ring('metal', ink, 0, 0, 0, R * .9, R * .085, 32, 4); p.cyl('metal', ink, 0, -th * .6, 0, R * hub, R * hub, th * 1.2, 12, bevel=.02)
        for q, w, a in ring(spokes, R * .5, phase): p.box('metal', ink, q, -th * .3, w, R * .1, th * .6, R * .8, bevel=0, ry=a)


@K14.piece(('round', 2.45, 8.4))
def hero(p):
    """The town glass: an hour of real sand turning in its cage."""
    plinth(p, SLD, 4.9, .8, 3, BRA, 8); p.lathe('stone', SLA, 0, .8, 0, [(1.7, 0), (1.75, .1), (1.6, .3), (1.6, .7)], 8, flat=True); p.lathe('metal', BRA, 0, 1.45, 0, [(1.72, 0), (1.8, .06), (1.8, .22), (1.6, .3)], 24)
    glass = [(.5, 0), (1.05, .25), (1.18, .8), (.95, 1.45), (.4, 2.0), (.12, 2.25), (.12, 2.35), (.4, 2.6), (.95, 3.15), (1.18, 3.8), (1.05, 4.35), (.5, 4.6)]
    for x, z, a in ring(12, 1.): p.tube('metal', '#8a8f9a', [(x * r, 1.75 + y, z * r) for r, y in glass], .022, 4, gloss=.5)
    p.lathe('glow', SND, 0, 1.8, 0, [(.95, 0), (1.1, .5), (.6, 1.0), (0, 1.35)], 14); p.lathe('glow', SND, 0, 4.45, 0, [(.1, 0), (.75, .55), (1.05, 1.0), (.5, .95), (0, .8)], 14); p.cyl('glow', '#ffe0a8', 0, 3.0, 0, .03, .03, 1.5, 5)
    for y in (4.05,): p.ring('metal', BRA, 0, y, 0, .24, .07, 16, 6)
    p.lathe('metal', BRA, 0, 6.35, 0, [(1.6, 0), (1.8, .08), (1.8, .24), (1.72, .3)], 24); p.lathe('stone', SLA, 0, 6.62, 0, [(1.55, 0), (1.5, .35), (.9, .65), (.55, .7)], 8, flat=True); p.lathe('metal', BRA, 0, 7.3, 0, [(.42, 0), (.3, .2), (.1, .5), (.14, .62), (0, 1.0)], 10)
    for x, z, a in ring(6, 1.55, .26):
        p.lathe('stone', SLA, x, 1.7, z, [(.17, 0), (.12, .15), (.1, 2.2), (.1, 2.5), (.12, 4.5), (.17, 4.65)], 8); p.ring('metal', BRA, x, 4.05, z, .15, .05, 10, 5)
    gear(p, 0, 1.15, -1.62, .62, .12, 18); gear(p, .92, .95, -1.6, .36, .1, 12, BRD); gear(p, -.86, 1.45, -1.62, .3, .1, 10, BRD, phase=.2)


@K14.piece(('box', 4.0, 3.7, 1.3))
def relic(p):
    """Half of a gate that only opens on the hour."""
    p.box('stone', SLD, 0, 0, 0, 3.6, .5, 1.3, bevel=.06); n = 18 if not p.far else 10
    p.plate('stone', SLA, [(math.cos(a) * 1.7, math.sin(a) * 1.7 + 1.1) for a in (PI * i / n for i in range(n + 1))] + [(-1.7, 0), (1.7, 0)], 0, .5, .12, .5, bevel=.06)
    for r in (1.55, 1.15): p.ring('metal', BRA, 0, 1.6, -.16, r, .045, 30, 5, rx=-PI / 2, start=-PI / 2, arc=PI)
    for i in range(9): a = -PI / 2 + PI * i / 8; p.box('metal', BRA, math.sin(a) * 1.35, 1.6 + math.cos(a) * 1.35 - .09, -.16, .06, .24, .05, rz=-a, bevel=0) if i % 2 else p.ball('metal', BRA, math.sin(a) * 1.35, 1.6 + math.cos(a) * 1.35, -.16, .075, 8)
    gear(p, 0, 1.6, -.22, .78, .13, 20, BRA); gear(p, 1.05, 1.02, -.2, .38, .11, 12, BRD); gear(p, -1.0, .95, -.2, .42, .11, 13, BRD, phase=.1)
    for s in (-1, 1): p.box('stone', SLD, s * 1.75, .5, .1, .5, 2.6, .8, bevel=.06, taper=.85); p.lathe('metal', BRA, s * 1.75, 3.08, .1, [(.22, 0), (.26, .08), (.1, .3), (0, .6)], 10)
    p.box('metal', BRA, 0, 1.62, -.34, .06, 1.1, .03, bevel=0, rz=-.5); p.box('metal', BRA, 0, 1.62, -.36, .07, .75, .03, bevel=0, rz=.9)


@K14.piece(('round', .45, 3.3))
def lamp(p):
    plinth(p, SLD, .85, .3, 2, BRA, 6); p.cyl('metal', INK, 0, .3, 0, .09, .06, 2.0, 8); p.ring('metal', BRA, 0, 1.2, 0, .12, .035, 10, 5); gear(p, 0, 2.62, .05, .4, .07, 14, BRA, spokes=0)
    p.lathe('glow', SND, 0, 2.62, -.05, [(.28, 0), (.25, .08), (0, .11)], 14, rx=-PI / 2); p.box('metal', INK, 0, 2.62, -.17, .03, .22, .015, bevel=0); p.box('metal', INK, 0, 2.62, -.17, .03, .16, .015, bevel=0, rz=-1.9); p.lathe('metal', BRA, 0, 3.05, 0, [(.07, 0), (.03, .12), (0, .32)], 8)


@K14.piece(('box', 2.4, .95, .8))
def seat(p):
    """Escapement bench with meshing brass horological gear armrests."""
    for s in (-1, 1):
        p.box('stone', SLD, s * .85, 0, 0, .34, .4, .62, bevel=.05)
        # Main spoked brass escapement wheel and meshing pinion standing in the YZ side plane
        with p.push(s * 1.12, .56, .04, rz=PI / 2):
            gear(p, 0, 0, 0, .28, .045, 14, BRA, rx=0, spokes=5)
        if not p.far:
            with p.push(s * 1.12, .48, -.26, rz=PI / 2):
                gear(p, 0, 0, 0, .13, .042, 8, BRD, rx=0, phase=.2, spokes=4)
            p.tube('metal', BRA, [(s * 1.12, .58, -.32), (s * 1.12, .84, -.12), (s * 1.12, .86, .28), (s * 1.08, .76, .35)], .028, 5, smooth=2)
            p.ball('metal', BRA, s * 1.12, .56, .04, .055, 7, rows=3)
    for i in range(4): p.box('wood', '#5c4632', 0, .4, -.27 + i * .18, 2.3, .08, .155, bevel=.02)
    for i in range(2): p.box('wood', '#5c4632', 0, .62 + i * .17, .33 + i * .04, 2.2, .13, .05, bevel=.015)


@K14.piece(('box', 3.2, 3.4, 1.1))
def rack(p):
    """Mile markers brought in from the road for recutting."""
    p.box('stone', SLD, 0, 0, 0, 3.2, .22, 1.1, bevel=.05)
    for x, h, w in ((-1.05, 3.0, .72), (0, 2.35, .66), (.98, 1.7, .62)):
        p.box('stone', SLA, x, .22, 0, w, h, w * .8, bevel=.06, taper=.88); p.box('stone', SLA, x, .2 + h, 0, w * .86, .22, w * .7, bevel=.04, taper=.4)
        for y in (.12, h - .25): p.box('metal', BRA, x, .22 + y, 0, w * (1 - .1 * y / h) + .06, .1, w * .8 * (1 - .1 * y / h) + .06, bevel=.015)
        p.ring('metal', BRA, x, h * .62, -w * .4, w * .24, .025, 18, 4, rx=PI / 2)
        for k in range(3): p.box('metal', BRD, x, .55 + k * .16, -w * .395, w * (.5 - .1 * k), .05, .03, bevel=0)
    p.tube('metal', BRA, [(.45, .24, -.7), (.8, .28, -.8), (1.4, .24, -.65)], .04, 5)


@K14.piece(('round', .85, 1.35))
def urn(p):
    """Mainspring drum, and the ribbon it paid out."""
    with p.push(-.12, .6, 0, ry=.4): 
        for z in (-.32, .3): gear(p, 0, 0, z, .6, .07, 18, BRA, spokes=6)
        p.lathe('cloth', CLK, 0, 0, -.28, [(.42, 0), (.42, .55)], 18, rx=PI / 2)
        for s in (-1, 1): p.beam('metal', INK, (s * .5, -.6, -.38), (0, 0, -.38), .06); p.beam('metal', INK, (s * .5, -.6, .36), (0, 0, .36), .06)
    p.sheet('cloth', CLK, [[(-.3, .28, -.42), (.12, .28, -.55)], [(-.2, .05, -.7), (.2, .05, -.8)], [(-.05, .02, -1.0), (.36, .02, -1.02)], [(.2, .1, -1.15), (.5, .1, -1.0)]], th=.015); gear(p, .7, .06, .3, .34, .09, 12, BRD, rx=0)


@K14.piece(('round', .5, 6))
def post(p):
    def top(p, h): gear(p, 0, h + .3, 0, .27, .06, 12, BRA); p.ball('metal', BRA, 0, h + .3, 0, .09, 8)
    standard(p, INK, '#d8ccb0', '#b8904a', SLD, top)


# ---------------------------------------------------------------- 15 Impulse Foundry
K15 = Kit('oath-15')
CON, COD, STE, STD, ORA, HOT, YEL = '#84868a', '#5a5c60', '#6d7178', '#383b41', '#c8601c', '#ff9a3c', '#d8a024'


def bolt(p, x, y, z, r=.05, rx=0., ry=0.): p.lathe('metal', STD, x, y, z, [(r, 0), (r * .85, r * .8)], 6, rx=rx, ry=ry, flat=True)


@K15.piece(('round', 2.8, 5.6))
def hero(p):
    """Unit Zero: the first loader to walk off the line, kept in running order."""
    plinth(p, CON, 5.6, .45, 1, None, 8)
    for x, z, a in ring(8, 2.42, PI / 8): p.box('stone', YEL if round(a * 8 / TAU) % 2 else STD, x, .43, z, 1.4, .04, .22, ry=a, bevel=0)
    for x, z, a in ring(4, 1., PI / 4):
        with p.push(0, .45, 0, ry=a):
            p.lathe('metal', STD, 0, 0, 2.0, [(.46, 0), (.5, .08), (.32, .28), (.2, .34)], 8, flat=True); p.ball('metal', STE, 0, .42, 2.0, .2, 10)
            p.box('metal', STE, 0, .4, 2.0, .36, 1.75, .42, bevel=.07, rx=.22, top=(1.25, 1.2)); p.box('metal', ORA, 0, 1.0, 2.0 + .06, .44, .85, .28, bevel=.06, rx=.22, top=(.9, 1))
            p.tube('metal', STD, [(.24, .7, 1.95), (.24, 1.9, 2.1)], .05, 6); p.tube('metal', STD, [(-.24, .7, 1.95), (-.24, 1.9, 2.1)], .05, 6)
            if not p.far:
                # Hydraulic piston collars and draped actuator cables along each leg
                for sx in (-.24, .24):
                    p.cyl('metal', ORA, sx, 1.15, 2.02, .078, .078, .18, 8, rx=.12)
                    p.cyl('metal', '#b0b4bc', sx, 1.33, 2.04, .044, .044, .46, 7, rx=.12)
                p.tube('metal', '#25272b', [(.16, 2.15, 2.26), (.34, 2.42, 1.65), (.28, 2.66, 1.05)], .036, 5, smooth=2)
            p.cyl('metal', STD, -.34, 2.18, 2.36, .3, .3, .68, 12, bevel=.04, rz=-PI / 2); p.beam('metal', STE, (0, 2.2, 2.3), (0, 2.75, .95), .42, .4, bevel=.07); p.beam('metal', ORA, (0, 2.47, 2.12), (0, 2.88, 1.2), .3, .3, bevel=.05)
            p.cyl('metal', STD, -.36, 2.72, .95, .28, .28, .72, 12, bevel=.04, rz=-PI / 2); bolt(p, .3, 2.18, 2.36, .1)
    p.lathe('metal', STE, 0, 2.15, 0, [(.55, 0), (1.05, .2), (1.15, .6), (1.15, .85), (.95, 1.1)], 8, flat=True); p.lathe('metal', ORA, 0, 3.2, 0, [(.98, 0), (1.12, .1), (1.0, .75), (.55, 1.05), (0, 1.12)], 8, flat=True, bevel=.04); p.lathe('metal', STD, 0, 1.75, 0, [(.3, 0), (.42, .15), (.42, .42)], 10); p.lathe('glow', HOT, 0, 1.72, 0, [(.24, 0), (0, .01)], 10)
    # Armored visor lens frame with protective brow hood & side sensor pods
    with p.push(0, 3.25, -.98):
        p.box('metal', STD, 0, 0, 0, 1.0, .52, .35, bevel=.06)
        p.box('glow', HOT, 0, .16, -.17, .74, .16, .04, bevel=.01)
        if not p.far:
            p.box('metal', STE, 0, .34, -.21, .92, .07, .18, bevel=.015, rx=.15)
            p.box('metal', STE, 0, .10, -.19, .88, .05, .1, bevel=.01)
            for s in (-1, 1):
                p.box('metal', STE, s * .42, .14, -.19, .08, .22, .1, bevel=.01)
                p.cyl('metal', STD, s * .52, .22, -.08, .09, .09, .18, 8, rx=PI / 2)
        [p.ball('glow', '#ffe0a8', s * .3, .4, -.17, .05, 6, rows=4) for s in (-1, 1)]
    # Louvered radiator vents on flanks and rear of the chassis
    if not p.far:
        for ry in (PI / 2, -PI / 2, PI):
            with p.push(0, 3.36, 0, ry=ry):
                p.box('metal', STD, 0, 0, -1.04, .66, .52, .12, bevel=.02)
                for k in range(4):
                    p.box('metal', STE, 0, .06 + k * .11, -1.11, .56, .045, .07, bevel=0, rx=.35)
    for s in (-1, 1): p.lathe('metal', STD, s * .62, 3.95, .45, [(.16, 0), (.16, .7), (.2, .75), (.2, .85), (.12, .82)], 10); p.tube('metal', STD, [(s * .6, 3.1, .9), (s * .95, 3.6, .9), (s * .8, 4.1, .55)], .07, 6, smooth=3)
    p.tube('metal', STE, [(.35, 4.2, 0), (.38, 5.3, .05)], .025, 5); p.ball('glow', '#ff5030', .38, 5.35, .05, .06, 6, rows=4)
    for x, z, a in ring(8, 1.17, PI / 8): bolt(p, x, 2.9, z, .06, PI / 2, a)


@K15.piece(('box', 1.7, 3.0, 2.9))
def relic(p):
    """Courier wheel on its service stand."""
    p.box('stone', CON, 0, 0, 0, 1.9, .3, 3.0, bevel=.06); p.box('stone', YEL, 0, .29, -1.3, 1.7, .03, .18, bevel=0); p.box('stone', YEL, 0, .29, 1.3, 1.7, .03, .18, bevel=0)
    p.lathe('metal', STD, -.32, 1.62, 0, [(1.05, 0), (1.28, .08), (1.28, .56), (1.05, .64)], 26, rz=-PI / 2); n = 26 if not p.far else 13
    for i in range(n): a = i * TAU / n; p.box('metal', '#2a2c30', 0, 1.62 + math.cos(a) * 1.29 - .06, math.sin(a) * 1.29, .62, .12, .15, rx=a, bevel=.015)
    for s in (-1, 1): p.ring('metal', ORA, s * .33, 1.62, 0, .92, .07, 28, 6, rz=PI / 2); p.ring('glow', HOT, s * .34, 1.62, 0, .7, .028, 26, 5, rz=PI / 2); p.lathe('metal', STE, s * .3, 1.62, 0, [(.5, 0), (.42, .1), (.16, .22)], 12, rz=-s * PI / 2); p.beam('metal', STE, (s * .75, .3, .9), (s * .55, 1.62, 0), .14, bevel=.03); p.beam('metal', STE, (s * .75, .3, -.9), (s * .55, 1.62, 0), .14, bevel=.03)
    p.box('metal', ORA, 0, 2.85, .1, .5, .22, 1.0, bevel=.07, rx=.08); p.tube('metal', STE, [(.18, 2.95, .5), (.24, 3.7, .7)], .02, 5)


@K15.piece(('round', .5, 3.9))
def lamp(p):
    """Foundry stanchion lamp with bolted flange base, gusset fins, pressure dial, and caged shade."""
    p.lathe('stone', CON, 0, 0, 0, [(.45, 0), (.45, .1), (.32, .26)], 8, flat=True)
    # Bolted steel flange base & 4 welded gusset fins
    p.lathe('metal', STD, 0, .25, 0, [(.3, 0), (.3, .06), (.22, .09)], 8, flat=True)
    if not p.far:
        for x, z, a in ring(4, .24, PI / 4): bolt(p, x, .305, z, .032)
        for x, z, a in ring(4, .16):
            p.box('metal', STE, x, .30, z, .035, .44, .16, bevel=0, ry=a, rx=-.24, taper=.3)
    p.box('metal', STD, 0, .28, 0, .16, 2.9, .16, bevel=.02); p.box('metal', ORA, 0, .9, 0, .2, .35, .2, bevel=.02)
    # Pressure dial gauge mounted on the orange junction box
    if not p.far:
        p.ring('metal', '#b8904a', 0, 1.12, -.12, .085, .016, 12, 4, rx=PI / 2)
        p.lathe('stone', '#e6dcc4', 0, 1.12, -.115, [(.075, 0), (0, .01)], 10, rx=-PI / 2)
        p.box('metal', STD, .02, 1.12, -.13, .016, .055, .012, bevel=0, rz=-.6)
    p.beam('metal', STD, (0, 2.95, 0), (0, 3.35, -.55), .1); p.beam('metal', STE, (0, 2.3, 0), (0, 3.1, -.3), .05)
    # Riveted industrial shade + protective wire cage
    p.box('metal', STD, 0, 3.22, -.62, .62, .16, .36, bevel=.03, rx=.25)
    p.box('glow', '#ffd8a0', 0, 3.19, -.63, .52, .04, .27, bevel=0, rx=.25)
    if not p.far:
        for ox in (-.22, 0, .22):
            p.ball('metal', STE, ox, 3.31, -.79, .022, 5, rows=3)
            p.tube('metal', STE, [(ox, 3.22, -.48), (ox, 3.10, -.64), (ox, 3.16, -.78)], .012, 4)
        p.box('metal', STE, 0, 3.10, -.64, .54, .018, .018, bevel=0)
    p.tube('metal', STD, [(.1, .4, .06), (.13, 1.6, .1), (.08, 2.8, .06)], .02, 4)


@K15.piece(('box', 2.4, .6, .8))
def seat(p):
    """Foundry bench with riveted I-beam legs, floor bolt-plates, ribbed tread deck, and pipe armrests."""
    for s in (-1, 1):
        # Floor anchor bolt-plate + true flanged I-beam legs
        p.box('metal', STD, s * .8, 0, 0, .44, .055, .78, bevel=.012)
        p.box('metal', STD, s * .8, .05, 0, .08, .36, .66, bevel=.01)
        for z in (-.31, .31):
            p.box('metal', STE, s * .8, .05, z, .24, .36, .055, bevel=.008)
        if not p.far:
            for ox in (-.16, .16):
                for oz in (-.31, .31): bolt(p, s * .8 + ox, .055, oz, .026)
            for y in (.15, .29):
                p.ball('metal', ORA, s * .8 - .055, y, -.345, .018, 5, rows=3)
                p.ball('metal', ORA, s * .8 + .055, y, -.345, .018, 5, rows=3)
        # Tubular industrial steel armrests
        p.tube('metal', STD, [(s * 1.1, .46, -.28), (s * 1.1, .67, -.26), (s * 1.1, .67, .26), (s * 1.1, .46, .28)], .032, 6, smooth=1)
    p.box('metal', STE, 0, .4, 0, 2.4, .09, .74, bevel=.025)
    p.box('metal', ORA, -1.05, .492, 0, .2, .02, .7, bevel=0); p.box('metal', ORA, 1.05, .492, 0, .2, .02, .7, bevel=0)
    for i in range(9 if not p.far else 6):
        rx = -.84 + i * (.21 if not p.far else .32)
        p.box('metal', STD, rx, .495, 0, .035, .014, .62, bevel=0)
    p.lathe('metal', ORA, .5, .49, .12, [(.07, 0), (.07, .2), (.05, .24), (0, .25)], 8)


@K15.piece(('box', 3.2, 3.6, 1.4))
def rack(p):
    """Pressure pair, with the relief line somebody has labelled by hand."""
    p.box('stone', CON, 0, 0, 0, 3.2, .3, 1.4, bevel=.05)
    for s in (-1, 1):
        x = s * .8; p.lathe('metal', STE, x, .5, 0, [(.3, 0), (.6, .22), (.6, 2.1), (.3, 2.42), (.12, 2.46)], 18)
        for y in (.95, 1.75, 2.35): p.ring('metal', ORA if y == 1.75 else STD, x, y, 0, .615, .04, 24, 5)
        for q, w, a in ring(4, .52, PI / 4): p.box('metal', STD, x + q, .28, w, .1, .55, .1, bevel=.015, ry=a)
        p.box('glow', HOT, x, 1.15, -.6, .1, .42, .03, bevel=0); p.box('metal', STD, x, 1.1, -.585, .2, .54, .03, bevel=.01)
    p.tube('metal', STD, [(-.8, 2.9, 0), (-.8, 3.35, 0), (0, 3.4, 0), (.8, 3.35, 0), (.8, 2.9, 0)], .1, 8, smooth=4); p.ring('metal', ORA, 0, 3.4, -.22, .22, .03, 16, 5, rx=PI / 2); p.tube('metal', STD, [(0, 3.4, 0), (0, 3.4, -.22)], .04, 6); p.box('stone', YEL, 1.55, .3, -.55, .06, .7, .2, bevel=0)


@K15.piece(('round', .95, 1.3))
def urn(p):
    for x, z, s, ink in ((-.38, 0, 1., ORA), (.42, .2, 1., STE), (.18, -.55, .72, STD)):
        with p.push(x, 0, z, s=s):
            p.lathe('metal', ink, 0, 0, 0, [(.34, 0), (.37, .04), (.37, .3), (.39, .34), (.37, .38), (.37, .68), (.39, .72), (.37, .76), (.37, 1.02), (.34, 1.06), (.32, 1.02)], 16); bolt(p, .15, 1.02, .1, .06)
    p.box('metal', STD, .75, 0, -.35, .42, .34, .42, bevel=.03, ry=.5); p.box('glow', HOT, .72, .2, -.575, .16, .05, .02, bevel=0, ry=.5)


@K15.piece(('round', .5, 5.8))
def post(p):
    def top(p, h): p.box('metal', STD, 0, h, 0, .22, .16, .22, bevel=.02); p.lathe('glow', HOT, 0, h + .16, 0, [(.09, 0), (.09, .16), (0, .22)], 8)
    standard(p, STD, '#c8601c', '#2a2c30', COD, top)


KITS = [K11, K12, K13, K14, K15]
