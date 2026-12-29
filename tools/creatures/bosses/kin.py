"""The ordinary creatures: one sculpt per family (and two of a kind that needed their own), hung on the family's rig exactly
as the bosses are. A body is shared by every Oath that has the animal, so it is not painted in colours but in *measures*: the
base map is the sculpt's own markings with the pigment taken out, and a mask map says what is lit (R), what is horn, metal or
bark (G) and what is cloth, mane or belly (B). The game tints the three with the creature's own colours (creature/kinSkin.js).

Same conventions as cast.py: joints in the sculpt's own units, `_L` at -x, a star mirrors.
"""
import numpy as np

import paint
from cast import CAST
from paint import fbm, hexed, hue, lum, mix, smooth

linear = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
encode = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
MEAN = .3                                               # what an average texel holds; the game divides by it


def ball(p, x, y, z, r):
    """A soft ball on both sides of the body."""
    return smooth(r, r * .6, np.linalg.norm(np.stack([np.abs(p[..., 0]) - x, p[..., 1] - y, p[..., 2] - z], -1), axis=-1))


def measure(accent=None, second=None, lit=None, keep=.4, flat=1., rough=None, metal=None):
    """Turn a sculpt's paint into markings and masks. `keep`: how much of its own hue stays; `flat` < 1 evens the light."""
    def run(s, raw):
        c = s.c
        blank = np.zeros(c.shape[:2])
        a, b, g = (np.clip(f(c, raw), 0, 1) if f else blank for f in (accent, second, lit))
        b = b * (1 - a)
        lin = linear(c)
        y = np.maximum(lin @ [.2126, .7152, .0722], 1e-4)
        seen = np.maximum(s.ao, .3)
        shade = np.zeros_like(y)
        for part in (a, b, (1 - a) * (1 - b)):           # each region averages the same, so a tint is worn as it was mixed
            mean = np.exp((np.log(y) * part * seen).sum() / max(1e-6, (part * seen).sum()))
            shade += part * (y / mean) ** flat
        s.c = encode(np.clip(MEAN * shade[..., None] * (lin / y[..., None]) ** keep, 0, 1))
        s.glow = np.stack([g, a, b], -1)
        if rough:
            s.rough = np.clip(rough(s, raw, a, b), .06, 1)
        if metal:
            s.metal = np.clip(metal(s, raw, a, b), 0, 1)
    return run


white = lambda at, soft=.12, sat=.35: lambda c, p: smooth(at - soft, at + soft, lum(c)) * smooth(sat + .1, sat - .05, paint.hsv(c)[1])
share = lambda boss, **more: {**{k: v for k, v in CAST[boss].items() if k != 'paint'}, **more}
disc = [(('hand_R'), (.52 + .12 * a - .3 * b, .08 - .3 * a + .02 * b, .15 + .28 * b), (.52 - .12 * a - .3 * b, .08 + .3 * a + .02 * b, .15 + .28 * b), .1)
        for b in (-1, -.6, -.2, .2, .6, 1) for a in [np.sqrt(max(.04, 1 - b * b))]]

