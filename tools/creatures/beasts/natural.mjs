// The fifteen animals nobody fights (canon: creature-oNN-natural). One per realm, each with its own plan of body.
import { FINISH as F, V, add, ball, block, clamp, dice, leaf, mix, mul, skin, smooth, sub, tone, tube, turn, unit } from './forge.mjs';
import { animal } from './animal.mjs';
import { bird } from './bird.mjs';

const stripe = (v, n, sharp = .5) => smooth(1 - sharp, 1, Math.sin(v * n) * .5 + .5);
/** Hair or reed in tufts along a line of points on the body. */
function fringe({ part }, rows, { bone = 'auto', col = 'mane', fin = F.mane, n = 12, long, wide, dir, bend = .5, seed = 1, fine = false, away = .25 }) {
  const r = dice(seed); rows.forEach((at, i) => { for (let q = 0; q < n / rows.length; q++) { const j = [(r() - .5) * wide * 2.2, (r() - .5) * wide * .5, (r() - .5) * wide * 2.2], d = unit(add(dir(at, i / rows.length), [(r() - .5) * away, (r() - .5) * away, (r() - .5) * away])), l = long * (.7 + r() * .6); part(bone, mix([0, 0, 0], typeof col === 'string' ? tone(col.startsWith('#') ? col : '#000000') : col, 1), fin, (k) => leaf(add(at, j), d, [Math.sign(at[0]) || (r() - .5), .2, .1], l, wide * (.8 + r() * .5), { bend, seg: k > .6 ? 3 : 2, across: 1, tip: .08, cup: .2, thick: .25 }), { fine: fine || q % 2 === 1 }); } });
}
const line = (a, b, n) => Array.from({ length: n }, (_, i) => mix(a, b, n > 1 ? i / (n - 1) : 0));

