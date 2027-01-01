// Floating combat text from `combat:floater` {id,x,y,z,text,kind,element,taken,own,dot,amount,mhp,combo}.
// Projected world->screen each frame so numbers stay pinned to the world as the camera moves.
// A number pops, drifts up and is gone in 0.6 s. Blows that land on one body within 0.2 s are counted in one number that
// grows (floaterRules.js). Three things never look alike, in any palette: what you deal is bare figures over the enemy, a
// critical is large, red and ends in '!', and what you take is a minus on a dark torn tag beside your own hero.
// Styling maths lives in combat/juice-logic.js (unit tested).
import { Vector3 } from 'three';
import { h, prefersReducedMotion } from './dom.js';
import { floaterStyle, popScale, arcOffset } from '../combat/juice-logic.js';
import { MAX_FLOATERS, MAX_FLOATERS_SMALL, evict, floaterText, growth, mergeInto, sumOf } from './floaterRules.js';

const STACK_WINDOW = 0.45; // seconds
const LANES = [0, -38, 38, -70, 70];
// Other people's fights: numbers shrink with distance and vanish past this range, so a brawl 60 m away
// does not print over the HUD.
const FAR_FADE = 22, FAR_HIDE = 48;
const STILL = { x: 0, y: -18 }; // reduced motion: no drift, the number stands a little above the body
// Kill / crit callouts and the big-hit glow. Injected here so the floater look ships with this module.
const CSS = `
.ae-float.crit{font-weight:900;letter-spacing:-.01em;-webkit-text-stroke:.8px rgba(30,0,0,.85);
  text-shadow:0 0 2px #000,0 2px 3px #000,0 0 10px rgba(90,0,0,.8)}
.ae-float.crit::after{content:'!';margin-left:1px}
.ae-float.kill{font:900 italic 30px var(--serif,Georgia,serif);letter-spacing:.16em;color:#fff2d0;
  text-shadow:0 0 2px #000,0 2px 4px #000,0 0 18px rgba(255,90,40,.75);-webkit-text-stroke:.6px rgba(60,0,0,.8)}
.ae-float.big{text-shadow:0 0 2px #000,0 2px 3px #000,0 0 12px currentColor}
.ae-float.dot{font-weight:600;opacity:.9}
.ae-float.taken:not(.heal,.miss,.status){font-weight:800;padding:0 9px 1px 7px;background:#241413e8;text-shadow:none;-webkit-text-stroke:0;
  clip-path:polygon(0 12%,6px 0,100% 0,calc(100% - 4px) 30%,100% 55%,calc(100% - 5px) 78%,100% 100%,6px 100%,0 88%)}
.ae-float.taken.crit:not(.heal){box-shadow:inset 4px 0 #ff4b36;padding-left:11px}
`;
function injectCss() {
  if (typeof document === 'undefined' || document.getElementById('ae-float-juice')) return;
  const s = document.createElement('style'); s.id = 'ae-float-juice'; s.textContent = CSS; document.head.append(s);
}

