// The hall's own rule, as it is seen on the floor. A flood fills the room from its head to its door while it gathers: when the
// last of the floor is covered, it lands. What is safe stays bare, with a cut edge round it. Shape and time carry the warning;
// the colour only belongs to the realm. Flat overlays in ordinary blending, lit for an instant when they land.
import * as THREE from 'three';
import { guardEffects } from '../fight-clarity.js';
import { hallOf, inward, spot, posts, lie, floorAt } from '@shared/dungeons.js';

const KIND = { cold: [0, '#a9d8f2', '#eefaff'], charge: [1, '#e2b93c', '#fff6c4'], tide: [2, '#2f8f9c', '#bdf3ee'], note: [3, '#d79a5a', '#ffe9c2'], gaze: [4, '#e9cf7c', '#fff8dc'], strike: [5, '#7d5fa8', '#e7d8ff'], haze: [6, '#8fae4e', '#d9ef9a'], debt: [7, '#a33a33', '#ffc2a8'], shade: [8, '#050406', '#050406'] };
const VERT = 'varying vec2 vP; varying vec2 vU; void main() { vP = position.xz; vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const FRAG = /* glsl */`
uniform float uTime, uFill, uHit, uKind, uFade; uniform vec3 uBody, uEdge; uniform vec3 uSafe[4]; uniform vec4 uWay; uniform vec2 uFrom; varying vec2 vP; varying vec2 vU;
float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
void main() {
  float a = 0.; vec3 c = uBody;
  if (uKind > 5.5) { // a round patch: haze, the mark of debt, or a shadow on the boards
    vec2 q = vU * 2. - 1.; float d = length(q);
    if (uKind < 6.5) { float n = ns(vP * 1.3 + uTime * .22) * .6 + ns(vP * 3.1 - uTime * .17) * .4; a = (1. - smoothstep(.82, 1., d)) * (.42 + .34 * n) + smoothstep(.05, .02, abs(d - .93)) * .75; c = mix(uBody, uEdge, n * .55); }
    else if (uKind < 7.5) { float turn = atan(q.y, q.x) / 6.2832 + .5; a = smoothstep(.06, .03, abs(d - .9)) * step(turn, 1. - uFill) + step(d, .84) * .16 + smoothstep(.04, .02, abs(d - .62)) * step(.5, fract(turn * 12.)) * .7; c = mix(uBody, uEdge, .35); }
    else a = (1. - smoothstep(.1, 1., length(q * vec2(1.05, 1.)))) * .78;
    a *= uFade;
  } else {
    float bare = 1e3; for (int i = 0; i < 4; i++) { vec3 s = uSafe[i]; if (s.z > 0.) bare = min(bare, distance(vP, s.xy) - s.z); }
    float at = dot(vP - uWay.xy, uWay.zw), edge = (1. - uFill) ; // at: 0 at the door, 1 at the head
    float gone = smoothstep(edge - .004, edge + .004, at), front = smoothstep(.035, .0, abs(at - edge)) * step(uFill, .999), p = 0.;
    if (uKind < .5) { float n = ns(vP * 1.7) * .55 + ns(vP * 5.3) * .3 + ns(vP * 13.) * .15; p = .34 + .5 * smoothstep(.42, .72, n); }
    else if (uKind < 1.5) { float n = ns(vP * .9 + floor(uTime * 7.) * 3.1), v = abs(n - .5); p = .2 + .8 * smoothstep(.05, .0, v) + .25 * step(.93, fract(vP.x * .5)) + .25 * step(.93, fract(vP.y * .5)); }
    else if (uKind < 2.5) { float n = ns(vP * 1.1 + uTime * .5) + ns(vP * 2.7 - uTime * .6) * .5; p = .5 + .3 * smoothstep(.72, .95, n); }
    else if (uKind < 3.5) { float d = distance(vP, uFrom); p = .22 + .55 * smoothstep(.55, .95, sin(d * 2.6 - uTime * 7.) * .5 + .5); }
    else if (uKind < 4.5) { vec2 d = vP - uFrom; float r = atan(d.y, d.x) * 22.; p = .3 + .4 * smoothstep(.3, .9, sin(r) * .5 + .5); }
    else { float q = fract((vP.x + vP.y) * .55), r = fract((vP.x - vP.y) * .55); p = .2 + .6 * max(step(.86, q), step(.86, r)); }
    a = gone * p * .74 + front * .8; c = mix(uBody, uEdge, clamp(front + p * .3, 0., 1.));
    a *= smoothstep(-.02, .12, bare); float rim = smoothstep(.16, .04, abs(bare - .02)); a = max(a, rim * .95); c = mix(c, uEdge, rim);
    c += uEdge * uHit * .55 * step(0., bare); a = max(a, uHit * .8 * step(0., bare)) * uFade;
  }
  gl_FragColor = vec4(c, clamp(a, 0., 1.));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
function material(kind) {
  const [k, body, edge] = KIND[kind], m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
    uniforms: { uTime: { value: 0 }, uFill: { value: 0 }, uHit: { value: 0 }, uFade: { value: 1 }, uKind: { value: k }, uBody: { value: new THREE.Color(body) }, uEdge: { value: new THREE.Color(edge) }, uSafe: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) }, uWay: { value: new THREE.Vector4() }, uFrom: { value: new THREE.Vector2() } } });
  m.userData.fightGround = true; return m;
}

