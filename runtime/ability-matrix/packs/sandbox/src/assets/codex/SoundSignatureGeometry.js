import { LatheGeometry, Vector2 } from 'three';

/**
 * Sound — cast-local brass hardware for the two casts that were written as
 * streaming air and are filed under Sound (Harmonic Reed, Siren Note).
 *
 * Nothing here belongs to the pinned `*Geometry.js` rigs; it is new, authored
 * once, and shared only between those two casts. All three solids are surfaces
 * of revolution with a real wall (outside, rolled rim bead, inside) so they
 * read as hollow metal: a flared bell mouth, an organ-pipe foot collar and a
 * siren horn. Axes: the pipe parts stand on +Y; the horn lies along +Z with
 * its throat at the origin and its mouth forward.
 */

const SEGMENTS = 36;

function lathe(profile) {
  const pts = profile.map(([r, y]) => new Vector2(r, y));
  const g = new LatheGeometry(pts, SEGMENTS);
  g.computeVertexNormals();
  return g;
}

/**
 * The flared lip that crowns an organ pipe. Unit radius = the pipe's own
 * radius at the base (y = 0); it spreads to 2.3 radii over 1.7 and rolls the
 * edge into a bead. The inside is the dark throat the air pours out of.
 */
export function createPipeMouthGeometry() {
  const outer = [];
  const N = 14;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    outer.push([1.02 + 1.28 * Math.pow(t, 2.6), -0.15 + 1.85 * t]);
  }
  const rim = [
    [2.42, 1.74],
    [2.46, 1.80],
    [2.40, 1.86],
    [2.28, 1.84]
  ];
  const inner = [];
  for (let i = N; i >= 0; i--) {
    const t = i / N;
    inner.push([0.82 + 1.25 * Math.pow(t, 2.6), -0.15 + 1.85 * t - 0.04]);
  }
  return lathe([...outer, ...rim, ...inner]);
}

/**
 * The stepped brass collar a pipe stands in: a wide foot, a waist, a band.
 * Unit radius = pipe radius; 1.9 tall in those units.
 */
export function createPipeFootGeometry() {
  return lathe([
    [0.0, 0.0],
    [2.35, 0.0],
    [2.35, 0.22],
    [2.05, 0.3],
    [1.55, 0.46],
    [1.5, 0.78],
    [1.72, 0.84],
    [1.72, 1.02],
    [1.5, 1.08],
    [1.3, 1.5],
    [1.12, 1.74],
    [1.06, 1.9],
    [0.0, 1.9]
  ]);
}

/**
 * The siren horn: a narrow throat opening in an exponential bell, 1 m long
 * and 1 m across the mouth at unit scale, lying along +Z (throat at z = 0,
 * mouth at z = 1), rim rolled over, hollow.
 */
export function createSirenHornGeometry() {
  const outer = [];
  const N = 26;
  const R0 = 0.07;
  const R1 = 0.5;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    outer.push([R0 + (R1 - R0) * (Math.exp(3.6 * t) - 1) / (Math.exp(3.6) - 1), t]);
  }
  const rim = [
    [0.52, 1.0],
    [0.545, 1.015],
    [0.52, 1.035],
    [0.49, 1.02]
  ];
  const inner = [];
  for (let i = N; i >= 0; i--) {
    const t = i / N;
    const r = R0 * 0.8 + (R1 - R0 * 0.8) * (Math.exp(3.6 * t) - 1) / (Math.exp(3.6) - 1);
    inner.push([Math.max(0.01, r - 0.025), t - 0.012]);
  }
  const g = lathe([...outer, ...rim, ...inner]);
  // Lathe stands on +Y; lay it along +Z.
  g.rotateX(Math.PI / 2);
  return g;
}
