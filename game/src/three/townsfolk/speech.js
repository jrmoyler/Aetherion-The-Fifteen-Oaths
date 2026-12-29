// A few words over a passer-by's head. Page text like the name plates, two at a time, never over a scene or a fight's HUD.
import { Vector3 } from 'three';
const CSS = `#town-talk{position:fixed;inset:0;z-index:5;overflow:hidden;pointer-events:none}
#town-talk p{position:absolute;left:0;top:0;margin:0;max-width:15em;padding:5px 10px 6px;border-radius:9px 9px 9px 2px;background:rgba(12,14,20,.8);color:#f3ead6;
font:500 14px/18px var(--sans,"Inter",system-ui,sans-serif);opacity:0;transition:opacity .2s linear}`;
const at = new Vector3(), LIFE = 2.8;

export function makeSpeech(ctx) {
  if (typeof document === 'undefined' || !document.body) return { say() {}, update() {}, dispose() {} };
  const layer = document.createElement('div'), style = document.createElement('style'); layer.id = 'town-talk'; layer.setAttribute('aria-hidden', 'true'); style.textContent = CSS; layer.append(style);
  const slots = [0, 1].map(() => { const el = document.createElement('p'); layer.append(el); return { el, who: null, left: 0 }; }); document.body.append(layer);
  // Words behind a panel are noise: look now and then where the quest card, the tip and the map stand.
  let cards = [], look = 0;
  return {
    say(who, words) { if (slots.some((s) => s.who === who && s.left > 0)) return false; const slot = slots.find((s) => s.left <= 0); if (!slot) return false; slot.who = who; slot.left = LIFE; slot.el.textContent = words; slot.size = null; return true; },
    update(dt) {
      if ((look -= dt) <= 0 && slots.some((s) => s.left > 0)) { look = .5; cards = [...document.querySelectorAll('.ae-story-objective, .ae-notes, .ae-minimap')].filter((el) => el.offsetHeight).map((el) => el.getBoundingClientRect()); }
      for (const s of slots) {
        if (s.left <= 0) { if (s.who) { s.who = null; s.el.style.opacity = 0; } continue; }
        s.left -= dt; at.set(s.who.x, s.who.y + 2.12 * s.who.scale, s.who.z); const near = s.who.distance < 22; at.project(ctx.camera);
        const on = near && !s.who.hidden && at.z < 1 && Math.abs(at.x) < .92 && Math.abs(at.y) < .9 && !ctx.cinematicActive && s.left > .2;
        if (!on) { s.el.style.opacity = 0; continue; }
        s.size ??= [s.el.offsetWidth, s.el.offsetHeight];
        const x = Math.max(8, Math.min(innerWidth - s.size[0] - 8, Math.round((at.x + 1) / 2 * innerWidth - s.size[0] * .3))); let y = Math.round((1 - at.y) / 2 * innerHeight - s.size[1]);
        const over = (c) => x < c.right && x + s.size[0] > c.left && y < c.bottom && y + s.size[1] > c.top;
        for (const c of cards) if (over(c) && c.bottom - y < 60) y = Math.round(c.bottom + 6); // half behind a panel: step out from under it
        s.el.style.opacity = cards.some(over) ? 0 : 1;
        s.el.style.transform = `translate(${x}px,${y}px)`;
      }
    },
    dispose() { layer.remove(); },
  };
}