export function createHazards(ctx, hall) {
  const n = hall.n, root = new THREE.Group(); root.name = 'Hall danger'; hall.group.add(root);
  const live = [], disc = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), calm = () => !!ctx.actors?.orbit?.reducedMotion;
  const add = (mesh, o) => { mesh.renderOrder = 2; root.add(mesh); guardEffects(mesh); live.push({ mesh, t: 0, ...o }); return mesh; };
  function patch(kind, x, z, r, o, y = .05) { const m = new THREE.Mesh(disc, material(kind)); m.position.set(x, y + floorAt(n, x, z), z); m.scale.set(r, 1, r); return add(m, o); }
  const stepped = (i) => { const L = lie(n, i); return !!(L.mid?.h || L.side.length); };
  /** Laid over the steps and walks of the floor. */
  const drape = (g) => { const p = g.attributes.position; if (p.count > 4) for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); let y = 0; for (const [a, b] of [[0, 0], [.35, 0], [-.35, 0], [0, .35], [0, -.35]]) y = Math.max(y, floorAt(n, x + a, z + b)); p.setY(i, y); } return g; };
  function flood(e) {
    const r = hallOf(n).rooms[e.room], v = inward(n, e.room); if (!r) return;
    const g = drape(new THREE.PlaneGeometry(r.w, r.d, ...(stepped(e.room) ? [Math.round(r.w / .6), Math.round(r.d / .6)] : [1, 1])).rotateX(-Math.PI / 2).translate(r.cx, 0, r.cz)), m = material(e.kind in KIND ? e.kind : 'strike'), u = m.uniforms, deep = v.x ? r.w : r.d, head = spot(n, e.room, .9, 0);
    e.safe.slice(0, 4).forEach((s, i) => u.uSafe.value[i].set(...s)); u.uFrom.value.set(head.x, head.z);
    u.uWay.value.set(r.cx - v.x * deep / 2, r.cz - v.z * deep / 2, v.x / deep, v.z / deep);
    const mesh = new THREE.Mesh(g, m); mesh.position.y = .05; add(mesh, { wind: e.wind, kind: e.kind, last: .9, own: true });
  }
  return {
    on(e) {
      if (e.op === 'flood') flood(e);
      else if (e.op === 'pool') patch('haze', e.x, e.z, e.r, { from: e.wait, last: e.ms / 1000 }, .055);
      else if (e.op === 'mark') patch('debt', 0, 0, 2.2, { wind: e.ms / 1000, last: .4, follow: e.id });
      else if (e.op === 'marked') for (const l of live) if (l.follow === e.id) l.t = Math.max(l.t, l.wind);
      if (e.op === 'sham') { // the true mirror stands between a light and the boards
        const p = posts(n, e.room)[e.real], r = hallOf(n).rooms[e.room], a = Math.atan2(r.cx - p.x, r.cz - p.z), m = patch('shade', p.x + Math.sin(a) * 1.9, p.z + Math.cos(a) * 1.9, 1, { from: 0, last: e.wind }, .045); m.scale.set(1.15, 1, 2.5); m.rotation.y = a;
      }
    },
    /** dt in seconds; where(id) gives a body's place in the hall, or null. */
    update(dt, where) {
      for (let i = live.length - 1; i >= 0; i--) {
        const l = live[i], u = l.mesh.material.uniforms; l.t += dt; if (!calm()) u.uTime.value += dt;
        let over;
        if (l.wind) {
          const f = Math.min(1, l.t / l.wind), past = l.t - l.wind; u.uFill.value = f; if (past > 0 && !l.hit) { l.hit = true; if (l.kind) ctx.bus?.emit('camera:shake', { strength: l.kind === 'tide' ? .22 : .3, duration: .3 }); }
          u.uHit.value = l.kind && past > 0 ? Math.max(0, 1 - past * 3) * (calm() ? .4 : 1) : 0; u.uFade.value = past > 0 ? Math.max(0, 1 - past / l.last) : 1;
          if (l.kind === 'tide') l.mesh.position.y = .05 + (past > 0 ? .3 * Math.max(0, 1 - past / l.last) : .3 * f * f);
          over = past > l.last;
        } else { u.uFade.value = Math.min(1, Math.max(.0, (l.t - l.from) * 2 + (l.from ? 0 : .3)), Math.max(0, (l.from + l.last - l.t) * 1.5)); over = l.t > l.from + l.last; }
        if (l.follow) { const p = where(l.follow); l.mesh.visible = !!p; if (p) { l.mesh.position.x = p.x; l.mesh.position.z = p.z; l.mesh.position.y = .06 + floorAt(n, p.x, p.z); } }
        if (over) { l.mesh.removeFromParent(); l.mesh.material.dispose(); if (l.own) l.mesh.geometry.dispose(); live.splice(i, 1); }
      }
    },
    clear() { for (const l of live.splice(0)) { l.mesh.removeFromParent(); l.mesh.material.dispose(); if (l.own) l.mesh.geometry.dispose(); } },
    dispose() { this.clear(); disc.dispose(); root.removeFromParent(); },
    get count() { return live.length; },
  };
}
