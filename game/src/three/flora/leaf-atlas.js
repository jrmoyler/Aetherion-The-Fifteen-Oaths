// Leaf sprays painted leaf by leaf at load: an albedo atlas and a matching normal atlas, four sprays each.
// A spray is what a painter would put down for that much tree: one twig with five to seven bold leaves, not a photograph's
// hundred small ones. From across a field the small ones are noise that crawls as you walk; these keep their outline.
import * as THREE from 'three';

export function rng(seed) { let s = seed | 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const CELL = 512, lerp = (a, b, t) => a + (b - a) * t;

// Outline of a leaf of unit length along +x, returned as half-width at t.
const OUTLINES = {
  ovate: (t) => .30 * Math.pow(Math.sin(Math.PI * Math.pow(t, .78)), .9),
  round: (t) => .42 * Math.pow(Math.sin(Math.PI * Math.pow(t, .8)), .62),
  lance: (t) => .105 * Math.pow(Math.sin(Math.PI * Math.pow(t, .85)), .8),
  lobed: (t) => { const body = .37 * Math.pow(Math.sin(Math.PI * Math.pow(t * .97 + .015, 1.3)), .68); return body * (.74 + .26 * Math.cos(t * 23.5 - .5)); },
  small: (t) => .26 * Math.pow(Math.sin(Math.PI * t), .8),
};
export function leafPath(g, shape, x, y, a, len) {
  const w = OUTLINES[shape], n = shape === 'lobed' ? 44 : 18, c = Math.cos(a), s = Math.sin(a);
  g.beginPath(); g.moveTo(x, y);
  for (let i = 1; i <= n; i++) { const t = i / n, u = t * len, v = w(t) * len; g.lineTo(x + c * u - s * v, y + s * u + c * v); }
  for (let i = n; i > 0; i--) { const t = i / n, u = t * len, v = -w(t) * len; g.lineTo(x + c * u - s * v, y + s * u + c * v); }
  g.closePath();
}
export const nrm = (x, y) => { const k = 1 / Math.hypot(x, y, 1); return `rgb(${Math.round(127.5 + 127.5 * x * k)},${Math.round(127.5 - 127.5 * y * k)},${Math.round(127.5 + 127.5 * k)})`; };

/** A needled spray inside a CELL square, rooted at the bottom centre and growing up: bold sprigs, a few hundred needles a step. */
function* paintNeedles(g, n, o, r) {
  const hsl = (h, s, l) => `hsl(${h.toFixed(1)},${s.toFixed(1)}%,${l.toFixed(1)}%)`;
  // --- twigs
  const shoots = [];
  const shoot = (x, y, a, len, width, depth, bend) => {
    const pts = [[x, y, a]], steps = Math.max(5, Math.round(len / 18));
    for (let i = 0; i < steps; i++) { a += bend / steps + (r() - .5) * .10; x += Math.cos(a) * len / steps; y += Math.sin(a) * len / steps; pts.push([x, y, a]); }
    shoots.push({ pts, width, depth, len });
    return pts;
  };
  const up = -Math.PI / 2, main = shoot(CELL / 2, CELL - 2, up + (r() - .5) * .16, CELL * (o.reach ?? .84), o.twig ?? 7, 0, (r() - .5) * (o.curl ?? .5));
  const pairs = o.shoots ?? 7;
  for (let k = 0; k < pairs; k++) {
    const t = (o.bare ?? .12) + (1 - (o.bare ?? .12)) * (k + .3 + r() * .5) / pairs, at = main[Math.min(main.length - 1, Math.floor(t * main.length))];
    for (const side of o.alternate ? [k % 2 ? 1 : -1] : [1, -1]) {
      const long = CELL * (o.side ?? .34) * (o.taper ? 1.15 - t : Math.sin(Math.PI * Math.min(1, .28 + t * .72)) * .9 + .15) * (.75 + r() * .4);
      const pts = shoot(at[0], at[1], at[2] + side * (o.fork ?? .85) * (.85 + r() * .3), long, (o.twig ?? 7) * .55, 1, -side * (o.fork ?? .85) * (o.sweep ?? .5));
      if (o.twigs) for (let j = 1; j <= o.twigs; j++) { const q = pts[Math.min(pts.length - 1, Math.floor(j / (o.twigs + .6) * pts.length))]; for (const s2 of [1, -1]) shoot(q[0], q[1], q[2] + s2 * .8, long * .34 * (1.1 - j / (o.twigs + 2)), 2, 2, -s2 * .3); }
    }
  }
  const drawTwigs = () => { g.lineCap = n.lineCap = 'round';
    for (const s of shoots) for (let i = 1; i < s.pts.length; i++) {
      const w = Math.max(1.1, s.width * (1 - .75 * i / s.pts.length)), [x0, y0] = s.pts[i - 1], [x1, y1] = s.pts[i];
      g.strokeStyle = o.twigColour ?? '#57462f'; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      n.strokeStyle = 'rgb(128,128,255)'; n.lineWidth = w; n.beginPath(); n.moveTo(x0, y0); n.lineTo(x1, y1); n.stroke();
    } };
  drawTwigs();
  let painted = 0;
  for (const s of shoots) {
    const count = Math.round(s.len * (o.needleDensity ?? .55));
    for (let i = 0; i < count; i++) {
      if (++painted % 400 === 0) yield;
      const f = i / count, q = s.pts[Math.min(s.pts.length - 1, Math.floor(f * s.pts.length))], q2 = s.pts[Math.min(s.pts.length - 1, Math.floor(f * s.pts.length) + 1)], u = f * s.pts.length % 1;
      if (o.tuft && f < (s.depth ? .45 : .62)) continue;
      const x = q[0] + (q2[0] - q[0]) * u, y = q[1] + (q2[1] - q[1]) * u, side = i % 2 ? 1 : -1;
      const a = q[2] + side * (o.needleAngle ?? .9) * (.5 + r() * .75), len = o.needles * (.65 + r() * .5) * (o.tuft ? 1 : 1 - .3 * f), tone = r(), depth = r();
      g.strokeStyle = hsl(o.h[0] + tone * o.h[1], o.s + (r() - .5) * 8, (o.l[0] + (o.l[1] - o.l[0]) * depth) * (f > .85 ? 1.16 : 1)); g.lineWidth = o.needleWidth ?? 2.1;
      const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
      g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke();
      n.strokeStyle = nrm(Math.cos(a) * .3 + (r() - .5) * .7, Math.sin(a) * .3 + (r() - .5) * .7); n.lineWidth = g.lineWidth; n.beginPath(); n.moveTo(x, y); n.lineTo(ex, ey); n.stroke();
    }
  }
}
/**
 * Five to seven leaves on one twig, painted the way a brush would: the back ones first and darker, each with a shaded and
 * a lit half, a few long strokes of its own colour and a pale rib. Rooted at the bottom centre like every spray.
 */
function* paintCluster(g, n, o, r) {
  const hsl = (h, s, l, a = 1) => `hsla(${h.toFixed(1)},${s.toFixed(1)}%,${l.toFixed(1)}%,${a})`, [low, high] = o.l, up = -Math.PI / 2, count = o.leaves ?? 6, twig = [[CELL / 2, CELL - 2, up + (r() - .5) * .2]], steps = 14, reach = CELL * (o.reach ?? .6), curl = (r() - .5) * (o.curl ?? .7);
  for (let i = 0; i < steps; i++) { const [x, y, a] = twig.at(-1), b = a + curl / steps; twig.push([x + Math.cos(b) * reach / steps, y + Math.sin(b) * reach / steps, b]); }
  const stroke = (c, colour, width, path) => { c.strokeStyle = colour; c.lineWidth = width; c.beginPath(); path.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
  g.lineCap = n.lineCap = g.lineJoin = 'round'; for (let i = 1; i <= steps; i++) for (const [c, colour] of [[g, o.twigColour ?? '#57462f'], [n, 'rgb(128,128,255)']]) stroke(c, colour, (o.twig ?? 9) * (1 - .6 * i / steps), twig.slice(i - 1, i + 1));
  const hand = r() < .5 ? 1 : -1, leaves = [];
  for (let i = 0; i < count; i++) {
    // The last leaf ends the twig; the others stand off it to either side, longest in the middle.
    const end = i === count - 1, t = end ? 1 : lerp(o.bare ?? .2, .86, i / Math.max(1, count - 2)), [x, y, a] = twig[Math.round(t * steps)], side = end ? 0 : i % 2 ? hand : -hand;
    leaves.push({ x, y, a: a + side * (o.fork ?? 1.05) * lerp(1.15, .72, t) + (r() - .5) * .22, len: CELL * o.leaf * (end ? 1 : .82 + .26 * Math.sin(Math.PI * t)) * (.92 + r() * .16), z: end ? 1 : r() * .9, tx: (r() - .5) * .9, ty: (r() - .5) * .9 });
  }
  leaves.sort((a, b) => a.z - b.z);
  for (const f of leaves) {
    const h = o.h[0] + r() * o.h[1], s = o.s * (.9 + r() * .2), l = lerp(low, high, .12 + .76 * f.z) * (.95 + r() * .1), c = Math.cos(f.a), d = Math.sin(f.a), x = f.x + c * f.len * .05, y = f.y + d * f.len * .05, half = OUTLINES[o.shape], place = (t, v) => [x + c * f.len * t - d * f.len * v, y + d * f.len * t + c * f.len * v];
    g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(8,14,4,.34)'; leafPath(g, o.shape, x + 5, y + 9, f.a, f.len * 1.02); g.fill(); g.restore();
    g.save(); leafPath(g, o.shape, x, y, f.a, f.len); g.clip();
    const along = g.createLinearGradient(x, y, ...place(1, 0)); along.addColorStop(0, hsl(h + 4, s, l * .72)); along.addColorStop(.45, hsl(h, s, l)); along.addColorStop(1, hsl(h - 5, s * 1.05, l * 1.2)); g.fillStyle = along; g.fillRect(0, 0, CELL, CELL);
    // The half turned from the light, whichever way the leaf lies.
    const dark = c > 0 ? 1 : -1; g.fillStyle = hsl(h + 6, s, l * .62, .42); g.beginPath(); g.moveTo(x, y); for (const [t, v] of [[1, 0], [1, dark * .5], [0, dark * .5]]) g.lineTo(...place(t, v)); g.fill();
    for (let k = 0; k < 9; k++) { const v = (r() - .5) * .8, from = .1 + r() * .3, w = half(.45) * v * 1.6; stroke(g, hsl(h - 8 + r() * 14, s, l * (r() < .55 ? 1.24 : .8), .2), f.len * (.02 + r() * .03), [place(from, w * .5), place(from + .2, w), place(from + .3 + r() * .25, w * .9)]); }
    for (let v = 1; v < 5; v++) for (const sd of [1, -1]) { const t = .1 + v * .15; stroke(g, hsl(h - 6, s * .85, Math.min(74, l * 1.36), .34), Math.max(1.2, f.len * .009), [place(t, 0), place(t + .1, sd * half(t + .1) * .55), place(t + .15, sd * half(Math.min(.97, t + .15)) * .92)]); }
    stroke(g, hsl(h - 8, s * .8, Math.min(76, l * 1.45), .7), Math.max(2, f.len * .018), [place(0, 0), place(.95, 0)]); g.restore();
    const lo = nrm(f.tx + d * .22, f.ty - c * .22), hi = nrm(f.tx - d * .22, f.ty + c * .22), fold = n.createLinearGradient(...place(.5, -.25), ...place(.5, .25));
    fold.addColorStop(0, lo); fold.addColorStop(.47, lo); fold.addColorStop(.53, hi); fold.addColorStop(1, hi); n.fillStyle = fold; leafPath(n, o.shape, x, y, f.a, f.len); n.fill();
    yield;
  }
  if (!o.flower) return;
  for (let i = 0; i < o.flower.count; i++) {
    const t = lerp(.3, 1, i / (o.flower.count - 1)), [px, py, a] = twig[Math.round(t * steps)], off = (i === o.flower.count - 1 ? 0 : (i % 2 ? 1 : -1) * (.1 + r() * .11)) * CELL, x = px - Math.sin(a) * off, y = py + Math.cos(a) * off, R = CELL * o.flower.size * (.85 + r() * .3), hue = o.flower.h[0] + r() * o.flower.h[1], l = lerp(...o.flower.l, r()), tilt = .72 + r() * .28, spin = r() * 6;
    g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(60,16,34,.3)'; g.beginPath(); g.ellipse(x + 4, y + 8, R, R * tilt, 0, 0, 7); g.fill(); g.restore();
    for (let p = 0; p < 5; p++) {
      const q = p * Math.PI * .4 + spin, petal = (c) => { c.beginPath(); c.moveTo(x, y); for (const [u, v] of [[.35, .2], [.7, .36], [.95, .26], [.9, 0], [.95, -.26], [.7, -.36], [.35, -.2]]) c.lineTo(x + (Math.cos(q) * u - Math.sin(q) * v) * R, y + (Math.sin(q) * u + Math.cos(q) * v) * R * tilt); c.closePath(); c.fill(); };
      const blush = g.createRadialGradient(x, y, 0, x, y, R); blush.addColorStop(0, hsl(hue, o.flower.s * 1.25, l * .7)); blush.addColorStop(.4, hsl(hue, o.flower.s, l * .96)); blush.addColorStop(1, hsl(hue, o.flower.s, l * (.98 + r() * .08))); g.fillStyle = blush; petal(g);
      stroke(g, hsl(hue, o.flower.s, l * .84, .5), 1.6, [[x, y], [x + Math.cos(q) * R * .72, y + Math.sin(q) * R * .72 * tilt]]); n.fillStyle = nrm(Math.cos(q) * .5, Math.sin(q) * .5); petal(n);
    }
    g.fillStyle = hsl(44, 62, 56); g.beginPath(); g.arc(x, y, R * .13, 0, 7); g.fill(); yield;
  }
}
/** A whole pinnate palm frond: rachis with leaflets that hang and split toward the tip. */
function* paintFrond(g, n, o, r) {
  const cx = CELL / 2, y0 = CELL - 2, len = CELL * .97;
  for (let i = 0; i < 88; i++) {
    const f = .1 + .9 * i / 88, y = y0 - len * f, reach = CELL * .46 * Math.pow(Math.sin(Math.PI * Math.min(1, .16 + f * .84)), .55) * (.86 + r() * .2);
    for (const side of [1, -1]) {
      const a = side * (1.18 - f * .75) + (r() - .5) * .13, tipX = cx + Math.sin(a) * reach, tipY = y - Math.cos(a) * reach * .8 + reach * .06, w = 4.6 * (1 - f * .45);
      const l = o.l[0] + r() * (o.l[1] - o.l[0]), h = o.h[0] + r() * o.h[1];
      for (const [c, normal] of [[g, false], [n, true]]) { c.fillStyle = normal ? nrm(side * .5 + (r() - .5) * .5, .3) : `hsl(${h},${o.s}%,${l}%)`; c.beginPath(); c.moveTo(cx, y - w); c.quadraticCurveTo((cx + tipX) / 2, (y + tipY) / 2 - w * 1.6, tipX, tipY); c.quadraticCurveTo((cx + tipX) / 2, (y + tipY) / 2 + w, cx, y + w); c.fill(); }
      g.strokeStyle = `hsla(${h - 6},${o.s}%,${l * 1.35}%,.5)`; g.lineWidth = 1; g.beginPath(); g.moveTo(cx, y); g.lineTo(tipX, tipY); g.stroke();
    }
  }
  g.strokeStyle = '#8a8648'; n.strokeStyle = 'rgb(128,128,255)'; for (const c of [g, n]) for (let i = 0; i < 20; i++) { c.lineWidth = 9 * (1 - i / 22); c.beginPath(); c.moveTo(cx, y0 - len * i / 20); c.lineTo(cx, y0 - len * (i + 1) / 20); c.stroke(); }
}

// `leaf`: length as a share of the spray; `fork`: how far the leaves stand off the twig. Needles are in pixels of the sheet.
export const FOLIAGE = {
  oak: { shape: 'lobed', leaf: .4, leaves: 7, fork: 1.1, reach: .56, h: [74, 20], s: 42, l: [21, 38] },
  beech: { shape: 'ovate', leaf: .37, leaves: 7, fork: 1, reach: .6, h: [78, 20], s: 46, l: [22, 41] },
  elder: { shape: 'ovate', leaf: .36, leaves: 7, fork: 1.15, reach: .61, h: [80, 24], s: 36, l: [18, 33] },
  apple: { shape: 'round', leaf: .33, leaves: 7, fork: 1.1, reach: .63, h: [76, 22], s: 38, l: [23, 39] },
  poplar: { shape: 'round', leaf: .31, leaves: 7, fork: .9, reach: .66, h: [70, 18], s: 44, l: [24, 41] },
  birch: { shape: 'ovate', leaf: .31, leaves: 7, fork: .95, reach: .66, h: [66, 18], s: 46, l: [26, 43], twig: 6, twigColour: '#4b3a30' },
  willow: { shape: 'lance', leaf: .4, leaves: 7, fork: .42, bare: .04, reach: .56, curl: .4, h: [68, 16], s: 34, l: [26, 42], twig: 6 },
  cypress: { needles: 30, needleDensity: .5, needleWidth: 5.5, shoots: 5, side: .42, fork: .95, twigs: 1, h: [82, 18], s: 34, l: [21, 38], twig: 5, needleAngle: 1.1 },
  shrub: { shape: 'small', leaf: .36, leaves: 7, fork: 1.05, reach: .62, h: [74, 28], s: 34, l: [19, 36] },
  spruce: { needles: 22, needleDensity: .55, needleWidth: 5.5, shoots: 5, side: .48, fork: .85, sweep: .35, twigs: 1, taper: true, h: [104, 26], s: 26, l: [14, 28], twig: 7, needleAngle: .9 },
  fir: { needles: 22, needleDensity: .6, needleWidth: 6, shoots: 6, side: .46, fork: .95, sweep: .25, twigs: 1, taper: true, h: [98, 28], s: 27, l: [15, 30], twig: 7, needleAngle: .95 },
  larch: { needles: 21, needleDensity: .55, needleWidth: 5, shoots: 6, side: .48, fork: .9, sweep: .35, twigs: 1, taper: true, h: [78, 14], s: 32, l: [22, 38], twig: 6, needleAngle: 1 },
  pine: { needles: 84, needleDensity: .5, needleWidth: 4.5, tuft: true, shoots: 4, side: .42, fork: .9, reach: .74, h: [84, 24], s: 28, l: [18, 36], twig: 9, needleAngle: .95 },
  juniper: { needles: 23, needleDensity: .6, needleWidth: 7, shoots: 5, side: .42, fork: .75, twigs: 1, h: [78, 28], s: 22, l: [21, 36], twig: 7, needleAngle: .65 },
  column: { needles: 22, needleDensity: .6, needleWidth: 7.5, shoots: 6, side: .36, fork: .5, twigs: 1, h: [92, 24], s: 28, l: [16, 30], twig: 6, needleAngle: .55 },
  acacia: { needles: 34, needleDensity: .3, needleWidth: 9, shoots: 5, side: .46, fork: 1, h: [72, 18], s: 34, l: [24, 38], twig: 5, needleAngle: 1.3, twigColour: '#5d5040' },
  fever: { needles: 32, needleDensity: .3, needleWidth: 8.5, shoots: 5, side: .46, fork: 1, h: [66, 16], s: 40, l: [28, 43], twig: 5, needleAngle: 1.3, twigColour: '#7a8048' },
  baobab: { shape: 'ovate', leaf: .4, leaves: 6, fork: 1.2, reach: .54, h: [70, 20], s: 34, l: [22, 37], twig: 11 },
  palm: { frond: true, h: [72, 18], s: 36, l: [23, 40] },
  blossom: { shape: 'ovate', leaf: .27, leaves: 5, fork: 1.2, reach: .66, h: [58, 30], s: 30, l: [30, 46], twig: 7, twigColour: '#4a3530', flower: { count: 7, size: .155, h: [338, 14], s: 50, l: [80, 91] } },
};

const cache = new Map();
/** { map, normalMap } for a foliage kind, cached for the session and painted one spray per step. */
export function* paintingLeaves(kind, size = 1024) {
  const key = `${kind}:${size}`; if (cache.has(key)) return cache.get(key);
  const o = FOLIAGE[kind], sheets = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = c.height = CELL * 2; return c.getContext('2d', { willReadFrequently: true }); });
  sheets[1].fillStyle = 'rgb(128,128,255)'; sheets[1].fillRect(0, 0, CELL * 2, CELL * 2);
  for (let i = 0; i < 4; i++) {
    for (const g of sheets) { g.save(); g.translate(i % 2 * CELL, (i >> 1) * CELL); g.beginPath(); g.rect(1, 1, CELL - 2, CELL - 2); g.clip(); }
    yield* (o.frond ? paintFrond : o.needles ? paintNeedles : paintCluster)(sheets[0], sheets[1], o, rng(811 + i * 97 + kind.length * 13));
    for (const g of sheets) g.restore();
    yield;
  }
  // The painting is always the same; a phone keeps it at half the size, a quarter of the memory. Safari holds on to a
  // canvas long after nobody uses it, so each is emptied at once.
  const W = Math.min(size, CELL * 2), pixels = (g) => {
    let from = g; if (W < CELL * 2) { const c = document.createElement('canvas'); c.width = c.height = W; from = c.getContext('2d', { willReadFrequently: true }); from.imageSmoothingQuality = 'high'; from.drawImage(g.canvas, 0, 0, W, W); }
    const image = from.getImageData(0, 0, W, W); g.canvas.width = g.canvas.height = from.canvas.width = from.canvas.height = 0; return image;
  };
  // Colour under transparent texels: without it mipmaps fringe every leaf with black.
  const image = pixels(sheets[0]), d = image.data; let R = 0, G = 0, B = 0, N = 0;
  for (let i = 0; i < d.length; i += 16) if (d[i + 3] > 200) { R += d[i]; G += d[i + 1]; B += d[i + 2]; N++; }
  R /= N; G /= N; B /= N;
  yield;
  const data = new Uint8Array(d.length);
  for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; data[i] = d[i] * a + R * (1 - a); data[i + 1] = d[i + 1] * a + G * (1 - a); data[i + 2] = d[i + 2] * a + B * (1 - a); data[i + 3] = d[i + 3]; }
  const flip = (src, w) => { const out = new Uint8Array(src.length), row = w * 4; for (let y = 0; y < w; y++) out.set(src.subarray(y * row, y * row + row), (w - 1 - y) * row); return out; };
  const texture = (bytes, space) => { const t = new THREE.DataTexture(flip(bytes, W), W, W); t.colorSpace = space; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const map = texture(data, THREE.SRGBColorSpace);
  yield;
  const made = { map, normalMap: texture(new Uint8Array(pixels(sheets[1]).data.buffer), THREE.NoColorSpace), frond: Boolean(o.frond), mean: [R / 255, G / 255, B / 255] };
  cache.set(key, made); return made;
}
