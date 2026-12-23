// The two TSL packs lay one gold rune circle under all twenty of their spells, so a cherry tree, a hydra and a blizzard
// arrive on the same floor. Here each spell gets a mark of its own, drawn into the canvas the pack already samples, and
// its light is turned to the spell's colour. The packs stay as they were imported; only their live circle is redrawn.

const TAU = Math.PI * 2, UP = -Math.PI / 2;
const SIZE = 2048;

/** A pen in metres, origin at the landing point, +y toward the caster's camera. Radii stay inside the pack's 5.9 m sheet. */
function pen(c, scale) {
  const at = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
  const p = {
    line(points, width = .05, closed = false) {
      c.lineWidth = width; c.beginPath();
      points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
      if (closed) c.closePath(); c.stroke();
    },
    fill(points) { c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); },
    arc(r, width = .05, from = 0, to = TAU, x = 0, y = 0) { c.lineWidth = width; c.beginPath(); c.arc(x, y, r, from, to); c.stroke(); },
    dot(r, x = 0, y = 0) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); },
    /** The same stroke n times around the centre; `draw(i)` works with +x pointing outward. */
    around(n, draw, turn = 0) { for (let i = 0; i < n; i++) { c.save(); c.rotate(i / n * TAU + turn); draw(i); c.restore(); } },
    /** A closed or open curve given in polar form. */
    polar(radius, width, turns = 1, steps = 240) { p.line(Array.from({ length: steps + 1 }, (_, i) => { const a = i / steps * TAU * turns; return at(a, radius(a)); }), width); },
    ngon(n, r, width, turn = UP) { p.line(Array.from({ length: n }, (_, i) => at(turn + i / n * TAU, r)), width, true); },
    /** Star polygon {n/k}. */
    star(n, k, r, width, turn = UP) { for (let s = 0; s < n; s++) p.line([at(turn + s / n * TAU, r), at(turn + (s + k) / n * TAU, r)], width); },
    /** Everything inside r is wiped, so a centre can sit on open floor. */
    clear(r, x = 0, y = 0) { c.save(); c.globalCompositeOperation = 'destination-out'; p.dot(r, x, y); c.restore(); },
    ink(alpha) { c.globalAlpha = alpha; },
    at,
  };
  c.setTransform(scale, 0, 0, scale, SIZE / 2, SIZE / 2);
  c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = c.fillStyle = '#fff'; c.globalAlpha = 1;
  return p;
}

// Fixed scatter: the same spell always leaves the same mark.
const scatter = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;

