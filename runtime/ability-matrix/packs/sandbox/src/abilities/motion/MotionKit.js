import {
  AdditiveBlending,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  NormalBlending,
  PlaneGeometry,
  ShaderMaterial
} from 'three';
import { LAYER } from '../../core/Layers.js';
import { getColor } from '../../utils/color.js';

/**
 * MOTION KIT — the visual language of the motion element, cast-local to the
 * motion casts (the shared Codex helpers are untouched).
 *
 * Motion is read from three things a still hue can never carry:
 *
 *   1. **speed lines** — long, hot-headed, tapered streaks that peel back off
 *      the moving body. They are stretched view-aligned ribbons laid out in a
 *      fan behind the heading and slide backward along it every frame, so the
 *      whole cast looks like it is being outrun by its own wake.
 *   2. **afterimage chain** — the cast's own hero geometry drawn again at the
 *      positions it held a few frames ago, as rim-lit ghosts that fade with
 *      age. The chain is recorded from the live instance matrices, so it
 *      follows whatever the hero does (travel, spin, swing, slam).
 *   3. **skid and scuff** — parallel dashed grooves scored into the floor
 *      along the path (or as concentric arcs for a swept cast), hot at the
 *      leading edge and cooling to a dark scorch that outlasts the cast.
 *
 * `createMotionRig` returns one pooled rig per ability instance. All state is
 * fixed-capacity and nothing allocates after construction.
 */

const MAX_STREAKS = 64;
const MAX_GHOSTS = 12;

const _m = new Matrix4();
const _zeroM = new Matrix4().makeScale(0, 0, 0);

const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Tint as four ramp stops: white-hot, pale, body, deep. */
function setRamp(uniforms, ramp) {
  uniforms.uC0.value.copy(getColor(ramp[0]));
  uniforms.uC1.value.copy(getColor(ramp[1]));
  uniforms.uC2.value.copy(getColor(ramp[2]));
  uniforms.uC3.value.copy(getColor(ramp[3]));
}

const rampUniforms = () => ({
  uC0: { value: new Color('#ffffff') },
  uC1: { value: new Color('#ffd9b0') },
  uC2: { value: new Color('#ff7a30') },
  uC3: { value: new Color('#3a0e08') }
});

const RAMP_GLSL = /* glsl */ `
uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3;
vec3 ramp4(float t) {
  t = clamp(t, 0.0, 1.0);
  vec3 c = mix(uC3, uC2, smoothstep(0.0, 0.40, t));
  c = mix(c, uC1, smoothstep(0.38, 0.78, t));
  return mix(c, uC0, smoothstep(0.76, 1.0, t));
}
`;

