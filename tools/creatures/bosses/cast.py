"""The fifteen Oath bosses: which sculpt each is made from, and where its joints lie.

Joints are read off the sculpt in its own units, x y z, the front at +z. The creature rigs keep `_L` at -x, so a name with a
star is the left joint and is mirrored to the right. `tips` end a chain; `held` and `bolted` are parts that must not bend.
All sculpts: mint.gg free 3D library, CC0 1.0.
"""
import numpy as np

import paint
import quat as Q

MINT = 'https://cdn.mint.gg/owned-artifacts/'


def beat(rest, wind, blow, contact):
    """A held pose that gathers until `contact` (share of the clip) and is thrown the other way."""
    def curve(t):
        up = np.interp(t, [0, contact * .75, contact, min(1, contact + .16), 1], [rest, wind, blow, blow * .7, rest])
        return up
    return curve


def pinion(side, share):
    """Seraph wings: a slow breath at rest, a stroke in flight, drawn back and thrown forward in a blow."""
    s = -1 if side == 'L' else 1
    lean = beat(0, .5, -.38, .44)

    def turn(clip, t):
        wave = np.sin(2 * np.pi * t)
        if clip in ('idle', 'hit'):
            sweep, lift = .06 * wave, .07 * np.sin(2 * np.pi * t + .6)
        elif clip in ('walk', 'run'):
            k = 1 if clip == 'walk' else 1.7
            sweep, lift = .1 * k * np.cos(2 * np.pi * t), .17 * k * wave
        elif clip == 'attack':
            sweep, lift = lean(t), -.35 * lean(t)
        elif clip == 'roar':
            open_ = np.maximum(0, np.sin(np.pi * np.clip(t * 1.15, 0, 1))) ** .7
            sweep, lift = .5 * open_, .42 * open_ + .04 * np.sin(24 * t) * open_
        else:
            fold = np.clip(t * 1.6, 0, 1)
            sweep, lift = -.5 * fold, -.55 * fold
        return Q.mul(Q.about([0., 1, 0], s * share * sweep), Q.about([0., 0, 1], s * share * lift))
    return turn