/** Spell → the colour its circle rests in and is lit with, and the mark itself. */
export const SHOT_CIRCLES = {
  'vfx-shots': {
    // A snow crystal: six barbed arms in a cut hexagon.
    cryo: { color: '#7fd4ff', draw(p) {
      p.ngon(6, 5, .09, 0); p.ngon(6, 4.72, .03, 0);
      p.around(6, () => { p.line([[.7, 0], [4.7, 0]], .07); for (const [x, l] of [[1.5, .5], [2.3, .85], [3.1, 1], [3.9, .6]]) for (const s of [-1, 1]) p.line([[x, 0], [x + l * .6, s * l * .8]], .045); });
      p.ngon(6, 1.1, .05, 0);
    } },
    // One white line enters a prism; seven leave it.
    prism: { color: '#d9ccff', draw(p) {
      p.ngon(3, 3.1, .1); p.ngon(3, 2.7, .035); p.ngon(3, 5.1, .06, -UP); p.ngon(3, 4.7, .03, -UP);
      p.around(3, () => { for (let k = -3; k <= 3; k++) p.line([p.at(k * .03, 1.75), p.at(k * .115, 5.1 - Math.abs(k) * .16)], .035); }, -UP);
      p.dot(.14);
    } },
    // A sun in splendour: straight rays between waving ones.
    solar: { color: '#ff7a22', draw(p) {
      p.arc(2.15, .1); p.arc(1.9, .035);
      p.around(12, i => {
        if (i % 2) return p.fill([[2.4, -.26], [2.4, .26], [4.35, 0]]);
        for (const s of [-1, 1]) p.line(Array.from({ length: 21 }, (_, k) => { const t = k / 20; return [2.35 + t * 2.75, s * .36 * (1 - t) + Math.sin(t * 9) * .2 * t]; }), .06);
      });
      p.around(24, () => p.dot(.045, 4.95, 0), TAU / 48);
    } },
    // The deep: scallops of swell, moon phases on the tide line.
    aurora: { color: '#3fe0c4', draw(p) {
      for (const [r, n, w] of [[4.9, 18, .07], [4.3, 18, .04], [3.75, 18, .03]]) p.polar(a => r - Math.abs(Math.sin(a * n / 2 + r)) * .34, w);
      p.arc(3.05, .05);
      p.around(8, i => { const f = Math.abs(i - 4) / 4; p.clear(.36, 3.05, 0); p.arc(.27, .04, 0, TAU, 3.05, 0); p.dot(.27, 3.05, 0); if (f) p.clear(.27, 3.05 + (1.05 - f) * .5, 0); p.arc(.27, .035, 0, TAU, 3.05, 0); });
    } },
    // A mourning wreath: thorns turned outward, and tears.
    banshee: { color: '#4ff0cf', draw(p) {
      p.polar(a => 4.35 + Math.sin(a * 9) * .2, .07); p.polar(a => 4.35 - Math.sin(a * 9) * .2, .07);
      p.around(18, i => p.fill([[4.45, -.1], [4.4, .16], [i % 2 ? 5.1 : 4.85, .34]]));
      p.around(9, () => { p.line([[3.6, 0], [2.75, .17], [2.5, 0], [2.75, -.17]], .045, true); p.dot(.05, 2.2, 0); });
      p.arc(1.7, .04, .35, TAU - .35); p.arc(1.5, .025, .8, TAU - .8);
    } },
    // Quicksilver: its alchemical sign, and beads run together at the rim.
    mercury: { color: '#a9c3ea', draw(p) {
      p.around(14, i => { const r = .16 + (i * 5 % 7) * .035; p.dot(r, 4.8, 0); });
      p.arc(4.8, .06); p.arc(4.25, .03);
      p.arc(1.15, .11, 0, TAU, 0, -.55); p.arc(1.15, .11, .25, Math.PI - .25, 0, -2.75);
      p.line([[0, .6], [0, 2.9]], .11); p.line([[-.95, 1.75], [.95, 1.75]], .11);
      for (const s of [-1, 1]) { p.line([[s * 3.9, .9], [s * 2.5, .9], [s * 3.2, -.35]], .05, true); p.line([[s * 3.6, .3], [s * 2.8, .3]], .04); }
    } },
    // An eight-fold khatam, the lattice of a desert court.
    djinn: { color: '#e79a45', draw(p) {
      p.star(8, 2, 5.05, .08); p.star(8, 3, 5.05, .035); p.star(16, 5, 3.75, .028); p.star(8, 2, 2.6, .06);
      p.around(8, () => { p.line([[4.2, 0], [4.5, .2], [4.8, 0], [4.5, -.2]], .04, true); }, UP);
    } },
    // A fairy ring: threads branching from the middle to a circle of caps.
    spore: { color: '#a4d94a', draw(p) {
      const rnd = scatter(77);
      const branch = (x, y, a, l, w) => { if (l < .3) return; const nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l; if (Math.hypot(nx, ny) > 4.4) return; p.line([[x, y], [nx, ny]], w); branch(nx, ny, a + .2 + rnd() * .45, l * .84, w * .8); branch(nx, ny, a - .2 - rnd() * .45, l * .78, w * .75); };
      for (let i = 0; i < 9; i++) branch(...p.at(i / 9 * TAU, .8), i / 9 * TAU, 1.05, .08);
      p.around(22, i => { const r = .15 + (i * 7 % 5) * .045, x = 4.85 + (i % 3 - 1) * .12; p.arc(r, .05, -Math.PI / 2, Math.PI / 2, x, 0); p.line([[x, -r], [x, r]], .05); p.line([[x, 0], [x - .3, 0]], .05); });
    } },
    // A firing solution: brackets, ranging ticks, a broken cross.
    orbital: { color: '#ff3b30', draw(p) {
      p.around(4, () => { p.arc(5, .12, -.5, .5); p.line([[5, 0], [3.1, 0]], .05); p.line([[2.5, 0], [1.6, 0]], .05); p.line([[3.5, -.16], [3.5, .16]], .04); });
      p.around(72, i => p.line([[4.2, 0], [i % 6 ? 4.35 : 4.6, 0]], .03));
      p.around(4, () => p.line([[2.6, 2.1], [2.6, 2.6], [2.1, 2.6]], .09));
      p.arc(4.15, .03); p.arc(1.35, .06);
    } },
    // The one that keeps its gold: a dial, hours cut deep and minutes light.
    chrono: { color: '#ffc45a', draw(p) {
      p.arc(5, .1); p.arc(4.78, .03); p.arc(3.7, .05);
      p.around(60, i => { if (i % 5) p.line([[4.5, 0], [4.72, 0]], .03); });
      p.around(12, i => { for (let k = 0; k <= i % 3; k++) { const y = (k - (i % 3) / 2) * .22; p.line([[3.9, y], [4.55, y]], i % 3 ? .06 : .11); } }, UP);
      for (let i = 0; i < 24; i++) p.arc(.42, .035, i / 24 * TAU + .3, i / 24 * TAU + 2.2, ...p.at(i / 24 * TAU, 2.75));
      p.arc(3.15, .035); p.arc(2.2, .06);
    } },
  },
  'vfx-shots-2': {
    // Forked strokes running in from a ring that has been struck open.
    tempest: { color: '#8f8dff', draw(p) {
      p.around(8, i => { p.arc(4.95, .08, -.3, .28); p.line([[4.9, .1], [4.1, -.24], [3.9, .2], [3.05, -.16], [2.85, .14], [1.9, 0]], .07); p.line([[3.9, .2], [3.35, .6], [3.1, .45]], .035); if (i % 2) p.line([[4.1, -.24], [3.5, -.72]], .035); });
      p.polar(a => 1.6 + (Math.round(a * 14) % 2 ? .12 : -.12), .035);
    } },
    // A star chart: a dozen fixed stars, joined.
    starfall: { color: '#ff8b4a', draw(p) {
      const rnd = scatter(4021), stars = Array.from({ length: 15 }, (_, i) => p.at(i / 15 * TAU + rnd() * .3, 2.2 + rnd() * 2.3));
      p.arc(5, .05); p.around(36, i => p.line([[5, 0], [i % 3 ? 5.12 : 5.3, 0]], .04));
      p.ink(.55); for (let i = 0; i < 15; i += 1) if (i % 4 !== 3) p.line([stars[i], stars[(i + 1) % 15]], .03); p.ink(1);
      stars.forEach(([x, y], i) => { const r = .16 + (i % 3) * .09; p.clear(r * .9, x, y); for (let k = 0; k < 4; k++) { const [dx, dy] = p.at(k * Math.PI / 4, k % 2 ? r * .6 : r * 1.3); p.line([[x - dx, y - dy], [x + dx, y + dy]], .035); } p.dot(r * .36, x, y); });
    } },
    // An enso: one loaded brush, lifted before it closes, and its spatter.
    ink: { color: '#ff3a24', draw(p) {
      const rnd = scatter(9119);
      for (let h = 0; h < 34; h++) { const r = 4.05 + h * .031, a = -.4 - rnd() * .22, b = a + 4.4 + rnd() * 1.5; p.ink(.15 + rnd() * rnd() * .85); p.arc(r + Math.sin(h) * .02, .035, a, b); }
      p.ink(1); for (let i = 0; i < 26; i++) { const [x, y] = p.at(-1.1 + rnd() * .75, 3.4 + rnd() * 2); p.dot(.02 + rnd() * .1, x, y); }
    } },
    // Arms of a whirlpool, tightening.
    maelstrom: { color: '#27c9dc', draw(p) {
      p.around(9, i => { for (const [off, w] of [[0, .09], [.13, .035]]) p.line(Array.from({ length: 40 }, (_, k) => p.at(off + k / 39 * 1.9, 5.1 * Math.pow(.2, k / 39))), i % 3 ? w * .7 : w); });
    } },
    // Five notched petals, and five more behind them.
    sakura: { color: '#ff9cc4', draw(p) {
      const petal = (r, w) => { for (const s of [-1, 1]) p.line(Array.from({ length: 25 }, (_, k) => { const t = k / 24; return [.55 + (r - .55) * t - (t > .9 ? (t - .9) * r * .9 : 0), s * Math.sin(Math.pow(t, .8) * Math.PI) * r * .33]; }), w); };
      p.around(5, () => petal(5.1, .08), UP); p.around(5, () => petal(3.4, .045), -UP);
      p.around(5, () => { for (const a of [-.16, 0, .16]) { p.line([p.at(a, .7), p.at(a, 1.8)], .03); p.dot(.07, ...p.at(a, 1.9)); } }, UP);
    } },
    // A crease pattern: the square, its diagonals, the folds of a crane.
    paper: { color: '#f2dfb8', draw(p) {
      p.ngon(4, 5.5, .08, Math.PI / 4); p.ngon(4, 3.89, .04, 0); p.ngon(4, 2.75, .06, Math.PI / 4);
      p.around(8, i => { if (i % 2) p.line([[1.4, 0], [5.4, 0]], .035); else for (let x = 1.1; x < 3.9; x += .34) p.line([[x, 0], [x + .18, 0]], .035); });
      p.around(4, () => { for (const s of [-1, 1]) p.line([[3.88, s * 3.88], [2.75 * .707, s * .6], [3.88, 0]], .03); });
    } },
    // Twelve swords laid point inward.
    blades: { color: '#ffb35e', draw(p) {
      p.around(12, i => { const s = i % 2 ? .8 : 1; p.line([[1.75, 0], [2.1, -.11 * s], [4, -.13 * s], [4, .13 * s], [2.1, .11 * s]], .045, true); p.line([[2.2, 0], [3.8, 0]], .025); p.line([[4.05, -.36 * s], [4.05, .36 * s]], .1); p.line([[4.1, 0], [4.75, 0]], .08); p.arc(.13, .05, 0, TAU, 4.92, 0); });
      p.arc(3.05, .025); p.arc(1.5, .04);
    } },
    // A circle that failed to load.
    glitch: { color: '#2ff0ff', draw(p) {
      const rnd = scatter(313), cell = .42;
      for (let y = -12; y <= 12; y++) { const shift = rnd() > .74 ? (rnd() - .5) * 1.3 : 0; for (let x = -13; x <= 13; x++) { const d = Math.hypot(x * cell, y * cell); if (Math.abs(d - 4.4) < .32 || Math.abs(d - 2.5) < .2) { const X = x * cell + shift, Y = y * cell, k = rnd(); if (k < .14) continue; p.ink(.4 + k * .6); const q = [[X - .17, Y - .17], [X + .17 + (k > .85 ? .5 : 0), Y - .17], [X + .17 + (k > .85 ? .5 : 0), Y + .17], [X - .17, Y + .17]]; if (k > .55) p.fill(q); else p.line(q, .035, true); } } }
      p.ink(1);
    } },
    // Orbits seen aslant, bunched where they fall in.
    horizon: { color: '#9a6bff', draw(p) {
      for (let i = 0; i < 7; i++) { const e = 5.1 - i * .52; p.polar(a => { const t = a - i * .3; return e * .72 / Math.hypot(Math.cos(t) * .72, Math.sin(t)); }, .08 - i * .008); }
      p.around(7, i => p.dot(.12, 5.1 - i * .52, 0), .15); p.clear(1.35); p.arc(1.3, .11);
    } },
    // Totality: the disc eaten a crescent at a time.
    eclipse: { color: '#e0142c', draw(p) {
      p.arc(5, .06); p.arc(4.1, .04);
      p.around(16, i => { const f = Math.abs(i - 8) / 8, x = 4.55; p.dot(.3, x, 0); p.clear(.29, x + f * .62, 0); }, UP);
      p.dot(3.3, 0, 0); p.clear(3.12, 0, -.24); p.arc(2.62, .03, .5, Math.PI - .5, 0, -.1);
      p.around(20, i => p.line([[3.45, 0], [i % 2 ? 3.7 : 3.95, 0]], .04));
    } },
  },
};

