// Opt-in practice only. Read the actual host body every tick, but keep the
// Foundry health ledger, costs, reactions and deposits inside its encounter.
import * as T from 'three';
import { BLUEPRINTS } from './content.js';
import { compile } from './compiler.js';
import { stepEncounter } from './runtime.js';
import { createContact } from './contact.js';
import { buildMantle, mantleMaterial, PRESENTATION_PRESETS } from './previewPresets.js';

const names = [
  'Copper Tap',
  'Switchyard Rain',
  'Lenticular Fault',
  'Proof Mark',
  'Sunken Clock',
  'Vector Slip',
  'Spindle Rush',
];

export function startPractice(app, compiled, dummy) {
  const d = compiled.definition;
  const origin = app.character.position.clone();
  const direction = dummy.position.clone().sub(origin).setY(0);
  const distance = direction.length();
  if (!dummy.alive || distance < 0.01 || distance > d.range) return null;
  direction.normalize();
  const across = new T.Vector3(direction.z, 0, -direction.x);
  const generation = app.dummies.standGeneration(dummy);
  const receiver = {
    distance,
    position() {
      const delta = dummy.position.clone().sub(origin);
      return [delta.dot(across), 0, delta.dot(direction)];
    },
  };
  const run = stepEncounter(compiled, {}, receiver);
  const group = new T.Group();
  const draw = createContact(group, d.uid);
  if (!draw) return null;
  const preset = PRESENTATION_PRESETS[d.preset];
  const material = mantleMaterial(d, new T.Color(0xffedcb));
  const geometry = buildMantle(preset, d.quality === 'high');
  const bodies = [];
  const aim = new T.Mesh(
    new T.RingGeometry(Math.max(0.01, d.radius - 0.046), d.radius, 64),
    new T.MeshBasicMaterial({
      color: d.color,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  aim.rotation.x = -Math.PI / 2;
  aim.position.copy(dummy.position).y = 0.035;
  group.add(aim);
  app.scene.add(group);
  const world = ([x, y, z]) =>
    origin.clone().addScaledVector(across, x).addScaledVector(direction, z).setY(y);
  let impact,
    closed = false;
  function dispose() {
    if (closed) return;
    closed = true;
    run.return();
    group.removeFromParent();
    const resources = new Set([geometry, material]);
    group.traverse((o) => {
      if (o.isInstancedMesh) resources.add(o);
      if (o.geometry) resources.add(o.geometry);
      if (o.material) resources.add(o.material);
    });
    for (const resource of resources) resource.dispose();
  }
  return {
    dispose,
    step(still) {
      if (closed) return null;
      if (
        !dummy.alive ||
        !app.dummies.group.visible ||
        !app.dummies.slots.some((s) => s.dummy === dummy) ||
        app.dummies.standGeneration(dummy) !== generation
      ) {
        dispose();
        return null;
      }
      const next = run.next();
      if (next.done) {
        dispose();
        return null;
      }
      const { frame, events } = next.value;
      for (const e of events) {
        if (e.type === 'release') aim.visible = false;
        if (e.type === 'impact') impact = e;
        if (e.type === 'cancel' || e.type === 'refused') {
          dispose();
          return next.value;
        }
      }
      const t = still ? 0.4 : frame.tick / 30;
      material.uniforms.age.value = t;
      material.uniforms.opening.value = 1;
      bodies.forEach((b) => (b.visible = false));
      frame.instances
        .filter((i) => i.uid === d.uid)
        .forEach((instance, index) => {
          if (!bodies[index]) {
            const body = new T.Mesh(geometry, material);
            bodies.push(body);
            group.add(body);
          }
          const body = bodies[index];
          body.visible = true;
          body.scale.setScalar(0.38);
          body.rotation[preset.wake ? 'z' : 'y'] = preset.spin * t;
          body.position.copy(world(instance.position));
        });
      if (impact)
        draw({
          position: world(impact.position).toArray(),
          caster: origin.toArray(),
          camera: app.camera.position,
          age: frame.tick - impact.tick,
          opacity: 1,
          still,
        });
      if (events.some((e) => e.type === 'termination')) dispose();
      return next.value;
    },
  };
}

export function installTraining(app) {
  const panel = document.createElement('section');
  panel.setAttribute('aria-label', 'Foundry training');
  panel.style.cssText =
    'position:fixed;bottom:12%;left:1rem;z-index:80;background:#081326eb;color:white;padding:10px;max-width:85vw;font:14px system-ui';
  const status = document.createElement('div');
  status.setAttribute('role', 'status');
  status.textContent = 'Practice damage only · nearest dummy';
  panel.append(status);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Map();
  const roster = BLUEPRINTS.map((b) => compile(b)).filter((c) => names.includes(c.definition.name));
  for (const c of roster) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = c.definition.name;
    button.style.cssText =
      'padding:9px;color:#fff;background:#142440;border:1px solid #668899;cursor:pointer';
    button.onclick = () => {
      if (active.has(button)) return;
      const dist = (d) => d.position.distanceToSquared(app.character.position);
      const target = app.dummies.slots
        .filter((s) => !s.external && s.dummy.alive)
        .map((s) => s.dummy)
        .sort((a, b) => dist(a) - dist(b))[0];
      const cast = target && app.dummies.group.visible && startPractice(app, c, target);
      if (!cast) {
        status.textContent = 'Move closer to a standing dummy';
        return;
      }
      status.textContent = c.definition.name + ' · training';
      active.set(button, { cast, elapsed: 0 });
      button.disabled = true;
    };
    panel.append(button);
  }
  document.body.append(panel);
  return {
    update(dt) {
      for (const [button, state] of active) {
        state.elapsed += dt * 30;
        while (state.elapsed >= 1) {
          state.elapsed--;
          const result = state.cast.step(reduced.matches);
          if (result)
            panel.dispatchEvent(
              new CustomEvent('trainingtick', {
                detail: { name: button.textContent, tick: result.frame.tick, events: result.events },
              }),
            );
          const hit = result?.events.find((e) => e.type === 'damage');
          if (hit) status.textContent = button.textContent + ' · practice damage ' + hit.amount;
          if (!result || result.events.some((e) => ['termination', 'cancel', 'refused'].includes(e.type))) {
            state.cast.dispose();
            active.delete(button);
            button.disabled = false;
            break;
          }
        }
      }
    },
    dispose() {
      for (const { cast } of active.values()) cast.dispose();
      active.clear();
      panel.remove();
    },
  };
}
