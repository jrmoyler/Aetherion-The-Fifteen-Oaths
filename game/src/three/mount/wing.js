// The glider: a gull wing of dyed cloth on bent-wood ribs, flown by the bar beneath it. The leading spar rises to an
// elbow and sweeps back to the tip, the trailing edge is cut to a point at every rib, and the Oath's star is painted
// across the middle where the two halves meet. The cloth bellies between the ribs and flutters at its free edge.
import { BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, SRGBColorSpace, TubeGeometry, Vector3 } from 'three';
import { weathered } from '../weathering.js';
import { OATH_BY_ID } from '@shared/oaths.js';

const SPAN = 2.75, CHORD = 1.8, RIBS = 5, ELBOW = .4;
const smooth = (t) => t * t * (3 - 2 * t);
/** The leading edge at `t` from root (0) to tip (1), then a point `s` of the way back along the chord. */
function lead(t) { const k = Math.min(1, t / ELBOW), out = Math.max(0, t - ELBOW) / (1 - ELBOW); return [t * SPAN, .06 + .24 * smooth(k) - .3 * out * out, .52 + .24 * smooth(k) - 1.02 * out ** 1.6]; }
function surface(t, s) {
  const [x, y, z] = lead(t), chord = CHORD * (1 - .7 * t ** 1.25), bay = Math.abs(Math.sin(t * RIBS * Math.PI));
  const cut = .17 * bay * (1 - .45 * t); // scalloped back from the ribs' points
  return [x, y + Math.sin(s * Math.PI) * (.05 + .1 * bay) * (1 - .5 * t) - s * s * .05, z - (chord - cut * chord) * s];
}

/** One half's cloth, painted: weave, a gradient to the tip, a trimmed hem, rib seams and half of the Oath's star. */
function paint(oath) {
  if (typeof document === 'undefined') return null;
  const o = OATH_BY_ID[oath], pal = o?.palette ?? {}, W = 512, H = 384, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), col = (c, m = '#ffffff', k = 0) => `#${new Color(c).lerp(new Color(m), k).getHexString()}`;
  // The cloth is the Oath's own dye, kept clear of black and of white so the pattern shows by day and by night.
  const dye = new Color(pal.secondary ?? '#c8b49a'), hsl = dye.getHSL({}); dye.setHSL(hsl.h, hsl.s, Math.min(.72, Math.max(.3, hsl.l)));
  const body = `#${dye.getHexString()}`, dark = col(pal.primary ?? '#333', body, .25), trim = col(pal.accent ?? '#c9a45a', '#ffffff', .05);
  const grad = g.createLinearGradient(0, 0, W, 0); grad.addColorStop(0, col(body, '#ffffff', .16)); grad.addColorStop(.55, body); grad.addColorStop(1, dark); g.fillStyle = grad; g.fillRect(0, 0, W, H);
  // Feather bands from each bay's trailing point, darker toward the hem.
  for (let row = 0; row < 3; row++) for (let i = 0; i < RIBS * 2; i++) {
    const w = W / RIBS / 2, x = (i + .5) * w, y = H * (.52 + row * .15); g.fillStyle = row % 2 ? col(dark, body, .35) : col(trim, body, .55); g.globalAlpha = .5;
    g.beginPath(); g.moveTo(x - w * .5, y); g.quadraticCurveTo(x - w * .5, y + H * .11, x, y + H * .15); g.quadraticCurveTo(x + w * .5, y + H * .11, x + w * .5, y); g.fill();
  }
  g.globalAlpha = 1; g.fillStyle = trim; g.fillRect(0, H * .93, W, H * .07); g.fillStyle = dark; g.fillRect(0, H * .915, W, H * .012); g.fillRect(0, 0, W, H * .06);
  g.strokeStyle = 'rgba(20,14,10,.5)'; g.lineWidth = 3; for (let i = 1; i < RIBS; i++) { const x = i / RIBS * W; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  g.strokeStyle = 'rgba(255,244,220,.5)'; g.lineWidth = 1.2; g.setLineDash([6, 5]); for (let i = 1; i < RIBS; i++) for (const d of [-5, 5]) { const x = i / RIBS * W + d; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } g.setLineDash([]);
  // The star: centred on the root edge, so the other half completes it. Wider in v than u because the cloth is.
  const n = 5 + ((o?.index ?? 1) % 5), step = n % 2 ? (n - 1) / 2 : n / 2 - 1, rx = W * .2, ry = H * .27, cy = H * .36;
  g.fillStyle = dark; g.beginPath(); g.ellipse(0, cy, rx * 1.18, ry * 1.18, 0, 0, 7); g.fill(); g.strokeStyle = trim; g.lineWidth = 7; g.beginPath(); g.ellipse(0, cy, rx * 1.08, ry * 1.08, 0, 0, 7); g.stroke();
  g.lineWidth = 6; g.lineJoin = 'round'; for (let i = 0; i < n; i++) { const p = (k) => { const a = -Math.PI / 2 + k / n * Math.PI * 2; return [Math.cos(a) * rx, cy + Math.sin(a) * ry]; }; g.beginPath(); g.moveTo(...p(i)); g.lineTo(...p(i + step)); g.stroke(); }
  // Weave and wear.
  let seed = 7 + (o?.index ?? 0); const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.07)'; if (i & 1) g.fillRect(rnd() * W, rnd() * H, 10 + rnd() * 34, 1); else g.fillRect(rnd() * W, rnd() * H, 1, 10 + rnd() * 34); }
  const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t;
}

