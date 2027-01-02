// Minimap: terrain tiles rasterized off-thread (shared/terrain.js heightAt), roads,
// sanctuaries, shrines, nearby entities and the player arrow. Redraws at ~15 Hz.
import { h, clamp, prefersReducedMotion } from './dom.js';
import { riftMarkers } from './hud-feedback.js';
import { requestRaster, rasterToCanvas } from './terrainService.js';
import { sanctuaries, ROUTE_SEGMENTS, ENTITY_STYLE } from './mapData.js';
import { emblemImage, emblemSVG, emblemRect } from './emblems.js';
import { kilnIcon } from './painted-icons.js';
import { drawQuestMarker } from './quest-map.js';
import './kiln-map.css';
import { ICONS } from './icons.js';
import { CREATURES, STORY_BOSSES } from '@shared/creatures.js';
import { prefs } from './prefs.js';
import { routedWaypoint, trackedObjective } from './questNavigation.js';

const TILE_PX = 256;
const TILE_MPP = 2;
const TILE_M = TILE_PX * TILE_MPP;
const ZOOMS = [1.1, 1.8, 3, 5]; // metres per CSS pixel
const ROLE = Object.fromEntries([...CREATURES, ...STORY_BOSSES].map((c) => [c.name, c.role]));

export function createMinimap(ui) {
  const { ctx, gs } = ui;
  const compact = ui.touchMode || ctx.quality?.handheld;
  const canvas = h('canvas', { 'aria-hidden': 'true' });
  const title = h('span', { class: 'nm' }, '—');
  const em = h('span', { class: 'em' });
  const coords = h('span', { class: 'ae-num' }, '0, 0');
  const net = h('span', { class: 'ae-net is-offline' }, h('i'), h('span', null, 'Offline'));
  const zin = h('button', { class: 'ae-iconbtn', type: 'button', 'aria-label': 'Zoom in', html: ICONS.plus });
  const zout = h('button', { class: 'ae-iconbtn', type: 'button', 'aria-label': 'Zoom out', html: ICONS.minus });
  const mapBtn = h('button', { class: 'ae-iconbtn', type: 'button', 'data-action': 'map', 'data-name': 'World map', 'aria-label': 'World map', title: 'World map', html: ICONS.map });
  const rim = h('span', { class: 'ae-minimap__rim', 'aria-hidden': 'true', html: kilnIcon('frame/minimap') });
  const view = h('div', { class: 'ae-minimap__view', role: 'button', tabindex: '0', 'aria-label': 'Open world map. Pinch to zoom minimap.' }, canvas, rim, h('span', { class: 'ae-minimap__n' }, 'N'));
  const el = h('div', { class: 'ae-minimap ae-panel ae-int ae-kiln-map' },
    h('div', { class: 'ae-titlebar' }, em, title, h('div', { class: 'ae-minimap__btns' }, zout, zin, mapBtn)),
    view,
    h('div', { class: 'ae-minimap__foot' }, coords, net));

  let zoom = 1;
  zin.addEventListener('click', () => { zoom = Math.max(0, zoom - 1); ui.sfx('click'); });
  zout.addEventListener('click', () => { zoom = Math.min(ZOOMS.length - 1, zoom + 1); ui.sfx('click'); });
  mapBtn.addEventListener('click', () => { ui.toggleWindow('map'); });
  view.addEventListener('click', () => ui.toggleWindow('map'));
  view.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) ui.toggleWindow('map');
    }
  });
  // Mobile has no hover toolbar. A two-finger gesture changes the existing
  // zoom index without opening the full map or moving the game camera.
  let pinch = 0;
  const span = ([a, b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  view.addEventListener('touchstart', e => {
    if (e.touches.length !== 2) return;
    e.preventDefault();
    pinch = span(e.touches);
  }, { passive: false });
  view.addEventListener('touchmove', e => {
    if (!pinch || e.touches.length !== 2) return;
    e.preventDefault();
    const d = span(e.touches);
    if (Math.abs(d - pinch) >= 16) {
      zoom = clamp(zoom + (d > pinch ? -1 : 1), 0, ZOOMS.length - 1);
      pinch = d;
    }
  }, { passive: false });
  for (const type of ['touchend', 'touchcancel']) view.addEventListener(type, () => { pinch = 0; });

  // Rifts (owned by the loop module): `ctx.rifts` and/or `rifts:changed`. Both are optional.
  let rifts = null;
  ctx.bus?.on?.('rifts:changed', (list) => { rifts = riftMarkers(list); });
  const riftList = () => rifts ?? riftMarkers(ctx.rifts);

  const maxTiles = compact ? 12 : 30;
  const tiles = new Map(); // key -> {canvas|null, used}
  let inflight = 0;
  const sancts = () => (sancts._v ||= sanctuaries(ctx));
  ui.on?.('architecture', () => { sancts._v = null; });

  function need(tx, tz) {
    const key = `${tx},${tz}`;
    let t = tiles.get(key);
    if (t) { t.used = performance.now(); return t.canvas; }
    if (inflight >= 2) return null;
    t = { canvas: null, used: performance.now() };
    tiles.set(key, t);
    inflight++;
    requestRaster({ minX: tx * TILE_M, maxZ: (tz + 1) * TILE_M, mpp: TILE_MPP, w: TILE_PX, h: TILE_PX })
      .then((r) => { if (tiles.get(key) === t) t.canvas = rasterToCanvas(r); })
      .catch((e) => { console.warn('[ui] minimap tile', e); tiles.delete(key); })
      .finally(() => { inflight--; });
    if (tiles.size > maxTiles) {
      const old = [...tiles.entries()].sort((a, b) => a[1].used - b[1].used).slice(0, tiles.size - maxTiles);
      for (const [k, tile] of old) {
        // Drop the backing store now instead of waiting on canvas GC.
        if (tile.canvas) tile.canvas.width = 0;
        tiles.delete(k);
      }
    }
    return null;
  }

  let cw = 0, chh = 0, dpr = 1;
  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(compact ? 2 : 3, devicePixelRatio || 1);
    cw = Math.max(1, r.width); chh = Math.max(1, r.height);
    const width = Math.round(cw * dpr), height = Math.round(chh * dpr);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
  }
  const g = canvas.getContext('2d');

  function setRegion(oath) {
    if (!oath) return;
    title.textContent = oath.name;
    em.innerHTML = emblemSVG(oath.id, { title: false });
  }

  const edgeScale = (x, y, inset) => Math.min(1, Math.max(0, Math.min(cw, chh) / 2 - inset) / Math.max(1, Math.hypot(x, y)));

  function draw() {
    if (!cw) resize();
    const mpp = ZOOMS[zoom];
    const p = gs.pos();
    const rotate = !!prefs.get('minimapRotate');
    const head = gs.heading();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#24261f'; g.fillRect(0, 0, cw, chh);
    g.save();
    g.translate(cw / 2, chh / 2);
    if (rotate) g.rotate(-head);
    const s = 1 / mpp; // css px per metre
    // world (x, z) -> local px: ((x - p.x) * s, -(z - p.z) * s)
    const half = Math.hypot(cw, chh) / 2 * mpp;
    const tx0 = Math.floor((p.x - half) / TILE_M), tx1 = Math.floor((p.x + half) / TILE_M);
    const tz0 = Math.floor((p.z - half) / TILE_M), tz1 = Math.floor((p.z + half) / TILE_M);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    for (let tz = tz0; tz <= tz1; tz++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const c = need(tx, tz);
        if (!c) continue;
        const x = (tx * TILE_M - p.x) * s; const y = -((tz + 1) * TILE_M - p.z) * s;
        g.drawImage(c, x, y, TILE_M * s + 0.6, TILE_M * s + 0.6);
      }
    }
    // roads
    g.lineCap = 'round';
    for (const pass of [[5, 'rgba(20,16,10,.45)'], [2.2, 'rgba(226,204,150,.85)']]) {
      g.lineWidth = pass[0]; g.strokeStyle = pass[1];
      g.beginPath();
      for (const r of ROUTE_SEGMENTS) { g.moveTo((r.a[0] - p.x) * s, -(r.a[1] - p.z) * s); g.lineTo((r.b[0] - p.x) * s, -(r.b[1] - p.z) * s); }
      g.stroke();
    }
    // sanctuaries & shrines
    for (const sa of sancts()) {
      const x = (sa.x - p.x) * s, y = -(sa.z - p.z) * s;
      if (Math.abs(x) > cw + 40 || Math.abs(y) > chh + 40) continue;
      g.strokeStyle = 'rgba(240,226,190,.7)'; g.lineWidth = 1;
      g.beginPath(); g.arc(x, y, Math.max(6, 42 * s), 0, Math.PI * 2); g.stroke();
      const img = emblemImage(sa.oath.id, '#f2e8cc');
      if (img.complete && img.naturalWidth) {
        g.save(); g.translate(x, y); if (rotate) g.rotate(head);
        g.fillStyle = 'rgba(16,22,34,.85)'; g.beginPath(); g.arc(0, 0, 10, 0, Math.PI * 2); g.fill();
        g.drawImage(img, ...emblemRect(sa.oath.id, img), -7, -7, 14, 14); g.restore();
      }
      const sx = (sa.shrine.x - p.x) * s, sy = -(sa.shrine.z - p.z) * s;
      const known = gs.shrines.has(sa.oath.id);
      g.save(); g.translate(sx, sy); g.rotate(Math.PI / 4);
      g.fillStyle = known ? '#e8c870' : 'rgba(160,150,130,.6)'; g.strokeStyle = '#1a1408'; g.lineWidth = 1;
      g.fillRect(-3, -3, 6, 6); g.strokeRect(-3, -3, 6, 6); g.restore();
    }
    // entities
    const tgt = gs.target;
    const self = gs.self();
    gs.forEachEntity((e, id) => {
      if (!e || e === self || e.familiar || gs.isSelf(id)) return;
      const ep = e.position; if (!ep) return;
      const x = (ep.x - p.x) * s, y = -(ep.z - p.z) * s;
      if (Math.abs(x) > cw / 2 + 4 || Math.abs(y) > chh / 2 + 4) { if (!rotate) return; if (Math.hypot(x, y) > half / mpp) return; }
      if (e.alive === false) return;
      const role = e.kind === 'mob' ? (ROLE[e.name] === 'boss' ? 'boss' : ROLE[e.name] === 'elite' ? 'elite' : 'mob') : (e.kind === 'npc' ? 'npc' : 'player');
      const st = ENTITY_STYLE[role];
      g.fillStyle = st.color; g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 1;
      g.beginPath();
      if (role === 'npc') { g.rect(x - st.r, y - st.r, st.r * 2, st.r * 2); } else g.arc(x, y, st.r, 0, Math.PI * 2);
      g.fill(); g.stroke();
      if (id === tgt || e.id === tgt) { g.strokeStyle = '#ffe9a8'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, st.r + 4, 0, Math.PI * 2); g.stroke(); }
    });
    g.restore();
    // player arrow (always centred)
    g.save(); g.translate(cw / 2, chh / 2);
    const yaw = self ? gs.yaw() : head;
    g.rotate(rotate ? (yaw - head) : yaw);
    g.fillStyle = '#fff3d0'; g.strokeStyle = '#1a1408'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(0, -9); g.lineTo(6.5, 7); g.lineTo(0, 3.5); g.lineTo(-6.5, 7); g.closePath(); g.fill(); g.stroke();
    g.restore();
    // view cone
    g.save(); g.translate(cw / 2, chh / 2); g.rotate(rotate ? 0 : head);
    const grad = g.createRadialGradient(0, 0, 4, 0, 0, 70);
    grad.addColorStop(0, 'rgba(255,240,200,.18)'); grad.addColorStop(1, 'rgba(255,240,200,0)');
    g.fillStyle = grad; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 70, -Math.PI / 2 - 0.6, -Math.PI / 2 + 0.6); g.closePath(); g.fill();
    g.restore();
    // rifts: pulsing violet diamonds, pinned to the frame edge when out of view
    const rl = riftList();
    if (rl.length) {
      const rotation = rotate ? -head : 0, still = prefersReducedMotion();
      const t = performance.now() / 1000;
      for (const r of rl) {
        const dx = (r.x - p.x) * s, dy = -(r.z - p.z) * s;
        const x = dx * Math.cos(rotation) - dy * Math.sin(rotation);
        const y = dx * Math.sin(rotation) + dy * Math.cos(rotation);
        const edge = edgeScale(x, y, 9);
        const off = edge < 1;
        const k = still || !r.active ? 0.5 : 0.5 + 0.5 * Math.sin(t * 4 + String(r.id ?? '').length);
        const size = (off ? 4.5 : 5.5) + (r.tier - 1) * 0.6;
        g.save(); g.translate(cw / 2 + x * edge, chh / 2 + y * edge);
        if (r.active && !off) {
          g.globalAlpha = 0.55 * (1 - k);
          g.strokeStyle = '#c99bff'; g.lineWidth = 1.5;
          const ring = size + 3 + k * 7;
          g.beginPath(); g.moveTo(0, -ring); g.lineTo(ring, 0); g.lineTo(0, ring); g.lineTo(-ring, 0); g.closePath(); g.stroke();
          g.globalAlpha = 1;
        }
        g.shadowColor = 'rgba(176,120,255,.9)'; g.shadowBlur = r.active ? 6 + k * 6 : 0;
        g.beginPath(); g.moveTo(0, -size); g.lineTo(size, 0); g.lineTo(0, size); g.lineTo(-size, 0); g.closePath();
        g.fillStyle = r.active ? '#a46bff' : 'rgba(120,96,160,.7)';
        g.strokeStyle = '#140a24'; g.lineWidth = 1.5; g.fill(); g.stroke();
        g.shadowBlur = 0;
        g.fillStyle = r.active ? '#f3e8ff' : 'rgba(230,220,250,.6)';
        g.beginPath(); g.arc(0, 0, 1.6, 0, Math.PI * 2); g.fill();
        g.restore();
      }
    }
    // world events in progress (ui/connect/events.js), pinned to the frame edge when out of view
    for (const m of ui.eventMarkers?.() ?? []) {
      const dx = (m.x - p.x) * s, dy = -(m.z - p.z) * s, rotation = rotate ? -head : 0;
      const x = dx * Math.cos(rotation) - dy * Math.sin(rotation), y = dx * Math.sin(rotation) + dy * Math.cos(rotation);
      const edge = edgeScale(x, y, 10);
      g.save(); g.translate(cw / 2 + x * edge, chh / 2 + y * edge);
      g.fillStyle = '#141018'; g.strokeStyle = m.color; g.lineWidth = 2; g.beginPath();
      if (m.kind === 'worldboss') { for (let i = 0; i < 10; i++) { const r = i % 2 ? 3 : 7, a = -Math.PI / 2 + i * Math.PI / 5; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); }
      else if (m.kind === 'surge') { g.moveTo(0, -7); g.lineTo(6.5, 5); g.lineTo(-6.5, 5); g.closePath(); }
      else g.arc(0, 0, 5.5, 0, Math.PI * 2);
      g.fill(); g.stroke(); g.fillStyle = m.color; g.beginPath(); g.arc(0, 0, 1.8, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    const goal = trackedObjective(gs.quests);
    if (goal) {
      const waypoint = routedWaypoint(p, goal.waypoint);
      const dx = (waypoint.x - p.x) * s, dy = -(waypoint.z - p.z) * s;
      const rotation = rotate ? -head : 0;
      const x = dx * Math.cos(rotation) - dy * Math.sin(rotation);
      const y = dx * Math.sin(rotation) + dy * Math.cos(rotation);
      // A nearby objective is often only four pixels away. Preserve the player
      // arrow and connect the displaced badge to the actual position.
      const distance = Math.hypot(x, y), radius = compact ? 16 : 20;
      const scale = edgeScale(x, y, 10);
      g.save(); g.translate(cw / 2 + x * scale, chh / 2 + y * scale);
      if (distance < radius) {
        const dx = distance ? x * (radius / distance - 1) : 0;
        const dy = distance ? y * (radius / distance - 1) : -radius;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(dx, dy);
        g.lineWidth = 1; g.strokeStyle = '#f7c777'; g.stroke();
        g.translate(dx, dy);
      }
      if (!drawQuestMarker(g, goal, 0, 0, compact ? 14 : 18)) {
        g.beginPath(); g.moveTo(0, -6); g.lineTo(6, 0); g.lineTo(0, 6); g.lineTo(-6, 0); g.closePath();
        g.fillStyle = '#f7c777'; g.strokeStyle = '#21170c'; g.lineWidth = 2;
        g.fill(); g.stroke();
      }
      g.restore();
    }
    // inner frame vignette
    const vg = g.createRadialGradient(cw / 2, chh / 2, Math.min(cw, chh) * 0.35, cw / 2, chh / 2, Math.max(cw, chh) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)');
    g.fillStyle = vg; g.fillRect(0, 0, cw, chh);
    coords.textContent = `${Math.round(p.x)}, ${Math.round(p.z)}`;
  }

  let last = 0;
  return {
    el,
    setRegion,
    setNet(text, cls) { net.className = `ae-net ${cls}`; net.lastChild.textContent = text; },
    resize,
    update(now) {
      if (now - last < 66) return; // ~15 Hz
      last = now;
      try { draw(); } catch (e) { console.warn('[ui] minimap', e); last = now + 2000; }
    },
    prefetch() { const p = gs.pos(); for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) need(Math.floor(p.x / TILE_M) + dx, Math.floor(p.z / TILE_M) + dz); },
    get zoomMpp() { return ZOOMS[zoom]; },
    clampZoom: (z) => clamp(z, 0, ZOOMS.length - 1),
  };
}