CAST = {
    'furnace-wyrm-vahl': dict(
        family='drake', source='black-dragon', height=3.35, paint=paint.furnace, soft=.05, gain={'wing1': .5, 'wing2': .55, 'fing': .6, 'hips': .45, 'tail': .55},
        joints={
            'hips': (0, -.2, .08), 'spine1': (0, -.2, .08), 'spine2': (0, -.08, .2), 'belly': (0, -.12, .3), 'chest': (0, .06, .32), 'sternum': (0, 0, .42),
            'neck1': (0, .17, .45), 'neck2': (0, .2, .56), 'head': (0, .17, .65), 'jaw': (0, .08, .7),
            'scap*': (-.1, .1, .35), 'upper*': (-.17, .04, .36), 'fore*': (-.2, -.16, .35), 'carp*': (-.17, -.22, .53), 'ftoe*': (-.15, -.31, .57),
            'wing1*': (-.17, .17, .3), 'wing2*': (-.31, .24, .36), 'fing1*': (-.33, .6, .42), 'fing2*': (-.33, .6, .42), 'fing3*': (-.33, .6, .42),
            'tail1': (0, -.36, -.03), 'tail2': (0, -.54, -.18), 'tail3': (.03, -.63, -.36), 'tail4': (.12, -.64, -.52), 'tail5': (.22, -.6, -.66), 'tail6': (.3, -.5, -.77),
            'thigh*': (-.16, -.24, .1), 'shin*': (-.2, -.42, .2), 'meta*': (-.2, -.52, .03), 'htoe*': (-.2, -.65, .06)},
        tips={'head': (0, .02, .83), 'jaw': (0, .0, .76), 'ftoe*': (-.14, -.38, .57), 'fing1*': (-.9, 0, -.1), 'fing2*': (-.68, -.48, -.05), 'fing3*': (-.48, .02, .12), 'tail6': (.28, -.34, -.82), 'htoe*': (-.21, -.68, .22)}),
    'glacier-librarian': dict(
        family='golem', source='lich-undead-sorcerer', height=3.3, paint=paint.archivist, soft=.05, gain={'thigh': .3, 'shin': .25, 'foot': .2, 'toe': 0, 'clav': .8}, sway=.6,
        joints={
            'hips': (0, 0, .05), 'spine1': (0, .12, .05), 'chest': (0, .28, .05), 'neck': (0, .5, .06), 'head': (0, .6, .07),
            'clav*': (-.08, .42, .03), 'upperarm*': (-.2, .4, .02), 'forearm_L': (-.33, .17, .12), 'hand_L': (-.41, .09, .32), 'forearm_R': (.36, .08, 0), 'hand_R': (.39, -.12, .1),
            'thigh*': (-.1, -.05, .04), 'shin*': (-.13, -.45, .05), 'foot*': (-.14, -.8, .02), 'toe*': (-.14, -.88, .12)},
        tips={'head': (0, .9, .03), 'hand_L': (-.42, .08, .37), 'hand_R': (.4, -.25, .13), 'toe*': (-.16, -.92, .2)},
        held=[('hand_L', (-.47, .74, .57), (-.46, .54, .52), .18), ('hand_L', (-.45, .5, .48), (-.41, .1, .3), .075), ('hand_L', (-.41, .1, .3), (-.39, -.1, .12), .07), ('hand_L', (-.42, -.1, .14), (-.385, -.85, .06), .06), ('hand_L', (-.42, -.1, .08), (-.375, -.8, -.02), .05)]),
    'thunderhead-colossus': dict(
        family='golem', source='battle-robot', height=3.3, paint=paint.storm, soft=.022, smooth=2,
        joints={
            'hips': (0, -.05, 0), 'spine1': (0, .1, 0), 'chest': (0, .28, 0), 'neck': (0, .56, .05), 'head': (0, .62, .08),
            'clav*': (-.2, .5, 0), 'upperarm*': (-.5, .5, .02), 'forearm*': (-.55, .2, .04), 'hand*': (-.65, -.18, .13),
            'thigh*': (-.2, -.05, 0), 'shin*': (-.28, -.45, .03), 'foot*': (-.3, -.82, .02), 'toe*': (-.33, -.9, .15)},
        tips={'head': (0, .75, .1), 'hand*': (-.68, -.4, .22), 'toe*': (-.34, -.92, .3)},
        bolted=[('chest', (-.26, .87, .15), (-.26, .87, -.15), .13), ('head', (-.1, .75, .0), (-.1, .8, .0), .06)]),
    'abyssal-maw': dict(
        family='serpent', source='sea-serpent-monster', height=2.55, paint=paint.abyss, soft=.09, smooth=10, gain={'tail': .15, 'spine1': .2, 'spine2': .3, 'spine3': .5, 'hips': .2}, sway=.6,
        joints={
            'hips': (0, -.72, -.25), 'spine1': (0, -.78, -.05), 'spine2': (0, -.72, .15), 'spine3': (0, -.6, .32), 'spine4': (0, -.42, .36), 'spine5': (0, -.2, .3), 'spine6': (0, 0, .2),
            'spine7': (0, .2, .1), 'spine8': (0, .4, .1), 'spine9': (0, .55, .1), 'neck_end': (0, .64, .17), 'head': (0, .64, .25), 'jaw': (0, .53, .38), 'tongue': (0, .48, .42), 'hood*': (-.15, .6, .15),
            'tail1': (0, -.66, -.32), 'tail2': (0, -.6, -.4), 'tail3': (0, -.54, -.46), 'tail4': (0, -.48, -.5), 'tail5': (0, -.42, -.53), 'tail6': (0, -.36, -.54), 'tail7': (0, -.3, -.5)},
        tips={'head': (0, .57, .6), 'jaw': (0, .4, .52), 'hood*': (-.3, .6, .1), 'tail7': (0, -.2, -.42)}),
    'geode-titan': dict(
        family='golem', source='stone-golem', height=3.05, paint=paint.geode, soft=.028, smooth=3,
        joints={
            'hips': (0, -.12, 0), 'spine1': (0, .08, 0), 'chest': (0, .32, 0), 'neck': (0, .62, .15), 'head': (0, .68, .25),
            'clav*': (-.2, .62, 0), 'upperarm*': (-.52, .62, -.02), 'forearm*': (-.7, .2, -.02), 'hand*': (-.78, -.22, .02),
            'thigh*': (-.22, -.2, .02), 'shin*': (-.3, -.52, .03), 'foot*': (-.32, -.82, 0), 'toe*': (-.34, -.87, .15)},
        tips={'head': (0, .85, .28), 'hand*': (-.78, -.5, .08), 'toe*': (-.34, -.88, .3)}),
    'hollow-chorus': dict(
        family='wraith', source='grim-reaper-character', height=2.75, paint=paint.choir, soft=.05,
        joints={
            'hips': (0, 0, .08), 'spine1': (0, .15, .1), 'chest': (0, .3, .1), 'neck': (0, .55, .12), 'head': (0, .66, .14), 'jaw': (0, .62, .2),
            'clav*': (-.07, .45, .08), 'upperarm*': (-.25, .42, .06), 'forearm_L': (-.36, .08, .1), 'hand_L': (-.3, -.15, .34), 'forearm_R': (.4, .22, .14), 'hand_R': (.39, .33, .36)},
        tips={'head': (0, .92, .1), 'hand_L': (-.27, -.17, .4), 'hand_R': (.38, .36, .4)}, unskinned=('jaw',), cloth=(-.05, -.9),
        held=[('hand_L', (-.8, -.49, .42), (-.3, -.15, .4), .1), ('hand_L', (-.3, -.15, .42), (.22, .2, .44), .1), ('hand_L', (.22, .2, .44), (.69, .66, .42), .1), ('hand_L', (.66, .64, .43), (.8, .4, .48), .13), ('hand_L', (.8, .4, .5), (.82, .2, .52), .06)],
        grip=[('upperarm_R', 'forearm_R', 'hand_R', 'hand_L')]),
    'elder-graft-behemoth': dict(
        family='treant', source='treant-tree-creature', height=3.75, widen=(1.32, 1, 1.32), paint=paint.graft, soft=.04,
        joints={
            'hips': (0, -.22, .06), 'spine1': (0, -.08, .06), 'chest': (0, .08, .06), 'neck': (0, .24, .12), 'head': (0, .3, .18),
            'clav*': (-.1, .2, .05), 'upperarm*': (-.26, .18, .02), 'forearm*': (-.42, -.07, 0), 'hand*': (-.52, -.42, .05),
            'thigh*': (-.12, -.28, .05), 'shin*': (-.2, -.55, .02), 'foot*': (-.22, -.82, 0), 'toe*': (-.24, -.9, .12)},
        tips={'head': (0, .65, .15), 'hand*': (-.58, -.7, .12), 'toe*': (-.3, -.93, .3)},
        bolted=[('head', (-.3, .8, .08), (.3, .8, .08), .16), ('head', (-.5, .55, .0), (-.2, .52, .1), .1), ('head', (.5, .55, .0), (.2, .52, .1), .1), ('chest', (-.45, .3, -.25), (-.4, .3, -.12), .13), ('chest', (.45, .3, -.25), (.4, .3, -.12), .13)]),
    'mother-of-vials': dict(
        family='spider', source='giant-spider-monster', height=1.75, paint=paint.alembic, soft=.035, smooth=4, also=('hips',),
        joints={
            'hips': (0, -.08, .32), 'abdomen': (0, .05, .12), 'fang*': (-.18, -.13, .48), 'palp*': (-.06, -.18, .5),
            'femur1*': (-.24, -.15, .3), 'tibia1*': (-.42, .24, .35), 'tarsus1*': (-.68, -.1, .54),
            'femur3*': (-.25, -.12, .1), 'tibia3*': (-.52, .25, -.04), 'tarsus3*': (-.84, -.1, -.15),
            'femur2*': (-.25, -.12, .16), 'tibia2*': (-.55, .25, .17), 'tarsus2*': (-.87, -.1, .24),
            'femur4*': (-.24, -.08, -.12), 'tibia4*': (-.4, .16, -.35), 'tarsus4*': (-.52, -.1, -.52)},
        tips={'hips': (0, -.03, .52), 'abdomen': (0, .15, -.62), 'fang*': (-.1, -.45, .76), 'palp*': (-.05, -.32, .55), 'tarsus1*': (-.68, -.6, .57), 'tarsus2*': (-.94, -.6, .27), 'tarsus3*': (-.93, -.6, -.16), 'tarsus4*': (-.49, -.6, -.5)},
        unskinned=('femur2_L', 'tibia2_L', 'tarsus2_L', 'femur2_R', 'tibia2_R', 'tarsus2_R'), twin=dict(frm='3', to='2', about=(-.25, 0, .1), turn=.5, shift=(0, 0, .05))),
    'seraph-last-light': dict(
        family='wraith', source='angel-with-white-wings', height=2.7, floor=-.825, paint=paint.seraph, soft=.045,
        joints={
            'hips': (0, .02, .1), 'spine1': (0, .2, .1), 'chest': (0, .32, .1), 'neck': (0, .52, .13), 'head': (0, .62, .15), 'jaw': (0, .6, .2),
            'clav*': (-.05, .48, .1), 'upperarm*': (-.14, .46, .12), 'forearm*': (-.2, .25, .17), 'hand*': (-.05, .38, .28), 'pinion1*': (-.1, .5, .0), 'pinion2*': (-.42, .72, .08)},
        tips={'head': (0, .8, .15), 'hand*': (-.02, .48, .3), 'pinion2*': (-.8, 0, .05)}, unskinned=('jaw',), cloth=(-.0, -.8),
        extra={'pinion1_L': pinion('L', 1), 'pinion2_L': pinion('L', .7), 'pinion1_R': pinion('R', 1), 'pinion2_R': pinion('R', .7)}, gain={'upperarm': .75, 'forearm': .7}),
    'gravemass': dict(
        family='golem', source='giant-kaiju-monster', height=3.2, paint=paint.gravity, soft=.045, sway=.9,
        joints={
            'hips': (0, -.2, .3), 'spine1': (0, 0, .35), 'chest': (0, .2, .38), 'neck': (0, .42, .5), 'head': (0, .48, .6),
            'clav*': (-.15, .35, .35), 'upperarm*': (-.33, .28, .35), 'forearm*': (-.47, -.02, .25), 'hand*': (-.6, -.28, .3),
            'thigh*': (-.22, -.25, .35), 'shin*': (-.3, -.52, .42), 'foot*': (-.32, -.8, .35), 'toe*': (-.33, -.88, .5)},
        tips={'head': (0, .42, .82), 'hand*': (-.64, -.5, .35), 'toe*': (-.33, -.9, .63)},
        more={'hips': [((0, -.3, .1), (0, -.55, -.2)), ((0, -.55, -.2), (0, -.82, -.7))], 'chest': [((-.4, .5, .35), (.4, .5, .35)), ((0, .4, .3), (0, .85, .4))]}),
    'absent-magistrate': dict(
        family='wraith', source='hades-greek-god', height=2.75, floor=-.862, paint=paint.judge, soft=.05,
        joints={
            'hips': (0, 0, .05), 'spine1': (0, .12, .05), 'chest': (0, .25, .05), 'neck': (0, .5, .05), 'head': (0, .58, .07), 'jaw': (0, .55, .12),
            'clav*': (-.06, .42, .03), 'upperarm*': (-.2, .38, 0), 'forearm_L': (-.3, .22, .08), 'hand_L': (-.42, .23, .3), 'forearm_R': (.34, .12, 0), 'hand_R': (.33, -.08, .06)},
        tips={'head': (0, .85, .05), 'hand_L': (-.44, .22, .36), 'hand_R': (.34, -.2, .06)}, unskinned=('jaw',), cloth=(-.05, -.85),
        held=[('hand_L', (-.45, .85, .36), (-.45, .7, .36), .2), ('hand_L', (-.44, .65, .35), (-.42, -.9, .24), .055)]),
    'crimson-rite': dict(
        family='drake', source='wyvern-creature', height=3.6, paint=paint.crimson, soft=.045, gain={'wing1': .5, 'wing2': .55, 'fing': .6, 'hips': .45, 'tail': .55},
        joints={
            'hips': (0, -.3, .38), 'spine1': (0, -.3, .38), 'spine2': (0, -.12, .4), 'belly': (0, -.1, .48), 'chest': (0, .08, .4), 'sternum': (0, 0, .5),
            'neck1': (0, .2, .38), 'neck2': (0, .3, .37), 'head': (0, .4, .42), 'jaw': (0, .35, .48),
            'scap*': (-.12, .1, .38), 'upper*': (-.2, .06, .4), 'fore*': (-.23, -.12, .42), 'carp*': (-.25, -.28, .48), 'ftoe*': (-.25, -.36, .5),
            'wing1*': (-.14, .12, .27), 'wing2*': (-.3, .22, .24), 'fing1*': (-.39, .48, .24), 'fing2*': (-.39, .48, .24), 'fing3*': (-.39, .48, .24),
            'tail1': (0, -.42, .24), 'tail2': (0, -.5, .08), 'tail3': (0, -.53, -.08), 'tail4': (-.07, -.54, -.26), 'tail5': (-.22, -.5, -.42), 'tail6': (-.38, -.49, -.53),
            'thigh*': (-.15, -.32, .42), 'shin*': (-.2, -.47, .47), 'meta*': (-.17, -.58, .33), 'htoe*': (-.18, -.69, .4)},
        tips={'head': (0, .34, .63), 'jaw': (0, .3, .6), 'ftoe*': (-.26, -.42, .52), 'fing1*': (-.93, .63, .18), 'fing2*': (-.93, .4, .12), 'fing3*': (-.7, .05, .1), 'tail6': (-.58, -.5, -.62), 'htoe*': (-.2, -.72, .55)},
        more={'tail3': [((.05, -.52, -.12), (.4, -.28, -.16)), ((.4, -.28, -.16), (.78, -.1, -.17))]}),
    'the-unfolded': dict(
        family='construct', source='insectoid-alien', height=2.9, paint=paint.folded, soft=.03,
        joints={
            'hips': (0, .1, -.02), 'spine1': (0, .22, 0), 'chest': (0, .4, .03), 'neck': (0, .62, .08), 'head': (0, .72, .2),
            'clav*': (-.06, .5, .03), 'upperarm*': (-.14, .5, .03), 'forearm*': (-.42, .25, .02), 'hand*': (-.63, .02, .1),
            'thigh*': (-.12, .1, 0), 'shin*': (-.2, -.38, .08), 'foot*': (-.16, -.53, -.18), 'toe*': (-.2, -.87, -.08)},
        tips={'head': (0, .6, .4), 'hand*': (-.72, -.22, .2), 'toe*': (-.25, -.92, .12)},
        more={'upperarm_L': [((-.15, .42, 0), (-.32, .2, 0))], 'forearm_L': [((-.32, .2, 0), (-.43, -.15, .1))], 'hand_L': [((-.43, -.15, .1), (-.42, -.4, .15))],
              'upperarm_R': [((.15, .42, 0), (.32, .2, 0))], 'forearm_R': [((.32, .2, 0), (.43, -.15, .1))], 'hand_R': [((.43, -.15, .1), (.42, -.4, .15))]}),
    'escapement-engine': dict(
        family='construct', source='giant-robot', height=3.0, floor=-.925, widen=(1.06, 1, 1.1), paint=paint.clockwork, soft=.02, smooth=2, gain={'clav': .4},
        more={'chest': [((-.32, .56, -.02), (.12, .56, -.02))]},
        joints={
            'hips': (-.1, .15, -.05), 'spine1': (-.1, .3, -.06), 'chest': (-.1, .45, -.08), 'neck': (-.1, .7, -.1), 'head': (-.1, .75, -.09),
            'clav_L': (-.2, .66, -.1), 'upperarm_L': (-.42, .64, -.1), 'forearm_L': (-.52, .38, -.1), 'hand_L': (-.6, .06, 0),
            'clav_R': (0, .66, -.1), 'upperarm_R': (.22, .64, -.1), 'forearm_R': (.34, .38, -.1), 'hand_R': (.41, .06, .03),
            'thigh_L': (-.3, .15, -.05), 'shin_L': (-.37, -.22, -.13), 'foot_L': (-.42, -.76, -.32), 'toe_L': (-.45, -.88, -.2),
            'thigh_R': (.1, .15, -.02), 'shin_R': (.15, -.22, .03), 'foot_R': (.2, -.76, -.06), 'toe_R': (.22, -.88, .06)},
        tips={'head': (-.1, .92, -.08), 'hand_L': (-.63, -.06, .03), 'hand_R': (.42, -.06, .06), 'toe_L': (-.47, -.9, -.09), 'toe_R': (.23, -.9, .19)},
        bolted=[('upperarm_L', (-.6, .8, -.12), (-.56, .6, -.12), .1), ('upperarm_R', (.4, .8, -.12), (.36, .6, -.12), .1), ('head', (-.24, .92, -.14), (-.1, .85, -.1), .06), ('head', (.04, .92, -.14), (-.1, .85, -.1), .06)]),
    'bulwark-prime': dict(
        family='golem', source='heavy-combat-mech', height=3.15, paint=paint.bastion, soft=.022, smooth=2,
        joints={
            'hips': (0, -.02, -.05), 'spine1': (0, .15, -.03), 'chest': (0, .4, 0), 'neck': (0, .65, .1), 'head': (0, .72, .15),
            'clav*': (-.25, .65, -.05), 'upperarm*': (-.52, .62, -.08), 'forearm*': (-.7, .32, -.05), 'hand*': (-.74, -.02, .18),
            'thigh*': (-.3, .02, -.02), 'shin*': (-.33, -.42, .02), 'foot*': (-.35, -.78, -.1), 'toe*': (-.35, -.88, .1)},
        tips={'head': (0, .8, .25), 'hand*': (-.73, -.25, .3), 'toe*': (-.35, -.9, .25)}),
}
