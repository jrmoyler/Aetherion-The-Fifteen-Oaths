import { kilnIcon } from './painted-icons.js';
import { h } from './dom.js';
import { objectiveGuidance, routedWaypoint, storyHeading, trackedObjective } from './questNavigation.js';
import './story-hud.css';

function hintFor(quest, device, near, key) {
  if (quest.chapter === 'The Counterseal' && quest.storyStep === 1 && !near) return 'Open the map and select your home shrine to travel.';
  if (quest.chapter === 'No Single Witness' && quest.kind === 'kill') {
    if (!near) return 'Equip your strongest gear and check your potions.';
    if (quest.storyStep === 3) return 'Dodge the marked ground. Clear each summoned attacker.';
  }
  if (quest.kind === 'kill') {
    if (!near) return 'Follow the gold marker. Ready your attack.';
    if (device === 'touch') return 'Tap Target, then Attack. Use Dodge to evade.';
    return `${key(device === 'gamepad' ? 'targetNearest' : 'target')} targets. Hold ${key('slot0')} to attack. ${key('dodge')} dodges.`;
  }
  if (quest.kind === 'talk' || quest.kind === 'interact') {
    if (near) return device === 'touch' ? 'Tap the interaction prompt.' : `Press ${key('interact')} to interact.`;
    return device === 'touch' ? 'Left stick to move. Drag to look.' : device === 'gamepad' ? 'Left stick to move. Right stick to look.' : `${['forward', 'left', 'back', 'right'].map(key).join(' ')} to move. Right-drag to look.`;
  }
  return 'Follow the gold marker.';
}

export function createStoryObjective(ui) {
  const { ctx, gs } = ui;
  const mark = h('span', { class: 'ae-story-objective__mark', 'aria-hidden': 'true', html: kilnIcon('hud/guide') });
  const chapter = h('span', { class: 'ae-story-objective__chapter' });
  const action = h('span', { class: 'ae-story-objective__action', 'aria-live': 'polite' });
  const direction = h('span', { class: 'ae-story-objective__direction' });
  const bearing = h('span', { class: 'ae-story-objective__bearing', 'aria-hidden': 'true', hidden: true });
  const focus = h('span', { class: 'ae-story-objective__focus' });
  const navigation = h('span', { class: 'ae-story-objective__navigation' }, bearing, direction, focus);
  const hint = h('span', { class: 'ae-story-objective__hint' });
  const el = h('button', { class: 'ae-story-objective', type: 'button', hidden: true, 'aria-label': 'Face story marker' }, mark, chapter, action, navigation, hint);
  function faceMarker() {
    if (el.hidden || ui.anyWindow() || !gs.alive || ctx.cinematicActive) return;
    ctx.actors?.orbit?.faceHeading(storyHeading(gs.pos(), gs.quests));
  }
  el.addEventListener('click', () => { faceMarker(); el.blur(); });
  ctx.bus.on('input:action', action => { if (action === 'guide') faceMarker(); });
  let elapsed = 0, lastLabel = null;
  function refresh(dt = .2) {
    elapsed += dt;
    if (elapsed < .15) return;
    elapsed = 0;
    const quest = trackedObjective(gs.quests), device = ui.controls.device();
    const showing = gs.inGame && !gs.you?.dungeons?.hall && !!quest?.chapter && gs.alive && !ui.anyWindow();
    el.hidden = !showing; // a dungeon is off the map, so a bearing to the story would be a lie there
    if (!showing) return;
    const guide = ui.controls.name('guide'), label = guide ? `${guide} · Face marker` : 'Face marker';
    if (focus.textContent !== label) focus.textContent = label;
    const position = gs.pos();
    const waypoint = routedWaypoint(position, quest.waypoint);
    const guidance = objectiveGuidance(position, gs.heading(), waypoint);
    const actionLabel = quest.objective || quest.waypoint.label || quest.title;
    const actionText = quest.goal > 1 ? `${actionLabel} (${quest.progress}/${quest.goal})` : actionLabel;
    if (action.textContent !== actionText) {
      // A fresh objective (not just a counter tick) slides in so the player notices the story moved on.
      const fresh = actionLabel !== lastLabel; lastLabel = actionLabel;
      action.textContent = actionText;
      el.classList.remove('is-new', 'is-tick'); void el.offsetWidth; el.classList.add(fresh ? 'is-new' : 'is-tick');
    }
    const heading = quest.chapter === 'The Broken Ward' && gs.you?.oath !== 'oath-09'
      ? gs.you?.origin?.title || quest.chapter : quest.chapter;
    chapter.textContent = quest.storyStep && quest.storyTotal
      ? `${heading} · ${quest.storyStep} of ${quest.storyTotal}` : heading;
    bearing.hidden = !guidance || guidance.distance <= 8;
    if (!bearing.hidden) bearing.style.transform = `rotate(${guidance.angle}deg)`;
    direction.textContent = waypoint !== quest.waypoint && guidance
      ? `Sanctuary road · ${Math.round(guidance.distance)} m${guidance.distance > 8 ? ' · ' + guidance.label.split(' · ')[0] : ''}`
      : guidance?.label || '';
    focus.hidden = guidance?.distance <= 8;
    const near = (guidance?.distance ?? Infinity) <= (quest.kind === 'kill' ? 32 : quest.kind === 'interact' ? 12 : 8);
    hint.textContent = waypoint !== quest.waypoint ? 'Follow the gold marker through the gate.' : hintFor(quest, device, near, (action) => ui.controls.name(action) ?? 'its control');
  }
  for (const on of ['input:device', 'input:bindings', 'input:pad']) ctx.bus.on(on, () => refresh());
  ctx.addUpdate?.(refresh, 61);
  return { el, refresh };
}