export function createFloaters(ui) {
  const { ctx } = ui;
  injectCss();
  const layer = h('div', { class: 'ae-floaters', 'aria-hidden': 'true' });
  const pool = [];
  const live = [];
  const world = new Vector3();
  const out = new Vector3();
  let side = 1;

  function acquire() {
    let n = pool.pop();
    if (!n) { n = h('div', { class: 'ae-float' }); layer.append(n); }
    n.style.display = '';
    return n;
  }

  function dress(o) {
    const { f, el } = o, style = floaterStyle(f), kind = style.kind;
    const big = (kind === 'damage' || kind === 'crit') && f.mhp > 0 && (f.amount ?? 0) / f.mhp >= 0.2;
    el.className = `ae-float ${kind}${f.taken ? ' taken' : ''}${big ? ' big' : ''}${f.dot ? ' dot' : ''}`;
    el.textContent = floaterText(f);
    el.style.color = style.color;
    o.life = style.life; o.scale = style.scale * growth(f.hits); o.pop = style.pop; o.arc = style.arc; o.rise = style.rise;
    return style;
  }

  function drop(i) { const o = live[i]; o.el.style.display = 'none'; pool.push(o.el); live.splice(i, 1); }

  function spawn(f) {
    if (!f || !Number.isFinite(f.x)) return;
    const same = mergeInto(live, f);
    if (same) { // it pops again with the new sum and lives on from this blow
      same.f = sumOf(same.f, f); same.t = 0; same.x = f.x; same.y = (f.y ?? 0) + 0.2; same.z = f.z;
      dress(same);
      return;
    }
    if (live.length >= (ui.touchMode ? MAX_FLOATERS_SMALL : MAX_FLOATERS)) drop(evict(live));
    const o = { el: acquire(), f, x: f.x, y: (f.y ?? 0) + 0.2, z: f.z, t: 0, age: 0, own: !!f.taken || !!f.own };
    const { kind } = dress(o);
    // Numbers landing on the same body within a moment fan out into lanes instead of piling on one spot.
    let stacked = 0;
    for (const p of live) if (p.t < STACK_WINDOW && Math.abs(p.x - o.x) < 1.6 && Math.abs(p.z - o.z) < 1.6 && Math.abs(p.y - o.y) < 1.4) stacked++;
    const lane = LANES[stacked % LANES.length];
    side = -side;
    o.side = lane === 0 ? side : Math.sign(lane);
    o.dx = lane + (Math.random() - 0.5) * 8; o.up = 20 + Math.min(3, Math.floor(stacked / LANES.length)) * 22;
    if (f.taken && (kind === 'damage' || kind === 'crit')) { o.side = -1; o.dx = -74 - Math.abs(lane) * 0.4; o.up = -14 - Math.min(stacked, 3) * 28; } // beside the hero, below the blows they deal
    live.push(o);
    // later stacked numbers sit on top of older ones
    o.el.style.zIndex = String(10 + (kind === 'kill' ? 40 : kind === 'crit' ? 20 : 0) + live.length);
  }

  function update(dt) {
    if (!live.length) return;
    const cam = ctx.camera;
    const canvas = ctx.canvas;
    if (!cam || !canvas) return;
    const w = canvas.clientWidth, hh = canvas.clientHeight, still = prefersReducedMotion();
    for (let i = live.length - 1; i >= 0; i--) {
      const f = live[i];
      f.t += dt; f.age += dt;
      const k = f.t / f.life;
      if (k >= 1) { drop(i); continue; }
      world.set(f.x, f.y, f.z);
      out.copy(world).project(cam);
      if (out.z < -1 || out.z > 1) { f.el.style.opacity = '0'; continue; }
      const ease = 1 - (1 - k) ** 3;
      const arc = still ? STILL : arcOffset(k, f.rise, f.arc, f.side);
      let sx = (out.x + 1) * 0.5 * w + f.dx * (f.f.taken ? 1 : ease) + arc.x;
      if (f.f.taken) sx = Math.max(52, Math.min(w - 52, sx)); // what hurts you is never cut off by the edge
      const sy = (1 - out.y) * 0.5 * hh + arc.y - f.up;
      const pop = (still ? 1 : popScale(k, f.pop)) * f.scale;
      const dist = cam.position.distanceTo(world);
      const far = f.own ? 1 : Math.max(0, Math.min(1, (FAR_HIDE - dist) / (FAR_HIDE - FAR_FADE)));
      if (far <= 0) { f.el.style.opacity = '0'; continue; }
      const op = (k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4) * far;
      f.el.style.opacity = op.toFixed(3);
      f.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%) scale(${(pop * (0.62 + 0.38 * far)).toFixed(3)})`;
    }
  }

  return { el: layer, spawn, update };
}
