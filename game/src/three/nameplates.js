// Names over heads and foe health. Drawn as page text over the finished frame, never as a texture inside it: the 3D
// picture is rendered below screen resolution on the lighter tiers and then bloomed, graded and smoothed, which no
// lettering survives. Here a name is set in whole pixels at the screen's own density, at a size that never drops under
// 13 px. A plate leaves when a wall stands before it, or when a nearer name already holds its place on the screen.
import { Vector3 } from 'three';
import { kilnIcon } from '../ui/painted-icons.js';
export const PLATE_RANGE = 40, PLATE_NEAR = 12;
const at = new Vector3(), SIGHT_EVERY = .2, EDGE = 6, SLIP = 28, PANELS_EVERY = .5;
const CSS = `
#nameplates{position:fixed;inset:0;z-index:5;overflow:hidden;contain:strict;pointer-events:none;user-select:none;-webkit-user-select:none}
.np{position:absolute;left:0;top:0;opacity:0;transition:opacity .16s linear;white-space:nowrap;text-align:center;font:600 13px/16px var(--sans,"Inter",system-ui,sans-serif);
  color:#f4efe2;text-shadow:0 0 2px #05070b,0 1px 2px #05070b,0 0 5px rgba(5,7,11,.85)}
.np.is-near{font-size:15px;line-height:18px}
.np.is-guide{font:600 clamp(15px,1.5vw,24px)/1.16 var(--serif,Georgia,serif);color:#fff2d7;max-width:min(34vw,22ch);filter:drop-shadow(0 1px 3px #100604)}
.np.is-guide .np__mark{width:clamp(32px,3.7vw,64px);aspect-ratio:1;margin:auto}
.np.is-guide .np__label{overflow:hidden;text-overflow:ellipsis}
.np.is-guide small{display:block;font:600 13px/1.25 var(--sans,system-ui);color:#ffd99a;font-variant-numeric:tabular-nums}
.np.is-target{color:#ffdf9a;font-weight:700}
.np__role{display:none;font-size:12px;line-height:14px;color:#e2c98d}.np.is-near .np__role{display:block}
.np.is-mob{color:#f3ddcf}.np.is-mob.is-target{color:#ffdf9a}
.np__bar{display:none;position:relative;width:88px;height:6px;margin:2px auto 0;border:1px solid #0a0c11;background:#24171a;overflow:hidden}
.np.is-mob .np__bar{display:block}
.np.is-target .np__bar{width:112px;height:8px;box-shadow:0 0 0 1px #c9a866}
.np__bar i{position:absolute;inset:0;transform-origin:0 50%}
.np__poise{display:none;position:relative;height:4px;margin:1px auto 0;width:88px;border:1px solid #0a0c11;background:#1c1a14;overflow:hidden}
.np.has-poise .np__poise{display:block}.np.is-target .np__poise{width:112px}.np__poise i{background:#ffd98a}.np__lag{background:#f4dca8}.np__hp{background:linear-gradient(#e07a5e,#b04a3c)}`;

/** Which plates may show, nearest first: a name yields to one that already covers its place. `boxes` are {x,y,w,h,d,target}. */
export function declutter(boxes) {
  const kept = [];
  for (const b of [...boxes].sort((p, q) => Number(!!q.guide) - Number(!!p.guide) || Number(q.target) - Number(p.target) || p.d - q.d)) {
    // The same NPC may stand a few pixels below their quest label without
    // touching it. Suppress that duplicate only while their guide is visible.
    if (b.p?.actor.kind === 'npc' && kept.some(k => k.guide && k.p.actor.name === b.p.actor.name
        && Math.abs(k.x - b.x) < b.w && Math.abs(k.y - b.y) < k.h)) continue;
    if (kept.every((k) => Math.abs(b.x - k.x) * 2 >= b.w + k.w || b.y - b.h >= k.y || k.y - k.h >= b.y)) kept.push(b);
  }
  return new Set(kept);
}

