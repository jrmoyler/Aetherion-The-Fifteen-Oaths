import { createPracticeProp } from './PracticeProp.js';
import { domainPoint } from './WorldDomains.js';

// Cast stages ordinary participants and prerequisite actions after legal placement.
// They use the same overlap, damage, conductor and movement paths as manual play.
export function stageWorldPractice(auto, r, p) {
  const { app, systems: s } = auto,
    m = s.m;
  // A two-beat transfusion or sensor lock needs a target that can survive its first pulse.
  const id = auto._attacker({ minimumHealth: ['blood', 'tech'].includes(p.element) ? p.damage : 0 }),
    dummy = app.combat._byId?.get(id);
  const foe = domainPoint(r, p.element === 'illusion' ? 2.4 : 0.26, p.element === 'illusion' ? 0 : 0.35);
  dummy?.place(foe[0], foe[2], Math.atan2(-r.direction[0], -r.direction[2]));
  m.setPosition(id, ...foe);
  const rear = domainPoint(r, 0.1, -1.35);
  if (p.element === 'blood' || p.element === 'force') {
    app.character.position.fromArray(rear);
    m.setPosition('caster', ...rear);
  }
  const event = (type, element, team, owner, position, more = {}) =>
    m.submit({
      type,
      element,
      teamId: team,
      ownerId: owner,
      position,
      abilityUid: 'sandbox/domain-' + element,
      ...more,
    });
  if (p.element === 'blood') {
    event('hit', 'blood', 'targets', id, rear, { targetIds: ['caster'], damage: 0.25 });
  } else if (p.element === 'void') {
    event('spawn', 'arcane', 'targets', id, foe, { shape: { kind: 'disc', x: foe[0], z: foe[2], r: 0.65 } });
  } else if (p.element === 'arcane') {
    const at = domainPoint(r, -2.1, 0);
    event('terrain-impact', 'crystal', 'player', 'caster', at, {
      shape: { kind: 'disc', x: at[0], z: at[2], r: 0.65 },
    });
  } else if (p.element === 'shadow') {
    const gate = domainPoint(r, -1.8, 0),
      approach = domainPoint(r, -1.8, -0.82);
    const emerged = s.worldshape.move(approach, gate);
    app.character.position.fromArray(emerged);
    m.setPosition('caster', ...emerged);
  }
  if (dummy) return null;
  const stake = createPracticeProp(auto.host.presentation, foe);
  return {
    update() {
      const actor = m.entities.get(id);
      if (!actor) return;
      stake.visible = actor.alive;
      stake.position.fromArray(actor.position);
    },
    dispose() {
      stake.removeFromParent();
    },
  };
}
