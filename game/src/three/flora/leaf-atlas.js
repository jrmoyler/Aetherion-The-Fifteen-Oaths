// Leaf sprays painted leaf by leaf at load: an albedo atlas and a matching normal atlas, four sprays each.
// A spray is what a photographer would cut from the tree, 0.5 to 1.5 m of twig with its leaves at life size, so the
// crown is built from things the size of real leaves instead of a few giant ones.
import * as THREE from 'three';

export function rng(seed) { let s = seed | 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const CELL = 512;

// Outline of a leaf of unit length along +x, returned as half-width at t.
const OUTLINES = {
  ovate: (t) => .30 * Math.pow(Math.sin(Math.PI * Math.pow(t, .78)), .9),
  round: (t) => .42 * Math.pow(Math.sin(Math.PI * Math.pow(t, .8)), .62),
  lance: (t) => .105 * Math.pow(Math.sin(Math.PI * Math.pow(t, .85)), .8),
  lobed: (t) => { const body = .34 * Math.pow(Math.sin(Math.PI * Math.pow(t * .97 + .015, 1.25)), .72); return body * (.72 + .28 * Math.cos(t * 25)); },
  small: (t) => .26 * Math.pow(Math.sin(Math.PI * t), .8),
};
export function leafPath(g, shape, x, y, a, len) {
  const w = OUTLINES[shape], n = shape === 'lobed' ? 22 : 9, c = Math.cos(a), s = Math.sin(a);
  g.beginPath(); g.moveTo(x, y);
  for (let i = 1; i <= n; i++) { const t = i / n, u = t * len, v = w(t) * len; g.lineTo(x + c * u - s * v, y + s * u + c * v); }
  for (let i = n; i > 0; i--) { const t = i / n, u = t * len, v = -w(t) * len; g.lineTo(x + c * u - s * v, y + s * u + c * v); }
  g.closePath();
}
export const nrm = (x, y) => { const k = 1 / Math.hypot(x, y, 1); return `rgb(${Math.round(127.5 + 127.5 * x * k)},${Math.round(127.5 - 127.5 * y * k)},${Math.round(127.5 + 127.5 * k)})`; };

/** One spray inside a CELL square, rooted at the bottom centre and growing up. Painted in steps of a few leaves. */
function* paintSpray(g, n, o, r) {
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
  // --- leaves, back layer first so the front ones are lighter and lie on top
  if (o.needles) {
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
    return;
  }
  drawTwigs();
  const leaves = [];
  for (const s of shoots) {
    const gap = o.leaf * (o.gap ?? .5), count = Math.max(2, Math.floor(s.len / gap));
    for (let i = 0; i <= count; i++) {
      const f = i / count; if (s.depth === 0 && f < (o.bare ?? .12)) continue;
      const q = s.pts[Math.min(s.pts.length - 1, Math.round(f * (s.pts.length - 1)))];
      for (let k = 0; k < (i === count ? 3 : o.perNode ?? 1); k++) {
        const side = (i + k) % 2 ? 1 : -1, spread = i === count ? (k - 1) * .7 : side * (o.leafAngle ?? .95) * (.7 + r() * .6);
        leaves.push({ x: q[0], y: q[1], a: q[2] + spread + (o.hang ?? 0) * Math.sign(Math.cos(q[2] + spread)) , len: o.leaf * (.62 + r() * .55), z: r(), tx: (r() - .5) * 1.5, ty: (r() - .5) * 1.5 });
      }
    }
  }
  leaves.sort((a, b) => a.z - b.z);
  let painted = 0;
  for (const f of leaves) {
    if (++painted % 40 === 0) yield;
    const petiole = f.len * .14, x = f.x + Math.cos(f.a) * petiole, y = f.y + Math.sin(f.a) * petiole, turned = r();
    const h = o.h[0] + r() * o.h[1], s = o.s * (.85 + r() * .3), l = (o.l[0] + (o.l[1] - o.l[0]) * f.z) * (.9 + r() * .2);
    // A soft contact shadow under each leaf separates the layers of the spray.
    g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(8,14,4,.32)'; leafPath(g, o.shape, x + 3, y + 5, f.a, f.len); g.fill(); g.restore();
    const across = g.createLinearGradient(x - Math.sin(f.a) * f.len * .25, y + Math.cos(f.a) * f.len * .25, x + Math.sin(f.a) * f.len * .25, y - Math.cos(f.a) * f.len * .25);
    across.addColorStop(0, hsl(h, s, l * .84)); across.addColorStop(.48, hsl(h, s, l * .97)); across.addColorStop(.52, hsl(h - 3, s, l * 1.13)); across.addColorStop(1, hsl(h - 3, s, l * 1.03));
    g.fillStyle = across; leafPath(g, o.shape, x, y, f.a, f.len); g.fill();
    if (o.leaf > 24) { // midrib and a few veins
      g.strokeStyle = hsl(h - 6, s * .8, Math.min(78, l * 1.32)); g.globalAlpha = .55; g.lineWidth = Math.max(.8, o.leaf * .022);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(f.a) * f.len * .93, y + Math.sin(f.a) * f.len * .93); g.stroke();
      g.globalAlpha = .22; for (let v = 1; v < 5; v++) for (const sd of [1, -1]) { const t = v / 5.4, w = OUTLINES[o.shape](Math.min(.97, t + .13)) * f.len * .85, bx = x + Math.cos(f.a) * f.len * t, by = y + Math.sin(f.a) * f.len * t; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(f.a) * f.len * .13 - Math.sin(f.a) * w * sd, by + Math.sin(f.a) * f.len * .13 + Math.cos(f.a) * w * sd); g.stroke(); }
      g.globalAlpha = 1;
    }
    // Two halves folded along the midrib, each leaf tilted its own way: this is what makes a crown glitter.
    const sx = -Math.sin(f.a), sy = Math.cos(f.a);
    leafPath(n, o.shape, x, y, f.a, f.len); const fold = n.createLinearGradient(x - sx * f.len * .25, y - sy * f.len * .25, x + sx * f.len * .25, y + sy * f.len * .25);
    const lo = nrm(f.tx - sx * .3, f.ty - sy * .3), hi = nrm(f.tx + sx * .3, f.ty + sy * .3);
    fold.addColorStop(0, lo); fold.addColorStop(.49, lo); fold.addColorStop(.51, hi); fold.addColorStop(1, hi); n.fillStyle = fold; n.fill();
    if (o.flower && r() < o.flower.share) {
      const fx = f.x + (r() - .5) * 22, fy = f.y + (r() - .5) * 22, R = o.flower.size * (.7 + r() * .5), hue = o.flower.h[0] + r() * o.flower.h[1], fl = o.flower.l[0] + r() * (o.flower.l[1] - o.flower.l[0]);
      for (let p = 0; p < 5; p++) { const a = p * Math.PI * 2 / 5 + r() * .3; g.fillStyle = hsl(hue, o.flower.s, fl + r() * 5); g.beginPath(); g.ellipse(fx + Math.cos(a) * R * .5, fy + Math.sin(a) * R * .5, R * .52, R * .38, a, 0, 7); g.fill(); n.fillStyle = nrm(Math.cos(a) * .6 + (r() - .5) * .5, Math.sin(a) * .6 + (r() - .5) * .5); n.beginPath(); n.ellipse(fx + Math.cos(a) * R * .5, fy + Math.sin(a) * R * .5, R * .52, R * .38, a, 0, 7); n.fill(); }
      g.fillStyle = hsl(44, 60, 58); g.beginPath(); g.arc(fx, fy, R * .16, 0, 7); g.fill();
    }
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

// Sprays are open on purpose: the sky between the shoots is what makes a crown read as leaves and not as paddles.
export const FOLIAGE = {
  oak: { shape: 'lobed', leaf: 74, gap: .62, shoots: 5, side: .42, fork: .95, reach: .76, h: [74, 20], s: 42, l: [21, 38] },
  beech: { shape: 'ovate', leaf: 58, gap: .62, shoots: 6, side: .46, fork: .95, reach: .8, h: [78, 20], s: 46, l: [22, 41] },
  elder: { shape: 'ovate', leaf: 54, gap: .66, shoots: 6, side: .46, fork: 1, reach: .82, h: [80, 24], s: 36, l: [18, 33] },
  apple: { shape: 'round', leaf: 46, gap: .72, shoots: 6, side: .44, fork: .95, reach: .82, h: [76, 22], s: 38, l: [23, 39] },
  poplar: { shape: 'round', leaf: 40, gap: .8, shoots: 7, side: .4, fork: .75, h: [70, 18], s: 44, l: [24, 41], hang: .3 },
  birch: { shape: 'ovate', leaf: 34, gap: .82, shoots: 7, side: .42, fork: .9, h: [66, 18], s: 46, l: [26, 43], twig: 4, twigColour: '#4b3a30' },
  willow: { shape: 'lance', leaf: 74, gap: .3, shoots: 7, side: .24, fork: .42, sweep: .9, h: [68, 16], s: 34, l: [26, 42], twig: 4, leafAngle: .5, reach: .84 },
  cypress: { needles: 19, needleDensity: .8, needleWidth: 2.2, shoots: 8, side: .42, fork: .95, twigs: 1, h: [82, 18], s: 34, l: [21, 38], twig: 4, needleAngle: 1.15 },
  shrub: { shape: 'small', leaf: 36, gap: .62, shoots: 7, side: .42, fork: .95, h: [74, 28], s: 34, l: [19, 36] },
  spruce: { needles: 13, needleDensity: 1, needleWidth: 2.4, shoots: 8, side: .46, fork: .85, sweep: .35, twigs: 2, taper: true, h: [104, 26], s: 26, l: [14, 28], twig: 5, needleAngle: .95 },
  fir: { needles: 13, needleDensity: 1.05, needleWidth: 2.6, shoots: 9, side: .44, fork: .95, sweep: .25, twigs: 2, taper: true, h: [98, 28], s: 27, l: [15, 30], twig: 5, needleAngle: 1 },
  larch: { needles: 13, needleDensity: 1, needleWidth: 2.4, shoots: 9, side: .46, fork: .9, sweep: .35, twigs: 2, taper: true, h: [78, 14], s: 32, l: [22, 38], twig: 4, needleAngle: 1.05 },
  pine: { needles: 62, needleDensity: .8, needleWidth: 1.8, tuft: true, shoots: 6, side: .42, fork: .85, reach: .78, h: [84, 24], s: 28, l: [18, 36], twig: 7, needleAngle: .95 },
  juniper: { needles: 13, needleDensity: 1.1, needleWidth: 3, shoots: 7, side: .42, fork: .75, twigs: 2, h: [78, 28], s: 22, l: [21, 36], twig: 5, needleAngle: .7 },
  column: { needles: 12, needleDensity: 1.1, needleWidth: 3.2, shoots: 8, side: .34, fork: .5, twigs: 2, h: [92, 24], s: 28, l: [16, 30], twig: 4, needleAngle: .6 },
  acacia: { needles: 20, needleDensity: .5, needleWidth: 4, shoots: 7, side: .44, fork: 1, h: [72, 18], s: 34, l: [24, 38], twig: 4, needleAngle: 1.35, twigColour: '#5d5040' },
  fever: { needles: 18, needleDensity: .5, needleWidth: 3.8, shoots: 7, side: .44, fork: 1, h: [66, 16], s: 40, l: [28, 43], twig: 4, needleAngle: 1.35, twigColour: '#7a8048' },
  baobab: { shape: 'ovate', leaf: 58, gap: .8, shoots: 5, side: .42, fork: .95, reach: .8, h: [70, 20], s: 34, l: [22, 37], twig: 8 },
  palm: { frond: true, h: [72, 18], s: 36, l: [23, 40] },
  blossom: { shape: 'ovate', leaf: 26, gap: 1.25, shoots: 6, side: .46, fork: 1, reach: .8, h: [58, 30], s: 30, l: [34, 50], twig: 5, twigColour: '#4a3530', flower: { share: .9, size: 17, h: [338, 14], s: 52, l: [76, 89] } },
};

const cache = new Map();
/** { map, normalMap } for a foliage kind, cached for the session and painted one spray per step. */
export function* paintingLeaves(kind, size = 1024) {
  const key = `${kind}:${size}`; if (cache.has(key)) return cache.get(key);
  const o = FOLIAGE[kind], sheets = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = c.height = CELL * 2; return c.getContext('2d', { willReadFrequently: true }); });
  sheets[1].fillStyle = 'rgb(128,128,255)'; sheets[1].fillRect(0, 0, CELL * 2, CELL * 2);
  for (let i = 0; i < 4; i++) {
    for (const g of sheets) { g.save(); g.translate(i % 2 * CELL, (i >> 1) * CELL); g.beginPath(); g.rect(1, 1, CELL - 2, CELL - 2); g.clip(); }
    yield* (o.frond ? paintFrond : paintSpray)(sheets[0], sheets[1], o, rng(811 + i * 97 + kind.length * 13));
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
