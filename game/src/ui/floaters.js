// Floating combat text from `combat:floater` {x,y,z,text,kind,element,taken,own,dot,amount,mhp,combo}.
// Projected world->screen each frame so numbers stay pinned to the world as the camera moves.
// Numbers snap in with an overshoot, arc away from the body, are coloured by element / crit / heal /
// damage taken, and fan into lanes when several land on one body at once. Styling maths lives in
// combat/juice-logic.js (unit tested).
import { Vector3 } from 'three';
import { h } from './dom.js';
import { floaterStyle, popScale, arcOffset } from '../combat/juice-logic.js';

const MAX = 48;
const STACK_WINDOW = 0.45; // seconds
const LANES = [0, -38, 38, -70, 70];
// Other people's fights: numbers shrink with distance and vanish past this range, so a brawl 60 m away
// does not print over the HUD.
const FAR_FADE = 22, FAR_HIDE = 48;
// Kill / crit callouts and the big-hit glow. Injected here so the floater look ships with this module.
const CSS = `
.ae-float.crit{font-weight:900;letter-spacing:-.01em;-webkit-text-stroke:.8px rgba(40,10,0,.75);
  text-shadow:0 0 2px #000,0 2px 3px #000,0 0 14px rgba(255,150,40,.55)}
.ae-float.crit::after{content:'!';margin-left:1px}
.ae-float.kill{font:900 italic 30px var(--serif,Georgia,serif);letter-spacing:.16em;color:#fff2d0;
  text-shadow:0 0 2px #000,0 2px 4px #000,0 0 18px rgba(255,90,40,.75);-webkit-text-stroke:.6px rgba(60,0,0,.8)}
.ae-float.big{text-shadow:0 0 2px #000,0 2px 3px #000,0 0 12px currentColor}
.ae-float.dot{font-weight:600;opacity:.9}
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

  function spawn(f) {
    if (!f || !Number.isFinite(f.x)) return;
    if (live.length >= MAX) { const old = live.shift(); old.el.style.display = 'none'; pool.push(old.el); }
    const el = acquire();
    const style = floaterStyle(f);
    const kind = style.kind;
    const big = (kind === 'damage' || kind === 'crit') && f.mhp > 0 && (f.amount ?? 0) / f.mhp >= 0.2;
    el.className = `ae-float ${kind}${f.taken ? ' taken' : ''}${big ? ' big' : ''}${f.dot ? ' dot' : ''}`;
    el.textContent = f.text ?? '';
    el.style.color = style.color;
    // Numbers landing on the same body within a moment fan out into lanes instead of piling on one spot.
    let stacked = 0;
    for (const o of live) if (o.t < STACK_WINDOW && Math.abs(o.x - f.x) < 1.6 && Math.abs(o.z - f.z) < 1.6 && Math.abs(o.y - ((f.y ?? 0) + 0.2)) < 1.4) stacked++;
    const lane = LANES[stacked % LANES.length];
    side = -side;
    live.push({
      el, x: f.x, y: (f.y ?? 0) + 0.2, z: f.z, t: 0, own: !!f.taken || !!f.own,
      life: style.life, scale: style.scale, pop: style.pop, arc: style.arc, side: lane === 0 ? side : Math.sign(lane),
      dx: lane + (Math.random() - 0.5) * 8, rise: style.rise + Math.min(3, Math.floor(stacked / LANES.length)) * 22,
      // later stacked numbers sit on top of older ones
      z0: 10 + (kind === 'kill' ? 40 : kind === 'crit' ? 20 : 0) + live.length,
    });
    el.style.zIndex = String(live[live.length - 1].z0);
  }

  function update(dt) {
    if (!live.length) return;
    const cam = ctx.camera;
    const canvas = ctx.canvas;
    if (!cam || !canvas) return;
    const w = canvas.clientWidth, hh = canvas.clientHeight;
    for (let i = live.length - 1; i >= 0; i--) {
      const f = live[i];
      f.t += dt;
      const k = f.t / f.life;
      if (k >= 1) { f.el.style.display = 'none'; pool.push(f.el); live.splice(i, 1); continue; }
      world.set(f.x, f.y, f.z);
      out.copy(world).project(cam);
      if (out.z < -1 || out.z > 1) { f.el.style.opacity = '0'; continue; }
      const ease = 1 - (1 - k) ** 3;
      const arc = arcOffset(k, f.rise, f.arc, f.side);
      const sx = (out.x + 1) * 0.5 * w + f.dx * ease + arc.x;
      const sy = (1 - out.y) * 0.5 * hh + arc.y - 20;
      const pop = popScale(k, f.pop) * f.scale;
      const dist = cam.position.distanceTo(world);
      const far = f.own ? 1 : Math.max(0, Math.min(1, (FAR_HIDE - dist) / (FAR_HIDE - FAR_FADE)));
      if (far <= 0) { f.el.style.opacity = '0'; continue; }
      const op = (k < 0.72 ? 1 : 1 - (k - 0.72) / 0.28) * far;
      f.el.style.opacity = op.toFixed(3);
      f.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%) scale(${(pop * (0.62 + 0.38 * far)).toFixed(3)})`;
    }
  }

  return { el: layer, spawn, update };
}
