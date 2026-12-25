"""Step 2 of the painted ability icons: give every mark a body in the material of its school, light it and paint it.

  node tools/art/icon-motifs.mjs WORK && node tools/art/render-atelier.mjs URL WORK   (sculptures of the Atelier casts)
  python3 tools/art/paint_icons.py WORK [--preview school|seals|ID,...] [--jobs 3]

Writes one sheet per Oath to game/public/assets/icons/ (264 px cells: a 256 px picture inside a 4 px bleed), the crest
sheet game/public/ui/covenant-seals.webp and the cell table game/src/ui/ability-cells.js.
"""
import argparse, json, os, sys, zlib
from multiprocessing import Pool
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from paint_lib import *

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
# school: ground dark, ground light, body dark -> lit ramp, glow
P = {
    'fire': ('#1a0705', '#6e1f0c', ['#3a0a04', '#c23a0c', '#ff9a2a', '#fff0b0'], '#ff6a1c'),
    'frost': ('#06111f', '#1f5479', ['#10365c', '#3f93c6', '#a9e2f7', '#ffffff'], '#7fd8ff'),
    'storm': ('#0b0a20', '#35357f', ['#2a2472', '#6b74e8', '#bcd2ff', '#ffffff'], '#8f9cff'),
    'water': ('#030f1c', '#0c3d5c', ['#063a4b', '#138a99', '#6adccf', '#f0fff8'], '#35cfd0'),
    'earth': ('#130d09', '#5b4128', ['#2f2219', '#7d5f42', '#c49b68', '#f3dcae'], '#e08a34'),
    'crystal': ('#12081f', '#503079', ['#33155e', '#8a4fd0', '#d3a6ff', '#fff4ff'], '#c07cff'),
    'wind': ('#06141b', '#1f4c5c', ['#2a5953', '#79b9ab', '#d3f2e4', '#ffffff'], '#a8f0dc'),
    'sound': ('#150a14', '#552a3c', ['#4b2417', '#b4743a', '#f2c777', '#fff6d8'], '#ffb0c0'),
    'nature': ('#050f0c', '#1f4a30', ['#2c1a0e', '#7a5730', '#bf9a5a', '#f2e2a6'], '#8fdc4c'),
    'poison': ('#0d1206', '#47591a', ['#24380a', '#6d9a14', '#c2e63c', '#faffc0'], '#b2f02a'),
    'light': ('#0f0b12', '#5a3a24', ['#6f4413', '#d79a35', '#ffe08a', '#fffdf0'], '#ffe08a'),
    'holy': ('#0b0d1c', '#39406a', ['#6b5a4c', '#c4ad8b', '#f3e7cc', '#ffffff'], '#ffdf96'),
    'cosmic': ('#04040f', '#1d1c4a', ['#1a1458', '#6a5ae0', '#c4b0ff', '#ffffff'], '#9a86ff'),
    'gravity': ('#0c0a12', '#453a56', ['#25202f', '#6f6480', '#c7b4bd', '#ffeec4'], '#ffb868'),
    'shadow': ('#08060f', '#33244f', ['#0b0714', '#2f2148', '#6d4fa0', '#d9bfff'], '#9a6ae0'),
    'void': ('#0a0716', '#2f2260', ['#020104', '#0d0820', '#4a35a0', '#cbbcff'], '#7a5cff'),
    'blood': ('#170407', '#5e0f1b', ['#3a0410', '#a60f22', '#ea4a4a', '#ffd9cc'], '#ff3a48'),
    'arcane': ('#0b0a1c', '#3b3a80', ['#1c2160', '#4f63d8', '#a9b8ff', '#ffffff'], '#8a9cff'),
    'illusion': ('#160a1a', '#5d3566', ['#4c2a68', '#c07ab8', '#ffd0e4', '#f4fffb'], '#ff9ae0'),
    'time': ('#0c0d12', '#363a42', ['#3f2811', '#9a6b2c', '#dcae5c', '#fff0c0'], '#ffcf6a'),
    'motion': ('#120a10', '#53283a', ['#5a2415', '#d0683a', '#ffb98a', '#fff4e0'], '#ff9a5a'),
    'tech': ('#060f14', '#24505c', ['#17262e', '#45606b', '#9fbac0', '#f4ffff'], '#4ff0ff'),
    'force': ('#120e14', '#594a52', ['#33282e', '#8a6f66', '#d9b691', '#fff3d8'], '#ffb070'),
}