KIN = {
    'hound': dict(
        family='hound', source='dire-wolf', centre=-0.02, height=1.12, soft=.07, unskinned=('jaw', 'belly', 'sternum'), smooth=22,
        paint=measure(lit=lambda c, p: ball(p, .07, .365, .76, .035) * hue(c, 38, 22, .35), second=lambda c, p: smooth(.55, .2, lum(c)) * smooth(-.05, .2, p[..., 1]) * smooth(.1, .4, p[..., 2]) * .7, keep=.55),
        joints={
            'hips': (0, .22, -.45), 'spine1': (0, .22, -.45), 'spine2': (0, .24, -.1), 'belly': (0, 0, .05), 'chest': (0, .28, .2), 'sternum': (0, 0, .35),
            'neck1': (0, .32, .38), 'neck2': (0, .36, .52), 'head': (0, .38, .62), 'jaw': (0, .26, .68), 'ear*': (-.12, .5, .68),
            'scap*': (-.1, .28, .27), 'upper*': (-.16, .04, .34), 'fore*': (-.15, -.11, .24), 'carp*': (-.15, -.43, .33), 'ftoe*': (-.15, -.57, .38),
            'thigh*': (-.1, .15, -.45), 'shin*': (-.15, -.09, -.32), 'meta*': (-.15, -.31, -.53), 'htoe*': (-.15, -.57, -.45),
            'tail1': (0, .2, -.58), 'tail2': (0, .02, -.68), 'tail3': (0, -.14, -.77), 'tail4': (0, -.27, -.85)},
        tips={'head': (0, .24, .9), 'ear*': (-.16, .63, .73), 'ftoe*': (-.15, -.61, .5), 'htoe*': (-.15, -.61, -.34), 'tail4': (0, -.38, -.92)}),
    'boar': dict(
        family='boar', source='wild-boar', centre=-0.12, height=1.32, soft=.07, unskinned=('jaw', 'belly', 'sternum'), smooth=22,
        paint=measure(accent=lambda c, p: white(.55)(c, p) * smooth(.55, .65, p[..., 2]), lit=lambda c, p: ball(p, .115, .31, .62, .03), keep=.5),
        joints={
            'hips': (0, .2, -.5), 'spine1': (0, .2, -.5), 'spine2': (0, .3, -.1), 'belly': (0, -.05, 0), 'chest': (0, .32, .22), 'sternum': (0, -.05, .3),
            'neck1': (0, .28, .4), 'neck2': (0, .23, .5), 'head': (0, .2, .58), 'jaw': (0, -.02, .6), 'ear*': (-.2, .45, .55),
            'scap*': (-.13, .2, .23), 'upper*': (-.17, 0, .25), 'fore*': (-.17, -.2, .13), 'carp*': (-.17, -.42, .18), 'ftoe*': (-.17, -.57, .2),
            'thigh*': (-.12, .1, -.55), 'shin*': (-.17, -.15, -.5), 'meta*': (-.17, -.35, -.64), 'htoe*': (-.17, -.57, -.58),
            'tail1': (0, .25, -.76), 'tail2': (0, .15, -.8), 'tail3': (0, .05, -.86), 'tail4': (0, -.03, -.9)},
        tips={'head': (0, 0, .92), 'ear*': (-.25, .57, .57), 'ftoe*': (-.17, -.63, .3), 'htoe*': (-.17, -.63, -.46), 'tail4': (0, -.12, -.94)}),
    'stag': dict(
        family='stag', source='elk-bull', centre=-0.2, height=2.1, soft=.06, unskinned=('jaw', 'belly', 'sternum'), smooth=22,
        paint=measure(accent=lambda c, p: np.maximum(smooth(.38, .44, p[..., 1]) * smooth(.3, .4, lum(c)), smooth(-.84, -.9, p[..., 1])), second=lambda c, p: smooth(.5, .25, lum(c)) * smooth(-.4, -.3, p[..., 1]) * smooth(.25, .4, p[..., 2]),
                      lit=lambda c, p: ball(p, .07, .27, .55, .028), keep=.5, flat=.8),
        joints={
            'hips': (0, -.02, -.52), 'spine1': (0, -.02, -.52), 'spine2': (0, 0, -.15), 'belly': (0, -.3, -.05), 'chest': (0, 0, .2), 'sternum': (0, -.3, .28),
            'neck1': (0, .06, .35), 'neck2': (0, .2, .44), 'head': (0, .28, .5), 'jaw': (0, .2, .55), 'ear*': (-.11, .33, .46),
            'scap*': (-.1, -.05, .2), 'upper*': (-.14, -.25, .24), 'fore*': (-.12, -.41, .13), 'carp*': (-.09, -.66, .12), 'ftoe*': (-.09, -.86, .12),
            'thigh*': (-.12, -.1, -.52), 'shin*': (-.15, -.33, -.45), 'meta*': (-.12, -.54, -.61), 'htoe*': (-.1, -.86, -.6),
            'tail1': (0, .02, -.69), 'tail2': (0, -.03, -.715), 'tail3': (0, -.07, -.73), 'tail4': (0, -.1, -.735)},
        tips={'head': (0, .17, .72), 'ear*': (-.2, .38, .43), 'ftoe*': (-.09, -.93, .2), 'htoe*': (-.1, -.93, -.52), 'tail4': (0, -.14, -.74)},
        bolted=[('head', (s * .06, .47, .46), (s * .3, .6, .4), .1) for s in (-1, 1)] + [('head', (s * .3, .62, .45), (s * .45, .9, .25), .24) for s in (-1, 1)] + [('head', (s * .1, .55, .6), (s * .1, .45, .5), .1) for s in (-1, 1)]),
    'raptor': dict(
        family='raptor', source='utahraptor-dinosaur', height=1.72, soft=.035,
        paint=measure(accent=lambda c, p: hue(c, 24, 14, .45) * smooth(.05, -.02, p[..., 1]), lit=lambda c, p: ball(p, .085, .34, .74, .024), keep=.5),
        joints={
            'hips': (0, .18, .05), 'spine1': (0, .18, .05), 'belly': (0, 0, .2), 'chest': (0, .18, .3), 'sternum': (0, .02, .38), 'neck1': (0, .22, .44), 'neck2': (0, .28, .54), 'head': (0, .34, .62), 'jaw': (0, .24, .66),
            'arm*': (-.16, .1, .4), 'forearm*': (-.2, -.06, .34), 'hand*': (-.15, -.04, .5), 'thigh*': (-.12, .1, .08), 'shin*': (-.18, -.1, .18), 'meta*': (-.19, -.21, -.02), 'toe*': (-.2, -.4, .04),
            'tail1': (0, .13, -.14), 'tail2': (0, .02, -.32), 'tail3': (0, -.07, -.5), 'tail4': (0, -.12, -.66), 'tail5': (0, -.15, -.8)},
        tips={'head': (0, .28, .93), 'jaw': (0, .13, .86), 'hand*': (-.12, -.22, .47), 'toe*': (-.2, -.44, .16), 'tail5': (0, -.19, -.95)}),
    'drake': dict(
        family='drake', source='red-winged-dragon', height=2.75, soft=.045, gain={'wing1': .5, 'wing2': .55, 'fing': .6, 'hips': .45, 'tail': .55},
        paint=measure(accent=lambda c, p: smooth(.2, .12, lum(c)) * smooth(.45, .3, paint.hsv(c)[1]), second=lambda c, p: smooth(.4, .55, lum(c)) * hue(c, 12, 26, .3), lit=lambda c, p: ball(p, .07, .3, .66, .035) * smooth(.45, .6, lum(c)), keep=.35),
        joints={
            'hips': (0, -.3, .28), 'spine1': (0, -.3, .28), 'spine2': (0, -.12, .33), 'belly': (0, -.1, .42), 'chest': (0, .08, .38), 'sternum': (0, 0, .5),
            'neck1': (0, .18, .42), 'neck2': (0, .24, .5), 'head': (0, .28, .58), 'jaw': (0, .22, .61),
            'scap*': (-.14, .12, .38), 'upper*': (-.24, .08, .38), 'fore*': (-.3, -.1, .33), 'carp*': (-.31, -.25, .38), 'ftoe*': (-.32, -.31, .4),
            'wing1*': (-.2, .19, .2), 'wing2*': (-.34, .56, .36), 'fing1*': (-.35, .59, .37), 'fing2*': (-.35, .59, .37), 'fing3*': (-.35, .59, .37),
            'thigh*': (-.14, -.3, .3), 'shin*': (-.2, -.42, .4), 'meta*': (-.21, -.5, .22), 'htoe*': (-.21, -.62, .3),
            'tail1': (0, -.36, .1), 'tail2': (0, -.47, -.05), 'tail3': (0, -.52, -.22), 'tail4': (0, -.52, -.4), 'tail5': (0, -.45, -.57), 'tail6': (0, -.35, -.7)},
        tips={'head': (0, .25, .78), 'jaw': (0, .16, .74), 'ftoe*': (-.31, -.38, .44), 'fing1*': (-.93, .42, .2), 'fing2*': (-.73, .24, .1), 'fing3*': (-.5, .13, .06), 'htoe*': (-.21, -.65, .42), 'tail6': (0, -.15, -.8)}),
    'golem': share('geode-titan', height=3.2, paint=measure(second=lambda c, p: hue(c, 80, 40, .3), lit=lambda c, p: hue(c, 188, 26, .22) * smooth(.4, .6, lum(c)), keep=.15)),
    'wraith': share('hollow-chorus', paint=measure(accent=lambda c, p: hue(c, 32, 24, .25), lit=lambda c, p: ball(p, .045, .72, .17, .035), keep=.3, flat=.8)),
    'treant': share('elder-graft-behemoth', widen=(1.18, 1, 1.18), height=3.6, paint=measure(second=lambda c, p: hue(c, 100, 40, .3), lit=lambda c, p: ball(p, .065, .43, .3, .05) * smooth(.45, .65, lum(c)), keep=.35)),
    'construct': dict(
        family='construct', source='armored-skeleton-knight', height=2.5, soft=.035, smooth=4,
        paint=measure(accent=lambda c, p: hue(c, 38, 20, .3) * smooth(.3, .45, lum(c)), second=lambda c, p: hue(c, 356, 16, .35), lit=lambda c, p: hue(c, 200, 24, .4) * smooth(.45, .6, p[..., 1]), keep=.35, flat=.85),
        joints={
            'hips': (.08, .05, -.05), 'spine1': (.08, .18, -.05), 'chest': (.08, .35, -.06), 'neck': (.08, .64, -.05), 'head': (.08, .71, -.03),
            'clav_L': (-.02, .6, -.06), 'clav_R': (.18, .6, -.06), 'upperarm_L': (-.17, .55, -.07), 'forearm_L': (-.25, .27, -.06), 'hand_L': (-.31, .0, -.03),
            'upperarm_R': (.35, .55, -.07), 'forearm_R': (.41, .28, -.05), 'hand_R': (.47, .1, .1),
            'thigh_L': (-.06, 0, -.05), 'shin_L': (-.1, -.38, -.05), 'foot_L': (-.12, -.82, -.1), 'toe_L': (-.15, -.9, .02),
            'thigh_R': (.22, 0, -.05), 'shin_R': (.28, -.38, -.05), 'foot_R': (.32, -.82, -.1), 'toe_R': (.34, -.9, .02)},
        tips={'head': (.08, .9, -.02), 'hand_L': (-.33, -.1, 0), 'hand_R': (.5, .05, .15), 'toe_L': (-.17, -.93, .16), 'toe_R': (.35, -.93, .16)},
        more={'chest': [((.08, .5, -.22), (.08, -.6, -.27)), ((-.1, .5, -.22), (-.24, -.55, -.28)), ((.28, .5, -.22), (.42, -.55, -.28))], 'hips': [((.08, 0, .06), (.08, -.7, .1))]},
        held=[('hand_L', (-.25, -.13, -.5), (-.35, -.08, .08), .055), ('hand_L', (-.35, -.08, .08), (-.7, -.7, .62), .075)] + disc),
    'spider': dict(
        family='spider', source='wolf-spider', centre=0, height=.95, soft=.03, smooth=4, also=('hips',),
        paint=measure(second=lambda c, p: smooth(.5, .7, lum(c)) * .8, lit=lambda c, p: np.maximum(ball(p, .065, .25, .4, .045), ball(p, .03, .17, .43, .025)), keep=.5, flat=1.1, rough=lambda s, p, a, b: s.rough * .7),
        joints={
            'hips': (0, .06, .2), 'abdomen': (0, .1, -.2), 'fang*': (-.06, .02, .42), 'palp*': (-.17, .02, .44),
            'femur1*': (-.2, .02, .34), 'tibia1*': (-.45, .16, .56), 'tarsus1*': (-.54, -.07, .71),
            'femur2*': (-.22, 0, .22), 'tibia2*': (-.55, .17, .22), 'tarsus2*': (-.77, -.06, .27),
            'femur3*': (-.22, 0, .02), 'tibia3*': (-.55, .17, -.16), 'tarsus3*': (-.77, -.06, -.28),
            'femur4*': (-.16, 0, -.1), 'tibia4*': (-.42, .17, -.46), 'tarsus4*': (-.5, -.07, -.72)},
        tips={'hips': (0, .12, .4), 'abdomen': (0, .13, -.8), 'fang*': (-.07, -.07, .45), 'palp*': (-.18, -.2, .53), 'tarsus1*': (-.63, -.36, .88), 'tarsus2*': (-.92, -.36, .32), 'tarsus3*': (-.89, -.36, -.34), 'tarsus4*': (-.51, -.36, -.89)}),
    'crab': dict(
        family='spider', of=('tideshell-skitterer', 'tidepool-crab'), source='red-king-crab', height=.95, soft=.03, smooth=4, also=('hips',),
        paint=measure(accent=lambda c, p: smooth(.2, .1, lum(c)), second=lambda c, p: white(.72)(c, p), lit=lambda c, p: ball(p, .06, .2, .3, .03), keep=.2, rough=lambda s, p, a, b: s.rough * .75),
        joints={
            'hips': (0, .1, 0), 'abdomen': (0, .1, 0),
            'femur1*': (-.34, .06, .2), 'tibia1*': (-.42, .02, .38), 'tarsus1*': (-.36, -.14, .47),
            'femur2*': (-.3, .08, .1), 'tibia2*': (-.6, .2, .14), 'tarsus2*': (-.9, -.1, .33),
            'femur3*': (-.3, .08, -.05), 'tibia3*': (-.62, .21, -.11), 'tarsus3*': (-.89, -.1, -.13),
            'femur4*': (-.22, .06, -.18), 'tibia4*': (-.42, .1, -.32), 'tarsus4*': (-.64, -.1, -.48)},
        tips={'hips': (0, .2, .15), 'tarsus1*': (-.1, -.28, .48), 'tarsus2*': (-.91, -.34, .34), 'tarsus3*': (-.9, -.35, -.14), 'tarsus4*': (-.58, -.32, -.5)}, unskinned=('abdomen', 'fang_L', 'fang_R', 'palp_L', 'palp_R')),
    'serpent': dict(
        family='serpent', source='basilisk-serpent', centre=0, height=1.65, soft=.09, smooth=10, gain={'tail': .12, 'spine1': .2, 'spine2': .3, 'spine3': .5, 'hips': .2}, sway=.6,
        paint=measure(accent=lambda c, p: smooth(.2, .12, lum(c)) * smooth(.35, .5, p[..., 1]), second=lambda c, p: smooth(.55, .7, lum(c)), lit=lambda c, p: np.maximum(ball(p, .115, .46, .63, .05) * hue(c, 50, 16, .4), hue(c, 140, 20, .75) * smooth(.55, .7, paint.hsv(c)[2]) * smooth(.5, .6, p[..., 1])), keep=.4),
        joints={
            'hips': (0, -.7, -.2), 'spine1': (0, -.76, -.02), 'spine2': (0, -.72, .14), 'spine3': (0, -.56, .2), 'spine4': (0, -.36, .16), 'spine5': (0, -.16, .02), 'spine6': (0, .02, -.12),
            'spine7': (0, .2, -.2), 'spine8': (0, .38, -.2), 'spine9': (0, .52, -.12), 'neck_end': (0, .56, .02), 'head': (0, .52, .15), 'jaw': (0, .34, .2), 'tongue': (0, .2, .45), 'hood*': (-.2, .56, .05),
            'tail1': (0, -.66, -.32), 'tail2': (0, -.6, -.4), 'tail3': (0, -.55, -.46), 'tail4': (0, -.5, -.5), 'tail5': (0, -.45, -.52), 'tail6': (0, -.4, -.54), 'tail7': (0, -.35, -.5)},
        tips={'head': (0, .45, .78), 'jaw': (0, .08, .6), 'hood*': (-.32, .62, -.02), 'tail7': (0, -.25, -.45)}, bolted=[('jaw', (0, .3, .45), (0, .04, .8), .05)]),
    'wisp': dict(
        family='wisp', source='lions-mane-jellyfish', height=1.7, lift=.3, soft=.06, gain={'hips': .3, 'core': .15, 'tend': .5}, smooth=8, also=('core',),
        paint=measure(second=lambda c, p: smooth(.42, .3, p[..., 1]) * .9, lit=lambda c, p: np.clip(smooth(.5, .85, lum(c)) * .5 + smooth(.5, .43, np.abs(p[..., 1] - .5) * 6 + .3) * .35 + smooth(-.2, -.9, p[..., 1]) * .5, 0, 1), keep=.06),
        joints={'hips': (0, .3, 0), 'core': (0, .5, 0), 'orbit_a': (0, .5, 0), 'orbit_b': (0, .5, 0),
                **{f'tend{k}_{i}': (r * np.cos(np.pi - k * 2 * np.pi / 5), y, r * np.sin(np.pi - k * 2 * np.pi / 5)) for k in range(5) for i, y, r in ((1, .2, .16), (2, -.2, .14), (3, -.6, .07))}},
        tips={'core': (0, .85, 0), 'hips': (0, .4, 0), **{f'tend{k}_3': (.07 * np.cos(np.pi - k * 2 * np.pi / 5), -.92, .07 * np.sin(np.pi - k * 2 * np.pi / 5)) for k in range(5)}},
        more={'core': [((0, .7, 0), (.45 * np.cos(a), .6, .45 * np.sin(a))) for a in np.arange(0, 6.2, .52)], **{f'tend{k}_2': [((.44 * np.cos(a), .4, .44 * np.sin(a)), (.46 * np.cos(a), -.1, .46 * np.sin(a))) for a in (np.pi - k * 2 * np.pi / 5 + d for d in (-.4, 0, .4))] for k in range(5)}},
        unskinned=tuple(f'shard{i}' for i in range(1, 11)) + ('orbit_a', 'orbit_b')),
    'drone': dict(
        family='wisp', of=('impulse-drone', 'handcast/drone'), source='sci-fi-hover-drone', height=.95, lift=.75, soft=.06, gain={'hips': .25, 'core': .12},
        paint=measure(accent=lambda c, p: smooth(.25, .15, lum(c)), lit=lambda c, p: np.maximum(hue(c, 200, 30, .55) * smooth(.4, .6, paint.hsv(c)[2]), hue(c, 0, 30, .3) * smooth(.45, .6, paint.hsv(c)[2])), keep=.15,
                      metal=lambda s, p, a, b: .72 + .2 * a, rough=lambda s, p, a, b: .34 + .4 * fbm(p * 6, 3) - .1 * a),
        joints={'hips': (0, 0, 0), 'core': (0, 0, 0)}, tips={'core': (0, .1, 0)},
        unskinned=tuple(f'shard{i}' for i in range(1, 11)) + ('orbit_a', 'orbit_b', 'hips') + tuple(f'tend{k}_{i}' for k in range(5) for i in (1, 2, 3))),
}

# How the bodies fall that are not shaped like their family: pitched and rolled over from the way they stand (rest.py).
for _id, _fall in {
    'drake': {'turn': (78, 14)},
    'serpent': {'turn': (0, 0), 'trunk': ('root', 'hips', 'tail', 'spine1', 'spine2', 'spine3')},
    'wraith': {'turn': (-90, 6), 'limbs': False},
    'wisp': {'turn': (70, 25), 'limbs': False},
}.items():
    KIN[_id] = {**KIN[_id], 'fall': _fall}

# A beast's belly hangs from its back, nearer though the thighs are: the trunk's own line runs along the underside too.
for _id, _low, _rear, _mid, _front in (('hound', -.02, -.3, -.05, .3), ('boar', -.1, -.38, -.05, .25), ('stag', -.27, -.38, -.1, .24)):
    KIN[_id] = {**KIN[_id], 'more': {
        'spine1': [((_x, _low + .06, _rear), (_x, _low, _mid)) for _x in (-.05, 0, .05)],
        'spine2': [((_x, _low, _mid), (_x, _low, _front)) for _x in (-.05, 0, .05)]}}
