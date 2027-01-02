// World events on the HUD: one call to action for the fight worth walking to, with distance and bearing, and the
// marker list the world map and the minimap draw (ui.eventMarkers). Data rules live in eventData.js.
import { h } from '../dom.js';
import { OATHS, OATH_BY_ID } from '@shared/oaths.js';
import { applyWorldEvent, callToAction, clock, compass, eventMarkers, EVENT_KINDS } from './eventData.js';

const CENTERS = Object.fromEntries(OATHS.map((o) => [o.id, o.center]));

export function createEvents(ui) {
  const { ctx, gs } = ui;
  let list = [], hush = new Set();
  const now = () => { try { return ctx.net?.serverTime?.() ?? Date.now(); } catch { return Date.now(); } };
  const where = (id) => { const p = gs.actor(id)?.position; return p && Number.isFinite(p.x) ? { x: p.x, z: p.z } : null; };
  const markers = () => eventMarkers(list, { now: now(), pos: gs.inGame ? gs.pos() : null, where, regionName: (id) => OATH_BY_ID[id]?.name ?? 'the wilds', centers: CENTERS });
  ui.eventMarkers = markers;

  const arrow = h('span', { class: 'ar', 'aria-hidden': 'true' }, '➤');
  const title = h('b'), line = h('span');
  const cta = h('button', { class: 'cn-cta', type: 'button', hidden: true, title: 'Show on the world map' }, arrow, h('span', null, title, line));
  cta.onclick = () => { ui.sfx('click'); ui.openWindow('map'); if (cta._m) ui.worldmap?.lookAt?.(cta._m.x, cta._m.z); };
  ui.hud.el.append(cta);

  function draw() {
    if (!gs.inGame || !gs.alive) { cta.hidden = true; return; }
    const m = callToAction(markers().filter((x) => !hush.has(x.id)));
    cta.hidden = !m; cta._m = m;
    if (!m) return;
    cta.style.setProperty('--ev', m.color);
    title.textContent = m.title;
    const near = m.distance < 12;
    const far = `${Math.round(m.distance)} m ${compass(m.bearing)}`;
    line.textContent = `${(line.closest('.is-touch') && m.brief) || m.sub} · ${near ? 'you are here' : far}${m.left != null ? ` · ${m.phase === 'forecast' || m.phase === 'ready' ? `starts in ${clock(m.left)}` : `${clock(m.left)} left`}` : ''}`;
    const said = line.textContent;
    if (line.closest('.is-touch') && innerHeight > innerWidth) line.textContent = `${near ? 'Here' : far} · ${m.title}`; // an upright phone has room for one line
    cta.setAttribute('aria-label', `${m.title}. ${said}. Show on the world map.`);
    let heading = 0; try { heading = gs.heading(); } catch { /* ignore */ }
    arrow.style.transform = `rotate(${(-(m.bearing - heading) * 180 / Math.PI - 90).toFixed(0)}deg)`;
    arrow.hidden = near;
  }
  ctx.bus.on('net:welcome', (w) => { list = (w?.world?.events ?? w?.events ?? []).filter((e) => EVENT_KINDS[e.kind]); hush = new Set(); draw(); });
  ctx.bus.on('net:ev', (p) => {
    const e = p?.e ?? p; if (e?.type !== 'world') return;
    list = applyWorldEvent(list, e);
    if (e.state === 'start' && gs.inGame && EVENT_KINDS[e.kind] && !ui.root.classList.contains('has-war')) { // not over a running match; the card is there after it
      const m = markers().find((x) => x.kind === e.kind && (e.id == null || x.id === e.id));
      if (m?.distance != null) ui.toast(`${m.title}: ${Math.round(m.distance)} m ${compass(m.bearing)}. It is marked on your map.`, 'info', undefined, () => markers().some((x) => x.id === m.id));
    }
    draw();
  });
  setInterval(draw, 500);
  return { markers, get list() { return list; }, draw };
}