/** Take over one pack's live circle. Returns `mark(spellId)`, to be called as a shot is cast. */
export function ownCircles(pack, runes) {
  const marks = SHOT_CIRCLES[pack], sheet = runes?.texture?.image, halo = runes?.glowTexture?.image;
  if (!marks || !sheet?.getContext || !halo?.getContext) return () => {};
  let current = null, drawn = null;
  const { reset, setGlow, setTint } = runes;
  runes.reset = function () { reset.call(this); if (current) this._baseColor.set(current.color); };
  // The pack turns most of its circles gold whatever the spell is. Keep how hot it asks for, not which colour.
  runes.setGlow = function (color, intensity) { setGlow.call(this, current?.color ?? color, intensity); };
  runes.setTint = function (color, amount) { setTint.call(this, color == null ? color : current?.color ?? color, amount); };
  return id => {
    current = marks[id] ?? null;
    if (!current) return;
    runes._baseColor.set(current.color);
    if (drawn === id) return;
    drawn = id;
    const c = sheet.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, sheet.width, sheet.height);
    current.draw(pen(c, sheet.width / 2 / (runes.extent ?? 5.9)));
    const g = halo.getContext('2d');
    g.clearRect(0, 0, halo.width, halo.height); g.filter = 'blur(7px)'; g.drawImage(sheet, 0, 0, halo.width, halo.height); g.filter = 'none';
    runes.texture.needsUpdate = runes.glowTexture.needsUpdate = true;
  };
}
