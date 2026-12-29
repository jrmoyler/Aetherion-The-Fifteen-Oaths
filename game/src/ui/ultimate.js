// The Oath Ultimate on the HUD: a charge ring that fills as you fight, a key and a tap target, the
// name card when one is fired, and the school voices. Loaded after the title (ui/index.js imports it lazily).
import './ultimate.css';
import { ULTIMATE_BY_ID, ULT_CHARGE_MAX, ULT_UNLOCK_LEVEL } from '@shared/ultimates.js';
import { SCHOOLS, ELEMENT_LABEL, elementOf, schoolOf } from '@shared/ability-elements.js';
import { ABILITIES_BY_OATH, hotbarFor } from '@shared/abilities.js';
import { abilityIcon, kilnIcon } from './painted-icons.js';
import { createUltimateAudio, PEAK_STAGES } from '../audio/ultimates.js';
import { createIdentityMeter } from './identityMeter.js';
import { firstKey } from './connect/keybinds.js';
import { gameplayInputAllowed } from '../combat/input-actions.js';
import { Vector3 } from 'three';

const fwd = new Vector3();
const REFUSED = { reach: 'Nobody is close enough. Your charge is kept.', target: 'It needs an enemy in reach. Pick a target first.', charge: 'Not charged yet. Fighting fills it.', stunned: 'Not while you are stunned.', casting: 'Finish the cast in hand first.', mounted: 'Dismount first.', locked: `Unlocks at level ${ULT_UNLOCK_LEVEL}, or with your first rift.` };
const AGAIN = { beat: 'Strike on the beat', close: 'Close it', recall: 'Recall', release: 'Release' };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dot = '<i class="ae-el__dot" aria-hidden="true"></i>';
/** Painted art for the ultimate: a cast of the same school from its Oath's sheet that no starting hotbar shows. */
function painting(def, cls) {
  const custom = kilnIcon(def.id);
  if (custom) return custom;
  const kit = new Set(['ninja', 'sorcerer'].flatMap((c) => hotbarFor(def.oath, c).map((a) => a.id))), own = (ABILITIES_BY_OATH[def.oath] ?? []).filter((a) => a.kind !== 'mechanic' && a.kind !== 'foundry' && !kit.has(a.id));
  const pool = own.filter((a) => a.school === def.school), from = pool.length ? pool : own;
  return abilityIcon(from[cls === 'sorcerer' ? 0 : from.length - 1], cls);
}

/** Badge markup for anything with element/school fields (hotbar views, catalogue entries, ultimates). */
export function elementBadge(a, caster) {
  const school = schoolOf(a, caster), el = elementOf(a, caster); if (!school || !SCHOOLS[school]) return '';
  const s = SCHOOLS[school], label = s.primary || !el ? s.label : `${s.label} · ${ELEMENT_LABEL[el]}`;
  const icon = kilnIcon('school/' + school);
  return `<span class="ae-el" style="--el:${s.color}" title="${esc(label)}">${icon ? `<span class="ae-kiln-school" aria-hidden="true">${icon}</span>` : dot}${esc(label)}</span>`;
}