def crescent(seed, form):
    """The cast's reach, drawn loosely behind the mark: a lane, a ring on the ground, a halo or a gate."""
    n = .05 * fbm(seed, 5, 3)
    if form in ('line', 'projectile', 'melee'):
        u, v = (X - Y) * .7071, (X + Y - 1) * .7071 + n * .6; w = .1 + .1 * (u + .5)
        return np.exp(-(v / w) ** 2) * smooth(-.75, .35, u) * .9
    if form == 'self': r = np.hypot(X - .5, Y - .5) + n; return np.exp(-((r - .43) / .05) ** 2) + .55 * np.exp(-(r / .3) ** 2)
    if form == 'summon': d = np.abs(X - .5 + n); return np.exp(-(d / .2) ** 2) * (1.1 - Y * .5)
    r = np.hypot((X - .5) / .47, (Y - .8 + n) / .17); return np.exp(-((r - 1) / .2) ** 2) + .7 * np.exp(-(r / .8) ** 2)

def element(school, seed, m, form):
    """Returns (linear rgb, crisp detail added after the brush pass)."""
    ground, haze, body, glow = P[school]; g0, g1, G = hexrgb(ground), hexrgb(haze), hexrgb(glow)
    r = rng(seed); q = lambda *a, **k: fbm(seed, *a, **k); q2 = lambda *a, **k: fbm(seed + 3, *a, **k)
    line, dome, inside, out = relief(m); solid = np.maximum(line > 0, inside).astype(np.float32); edge = smooth(.02, .5, line)
    h = np.maximum(line, dome); near = np.exp(-out / .035); wide = np.exp(-out / .13)
    # ground: broad strokes of haze behind the mark, lit where the cast falls
    reach = crescent(seed, form); mist = .5 + .5 * q(3, 4, sx=1.4, sy=.9)
    bg = g0 + (g1 - g0) * np.clip(.04 + .60 * smooth(.25, .95, mist) * (1 - np.hypot(X - .5, Y - .52)) + .42 * reach * (.3 + mist), 0, 1.4)[..., None]
    bg = bg + G * (.09 * reach * mist + .055 * wide)[..., None]
    shadow = nd.shift(nd.gaussian_filter(solid, 9), (12, 9)); bg = bg * (1 - .55 * shadow * (1 - solid))[..., None]
    tones = lambda t: ramp(t, list(zip((0, .38, .74, 1), body)))
    crisp = np.zeros((S, S), np.float32); alpha = np.clip(solid * 1.0, 0, 1); alpha = nd.gaussian_filter(alpha, 1.)

    if school == 'fire':
        n = q(7, 4); src = nd.gaussian_filter(line, 1.2) * (.85 + .4 * n) + .35 * inside
        f = smear(src, 0, -3.6 - 1.4 * q(4, 2), 40, .945, q2(6, 3), 5.5); f = np.clip(f * (1.08 + .35 * q(12, 3, sx=1.3, sy=.6)), 0, 1.3)
        c = bg + ramp(f, [(0, '#000000'), (.16, '#3a0500'), (.38, '#c22c04'), (.62, '#ff8a16'), (.86, '#ffd060'), (1, '#fff2c0')]) * smooth(.05, .3, f)[..., None] * 1.15
        coal = tones(.25 + .62 * line + .16 * n); c = over(c, coal * 1.2, edge * .9); crisp = specks(seed, 46, (.0016, .0045), f + .02) * .8
    elif school in ('frost', 'crystal'):
        gap, who, v = cells(seed, 120 if school == 'frost' else 70); jag = m
        if school == 'frost': # rime grows off the mark in needles
            spikes = smear(line, v[..., 0] * 3.2, v[..., 1] * 3.2 - .3, 9, .86); jag = np.maximum(line, smooth(.42, .62, spikes) * .7); h = np.maximum(jag, dome); alpha = nd.gaussian_filter(np.maximum(solid, (jag > .3).astype(np.float32)), .9)
        n = normals(h, .055); n = n + v * (.42 if school == 'frost' else .6) * np.clip(h * 1.4, 0, 1)[..., None]; n /= np.linalg.norm(n, axis=-1, keepdims=True)
        k, s, b = light(n, 26, .9); t = .12 + .62 * k + .28 * h * (.5 + .5 * v[..., 2]) + .16 * b
        c = over(bg, tones(t) * 1.05 + G * (.28 * b)[..., None], alpha); c = c + hexrgb('#ffffff') * (s * alpha * .9)[..., None]
        c = c + G * (near * (1 - alpha) * .3)[..., None]; crisp = specks(seed, 40, (.0014, .004)) * .55 + smooth(.012, .0, gap) * alpha * .3
    elif school == 'storm':
        j = nd.map_coordinates(line, [Y * S + 7 * q(9, 4), X * S + 7 * q2(9, 4)], order=1); core = smooth(.35, .95, j)
        forks = np.zeros((S, S), np.float32); pts = np.argwhere(m[::4, ::4] > .6) * 4
        for i in range(7): # stray discharges leave the mark and die in the dark
            y, x = pts[r.integers(len(pts))]; a = np.arctan2(y - 256, x - 256) + r.normal(0, .5)
            for k in range(26):
                a += r.normal(0, .5); x2, y2 = x + 7 * np.cos(a), y + 7 * np.sin(a)
                for t in np.linspace(0, 1, 8):
                    xi, yi = int(x + (x2 - x) * t), int(y + (y2 - y) * t)
                    if 1 < xi < S - 2 and 1 < yi < S - 2: forks[yi - 1:yi + 1, xi - 1:xi + 1] = max(.2, 1 - k / 26)
                x, y = x2, y2; a = a * .8 + np.arctan2(y - 256, x - 256) * .2
        cloud = smooth(.1, .9, .5 + .5 * q(4, 5) + .2 * q2(9, 3)); c = bg * (.6 + .9 * cloud)[..., None]
        glowf = blur(np.maximum(j, forks), 11) + .6 * blur(j, 3); c = c + G * (.8 * glowf)[..., None]; c = over(c, tones(.25 + .3 * dome + .2 * cloud) * .8, inside * .55)
        c = over(c, tones(.55 + .5 * core), np.clip(core * 1.2, 0, 1)); crisp = blur(forks, .8) * .85 + specks(seed, 26, (.001, .003), near) * .8
    elif school in ('water', 'blood', 'poison'):
        slow = {'water': .5, 'blood': .75, 'poison': .85}[school]; pick = smooth(.15, .75, q(16, 1, sx=1, sy=.02)) # few columns run
        drip = smear(line * pick, 0, 3.2, 30, .955) if school != 'water' else smear(line * smooth(-.1, .6, q(6, 3)), 3 * q2(3, 2), 2.2 * q(3, 2), 20, .93)
        wet = np.maximum(line, smooth(.35, .7, drip) * slow); wet = nd.gaussian_filter(wet, 2.4); h = np.maximum(wet, dome * (1 + .12 * q(6, 3))); a = smooth(.16, .34, h)
        ripple = .06 * np.sin(40 * (Y + .03 * q(4, 3)) + 5 * q2(4, 2)) if school == 'water' else .03 * q(9, 3)
        n = normals(h + ripple * a, .075, 2.2); k, s, b = light(n, 42, 1.5); t = .1 + .55 * k + .22 * h + .25 * b
        c = over(bg, tones(t) + G * (.35 * b * a)[..., None], a) + hexrgb('#ffffff') * (s * a)[..., None]; c = c + G * (near * (1 - a) * .16)[..., None]
        if school == 'water': foam = smooth(.35, .8, q(26, 3) + .9 * np.exp(-((h - .3) / .12) ** 2)) * smooth(.05, .3, h); c = over(c, hexrgb('#e8fff8') * .95, foam * .75)
        if school == 'poison': # bubbles
            for i in range(15):
                y, x = (r.random(2) * [.75, .9] + [.2, .05]); rad = r.uniform(.012, .034); d = np.hypot(X - x, Y - y) / rad
                c = over(c, tones(.45 + .35 * (1 - d)) + 0, (d < 1) * .55 * smooth(1.02, .9, d)); crisp += .6 * np.exp(-((d - .93) / .09) ** 2) + .8 * np.exp(-(np.hypot(X - x + rad * .35, Y - y + rad * .4) / rad / .2) ** 2)
        crisp = crisp + specks(seed, 30, (.002, .006), wide) * .5
    elif school in ('earth', 'gravity'):
        gap, who, v = cells(seed, 95); rough = q(18, 4); crack = smooth(.016, .004, gap + .006 * q(30, 2))
        n = normals(h + .10 * rough * solid - .22 * crack * solid, .062, 1.1); n = n + v * .2 * solid[..., None]; n /= np.linalg.norm(n, axis=-1, keepdims=True)
        k, s, b = light(n, 12, .25); t = .08 + .8 * k + .10 * rough + .08 * v[..., 2]
        if school == 'gravity': # everything leans towards the mark's centre of mass
            rr = np.hypot(X - .5, Y - .5) + 1e-4; ring = np.exp(-((rr - .40 - .012 * q(5, 2)) / .014) ** 2) + .6 * np.exp(-((rr - .45) / .02) ** 2); bg = bg * (.25 + smooth(.0, .5, rr))[..., None] + G * (.9 * ring * (.5 + .5 * np.sin(np.arctan2(Y - .5, X - .5) + 2.2)))[..., None]
        c = over(bg, tones(t), alpha) + (s * alpha)[..., None]; c = c + G * (crack * solid * (.55 if school == 'earth' else .9) * smooth(.25, -.5, Y - .75))[..., None]
        chips = specks(seed, 34, (.004, .010), np.exp(-out / .06) * (out > .015) * (.3 + Y)); c = over(c, tones(.35 + .4 * q(20, 2)), smooth(.3, .5, chips)); crisp = .09 * rough * solid
    elif school in ('wind', 'motion'):
        if school == 'wind': a = np.arctan2(Y - .5, X - .5); rr = np.hypot(X - .5, Y - .5) + .1; dx, dy = 4.4 * -np.sin(a + .35), 4.4 * np.cos(a + .35)
        else: dx, dy = np.full((S, S), -4.6, np.float32), np.full((S, S), 2.2, np.float32)
        streak = .55 + .75 * q(40, 2, sx=1, sy=.5) if school == 'motion' else .7 + .6 * q(14, 3)
        t = smear(line * streak, dx, dy, 34, .95); air = t * (.5 + .5 * q(22, 2)); c = bg + G * (.75 * np.clip(air, 0, 1))[..., None]
        n = normals(h, .05); k, s, b = light(n, 20, .6); c = over(c, tones(.2 + .72 * k + .2 * line), alpha * np.where(inside, .72, 1)) + (s * alpha)[..., None]
        crisp = specks(seed, 34, (.0016, .004), t, (np.arctan2(-2.2, 4.6), 4) if school == 'motion' else None) * .6
    elif school == 'nature':
        bark = q(26, 3, sx=.5, sy=1.6); n = normals(h + .16 * bark * solid, .07, 1.2); k, s, b = light(n, 10, .12); c = over(bg, tones(.1 + .78 * k + .12 * bark), alpha)
        moss = smooth(.15, .6, q2(9, 4) + .5 * (n[..., 1] < -.2)) * alpha; c = over(c, ramp(.25 + .7 * k, [(0, '#12240a'), (.5, '#4d8a24'), (1, '#c8ee7a')]), moss * .85)
        pts = np.argwhere((m[::4, ::4] > .5) & (nd.binary_erosion(m[::4, ::4] > .5) == 0)) * 4 / S
        for i in range(26): # leaves along the bough
            y, x = pts[r.integers(len(pts))]; a = np.arctan2(y - .5, x - .5) + r.normal(0, .8); ln = r.uniform(.035, .07); u = ((X - x) * np.cos(a) + (Y - y) * np.sin(a)) / ln; w = (-(X - x) * np.sin(a) + (Y - y) * np.cos(a)) / ln
            leaf = smooth(0, .06, u) * smooth(1, .94, u) * smooth(1, .8, np.abs(w) / (np.sin(np.pi * np.clip(u, 0, 1) ** .8) * .3 + 1e-3)); tone = r.uniform(.35, .85); side = .22 * np.sign(w) * np.sign(np.cos(a) + .01)
            c = over(c * (1 - .35 * nd.shift(leaf, (4, 3)))[..., None], ramp(np.clip(tone + side + .2 * u, 0, 1), [(0, '#163408'), (.45, '#3f8a1e'), (.8, '#a5dc4c'), (1, '#efffb0')]), leaf); crisp += leaf * .25 * np.exp(-(w / .03) ** 2)
        c = c + G * (near * (1 - alpha) * .22)[..., None]; crisp += specks(seed, 22, (.002, .005), wide) * .5
    elif school in ('light', 'holy'):
        cx, cy = .5, .5; a = np.arctan2(Y - cy, X - cx); rr = np.hypot(X - cx, Y - cy); rays = smear(nd.gaussian_filter(m, 2), (X - cx) * 26, (Y - cy) * 26, 24, .94)
        fan = smooth(.2, .9, .5 + .5 * np.sin(a * (14 if school == 'light' else 9) + 2 * q(3, 2))) * np.exp(-rr / .38)
        c = bg + G * (.24 * rays * (1 - solid) + .15 * fan * (.4 + mist))[..., None]
        if school == 'holy': halo = np.exp(-((np.hypot(X - .5, Y - .47) - .40) / .012) ** 2); c = c + G * (.95 * halo * (.55 + .45 * np.sin(a * 2 + 1)))[..., None]
        vein = smooth(.06, .0, np.abs(q(6, 5))) if school == 'holy' else 0; n = normals(h, .06); k, s, b = light(n, 30, 1.0); t = .18 + .72 * k + .14 * line - .16 * vein
        c = over(c, tones(t), alpha) + (s * alpha)[..., None] * hexrgb('#fff6d8'); c = c + G * (.25 * b * alpha)[..., None]
        if school == 'holy': c = over(c, ramp(.25 + .7 * k, [(0, '#5a3208'), (.6, '#dc9c30'), (1, '#fff0a8')]), edge * np.exp(-((line - .35) / .2) ** 2))
        crisp = specks(seed, 26, (.0015, .004), wide) * .7
    elif school == 'cosmic':
        neb = ramp(.5 + .45 * q(3, 5) + .15 * q2(8, 3), [(0, '#050318'), (.35, '#22127a'), (.6, '#8a2fb0'), (.8, '#3f9ad8'), (1, '#e8f4ff')]); n = normals(h, .05); k, s, b = light(n, 30, .7)
        c = bg + neb * .25; c = over(c, neb * (1.0 + .6 * k)[..., None] + tones(.2 + .5 * k) * .45, alpha); rim = np.exp(-((line - .22) / .2) ** 2) * (line > 0)
        c = c + G * (.95 * rim + .5 * near * (1 - solid))[..., None] + (s * alpha)[..., None]; stars = specks(seed, 90, (.0009, .0026)); crisp = stars * .85 + specks(seed + 1, 5, (.004, .006)) * .9
    elif school == 'shadow':
        sm = smear(nd.gaussian_filter(m, 3), 2.6 * q(3, 3), -2.4 + 1.6 * q2(3, 2), 32, .95, q(7, 3), 4); fog = smooth(.1, .8, sm * (.8 + .5 * q(6, 4)))
        c = bg * 1.4 + G * (.30 * wide + .34 * reach * mist)[..., None]; c = over(c, hexrgb('#0a0614'), fog * .8); n = normals(h, .06); k, s, b = light(n, 16, .5)
        c = over(c, tones(.08 + .5 * k + .16 * q(9, 3) * solid), alpha); rim = np.exp(-((line - .3) / .24) ** 2) * (line > 0); c = c + G * (rim * (.75 + 1.2 * np.clip(n @ R, 0, 1) + .35 * k))[..., None] + (s * alpha * .5)[..., None]; crisp = specks(seed, 22, (.0015, .004), fog) * .4
    elif school == 'void':
        gap, who, v = cells(seed, 110); pull = smooth(.02, .16, out + .05 * v[..., 0]); shard = smooth(.004, .012, gap) # the ground is breaking up around the hole
        c = bg * 1.7 * (.35 + .65 * shard * (.7 + .4 * v[..., 2]))[..., None] * (.3 + .7 * pull)[..., None]; c = c + G * (.55 * near + (1 - shard) * wide * .9)[..., None]
        c = over(c, hexrgb('#020106'), alpha); rim = np.exp(-((line - .16) / .16) ** 2) * (line > 0); c = c + tones(.9)[..., :] * (1.1 * rim)[..., None]; c = c + G * (.18 * inside * (1 + q(5, 4)))[..., None]; crisp = specks(seed, 26, (.0012, .0035), wide) * .6
    elif school == 'arcane':
        a = np.arctan2(Y - .5, X - .5); rr = np.hypot(X - .5, Y - .5); circle = np.exp(-((rr - .445) / .006) ** 2) + np.exp(-((rr - .385) / .004) ** 2) + smooth(.004, .001, np.abs(rr - .415) - .014) * smooth(.3, .6, np.sin(a * 34) + .5 * np.sin(a * 13 + seed)) * .7
        c = bg + G * (.75 * circle * (.6 + .4 * q(3, 2)))[..., None]; n = normals(h, .06); k, s, b = light(n, 34, 1.1); c = over(c, tones(.15 + .62 * k + .2 * h), alpha) + (s * alpha)[..., None]
        c = c + G * (.32 * near * (1 - solid) + .4 * b * alpha)[..., None]; crisp = specks(seed, 40, (.0014, .004), wide) * .8
    elif school == 'illusion':
        c = bg; film = .5 + .5 * np.sin(9 * h + 7 * X + 5 * Y + 2 * q(3, 3))
        for off, tint, w in ((-26, '#58e0ff', .5), (26, '#ff5ac0', .5)): ghost = nd.shift(nd.gaussian_filter(np.maximum(line, .45 * dome), 1.5), (off * .3, off)); c = c + hexrgb(tint) * (w * ghost)[..., None]
        n = normals(h, .055); k, s, b = light(n, 30, 1.1); pearl = np.stack([.55 + .45 * np.cos(6.28 * (film + p)) for p in (0, .33, .62)], -1); c = over(c, tones(.2 + .7 * k) * (.55 + .75 * pearl), alpha) + (s * alpha)[..., None]; c = c + G * (.35 * near * (1 - solid))[..., None]; crisp = specks(seed, 26, (.0014, .004), wide) * .6
    elif school in ('time', 'sound'):
        a = np.arctan2(Y - .5, X - .5); rr = np.hypot(X - .5, Y - .5); n0 = q(10, 3)
        if school == 'time': teeth = .455 + .018 * np.sign(np.sin(a * 24)); wheel = smooth(.006, 0, np.abs(rr - teeth + .02) - .02) + smooth(.004, 0, np.abs(rr - .36) - .008) + smooth(.006, 0, np.abs(np.sin(a * 3) * rr) - .008) * (rr < .36); c = over(bg, ramp(.2 + .3 * n0 + .25 * (1 - Y), [(0, '#140c04'), (.6, '#6a4818'), (1, '#c08a3c')]) * .8, np.clip(wheel, 0, 1) * .75)
        else: wave = .5 + .5 * np.cos(rr * 74 - 1.4 * q(3, 2)); c = bg + G * (.34 * wave ** 3 * np.exp(-rr / .36))[..., None]
        brushm = .1 * q(70, 2, sx=.12, sy=1); n = normals(h + .05 * n0 * solid, .062, 1.3); k, s, b = light(n, 26, 1.0); patina = smooth(.35, .8, n0) * alpha
        shade = nd.shift(nd.gaussian_filter(solid, 7), (10, 8)); c = c * (1 - .5 * shade * (1 - solid))[..., None]; c = over(c, tones(.1 + .8 * k + brushm), alpha) + (s * alpha)[..., None] * hexrgb('#fff0c8'); c = over(c, hexrgb('#3f6f5a') * (.35 + .8 * k)[..., None], patina * (.4 if school == 'time' else .12)); c = c + hexrgb('#ff9a40') * (.3 * b * alpha)[..., None]; crisp = specks(seed, 20, (.0014, .004), wide) * .5
    elif school in ('tech', 'force'):
        c = bg
        if school == 'tech': gx, gy = np.abs((X * 16) % 1 - .5), np.abs((Y * 16) % 1 - .5); grid = smooth(.46, .5, np.maximum(gx, gy)) * smooth(-.2, .8, q(3, 3)); c = c + G * (.28 * grid)[..., None]
        else: rr = np.hypot(X - .5, Y - .5) + .02 * q(6, 3); a = np.arctan2(Y - .5, X - .5); shock = np.exp(-((rr - .42) / .018) ** 2) + .6 * np.exp(-((rr - .34) / .03) ** 2); spoke = smooth(.8, 1, np.sin(a * 17 + 3 * q(4, 2))) * smooth(.24, .5, rr); c = c + G * (.42 * shock + .3 * spoke)[..., None]
        wear = q(30, 3, sx=1.4, sy=.3); n = normals(h + .04 * wear * solid, .066, 1.2); k, s, b = light(n, 22, 1.0); c = over(c, tones(.08 + .8 * k + .09 * wear), alpha) + (s * alpha)[..., None]
        lit = np.exp(-((line - 1) / .16) ** 2) * (line > .7) if school == 'tech' else smooth(.012, .002, cells(seed, 60)[0]) * solid; c = c + G * (1.0 * lit + .5 * blur(lit, 7))[..., None] * (1.1 if school == 'tech' else .8); c = c + G * (.25 * near * (1 - solid))[..., None]; crisp = specks(seed, 18, (.0014, .0035), wide) * .6
    return c, crisp

