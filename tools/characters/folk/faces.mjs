// A face is a hand's breadth of a figure and gets as many pixels as a hand's breadth of skirt, which is too few to have
// eyes. This gives every head its own strip under the picture, cut from the source at close to its own size.

/** Give head triangles their own vertices. Returns the source boxes and their places in the strip, all 0..1. */
export function liftHead({ P, N, UV, index, spec, wide, tall, source = 2048 }) {
  const top = spec.neck - .02, faces = [], parent = new Map(), find = (v) => { while (parent.get(v) !== v) { parent.set(v, parent.get(parent.get(v))); v = parent.get(v); } return v; };
  for (let t = 0; t < index.length; t += 3) {
    const f = [index[t], index[t + 1], index[t + 2]]; if (Math.min(...f.map((v) => P[v * 3 + 1])) <= top || Math.abs(P[f[0] * 3] - spec.cx) >= .13) continue;
    faces.push(t); for (const v of f) if (!parent.has(v)) parent.set(v, v); parent.set(find(f[1]), find(f[0])); parent.set(find(f[2]), find(f[0]));
  }
  const islands = new Map();
  for (const v of parent.keys()) {
    const r = find(v), b = islands.get(r) ?? { x0: 9, y0: 9, x1: -9, y1: -9, front: 0, n: 0 }, x = UV[v * 2], y = UV[v * 2 + 1];
    b.x0 = Math.min(b.x0, x); b.y0 = Math.min(b.y0, y); b.x1 = Math.max(b.x1, x); b.y1 = Math.max(b.y1, y); b.n++;
    if (N[v * 3 + 2] > .1 && P[v * 3 + 1] < spec.neck + .11 && Math.abs(P[v * 3] - spec.cx) < .06) b.front++; islands.set(r, b);
  }
  // The face at full size; the back of a head, a hat and a crown at half that.
  const list = [...islands].map(([id, b]) => ({ id, ...b, share: b.front / b.n > .3 ? 1 : .5 })), pad = 2;
  const pack = (s) => { let x = 0, y = 0, row = 0; const at = new Map();
    for (const b of [...list].sort((p, q) => (q.y1 - q.y0) * q.share - (p.y1 - p.y0) * p.share)) {
      const w = Math.ceil((b.x1 - b.x0) * source * s * b.share) + pad * 2, h = Math.ceil((b.y1 - b.y0) * source * s * b.share) + pad * 2; if (w > wide) return null;
      if (x + w > wide) { x = 0; y += row; row = 0; } if (y + h > tall) return null; at.set(b.id, [x, y, w, h]); x += w; row = Math.max(row, h);
    } return at; };
  let scale = 1, at; while (!(at = pack(scale))) scale -= .02;
  const boxes = list.map((b) => { const [x, y, w, h] = at.get(b.id), k = source * scale * b.share, u = w / k, v = h / k, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2; return { id: b.id, from: [cx - u / 2, cy - v / 2, u, v], to: [x / wide, y / tall, w / wide, h / tall] }; });
  return { faces, scale, boxes, box: new Map(boxes.map((b) => [b.id, b])), find };
}

/** Texture coordinates for a picture with the body above and the heads below; `body` is the body's share of the height. */
export function placeUV({ UV, index, lifted, body, count }) {
  const uv = [], from = [], ids = new Map(), out = index.slice(), take = (v) => { const b = lifted.box.get(lifted.find(v)); const key = v; if (ids.has(key)) return ids.get(key); const id = count + from.length;
    ids.set(key, id); from.push(v); uv.push(b.to[0] + (UV[v * 2] - b.from[0]) / b.from[2] * b.to[2], body + (1 - body) * (b.to[1] + (UV[v * 2 + 1] - b.from[1]) / b.from[3] * b.to[3])); return id; };
  for (const t of lifted.faces) for (let k = 0; k < 3; k++) out[t + k] = take(index[t + k]);
  return { index: out, from, uv };
}

// python: source, target, width, height, body share, quality, boxes (JSON), mend, lens. `mend` paints over skin the figure's painter left blank.
export const COMPOSE = `
import sys, json
from PIL import Image, ImageFilter
import numpy as np
src, dst, w, h, body, q, boxes, mend = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), float(sys.argv[5]), int(sys.argv[6]), json.load(open(sys.argv[7])), sys.argv[8] == '1'; lens = json.loads(sys.argv[9])
im = Image.open(src).convert('RGB'); W, H = im.size; out = Image.new('RGB', (w, h)); top = round(h * body); out.paste(im.resize((w, top), Image.LANCZOS), (0, 0))
if mend:
    a = np.asarray(im).astype(float); hi, lo = a.max(2), a.min(2); m = np.zeros((H, W), 'u1')
    for b in boxes:
        x, y, u, v = b['from']; m[max(0, int(y * H)):int((y + v) * H) + 1, max(0, int(x * W)):int((x + u) * W) + 1] = 1
    skin = (m > 0) & (a[..., 0] > a[..., 2] * 1.35) & (hi > 90); tone = np.median(a[skin], 0); pale = (m > 0) & (lo > 95) & (hi - lo < 62)
    f = Image.fromarray((pale * 255).astype('u1')).filter(ImageFilter.MinFilter(9)).filter(ImageFilter.MaxFilter(19)).filter(ImageFilter.GaussianBlur(4)); k = np.asarray(f)[..., None] / 255
    light = a.mean(2, keepdims=True); mid = np.median(light[pale]); im = Image.fromarray(np.clip(a * (1 - k) + tone * np.clip(light / mid, .7, 1.12) * k, 0, 255).astype('u1'))
if lens:
    # Spectacles that were painted as blank white discs: smoked glass, darker above, with the sky's reflection across it.
    a = np.asarray(im).astype(float)
    for cx, cy in lens:
        b = next(b for b in boxes if b['from'][0] <= cx <= b['from'][0] + b['from'][2] and b['from'][1] <= cy <= b['from'][1] + b['from'][3])
        x, y, u, v = b['from']; x0, x1, y0, y1 = int(x * W), int((x + u) * W) + 1, int(y * H), int((y + v) * H) + 1; part = a[y0:y1, x0:x1]
        disc = Image.fromarray(((part.min(2) > 185) * 255).astype('u1')).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1.2)); k = np.asarray(disc)[..., None] / 255
        gy, gx = np.mgrid[0:1:part.shape[0] * 1j, 0:1:part.shape[1] * 1j]; shine = np.exp(-((gx + gy - .72) / .09) ** 2) * .5 + np.exp(-((gx + gy - .95) / .035) ** 2) * .3
        glass = np.array([46., 36., 30.]) * (1 + .5 * gy[..., None]) + shine[..., None] * np.array([92., 104., 118.]); a[y0:y1, x0:x1] = part * (1 - k) + glass * k
    im = Image.fromarray(np.clip(a, 0, 255).astype('u1'))
for b in boxes:
    x, y, u, v = b['from']; X, Y, U, V = b['to']; dw, dh = max(1, round(U * w)), max(1, round(V * (h - top)))
    out.paste(im.transform((dw, dh), Image.EXTENT, (x * W, y * H, (x + u) * W, (y + v) * H), Image.BICUBIC) if u * W <= dw * 1.3 else im.resize((dw, dh), Image.LANCZOS, box=(max(0, x * W), max(0, y * H), min(W, (x + u) * W), min(H, (y + v) * H))), (round(X * w), top + round(Y * (h - top))))
out.save(dst, 'WEBP', quality=q, method=6)
`;