export function mount(ui, ctx) {
  const root = document.getElementById('ui') || document.body;
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'ae-ult ae-int'; btn.hidden = true;
  btn.innerHTML = '<span class="ae-ult__ring"></span><span class="ae-ult__glyph"></span><span class="ae-ult__key">U</span><span class="ae-ult__label"></span>';
  const card = document.createElement('div'); card.className = 'ae-ultcard'; card.hidden = true; card.setAttribute('role', 'status'); card.setAttribute('aria-live', 'polite');
  root.append(btn, card);
  ui.gamepad?.injectSlot?.(btn, 'ult');
  const recall = document.createElement('span');
  recall.className = 'ae-ult__recall';
  recall.setAttribute('aria-hidden', 'true');
  recall.innerHTML = kilnIcon('command/recall');
  recall.hidden = true;
  btn.append(recall);
  const vow = createIdentityMeter(ctx); root.querySelector('.ae-actionbar')?.prepend(vow.el);
  const el = { glyph: btn.querySelector('.ae-ult__glyph'), label: btn.querySelector('.ae-ult__label') };
  const voices = createUltimateAudio(ui.audio);
  const selfId = () => ctx.net?.selfId ?? null;
  let you = null, def = null, steer = 0, cardTimer = 0, wasReady = false;

  ui.elementBadge = (v) => elementBadge(v, { element: ui.gs?.oath?.()?.element });
  // the hotbar tooltip gains the badge without touching its builder (kept out of the title bundle)
  const tipOf = ui.showAbilityTip;
  if (tipOf) ui.showAbilityTip = (v, target) => { tipOf(v, target); try { root.querySelector('.ae-tooltip:not([hidden]) .n')?.insertAdjacentHTML('beforeend', ui.elementBadge(v)); } catch { /* the plain tooltip stands */ } };

  /** Aim for the ultimate, the way casts aim: at the target when there is one, else along the camera. */
  function aimFor(d) {
    const p = ctx.actors?.player, pos = p?.position; if (!pos || p.alive === false || !gameplayInputAllowed(ctx.input)) return null;
    const tid = ctx.combat?.target ?? null, t = tid != null ? ctx.actors?.get?.(tid) : null, tp = t && t.alive !== false ? t.position : null;
    let dx, dz;
    if (tp) { dx = tp.x - pos.x; dz = tp.z - pos.z; } else { const cam = ctx.actors?.camera ?? ctx.camera; let f = null; try { f = cam?.getWorldDirection?.(fwd); } catch { f = null; } if (f) { dx = f.x; dz = f.z; } else { const ry = p.root?.rotation?.y ?? 0; dx = Math.sin(ry); dz = Math.cos(ry); } }
    const len = Math.hypot(dx, dz) || 1, ux = dx / len, uz = dz / len, range = d.range || 0;
    const reach = d.shape === 'self' ? 0 : tp ? Math.min(len, range) : d.shape === 'zone' ? Math.min(range, 9) : range;
    const r = (v, n = 2) => +v.toFixed(n);
    return { target: tp ? tid : undefined, dir: { x: r(ux, 3), z: r(uz, 3) }, aim: { x: r(pos.x + ux * reach), y: r(pos.y), z: r(pos.z + uz * reach) } };
  }
  /** Fire, press again, or (steer) update the aim of a running ultimate. */
  function send(steer) { const a = def && aimFor(def); if (!a) return false; try { ctx.net?.send?.(steer ? { t: 'ult', op: 'steer', aim: a.aim } : { t: 'ult', target: a.target, dir: a.dir, aim: a.aim }); } catch (err) { console.warn('[ultimate] send', err); return false; } return true; }

  const keyCap = btn.querySelector('.ae-ult__key');
  function render() {
    keyCap.textContent = ui.controls?.name('ult') ?? firstKey(ctx.input?.BINDINGS, 'ult') ?? 'U';
    const u = you; def = u ? ULTIMATE_BY_ID[u.id] : null; btn.hidden = !def || !u.unlocked; if (!def) return;   // nothing to press, nothing to show
    const s = SCHOOLS[def.school], p = u.unlocked ? Math.max(0, Math.min(1, u.charge / (u.max || ULT_CHARGE_MAX))) : 0, ready = u.unlocked && p >= 1 && !u.active;
    btn.style.setProperty('--el', s.color); btn.style.setProperty('--p', `${(p * 360).toFixed(1)}deg`);
    btn.classList.toggle('is-ready', ready); btn.classList.toggle('is-active', !!u.active); btn.classList.toggle('is-locked', !u.unlocked);
    if (el.glyph.dataset.id !== u.id) { el.glyph.dataset.id = u.id; el.glyph.innerHTML = painting(def, ui.gs?.character?.cls); }
    recall.hidden = !(u.active && def.input === 'recall');
    el.label.textContent = !u.unlocked ? `Level ${ULT_UNLOCK_LEVEL}` : u.active ? (AGAIN[def.input] ?? def.name) : ready ? def.name : `${Math.floor(p * 100)}%`;
    btn.setAttribute('aria-label', !u.unlocked ? `Oath Ultimate, unlocks at level ${ULT_UNLOCK_LEVEL} or your first rift` : !recall.hidden ? `${def.name}, Recall` : `${def.name}, ${ready ? 'ready' : `${Math.floor(p * 100)} percent charged`}. `);
    btn.title = `${def.name} (${s.label}). ${def.tagline}\n${def.hook}`;
    if (ready && !wasReady) voices.play(def, 'ready'); wasReady = ready;
  }
  const note = (title, line) => { card.classList.remove('is-other'); card.innerHTML = `<div class="ae-ultcard__name">${esc(title)}</div><div class="ae-ultcard__line">${esc(line)}</div>`; card.hidden = false; clearTimeout(cardTimer); cardTimer = setTimeout(() => { card.hidden = true; }, 2000); };
  function show(d, who) {
    const s = SCHOOLS[d.school]; card.style.setProperty('--el', s.color); card.classList.toggle('is-other', !!who);
    card.innerHTML = who ? `<div class="ae-ultcard__who">${esc(who)}</div><div class="ae-ultcard__name">${esc(d.name)}</div>` : `<div class="ae-ultcard__name">${esc(d.name)}</div><div class="ae-ultcard__line">${esc(d.tagline)}</div>${elementBadge(d)}`;
    card.hidden = false; card.classList.remove('is-in'); void card.offsetWidth; card.classList.add('is-in'); clearTimeout(cardTimer); cardTimer = setTimeout(() => { card.hidden = true; }, who ? 1400 : 2200);
  }
  const fire = () => { if (!def || !you?.unlocked) return; if (!you.active && you.charge < (you.max || ULT_CHARGE_MAX)) { btn.classList.remove('is-denied'); void btn.offsetWidth; btn.classList.add('is-denied'); return; } send(false); };
  btn.addEventListener('click', (e) => { e.preventDefault(); fire(); btn.blur(); });
  const offs = [
    ...['input:device', 'input:pad', 'input:bindings'].map((on) => ctx.bus.on(on, () => render())),
    ctx.bus.on('input:action', (a) => { if (a === 'ult' && !ui.anyWindow?.()) fire(); }),   // key, pad chord: core/input.js owns the binding
    ctx.bus.on('net:you', (p) => { const y = p?.you ?? p; if (y?.ult) { you = y.ult; render(); } }),
    ctx.bus.on('net:ev', (p) => {
      const e = p?.e ?? p; if (e?.type !== 'ult') return; const d = ULTIMATE_BY_ID[e.id ?? you?.id]; if (!d) return; const mine = e.src == null || e.src === selfId();
      if (e.op === 'start') { show(d, mine ? null : (ui.gs?.actor?.(e.src)?.name || 'An ally')); voices.play(d, 'windup', { self: mine }); }
      else if (e.op === 'stage') voices.play(d, PEAK_STAGES.has(e.stage) ? 'peak' : 'stage', { self: mine });
      else if (e.op === 'end') { voices.play(d, 'end', { self: mine }); if (mine && e.cancelled) note('Interrupted', 'Part of the charge is returned.'); else if (mine && e.missed) note(d.name, 'It found nobody. Half the charge is returned.'); }
      else if (e.op === 'fail' && mine && REFUSED[e.reason]) note(d.name, e.reach ? `Nobody within ${e.reach} m. Your charge is kept.` : REFUSED[e.reason]);
    }),
    // a steered ultimate follows the reticle: ten aim updates a second while it runs
    ctx.addUpdate?.((dt) => { if (!you?.active || (def?.input !== 'steer' && def?.mech !== 'rail')) return; steer += dt; if (steer >= 0.1) { steer = 0; send(true); } }, 60),
  ];
  // test worlds: ?ult=1 fills the meter on arrival (the offline simulation answers /ult; a server ignores it)
  // Asked again until it is charged once: the realm may still be waking when the HUD mounts.
  if (ctx.params?.get?.('ult') === '1') { let tries = 0; const ask = setInterval(() => { if (you?.charge >= (you?.max || ULT_CHARGE_MAX) || ++tries > 60) return clearInterval(ask); try { ctx.net?.send?.({ t: 'chat', text: '/ult', channel: 'say' }); } catch { /* offline stub */ } }, 3000); }
  if (ctx.net?.you?.ult) { you = ctx.net.you.ult; render(); }
  // the shows themselves: the director and one recipe module per Oath, fetched here so the title bundle carries none of it
  let stage = null; import('../three/ultimates/index.js').then((m) => { stage = m.initUltimates(ctx); ctx.ultimates = stage; if (you?.id) stage.director.preload(you.id); }).catch((err) => console.warn('[ultimates] shows unavailable', err));
  return { fire, send, get state() { return you; }, dispose() { for (const off of offs) off?.(); vow.dispose(); stage?.dispose(); btn.remove(); card.remove(); } };
}
