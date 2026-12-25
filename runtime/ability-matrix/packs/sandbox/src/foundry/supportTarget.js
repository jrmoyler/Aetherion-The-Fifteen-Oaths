import * as T from 'three';

// A practice ally is an arena input, just like a new dummy formation.
// Replacing its entity invalidates queued contacts targeting the previous body.
export function createSupportTarget(app) {
  const manager = app.combat.manager;
  const id = 'foundry-support';
  const marker = new T.Group();
  const core = new T.Mesh(
    new T.OctahedronGeometry(0.24),
    new T.MeshStandardMaterial({ color: 0x4cd4aa, emissive: 0x156050, roughness: 0.25 }),
  );
  core.position.y = 1;
  const halo = new T.Mesh(
    new T.TorusGeometry(0.42, 0.025, 6, 48),
    new T.MeshBasicMaterial({ color: 0x82ffe7 }),
  );
  halo.position.y = 1;
  marker.add(core, halo);
  let ally;
  function remove() {
    if (ally && manager.entities.get(id) === ally) manager.entities.delete(id);
    marker.removeFromParent();
    ally = undefined;
  }
  return {
    deploy() {
      const caster = manager.entities.get('caster');
      if (!caster?.alive || app.paused || !app.combat.enabled || app.duel?.mode === 'duel')
        return false;
      remove();
      const direction = app.camera.getWorldDirection(new T.Vector3());
      direction.y = 0;
      if (!direction.lengthSq()) direction.z = -1;
      // Keep the aid target clear of the caster at the same three-metre range.
      direction.normalize().applyAxisAngle(new T.Vector3(0, 1, 0), -Math.PI / 6);
      marker.position.fromArray(caster.position).addScaledVector(direction, 3);
      marker.position.y = 0;
      ally = manager.upsertEntity({ id, teamId: caster.teamId, position: marker.position.toArray(), health: 5 });
      ally.health = 2;
      app.scene.add(marker);
      return true;
    },
    update() {
      if (!ally) return;
      if (app.duel?.mode === 'duel' || !ally.alive || manager.entities.get(id) !== ally) {
        remove();
        return;
      }
      marker.position.fromArray(ally.position);
      core.scale.setScalar(0.5 + 0.5 * ally.health / ally.maxHealth);
      return Math.round(100 * ally.health / ally.maxHealth) + '%';
    },
    dispose() {
      remove();
      for (const mesh of marker.children) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
