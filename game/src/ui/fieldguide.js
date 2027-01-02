// Prologue coaching advances only on player actions confirmed by the authoritative simulation.
import { h } from './dom.js';
import './onboarding.css';
import { trackedObjective } from './questNavigation.js';

export const GUIDE_KEY = 'aetherion.fieldGuide.v2';
export const GUIDE_STEPS = ['move', 'talk', 'target', 'cast', 'hit'];
export function readGuideProgress(raw) {
  try {
    const value = JSON.parse(raw || '{}');
    return { completed: new Set((Array.isArray(value.completed) ? value.completed : []).filter(id => GUIDE_STEPS.includes(id))), collapsed: value.collapsed === true };
  } catch { return { completed: new Set(), collapsed: false }; }
}

export function createFieldGuide(ui) {
  const { ctx, gs } = ui;
  let saved; try { saved = localStorage.getItem(GUIDE_KEY); } catch { /* private browsing */ }
  const restored = readGuideProgress(saved), completed = restored.completed;
  let device = ctx.input?.device ?? (ui.touchMode ? 'touch' : 'kbm');
  let talkGoal = null;
  const steps = [
    ['move', 'Find your footing', 'I · ARRIVAL', { kbm: 'Move with {forward} {left} {back} {right}. Hold {sprint} to sprint; drag to look around.', touch: 'Move with the left thumbstick. Drag the right side to look around.', gamepad: 'Move with the left stick. Look with the right stick; press {sprint} to sprint.' }],
    ['talk', 'Hear the terms', 'II · THE COVENANT', { kbm: 'Follow the destination below. Within eight metres, press {interact} to speak.', touch: 'Follow the destination below. Tap “Speak” when you reach the citizen.', gamepad: 'Follow the destination below. Press {interact} when you reach the citizen.' }],
    ['target', 'Read your opponent', 'III · THE WILDS', { kbm: 'Approach the marked camp. {target} selects a nearby hostile.', touch: 'Approach the marked camp. Tap the target control to select a hostile.', gamepad: 'Approach the marked camp. {targetNearest} selects the nearest hostile; {target} cycles targets.' }],
    ['cast', 'Invoke your Oath', 'IV · FIRST INVOCATION', { kbm: '{slot0} is your basic attack. {slot1} to {slot4} cast techniques; {slot5} casts your signature technique, {ult} your Oath Ultimate once it is charged. Let the cast finish.', touch: 'Tap an ability and let its cast finish. Mana and cooldowns govern your next action.', gamepad: '{slot0} attacks. {slot1}, {slot2}, {slot3} and {slot4} cast techniques; {slot5} casts your signature technique, {ult} your Oath Ultimate once it is charged. Let the cast finish.' }],
    ['hit', 'Make it count', 'V · FIRST CONTACT', { kbm: 'Close to attack range. Hold {slot0}, or click the world then hold left mouse, to attack. {dodge} dodges.', touch: 'Stay in range and tap your attack. Use Dodge to evade an incoming strike.', gamepad: 'Stay in range and hold {slot0} to attack. {dodge} dodges an incoming strike.' }],
  ];
  const heading = h('button', { type: 'button', class: 'ae-guide__head', 'aria-expanded': 'true' });
  const chapter = h('span', { class: 'ae-onboarding__chapter' });
  const title = h('strong', { class: 'ae-onboarding__title' });
  const hint = h('p');
  const destination = h('p', { class: 'ae-onboarding__destination', hidden: true });
  const progress = h('span', { class: 'ae-guide__progress', 'aria-live': 'polite' });
  const milestones = steps.map(([id,,label]) => h('span', { class: 'ae-onboarding__milestone', 'aria-label': label }, id === 'move' ? 'I' : id === 'talk' ? 'II' : id === 'target' ? 'III' : id === 'cast' ? 'IV' : 'V'));
  const timeline = h('div', { class: 'ae-onboarding__timeline', 'aria-label': 'Prologue chapters' }, ...milestones);
  const dismiss = h('button', { class: 'ae-onboarding__dismiss', type: 'button' }, 'Minimize guidance');
  const reset = h('button', { class: 'ae-guide__reset', type: 'button' }, 'Replay guidance');
  const content = h('div', { class: 'ae-guide__body' }, chapter, title, hint, destination, timeline, progress, dismiss, reset);
  const el = h('aside', { class: 'ae-guide ae-panel ae-onboarding', 'aria-label': 'Prologue guidance', hidden: true }, heading, content);
  content.hidden = restored.collapsed || completed.size === GUIDE_STEPS.length;
  const prompt = h('button', { type: 'button', class: 'ae-interact ae-panel', hidden: true });
  prompt.onclick = () => ctx.input?.press?.('interact');
  function persist() { if (ctx.fieldTrial) return; try { localStorage.setItem(GUIDE_KEY, JSON.stringify({ completed: [...completed], collapsed: content.hidden })); } catch { /* optional persistence */ } }
  function collapse(value) { content.hidden = value; persist(); render(); }
  heading.onclick = () => collapse(!content.hidden);
  dismiss.onclick = () => collapse(true);
  reset.onclick = () => { completed.clear(); start = null; travelled = 0; collapse(false); };
  function render() {
    const step = steps.find(([id]) => !completed.has(id));
    heading.setAttribute('aria-expanded', String(!content.hidden));
    heading.textContent = `${content.hidden ? '+ ' : '− '}Prologue${content.hidden && step ? ' · ' + step[1] : ''}`;
    chapter.textContent = step?.[2] ?? 'PROLOGUE COMPLETE';
    title.textContent = step?.[1] ?? 'The road is open';
    hint.textContent = step ? ui.controls.fill(step[3][device] || step[3].kbm, device) : 'Your actions have opened the journey. Follow your covenant tasks, strengthen your equipment, and return to a shrine when you need to recover.';
    reset.hidden = completed.size < steps.length;
    progress.textContent = `${completed.size} / ${steps.length} chapters learned through play`;
    milestones.forEach((node, i) => { node.setAttribute('data-state', completed.has(steps[i][0]) ? 'complete' : step?.[0] === steps[i][0] ? 'active' : 'pending'); });
  }
  function mark(id) {
    if (!gs.inGame || completed.has(id)) return;
    completed.add(id); persist(); render();
  }
  function updateDestination(position) {
    const quest = trackedObjective(gs.quests);
    const waypoint = quest?.waypoint;
    if (quest?.kind === 'talk' && waypoint) talkGoal = { ...waypoint };
    destination.hidden = !waypoint;
    if (waypoint) {
      const distance = Math.round(Math.hypot(waypoint.x - position.x, waypoint.z - position.z));
      destination.textContent = `${waypoint.label} · ${distance} m${distance <= 8 ? ' · Within reach' : ''}`;
    }
  }
  ctx.bus.on('input:device', (e) => { device = e.device; render(); });
  for (const on of ['input:bindings', 'input:pad']) ctx.bus.on(on, () => render());
  ctx.bus.on('combat:target', (e) => { if (e?.id != null && ctx.combat?.isEnemy?.(e.id)) mark('target'); });
  ctx.bus.on('net:ev', (payload) => {
    const e = payload?.e ?? payload;
    if (!e || !gs.inGame) return;
    if (e.type === 'npc' && gs.isSelf(e.id) && talkGoal) {
      const actor = gs.actor?.(e.npc);
      const atGoal = actor?.position && Math.hypot(actor.position.x - talkGoal.x, actor.position.z - talkGoal.z) < 3;
      if (e.name === talkGoal.label || atGoal) mark('talk');
    }
    // Anticipation effects and channel starts are not successful invocations.
    if (e.type === 'cast' && gs.isSelf(e.src) && e.slot >= 0 && (e.release === true || (e.castTime ?? 0) <= .05)) mark('cast');
    if (e.type === 'hit' && gs.isSelf(e.src) && !gs.isSelf(e.dst) && e.amount > 0) mark('hit');
  });
  let start = null, travelled = 0, elapsed = 0, nearby = null;
  ctx.addUpdate?.((dt) => {
    if (!gs.inGame) return;
    el.hidden = !!ui.anyWindow() || !!gs.you?.campaignComplete || !gs.alive || !!trackedObjective(gs.quests)?.chapter;
    if (ui.anyWindow() || !gs.alive || ui.chat?.focused) { prompt.hidden = true; return; }
    const p = gs.pos();
    const objective = trackedObjective(gs.quests);
    if (start) {
      const moved = Math.hypot(p.x - start.x, p.z - start.z);
      const input = ctx.input?.state;
      if (moved < 5 && Math.hypot(input?.moveX ?? 0, input?.moveY ?? 0) > .01) travelled += moved;
      if (travelled >= 8) mark('move');
    }
    start = { ...p };
    elapsed += dt;
    // Resolve at the moment of interaction, even between prompt refreshes.
    const interacting = ctx.input?.consume?.('interact') && !ctx.prowess?.tryFinish?.(); // a finisher at hand takes the key
    if (interacting || elapsed >= .2) {
      elapsed = 0; updateDestination(p); nearby = null; let distance = Infinity;
      gs.forEachEntity((a) => {
        if (a.kind !== 'npc' || !a.position) return;
        const d = Math.hypot(a.position.x - p.x, a.position.z - p.z);
        const priority = objective?.waypoint?.label === a.name ? -9 : 0;
        if (d <= 8 && d + priority < distance) { distance = d + priority; nearby = { id: a.id, label: `Speak with ${a.name || 'citizen'}` }; }
      });
      if (!nearby || objective?.kind === 'interact') for (const s of ctx.architecture?.sanctuaries || []) {
        if (s.shrine && Math.hypot(s.shrine.x - p.x, s.shrine.z - p.z) < 12) { nearby = { id: `shrine:${s.oathId}`, label: objective?.kind === 'interact' && Math.hypot(s.shrine.x - objective.waypoint.x, s.shrine.z - objective.waypoint.z) < 2
          ? objective.objective || 'Relay testimony at shrine' : 'Restore health and mana at shrine' }; break; }
      }
      // A node, a kill or a camp close at hand; people and shrines keep the key unless the thing is nearer.
      const work = ui.openworld?.action?.(p);
      if (work && (!nearby || work.d < 0 || (!work.idle && work.d < distance))) nearby = work;
      const cart = ctx.caravans?.action(p); if (cart && (!nearby || nearby.idle || (nearby !== work && cart.d < distance))) nearby = cart;
      // A citizen, shrine or closer resource keeps its prompt. The map and
      // journal also open the local district when standing among other actors.
      const road = ui.roads?.action(p);
      if (road && (!nearby || nearby.idle || (nearby === work && road.d < work.d))) nearby = road;
      const under = ui.dungeons?.action(p); // the door of a dungeon, and what stands in one
      if (under && (!nearby || nearby.idle || under.d < distance || p.x > 3000)) nearby = under;
      prompt.hidden = !nearby;
      prompt.className = `ae-interact ae-panel${!nearby?.idle ? '' : nearby.placing ? ' is-refused' : ' is-idle'}`;
      const key = nearby?.idle ? null : ui.controls.name('interact');
      if (nearby) prompt.textContent = `${key ? `[${key}] ` : ''}${nearby.label}`;
    }
    if (interacting) {
      if (nearby?.run) nearby.run();
      else if (nearby) ctx.net?.send?.({ t: 'interact', id: nearby.id });
      else ui.toast('Move closer to a citizen, a shrine or something of use.', 'info');
    }
  }, 59);
  render();
  return { el, prompt, toggle() { collapse(!content.hidden); }, get completed() { return [...completed]; } };
}
