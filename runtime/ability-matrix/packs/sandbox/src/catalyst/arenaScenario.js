import { SIGNATURE_REACTIONS } from './signatures.js';
import { REACTION_GRAPH, isCreationId } from './graph.js';

const scenarios = new Map(SIGNATURE_REACTIONS.map(d => [d.id, d]));
const refuse = reason => ({ accepted: false, reason });

// Sandbox exercise. Seed both ingredients and authored conditions, then let the
// existing reaction queue, territory rules and UCSM resolve the actual result.
export function queueScenario(app, id) {
  // Saved creations are registered into the live graph before they are cast.
  const d = scenarios.get(id) ?? (isCreationId(id) ? REACTION_GRAPH.lookup(id) : null);
  if (!d) return refuse('Choose a signature reaction first');
  const bridge = app.catalyst;
  if (!app.combat?.enabled || !bridge?.enabled || app.paused || app.duel?.mode === 'duel')
    return refuse('Use the unpaused practice arena with combat enabled');
  const { manager, engine } = bridge;
  const caster = manager.entities.get('caster');
  if (!caster?.alive || caster.pendingKill) return refuse('Wait for your character to recover');
  const distance = body => Math.hypot(...body.position.map((v,i) => v - caster.position[i]));
  const target = [...manager.entities.values()]
    .filter(e => e.teamId !== caster.teamId && e.alive && !e.pendingKill && !e.invulnerable &&
      !e.tags.includes('invulnerable') && bridge.targetable(e.id))
    .sort((a,b) => distance(a) - distance(b) || (a.id < b.id ? -1 : 1))[0];
  if (!target || app.dummies?.group.visible === false) return refuse('Enable a practice target first');
  const position = [...target.position];
  const castId = 'exercise/' + (engine.sequence + 1);
  return engine.submit({
    sourceId: caster.id, castId, regionId: 'body/' + target.id, targetId: target.id, position,
    scope: 'direct-impact', elements: d.inputs.map(element => ({element, intensity: 1, quantity: 1})),
    context: {
      mode: d.ordered ? 'sequential' : 'simultaneous', targetKind: 'character',
      parameters: {...d.conditions}, generation: bridge.generation(target.id),
      domainThreshold: manager.territory?.at(position, caster.id, caster.teamId)?.reactionThreshold ?? 1
    },
    attribution: {ownerId: caster.id, teamId: caster.teamId, abilityUid: d.id, castId,
      originEventId: castId, type: 'hit', targetIds: [target.id]},
    ...(d.secondary ? bridge.frontier('body/' + target.id, position) : {})
  });
}
