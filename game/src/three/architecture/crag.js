// A crag as weather leaves it: vertical joints split the mass into buttresses that end at different heights, beds of
// harder and softer rock step in and out up the face, and gullies run where two buttresses meet. The outline still
// follows the city plan's footprint and height, so its colliders and skyline are unchanged.
const TAU = Math.PI * 2;
const hash = (a, b, c = 0) => { let v = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177); v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
const ease = (t) => t * t * (3 - 2 * t), step = (a, b, x) => ease(Math.max(0, Math.min(1, (x - a) / (b - a))));
/** Value noise that wraps `wrap` cells round the first axis. */
function noise(u, v, wrap, seed) {
  const i = Math.floor(u), j = Math.floor(v), f = ease(u - i), g = ease(v - j), at = (x, y) => hash(((x % wrap) + wrap) % wrap, y, seed);
  return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
}

/**
 * envelope: [[height, radius], ...] from foot to top. Returns { P, N, I } around the foot's centre.
 * Vertices sit every couple of metres; the finer relief belongs to the material.
 */
/** crest: 0 every buttress ends at its own height, 1 they all reach the rim, as in flat-bedded country.
 *  worn: how far each facet is softened toward its neighbours; ice and snow leave rounder rock than sun does. */
export function cragGeometry(envelope, seed, detail = 1, crest = 0, worn = .42) {
  const height = envelope.at(-1)[0], foot = envelope[0][1], joints = 5 + Math.floor(hash(seed, 1) * 4);
  const cols = Math.max(20, Math.min(72, Math.round(foot * TAU / 1.7 * detail))), rows = Math.max(12, Math.min(58, Math.round(height / 1.5 * detail)));
  const envelopeAt = (y) => { for (let k = 1; k < envelope.length; k++) if (y <= envelope[k][0]) { const [y0, r0] = envelope[k - 1], [y1, r1] = envelope[k]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0); } return envelope.at(-1)[1]; };
  // Buttresses: uneven widths, each with its own reach and its own top.
  const edges = [0]; for (let k = 0; k < joints; k++) edges.push(edges[k] + .55 + hash(seed, k, 2)); const total = edges[joints];
  const reach = [], tops = []; for (let k = 0; k < joints; k++) { reach.push(.84 + .22 * hash(seed, k, 3)); tops.push(k === Math.floor(hash(seed, 9) * joints) ? 1 : 1 - (1 - .62 - .38 * Math.pow(hash(seed, k, 4), .7)) * (1 - crest)); }
  // Beds: thickness 2 to 7 m, hard ones proud of the soft ones below them.
  const beds = [[0, .3]]; while (beds.at(-1)[0] < height) beds.push([beds.at(-1)[0] + 2 + 5 * hash(seed, beds.length, 5), hash(seed, beds.length, 6)]);
  const shape = (u, y) => {
    const wander = (noise(u * 6, y / 7, 6, seed + 7) - .5) * .09, at = (((u + wander) % 1) + 1) % 1 * total; let k = 0; while (k < joints - 1 && at > edges[k + 1]) k++;
    const width = edges[k + 1] - edges[k], into = Math.min(at - edges[k], edges[k + 1] - at) / width, next = at - edges[k] < width / 2 ? (k + joints - 1) % joints : (k + 1) % joints;
    const blend = .5 + .5 * step(0, .16, into), own = reach[k] * blend + reach[next] * (1 - blend), gully = 1 - step(0, .13, into);
    const sag = y + (noise(u * 4, 3, 4, seed + 11) - .5) * 5; let b = 0; while (b < beds.length - 2 && sag > beds[b + 1][0]) b++;
    const climb = (sag - beds[b][0]) / (beds[b + 1][0] - beds[b][0]), proud = beds[b][1] + (beds[b + 1][1] - beds[b][1]) * step(.86, 1, climb);
    const top = height * (tops[k] * blend + tops[next] * (1 - blend)) + (noise(u * 9, 5, 9, seed + 13) - .5) * height * .09 * (1 - crest * .6), over = y - top, r = envelopeAt(y);
    // Past its own top a buttress steps back to the body behind it; loose ground banks up at the foot.
    const cut = step(-.03 * height, .035 * height, over) * .34, scree = Math.pow(1 - y / height, 7) * .16;
    // Joints and beds cut the face into blocks; each has slipped or lost a skin of its own.
    const course = Math.floor(u * joints * 2.6 + hash(b, seed, 27) * 3), block = (hash(course, b, seed + 29) - .5) * .17 * step(.03, .2, climb);
    const rough = (noise(u * 14, y / 3.4, 14, seed + 17) - .5) * .11 + (noise(u * 31, y / 1.7, 31, seed + 19) - .5) * .05;
    return Math.max(.16 * foot, r * (own * (1 - cut) - gully * .13 + (proud - .5) * .17 + block + rough + scree + .06));
  };
  const P = [], N = [], I = [];
  for (let j = 0; j <= rows; j++) { const y = height * j / rows; for (let i = 0; i <= cols; i++) { const u = i % cols / cols, a = u * TAU, r = shape(u, y), lift = j === rows ? (noise(u * 5, 8, 5, seed + 23) - .5) * height * .05 : 0; P.push(Math.sin(a) * r, y + lift, Math.cos(a) * r); } }
  const w = cols + 1; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const k = j * w + i; I.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); }
  // The summit closes in two rings, uneven like the rest.
  const rim = rows * w; for (const [scale, rise] of [[.62, .02], [.001, .012]]) { const base = P.length / 3; for (let i = 0; i <= cols; i++) { const s = rim + i; P.push(P[s * 3] * scale, height * (1 + rise * (.4 + noise(i % cols / cols * 6, scale * 9, 6, seed + 29))) , P[s * 3 + 2] * scale); } const under = scale === .55 ? rim : base - w; for (let i = 0; i < cols; i++) I.push(under + i, under + i + 1, base + i, under + i + 1, base + i + 1, base + i); }
  for (let k = 0; k < P.length; k++) N.push(0);
  for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (const k of [a, b, c]) for (let q = 0; q < 3; q++) N[k + q] += n[q]; }
  for (let j = 0; j < P.length / 3 / w; j++) for (let q = 0; q < 3; q++) { const a = j * w * 3 + q, b = a + cols * 3, s = N[a] + N[b]; N[a] = N[b] = s; }
  for (let k = 0; k < N.length; k += 3) { let l = Math.hypot(N[k], N[k + 1], N[k + 2]); if (l < 1e-9) { N[k + 1] = 1; l = 1; } N[k] /= l; N[k + 1] /= l; N[k + 2] /= l; }
  // Stone breaks: every facet keeps most of its own direction, softened a little toward its neighbours. In a tight
  // fold the softened normals would point through the face; such a facet keeps its own entirely.
  const Q = [], M = [];
  for (let t = 0; t < I.length; t += 3) {
    const k = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], u = [0, 1, 2].map((q) => P[k[1] + q] - P[k[0] + q]), v = [0, 1, 2].map((q) => P[k[2] + q] - P[k[0] + q]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); if (l < 1e-9) continue;
    const own = n.map((x) => x / l), soft = own.reduce((sum, x, q) => sum + x * (N[k[0] + q] + N[k[1] + q] + N[k[2] + q]), 0) > .15 ? worn : 0;
    for (const c of k) { const m = own.map((x, q) => x * (1 - soft) + N[c + q] * soft), d = Math.hypot(...m) || 1; Q.push(P[c], P[c + 1], P[c + 2]); M.push(m[0] / d, m[1] / d, m[2] / d); }
  }
  return { P: Q, N: M, I: Array.from({ length: Q.length / 3 }, (_, k) => k) };
}
