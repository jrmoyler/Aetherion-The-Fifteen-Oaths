// World map (M): the whole continent painted from heightAt (hillshade + biome tint), coastline,
// roads, region labels, sanctuaries and shrines (discovered shrines fast-travel). Pan / zoom / pinch.
import { h, clamp, esc } from './dom.js';
import { requestRaster, rasterToCanvas } from './terrainService.js';
import { sanctuaries, ROUTE_SEGMENTS } from './mapData.js';
import { emblemImage, emblemSVG, emblemRect } from './emblems.js';
import { drawMarks } from './mapGlyphs.js';
import { clearSpot } from './mapSpot.js';
import { DISTRICTS } from '@shared/districts.js';
import { ESTATES } from '@shared/estates.js';
import { ICONS } from './icons.js';
import { WORLD_HALF } from '@shared/terrain.js';
import { biomeLabel } from './heroProfile.js';
import { questMarker } from './kiln-markers.js';
import { kilnIcon } from './painted-icons.js';
import { drawQuestMarker } from './quest-map.js';
import { trackedObjective } from './questNavigation.js';

const RES = 768;
const EXTENT = WORLD_HALF; // metres from origin
const DEEP = 'rgb(14,32,52)'; // the raster's deepest water, so the survey ends at sea without an edge

export function createWorldMap(ui) {
  const { ctx, gs } = ui;
  const compact = ui.touchMode || ctx.quality?.handheld;
  const canvas = h('canvas', { 'aria-label': 'Map of the continent', role: 'img' });
  const tip = h('div', { class: 'ae-map__tip', hidden: true });
  const coords = h('div', { class: 'ae-map__coords ae-num' });
  const zin = h('button', { class: 'ae-iconbtn', type: 'button', 'aria-label': 'Zoom in', html: ICONS.plus });
  const zout = h('button', { class: 'ae-iconbtn', type: 'button', 'aria-label': 'Zoom out', html: ICONS.minus });
  const loc = h('button', { class: 'ae-iconbtn', type: 'button', 'aria-label': 'Centre on me', html: ICONS.locate });
  const reticle = h('span', { class: 'ae-map__reticle', hidden: true, 'aria-hidden': 'true', html: kilnIcon('frame/reticle') });
  const view = h('div', { class: 'ae-map__view' }, canvas, reticle, tip, coords, h('div', { class: 'ae-map__ctrls' }, zin, zout, loc));
  const shrineList = h('ul');
  const objectiveKey = h('span', { style: { width: '18px', height: '18px' } });
  const legend = h('aside', { class: 'ae-map__legend ae-parch ae-scroll', style: { boxShadow: 'none', border: '0' } },
    h('h4', null, h('b', null, '01'), 'Sanctuaries'), shrineList,
    h('h4', null, h('b', null, '02'), 'Key'),
    h('div', { class: 'ae-map__key' },
      h('i', { style: { height: '3px', background: '#e2cc96', boxShadow: '0 0 0 1px #3a2c14' } }), h('span', null, 'Covenant road'),
      h('i', { style: { height: '0', borderTop: '3px dashed #2f8fa8' } }), h('span', null, 'Boat or lift'),
      h('i', { style: { width: '10px', height: '10px', background: '#e8c870', transform: 'rotate(45deg)', margin: '0 4px', border: '1px solid #3a2c14' } }), h('span', null, 'Shrine — attuned (travel)'),
      h('i', { style: { width: '10px', height: '10px', background: '#a09884', transform: 'rotate(45deg)', margin: '0 4px', border: '1px solid #3a2c14' } }), h('span', null, 'Shrine — unknown'),
      objectiveKey, h('span', null, 'Tracked objective'),
      h('i', { style: { width: '0', height: '0', borderLeft: '7px solid transparent', borderRight: '7px solid transparent', borderBottom: '12px solid #8a5a2c', margin: '0 2px' } }), h('span', null, 'Your camps'),
      h('i', { style: { width: '0', height: '0', borderLeft: '6px solid transparent', borderRight: '6px solid transparent', borderBottom: '12px solid #fff3d0', margin: '0 3px', filter: 'drop-shadow(0 0 1px #3a2c14) drop-shadow(0 0 1px #3a2c14)' } }), h('span', null, 'You')),
    h('p', { class: 'ae-note', style: { color: '#5a5446', margin: '4px 0 0' } }, 'Drag to pan · scroll or pinch to zoom · select an attuned shrine to travel.'));
  const close = h('button', { class: 'ae-x', type: 'button', 'aria-label': 'Close map', html: ICONS.close });
  const sub = h('span', { class: 'ae-tb-sub' }, '');
  const win = h('div', { class: 'ae-window ae-map ae-panel', hidden: true, role: 'dialog', 'aria-label': 'World map' },
    h('div', { class: 'ae-titlebar' }, h('h2', null, h('span', { class: 'ae-map__prefix' }, 'The Continent of '), 'Aetherion'), sub,
      h('button', { class: 'ae-roads-link', type: 'button', onclick: () => ui.roads.open() }, 'Districts'), close),
    h('div', { class: 'ae-map__body' }, view, legend));
  close.addEventListener('click', () => { ui.sfx('close'); ui.closeWindow('map'); });

  let base = null, loading = false;
  const cam = { x: 80, z: 0, s: 0.2 }; // s = css px per metre
  let vw = 1, vh = 1, dpr = 1, dirty = true, fitted = false;
  const g = canvas.getContext('2d');

  function ensureBase() {
    if (base || loading) return;
    loading = true;
    requestRaster({ minX: -EXTENT, maxZ: EXTENT, mpp: (EXTENT * 2) / RES, w: RES, h: RES, ink: true })
      .then((r) => { base = rasterToCanvas(r); dirty = true; })
      .catch((e) => console.warn('[ui] world map raster', e))
      .finally(() => { loading = false; });
  }

  // Close up, the ground in view is surveyed again at screen resolution, once the map has come to rest.
  let sheet = null, surveying = false, restAt = 0, restKey = '';
  function survey(now) {
    const key = `${cam.x.toFixed(1)}:${cam.z.toFixed(1)}:${cam.s.toFixed(4)}:${vw}:${vh}`;
    if (key !== restKey) { restKey = key; restAt = now; return; }
    if (surveying || now - restAt < 160 || !base || (EXTENT * 2) / RES * cam.s * Math.min(dpr, 1.5) < 1.1 || sheet?.key === key) return;
    const wide = vw * 1.2, high = vh * 1.2, mpp = Math.max(1 / (cam.s * Math.min(dpr, 1.5)), Math.sqrt(wide * high / (cam.s * cam.s) / 900000));
    const rect = { minX: cam.x - wide / cam.s / 2, maxZ: cam.z + high / cam.s / 2, mpp, w: Math.ceil(wide / cam.s / mpp), h: Math.ceil(high / cam.s / mpp), ink: true };
    surveying = true;
    requestRaster(rect).then((r) => {
      if (win.hidden || key !== restKey) return;
      if (sheet) sheet.image.width = 0;
      sheet = null;
      sheet = { ...rect, key, image: rasterToCanvas(r) };
      dirty = true;
    }).catch((e) => console.warn('[ui] map survey', e)).finally(() => { surveying = false; });
  }

  function resize() {
    const r = view.getBoundingClientRect();
    vw = Math.max(1, r.width); vh = Math.max(1, r.height);
    dpr = Math.min(devicePixelRatio || 1, compact ? Math.min(2, Math.sqrt(1_500_000 / (vw * vh))) : 3);
    const width = Math.round(vw * dpr), height = Math.round(vh * dpr);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    if (!fitted) { cam.s = Math.min(vw / 4300, vh / 3600); fitted = true; }
    dirty = true;
  }
  const minS = () => Math.min(vw, vh) / (EXTENT * 2.2);
  const toScreen = (x, z) => [(x - cam.x) * cam.s + vw / 2, -(z - cam.z) * cam.s + vh / 2];
  const toWorld = (sx, sy) => [(sx - vw / 2) / cam.s + cam.x, -(sy - vh / 2) / cam.s + cam.z];

  function drawLabel(text, x, y, size, color, spacing = 0.22) {
    g.font = `500 ${size}px ${getComputedStyle(document.documentElement).getPropertyValue('--serif') || 'serif'}`;
    try { g.letterSpacing = `${(size * spacing).toFixed(1)}px`; } catch { /* older */ }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 3.5; g.strokeStyle = 'rgba(12,14,20,.75)'; g.lineJoin = 'round';
    g.strokeText(text, x, y); g.fillStyle = color; g.fillText(text, x, y);
    try { g.letterSpacing = '0px'; } catch { /* ignore */ }
  }

  /** A soft shadow under a place name, so a road running through it never strikes the letters out. */
  function drawPlate(x, y, w, h) {
    const fade = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    fade.addColorStop(0, 'rgba(58,60,46,.8)'); fade.addColorStop(.45, 'rgba(58,60,46,.6)'); fade.addColorStop(.75, 'rgba(58,60,46,.22)'); fade.addColorStop(1, 'rgba(58,60,46,0)');
    g.save(); g.translate(x, y); g.scale(w / 2, h / 2); g.fillStyle = fade; g.beginPath(); g.arc(0, 0, 1, 0, Math.PI * 2); g.fill(); g.restore();
  }

  const sans = () => getComputedStyle(document.documentElement).getPropertyValue('--sans') || 'sans-serif';
  /** Find room for a marker of radius r at (x, y). Moved aside, it leaves a dot on the true place and a line back to it. */
  /** Where the hero is on the map: at the door, for one who is in a dungeon. */
  const standing = () => { const h = gs.you?.dungeons?.hall; return (h && (h.n > 15 ? ctx.dungeons?.roomDoor?.(h.n) : ctx.net?.welcome?.world?.dungeons?.[h.n - 1])) || gs.pos(); };
  function pin(x, y, r, color, icons, labels) {
    const spot = clearSpot(x, y, r, icons, labels, vw, vh) ?? { x, y };
    const far = Math.hypot(spot.x - x, spot.y - y);
    if (far) {
      const ex = spot.x - (spot.x - x) / far * r, ey = spot.y - (spot.y - y) / far * r;
      for (const [w, c] of [[4, 'rgba(26,20,8,.8)'], [1.6, color]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke(); }
      g.fillStyle = color; g.strokeStyle = '#1a1408'; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, 3.6, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    return { ...spot, aside: far > 0 };
  }

  let hover = null;
  const hits = [];
  function draw() {
    dirty = false;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = DEEP; g.fillRect(0, 0, vw, vh);
    // ocean texture lines
    g.strokeStyle = 'rgba(160,190,200,.05)'; g.lineWidth = 1;
    for (let y = (cam.z * cam.s) % 14; y < vh; y += 14) { g.beginPath(); g.moveTo(0, y); g.lineTo(vw, y); g.stroke(); }
    if (base) {
      const [x0, y0] = toScreen(-EXTENT, EXTENT);
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(base, x0, y0, EXTENT * 2 * cam.s, EXTENT * 2 * cam.s);
      if (sheet && sheet.mpp * cam.s < 3) { const [ax, ay] = toScreen(sheet.minX, sheet.maxZ); g.drawImage(sheet.image, 0, 0, sheet.w, sheet.h, ax, ay, sheet.w * sheet.mpp * cam.s, sheet.h * sheet.mpp * cam.s); }
      // shallows cut by the edge of the survey fade into open sea
      const span = EXTENT * 2 * cam.s, fade = 70 * cam.s;
      for (const [x, y, w, h, tx, ty] of [[x0, y0, fade, span, 1, 0], [x0 + span, y0, -fade, span, -1, 0], [x0, y0, span, fade, 0, 1], [x0, y0 + span, span, -fade, 0, -1]]) {
        const edge = g.createLinearGradient(x, y, x + tx * fade, y + ty * fade);
        edge.addColorStop(0, DEEP); edge.addColorStop(1, 'rgba(14,32,52,0)');
        g.fillStyle = edge; g.fillRect(x - tx, y - ty, w, h);
      }
      drawMarks(g, toScreen, toWorld, vw, vh, cam.s);
    } else {
      drawLabel('Surveying the continent…', vw / 2, 26, 15, '#d8cfb8', .08);
    }
    // graticule every 500 m
    g.strokeStyle = 'rgba(233,225,207,.08)'; g.lineWidth = 1;
    for (let v = -EXTENT; v <= EXTENT; v += 500) {
      const [ax] = toScreen(v, 0); const [, ay] = toScreen(0, v);
      g.beginPath(); g.moveTo(ax, 0); g.lineTo(ax, vh); g.moveTo(0, ay); g.lineTo(vw, ay); g.stroke();
    }
    // roads
    g.lineCap = 'round';
    const rw = clamp(cam.s * 14, 1.4, 5);
    for (const [w, c, dash] of [[rw + 2.4, 'rgba(30,22,10,.55)', []], [rw, 'rgba(232,212,160,.9)', []], [Math.max(0.6, rw * 0.3), 'rgba(90,70,40,.6)', [rw * 2, rw * 2.5]]]) {
      g.lineWidth = w; g.strokeStyle = c; g.setLineDash(dash);
      g.beginPath();
      for (const r of ROUTE_SEGMENTS) { const a = toScreen(r.a[0], r.a[1]); const b = toScreen(r.b[0], r.b[1]); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); }
      g.stroke();
    }
    // a broken road and the signed way round it (three/caravans.js)
    for (const r of ctx.caravans?.breaks() ?? []) {
      const [a, b, v] = [r.a, r.b, r.via].map((c) => toScreen(c[0], c[1]));
      g.lineWidth = rw; g.strokeStyle = '#c8452e'; g.setLineDash([rw * 2, rw * 2]); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
      g.lineWidth = Math.max(1.5, rw * .6); g.strokeStyle = '#8fd0a0'; g.setLineDash([rw * 3, rw * 1.5]); g.beginPath(); g.moveTo(...a); g.lineTo(...v); g.lineTo(...b); g.stroke();
    }
    // boats and lifts: the way they go, a dot at each landing, and the name once the map is near enough to read it
    for (const c of ctx.caravans?.crossings?.() ?? []) {
      g.lineWidth = Math.max(1.5, rw * .5); g.strokeStyle = '#a9dcea'; g.setLineDash([rw, rw * 1.2]); g.beginPath(); c.path.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...toScreen(q[0], q[1]))); g.stroke(); g.setLineDash([]);
      for (const q of c.ends) { const [x, y] = toScreen(q[0], q[1]); g.fillStyle = '#a9dcea'; g.strokeStyle = 'rgba(18,24,38,.9)'; g.lineWidth = 1; g.beginPath(); g.arc(x, y, Math.max(2, rw * .7), 0, Math.PI * 2); g.fill(); g.stroke(); }
      if (cam.s > .28) { const m = c.path[c.path.length >> 1], [x, y] = c.path.length > 2 ? toScreen(m[0], m[1]) : toScreen((c.ends[0][0] + c.ends[1][0]) / 2, (c.ends[0][1] + c.ends[1][1]) / 2); g.font = '600 11px Inter, sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(18,24,38,.9)'; g.strokeText(c.what, x, y - 7); g.fillStyle = '#d6f1f8'; g.fillText(c.what, x, y - 7); }
    }
    g.setLineDash([]);
    // sanctuaries, labels, shrines
    hits.length = 0;
    const list = sanctuaries(ctx);
    const md = clamp(cam.s * 110, 18, 44);
    const labelSize = clamp(cam.s * 70, 10, 22);
    const placed = [];
    for (const s of list) {
      const [x, y] = toScreen(s.x, s.z);
      const here = gs.region?.id === s.oath.id;
      g.fillStyle = 'rgba(18,24,38,.88)'; g.strokeStyle = here ? s.oath.accent : 'rgba(236,224,196,.85)'; g.lineWidth = here ? 2 : 1.2;
      g.beginPath(); g.arc(x, y, md / 2, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.arc(x, y, md / 2 + 3, 0, Math.PI * 2); g.strokeStyle = 'rgba(236,224,196,.3)'; g.lineWidth = 1; g.stroke();
      const img = emblemImage(s.oath.id, '#f0e6c8');
      if (img.complete && img.naturalWidth) g.drawImage(img, ...emblemRect(s.oath.id, img), x - md * 0.32, y - md * 0.32, md * 0.64, md * 0.64);
      else img.onload = () => { dirty = true; };
      const ly = y + md / 2 + labelSize * 0.95;
      const lw = s.oath.name.length * labelSize * 0.86;
      const rect = [x - lw / 2, ly - labelSize * 0.6, x + lw / 2, ly + labelSize * (cam.s > 0.24 ? 1.9 : 0.6)];
      if (!placed.some((r) => rect[0] < r[2] && rect[2] > r[0] && rect[1] < r[3] && rect[3] > r[1]) || here) {
        placed.push(rect);
        const deep = cam.s > 0.24;
        drawPlate(x, ly + (deep ? labelSize * .55 : 0), lw * 1.24, labelSize * (deep ? 4 : 2.3));
        drawLabel(s.oath.name.toUpperCase(), x, ly, labelSize, here ? '#fff6dc' : '#f3ead2');
        if (cam.s > 0.24) drawLabel(biomeLabel(s.oath.biome), x, y + md / 2 + labelSize * 2.1, labelSize * 0.62, 'rgba(230,220,196,.8)', 0.12);
      }
      hits.push({ kind: 'sanct', s, x, y, r: md / 2 });
      // shrine
      const [sx, sy] = toScreen(s.shrine.x, s.shrine.z + (cam.s < 0.3 ? 140 : 0));
      const known = gs.shrines.has(s.oath.id);
      const sz = clamp(cam.s * 26, 5, 9);
      g.save(); g.translate(sx, sy - md * 0.9); g.rotate(Math.PI / 4);
      g.fillStyle = known ? '#e8c870' : '#a09884'; g.strokeStyle = '#2a2010'; g.lineWidth = 1.4;
      if (known) { g.shadowColor = 'rgba(255,220,140,.8)'; g.shadowBlur = hover?.s === s && hover.kind === 'shrine' ? 14 : 6; }
      g.fillRect(-sz, -sz, sz * 2, sz * 2); g.shadowBlur = 0; g.strokeRect(-sz, -sz, sz * 2, sz * 2);
      g.restore();
      hits.push({ kind: 'shrine', s, x: sx, y: sy - md * 0.9, r: sz + 6, known });
    }
    // your own camps, and the one you wake at
    for (const c of gs.you?.camp?.camps ?? []) {
      const [x, y] = toScreen(c.x, c.z);
      g.save(); g.translate(x, y); g.lineJoin = 'round';
      g.beginPath(); g.moveTo(-9, 7); g.lineTo(0, -8); g.lineTo(9, 7); g.closePath(); g.fillStyle = c.mine ? '#2b2117' : '#3a3f45'; g.strokeStyle = '#1a1408'; g.lineWidth = 4; g.stroke(); g.fill();
      g.strokeStyle = c.wake ? '#ffd58a' : c.mine ? '#e2b46b' : '#c4c8cc'; g.lineWidth = 1.8; g.stroke();
      g.beginPath(); g.moveTo(-3, 7); g.lineTo(0, 1); g.lineTo(3, 7); g.closePath(); g.fillStyle = c.parts?.includes('fire') ? '#ff9d4a' : '#e2b46b'; g.fill(); g.restore();
      hits.push({ kind: 'camp', c, x, y, r: 10 });
    }
    // your homes: a gable with its door; a brighter rim on the one you wake in
    for (const [oath, c] of Object.entries(gs.you?.home?.homes ?? {})) {
      if (c.x == null) continue; const [x, y] = toScreen(c.x, c.z);
      g.save(); g.translate(x, y); g.lineJoin = 'round'; g.beginPath(); g.moveTo(-9, -1); g.lineTo(0, -9); g.lineTo(9, -1); g.lineTo(7, -1); g.lineTo(7, 8); g.lineTo(-7, 8); g.lineTo(-7, -1); g.closePath();
      g.fillStyle = '#2b2117'; g.strokeStyle = '#1a1408'; g.lineWidth = 4; g.stroke(); g.fill(); g.strokeStyle = gs.you.home.wake === oath ? '#ffd58a' : '#e2b46b'; g.lineWidth = 1.8; g.stroke(); g.fillStyle = '#ff9d4a'; g.fillRect(-2, 2, 4, 6); g.restore();
      hits.push({ kind: 'home', c: { ...c, wake: gs.you.home.wake === oath }, x, y, r: 10 });
    }
    // dungeons, towns, villages and watch houses: an outline until one has been there
    if (cam.s >= .15) for (const m of ui.dungeons?.marks() ?? []) {
      const [x, y] = toScreen(m.x, m.z); if (x < -20 || y < -20 || x > vw + 20 || y > vh + 20) continue;
      g.save(); g.translate(x, y); g.beginPath();
      if (m.shape === 'hall') { g.moveTo(-7, 7); g.lineTo(-7, -2); g.arc(0, -2, 7, Math.PI, 0); g.lineTo(7, 7); g.closePath(); } else if (m.shape === 'watch') { g.rect(-3.5, -7, 7, 14); } else if (m.shape === 'herds' || m.shape === 'yield') { if (cam.s < .26) { g.restore(); continue; } g.arc(0, 0, 4.5, 0, Math.PI * 2); } else if (m.shape === 'guardian') { g.moveTo(0, -8); g.lineTo(7, 0); g.lineTo(0, 8); g.lineTo(-7, 0); g.closePath(); } else { const q = m.shape === 'town' ? 7 : 5; g.moveTo(-q, q); g.lineTo(-q, -1); g.lineTo(0, -q); g.lineTo(q, -1); g.lineTo(q, q); g.closePath(); }
      g.fillStyle = m.found ? m.shape === 'hall' ? '#3a2a4a' : '#33402c' : 'rgba(22,26,34,.75)'; g.strokeStyle = '#14100a'; g.lineWidth = 4; g.stroke(); g.fill(); g.strokeStyle = m.done ? '#ffd58a' : m.found ? '#e6d9b8' : 'rgba(216,206,180,.62)'; g.lineWidth = 1.6; g.stroke(); g.restore();
      if (cam.s > .42 && m.found) { const size = 11.5, w = m.name.length * size * .62, rect = [x - w / 2, y + 9, x + w / 2, y + 9 + size * 1.4]; if (!placed.some((r) => rect[0] < r[2] && rect[2] > r[0] && rect[1] < r[3] && rect[3] > r[1])) { placed.push(rect); drawLabel(m.name, x, y + 9 + size * .7, size, '#f0e6c8', .04); } }
      hits.push({ kind: 'place', m, x, y, r: 10 });
    }
    // the story marker first, then the player: each steps aside for whatever is already drawn
    const icons = [...hits], labels = [...placed];
    if (cam.s >= .42) for (const site of ESTATES) {
      const [x,y] = toScreen(site.x,site.z);
      if (x < 0 || x > vw || y < 0 || y > vh) continue;
      const color = site.id === 'sun' ? '#baf1bc' : '#ffc084';
      const pinAt = pin(x,y,7,color,icons,labels);
      const marker = { kind:'estate', site, x:pinAt.x, y:pinAt.y, r:9 };
      icons.push(marker);
      hits.push(marker);
      g.save();
      g.beginPath(); g.arc(pinAt.x,pinAt.y,4.5,0,Math.PI*2);
      g.fillStyle=color; g.fill(); g.strokeStyle='#18231f'; g.lineWidth=2; g.stroke();
      g.restore();
      g.font = '600 12px '+sans();
      const w = g.measureText(site.label).width + 12;
      const left = Math.min(vw-w, Math.max(0,pinAt.x-w/2)), top = pinAt.y-29;
      if (labels.some(([a,b,c,d])=>left<c && left+w>a && top<d && top+18>b)) continue;
      g.save();
      g.fillStyle='#13241ee8'; g.fillRect(left,top,w,18);
      g.textBaseline='middle'; g.textAlign='center'; g.fillStyle=color;
      g.fillText(site.label,left+w/2,top+9); g.restore();
      labels.push([left,top,left+w,top+18]);
    }
    // world events in progress (ui/connect/events.js): a ringed mark, the name, and the time left
    for (const m of ui.eventMarkers?.() ?? []) {
      const [ex, ey] = toScreen(m.x, m.z);
      if (ex < -20 || ex > vw + 20 || ey < -20 || ey > vh + 20) continue;
      const at = pin(ex, ey, 12, m.color, icons, labels), beat = (performance.now() / 900) % 1;
      g.save(); g.translate(at.x, at.y);
      g.strokeStyle = m.color; g.globalAlpha = 1 - beat; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 10 + beat * 12, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
      g.fillStyle = '#141018'; g.strokeStyle = m.color; g.lineWidth = 2.5; g.beginPath();
      if (m.kind === 'worldboss') { for (let i = 0; i < 10; i++) { const r = i % 2 ? 5 : 11, a = -Math.PI / 2 + i * Math.PI / 5; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); }
      else if (m.kind === 'surge') { g.moveTo(0, -11); g.lineTo(10, 7); g.lineTo(-10, 7); g.closePath(); }
      else g.arc(0, 0, 9, 0, Math.PI * 2);
      g.fill(); g.stroke(); g.fillStyle = m.color; g.beginPath(); g.arc(0, m.kind === 'surge' ? 1 : 0, 3, 0, Math.PI * 2); g.fill(); g.restore();
      const marker = { kind: 'event', m, x: at.x, y: at.y, r: 13 };
      icons.push(marker); hits.push(marker);
      g.font = `600 12px ${sans()}`;
      const words = `${m.title}${m.left != null ? ` · ${Math.floor(Math.max(0, m.left) / 60000)}:${String(Math.floor(Math.max(0, m.left) / 1000) % 60).padStart(2, '0')}` : ''}`, w = g.measureText(words).width + 12;
      const left = Math.min(vw - w, Math.max(0, at.x - w / 2)), top = at.y + 16;
      if (labels.some(([a, b, c, d]) => left < c && left + w > a && top < d && top + 18 > b)) continue;
      g.save(); g.fillStyle = 'rgba(16,14,22,.9)'; g.fillRect(left, top, w, 18); g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = m.color; g.fillText(words, left + w / 2, top + 9); g.restore();
      labels.push([left, top, left + w, top + 18]);
    }
    const goal = trackedObjective(gs.quests);
    const marker = questMarker(goal);
    if (objectiveKey.dataset.marker !== marker) {
      objectiveKey.dataset.marker = marker;
      objectiveKey.innerHTML = kilnIcon(marker);
    }
    if (goal) {
      const { x: gx, y: gy } = pin(...toScreen(goal.waypoint.x, goal.waypoint.z), 11, '#f7c777', icons, labels);
      g.font = `600 13px ${sans()}`;
      const words = goal.waypoint.label || goal.objective || goal.title, wide = g.measureText(words).width + 16;
      const side = gx + 16 + wide > vw - 8 ? -1 : 1, left = side > 0 ? gx + 16 : gx - 16 - wide;
      g.strokeStyle = 'rgba(16,20,30,.86)'; g.lineWidth = 2; g.beginPath(); g.moveTo(gx + 5 * side, gy - 6); g.lineTo(gx + 16 * side, gy - 18); g.stroke();
      g.fillStyle = 'rgba(16,20,30,.86)'; g.fillRect(left, gy - 34, wide, 22);
      g.fillStyle = '#ffdda3'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(words, left + 8, gy - 23);
      if (!drawQuestMarker(g, goal, gx, gy, 22)) {
        g.beginPath(); g.moveTo(gx, gy - 10); g.lineTo(gx + 10, gy); g.lineTo(gx, gy + 10); g.lineTo(gx - 10, gy); g.closePath();
        g.fillStyle = '#f7c777'; g.strokeStyle = '#21170c'; g.lineWidth = 2; g.fill(); g.stroke();
        g.fillStyle = '#21170c'; g.beginPath(); g.arc(gx, gy, 2.8, 0, Math.PI * 2); g.fill();
      }
      icons.push({ x: gx, y: gy, r: 11 }); labels.push([left, gy - 34, left + wide, gy - 12]);
      if (goal.district) hits.push({ kind: 'district', site: gs.districtTarget, x: gx, y: gy, r: 13 });
    }
    const p = standing();
    const you = pin(...toScreen(p.x, p.z), 14, '#fff3d0', icons, labels);
    // Reserve the player's position and story labels before placing road numbers.
    // At continental scale the full index remains available via Districts.
    if (cam.s >= .26) {
      icons.push({ ...you, r: 18 });
      g.save();
      g.font = '600 12px ' + sans(); g.textBaseline = 'middle'; g.textAlign = 'center';
      for (const site of DISTRICTS) {
        if (site.n === goal?.district) continue;
        const [x, y] = toScreen(site.x, site.z);
        if (x < 14 || y < 14 || x > vw - 14 || y > vh - 14) continue;
        const at = pin(x, y, 15, '#8de4d9', icons, labels);
        const mark = { kind: 'district', site, x: at.x, y: at.y, r: 14 };
        icons.push(mark); hits.push(mark);
        g.beginPath(); g.arc(at.x, at.y, 12, 0, Math.PI * 2);
        g.fillStyle = '#10272a'; g.fill(); g.strokeStyle = '#94d6cb'; g.lineWidth = 1.5; g.stroke();
        g.fillStyle = '#cffff1'; g.fillText(site.id, at.x, at.y + .5);
      }
      g.restore();
    }
    if (you.aside) { g.fillStyle = 'rgba(16,20,30,.62)'; g.beginPath(); g.arc(you.x, you.y, 15, 0, Math.PI * 2); g.fill(); }
    g.save(); g.translate(you.x, you.y); g.rotate(gs.self() ? gs.yaw() : gs.heading());
    g.fillStyle = '#fff3d0'; g.strokeStyle = '#1a1408'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(0, -12); g.lineTo(8, 9); g.lineTo(0, 4.5); g.lineTo(-8, 9); g.closePath(); g.fill(); g.stroke();
    g.restore();
    g.strokeStyle = 'rgba(255,243,208,.5)'; g.lineWidth = 1; g.beginPath(); g.arc(you.x, you.y, 18 + (performance.now() / 60) % 14, 0, Math.PI * 2); g.stroke();
    // compass rose
    const cx = 54, cy = 58;
    g.strokeStyle = 'rgba(240,230,205,.8)'; g.fillStyle = 'rgba(240,230,205,.85)'; g.lineWidth = 1;
    g.beginPath(); g.arc(cx, cy, 28, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(cx, cy, 22, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 4; i++) { g.save(); g.translate(cx, cy); g.rotate((i * Math.PI) / 2); g.beginPath(); g.moveTo(0, -30); g.lineTo(5, 0); g.lineTo(-5, 0); g.closePath(); i === 0 ? g.fill() : g.stroke(); g.restore(); }
    drawLabel('N', cx, cy - 40, 13, '#f3ead2', 0);
    // scale bar
    const meters = [100, 250, 500, 1000, 2000].find((m) => m * cam.s > 70) || 2000;
    const bw = meters * cam.s; const bx = 18, by = vh - 34;
    g.fillStyle = 'rgba(12,14,20,.6)'; g.fillRect(bx - 8, by - 18, bw + 16, 26);
    g.strokeStyle = '#efe6cc'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(bx, by - 4); g.lineTo(bx, by); g.lineTo(bx + bw, by); g.lineTo(bx + bw, by - 4); g.stroke();
    g.fillStyle = '#efe6cc'; g.fillRect(bx, by - 2, bw / 2, 2);
    drawLabel(meters >= 1000 ? `${meters / 1000} km` : `${meters} m`, bx + bw / 2, by - 10, 11, '#efe6cc', 0.08);
    // vignette
    const vg = g.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.4, vw / 2, vh / 2, Math.max(vw, vh) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)');
    g.fillStyle = vg; g.fillRect(0, 0, vw, vh);
  }

  function zoomAt(f, sx = vw / 2, sy = vh / 2) {
    const [wx, wz] = toWorld(sx, sy);
    cam.s = clamp(cam.s * f, minS(), 2.2);
    cam.x = wx - (sx - vw / 2) / cam.s; cam.z = wz + (sy - vh / 2) / cam.s;
    clampCam(); dirty = true; tip.hidden = true;
  }
  function clampCam() { cam.x = clamp(cam.x, -EXTENT, EXTENT); cam.z = clamp(cam.z, -EXTENT, EXTENT); }
  zin.addEventListener('click', () => { zoomAt(1.4); ui.sfx('click'); });
  zout.addEventListener('click', () => { zoomAt(1 / 1.4); ui.sfx('click'); });
  loc.addEventListener('click', () => { const p = standing(); cam.x = p.x; cam.z = p.z; dirty = true; ui.sfx('click'); });
  view.addEventListener('wheel', (e) => { e.preventDefault(); const r = view.getBoundingClientRect(); zoomAt(Math.exp(-e.deltaY * 0.0016), e.clientX - r.left, e.clientY - r.top); }, { passive: false });

  const ptrs = new Map();
  let pinch = null, moved = 0;
  view.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    view.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0;
    view.classList.add('is-drag');
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: cam.s }; }
  });
  view.addEventListener('pointermove', (e) => {
    const r = view.getBoundingClientRect();
    const sx = e.clientX - r.left, sy = e.clientY - r.top;
    if (ptrs.has(e.pointerId)) {
      const pr = ptrs.get(e.pointerId);
      const dx = e.clientX - pr.x, dy = e.clientY - pr.y;
      pr.x = e.clientX; pr.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (ptrs.size === 2 && pinch) {
        const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
        const mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
        zoomAt((pinch.s * (d / pinch.d)) / cam.s, mx, my);
      } else if (ptrs.size === 1) { cam.x -= dx / cam.s; cam.z += dy / cam.s; clampCam(); dirty = true; }
      tip.hidden = true;
      return;
    }
    const [wx, wz] = toWorld(sx, sy);
    coords.textContent = `${Math.round(wx)}, ${Math.round(wz)}`;
    const hit = hitTest(sx, sy);
    if (hit !== hover) { hover = hit; dirty = true; }
    showTip(hit);
    view.style.cursor = hit && (hit.kind === 'district' || hit.kind === 'estate' || (hit.kind === 'shrine' && hit.known)) ? 'pointer' : '';
  });
  const endPtr = (e) => {
    const wasTap = ptrs.size === 1 && moved < 6;
    ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
    if (!ptrs.size) view.classList.remove('is-drag');
    if (wasTap && e.type === 'pointerup') { const r = view.getBoundingClientRect(); const hit = hitTest(e.clientX - r.left, e.clientY - r.top); if (hit) select(hit); }
  };
  view.addEventListener('pointerup', endPtr);
  view.addEventListener('pointercancel', endPtr);
  view.addEventListener('pointerleave', () => { tip.hidden = true; });

  function hitTest(sx, sy) {
    let best = null, bd = Infinity;
    for (const ht of hits) { const d = Math.hypot(ht.x - sx, ht.y - sy); if (d <= ht.r + 4 && d < bd) { bd = d; best = ht; } }
    return best;
  }
  function showTip(hit) {
    if (!hit) { tip.hidden = true; return; }
    if (hit.kind === 'district') {
      tip.innerHTML = `${esc(hit.site.name)}<small>District ${hit.site.id} · Open field notes</small>`;
      tip.style.left = `${clamp(hit.x, 105, vw - 105)}px`; tip.style.top = `${Math.max(75, hit.y - hit.r)}px`; tip.hidden = false;
      return;
    }
    if (hit.kind === 'estate') {
      tip.innerHTML = `${esc(hit.site.label)}<small>Explore on foot · ${hit.site.x}, ${hit.site.z}</small>`;
      tip.style.left = `${hit.x}px`; tip.style.top = `${hit.y - hit.r}px`; tip.hidden = false;
      return;
    }
    if (hit.kind === 'event') { tip.innerHTML = `${esc(hit.m.title)}<small>${esc(hit.m.sub)}${hit.m.distance != null ? ` · ${Math.round(hit.m.distance)} m from you` : ''}</small>`; tip.style.left = `${hit.x}px`; tip.style.top = `${hit.y - hit.r}px`; tip.hidden = false; return; }
    if (hit.kind === 'home') { tip.innerHTML = `Your home<small>${hit.c.wake ? 'You wake here' : 'The fire is laid'}</small>`; tip.style.left = `${hit.x}px`; tip.style.top = `${hit.y - hit.r}px`; tip.hidden = false; return; }
    if (hit.kind === 'place') { tip.innerHTML = `${esc(hit.m.name)}<small>${esc(hit.m.sub)}</small>`; tip.style.left = `${hit.x}px`; tip.style.top = `${hit.y - hit.r}px`; tip.hidden = false; return; }
    if (hit.kind === 'camp') { tip.innerHTML = `${hit.c.mine ? 'Your camp' : 'A friend’s camp'}<small>${hit.c.wake ? 'You wake here' : hit.c.parts?.includes('fire') ? 'The fire is laid' : 'Canvas and a bedroll'}</small>`; tip.style.left = `${hit.x}px`; tip.style.top = `${hit.y - hit.r}px`; tip.hidden = false; return; }
    const o = hit.s.oath;
    tip.innerHTML = hit.kind === 'shrine'
      ? `${esc(o.name)} Shrine<small>${hit.known ? 'Attuned — click to travel' : 'Not yet discovered'}</small>`
      : `${esc(o.name)}<small>${esc(o.elementLabel)} · ${esc(biomeLabel(o.biome))}</small>`;
    tip.style.left = `${hit.x}px`; tip.style.top = `${hit.y - hit.r}px`; tip.hidden = false;
  }

  async function select(hit) {
    if (hit.kind === 'district') { tip.hidden = true; ui.roads.open(hit.site); return; }
    if (hit.kind === 'estate') {
      cam.x = hit.site.x; cam.z = hit.site.z;
      zoomAt(Math.max(1, 1.25 / cam.s));
      tip.hidden = true;
      coords.textContent = hit.site.label + ' · ' + hit.site.x + ', ' + hit.site.z;
      return;
    }
    if (hit.kind === 'place') { cam.x = hit.m.x; cam.z = hit.m.z; zoomAt(Math.max(1, 0.6 / cam.s)); return; }
    if (hit.kind === 'camp' || hit.kind === 'home') { cam.x = hit.c.x; cam.z = hit.c.z; zoomAt(Math.max(1, 0.6 / cam.s)); return; }
    if (hit.kind === 'event') { cam.x = hit.m.x; cam.z = hit.m.z; zoomAt(Math.max(1, 0.5 / cam.s)); return; }
    const o = hit.s.oath;
    if (hit.kind === 'shrine' && hit.known) travel(o);
    else if (hit.kind === 'shrine') ui.toast(`The ${o.name} shrine has not been attuned yet.`, 'warn');
    else { cam.x = hit.s.x; cam.z = hit.s.z; zoomAt(Math.max(1, 0.5 / cam.s)); }
  }
  async function travel(o) {
    ui.sfx('click');
    const ok = await ui.dialogs.confirm('Fast Travel', `Step through the Weave to the ${o.name} shrine?`, 'Travel', 'Stay');
    if (!ok) return;
    ui.closeWindow('map');
    if (!ctx.net?.send?.({ t: 'travel', shrine: o.id })) {
      ui.toast('Travel is unavailable. Try again when the realm is connected.', 'warn');
      return;
    }
    ui.sfx('travel');
  }

  function renderList() {
    shrineList.innerHTML = '';
    for (const s of sanctuaries(ctx)) {
      const known = gs.shrines.has(s.oath.id);
      const b = h('button', { type: 'button', html: `<span class="em">${emblemSVG(s.oath.id, { title: false })}</span><span>${esc(s.oath.name)}</span><span class="st">${known ? 'Attuned' : 'Unknown'}</span>` });
      b.addEventListener('click', () => { cam.x = s.x; cam.z = s.z; zoomAt(Math.max(1, 0.45 / cam.s)); if (known) travel(s.oath); });
      shrineList.append(h('li', { class: `${known ? 'is-known' : ''}${gs.region?.id === s.oath.id ? ' is-here' : ''}` }, b));
    }
  }

  // gamepad hook (ui/gamepad.js): stick pan in css px, trigger zoom, select under the centre reticle
  let padMode = false;
  win._pad = {
    setActive(v) { v = !!v; if (padMode !== v) { padMode = v; reticle.hidden = !v; dirty = true; if (!v) tip.hidden = true; } },
    pan(dx, dy) {
      if (!dx && !dy) return;
      cam.x += dx / cam.s; cam.z -= dy / cam.s; clampCam(); dirty = true;
      const hit = hitTest(vw / 2, vh / 2); if (hit !== hover) { hover = hit; } showTip(hit);
    },
    zoom(f) { zoomAt(f); },
    select() { const hit = hitTest(vw / 2, vh / 2); if (hit) select(hit); return !!hit; },
    centreOnMe() { loc.click(); },
    get cam() { return { ...cam }; },
  };

  let raf = 0, lastPulse = 0, centred = false;
  function loop(now) {
    if (win.hidden) {
      // Retain the small continent raster; return the zoom and output
      // surfaces to the device while the player is back in the field.
      if (compact) {
        canvas.width = 0;
        if (sheet) sheet.image.width = 0;
        sheet = null;
      }
      raf = 0;
      return;
    }
    survey(now);
    if (now - lastPulse > 50) { lastPulse = now; dirty = true; }
    if (dirty) { try { draw(); } catch (e) { console.warn('[ui] map draw', e); } }
    raf = requestAnimationFrame(loop);
  }

  let wanted = null; // a place another module asked the map to open on (an event's call to action)
  return {
    win, prefetch: ensureBase,
    lookAt(x, z) { wanted = { x, z }; if (!win.hidden) { cam.x = x; cam.z = z; cam.s = Math.max(cam.s, 0.45); dirty = true; } },
    onOpen() {
      ensureBase(); renderList();
      sub.textContent = `${gs.shrines.size} of 15 shrines attuned`;
      requestAnimationFrame(() => {
        resize();
        const p = standing(), goal = trackedObjective(gs.quests);
        if (goal) {
          const w = goal.waypoint;
          cam.x = (p.x + w.x) / 2; cam.z = (p.z + w.z) / 2;
          cam.s = Math.min(1.25, vw * .68 / Math.max(1, Math.abs(p.x - w.x)), vh * .62 / Math.max(1, Math.abs(p.z - w.z)));
          centred = true;
        } else if (!centred) { cam.x = 80; cam.z = 0; centred = true; } else { cam.x = p.x; cam.z = p.z; }
        if (wanted) { cam.x = wanted.x; cam.z = wanted.z; cam.s = Math.max(cam.s, 0.45); wanted = null; }
        dirty = true; if (!raf) raf = requestAnimationFrame(loop);
      });
    },
    onResize() { if (!win.hidden) resize(); },
  };
}
