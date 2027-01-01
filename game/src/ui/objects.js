// What the interface is made of, and the light that falls on it (objects.css lays it out).
// The stuff is the covenant's own: split slate for what is read, dark kiln-house oak for what holds it, blackened iron at
// the corners, brass for the thing to do next, worn ticket paper under a count. Grain is worked out once into small
// pictures, so a panel that repaints every frame copies pixels and computes nothing.

const TILE = 160, TAU = Math.PI * 2;
const hash = (x, y, s) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
/** Value noise that closes on itself, so a tile has no seam. fx, fy: whole cells across the tile. */
export function noise(u, v, fx, fy, s) {
  const x = u * fx, y = v * fy, x0 = Math.floor(x), y0 = Math.floor(y), a = x - x0, b = y - y0, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b);
  const at = (i, j) => hash((i % fx + fx) % fx, (j % fy + fy) % fy, s);
  return (at(x0, y0) * (1 - p) + at(x0 + 1, y0) * p) * (1 - q) + (at(x0, y0 + 1) * (1 - p) + at(x0 + 1, y0 + 1) * p) * q;
}
const mix = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t);
/** Each stuff: what colour at u, v of its tile. */
export const STUFF = {
  oak(u, v) { // long grain, darker in the pores
    const g = noise(u, v, 2, 26, 1) * .55 + noise(u, v, 5, 70, 2) * .3 + noise(u, v, 20, 80, 3) * .15, pore = noise(u, v, 9, 80, 4) > .8 ? .7 : 1;
    return [...mix([30, 19, 12], [66, 42, 25], g * g * 1.25 * pore), 255];
  },
  slate(u, v) { // cleft in thin, slanting layers
    const w = v + u + Math.sin(u * TAU) * .04, n = noise(u, w, 2, 11, 5), edge = Math.abs(n - .5) < .018 ? .3 : 0; // where one layer ends over the next
    return [...mix([18, 21, 26], [33, 37, 43], n * .45 + noise(u, w, 9, 50, 6) * .3 + hash(u * TILE | 0, v * TILE | 0, 7) * .15 + edge), 255];
  },
  paper(u, v) { // soft blotches and a few fibres
    const b = noise(u, v, 4, 4, 8) * .6 + noise(u, v, 12, 12, 9) * .25 + (noise(u, v, 11, 64, 10) > .84 ? .3 : 0);
    return [...mix([240, 228, 196], [213, 194, 150], b), 255];
  },
  metal(u, v) { // the scratches of the file, over whatever metal the plate is
    const n = noise(u, v, 3, 80, 11) * .7 + hash(u * TILE | 0, v * TILE | 0, 12) * .3 - .5;
    return n > 0 ? [255, 246, 226, n * 62] : [0, 0, 0, -n * 92];
  },
};
const svg = (size, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${body}</svg>`)}")`;
const turned = (size, corner) => [0, 90, 180, 270].map((a) => `<g transform="rotate(${a} ${size / 2} ${size / 2})">${corner}</g>`).join('');
const nail = (x, y, r = 1.7) => `<circle cx="${x}" cy="${y}" r="${r + .7}" fill="#07080a"/><circle cx="${x}" cy="${y}" r="${r}" fill="#70695d"/><circle cx="${x - .5}" cy="${y - .6}" r="${r * .42}" fill="#d9cfb8"/>`;
/** An oak rail 9 px deep with iron straps nailed over its corners; a border picture, so the corners never stretch. */
const FRAME = svg(96, turned(96, '<path d="M0 0H96L87 9H9z" fill="#3a2616"/><path d="M0 .5H96" stroke="#8a6338"/><path d="M4 3.5H92M6 6.2H90" stroke="#24160c" stroke-width=".8"/><path d="M9 8.5H87" stroke="#0a0604"/>')
  + turned(96, `<path d="M0 0H30L26 4.500L30 9H13L9 13V30L4.5 26L0 30z" fill="#23262b" stroke="#08090b"/><path d="M1 29V1H28" fill="none" stroke="#7d8189" stroke-opacity=".75"/>${nail(5, 5, 2)}${nail(20, 4.7)}${nail(4.7, 20)}`));
/** Iron corners alone, for the small boards of the playing screen. */
const IRON = svg(48, turned(48, `<path d="M0 0H15L12.5 2.500L15 5H6L5 6V15L2.5 12.500L0 15z" fill="#2a2d33" stroke="#08090b" stroke-width=".8"/><path d="M.8 14V.8H14" fill="none" stroke="#9a9ca0" stroke-opacity=".7" stroke-width=".8"/>${nail(3.2, 3.2, 1.1)}`));

export function installObjects(root) {
  const set = (k, v) => root.style.setProperty(k, v);
  set('--frame', FRAME); set('--iron', IRON);
  const c = document.createElement('canvas'); c.width = c.height = TILE;
  const g = c.getContext('2d'); if (!g) return;
  for (const [name, at] of Object.entries(STUFF)) {
    const px = g.createImageData(TILE, TILE);
    for (let y = 0, i = 0; y < TILE; y++) for (let x = 0; x < TILE; x++, i += 4) px.data.set(at(x / TILE, y / TILE), i);
    g.putImageData(px, 0, 0);
    set('--' + name, `url("${c.toDataURL(name === 'metal' ? 'image/png' : 'image/webp', .9)}")`);
  }
}

/** The light as the interface sees it: a colour (0..255) and the edge it strikes (x right, y down; 8 ways). Steps are coarse on
 *  purpose: each change restyles the HUD, and nobody reads a 2 % drift off a bevel. Pure (objects.test.mjs). */
export function lightOn({ color, strength = 1, sky, dark = 0, toward } = {}) {
  const day = Math.min(1, strength / 2) * (1 - dark), c = [0, 1, 2].map((i) => color[i] * day + sky[i] * (1 - day)), top = Math.max(...c, .001);
  const q = (n, k) => Math.round(n * k) / k;
  // keep the hue, lift it to a highlight; the night is dim, not black
  const rgb = c.map((n) => Math.round(q(n / top * .75 + .25, 10) * 255)), a = Math.round(toward * 4 / Math.PI) * Math.PI / 4;
  return { rgb: rgb.join(' '), level: q(.3 + .6 * day, 10), x: +Math.sin(a).toFixed(2), y: 1 };
}
const HOURS = [[5, [.5, .6, .9], .9], [7, [1, .68, .42], .2], [12, [1, .95, .84], 0], [17, [1, .88, .66], 0], [19.5, [1, .52, .3], .3], [21, [.5, .6, .9], .9]];
/** Without a sun to ask (menus, the interface's own stage): the colour the hour would have. */
export function hourLight(hour) {
  const i = HOURS.findIndex(([t]) => t > hour), a = HOURS.at(i < 1 ? -1 : i - 1), b = HOURS[i < 0 ? 0 : i], span = (b[0] - a[0] + 24) % 24 || 24, t = ((hour - a[0] + 24) % 24) / span;
  return { color: mix(a[1], b[1], t), dark: a[2] + (b[2] - a[2]) * t };
}
const SKY = [.5, .62, .86];

/** Call it every frame: it looks at the sun a few times a second and writes only what has changed. */
export function createSceneLight(ctx, root) {
  let wait = 0, was = '';
  return (dt) => {
    if ((wait -= dt) > 0) return;
    wait = ctx.quality?.name === 'low' ? 1 : .25;
    const { sun, hemi, dark = 0, timeOfDay = 14 } = ctx.render ?? {}, cam = ctx.camera;
    let l;
    if (sun?.color) {
      const t = sun.target?.position, dx = sun.position.x - (t?.x ?? 0), dz = sun.position.z - (t?.z ?? 0), e = cam?.matrixWorld?.elements;
      // where the sun stands across the picture: along the camera's right, and ahead of it
      const side = e ? dx * e[0] + dz * e[2] : dx, ahead = e ? -(dx * e[8] + dz * e[10]) : dz;
      l = lightOn({ color: sun.color.toArray(), strength: sun.intensity, sky: hemi ? hemi.color.toArray() : SKY, dark, toward: Math.max(-1.57, Math.min(1.57, Math.atan2(side, Math.abs(ahead)))) });
    } else { const h = hourLight(timeOfDay); l = lightOn({ color: h.color, strength: 2, sky: SKY, dark: h.dark, toward: -.8 }); }
    const key = l.rgb + l.level + l.x; if (key === was) return; was = key;
    root.style.setProperty('--scene-light', `rgb(${l.rgb} / ${l.level})`);
    root.style.setProperty('--scene-x', -l.x + 'px'); // an inset shadow that moves away from the lit edge shows on it
  };
}