function clothGeometry(side) {
  const N = RIBS * 4, M = 7, pos = [], uv = [], slack = [], idx = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const t = i / N, s = j / M, [x, y, z] = surface(t, s); pos.push(side * x, y, z); uv.push(t, 1 - s); slack.push(s * s * (.35 + .65 * Math.abs(Math.sin(t * RIBS * Math.PI))), t * 9 + side); }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; if (side > 0) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('aSlack', new BufferAttribute(new Float32Array(slack), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const tube = (points, r, sides = 10, seg = points.length * 2) => new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), seg, r, sides);

function half(side, cloth, wood, metal) {
  const g = new Group(), at = (t, s, up = .012) => { const [x, y, z] = surface(t, s); return [side * x, y + up, z]; };
  const add = (geometry, material) => { const m = new Mesh(geometry, material); m.castShadow = true; g.add(m); return m; };
  add(clothGeometry(side), cloth);
  add(tube([0, .15, .3, .4, .55, .75, .9, 1].map((t) => at(t, 0)), .036, 6, 18), wood);
  for (let i = 1; i <= RIBS; i++) { const t = i / RIBS; if (t < 1) add(tube([0, .3, .65, 1.02].map((s) => at(t, s)), .016, 5, 7), wood); }
  const claw = add(new ConeGeometry(.045, .24, 14), metal); claw.position.set(...at(ELBOW, 0)); claw.rotation.x = Math.PI / 2 - .25; claw.position.z += .1;
  const tip = add(new ConeGeometry(.03, .2, 14), metal); tip.position.set(...at(1, 0)); tip.rotation.z = -side * 1.9;
  const wire = add(tube([[side * .3, -.42, .5], at(ELBOW, .04, -.02)], .006, 3, 1), metal); wire.castShadow = false;
  return g;
}

/** → { root, left, right, flutter(time, wind), materials, textures, open, vel } */
export function buildGlider(oath) {
  const o = OATH_BY_ID[oath], pal = o?.palette ?? {}, map = paint(oath), air = { value: new Vector3(0, 0, 0) };
  const cloth = new MeshStandardMaterial({ map, color: map ? '#ffffff' : pal.secondary ?? '#c8b49a', roughness: .82, side: DoubleSide, emissive: new Color(o?.accent ?? '#000000'), emissiveMap: map, emissiveIntensity: .1 });
  cloth.onBeforeCompile = (shader) => {
    shader.uniforms.uAir = air;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aSlack;\nuniform vec3 uAir;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += aSlack.x * uAir.y * (sin(uAir.x * 21. - position.z * 7. + aSlack.y) * .035 + sin(uAir.x * 34. + aSlack.y * 2.3) * .016);');
  };
  cloth.customProgramCacheKey = () => 'glider-cloth';
  const wood = new MeshStandardMaterial({ color: '#7a5532', roughness: .62 }), metal = new MeshStandardMaterial({ color: pal.accent ?? '#c9a45a', roughness: .36, metalness: .75 });
  for (const m of [wood, metal]) weathered(m, { held: true, amount: .7 });
  const root = new Group(); root.name = 'Glider';
  const left = half(1, cloth, wood, metal), right = half(-1, cloth, wood, metal);
  const add = (geometry, material, x = 0, y = 0, z = 0) => { const m = new Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = true; root.add(m); return m; };
  add(tube([[0, .1, .8], [0, .07, .2], [0, .05, -.6], [0, .12, -1.35]], .032, 6, 10), wood); // keel
  add(new ConeGeometry(.06, .3, 16), metal, 0, .1, .92).rotation.x = Math.PI / 2;
  add(new CylinderGeometry(.021, .021, .78, 14), wood, 0, -.42, .5).rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) { add(tube([[s * .06, .06, .34], [s * .34, -.42, .5]], .017, 10, 2), wood); add(new CylinderGeometry(.03, .03, .16, 14), metal, s * .27, -.42, .5).rotation.z = Math.PI / 2; }
  // Two long pennons off the tail, in links so that they ripple.
  const pennons = [];
  for (const s of [-1, 1]) { let parent = root; for (let i = 0; i < 4; i++) { const link = new Group(); link.position.set(i ? 0 : s * .07, i ? 0 : .1, i ? -.24 : -1.3); const strip = new Mesh(new BoxGeometry(.085 - i * .014, .008, .25).translate(0, 0, -.12), i % 2 ? metal : cloth); link.add(strip); parent.add(link); parent = link; pennons.push({ link, phase: i * .9 + s }); } }
  root.add(left, right);
  return {
    root, left, right, open: 0, vel: 0, materials: [cloth, wood, metal], textures: map ? [map] : [],
    flutter(time, wind) { air.value.set(time % 600, .35 + wind, 0); for (const p of pennons) p.link.rotation.set(Math.sin(time * 9 - p.phase) * .2 * (.4 + wind), Math.sin(time * 6.3 - p.phase) * .16, 0); },
  };
}
