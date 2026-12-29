"""Repaint a sculpt for its Oath. Every painter gets the sculpt's own colour, its AO/roughness/metal and, per texel, where on
the body it lies, and answers with new colour, new AO/roughness/metal and what glows (which the game drives with the fight)."""
import numpy as np
from scipy import ndimage

hexed = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
lum = lambda c: c @ [.299, .587, .114]


def mix(a, b, t):
    return a + (b - a) * (t[..., None] if np.ndim(t) else t)


def hsv(c):
    hi, lo = c.max(-1), c.min(-1)
    d = np.maximum(hi - lo, 1e-6)
    r, g, b = np.moveaxis(c, -1, 0)
    h = np.where(hi == r, ((g - b) / d) % 6, np.where(hi == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return h, (hi - lo) / np.maximum(hi, 1e-6), hi


def hue(c, at, wide, sat=.25):
    h, s, _ = hsv(c)
    away = np.abs((h - at + 180) % 360 - 180)
    return smooth(wide, wide * .6, away) * smooth(sat * .6, sat, s)


def ramp(x, *stops):
    """Colour by brightness: ((0, '#..'), (.5, '#..'), (1, '#..'))."""
    at, colours = [s[0] for s in stops], np.array([hexed(s[1]) for s in stops])
    return np.stack([np.interp(x, at, colours[:, k]) for k in range(3)], -1)


def noise(p, seed=0):
    """Smooth 3D value noise, 0..1."""
    i = np.floor(p).astype(np.int64)
    f = p - i
    f = f * f * (3 - 2 * f)
    out = 0
    for x in (0, 1):
        for y in (0, 1):
            for z in (0, 1):
                n = (i[..., 0] + x) * 73856093 ^ (i[..., 1] + y) * 19349663 ^ (i[..., 2] + z) * 83492791 ^ seed * 2654435761
                n = (n ^ (n >> 13)) * 1274126177 & 0x7fffffff
                out = out + ((n ^ (n >> 16)) & 0xffff) / 65535 * np.where(x, f[..., 0], 1 - f[..., 0]) * np.where(y, f[..., 1], 1 - f[..., 1]) * np.where(z, f[..., 2], 1 - f[..., 2])
    return out


def fbm(p, seed=0, n=3):
    return sum(noise(p * 2 ** k, seed + k) / 2 ** k for k in range(n)) / sum(1 / 2 ** k for k in range(n))


def cracks(p, scale, wide, seed=1):
    """Branching lines: where two warped noises cross their middle."""
    q = p * scale + 1.4 * np.stack([noise(p * scale * 1.7, seed + s) for s in (5, 6, 7)], -1)
    return np.maximum(smooth(wide, wide * .25, np.abs(noise(q, seed) - .5)), .75 * smooth(wide * .8, wide * .2, np.abs(noise(q * 2.1, seed + 9) - .5)))


def grain(i, seed=0):
    """`noise` at whole points, where only one corner counts."""
    n = i[..., 0] * 73856093 ^ i[..., 1] * 19349663 ^ i[..., 2] * 83492791 ^ seed * 2654435761
    n = (n ^ (n >> 13)) * 1274126177 & 0x7fffffff
    return ((n ^ (n >> 16)) & 0xffff) / 65535


def cells(p, scale, seed=3):
    """Voronoi facets: (distance to the edge, id 0..1)."""
    q = p * scale
    i = np.floor(q).astype(np.int64)
    best, second, who = np.full(q.shape[:-1], 9.), np.full(q.shape[:-1], 9.), np.zeros(q.shape[:-1])
    for x in (-1, 0, 1):
        for y in (-1, 0, 1):
            for z in (-1, 0, 1):
                c = i + [x, y, z]
                spot = c + np.stack([grain(c, seed + k) for k in range(3)], -1)
                d = np.linalg.norm(q - spot, axis=-1)
                closer = d < best
                second = np.where(closer, best, np.minimum(second, d))
                who = np.where(closer, grain(c, seed + 11), who)
                best = np.minimum(best, d)
    return second - best, who


class Surface:
    def __init__(self, colour, orm, where):
        self.c, self.p = colour, where
        self.ao, self.rough, self.metal = np.moveaxis(orm, -1, 0).copy()
        self.glow = np.zeros_like(colour)
        self.bump = None        # extra relief, 0..1

    def light(self, mask, colour, k=1.):
        colour = hexed(colour) if isinstance(colour, str) else colour
        self.glow = np.maximum(self.glow, np.clip(mask * k, 0, 1)[..., None] * colour)

    def set(self, mask, colour=None, rough=None, metal=None):
        if colour is not None:
            self.c = mix(self.c, colour, mask)
        if rough is not None:
            self.rough = self.rough + (rough - self.rough) * mask
        if metal is not None:
            self.metal = self.metal + (metal - self.metal) * mask


def furnace(s):
    c, p, y = s.c, s.p, lum(s.c)
    h, sat, v = hsv(c)
    horn = smooth(.5, .66, y) * smooth(.6, .4, sat)
    wing = hue(c, 24, 26, .3) * smooth(.12, .22, y)
    s.c = mix(ramp(y * 1.5, (0, '#0a0808'), (.35, '#241c19'), (1, '#6a5648')), ramp(y * 1.6, (0, '#1a0806'), (.4, '#6a2010'), (1, '#e0762a')), wing)
    s.set(horn, ramp(y, (0, '#1a120e'), (.6, '#6a5038'), (1, '#d8b888')), .42)
    s.rough = np.clip(s.rough * .82, .25, 1)
    crack = cracks(p, 3.2, .05) * (1 - horn) * (1 - wing) * smooth(.38, .6, fbm(p * 1.7, 4))
    s.set(crack, hexed('#ff7a1e'))
    s.light(crack, '#ff5a14')
    s.light(cracks(p, 2.2, .03, 21) * wing, '#ff4a10', .5)
    s.light(hue(c, 4, 18, .6) * smooth(.3, .5, v), '#ffb040')
    s.set(smooth(.55, .2, fbm(p * 5, 8)) * (1 - horn) * (1 - wing) * .5, hexed('#5e5048') * (.5 + y[..., None]), .95)      # ash


def archivist(s):
    c, p, y = s.c, s.p, lum(s.c)
    h, sat, v = hsv(c)
    lit = hue(c, 188, 26, .22) * smooth(.62, .8, v)
    bone = smooth(.34, .5, y) * hue(c, 42, 30, .1) * (1 - lit)
    dark = hue(c, 15, 22, .16) * smooth(.45, .3, y)
    frost = np.clip(smooth(1.3, -.1, p[..., 1]) * 1.1 - .9 * fbm(p * 5, 2) + .15, 0, 1)
    s.c = ramp(np.clip(y * 1.9, 0, 1), (0, '#081220'), (.35, '#16324e'), (.7, '#3f7294'), (1, '#b4d8ea'))
    s.set(dark, ramp(y * 2, (0, '#141a24'), (.5, '#3c5870'), (1, '#b4d8ec')), .3, .55)
    s.set(bone, ramp(y, (0, '#33485c'), (.5, '#a8c4d4'), (1, '#f4fbff')), .5)
    s.set(frost, hexed('#dcf0fa') * (.72 + .4 * y[..., None]), .5)
    rime = cracks(p, 6, .02, 12) * .55 * smooth(.45, .65, fbm(p * 1.8, 6))
    s.set(rime * (1 - bone), hexed('#eefaff'), .25)
    s.light(lit, '#8fe4ff')
    s.light(cracks(p, 2.4, .016, 31) * smooth(.5, .64, fbm(p * 1.4, 9)) * (1 - bone), '#5cc8ff', .55)


def storm(s):
    c, p, y = s.c, s.p, lum(s.c)
    h, sat, v = hsv(c)
    blue = hue(c, 210, 40, .22)
    red = hue(c, 356, 24, .5)
    patina = smooth(.5, .72, fbm(p * 2.6, 5))
    copper = ramp(np.clip(y * 1.15, 0, 1), (0, '#1c0e08'), (.35, '#6e3a20'), (.7, '#b8703e'), (1, '#f0bc88'))
    copper = mix(copper, ramp(y, (0, '#0e2420'), (.5, '#3c7268'), (1, '#8cc0ac')), patina * .7)
    s.metal = np.maximum(s.metal, .75 * (1 - blue))
    s.c = mix(copper, ramp(np.clip(y * 1.5, 0, 1), (0, '#090b12'), (.45, '#262d3e'), (1, '#77829c')), blue)
    s.set(blue, rough=.42, metal=.7)
    s.rough = np.clip(s.rough + .28 * patina * (1 - blue), .22, .9)
    s.set(red, hexed('#e8dcff'))
    s.light(red, '#c8a8ff')
    bolt = cracks(p, 1.9, .009, 17) * smooth(.45, .6, fbm(p * 1.3, 2))
    s.light(bolt, '#b49cff')
    s.set(bolt, hexed('#e4d8ff'))


def abyss(s):
    c, p, y = s.c, s.p, lum(s.c)
    h, sat, v = hsv(c)
    eye = hue(c, 54, 16, .5) * smooth(.6, .8, v)
    mouth = hue(c, 8, 22, .3)
    belly = smooth(.68, .86, y) * smooth(.22, .1, sat)
    fin = hue(c, 236, 24, .35)
    s.c = ramp(np.clip(y * 1.25, 0, 1), (0, '#02060e'), (.35, '#0a1f33'), (.65, '#1c4a5c'), (1, '#4e8f94'))
    s.set(belly, ramp(y, (0, '#0c161c'), (.7, '#2c4448'), (1, '#75867c')), .38)
    s.set(fin, ramp(y * 2, (0, '#030814'), (.5, '#12365a'), (1, '#3f9cc0')), .3)
    s.set(mouth, ramp(y, (0, '#1a0208'), (.5, '#7a1426'), (1, '#e06a72')), .18)
    s.set(1 - mouth, rough=np.clip(s.rough * .55, .16, .6))                                # wet
    mottle = smooth(.5, .7, fbm(p * 4, 3)) * (1 - belly) * (1 - mouth)
    s.set(mottle * .7, hexed('#040a14'))
    edge, who = cells(p, 9)
    spots = smooth(.3, .5, edge) * (who > .58) * (1 - mouth) * (1 - belly)
    s.light(spots, '#4cd8ff')
    s.set(spots, hexed('#b8f4ff'))
    s.light(smooth(.5, .9, y * 2) * fin * .35, '#2aa8ff')
    rib = smooth(.12, .03, np.abs(((p[..., 1] * 3.4) % 1) - .5)) * belly
    s.light(rib, '#38c4ff', .8)
    s.light(eye, '#ffe070')


def geode(s):
    c, p, y = s.c, s.p, lum(s.c)
    h, sat, v = hsv(c)
    moss = np.clip(hue(c, 105, 40, .3) * 1.4, 0, 1)
    rune = hue(c, 182, 28, .22) * smooth(.4, .6, v)
    edge, who = cells(p, 13)
    vein = smooth(.46, .54, fbm(p * 1.5, 6)) * smooth(.62, .54, fbm(p * 1.5, 6))
    gem = np.clip(moss * smooth(.44, .54, fbm(p * 1.9, 12)) + .8 * vein, 0, 1) * (1 - rune)
    s.c = ramp(np.clip(y * 1.35, 0, 1), (0, '#0a0808'), (.4, '#332c2a'), (.75, '#6a5c54'), (1, '#a89684'))
    s.c *= (.86 + .3 * fbm(p * 6, 1))[..., None]
    facet = ramp(np.clip(.1 + .8 * who + .5 * (y - .5), 0, 1), (0, '#16052c'), (.45, '#451c80'), (.8, '#8248c4'), (1, '#c79cf4'))
    s.set(gem, facet, .12 + .1 * who, .0)
    s.set(gem * smooth(.09, .02, edge), hexed('#a878e0'), .1)
    s.light(gem * (who > .8), '#8a3cf0', .6)
    s.light(rune, '#a45cff')
    s.set(rune, hexed('#7a3cc8'))
    s.bump = gem * who * 1.4


def choir(s):
    c, p, y = s.c, s.p, lum(s.c)
    h, sat, v = hsv(c)
    wood = hue(c, 24, 18, .28)
    bone = hue(c, 40, 16, .24) * smooth(.45, .65, y)
    blade = smooth(.6, .8, y) * smooth(.12, .05, sat)
    void = smooth(.27, .22, np.abs(p[..., 0])) * smooth(2.0, 2.1, p[..., 1]) * smooth(.0, .08, p[..., 2]) * smooth(.12, .06, y)
    s.c = ramp(np.clip(y * 2.7, 0, 1), (0, '#1c1511'), (.35, '#83705a'), (.7, '#cfbd9f'), (1, '#f4ead6'))
    s.set(void, hexed('#050203'), 1)
    hem = smooth(1.25, .15, p[..., 1] + .5 * (fbm(p * 2.4, 5) - .5))
    s.set(hem * .92, ramp(np.clip(y * 2.7, 0, 1), (0, '#160304'), (.5, '#7c1812'), (1, '#dd4a30')))
    band = smooth(.035, .015, np.abs(((p[..., 1] * 5.2 + .25 * noise(p * 3, 4)) % 1) - .5)) * smooth(.35, .55, y * 2.7)        # neumes stitched along the cloth
    s.set(band * (1 - hem), hexed('#a8321e'), .6)
    s.set(wood, ramp(y * 1.6, (0, '#100606'), (.5, '#3c1210'), (1, '#8c3c28')), .3)
    s.set(blade, ramp(y, (0, '#3a2a10'), (.7, '#b48a44'), (1, '#ffe9b4')), .22, .95)
    s.set(bone, ramp(y, (0, '#4a3c30'), (.6, '#d8ccb8'), (1, '#fffaf0')), .4)
    s.light(cracks(p, 2.2, .018, 8) * hem, '#ff5a3c', .7)


def graft(s):
    c, p, y = s.c, s.p, lum(s.c)
    h, sat, v = hsv(c)
    leaf = hue(c, 100, 40, .3)
    eye = hue(c, 30, 20, .5) * smooth(.8, .95, v)
    s.c = ramp(np.clip(y * 1.45, 0, 1), (0, '#070504'), (.35, '#1f1712'), (.7, '#463428'), (1, '#8a6c4e'))
    moss = smooth(.5, .66, fbm(p * 2.2, 5)) * smooth(-.3, .5, fbm(p * 7, 2))
    s.set(moss * .85, ramp(np.clip(y * 1.4, 0, 1), (0, '#080d05'), (.5, '#27381a'), (1, '#66783a')), .95)
    s.set(leaf, ramp(np.clip(y * 1.3 - .2, 0, 1), (0, '#0a1406'), (.5, '#30481a'), (1, '#8a8a34')), .55)
    sap = cracks(p, 2.6, .016, 14) * (1 - leaf) * smooth(.5, .62, fbm(p * 1.6, 7))
    s.set(sap, hexed('#ffcf60'), .15)
    s.light(sap, '#ffae34')
    s.light(eye, '#ffd060')


def alembic(s):
    c, p, y = s.c, s.p, lum(s.c)
    red = hue(c, 352, 30, .35) * smooth(.14, .3, hsv(c)[2])
    back = smooth(-.05, -.35, p[..., 2])
    s.c = ramp(np.clip(y * 2.2, 0, 1), (0, '#070806'), (.4, '#1f211a'), (.8, '#5a5238'), (1, '#a8904e'))
    s.rough = np.clip(s.rough * .5, .14, .5)
    glass = back * smooth(.42, .6, fbm(p * 1.8, 5))
    s.set(glass, ramp(fbm(p * 4, 3), (.2, '#122604'), (.5, '#46700a'), (.8, '#a8d820')), .07)
    s.light(glass * smooth(.45, .75, fbm(p * 4, 3)), '#a0e818', .55)
    s.set(red, hexed('#d8ff5a'))
    s.light(red, '#b4f028')
    brass = smooth(.03, .012, np.abs(((p[..., 2] * 3.1) % 1) - .5)) * back
    s.set(brass, hexed('#b8904a'), .28, .95)


def seraph(s):
    c, p, y = s.c, s.p, lum(s.c)
    h, sat, v = hsv(c)
    wing = smooth(.36, .5, np.abs(p[..., 0])) + smooth(.12, .02, p[..., 2]) * smooth(1.05, 1.3, p[..., 1])
    wing = np.clip(wing, 0, 1)
    gold = hue(c, 44, 16, .3) * smooth(1.84, 1.78, p[..., 1])
    hair = hue(c, 42, 18, .3) * smooth(1.78, 1.84, p[..., 1])
    robe = (1 - np.clip(wing + gold + hair, 0, 1)) * smooth(.12, .06, sat)
    s.set(robe, ramp(y, (0, '#2e2822'), (.6, '#9c8e78'), (1, '#ece2cc')), .62)
    s.set(robe * smooth(.5, .7, fbm(p * 2.2, 4)) * .5, hexed('#7a6a52'))
    tip = smooth(.9, 1.6, np.abs(p[..., 0]) + .35 * (1.4 - p[..., 1])) * wing
    s.set(wing, ramp(y, (0, '#3a3226'), (.75, '#b8aa90'), (1, '#f6ecd6')), .55)
    s.set(tip, ramp(y, (0, '#3e2a0a'), (.7, '#b8863a'), (1, '#ffe6a4')), .3, .7)
    s.set(gold, ramp(y, (0, '#3e2a0a'), (.7, '#c8963e'), (1, '#ffeab0')), .26, .9)
    s.set(hair, ramp(y, (0, '#4a3414'), (.6, '#d0a860'), (1, '#fff2cc')), .4)
    face = smooth(.14, .1, np.abs(p[..., 0])) * smooth(2.2, 2.24, p[..., 1]) * smooth(2.62, 2.58, p[..., 1]) * smooth(.1, .16, p[..., 2]) * (1 - hair)
    s.set(face, ramp(y, (0, '#3a240a'), (.6, '#b07c30'), (1, '#ffdf98')), .22, .95)
    s.light(face * smooth(.03, .012, np.abs(p[..., 1] - 2.4)), '#fff2c0')
    trim = smooth(.05, .02, np.abs(p[..., 1] - .19)) + smooth(.03, .012, np.abs(p[..., 1] - .1))
    s.set(np.clip(trim, 0, 1) * robe, hexed('#d8ac54'), .25, .95)
    s.light(tip * smooth(.75, .95, y), '#ffe9a0', .45)
    s.light(cracks(p, 2.0, .014, 5) * robe * smooth(1.2, .4, p[..., 1]), '#fff0b0', .5)


def gravity(s):
    c, p, y = s.c, s.p, lum(s.c)
    h, sat, v = hsv(c)
    hot = np.clip(hue(c, 12, 24, .42) * smooth(.24, .4, v) * 1.3, 0, 1)
    horn = smooth(.45, .62, y) * hue(c, 40, 24, .1)
    s.c = ramp(np.clip(y * 1.7, 0, 1), (0, '#050508'), (.35, '#1c1b26'), (.7, '#4c4a5e'), (1, '#9a96b4'))
    s.set(horn, ramp(y, (0, '#150a2a'), (.55, '#4a2a86'), (.85, '#a07ae0'), (1, '#efe4ff')), .16)
    s.light(horn * smooth(.72, .9, y), '#a078ff', .5)
    s.set(hot, hexed('#d8c4ff'))
    s.light(hot, '#9c6cff')
    more = cracks(p, 2.1, .03, 19) * smooth(.46, .6, fbm(p * 1.5, 3)) * (1 - horn)
    s.light(more, '#8a5cff', .9)
    s.set(more, hexed('#c4a8ff'))
    s.rough = np.clip(s.rough * .8, .2, 1)


def judge(s):
    c, p, y = s.c, s.p, lum(s.c)
    h, sat, v = hsv(c)
    blue = hue(c, 224, 26, .6) * smooth(.45, .65, v)
    gold = hue(c, 34, 20, .3) * smooth(.2, .4, v)
    skin = smooth(.5, .7, y) * smooth(.34, .22, sat)
    face = skin * (p[..., 1] > 2.0) * (np.abs(p[..., 0]) < .22)
    purple = hue(c, 282, 34, .22)
    s.set((1 - np.clip(blue + gold + skin + purple, 0, 1)) * .75, ramp(np.clip(y * 2.4, 0, 1), (0, '#050406'), (.5, '#1c161f'), (1, '#5c4c58')))
    s.set(purple, ramp(np.clip(y * 2.2, 0, 1), (0, '#0c0410'), (.4, '#40102c'), (1, '#a03050')))
    s.set(gold, ramp(np.clip(y * 1.4, 0, 1), (0, '#2a1a06'), (.5, '#9c7030'), (1, '#ffe0a0')), .25, .95)
    s.set(skin, ramp(y, (0, '#1c1a22'), (.6, '#6a6478'), (1, '#c8c0d8')), .5)
    s.set(face, hexed('#020104'), .95)                                                      # nobody sits there
    eye = smooth(.034, .016, np.hypot(np.abs(p[..., 0]) - .06, p[..., 1] - 2.247)) * (p[..., 2] > .1)
    s.light(eye, '#d8b8ff')
    s.set(blue, hexed('#c8a4ff'))
    s.light(blue, '#9a62ff', .9)


def crimson(s):
    c, p, y = s.c, s.p, lum(s.c)
    green = hue(c, 145, 46, .16)
    pale = smooth(.5, .7, y)
    s.c = ramp(np.clip(y * 1.5, 0, 1), (0, '#0a0304'), (.35, '#380c0e'), (.7, '#8c3a22'), (1, '#e8b878'))
    s.set(green, ramp(np.clip(y * 1.9, 0, 1), (0, '#100204'), (.35, '#54090f'), (.7, '#a81a20'), (1, '#f0604c')), np.clip(s.rough * .75, .2, 1))
    wing = smooth(.6, .7, np.abs(p[..., 0])) * smooth(1.5, 1.65, p[..., 1])
    s.set(wing * pale, ramp(y, (0, '#240408'), (.7, '#8c141c'), (1, '#e85a48')), .45)
    vein = cracks(p, 2.8, .03, 13) * smooth(.44, .58, fbm(p * 1.4, 4))
    s.light(vein, '#ff2a38', .9)
    s.set(vein, hexed('#ff6a5c'))
    s.set(green * smooth(.62, .8, fbm(p * 9, 2)) * .6, hexed('#d8a858'), .3, .7)               # gilt scales


def folded(s):
    c, p, y = s.c, s.p, lum(s.c)
    eye = hue(c, 24, 14, .7) * smooth(.75, .9, hsv(c)[2])
    # Sheets: large flat cells, each its own paper, creased in ink where they meet.
    edge, who = cells(p, 4.6, 8)
    paper = ramp(who, (0, '#cfc2b0'), (.4, '#efe7da'), (.7, '#f8f3ea'), (1, '#e2d2e4'))
    s.c = paper * (.62 + .5 * smooth(0, .4, y))[..., None] * (.95 + .08 * noise(p * 60, 2))[..., None]
    s.set((who > .88) * 1., ramp(np.clip(y * 2 + .3, 0, 1), (0, '#120a1a'), (.5, '#3a2450'), (1, '#7a4a98')), .6)
    s.metal *= 0
    s.rough = np.full_like(s.rough, .72)
    crease = smooth(.05, .015, edge)
    s.set(crease * .8, hexed('#3a2a3e'))
    lines = smooth(.34, .2, np.abs((((p @ [.3, 1, .2]) * 26 + who * 7) % 1) - .5)) * smooth(.45, .6, noise(p * [60, 9, 60], 5)) * smooth(.1, .16, edge) * (who < .4)
    s.set(lines * .75, hexed('#2c2230'))                                                # it is written on, all over
    gilt = smooth(.03, .01, np.abs(edge - .16)) * (who > .4)
    s.set(gilt, hexed('#cfa04e'), .25, .95)
    s.light(crease * smooth(.45, .6, fbm(p * 1.8, 2)), '#e070ff', .8)
    s.light(eye, '#ff90ff')
    s.bump = who * 1.2 - crease * .5


def clockwork(s):
    c, p, y = s.c, s.p, lum(s.c)
    h, sat, v = hsv(c)
    blue = hue(c, 214, 34, .35)
    lamp = np.clip(hue(c, 176, 22, .18) * smooth(.5, .7, v), 0, 1)
    dark = smooth(.42, .25, y) * (1 - blue)
    age = smooth(.42, .7, fbm(p * 2.8, 9))
    level = np.clip(.18 + .62 * smooth(.35, 1, y) * (.75 + .5 * s.ao) * (.8 + .35 * fbm(p * 5, 4)), 0, 1)
    brass = ramp(level, (0, '#120b05'), (.35, '#54381a'), (.7, '#a87c3c'), (1, '#f0cf90'))
    s.c = mix(brass, mix(brass, hexed('#2c3a30'), .6), age * .7)
    s.rough, s.metal = .24 + .34 * age, np.full_like(s.metal, .95)
    # Guilloche: fine turned rings over every plate, as on the back of a watch.
    turned = .5 + .5 * np.sin(np.linalg.norm((p % .34) - .17, axis=-1) * 150)
    s.c *= (.9 + .16 * turned * (1 - age))[..., None]
    s.rough += .1 * turned
    s.set(blue, ramp(np.clip(y * 1.5, 0, 1), (0, '#02090b'), (.5, '#0c3c42'), (1, '#5cb4ac')), .36, .1)
    s.set(blue * smooth(.02, .008, np.abs((p[..., 1] * 4.2 + np.abs(p[..., 0]) * 2) % 1 - .5)), hexed('#e6bf70'), .2, .95)     # cloisonne wire
    s.set(dark, ramp(y * 2.4, (0, '#050505'), (1, '#4a3a28')), .5, .8)
    # The dial in its chest: hours round a lit face.
    r, a = np.hypot(p[..., 0], p[..., 1] - 2.32), np.arctan2(p[..., 0], p[..., 1] - 2.32)
    face = smooth(.15, .14, r) * (p[..., 2] > .1)
    hours = smooth(.12, .2, np.abs(((a / (2 * np.pi) * 12) % 1) - .5) * -1 + .62) * smooth(.1, .105, r) * smooth(.135, .13, r)
    hand = (np.abs(p[..., 0]) < .008) * (p[..., 1] > 2.31) * (r < .1) + (np.abs(p[..., 1] - 2.32) < .008) * (p[..., 0] > 0) * (r < .07)
    s.set(face, hexed('#fff0cc'), .3, 0)
    s.light(face, '#ffdc90', .75)
    ink = np.clip(face * (hours + hand), 0, 1)
    s.set(ink, hexed('#1a1008'))
    s.glow *= (1 - ink)[..., None]
    s.set(lamp * (1 - face), hexed('#ffe6a8'))
    s.light(lamp * (1 - face), '#ffd070')


def bastion(s):
    c, p, y = s.c, s.p, lum(s.c)
    h, sat, v = hsv(c)
    green = np.clip(hue(c, 110, 62, .06) * 1.6, 0, 1)
    level = np.clip(y * 1.7, 0, 1)
    steel = ramp(level, (0, '#08090b'), (.4, '#2c3036'), (.75, '#666d76'), (1, '#c0c6cc'))
    paint = ramp(level, (0, '#1c0a02'), (.4, '#8c3a0c'), (.75, '#e0741c'), (1, '#ffc078'))
    guard = smooth(.62, .7, np.abs(p[..., 0])) * smooth(2.4, 2.48, p[..., 1])
    chest = smooth(.38, .34, np.abs(p[..., 0])) * smooth(1.94, 1.98, p[..., 1]) * smooth(2.32, 2.28, p[..., 1]) * smooth(.1, .2, p[..., 2])
    knee = smooth(.2, .28, p[..., 2]) * smooth(.78, .84, p[..., 1]) * smooth(1.28, 1.22, p[..., 1])
    zone = np.clip(guard + chest + knee, 0, 1)
    wear = smooth(.56, .68, fbm(p * 7, 4)) + smooth(.75, .95, level)
    chevron = (((p[..., 1] * 2.6 + np.abs(p[..., 0]) * 2.6) % 1) > .5) * chest
    s.c = mix(s.c * .6, steel, green)
    s.set(green, rough=.38, metal=.85)
    s.set(zone * green * np.clip(1 - wear, 0, 1), mix(paint, hexed('#0c0c0e'), chevron), .5, .1)
    visor = smooth(.26, .22, np.hypot(p[..., 0], (p[..., 1] - 2.75) * .9)) * (1 - green) * (p[..., 2] > .3)
    s.light(visor, '#ffa838', .9)
    seam = smooth(.12, .05, y) * smooth(.45, .6, fbm(p * 2, 6))
    s.light(seam * green, '#ff8a20', .5)


def relief(normal, bump, strength=1.6):
    """Press a height field into a tangent-space normal map (green up)."""
    gx = ndimage.sobel(bump, 1) * strength
    gy = ndimage.sobel(bump, 0) * strength
    n = normal * 2 - 1
    n = np.stack([n[..., 0] - gx, n[..., 1] + gy, n[..., 2]], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5
