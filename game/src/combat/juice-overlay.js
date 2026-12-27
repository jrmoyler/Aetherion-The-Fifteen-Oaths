// Screen-space combat feedback owned by combat: red edge flash on damage taken, low-HP heartbeat
// vignette, and the streak counter. One fixed DOM layer, CSS injected from here, no per-frame layout:
// only opacity / transform are written each frame.
import { comboTier, lowHpPulse } from './juice-logic.js';

const CSS = `
.jx-layer{position:fixed;inset:0;pointer-events:none;z-index:14;overflow:hidden;contain:strict}
.jx-edge,.jx-low{position:absolute;inset:0;opacity:0;will-change:opacity}
.jx-edge{background:radial-gradient(ellipse at center,rgba(0,0,0,0) 52%,rgba(150,10,6,.55) 82%,rgba(190,16,8,.9) 100%)}
.jx-low{background:radial-gradient(ellipse at center,rgba(0,0,0,0) 46%,rgba(70,0,0,.45) 78%,rgba(120,0,0,.85) 100%)}
.jx-combo{position:absolute;right:clamp(272px,22vw,340px);top:40%;text-align:right;opacity:0;transform-origin:100% 50%;will-change:transform,opacity;
  font:800 italic 44px/1 var(--sans,system-ui,sans-serif);color:#f2e6c8;letter-spacing:.02em;
  text-shadow:0 0 2px #000,0 2px 4px #000,0 0 16px rgba(0,0,0,.6);-webkit-text-stroke:.6px rgba(0,0,0,.55)}
.jx-combo b{font-weight:900}
.jx-combo small{display:block;font:700 15px/1.3 var(--serif,Georgia,serif);font-style:normal;font-variant:small-caps;letter-spacing:.22em;opacity:.9}
.jx-combo i{display:block;height:3px;margin:6px 0 0 auto;width:120px;background:currentColor;transform-origin:100% 50%;border-radius:2px;opacity:.85}
@media (max-width:720px){.jx-combo{font-size:32px;right:16px;top:36%}.jx-combo i{width:84px}}
`;

export function createJuiceOverlay(ctx, { reduced = () => false } = {}) {
  if (typeof document === 'undefined') return { damage() {}, combo() {}, update() {}, dispose() {} };
  let style = document.getElementById('jx-style');
  if (!style) { style = document.createElement('style'); style.id = 'jx-style'; style.textContent = CSS; document.head.append(style); }
  const layer = document.createElement('div'); layer.className = 'jx-layer'; layer.setAttribute('aria-hidden', 'true');
  const low = document.createElement('div'); low.className = 'jx-low';
  const edge = document.createElement('div'); edge.className = 'jx-edge';
  const combo = document.createElement('div'); combo.className = 'jx-combo';
  const num = document.createElement('b'), label = document.createElement('small'), bar = document.createElement('i');
  combo.append(num, label, bar);
  layer.append(low, edge, combo);
  document.body.append(layer);

  let edgeLevel = 0, beatT = 0, comboCount = 0, comboPop = 0, comboShown = 0, comboLeft = 0, lastTier = -1;
  let lastEdge = '', lastLow = '', lastCombo = '';

  return {
    /** Damage taken: `share` = damage / max HP. */
    damage(share, crit) { edgeLevel = Math.min(1, Math.max(edgeLevel, 0.35 + share * 2.2 + (crit ? 0.2 : 0))); },
    /** Streak changed: count 0 hides it. `left` (0..1) drives the decay bar. */
    combo(count) {
      if (count >= 2 && count > comboCount) {
        comboPop = 1;
        num.textContent = `${count}`; label.textContent = '';
        const tier = comboTier(count);
        if (tier) {
          label.textContent = count >= 5 ? `${tier.name} · hits` : 'hits';
          combo.style.color = tier.color;
          if (tier.index !== lastTier) { comboPop = 1.6; lastTier = tier.index; }
        }
      }
      if (count < 2) lastTier = -1;
      comboCount = count;
    },
    update(dt, { hp, mhp, comboLeft: left = 0 } = {}) {
      comboLeft = left;
      edgeLevel = Math.max(0, edgeLevel - dt * 2.6);
      const e = edgeLevel > 0.002 ? (edgeLevel * edgeLevel).toFixed(3) : '0';
      if (e !== lastEdge) { edge.style.opacity = e; lastEdge = e; }
      // heartbeat: double thump per period (lub-dub)
      const pulse = lowHpPulse(hp, mhp);
      let lo = 0;
      if (pulse.level > 0) {
        beatT = (beatT + dt / pulse.period) % 1;
        const thump = reduced() ? 0.5 : Math.max(Math.exp(-((beatT - 0.06) ** 2) / 0.003), 0.7 * Math.exp(-((beatT - 0.28) ** 2) / 0.004));
        lo = pulse.level * (0.45 + 0.55 * thump);
      } else beatT = 0;
      const l = lo > 0.002 ? lo.toFixed(3) : '0';
      if (l !== lastLow) { low.style.opacity = l; lastLow = l; }
      // streak counter
      const want = comboCount >= 2 ? 1 : 0;
      comboShown += (want - comboShown) * Math.min(1, dt * (want ? 18 : 5));
      comboPop = Math.max(0, comboPop - dt * 6);
      const s = 1 + (reduced() ? 0 : comboPop * 0.35);
      const c = comboShown > 0.01 ? `${comboShown.toFixed(3)}|${s.toFixed(3)}|${comboLeft.toFixed(2)}` : '0';
      if (c !== lastCombo) {
        lastCombo = c;
        combo.style.opacity = comboShown > 0.01 ? comboShown.toFixed(3) : '0';
        combo.style.transform = `scale(${s.toFixed(3)}) rotate(${(reduced() ? 0 : -4 * comboPop).toFixed(2)}deg)`;
        bar.style.transform = `scaleX(${Math.max(0, comboLeft).toFixed(3)})`;
      }
    },
    dispose() { layer.remove(); },
  };
}