const HASH_GLSL = /* glsl */ `
float h11(float p) { return fract(sin(p * 127.1 + 311.7) * 43758.5453); }
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;

/* ───────────────────────── speed lines ───────────────────────── */

function createStreakMaterial() {
  return new ShaderMaterial({
    uniforms: { ...rampUniforms(), uOpacity: { value: 1 }, uGlow: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec4 aStart;   // xyz tail point, w length
      attribute vec4 aDir;     // xyz unit heading, w half width
      attribute vec4 aLook;    // x alpha, y heat, z seed, w unused
      varying vec2 vUv;
      varying vec3 vLook;
      void main() {
        vUv = vec2(position.x + 0.5, position.y);
        vLook = aLook.xyz;
        vec3 fwd = normalize(aDir.xyz);
        vec3 toCam = cameraPosition - aStart.xyz;
        vec3 side = cross(fwd, toCam);
        float sl = length(side);
        side = sl > 1e-4 ? side / sl : vec3(1.0, 0.0, 0.0);
        float v = position.y;
        // pointed head, swelling body, thin tail
        float taper = pow(v, 0.55) * (1.0 - 0.85 * pow(v, 9.0));
        vec3 p = aStart.xyz + fwd * (v * aStart.w) + side * (position.x * 2.0 * aDir.w * taper);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${RAMP_GLSL}
      uniform float uOpacity; uniform float uGlow;
      varying vec2 vUv;
      varying vec3 vLook;
      void main() {
        float across = abs(vUv.x - 0.5) * 2.0;
        float core = pow(1.0 - across, 1.6);
        float along = pow(vUv.y, 1.5);
        float head = smoothstep(0.82, 1.0, vUv.y);
        float a = vLook.x * core * along;
        float heat = clamp(vLook.y * (0.35 + 0.65 * core) * (0.2 + 0.8 * along) + head * 0.6 * core, 0.0, 1.0);
        vec3 col = ramp4(heat) * (0.9 + 1.6 * head * core) * uGlow;
        gl_FragColor = vec4(col * a, a * uOpacity);
        if (gl_FragColor.a < 0.004) discard;
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: AdditiveBlending,
    toneMapped: false,
    side: DoubleSide
  });
}

function createStreakMesh() {
  const base = new PlaneGeometry(1, 1, 1, 6);
  base.translate(0, 0.5, 0); // y in 0..1 (tail → head)
  const geometry = new InstancedBufferGeometry();
  geometry.index = base.index;
  geometry.setAttribute('position', base.attributes.position);
  geometry.setAttribute('uv', base.attributes.uv);
  const start = new InstancedBufferAttribute(new Float32Array(MAX_STREAKS * 4), 4);
  const dir = new InstancedBufferAttribute(new Float32Array(MAX_STREAKS * 4), 4);
  const look = new InstancedBufferAttribute(new Float32Array(MAX_STREAKS * 4), 4);
  start.setUsage(DynamicDrawUsage);
  dir.setUsage(DynamicDrawUsage);
  look.setUsage(DynamicDrawUsage);
  geometry.setAttribute('aStart', start);
  geometry.setAttribute('aDir', dir);
  geometry.setAttribute('aLook', look);
  geometry.instanceCount = 0;
  const material = createStreakMaterial();
  const mesh = new Mesh(geometry, material);
  mesh.layers.set(LAYER.VFX);
  mesh.renderOrder = 14;
  mesh.frustumCulled = false;
  mesh.visible = false;
  return { mesh, geometry, material, start, dir, look };
}

/* ───────────────────────── afterimage ghosts ───────────────────────── */

function createGhostMaterial() {
  return new ShaderMaterial({
    uniforms: { ...rampUniforms(), uOpacity: { value: 1 }, uGlow: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      varying float vAge;
      varying float vTone;
      attribute vec3 color;
      void main() {
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        mat3 nm = mat3(modelMatrix * instanceMatrix);
        vN = normalize(nm * normal);
        vV = normalize(cameraPosition - wp.xyz);
        vAge = instanceColor.r;
        vTone = dot(color, vec3(0.333));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${RAMP_GLSL}
      uniform float uOpacity; uniform float uGlow;
      varying vec3 vN; varying vec3 vV; varying float vAge; varying float vTone;
      void main() {
        float fres = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        float rim = pow(clamp(fres, 0.0, 1.0), 1.7);
        float fresh = vAge;               // 1 = just recorded, 0 = gone
        float heat = clamp(0.18 + 0.55 * rim + 0.45 * fresh * fresh, 0.0, 1.0);
        vec3 col = ramp4(heat) * (0.7 + 1.5 * rim) * uGlow;
        float a = fresh * (0.10 + 0.55 * rim + 0.12 * vTone) * uOpacity;
        gl_FragColor = vec4(col * a, a);
        if (gl_FragColor.a < 0.004) discard;
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: AdditiveBlending,
    toneMapped: false,
    side: DoubleSide
  });
}

/* ───────────────────────── skid / scuff ───────────────────────── */

function createSkidMaterial() {
  return new ShaderMaterial({
    uniforms: {
      ...rampUniforms(),
      uMode: { value: 0 }, // 0 straight strip, 1 concentric arcs
      uReveal: { value: 0 },
      uFade: { value: 1 },
      uHeat: { value: 1 },
      uLanes: { value: 9 },
      uSeed: { value: 0 },
      uSweep: { value: 3.0 },
      uOpacity: { value: 1 },
      uGlow: { value: 1 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${RAMP_GLSL}
      ${HASH_GLSL}
      uniform float uMode; uniform float uReveal; uniform float uFade; uniform float uHeat;
      uniform float uLanes; uniform float uSeed; uniform float uSweep;
      uniform float uOpacity; uniform float uGlow;
      varying vec2 vUv;
      void main() {
        float across; float along; float lane;
        if (uMode < 0.5) {
          across = vUv.x; along = vUv.y;
        } else {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if (r > 1.0 || r < 0.22) discard;
          across = (r - 0.22) / 0.78;
          float ang = atan(p.y, p.x);                    // -pi..pi
          along = fract((ang + 3.14159265) / 6.2831853); // 0..1 round the ring
        }
        lane = floor(across * uLanes);
        float lf = fract(across * uLanes) - 0.5;
        float rA = h21(vec2(lane, uSeed));
        float rB = h21(vec2(lane + 17.0, uSeed + 3.0));
        float rC = h21(vec2(lane + 41.0, uSeed + 9.0));
        // each groove is a dashed, tapering line of its own width and length
        float width = mix(0.07, 0.24, rA);
        float line = smoothstep(width, width * 0.25, abs(lf));
        float start = rB * 0.30;
        float endAt = mix(0.62, 1.0, rC);
        float span = smoothstep(start, start + 0.08, along) * (1.0 - smoothstep(endAt - 0.18, endAt, along));
        float dash = smoothstep(0.38, 0.62, h11(floor(along * 26.0 + rA * 9.0) + lane * 5.3 + uSeed));
        float breakMask = mix(1.0, dash, 0.55);
        float reveal = 1.0 - smoothstep(uReveal - 0.10, uReveal, along);
        float a = line * span * breakMask * reveal;
        // hot at the leading edge of the reveal, cooling to a dark scorch behind it
        float lead = clamp(1.0 - (uReveal - along) * 5.0, 0.0, 1.0);
        float heat = clamp(uHeat * (0.15 + 0.85 * lead) + 0.12, 0.0, 1.0);
        vec3 col = ramp4(heat) * (0.55 + 1.7 * lead * uHeat) * uGlow;
        float alpha = clamp(a * (0.46 + 0.5 * lead) * uFade * uOpacity, 0.0, 1.0);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: NormalBlending,
    toneMapped: false,
    side: DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
}

/* ───────────────────────── the rig ───────────────────────── */

/**
 * @param {object} [opts]
 * @param {import('three').InstancedMesh|null} [opts.ghostSource] hero whose pose is replayed as afterimages
 * @param {number} [opts.ghosts] afterimage count (<= 12)
 * @param {number} [opts.streaks] speed lines (<= 64)
 */
export function createMotionRig({ ghostSource = null, ghosts = 8, streaks = 40 } = {}) {
  const group = new Group();
  group.name = 'motion-rig';
  const streak = createStreakMesh();
  const nStreak = Math.min(MAX_STREAKS, streaks);
  group.add(streak.mesh);

  const skidGeometry = new PlaneGeometry(1, 1, 1, 1);
  skidGeometry.rotateX(Math.PI / 2); // lies flat; uv.y runs toward +Z
  const makeSkid = (order) => {
    const material = createSkidMaterial();
    const mesh = new Mesh(skidGeometry, material);
    mesh.layers.set(LAYER.VFX);
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    mesh.visible = false;
    group.add(mesh);
    return { mesh, material };
  };
  const skidA = makeSkid(2);
  const skidB = makeSkid(3);
  const skid = skidA.mesh;
  const skidMaterial = skidA.material;

  const nGhost = Math.min(MAX_GHOSTS, ghosts);
  let ghost = null;
  let ghostMaterial = null;
  let perShot = 0;
  let born = null;
  let shotAt = 0;
  let shots = 0;
  let head = 0;
  if (ghostSource) {
    perShot = ghostSource.isInstancedMesh ? ghostSource.instanceMatrix.count : 1;
    ghostMaterial = createGhostMaterial();
    ghost = new InstancedMesh(ghostSource.geometry, ghostMaterial, perShot * nGhost);
    ghost.instanceMatrix.setUsage(DynamicDrawUsage);
    ghost.layers.set(LAYER.VFX);
    ghost.renderOrder = 11;
    ghost.frustumCulled = false;
    ghost.visible = false;
    const col = new Float32Array(perShot * nGhost * 3);
    ghost.instanceColor = new InstancedBufferAttribute(col, 3);
    ghost.instanceColor.setUsage(DynamicDrawUsage);
    born = new Float64Array(nGhost).fill(-1e9);
    const zero = new Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < perShot * nGhost; i++) ghost.setMatrixAt(i, zero);
    group.add(ghost);
  }

  let clock = 0;
  let lastCfg = null;
  let followValid = false;
  let seedVal = Math.random() * 20;
  let fx = 0;
  let fy = 0;
  let fz = 0;
  let vx = 0;
  let vy = 0;
  let vz = 0;

  const rig = {
    group,
    streakMesh: streak.mesh,
    skidMesh: skid,
    skidMesh2: skidB.mesh,
    ghostMesh: ghost,
    streakMaterial: streak.material,
    skidMaterial,
    ghostMaterial,

    /** Forget every recorded afterimage (call from spawn). */
    reset() {
      clock = 0;
      seedVal = Math.random() * 20;
      followValid = false;
      vx = vy = vz = 0;
      shotAt = -1e9;
      shots = 0;
      head = 0;
      if (born) born.fill(-1e9);
      if (ghost) ghost.visible = false;
      streak.mesh.visible = false;
      skidA.mesh.visible = false;
      skidB.mesh.visible = false;
    },

    /**
     * @param {number} dt seconds since the last frame
     * @param {object} s per-frame description (see below)
     *   s.ramp            [hot, pale, body, deep] hex strings
     *   s.glow, s.opacity globals
     *   s.streak { on, strength, ox, oy, oz, dx, dz, len, width, spread, rise, rate, heat, lift }
     *       anchor (ox,oy,oz), unit heading (dx,dz); lines peel back from the anchor
     *   s.ghost  { on, strength, interval, life }
     *   s.skid   { on, mode, x, z, dx, dz, length, width, radius, reveal, fade, heat, lanes, seed, y }
     */
    update(dt, s) {
      clock += dt;
      lastCfg = s;
      setRamp(streak.material.uniforms, s.ramp);
      if (ghostMaterial) setRamp(ghostMaterial.uniforms, s.ramp);
      const glow = s.glow ?? 1;
      const opac = s.opacity ?? 1;
      streak.material.uniforms.uGlow.value = glow;
      streak.material.uniforms.uOpacity.value = opac;
      if (ghostMaterial) {
        ghostMaterial.uniforms.uGlow.value = glow;
        ghostMaterial.uniforms.uOpacity.value = opac;
      }

      /* — speed lines — */
      const st = s.streak;
      if (st && st.on && st.strength > 0.01 && st.orbit) {
        // Swept streaks: short tangent lines racing round a circle (zone casts).
        const o = st.orbit;
        let n = 0;
        for (let i = 0; i < nStreak; i++) {
          const hA = hash(i * 1.7 + 2.0);
          const hB = hash(i * 3.1 + 5.0);
          const hC = hash(i * 7.3 + 11.0);
          const speed = (o.speed ?? 3.2) * (0.65 + 0.7 * hC);
          const radial = o.radial ?? 0;
          let ang;
          let r;
          let life;
          let tx;
          let tz;
          if (radial > 0.5) {
            // Streaks driven radially in toward the centre (a closing press).
            const ph = (clock * speed * 0.22 + hA) % 1;
            ang = hB * 6.2831853 + hC * 3.1;
            r = o.radius * (1.05 - 0.8 * ph);
            life = Math.sin(Math.PI * ph);
            tx = -Math.cos(ang) * (o.dir ?? 1);
            tz = -Math.sin(ang) * (o.dir ?? 1);
            if (life < 0.04) continue;
          } else {
            ang = hA * 6.2831853 + o.dir * clock * speed;
            r = o.radius * (0.35 + 0.65 * hB);
            life = 0.55 + 0.45 * Math.sin(clock * (2.0 + 3.0 * hC) + i * 1.9);
            tx = -Math.sin(ang) * o.dir;
            tz = Math.cos(ang) * o.dir;
          }
          const hx = o.cx + Math.cos(ang) * r;
          const hz = o.cz + Math.sin(ang) * r;
          const len = st.len * (0.5 + 0.9 * hA) * (0.5 + 0.5 * life);
          const k = n * 4;
          streak.start.array[k] = hx - tx * len;
          streak.start.array[k + 1] = (o.cy ?? 0.3) + hB * (st.rise ?? 0.5);
          streak.start.array[k + 2] = hz - tz * len;
          streak.start.array[k + 3] = len;
          streak.dir.array[k] = tx;
          streak.dir.array[k + 1] = 0;
          streak.dir.array[k + 2] = tz;
          streak.dir.array[k + 3] = (st.width ?? 0.05) * (0.6 + 0.8 * hB);
          streak.look.array[k] = st.strength * life * (0.55 + 0.45 * hA);
          streak.look.array[k + 1] = (st.heat ?? 0.9) * (0.7 + 0.3 * hB);
          streak.look.array[k + 2] = hA;
          streak.look.array[k + 3] = 0;
          n++;
        }
        streak.geometry.instanceCount = n;
        streak.start.needsUpdate = true;
        streak.dir.needsUpdate = true;
        streak.look.needsUpdate = true;
        streak.mesh.visible = n > 0;
      } else if (st && st.on && st.strength > 0.01) {
        let n = 0;
        let dx = st.dx;
        let dy = st.dy ?? 0;
        let dz = st.dz;
        let ox = st.ox;
        let oy = st.oy ?? 0.9;
        let oz = st.oz;
        let strength = st.strength;
        let len = st.len;
        let noHero = false;
        if (st.follow && (ghostSource || st.point)) {
          // Heading and anchor come from the hero's own motion: the centroid of
          // its instances and the velocity they actually have this frame.
          let cx = 0;
          let cy = 0;
          let cz = 0;
          if (st.point) {
            cx = st.point.x;
            cy = st.point.y;
            cz = st.point.z;
          } else {
            ghostSource.updateWorldMatrix(true, false);
            const cnt = Math.min(ghostSource.isInstancedMesh ? ghostSource.count : 1, perShot, 24);
            for (let i = 0; i < cnt; i++) {
              if (ghostSource.isInstancedMesh) {
                ghostSource.getMatrixAt(i, _m);
                _m.premultiply(ghostSource.matrixWorld);
              } else _m.copy(ghostSource.matrixWorld);
              cx += _m.elements[12];
              cy += _m.elements[13];
              cz += _m.elements[14];
            }
            if (cnt < 1) noHero = true;
            else {
              cx /= cnt;
              cy /= cnt;
              cz /= cnt;
            }
          }
          if (followValid && dt > 1e-5) {
            const k0 = Math.min(1, dt * 18);
            vx += ((cx - fx) / dt - vx) * k0;
            vy += ((cy - fy) / dt - vy) * k0;
            vz += ((cz - fz) / dt - vz) * k0;
          }
          fx = cx;
          fy = cy;
          fz = cz;
          followValid = true;
          if (noHero) followValid = false;
          const sp = Math.hypot(vx, vy, vz);
          const lo = st.minSpeed ?? 1.2;
          const hi = st.maxSpeed ?? 9;
          const gain = Math.min(1, Math.max(0, (sp - lo) / Math.max(0.01, hi - lo)));
          strength *= noHero ? 0 : gain;
          if (sp > 1e-3) {
            dx = vx / sp;
            dy = vy / sp;
            dz = vz / sp;
            if (st.flat) {
              // speed lines lie along the travel direction near the floor: never vertical
              dy *= 0.1;
              const nn = Math.hypot(dx, dy, dz) || 1;
              dx /= nn;
              dy /= nn;
              dz /= nn;
            }
          }
          ox = cx;
          oy = Math.max(0.15, cy);
          oz = cz;
          len = st.len * (0.5 + 0.5 * gain);
        } else if (st.follow) {
          strength = 0;
        }
        if (strength < 0.01) {
          streak.mesh.visible = false;
        } else {
          // lateral axis ⟂ heading and up; vertical axis ⟂ both
          let lx = -dz;
          let lz = dx;
          const ll = Math.hypot(lx, lz) || 1;
          lx /= ll;
          lz /= ll;
          const ux = dy * lz * -1; // (heading × lateral).x with lateral.y = 0
          const uy = dx * lz - dz * lx;
          const uz = dy * lx;
          const rate = st.rate ?? 1.6;
          for (let i = 0; i < nStreak; i++) {
            const seed = i + 1;
            const hA = hash(seed * 1.7);
            const hB = hash(seed * 3.1 + 5.0);
            const hC = hash(seed * 7.3 + 11.0);
            const phase = (clock * rate * (0.7 + 0.6 * hC) + hA) % 1;
            const life = Math.sin(Math.PI * phase);
            if (life < 0.04) continue;
            const lateral = (hB * 2 - 1) * st.spread;
            // lines are packed toward the heading axis: a fan, not a wall
            const lat = lateral * (0.35 + 0.65 * Math.abs(hB * 2 - 1));
            const vert = ((hC * 2 - 1) * (st.rise ?? 0.6)) * (0.5 + 0.5 * hA) * (st.flat ? 0.5 : 1);
            const trailLen = len * (0.55 + 0.9 * hA);
            // the tail slides backward from the anchor as the phase runs
            const back = phase * len * (1.2 + hC);
            const k = n * 4;
            streak.start.array[k] = ox - dx * back + lx * lat + ux * vert;
            streak.start.array[k + 1] = Math.max(0.05, oy - dy * back + uy * vert);
            streak.start.array[k + 2] = oz - dz * back + lz * lat + uz * vert;
            streak.start.array[k + 3] = trailLen * (0.4 + 0.6 * life);
            streak.dir.array[k] = dx;
            streak.dir.array[k + 1] = dy + (st.lift ?? 0) * (hC - 0.3);
            streak.dir.array[k + 2] = dz;
            streak.dir.array[k + 3] = (st.width ?? 0.05) * (0.55 + 0.9 * hB);
            streak.look.array[k] = strength * Math.pow(life, 0.8) * (0.6 + 0.4 * hA);
            streak.look.array[k + 1] = (st.heat ?? 0.9) * (0.7 + 0.3 * hB);
            streak.look.array[k + 2] = hA;
            streak.look.array[k + 3] = 0;
            n++;
          }
          streak.geometry.instanceCount = n;
          streak.start.needsUpdate = true;
          streak.dir.needsUpdate = true;
          streak.look.needsUpdate = true;
          streak.mesh.visible = n > 0;
        }
      } else {
        streak.mesh.visible = false;
        followValid = false;
      }

      /* — skid (a straight strip and/or concentric arcs; two may run at once) — */
      const placeSkid = (slot, sk) => {
        const mesh = slot.mesh;
        const mat = slot.material;
        if (!(sk && sk.on && sk.fade > 0.01)) {
          mesh.visible = false;
          return;
        }
        mesh.visible = true;
        const u = mat.uniforms;
        setRamp(u, s.ramp);
        u.uGlow.value = glow;
        u.uOpacity.value = opac;
        u.uMode.value = sk.mode ?? 0;
        u.uReveal.value = sk.reveal;
        u.uFade.value = sk.fade;
        u.uHeat.value = sk.heat ?? 1;
        u.uLanes.value = sk.lanes ?? 9;
        u.uSeed.value = (sk.seed || seedVal) + (slot === skidB ? 7.7 : 0);
        mesh.position.set(sk.x, sk.y ?? 0.035, sk.z);
        if ((sk.mode ?? 0) < 0.5) {
          // plane is centred: slide it half a length forward along the heading
          mesh.position.x += sk.dx * sk.length * 0.5;
          mesh.position.z += sk.dz * sk.length * 0.5;
          mesh.rotation.set(0, Math.atan2(sk.dx, sk.dz), 0);
          mesh.scale.set(sk.width, 1, sk.length);
        } else {
          mesh.rotation.set(0, 0, 0);
          mesh.scale.set(sk.radius * 2, 1, sk.radius * 2);
        }
      };
      placeSkid(skidA, s.skid);
      placeSkid(skidB, s.skid2);

      /* — afterimage chain — */
      if (ghost && s.ghost && s.ghost.on && ghostSource.visible) {
        const gs = s.ghost;
        const interval = gs.interval ?? 0.05;
        const life = gs.life ?? interval * nGhost;
        if (clock - shotAt >= interval) {
          shotAt = clock;
          head = (head + 1) % nGhost;
          born[head] = clock;
          shots++;
          ghostSource.updateWorldMatrix(true, false);
          const live = ghostSource.isInstancedMesh ? Math.min(perShot, ghostSource.count) : 1;
          for (let i = 0; i < perShot; i++) {
            if (i >= live) {
              ghost.setMatrixAt(head * perShot + i, _zeroM);
              continue;
            }
            if (ghostSource.isInstancedMesh) {
              ghostSource.getMatrixAt(i, _m);
              _m.premultiply(ghostSource.matrixWorld);
            } else _m.copy(ghostSource.matrixWorld);
            ghost.setMatrixAt(head * perShot + i, _m);
          }
          ghost.instanceMatrix.needsUpdate = true;
        }
        let any = false;
        for (let k = 0; k < nGhost; k++) {
          const age = (clock - born[k]) / life;
          // the newest shot still overlaps the live hero: hold it back a frame
          const fresh = k === head && clock - shotAt < interval * 0.5 ? 0 : Math.max(0, 1 - age);
          if (fresh > 0) any = true;
          const v = fresh * gs.strength;
          for (let i = 0; i < perShot; i++) {
            const o = (k * perShot + i) * 3;
            ghost.instanceColor.array[o] = v;
            ghost.instanceColor.array[o + 1] = v;
            ghost.instanceColor.array[o + 2] = v;
          }
        }
        ghost.instanceColor.needsUpdate = true;
        ghost.visible = any;
      } else if (ghost) {
        // keep fading what was recorded after the hero hides
        let any = false;
        for (let k = 0; k < nGhost; k++) {
          const life = (lastCfg?.ghost?.life ?? 0.4);
          const age = (clock - born[k]) / life;
          const fresh = Math.max(0, 1 - age) * (s.ghost ? s.ghost.strength : 0);
          if (fresh > 0) any = true;
          for (let i = 0; i < perShot; i++) {
            const o = (k * perShot + i) * 3;
            ghost.instanceColor.array[o] = fresh;
            ghost.instanceColor.array[o + 1] = fresh;
            ghost.instanceColor.array[o + 2] = fresh;
          }
        }
        ghost.instanceColor.needsUpdate = true;
        ghost.visible = any;
      }
    },

    hide() {
      streak.mesh.visible = false;
      skidA.mesh.visible = false;
      skidB.mesh.visible = false;
      if (ghost) ghost.visible = false;
    },

    dispose() {
      streak.geometry.dispose();
      streak.material.dispose();
      skidGeometry.dispose();
      skidA.material.dispose();
      skidB.material.dispose();
      if (ghost) {
        ghost.dispose();
        ghostMaterial.dispose();
      }
    }
  };
  return rig;
}

/** Convenience: unit heading from a cast direction on the floor plane. */
export function floorHeading(direction, out) {
  const l = Math.hypot(direction.x, direction.z) || 1;
  out.x = direction.x / l;
  out.z = direction.z / l;
  return out;
}