/** Where a plate goes among the HUD's panels: as projected, or slipped just under a panel it touches; null when too deep. */
export function clearOf(box, panels) {
  let y = box.y;
  for (const r of panels) if (box.x + box.w / 2 > r.left && box.x - box.w / 2 < r.right && y > r.top && y - box.h < r.bottom) y = r.bottom + box.h;
  return y - box.y > (box.guide ? box.h : SLIP) || panels.some((r) => y !== box.y && box.x + box.w / 2 > r.left && box.x - box.w / 2 < r.right && y > r.top && y - box.h < r.bottom) ? null : y;
}

export class Nameplates {
  constructor(ctx) {
    this.ctx = ctx; this.plates = new Set(); this.panels = []; this.panelsIn = 0;
    const style = document.createElement('style'); style.textContent = CSS;
    this.layer = document.createElement('div'); this.layer.id = 'nameplates'; this.layer.setAttribute('aria-hidden', 'true');
    this.layer.append(style); document.body.append(this.layer);
    // A resized window redraws a paused world without stepping it; the names must follow.
    addEventListener('resize', this.onResize = () => { if (this.camera) { this.survey(); for (const p of this.plates) p.size = null; this.place(this.camera); } });
  }
  create(actor) {
    const plate = { actor, el: null, lag: null, lagHold: 0, sight: 1, sightIn: Math.random() * SIGHT_EVERY, near: false };
    this.plates.add(plate); return plate;
  }
  // Share screen-space collision handling with ordinary labels. The objective
  // has no actor, health or sight test and can still guide through a city gate.
  createGuide(position) {
    const actor = { kind: 'objective', position, visible: false, headY: 2.1 };
    const p = this.create(actor);
    p.guide = true;
    return { actor, shown: () => !!p.on, dispose: () => this.remove(p) };
  }
  build(p) {
    const el = p.el = document.createElement('div'); el.className = 'np';
    p.name = document.createElement('div');
    if (p.guide) {
      const mark = document.createElement('div');
      mark.className = 'np__mark';
      mark.innerHTML = kilnIcon('hud/guide');
      p.name.className = 'np__label';
      p.metres = document.createElement('small');
      el.append(mark, p.name, p.metres);
      this.layer.append(el);
      return;
    }
    if (p.actor.kind === 'npc' && p.actor.title) { const role = document.createElement('div'); role.className = 'np__role'; role.textContent = p.actor.title[0].toUpperCase() + p.actor.title.slice(1); el.append(role); }
    p.bar = document.createElement('div'); p.bar.className = 'np__bar';
    p.lagEl = document.createElement('i'); p.lagEl.className = 'np__lag'; p.hpEl = document.createElement('i'); p.hpEl.className = 'np__hp';
    p.poiseBar = document.createElement('div'); p.poiseBar.className = 'np__poise'; p.poiseEl = p.poiseBar.appendChild(document.createElement('i'));
    p.bar.append(p.lagEl, p.hpEl); el.prepend(p.name); el.append(p.bar, p.poiseBar); this.layer.append(el); p.size = null;
  }
  remove(p) { if (!p) return; p.el?.remove(); p.el = null; this.plates.delete(p); }
  dispose() { removeEventListener('resize', this.onResize); this.layer.remove(); this.plates.clear(); }
  setTarget(id) { this.targetId = id; }
  /** A wall between the lens and the head hides the name, as it hides the head. */
  sees(p, camera, y) {
    const c = camera.position, a = p.actor.position;
    return (this.ctx.collision?.segmentHit?.(c.x, c.y, c.z, a.x, y, a.z, 0) ?? 1) > .96;
  }
  /** The HUD's panels on the screen now; full-screen layers are not panels. */
  survey() {
    const room = innerWidth * innerHeight * .4; this.panels = [];
    for (const el of document.querySelectorAll('#ui > *, #ui .ae-hud > *, #ui .ae-touch > *')) {
      const r = el.getBoundingClientRect(), area = r.width * r.height;
      if (area > 400 && area < room && (el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true)) this.panels.push(r);
    }
  }
  update(dt, camera, player) {
    this.camera = camera;
    if ((this.panelsIn -= dt) <= 0) { this.panelsIn = PANELS_EVERY; this.survey(); }
    for (const p of this.plates) {
      const a = p.actor;
      if (p.guide) {
        p.wanted = a.visible && !this.ctx.cinematicActive;
        p.d = a.distance;
        continue;
      }
      // Damage chip: the lost slice of the bar lingers bright, then drains, so every hit reads on the plate.
      const frac = Math.max(0, Math.min(1, a.hp / Math.max(1, a.mhp)));
      if (p.lag == null || frac > p.lag) { p.lag = frac; p.lagHold = 0; }
      else if (frac < p.lag) { if (p.lagHold <= 0 && p.lastFrac !== frac) p.lagHold = .35; p.lagHold -= dt; if (p.lagHold <= 0) p.lag = Math.max(frac, p.lag - dt * .9); }
      p.lastFrac = frac;
      p.d = a.position.distanceTo(camera.position);
      // The player's own name is on the unit frame already.
      p.wanted = a.visible && a !== player && !a.local && !a.familiar && !!a.name && p.d < PLATE_RANGE && !this.ctx.cinematicActive;
      if (p.wanted && (p.sightIn -= dt) <= 0) { p.sightIn = SIGHT_EVERY; p.sight = this.sees(p, camera, a.position.y + a.headY - .1); }
    }
    this.place(camera);
  }
  place(camera) {
    const w = innerWidth, h = innerHeight, dpr = devicePixelRatio || 1, boxes = [];
    for (const p of this.plates) {
      p.box = null;
      if (!p.wanted || !p.sight) continue;
      const a = p.actor; at.copy(a.position); at.y += a.headY + .12; at.project(camera);
      if (at.z < -1 || at.z > 1 || Math.abs(at.x) > 1.05 || Math.abs(at.y) > 1.05) continue;
      if (!p.el) this.build(p);
      const target = !p.guide && this.targetId === a.id, mob = a.kind === 'mob';
      p.near = p.d < PLATE_NEAR + (p.near ? 1.5 : 0);
      const cls = p.guide ? 'np is-guide' : `np${p.near ? ' is-near' : ''}${mob ? ' is-mob' : ''}${target ? ' is-target' : ''}${mob && (a.poise > 0 || a.broken) ? ' has-poise' : ''}`;
      if (p.cls !== cls) { p.el.className = p.cls = cls; p.size = null; }
      if (p.text !== a.name) { p.name.textContent = p.text = a.name; p.size = null; }
      if (p.guide && p.distance !== a.distance) {
        p.metres.textContent = (p.distance = a.distance) + ' m';
        p.size = null;
      }
      if (mob) {
        const hp = p.lastFrac.toFixed(3), lag = p.lag.toFixed(3);
        if (p.hp !== hp) p.hpEl.style.transform = `scaleX(${p.hp = hp})`;
        const poise = a.broken ? 1 : a.poise ?? 0; if (p.poise !== poise) p.poiseEl.style.transform = `scaleX(${p.poise = poise})`;
        if (p.lagged !== lag) p.lagEl.style.transform = `scaleX(${p.lagged = lag})`;
      }
      // Width is read only when the words or their size change, so a crowd costs no layout.
      p.size ??= [p.el.offsetWidth, p.el.offsetHeight];
      const box = { p, x: (at.x + 1) / 2 * w, y: (1 - at.y) / 2 * h, w: p.size[0] + EDGE, h: p.size[1] + 2, d: p.d, target, guide: p.guide };
      if (p.guide && (box.y < box.h || box.x < box.w / 2 || box.x > w - box.w / 2)) continue;
      if ((box.y = clearOf(box, this.panels)) != null) boxes.push(p.box = box);
    }
    const kept = declutter(boxes);
    for (const p of this.plates) {
      if (!p.el) continue;
      const on = p.box && kept.has(p.box);
      if (p.box) {
        // Snapped to the device's own pixels: a half pixel would soften every stem.
        const x = Math.round((p.box.x - p.size[0] / 2) * dpr) / dpr, y = Math.round((p.box.y - p.size[1]) * dpr) / dpr;
        if (p.x !== x || p.y !== y) p.el.style.transform = `translate(${p.x = x}px,${p.y = y}px)`;
      }
      if (p.on !== on) { p.on = on; p.el.style.opacity = on ? 1 : 0; }
    }
  }
}
