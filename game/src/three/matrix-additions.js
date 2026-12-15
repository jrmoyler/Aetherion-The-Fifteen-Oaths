import { combatFloor } from '../combat/surface.js';
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial, Vector3 } from 'three';
import { fxKey } from './fx-palette.js';

const TAU = Math.PI * 2;
const at = p => new Vector3(p?.x ?? 0, p?.y ?? 0, p?.z ?? 0);

// A whole field, its stonework and its animated tracer share one draw. Geometry
// follows terrain once at placement. Moving wards instead follow their actor.
function seal(world, ab, center, radius) {
  const vertices = [], facets = [], indices = [];
  const ward = ab.shape === 'self';
  const { family } = ab;
  const n = family === 'weave' ? 3 : family === 'counter' ? 6 : 7 + Math.floor(ab.sigil / 8) % 6;
  const height = combatFloor(world, center.x, center.z, center.y);
  const conform = !ward && Number.isFinite(height) && Math.abs(height - center.y) < 1;
  function point(a, r, lift, bright) {
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const y = conform ? combatFloor(world, center.x + x, center.z + z, center.y) - center.y : 0;
    vertices.push(x, .105 + (Number.isFinite(y) ? y : 0), z);
    facets.push(lift, bright, a);
    return vertices.length / 3 - 1;
  }
  function ribbon(count, r, width, lift, turn = 0) {
    for (let i = 0; i <= count; i++) {
      const a = i / count * TAU + turn;
      const p = point(a, r, lift, .15);
      point(a, r - width, lift, .95);
      if (i) indices.push(p-2,p-1,p, p-1,p+1,p);
    }
  }
  ribbon(64, radius, .065, ward ? .33 : 0);
  if (family === 'weave' || family === 'convergence' || family === 'signature') {
    ribbon(n, radius, .085, .23);
    ribbon(n, radius * .78, .055, .33, Math.PI / n);
  }
  if (ward) ribbon(n, radius * .92, .07, family === 'counter' ? 1.45 : 1.92);
  const tall = family === 'worldshape' || family === 'weave';
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU;
    const r = radius * (ward ? .93 : .87);
    const width = (tall ? .31 : .16) / Math.max(1, r);
    const h = (tall ? 1.8 : ward ? 1.35 : .95) * (1 + .25 * Math.sin(i * 31 + ab.sigil));
    const foot = point(a, r, 0, .08);
    point(a-width, r, h*.38, .2);
    point(a, r-.18, h*.46, 1);
    point(a+width, r, h*.38, .34);
    point(a, r+.08, h, 1);
    for (const k of [0,1,2,0,2,3,1,2,4,2,3,4]) indices.push(foot + k);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('facet', new Float32BufferAttribute(facets, 3));
  geometry.setIndex(indices);
  const material = new ShaderMaterial({
    uniforms: { tint:{ value:new Color(ab.accent) }, age:{ value:0 }, opacity:{ value:1 } },
    vertexShader: `
      attribute vec3 facet;
      uniform float age;
      varying float light;
      void main() {
        float sweep = pow(max(0.,cos(age * 4. - facet.z)), 7.);
        light = facet.y * .63 + sweep * .36;
        vec3 p = position;
        p.y += facet.x * smoothstep(0.,.18,age) * (.8 + .22*sweep + .13*cos(age * 6.283));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }`,
    fragmentShader: `
      uniform vec3 tint;
      uniform float opacity;
      varying float light;
      void main() {
        gl_FragColor = vec4(mix(tint * (.24 + light),vec3(1.),pow(light,3.)), opacity * (.51 + light*.48));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side:DoubleSide, transparent:true, depthWrite:false, forceSinglePass:true,
  });
  const mesh = new Mesh(geometry, material);
  mesh.position.copy(center);
  mesh.name = 'Matrix:' + ab.id;
  mesh.frustumCulled = false;
  return mesh;
}

export function createMatrixAdditions(ctx, fx) {
  const active = new Set();
  function cast(ab, opts = {}) {
    if (!Number.isInteger(ab?.sigil)) return null;
    if (active.size >= 32) active.values().next().value.stop();
    const origin = at(opts.caster?.position ?? opts.pos);
    const target = at(opts.target ?? origin);
    const { shape, family } = ab;
    if (shape === 'line' || shape === 'summon') {
      const direction = opts.dir ? at(opts.dir) : target.clone().sub(origin);
      direction.y = 0;
      if (direction.lengthSq() < .001) direction.z = 1;
      target.copy(origin).addScaledVector(direction.normalize(), shape === 'summon' ? 2 : ab.range);
      const height = combatFloor(ctx.world, target.x, target.z, origin.y);
      if (Number.isFinite(height)) target.y = height;
    }
    const key = fxKey(ab.school, ab.element);
    const shot = shape === 'projectile' || shape === 'line';
    const self = shape === 'self';
    const center = self ? origin : target;
    const radius = self ? 1.1 : shape === 'summon' ? 1.5 : Math.max(1.5, ab.radius);
    const count = family === 'weave' ? 3 : family === 'worldshape' ? 4 : ab.repeat ?? 1;
    const gap = ab.interval ?? 1;
    const windup = Math.max(0, opts.castTime ?? ab.castTime ?? 0);
    const travel = shot ? ab.range / ab.speed : shape !== 'zone' ? 0 :
      ab.speed ? Math.min(1, Math.hypot(target.x - origin.x, target.z - origin.z) / ab.speed) : .25;
    const ultimate = opts.ultimate && shape === 'zone';
    const life = windup + travel + Math.max(ultimate ? 3 : 0, gap * (count-1)) +
      (family === 'stance' ? 8 : family === 'counter' ? 2 : ab.healing ? 3 : .95);
    let age = 0, emitted = 0, extra = 0, done = false, mesh;
    const bolts = [];
    const handle = {
      sourceId: ab.id, sourcePack: ab.id.split('/')[0],
      get done() { return done; },
      update(dt) {
        age += dt;
        if (age >= life) return handle.stop();
        const phase = age - windup - (shot ? 0 : travel);
        if (phase < 0) return;
        if (!shot && !mesh) {
          mesh = seal(ctx.world, ab, center, radius);
          ctx.scene.add(mesh);
        }
        if (mesh) {
          if (self) {
            if (opts.caster?.position) mesh.position.copy(opts.caster.position);
            mesh.rotation.y = phase * .95;
          }
          mesh.material.uniforms.age.value = phase;
          mesh.material.uniforms.opacity.value = Math.min(1, (life-age)/.45);
        }
        if (ultimate && extra < 3 && phase >= extra + 1) {
          extra++;
          // A worldshape already pulses every second. Avoid duplicate flashes.
          if (gap !== 1 || extra >= count) fx.impact(key, mesh.position, .65, { shake:false });
        }
        while (emitted < count && phase >= emitted * gap) {
          emitted++;
          if (shot) {
            bolts.push(fx.projectile(key, { ...opts, speed:ab.speed, pos:origin, target,
              targetActor: shape === 'line' ? null : opts.targetActor }));
          } else {
            fx.impact(key, mesh.position, opts.ultimate ? .85 : .52, { shake:false });
          }
        }
      },
      stop() {
        if (done) return;
        done = true;
        active.delete(handle);
        for (const bolt of bolts) bolt?.stop?.();
        if (mesh) {
          mesh.removeFromParent();
          mesh.geometry.dispose();
          mesh.material.dispose();
        }
      },
    };
    active.add(handle);
    handle.update(0);
    return handle;
  }
  function stopAll() { for (const h of active) h.stop(); }
  return { cast, update(dt) { for (const h of active) h.update(dt); }, stopAll, dispose:stopAll,
    get activeCount() { return active.size; } };
}