def tinted(c, accent, school, amount=.34):
    """Lean the whole tile towards the technique's own accent, keeping its values."""
    a = hexrgb(accent); g = hexrgb(P[school][3]); shift = (a + .06) / (g + .06); shift = shift / (shift @ np.array([.3, .6, .1])); return c * (1 + amount * (np.clip(shift, .55, 1.7) - 1))

def paint(item):
    seed = zlib.crc32(item['id'].encode()); work = item['work']
    if item.get('seal'):
        school = {1: 'fire', 2: 'frost', 3: 'storm', 4: 'water', 5: 'earth', 6: 'wind', 7: 'nature', 8: 'poison', 9: 'light', 10: 'cosmic', 11: 'shadow', 12: 'blood', 13: 'arcane', 14: 'time', 15: 'tech'}[int(item['oath'][-2:])]
        m = np.asarray(Image.open(f"{work}/{item['mask']}").convert('L'), np.float32) / 255; mark = frame(m, .78)
        # Fifteen crests, one hand: pale brass inlay on enamel of the covenant's colour, so a crest is never read as a technique.
        ground, haze, body, glow = P[school]; mist = .5 + .5 * fbm(seed, 4, 5, sx=1.4); c = hexrgb(ground) * 1.4 + (hexrgb(haze) * .75 + hexrgb(glow) * .14) * np.clip(.35 + .75 * mist * (1.25 - 1.5 * np.hypot(X - .44, Y - .4)), 0, 1.3)[..., None]
        rim = np.exp(-((np.maximum(np.abs(X - .5), np.abs(Y - .5)) - .455) / .006) ** 2); c = c + hexrgb('#c9a460') * (.45 * rim)[..., None]
        line, dome, inside, out = relief(mark, .024); a = np.clip(nd.gaussian_filter((line > 0).astype(np.float32), .9), 0, 1); drop = nd.shift(nd.gaussian_filter((line > 0).astype(np.float32), 6), (10, 7)); c = c * (1 - .6 * drop * (1 - a))[..., None]
        c = over(c, c * .55 + hexrgb(glow) * .16, inside * .8); k, s, b = light(normals(line + .05 * fbm(seed, 26, 3) * a, .05, 1.2), 26, .7)
        return finish(over(c, ramp(.22 + .72 * k, [(0, '#5a3a18'), (.35, '#c79a56'), (.7, '#f4e0b4'), (1, '#fffdf2')]), a) + (s * a)[..., None], None, 3, 256, .35, seed)
    school = item['school']
    if item['atelier']: # the sculpture itself, cut out of the pack's own scene, on its school's ground
        dark, pale = (np.asarray(Image.open(f"{work}/atelier/{item['id'].split('/')[1]}-{k}.png").convert('RGB'), np.float32) / 255 for k in ('black', 'white'))
        a = np.clip(1 - (pale - dark).mean(-1), 0, 1); art = dark ** 2.2; peak = art.max(-1, keepdims=True); art = art * (1 + .7 * (1 - peak))
        c, crisp = element(school, seed, (np.hypot(X - .5, Y - .5) < .004).astype(np.float32), item['shape']); G = hexrgb(P[school][3])
        body = np.maximum(a, smooth(.02, .3, peak[..., 0])); out = nd.distance_transform_edt(body < .4).astype(np.float32) / S; drop = nd.shift(nd.gaussian_filter(a, 10), (12, 8))
        c = c * (1 - .6 * drop)[..., None] + G * (.22 * np.exp(-out / .03) + .06 * np.exp(-out / .13))[..., None]
        return finish(c * (1 - a)[..., None] + art * 1.5, None, 2, 256, .45, seed)
    m = np.asarray(Image.open(f"{work}/{item['mask']}").convert('L'), np.float32) / 255
    c, crisp = element(school, seed, frame(m, .84), item['shape']); c = tinted(c, item['accent'], school); return finish(c, crisp, 3, 256, .5, seed)

