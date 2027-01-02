import { AdditiveBlending, Color, DynamicDrawUsage, InstancedMesh, MeshBasicMaterial, Object3D, OctahedronGeometry, Vector3 } from 'three';
import { HALL_X, OATH_BY_ID } from '../../../shared/oaths.js';

// A single set of fifteen facets is reused for arrival, wind and the return of a defeated foe's thread.
export function initOathlight(ctx) {
  const count = 15, turn = 2 * Math.PI;
  const facets = new InstancedMesh(new OctahedronGeometry(1), new MeshBasicMaterial({
    transparent: true, opacity: .8, depthWrite: false, blending: AdditiveBlending,
  }), count);
  // Slivers of cut light, not paper diamonds: bright where a facet meets the eye, clear elsewhere.
  facets.material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = mvPosition.xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <color_fragment>', `#include <color_fragment>
      { float glint = abs(dot(normalize(cross(dFdx(vAt), dFdy(vAt))), normalize(vAt))); diffuseColor.rgb *= .25 + 2.2 * pow(glint, 5.); diffuseColor.a *= .35 + .65 * glint; }`);
  };
  facets.name = 'Fragments of the Weave';
  facets.visible = false;
  facets.frustumCulled = false;
  facets.instanceMatrix.setUsage(DynamicDrawUsage);
  const accent = new Color(OATH_BY_ID[ctx.character.oath].accent);
  const gold = new Color(0xffdf94);
  for (let i = 0; i < count; i++) facets.setColorAt(i, gold.clone().lerp(accent, (i % 3) * .42));
  ctx.scene.add(facets);
  const node = new Object3D(), source = new Vector3();
  let time = 0, age = 0, gust = 0, mode = 'waiting', nextBell = 14;
  // Bind drift to the air, not the camera. Recycle each mote only at zero opacity.
  const anchors = Array.from({ length: count }, () => new Vector3());
  const cycles = new Int32Array(count).fill(-1);
  const offStart = ctx.bus.on('game:start', () => {
    mode = ctx.resumingStory ? 'wind' : 'arrival';
    if (mode === 'arrival') ctx.bus.emit('weave:chime', { arrival: true });
  });
  const offWind = ctx.bus.on('world:wind', e => { gust = e.gust; });
  const offKill = ctx.bus.on('juice:kill', ({ x, y, z }) => {
    if (mode === 'return' || ![x,y,z].every(Number.isFinite)) return;
    source.set(x, y + .8, z);
    if (source.distanceTo(ctx.actors.player.position) > 22) return;
    mode = 'return';
    age = 0;
  });
  const stop = ctx.addUpdate(dt => {
    const player = ctx.actors.player, p = player.position;
    facets.visible = false;
    if (mode === 'waiting') return;
    time += dt;
    age += dt;
    if (!player.alive || ctx.cinematicActive || ctx.actors.orbit?.reducedMotion) {
      mode = 'wind';
      return;
    }
    if (mode === 'return' && (age >= 1.18 || source.distanceTo(p) > 24)) mode = 'wind';
    if (mode === 'arrival' && age >= 3) mode = 'wind';
    if (mode === 'wind' && (ctx.ui.state.inCombat || p.x > HALL_X)) { // not in a fight, and there is no wind under a roof
      cycles.fill(-1);
      return;
    }
    if (time >= nextBell && mode === 'wind' && gust > .24) {
      ctx.bus.emit('weave:chime', { arrival: false });
      nextBell = time + 22 + 8 * Math.sin(time);
    }
    facets.visible = true;
    facets.position.copy(p);
    for (let i = 0; i < count; i++) {
      const angle = i * turn / count;
      let size;
      if (mode === 'arrival') {
        const u = Math.max(0, (age - i * .035) / 2.5);
        const a = angle + u * 1.6, radius = .68 + 1.85 * (1 - (1-u)**3);
        node.position.set(radius * Math.cos(a), .16 + u*1.4 + u*u*1.8, radius * Math.sin(a));
        size = .021 * Math.sin(Math.PI * u) ** .65;
      } else if (mode === 'return') {
        const u = Math.min(1, Math.max(0, (age - i * .03) / .76));
        const bow = Math.sin(u * Math.PI);
        node.position.copy(source).sub(p).multiplyScalar(1-u);
        node.position.y += u*1.1 + bow*(1.2 + .32*Math.sin(angle));
        node.position.x += bow*.42*Math.cos(angle);
        node.position.z += bow*.42*Math.sin(angle);
        size = .045 * bow;
      } else {
        const phase = time * .105 + i * .618, cycle = Math.floor(phase);
        const u = phase - cycle, anchor = anchors[i];
        if (cycles[i] !== cycle || anchor.distanceToSquared(p) > 225) {
          cycles[i] = cycle;
          anchor.copy(p);
        }
        const a = angle + .15 * Math.sin(time*.6 + i);
        node.position.set(4*Math.cos(a) + (u-.5)*2 + gust*.35, .18 + u*2.6, 4*Math.sin(a)).add(anchor).sub(p);
        size = .015 * Math.sin(u*Math.PI);
        // They ride as far out as the camera stands: one that comes up to the lens would look as big as a leaf.
        const eye = ctx.camera?.position; if (eye) size *= Math.min(1, Math.max(0, Math.hypot(eye.x - p.x - node.position.x, eye.y - p.y - node.position.y, eye.z - p.z - node.position.z) - .9) / 1.6);
      }
      node.scale.set(size, size * (mode === 'arrival' ? 6.5 : 1.55), size);
      node.rotation.set(0, angle + time, .24 * Math.sin(angle + time));
      node.updateMatrix();
      facets.setMatrixAt(i, node.matrix);
    }
    facets.instanceMatrix.needsUpdate = true;
  }, 54);
  return () => {
    stop(); offWind(); offKill(); offStart();
    facets.removeFromParent(); facets.dispose(); facets.geometry.dispose(); facets.material.dispose();
  };
}
