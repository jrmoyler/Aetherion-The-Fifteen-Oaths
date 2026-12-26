// The Oath Ultimate on the HUD: a charge ring that fills as you fight, a key and a tap target, the
// name card when one is fired, and the school voices. Loaded after the title (ui/index.js imports it lazily).
import './ultimate.css';
import { ULTIMATE_BY_ID, ULT_CHARGE_MAX, ULT_UNLOCK_LEVEL } from '@shared/ultimates.js';
import { SCHOOLS, ELEMENT_LABEL, elementOf, schoolOf } from '@shared/ability-elements.js';
import { createUltimateAudio, PEAK_STAGES } from '../audio/ultimates.js';

export const ULT_KEY = 'KeyU';
const AGAIN = { beat: 'Strike on the beat', close: 'Close it', recall: 'Recall', release: 'Release' };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const glyph = (school, size = 14) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="${SCHOOLS[school]?.glyph ?? ''}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/** Badge markup for anything with element/school fields (hotbar views, catalogue entries, ultimates). */
export function elementBadge(a, caster) {
  const school = schoolOf(a, caster), el = elementOf(a, caster); if (!school || !SCHOOLS[school]) return '';
  const s = SCHOOLS[school], label = s.primary || !el ? s.label : `${s.label} · ${ELEMENT_LABEL[el]}`;
  return `<span class="ae-el" style="--el:${s.color}" title="${esc(label)}">${glyph(school, 12)}${esc(label)}</span>`;
}

export function mount(ui, ctx) {
  const root = document.getElementById('ui') || document.body;
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'ae-ult ae-int'; btn.hidden = true;
  btn.innerHTML = '<span class="ae-ult__ring"></span><span class="ae-ult__glyph"></span><span class="ae-ult__key">U</span><span class="ae-ult__label"></span>';
  const card = document.createElement('div'); card.className = 'ae-ultcard'; card.hidden = true; card.setAttribute('role', 'status'); card.setAttribute('aria-live', 'polite');
  root.append(btn, card);
  const el = { glyph: btn.querySelector('.ae-ult__glyph'), label: btn.querySelector('.ae-ult__label') };
  const voices = createUltimateAudio(ui.audio);
  const selfId = () => ctx.net?.selfId ?? null;
  let you = null, def = null, steer = 0, cardTimer = 0, wasReady = false;

  ui.elementBadge = (v) => elementBadge(v, { element: ui.gs?.oath?.()?.element });

  function render() {
    const u = you; def = u ? ULTIMATE_BY_ID[u.id] : null; btn.hidden = !def; if (!def) return;
    const s = SCHOOLS[def.school], p = u.unlocked ? Math.max(0, Math.min(1, u.charge / (u.max || ULT_CHARGE_MAX))) : 0, ready = u.unlocked && p >= 1 && !u.active;
    btn.style.setProperty('--el', s.color); btn.style.setProperty('--p', `${(p * 360).toFixed(1)}deg`);
    btn.classList.toggle('is-ready', ready); btn.classList.toggle('is-active', !!u.active); btn.classList.toggle('is-locked', !u.unlocked);
    if (!el.glyph.dataset.s || el.glyph.dataset.s !== def.school) { el.glyph.dataset.s = def.school; el.glyph.innerHTML = glyph(def.school, 26); }
    el.label.textContent = !u.unlocked ? `Level ${ULT_UNLOCK_LEVEL}` : u.active ? (AGAIN[def.input] ?? def.name) : ready ? def.name : `${Math.floor(p * 100)}%`;
    btn.setAttribute('aria-label', !u.unlocked ? `Oath Ultimate, unlocks at level ${ULT_UNLOCK_LEVEL} or your first rift` : `${def.name}, ${ready ? 'ready' : `${Math.floor(p * 100)} percent charged`}. Key U.`);
    btn.title = `${def.name} (${s.label}). ${def.tagline}\n${def.hook}`;
    if (ready && !wasReady) voices.play(def, 'ready'); wasReady = ready;
  }
  function show(d, who) {
    const s = SCHOOLS[d.school]; card.style.setProperty('--el', s.color); card.classList.toggle('is-other', !!who);
    card.innerHTML = who ? `<div class="ae-ultcard__who">${esc(who)}</div><div class="ae-ultcard__name">${esc(d.name)}</div>` : `<div class="ae-ultcard__name">${esc(d.name)}</div><div class="ae-ultcard__line">${esc(d.tagline)}</div>${elementBadge(d)}`;
    card.hidden = false; card.classList.remove('is-in'); void card.offsetWidth; card.classList.add('is-in'); clearTimeout(cardTimer); cardTimer = setTimeout(() => { card.hidden = true; }, who ? 1400 : 2200);
  }
  const fire = () => { if (!def || !you?.unlocked) return; if (!you.active && you.charge < (you.max || ULT_CHARGE_MAX)) { btn.classList.remove('is-denied'); void btn.offsetWidth; btn.classList.add('is-denied'); return; } ctx.combat?.ult?.(false); };
  btn.addEventListener('click', (e) => { e.preventDefault(); fire(); btn.blur(); });
  const key = (e) => { if (e.code !== ULT_KEY || e.repeat || e.ctrlKey || e.metaKey || e.altKey || ui.keyCapture) return; const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return; fire(); };
  addEventListener('keydown', key);
  const offs = [
    ctx.bus.on('net:you', (p) => { const y = p?.you ?? p; if (y?.ult) { you = y.ult; render(); } }),
    ctx.bus.on('net:ev', (p) => {
      const e = p?.e ?? p; if (e?.type !== 'ult') return; const d = ULTIMATE_BY_ID[e.id ?? you?.id]; if (!d) return; const mine = e.src == null || e.src === selfId();
      if (e.op === 'start') { show(d, mine ? null : (ui.gs?.actor?.(e.src)?.name || 'An ally')); voices.play(d, 'windup', { self: mine }); }
      else if (e.op === 'stage') voices.play(d, PEAK_STAGES.has(e.stage) ? 'peak' : 'stage', { self: mine });
      else if (e.op === 'end') voices.play(d, 'end', { self: mine });
      else if (e.op === 'fail' && mine) { card.innerHTML = `<div class="ae-ultcard__name">Interrupted</div><div class="ae-ultcard__line">Half the charge is returned.</div>`; card.hidden = false; clearTimeout(cardTimer); cardTimer = setTimeout(() => { card.hidden = true; }, 1600); }
    }),
    // a steered ultimate follows the reticle: ten aim updates a second while it runs
    ctx.addUpdate?.((dt) => { if (!you?.active || def?.input !== 'steer') return; steer += dt; if (steer >= 0.1) { steer = 0; ctx.combat?.ult?.(true); } }, 60),
  ];
  // test worlds: ?ult=1 fills the meter on arrival (the offline simulation answers /ult; a server ignores it)
  if (ctx.params?.get?.('ult') === '1') setTimeout(() => { try { ctx.net?.send?.({ t: 'chat', text: '/ult', channel: 'say' }); } catch { /* offline stub */ } }, 2500);
  if (ctx.net?.you?.ult) { you = ctx.net.you.ult; render(); }
  return { fire, get state() { return you; }, dispose() { removeEventListener('keydown', key); for (const off of offs) off?.(); btn.remove(); card.remove(); } };
}
