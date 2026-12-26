import * as T from 'three';
import { createContact } from './contact.js';
import { contactMark } from './contactMarks.js';
import { mantleMaterial, buildMantle, PRESENTATION_PRESETS } from './previewPresets.js';
import { ELEMENT_GROUPS } from '../config/elements.js';

const accents = new Map(ELEMENT_GROUPS.map((e) => [e.id, e.accent]));
const clamp = (x) => Math.min(1, Math.max(0, x));

// A braided tether or a thin continuous beam. Its origin and tip remain fixed
// while energy travels along the shaft. Only confirmed impacts get full gain.
function conduit(group, d, accent) {
  const link = new T.Mesh(
    new T.CylinderGeometry(1, 1, 1, 12, 40, true),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        tint: { value: new T.Color(d.color) },
        accent: { value: accent },
        phase: { value: 0 },
        gain: { value: 1 },
        braid: { value: d.delivery === 'tether' ? 1 : 0 },
      },
      vertexShader: `
      uniform float phase, braid;
      varying vec2 st;
      void main(){
        st=uv;
        vec3 p=position;
        float a=uv.y*18.85-phase;
        p.xz*=.043+.015*sin(a);
        p.xz+=braid*.098*vec2(cos(a),sin(a))*sin(uv.y*3.14159);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
      fragmentShader: `
      uniform vec3 tint, accent;
      uniform float phase, gain;
      varying vec2 st;
      void main(){
        float pulse=pow(.5+.5*cos(18.85*st.y-phase),5.);
        gl_FragColor=vec4(mix(tint,accent,pulse)*(.78+.45*pulse),
                          gain*smoothstep(0.,.1,min(st.y,1.-st.y)));
        #include <colorspace_fragment>
      }`,
    }),
  );
  link.frustumCulled = false;
  group.add(link);
  const axis = new T.Vector3(),
    from = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  return (s, age, still) => {
    const u = link.material.uniforms;
    const aiming = !s.impact && s.released && s.bodies.length > 0;
    u.gain.value = aiming ? 0.46 : still ? 0.75 : clamp(1 - age / 12);
    link.visible = aiming || (age >= 0 && age < 12);
    if (!link.visible) return;
    u.phase.value = still ? 0 : age * 0.8;
    from.fromArray(s.origin);
    from.y += 1;
    axis.fromArray(aiming ? s.aim : s.impact.position);
    axis.y += 0.85;
    axis.sub(from);
    link.scale.y = axis.length();
    link.position.copy(from).addScaledVector(axis, 0.5);
    link.quaternion.setFromUnitVectors(up, axis.normalize());
  };
}

// All animation and lifecycle decisions come from the live simulation clock.
export function drawCast(app, state) {
  const d = state.compiled.definition;
  const group = new T.Group();

  const accent = new T.Color(accents.get(d.secondary || d.element));
  const contact = createContact(group, d.uid);
  const link = ['beam', 'tether'].includes(d.delivery) ? conduit(group, d, accent) : null;
  const layered = ['foundry/counterweight-court', 'foundry/sluice-return',
    'foundry/spindle-rush', 'foundry/sunken-clock'].includes(d.uid);
  const field = ['construct', 'summon', 'field', 'aura'].includes(d.delivery);
  // Ground deliveries cannot use the long local -Z tail of a flying
  // projectile. Preserve its strand count and spin in a radial crest.
  const trailing = ['foundry/sluice-return', 'foundry/spindle-rush', 'foundry/vane-ladder',
    'foundry/marsh-binding', 'foundry/sunken-clock'].includes(d.uid);
  const authored = PRESENTATION_PRESETS[d.preset];
  const preset = { ...authored, uid: d.uid, delivery: d.delivery, wake: authored.wake && !field };
  if (field && authored.wake) {
    preset.curl *= .55;
    preset.width *= .72;
  }
  const scale = Math.min(1.55, 0.68 + 0.23 * d.radius) * d.scale;
  function mesh(geometry, material) {
    const obj = new T.Mesh(geometry, material);
    group.add(obj);
    return obj;
  }
  const ring = mesh(
    new T.RingGeometry(Math.max(0, d.radius - 0.04), d.radius, 64),
    new T.MeshBasicMaterial({ color: d.color, transparent: true, depthWrite: false, side: T.DoubleSide }),
  );
  ring.position.fromArray(state.aim).y = 0.035;
  ring.rotation.x = -Math.PI / 2;
  const mark = mesh(
    contactMark(d.element),
    new T.MeshBasicMaterial({
      color: new T.Color(d.color).lerp(accent, .28).lerp(new T.Color(0xffffff), .13),
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  mark.position.fromArray(state.aim).y = 0.046;
  const heading = Math.atan2(state.aim[0] - state.origin[0], state.aim[2] - state.origin[2]);
  mark.rotation.y = heading;

  // Local reflected pigment on the arena floor. The radius is limited to
  // the contact, leaving the gameplay boundary ring independently legible.
  const spill = mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: {
      ink: { value: new T.Color(d.color).lerp(accent, .18) },
      energy: { value: 0 },
    },
    vertexShader: `
      varying vec2 floorPoint;
      void main(){
        floorPoint=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 floorPoint;
      uniform vec3 ink;
      uniform float energy;
      void main(){
        float r=length(floorPoint);
        float bounce=smoothstep(.02,.29,r)*(1.-smoothstep(.32,1.,r));
        gl_FragColor=vec4(ink,bounce*bounce*energy);
        #include <colorspace_fragment>
      }`,
  }));
  spill.name = 'Foundry contact reflection';
  spill.rotation.x = -Math.PI / 2;
  spill.visible = false;
  const material = mantleMaterial(d, accent);
  material.depthWrite = false;
  const geometry = buildMantle(preset, d.quality === 'high');
  const bodies = [];
  // The seven bespoke contacts have their own sculpted silhouettes. Other
  // casts use a hollow elemental crest, never a projectile wake at the target.
  const burst = contact
    ? null
    : mesh(
        preset.wake ? buildMantle({ ...PRESENTATION_PRESETS[d.element + '-crest'], uid: d.uid, delivery: d.delivery }, false) : geometry,
        mantleMaterial(d, accent),
      );
  if (burst) {
    burst.material.depthWrite = false;
    burst.material.uniforms.aperture.value = 1;
  }
  // A pooled cell may have a different reaction by the next tick. Only
  // undo a value this cast wrote and never undo another renderer’s fit.
  let fitted = null, fittedId, written, previous;
  function restoreContact() {
    if (fitted && fitted.eventId === fittedId && fitted.u.uFade.value === written)
      fitted.u.uFade.value = previous;
    fitted = null;
  }
  app.scene.add(group);
  return {
    update(s, still) {
      const receiver = app.combat?.manager.entities.get(s.impact?.targetId ?? s.targetId);
      // Refresh on every update, including motion after a hit and disappearing targets.
      for (const mat of [material, burst?.material]) {
        if (!mat) continue;
        mat.uniforms.protect.value = receiver?.alive && (field || s.impact) ? 1 : 0;
        if (receiver?.alive) {
          const center = mat.uniforms.receiver.value.fromArray(receiver.position);
          center.y += .95;
        }
      }
      const elapsed = s.tick - state.tick;
      const t = still ? 0.4 : elapsed / 30;
      const age = s.impact ? s.tick - s.impact.tick : -1;
      const p = still ? 0.34 : clamp(age / 16);
      const hit = age >= 0 && age < 16;
      // Catalyst samples its own fade every combat tick. During contact
      // attenuate only the matching reaction, keeping its surface visible.
      restoreContact();
      if (layered && hit && s.reactionSite) {
        const slot = app.combat?.manager.catalyst?.presentation?.active.get(s.reactionSite.key);
        if (slot && slot.eventId === s.reactionSite.eventId && slot.mesh.name === d.reaction) {
          fitted = slot;
          fittedId = slot.eventId;
          previous = slot.u.uFade.value;
          const overlap = still ? .9 : Math.min(1, (age + 1) / 3, (16 - age) / 5);
          written = previous * (1 - .8 * overlap);
          slot.u.uFade.value = written;
        }
      }
      spill.visible = hit;
      if (hit) {
        spill.position.fromArray(s.impact.position).y = .025;
        spill.scale.setScalar(Math.min(2.1, scale * (1.12 + .6 * p)));
        spill.material.uniforms.energy.value = (field ? .1 : .19) * (1 - p) ** 2;
      }
      const charge = still ? 0.5 : clamp(elapsed / Math.max(1, d.telegraph + d.delay + d.charge));
      ring.visible = !s.released || field;
      ring.material.opacity = s.released ? 0.28 : 0.45 + 0.38 * charge;
      mark.visible = !s.released || hit;
      if (mark.visible) {
        mark.position.fromArray(hit ? s.impact.position : s.aim).y = 0.046;
        mark.scale.setScalar(
          hit ? scale * (0.83 + 0.56 * (1 - (1 - p) ** 3)) : Math.min(1.5, 0.72 * d.radius) * (0.72 + 0.28 * charge),
        );
        mark.material.opacity = hit ? 0.92 * (1 - p * p) : 0.32 + 0.32 * charge;
      }
      const u = material.uniforms;
      u.age.value = t;
      u.opening.value = 1;
      u.aperture.value = field ? 1 : 0;
      // As the receiver crest opens, taper the trailing ribbon instead
      // of stacking two bright surfaces across the actor at first contact.
      const arrival = hit && preset.wake && d.delivery === 'projectile'
        ? (still ? 1 : clamp(age / 3)) : 0;
      // Avoid a second opaque surface at impact on persistent fields.
      // A fast projectile also leaves space for bespoke hit strokes.
      const overlap = hit ? (1 - p * p) : 0;
      u.coverage.value = field ? .64 - .28 * overlap :
        .88 * (1 - (trailing ? .94 : .83) * arrival) * (contact ? 1 - .65 * overlap : 1);
      bodies.forEach((m) => (m.visible = false));
      s.bodies.forEach((pos, i) => {
        const m = (bodies[i] ??= mesh(geometry, material));
        // After a confirmed beam hit the conduit and solar crest already
        // show both endpoints. Retire the old aim marker at beam height.
        m.visible = !(s.impact && d.uid === 'foundry/noon-orrery');
        m.position.fromArray(pos);
        m.scale.setScalar(field ? scale : (link ? 0.25 : 0.42) * d.scale);
        if (d.uid === 'foundry/censer-convocation') m.scale.multiplyScalar(.79);
        m.rotation.y = heading;
        if (preset.wake) {
          // Local -Z trails the caster-to-target axis. Keep the raised center
          // on that axis while rolling, including for a reversed cast.
          m.rotation.order = 'YXZ';
          m.rotation.z = preset.spin * t;
          m.position.y += 0.8;
          m.translateY(-0.78 * m.scale.y);
          m.scale.z *= 1 - .76 * arrival;
        } else {
          m.rotation.y += preset.spin * t;
          if (link) m.position.y += 0.78;
          else if (d.delivery === 'projectile') m.position.y += 0.55;
        }
      });
      link?.(s, age, still);
      if (burst) {
        burst.visible = hit;
        if (hit) {
          burst.position.fromArray(s.impact.position);
          burst.scale.setScalar(scale * (0.65 + 0.45 * Math.sin(p * 2)));
          // Keep narrow contact effects above ankle level at combat zoom.
          // Do not expand their footprint or change the telegraph.
          if (d.radius <= 1) burst.scale.y *= 1 + .48 * (1 - p);
          if (d.uid === 'foundry/censer-convocation') burst.scale.multiplyScalar(.78);
          burst.rotation.y = heading + p * preset.spin;
          const b = burst.material.uniforms;
          b.age.value = p;
          b.opening.value = clamp(0.45 + 2.8 * p);
          b.coverage.value = (field ? 0.55 : 0.92) * (1 - p * p);
        }
      } else if (s.impact) {
        contact({
          position: s.impact.position,
          caster: s.origin,
          camera: app.camera.position,
          age,
          opacity: 1,
          still,
        });
      }
    },
    dispose() {
      restoreContact();
      group.removeFromParent();
      const resources = new Set([geometry, material]);
      group.traverse((o) => {
        if (o.isInstancedMesh) resources.add(o);
        if (o.geometry) resources.add(o.geometry);
        if (o.material) resources.add(o.material);
      });
      for (const r of resources) r.dispose();
    },
  };
}