export const NATURAL = {
  // 01: six legs under a back of cooled slag; two great digging claws in front.
  'slag-burrower': () => animal({
    id: 'slag-burrower', H: .5, R: .5, L: .86, size: 1, melt: .08, chest: [.23, .2], belly: [.25, .19], rump: [.21, .18], neck: { len: .16, ang: -.05, r0: .13, r1: .105, bow: 0, rise: -.1, out: .8 }, head: { len: .3, r: .105, muz: .05, drop: .32, wide: 1.05, flat: 1.25 },
    tail: { len: .3, n: 3, r0: .085, r1: .025, ang: -.35 }, foot: { plan: 'sole', kind: 'paw', r: .07, toes: 3, claw: .5 }, limb: [.1, .062, .046, .04], haunch: 1.05, eye: { r: .17, along: .34, rise: .45 }, ear: { len: .07, wide: .06, out: 1, up: .6 },
    legs: [{ at: 'fore', z: .36, w: .17, r: [.13, .09, .07, .06], foot: { r: .1, toes: 4, claw: 1.5, splay: .6 } }, { at: 'mid', z: -.02, w: .18 }, { at: 'hind', z: -.38, w: .16 }],
    coat: { coat: '#6d4a3a', belly: '#a5825f', back: '#3a2b27', leg: '#4a332b', hoof: '#1d1a19', mane: '#57392c', face: '#5a3d31', nose: '#2a1712', lid: '#3a2720', eye: '#1a0d08' }, feed: null, move: { lie: .3 },
    extra(a) { const r = dice(11);
      for (const [row, n, x] of [[0, 7, 0], [1, 6, .15], [-1, 6, -.15], [2, 5, .25], [-2, 5, -.25]]) for (let i = 0; i < n; i++) { const z = .42 - (i + (row % 2 ? .5 : 0) * .9) * .135, p = a.flank(x * (1 - Math.abs(z) * .5), z), w = .15 + r() * .05, out = unit([x * 2.6, 1, -.1]); a.part('auto', mix(tone('#3b3331'), tone('#8a5b43'), r() * .55), F.stone, (d) => leaf(add(p, mul(out, -.012)), unit([x * .5 * (r() * .4 + .8), .3 + r() * .22, -1]), out, .17 + r() * .07, w, { cup: -.28, bend: -.3, seg: d > .6 ? 4 : 2, across: d > .6 ? 2 : 1, tip: .35, thick: .5, belly: .5 })); if (i % 2 && !row) a.part('auto', '#e06a24', F.lamp, () => leaf(add(p, mul(out, -.004)), [0, .2, -1], [0, 1, 0], .1, .03, { cup: 0, seg: 2, across: 1 }), { fine: true }); } },
  }),
  // 02: a heavy coat on padded feet, antlers that branch flat like a hand to sweep the snow.
  'rime-grazer': () => animal({
    id: 'rime-grazer', H: 1.3, R: 1.2, L: 1.16, size: 1.5, melt: .07, chest: [.27, .36], belly: [.3, .34], rump: [.25, .28], hump: .17, neck: { len: .5, ang: .42, r0: .25, r1: .15, bow: .18, rise: .2 }, head: { len: .5, r: .15, muz: .088, drop: .62, brow: 1 },
    tail: { len: .2, n: 2, r0: .06, r1: .04, ang: -.9, brush: .03, col: 'belly' }, foot: { plan: 'hoof', kind: 'paw', r: .12, toes: 2, splay: .5, toe: .42, reach: .8 }, limb: [.15, .085, .06, .062], ear: { len: .17, wide: .09, out: 1.1, up: .25, cup: .6 }, feed: null,
    coat: { coat: '#a59a8c', belly: '#e9e6df', back: '#7a7068', leg: '#6b6058', hoof: '#3c3a3b', mane: '#f1efe9', face: '#8b8075', sock: '#ded9d0', nose: '#3a3130', lid: '#4c443e', eye: '#1c1310' }, move: { lie: .44, lift: 1.1 },
    extra(a) { const M = tone('#eceae3'), r = dice(5);
      fringe(a, line(V(0, .72, .62), V(0, 1.0, .84), 4).concat(line(V(.1, .76, .66), V(.12, .95, .8), 3), line(V(-.1, .76, .66), V(-.12, .95, .8), 3)), { n: 20, long: .3, wide: .09, col: M, dir: () => [0, -1, .12], bend: .3, seed: 3 });
      for (const s of [1, -1]) fringe(a, line(V(s * .25, .62, .35), V(s * .24, .62, -.5), 7), { n: 14, long: .2, wide: .1, col: mix(M, tone('#a59a8c'), .35), dir: () => [s * .12, -1, -.15], bend: .2, seed: 7 });
      for (const s of [1, -1]) { const b = a.onHead(.02, .75, s * .5), H = (...q) => add(b, [s * q[0], q[1], q[2]]), horn = '#8f8272', ice = '#cfe6ee', beam = [H(0, 0, 0), H(.16, .16, -.1), H(.34, .36, -.16), H(.42, .62, -.06), H(.38, .84, .1)];
        a.part('head', horn, F.horn, (d) => tube(beam, [.034, .032, .028, .024, .01], { seg: d > .6 ? 7 : 4, smoothness: d > .6 ? 3 : 1 }));
        for (const [i, d, l] of [[1, [.1, .35, 1], .26], [2, [.6, .5, .5], .26], [3, [.75, .6, .2], .24], [3, [-.2, .8, .7], .26], [4, [.5, .8, .1], .16]]) { const e = unit([s * d[0], d[1], d[2]]), p = beam[i]; a.part('head', horn, F.horn, () => tube([p, add(p, mul(e, l * .55)), add(add(p, mul(e, l)), [0, .03, 0])], [.022, .018, .004], { seg: 5 })); a.part('head', ice, F.web, () => tube([add(p, mul(e, l * .6)), add(add(p, mul(e, l * 1.02)), [0, .03, 0])], [.02, .006], { seg: 5 }), { fine: true }); }
        const br = unit([s * -.1, -.25, 1]), p = H(.03, .05, .02), q = add(p, mul(br, .26)); a.part('head', horn, F.horn, () => tube([p, mix(p, q, .5), q], [.026, .024, .02], { seg: 5 })); a.part('head', horn, F.horn, () => leaf(mix(p, q, .72), br, [s, .1, 0], .17, .17, { cup: .1, bend: .2, tip: .5, thick: .2, across: 2, seg: 3 })); } void r; },
  }),
  // 03: a kite whose wings are jointed copper blades.
  'copper-kite': () => bird({ id: 'copper-kite', span: 2.3, size: 1, body: [.15, .42], leg: .24, neck: .16, head: .085, beak: [.13, .035, .5], talon: 1, tail: { n: 7, len: .46, wide: .1, fork: .45 }, segments: 3, blades: 9, chord: .36,
    coat: { coat: '#5b4a3f', belly: '#cbb08a', back: '#3b3431', wing: '#b06a36', wing2: '#3f6a63', tip: '#26211f', beak: '#2c2724', leg: '#c89a4a', eye: '#d98a1e', crest: '#3f7a70' }, metal: true, crest: 5 }),
  // 04: reeds growing down its spine, splayed feet, a muzzle like a shovel.
  'reedback-grazer': () => animal({
    id: 'reedback-grazer', H: .95, R: .98, L: .98, size: 1.2, melt: .08, chest: [.29, .31], belly: [.34, .32], rump: [.28, .28], neck: { len: .36, ang: .12, r0: .22, r1: .16, bow: .1, rise: .05 }, head: { len: .46, r: .15, muz: .125, drop: .38, wide: .95, flat: 1.3, lift: .06 },
    tail: { len: .32, n: 3, r0: .05, r1: .02, ang: -1.1, col: 'leg' }, foot: { plan: 'hoof', kind: 'hoof', r: .105, split: .72 }, limb: [.15, .085, .062, .058], ear: { len: .15, wide: .1, out: 1.2, up: .15, cup: .7 }, eye: { r: .14, along: .36, rise: .5 },
    coat: { coat: '#6f6a4c', belly: '#c5b994', back: '#474a33', leg: '#3d3b2d', hoof: '#2b2823', mane: '#8a8a4a', face: '#5b573f', sock: '#2c2b22', nose: '#4b3b35', lid: '#3a3829', eye: '#1b140d', chin: '#b9ab86' }, feed: null, move: { lie: .4 },
    marks: (p, n, c) => ({ c: mix(c, tone('#a39c70'), stripe(p[2] * 1 + Math.sin(p[1] * 9) * .05, 23, .35) * smooth(.45, .75, p[1]) * .45) }),
    extra(a) { const r = dice(21); for (let i = 0; i < 46; i++) { const t = i / 45, z = .62 - t * 1.22, x = (r() - .5) * .16, p = a.flank(x, z), l = (.2 + .2 * Math.sin(Math.PI * Math.min(1, t * 1.15 + .1))) * (.75 + r() * .5), d = unit([x * 2.2 + (r() - .5) * .25, 1, -.55 - r() * .35]); a.part('auto', mix(tone('#58662f'), tone('#b9a457'), r()), F.bark, (q) => leaf(add(p, mul(d, -.02)), d, [0, .4, 1], l, .034 + r() * .016, { bend: -.55, cup: .35, seg: q > .6 ? 4 : 2, across: 1, tip: .05, thick: .5, belly: .3 }), { fine: i % 3 === 0 }); if (i % 9 === 4) { const at = (k) => add(p, [d[0] * l * k, d[1] * l * k, d[2] * l * k]); a.part('auto', '#7d8a45', F.bark, () => tube([at(0), at(.95)], [.006, .005], { seg: 4 })); a.part('auto', '#5f3d22', F.mane, () => tube([at(.78), at(.84), at(1.02), at(1.08)], [.006, .019, .017, .003], { seg: 6 })); } } },
  }),
  // 05: hands for shovels, hardly any eyes, a jaw that listens through the ground.
  'resonance-mole': () => animal({
    id: 'resonance-mole', H: .36, R: .33, L: .44, size: .6, melt: .1, chest: [.19, .17], belly: [.18, .16], rump: [.155, .145], neck: { len: .08, ang: -.02, r0: .14, r1: .115, bow: 0, rise: -.1, out: .55 }, head: { len: .25, r: .098, muz: .034, drop: .22, wide: 1, flat: 1 },
    tail: { len: .13, n: 2, r0: .03, r1: .014, ang: -.1, col: 'nose' }, foot: { plan: 'sole', kind: 'paw', r: .045, toes: 4, claw: .7, col: 'claw' }, limb: [.07, .045, .035, .03], haunch: 1, eye: { r: .1, along: .34, rise: .55 },
    legs: [{ at: 'fore', z: .17, w: .17, spread: 1.6, r: [.09, .075, .07, .07], foot: { r: .098, toes: 5, claw: .95, splay: 1.05, toe: .24 } }, { at: 'hind', z: -.18, w: .09 }],
    coat: { coat: '#4b4450', belly: '#8d8291', back: '#332e3b', leg: '#b9948c', hoof: '#e4d6c4', claw: '#e7dccb', face: '#4b4450', nose: '#d99a94', chin: '#c3b1b4', lid: '#2c2833', eye: '#0e0b10' }, move: { lie: .2, run: 'trot4' },
    extra(a) { const r = dice(9); for (let i = 0; i < 9; i++) { const t = i / 8 * Math.PI * 2, p = a.onHead(1.0, -.24), d = unit([Math.cos(t), Math.sin(t), .9]); a.part('head', '#e0a39a', F.hide, () => tube([p, add(p, mul(d, .03)), add(p, mul(unit(add(d, [0, 0, .5])), .052))], [.009, .008, .003], { seg: 4 }), { fine: i % 2 === 1 }); }
      for (const s of [1, -1]) for (let i = 0; i < 4; i++) a.part('jaw', '#9c7fc4', F.horn, () => block(a.onHead(.4 + i * .1, -.84 + i * .02, s * (.3 - i * .04)), [.02, .016, .018], { bevel: .3 }), { fine: true });
      for (let i = 0; i < 7; i++) { const z = .2 - i * .066, p = a.back(z); a.part('auto', mix(tone('#7d62ab'), tone('#b9a1da'), r()), F.stone, () => turn(add(p, [0, -.012, 0]), [(r() - .5) * .5, 1, -.4], [[.018, 0], [.02, .016], [.012, .034], [0, .04]], { seg: 6 }), { fine: i % 2 === 1 }); } },
  }),
  // 06: a climber with sails of feather from wrist to ankle.
  'sail-climber': () => animal({
    id: 'sail-climber', H: .5, R: .56, L: .5, size: .8, melt: .07, chest: [.115, .13], belly: [.1, .115], rump: [.11, .125], neck: { len: .15, ang: .55, r0: .085, r1: .065, bow: .1 }, head: { len: .2, r: .088, muz: .034, drop: .28, wide: 1, brow: 1 },
    tail: { len: .82, n: 6, r0: .034, r1: .016, ang: .35, curl: .32, brush: .022, tip: 2 }, foot: { plan: 'paw', kind: 'paw', r: .05, toes: 4, claw: .7, reach: 1.5, splay: .8, toe: .24 }, limb: [.065, .038, .028, .026], eye: { r: .27, along: .36, rise: .3, col: 'iris' }, ear: { len: .1, wide: .075, out: .8, up: .8 },
    coat: { coat: '#8f8a86', belly: '#f2ece0', back: '#6a6a70', leg: '#3f3d42', hoof: '#26242a', mane: '#dcd6cb', tip: '#33313a', face: '#d9d2c6', nose: '#2b2526', lid: '#2e2b31', eye: '#1a1414', iris: '#c98a2b' }, move: { run: 'bound4', lie: .28, tailUp: .5, stride: 1.15 },
    extra(a) { const r = dice(4);
      for (const s of [1, -1]) { const fore = a.legs[s > 0 ? 'leg0L' : 'leg0R'], hind = a.legs[s > 0 ? 'leg1L' : 'leg1R'], A = a.bones[fore.bones[1]].slice(1), B = a.bones[hind.bones[1]].slice(1);
        for (let i = 0; i < 8; i++) { const t = i / 7, root = a.flank(s * .1, .2 - t * .36, .42), low = add(mix(A, B, t), [s * .05, -.03 - .05 * Math.sin(Math.PI * t), 0]); const d = sub(low, root), l = Math.hypot(...d); a.part(t < .25 ? fore.bones[0] : t > .8 ? hind.bones[0] : 'auto', mix(tone('#e9e2d2'), tone('#6f93a8'), (i % 2) * .5 + r() * .2), F.web, (q) => leaf(add(root, mul(unit(d), -.02)), d, [s, .15, 0], l * 1.25, .1, { cup: .12, bend: -.2, seg: q > .6 ? 4 : 2, across: 1, tip: .18, thick: .16 })); } }
      for (let i = 0; i < 5; i++) a.part('head', i % 2 ? '#6f93a8' : '#e9e2d2', F.web, () => leaf(a.onHead(.02 - i * .05, .7, 0), unit([(i - 2) * .12, .8, -.75]), [0, .5, 1], .13 - i * .008, .035, { bend: -.5, seg: 3, across: 1 }), { fine: i > 2 }); },
  }),
  // 07: a neck for the canopy and a coat that seeds cling to.
  'seed-browser': () => animal({
    id: 'seed-browser', H: 1.5, R: 1.3, L: .96, size: 2, melt: .05, chest: [.24, .31], belly: [.25, .28], rump: [.22, .25], neck: { len: 1.2, ang: 1.02, r0: .22, r1: .095, bow: .1, rise: .3 }, head: { len: .42, r: .115, muz: .058, drop: .42 },
    tail: { len: .62, n: 4, r0: .04, r1: .03, ang: -1.25, tip: 1 }, foot: { plan: 'hoof', kind: 'hoof', r: .078 }, limb: [.15, .08, .052, .05], ear: { len: .2, wide: .095, out: 1.1, up: .35, cup: .7 }, eye: { r: .19 },
    coat: { coat: '#8a5f34', belly: '#dcc79a', back: '#5c6a34', leg: '#cbb083', hoof: '#33281d', mane: '#64793a', face: '#9a7040', sock: '#e8dcc0', nose: '#3a2a22', lid: '#3f2d1c', eye: '#170f09', tip: '#5d6d31' }, move: { lie: .46, proud: .5 },
    marks: (p, n, c, f) => ({ c: /hips|leg1|spine/.test(f.bone) ? mix(c, tone('#f0e4c8'), stripe(p[1] * 1 + p[2] * .5, 34, .42) * smooth(.95, .6, p[1]) * .85) : /neck/.test(f.bone) ? mix(c, tone('#4f5f2c'), smooth(.2, .9, -n[2]) * .6) : c }),
    extra(a) { const r = dice(31), B = (n) => a.bones[n].slice(1), N = [B('neck1'), B('neck2'), B('head')];
      for (let i = 0; i < 26; i++) { const t = i / 25, p0 = t < .5 ? mix(N[0], N[1], t * 2) : mix(N[1], N[2], t * 2 - 1), p = add(p0, [(r() - .5) * .05, .04, -(.17 - t * .09)]); a.part(t < .5 ? 'neck1' : 'neck2', mix(tone('#55692b'), tone('#8fa04a'), r()), F.bark, (q) => leaf(p, unit([(r() - .5) * .9, .2 + r() * .4, -1]), [0, 1, .3], .15 + r() * .08, .065, { bend: -.5, seg: q > .6 ? 3 : 2, across: 1 }), { fine: i % 3 === 1 }); }
      for (let i = 0; i < 40; i++) { const z = .5 - r() * 1.05, x = (r() - .5) * .46, p = a.flank(x, z), d = unit([x * 2.4, 1, -.6]); i % 4 ? a.part('auto', mix(tone('#5a6b2c'), tone('#a98f45'), r()), F.bark, () => leaf(add(p, mul(d, -.01)), unit([x * 2, .25, -1]), [x, 1, 0], .13 + r() * .07, .06, { bend: -.25, seg: 2, across: 1, thick: .3 }), { fine: i % 2 === 1 }) : a.part('auto', i % 8 ? '#e3d9bd' : '#b6532e', F.horn, () => ball(add(p, mul(d, .015)), .022 + r() * .012, { s: [1, 1.3, 1], seg: 6, rows: 4 }), { fine: true }); }
      for (const s of [1, -1]) a.part('head', '#7a5230', F.horn, () => tube([a.onHead(.02, .8, s * .42), a.onHead(-.1, 1.65, s * .55)], [.022, .026], { seg: 6 })); },
  }),
  // 08: a low pump on eight legs under a shell full of holes.
  'filter-crawler': () => animal({
    id: 'filter-crawler', H: .4, R: .4, L: .7, size: 1, melt: .08, chest: [.2, .11], belly: [.24, .12], rump: [.2, .11], neck: { len: .1, ang: .1, r0: .085, r1: .07, bow: 0, rise: -.1, out: 1.6 }, head: { len: .2, r: .08, muz: .05, drop: .3, wide: 1.1, flat: 1.4 }, noseless: true,
    foot: { plan: 'sprawl', kind: 'paw', r: .032, toes: 2, splay: .5, claw: .6 }, limb: [.05, .04, .03, .016], eye: { r: .24, along: .55, rise: .9 }, legs: [{ at: 'fore', z: .3, w: .14, on: 'chest', spread: .8 }, { at: 'mid', z: .1, w: .17, on: 'spine1', spread: .9 }, { at: 'mid', z: -.11, w: .17, on: 'spine1', spread: .9 }, { at: 'hind', z: -.3, w: .14, spread: .8 }],
    coat: { coat: '#5d6a4f', belly: '#b9b58c', back: '#4d5a45', leg: '#6e6f45', hoof: '#2c2f22', face: '#7b7f55', lid: '#3c4231', eye: '#0e120b', chin: '#a5a078' }, move: { lie: .24, stride: 1.1, lift: 1.6 },
    extra(a) { const r = dice(13), seg = 26, rows = 12, holes = []; for (let i = 0; i < 46; i++) holes.push([r() * 6.28, .28 + r() * 1.05, .05 + r() * .06]);
      a.part('spine1', '#8f9a72', F.stone, (d) => { const g = ball([0, .3, -.01], 1, { s: [.36, .33, .52], seg: d > .6 ? seg : 12, rows: d > .6 ? rows : 7 }); g.pos.forEach((p, i) => { if (p[1] < .3) { p[1] = .3 + (p[1] - .3) * .12; } const q = [p[0] / .36, (p[1] - .3) / .33, (p[2] + .01) / .52], band = Math.sin(q[2] * 9) * .012 * clamp(q[1] * 3, 0, 1); p[1] += band; void i; }); return g; }, { paint: (p, n, c) => { const q = [p[0] / .36, (p[1] - .3) / .33, (p[2] + .01) / .52]; return mix(mix(c, tone('#4c5a3e'), smooth(.2, -.05, q[1]) * .8), tone('#c9c79a'), smooth(.3, 1, Math.sin(q[2] * 9)) * .5); } });
      for (const [b, e, s] of holes) { const q = [Math.sin(e) * Math.cos(b), Math.cos(e), Math.sin(e) * Math.sin(b)], p = [q[0] * .36, .3 + q[1] * .33 + Math.sin(q[2] * 9) * .012, q[2] * .52 - .01], n = unit([q[0] / .36, q[1] / .33, q[2] / .52]); a.part('spine1', '#a9ad80', F.stone, (d) => turn(add(p, mul(n, -.012)), n, [[s * .55, 0], [s * .5, .024], [s * .34, .027], [s * .26, .008]], { seg: d > .6 ? 8 : 5 }), { fine: s < .07 }); a.part('spine1', '#1b2a1c', F.hide, () => turn(add(p, mul(n, .004)), n, [[0, 0], [s * .3, 0]], { seg: 6 }), { fine: s < .07 }); }
      for (const s of [1, -1]) a.part('head', '#8a8c5b', F.horn, () => tube([a.onHead(.7, .4, s * .5), a.onHead(1.2, 1.3, s * 1.1), a.onHead(1.8, 1.1, s * 1.5)], [.01, .007, .003], { seg: 4, smoothness: 2 }), { fine: true }); },
  }),
  // 09: a runner on long legs with a row of polished scutes that throw the light about.
  'prism-courser': () => animal({
    id: 'prism-courser', H: 1.34, R: 1.38, L: 1.0, size: 1.6, melt: .05, chest: [.17, .25], belly: [.17, .21], rump: [.18, .22], neck: { len: .66, ang: .88, r0: .15, r1: .078, bow: .3, rise: .3 }, head: { len: .36, r: .09, muz: .046, drop: .5 },
    tail: { len: .46, n: 4, r0: .03, r1: .02, ang: -.5, brush: .03, tip: 2 }, foot: { plan: 'hoof', kind: 'hoof', r: .056 }, limb: [.105, .058, .037, .035], haunch: 1.15, ear: { len: .18, wide: .065, out: .55, up: 1, fwd: -.35 }, eye: { r: .22 },
    coat: { coat: '#d9c69a', belly: '#fbf6e8', back: '#b28d52', leg: '#8a6a3c', hoof: '#3a2c1b', mane: '#fff4d6', face: '#c9b283', sock: '#5d4526', nose: '#3a2b20', lid: '#4b3820', eye: '#1b110a', tip: '#fff6df' }, move: { lie: .46, duty: .28 },
    extra(a) { const B = (n) => a.bones[n].slice(1), N = [B('head'), B('neck2'), B('neck1')], path = [];
      for (let i = 0; i < 9; i++) { const t = i / 9, p = t < .5 ? mix(N[0], N[1], t * 2) : mix(N[1], N[2], t * 2 - 1); path.push([add(p, [0, .045, -(.07 + t * .1)]), t < .5 ? 'neck2' : 'neck1', unit([0, .55, -1]), .1 + t * .05]); } for (let i = 0; i < 11; i++) { const z = .44 - i * .1; path.push([a.back(z), 'auto', unit([0, .32, -1]), .17 - Math.abs(i - 4) * .006]); }
      const tints = ['#bfe3ea', '#f4d5ec', '#fff2bd', '#cdd6ff', '#c9f2d4']; path.forEach(([p, bone, d, w], i) => { a.part(bone, mix(tone(tints[i % 5]), [1, 1, 1], .2), F.metal, (q) => leaf(add(p, [0, -.015, 0]), d, [0, 1, .3], w * 1.25, w, { cup: -.35, bend: -.12, seg: q > .6 ? 4 : 2, across: q > .6 ? 2 : 1, tip: .25, thick: .35, belly: .55 })); if (bone === 'auto') for (const s of [1, -1]) a.part('auto', mix(tone(tints[(i + 2) % 5]), [1, 1, 1], .15), F.metal, (q) => leaf(a.flank(s * .1, p[2] + .03), unit([s * .35, .1, -1]), unit([s, .9, 0]), w, w * .62, { cup: -.3, seg: q > .6 ? 3 : 2, across: 1, tip: .25, thick: .35 }), { fine: true }); });
      for (const s of [1, -1]) a.part('head', '#e9e2c8', F.horn, () => tube([a.onHead(.05, .7, s * .35), a.onHead(-.25, 1.7, s * .5), a.onHead(-.1, 2.9, s * .7), a.onHead(.15, 3.7, s * .6)], [.02, .017, .012, .002], { seg: 6, smoothness: 2 })); },
  }),
  // 10: a small flier that carries a stone in its tail and hangs by its feet.
  'ballast-roostling': () => bird({ id: 'ballast-roostling', span: 1.15, size: .55, body: [.1, .24], leg: .1, neck: .05, head: .078, beak: [.05, .026, .2], talon: 1.3, tail: { n: 5, len: .16, wide: .06, fork: 0 }, ballast: .055, segments: 2, blades: 6, chord: .24, web: true, ears: .11,
    coat: { coat: '#4d4268', belly: '#b9a9d6', back: '#332c4b', wing: '#6c5a96', wing2: '#453a66', tip: '#241f38', beak: '#c9b27a', leg: '#8d7fb0', eye: '#f0c552', crest: '#8d7fc4' } }),
  // 11: low, soft, all ears; the eyes carry a mirror.
  'dusk-stalker': () => animal({
    id: 'dusk-stalker', H: .56, R: .58, L: .7, size: 1, melt: .06, chest: [.125, .16], belly: [.12, .135], rump: [.13, .15], neck: { len: .24, ang: .3, r0: .11, r1: .085, bow: .15 }, head: { len: .24, r: .098, muz: .044, drop: .25, wide: 1, brow: 1 },
    tail: { len: .72, n: 6, r0: .034, r1: .026, ang: -.35, curl: .17, brush: .014, tip: 1 }, foot: { plan: 'paw', kind: 'paw', r: .062, toes: 4, toe: .34, reach: .85 }, limb: [.085, .052, .038, .034], ear: { len: .24, wide: .19, out: .95, up: .7, cup: .5, fwd: -.05, bend: .1 }, eye: { r: .27, along: .4, rise: .32, col: 'iris' },
    coat: { coat: '#4a4256', belly: '#8d8298', back: '#2b2635', leg: '#3a3345', hoof: '#17141d', mane: '#3a3345', face: '#4f475c', nose: '#1a161f', lid: '#1b1722', eye: '#dfe9ff', iris: '#d4e7c4', tip: '#15121b' }, move: { run: 'bound4', lie: .36, stride: 1.2 },
    marks: (p, n, c, f) => ({ c: f.bone === 'head' ? c : mix(c, tone('#1c1826'), smooth(.55, .8, Math.sin(p[2] * 21 + Math.sin(p[1] * 17) * 1.2) * Math.sin(p[1] * 26 + p[2] * 9)) * smooth(.2, .4, p[1]) * .9) }),
  }),
  // 12: a wall of an animal: hump, iron brush, a horn on the nose and two at the temples.
  'ironbrush-herdbeast': () => animal({
    id: 'ironbrush-herdbeast', H: 1.55, R: 1.3, L: 1.3, size: 2, melt: .08, chest: [.38, .5], belly: [.37, .4], rump: [.3, .32], hump: .34, neck: { len: .42, ang: -.05, r0: .36, r1: .25, bow: .12, rise: -.05 }, head: { len: .6, r: .22, muz: .15, drop: .72, wide: .95, flat: 1.1, brow: 1 },
    tail: { len: .55, n: 4, r0: .045, r1: .03, ang: -1.2, tip: 1 }, foot: { plan: 'hoof', kind: 'hoof', r: .12 }, limb: [.2, .115, .08, .078], ear: { len: .17, wide: .1, out: 1.2, up: .05, cup: .6, along: .02 }, eye: { r: .11, along: .4, rise: .35 },
    coat: { coat: '#6e3322', belly: '#4a2419', back: '#3c1c15', leg: '#33201a', hoof: '#1b1513', mane: '#2e1a17', face: '#4b261b', nose: '#1b1110', lid: '#24130f', eye: '#1a0b06', tip: '#1e1210' }, move: { lie: .4, run: 'gallop4', bounce: .7 },
    extra(a) { const r = dice(41), M = tone('#2b2426'); // each bristle of the brush is as stiff as wire
      for (let i = 0; i < 74; i++) { const t = (i % 37) / 36, z = .98 - t * .95, x = (r() - .5) * .34, p = a.flank(x, z), d = unit([x * 1.6, .95, -.25 - t * .35 + (r() - .5) * .2]); a.part('auto', mix(M, tone('#8c5b46'), r() * .5), F.horn, (q) => tube([add(p, mul(d, -.03)), add(p, mul(d, .12)), add(add(p, mul(d, .22 + r() * .12)), [0, 0, -.04])], [.017, .014, .002], { seg: q > .6 ? 5 : 3 }), { fine: i % 2 === 1 }); }
      fringe(a, line(V(0, .78, .95), V(0, .6, .45), 5).concat(line(V(.2, .85, .85), V(.24, .68, .45), 3), line(V(-.2, .85, .85), V(-.24, .68, .45), 3)), { n: 26, long: .36, wide: .13, col: M, dir: () => [0, -1, -.1], bend: .2, seed: 5 });
      for (const s of [1, -1]) { const b = a.onHead(.1, .55, s * .8), H = (x, y, z) => add(b, [s * x, y, z]); a.part('head', '#3a2f2b', F.horn, (d) => tube([H(-.03, 0, 0), H(.17, -.02, .03), H(.31, .1, .1), H(.31, .31, .17)], [.075, .064, .044, .004], { seg: d > .6 ? 8 : 5, smoothness: d > .6 ? 3 : 1 })); }
      const q = a.onHead(.78, .42), e = a.up; a.part('head', '#4a3b35', F.horn, (d) => tube([add(q, mul(e, -.05)), add(q, mul(e, .1)), add(add(q, mul(e, .24)), [0, .07, -.03])], [.085, .055, .004], { seg: d > .6 ? 8 : 5, smoothness: 2 })); },
  }),
  // 13: a fox in overlapping mirrors of hair, ears that fold on their own.
  'mirror-fox': () => animal({
    id: 'mirror-fox', H: .5, R: .5, L: .5, size: .8, melt: .05, chest: [.095, .125], belly: [.09, .105], rump: [.1, .115], neck: { len: .2, ang: .62, r0: .1, r1: .07, bow: .12 }, head: { len: .25, r: .082, muz: .024, drop: .3, wide: 1.02, flat: .85 },
    tail: { len: .58, n: 5, r0: .03, r1: .02, ang: -.1, curl: .1, brush: .075, tip: 2 }, foot: { plan: 'paw', kind: 'paw', r: .038, toes: 4, toe: .34, reach: .85 }, limb: [.062, .035, .024, .023], ear: { len: .2, wide: .105, out: .6, up: 1, cup: .7, fwd: .05 }, eye: { r: .21, along: .42, rise: .3, col: 'iris' },
    coat: { coat: '#b79bb6', belly: '#fbf3f6', back: '#7d6690', leg: '#4b3b58', hoof: '#1e1826', mane: '#cbb3cf', face: '#c3a7c0', sock: '#33283f', nose: '#1e161f', lid: '#2e2236', eye: '#120c15', iris: '#d9a441', tip: '#fffafc' }, move: { run: 'bound4', lie: .34, stride: 1.15 },
    marks: (p, n, c, f) => ({ c: f.bone === 'head' && p[1] < .78 && Math.abs(n[0]) > .3 ? mix(c, tone('#fff8fb'), .55) : c }),
    extra(a) { const r = dice(17); for (let row = 0; row < 7; row++) for (let i = -2; i <= 2; i++) { const z = .27 - row * .082 + (i % 2 ? .035 : 0), x = i * .043, p = a.flank(x, z), out = unit([x * 9, 1, 0]), m = (row + i + 9) % 3; a.part('auto', mix(tone(['#e9dcf2', '#9fb4d6', '#f6e6d4'][m]), [1, 1, 1], r() * .15), m === 1 ? F.metal : F.web, () => leaf(add(p, mul(out, -.006)), unit([x * 2.5, .1, -1]), out, .115, .062, { cup: -.2, bend: -.1, seg: 3, across: 1, tip: .1, thick: .25, belly: .5 }), { fine: Math.abs(i) === 2 || row % 2 === 1 }); } },
  }),
  // 14: two long sprung legs, a tail to steer by, arms it hardly needs.
  'steppe-longrunner': () => animal({
    id: 'steppe-longrunner', H: 1.24, R: 1.16, L: .46, size: 1.6, melt: .07, chest: [.15, .18], belly: [.17, .19], rump: [.17, .19], neck: { len: .5, ang: .95, r0: .1, r1: .06, bow: .3, rise: .3 }, head: { len: .28, r: .08, muz: .036, drop: .3 },
    tail: { len: .98, n: 6, r0: .075, r1: .016, ang: .06, curl: .05, tip: 2 }, foot: { plan: 'paw', kind: 'paw', r: .078, toes: 3, toe: .3, reach: 1.5, splay: .42, claw: .5 }, limb: [.11, .07, .04, .034], ear: { len: .19, wide: .055, out: .45, up: 1, fwd: -.5 }, eye: { r: .24 },
    legs: [{ at: 'hind', z: .03, w: .12, tall: 1.16, r: [.13, .085, .042, .036] }, ],
    coat: { coat: '#c08f4f', belly: '#f1e1bd', back: '#8b5f2e', leg: '#e2c793', hoof: '#2c2118', mane: '#5d3f22', face: '#c99a5a', sock: '#57401f', nose: '#2b1d14', lid: '#3a2815', eye: '#160d06', tip: '#3c2a19' }, move: { walk: 1.05, sec: .62, lie: .5, stride: 1.25, lift: 1.1 },
    marks: (p, n, c, f) => ({ c: /tail|hips|spine/.test(f.bone) ? mix(c, tone('#5f4020'), stripe(p[2], 26, .4) * smooth(.3, .9, n[1]) * .8) : c }),
    extra(a) { for (const [s, side] of [[1, 'L'], [-1, 'R']]) { const b = [s * .1, 1.02, .24]; a.bones[`arm${side}`] = ['chest', ...b]; a.put(`arm${side}`, b, .035, add(b, [s * .03, -.15, .07]), .022, { k: .03 }); a.put(`arm${side}`, add(b, [s * .03, -.15, .07]), .021, add(b, [s * .0, -.2, .17]), .014, { k: .02, col: a.col.leg }); for (const i of [-1, 0, 1]) a.part(`arm${side}`, '#2c2118', F.horn, () => tube([add(b, [i * .012, -.2, .17]), add(b, [i * .016, -.225, .2])], [.007, .002], { seg: 4 }), { fine: true }); }
      const r = dice(6); for (let i = 0; i < 12; i++) { const t = i / 11, H = a.bones.head.slice(1), N1 = a.bones.neck1.slice(1), p = add(mix(H, N1, t), [0, .05 - t * .02, -.06 - t * .05]); a.part(t < .5 ? 'neck2' : 'neck1', '#4d341c', F.mane, () => leaf(p, unit([(r() - .5) * .4, .9, -1]), [0, .5, 1], .1 + r() * .05, .04, { bend: -.6, seg: 2, across: 1 }), { fine: i % 2 === 1 }); }
      for (const s of ['L', 'R']) { const l = a.legs[`leg0${s}`], [A, B, C] = l.bones.map((n) => a.bones[n].slice(1)); void A; a.part(l.bones[1], '#f6e7c6', F.hide, () => tube([add(B, [0, -.02, -.075]), add(mix(B, C, .55), [0, 0, -.055]), add(C, [0, .01, -.03])], [.014, .01, .012], { seg: 5 }), { fine: true }); } },
  }),
  // 15: clever hands, a ringed tail, and a bundle of useful rubbish on its back.
  'scrap-scavenger': () => animal({
    id: 'scrap-scavenger', H: .42, R: .46, L: .46, size: .8, melt: .08, chest: [.13, .145], belly: [.15, .155], rump: [.145, .15], neck: { len: .12, ang: .3, r0: .115, r1: .09, bow: .05 }, head: { len: .22, r: .1, muz: .032, drop: .25, wide: 1.1, flat: .9 },
    tail: { len: .5, n: 6, r0: .045, r1: .03, ang: .1, curl: .1, brush: .028 }, foot: { plan: 'sole', kind: 'paw', r: .04, toes: 5, toe: .26, reach: 1.55, splay: .75, claw: .5 }, limb: [.075, .044, .03, .027], ear: { len: .085, wide: .085, out: .8, up: .8, cup: .5 }, eye: { r: .2, along: .42, rise: .2 },
    coat: { coat: '#7f766a', belly: '#c7bba4', back: '#57504a', leg: '#3f3a37', hoof: '#1a1817', mane: '#4b4540', face: '#b0a590', nose: '#151211', lid: '#151211', eye: '#0c0a09' }, move: { run: 'bound4', lie: .32 },
    marks: (p, n, c, f) => { if (/tail/.test(f.bone)) return { c: mix(c, tone('#26221f'), stripe(p[2], 48, .45) * .9), fin: F.mane }; if (f.bone === 'head' && p[2] > .36 && p[1] > .4 && p[1] < .5 && Math.abs(p[0]) > .025) return { c: mix(c, tone('#1b1817'), .85) }; return { c }; },
    extra(a) { const r = dice(15), at = (x, z) => a.flank(x, z); const P = at(0, -.05);
      a.part('spine1', '#8a5f34', F.cloth, (d) => tube([add(P, [-.17, -.05, 0]), add(P, [0, .05, .0]), add(P, [.17, -.05, 0])], [.05, .085, .05], { seg: d > .6 ? 9 : 5, smoothness: 3 })); for (const z of [-.06, .05]) a.part('spine1', '#2f2a26', F.cloth, () => tube(Array.from({ length: 13 }, (_, i) => { const t = i / 12 * Math.PI * 2, mid = [0, .28, z - .05]; return a.ringAt(add(mid, [Math.sin(t), Math.cos(t), 0]), mid); }), .01, { seg: 4, smoothness: 2 }), { fine: true });
      a.part('spine1', '#b4793a', F.metal, (d) => turn(add(P, [.02, .1, -.04]), [.25, 1, .2], [[0, 0], [.055, 0], [.06, .01], [.06, .03], [.03, .035], [.03, .05], [0, .05]], { seg: d > .6 ? 12 : 6 })); a.part('spine1', '#8d98a3', F.metal, () => tube([add(P, [-.14, .05, .05]), add(P, [.0, .12, .06]), add(P, [.12, .17, .05])], [.014, .014, .012], { seg: 6 })); a.part('spine1', '#4f7f86', F.metal, () => block(add(P, [-.08, .1, -.03]), [.07, .05, .08], { turned: [.2, .5, .3] })); for (let i = 0; i < 4; i++) a.part('spine1', ['#c9a24d', '#7d8790', '#a9532c', '#d7d2c4'][i], F.metal, () => turn(add(P, [(r() - .5) * .22, .09 + r() * .04, (r() - .5) * .12]), [r() - .5, 1, r() - .5], [[.008, 0], [.02, 0], [.02, .012], [.008, .012]], { seg: 6 }), { fine: true }); },
  }),
};
void skin; void V;