def frame(m, size):
    """Centre the mark and bring every one to the same optical size, whatever box its author drew it in."""
    ys, xs = np.where(m > .4); cy, cx = (ys.min() + ys.max()) / 2, (xs.min() + xs.max()) / 2; k = max(np.ptp(ys), np.ptp(xs)) / (S * size); k = np.clip(k, .7, 1.35)
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32); return np.clip(nd.map_coordinates(m, [(yy - S / 2) * k + cy, (xx - S / 2) * k + cx], order=1), 0, 1).astype(np.float32)

def sheet(tiles, columns, pad=4):
    """Cells with their own edge repeated round them, so neither filtering nor rounding can pull in a neighbour."""
    c = 256 + 2 * pad; rows = -(-len(tiles) // columns); out = np.zeros((rows * c, columns * c, 3), np.uint8)
    for i, t in enumerate(tiles): y, x = i // columns * c, i % columns * c; out[y:y + c, x:x + c] = np.pad(t, ((pad, pad), (pad, pad), (0, 0)), mode='edge')
    return Image.fromarray(out)

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('work'); ap.add_argument('--preview'); ap.add_argument('--jobs', type=int, default=3); ap.add_argument('--quality', type=int, default=80); o = ap.parse_args()
    items = json.load(open(f'{o.work}/icons.json')); [i.update(work=o.work) for i in items]
    if o.preview == 'schools': seen = {}; [seen.setdefault(i['school'], []).append(i) for i in items if not i.get('seal') and not i['atelier']]; items = [x for v in seen.values() for x in v[::max(1, len(v) // 5)][:5]]
    elif o.preview == 'atelier': items = [i for i in items if i.get('atelier')]
    elif o.preview: w = o.preview.split(','); items = [i for i in items if i['id'] in w or i.get('school') in w or i['id'].split('/')[0] in w or (o.preview == 'seals' and i.get('seal'))]
    with Pool(o.jobs) as pool: tiles = pool.map(paint, items, chunksize=4)
    if o.preview == 'seals': sheet(tiles, 5).save(f'{ROOT}/game/public/ui/covenant-seals.webp', quality=86, method=6)
    if o.preview: sheet(tiles, 10).save(f'{o.work}/preview.png'); sys.exit()
    os.makedirs(f'{ROOT}/game/public/assets/icons', exist_ok=True); by = {}
    for i, t in zip(items, tiles): by.setdefault('seals' if i.get('seal') else i['oath'], []).append((i, t))
    sheet([t for _, t in by.pop('seals')], 5).save(f'{ROOT}/game/public/ui/covenant-seals.webp', quality=86, method=6); table = {}
    for oath, cells_ in sorted(by.items()):
        sheet([t for _, t in cells_], 8).save(f'{ROOT}/game/public/assets/icons/{oath}.webp', quality=o.quality, method=6)
        table[oath] = [i['id'] for i, _ in cells_]
    with open(f'{ROOT}/game/src/ui/ability-cells.js', 'w') as f:
        f.write('// Generated by tools/art/paint_icons.py. One painted sheet per Oath (public/assets/icons/oath-NN.webp, eight columns);\n// a technique keeps the cell it was painted in, so catalogue growth can never shift a picture onto another.\nexport const ABILITY_SHEETS = Object.freeze(' + json.dumps(table, indent=1) + ');\n')
