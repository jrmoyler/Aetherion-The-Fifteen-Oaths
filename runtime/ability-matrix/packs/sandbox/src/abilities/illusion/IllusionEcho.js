import {
  Color,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  ShaderMaterial,
  Vector3
} from 'three';
import { LAYER } from '../../core/Layers.js';
import { frame } from '../../core/FrameUniforms.js';
import { settings } from '../../config/settings.js';

/**
 * ILLUSION ECHO — the element's signature, shared only by Illusion casts.
 *
 * An illusion is a thing seen twice, wrongly. Every hero mesh a cast hands to
 * `installEcho` gets two ghosts that wear *the same shader, the same uniforms
 * and the same geometry* as the hero (so they always agree with it, bent,
 * dissolved or instanced), re-graded in the fragment stage:
 *
 *   - **cyan ghost**  — pushed one way along the cast's lateral axis,
 *   - **magenta ghost** — pushed the other way and trailing 0.2 s behind
 *     (an afterimage), only for plain meshes (instanced heroes cannot lag).
 *
 * Together they are a misregistered chromatic double-image. Both are
 * desaturated toward their tint, crossed by a rolling scanline, flickering on
 * a hashed clock and, in the vertex stage, **torn**: bands of the picture
 * slide sideways a few centimetres like a bad signal. The split breathes —
 * wide when the cast is fresh, closing toward registration at the impact,
 * and spiking in short *glitch bursts* so reality visibly slips.
 *
 * Nothing is allocated per frame; the ghosts are built once, hidden with the
 * hero and freed with the cast. Settings (all optional, read live from
 * `settings[id]`): `echoSplit` (m), `echoAlpha`, `echoTear`, `echoGlitch`.
 */

const CYAN = new Color('#3ff0ff');
const MAGENTA = new Color('#ff4fd8');

const _off = new Matrix4();
const _tmp = new Matrix4();
const _v = new Vector3();
const HISTORY = 8;

const VERT_WRAP = /* glsl */ `
uniform float uEchoT;
uniform float uEchoTear;
uniform float uEchoSeed;
uniform float uEchoBands;
void main() {
  echoSrcVMain();
  vec2 ndc = gl_Position.xy / max(gl_Position.w, 0.0001);
  float band = floor(ndc.y * uEchoBands + uEchoSeed * 13.0);
  float tick = floor(uEchoT * 9.0);
  float h = fract(sin(band * 12.9898 + tick * 78.233 + uEchoSeed * 37.7) * 43758.5453);
  float torn = step(1.0 - uEchoTear, h);
  gl_Position.x += (fract(h * 7.31) - 0.5) * 0.16 * torn * gl_Position.w;
}
`;

const FRAG_WRAP = /* glsl */ `
uniform float uEchoT;
uniform float uEchoAlpha;
uniform float uEchoSeed;
uniform vec3 uEchoTint;
void main() {
  echoSrcFMain();
  vec4 c = gl_FragColor;
  float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
  vec3 g = mix(vec3(l), c.rgb, 0.18) * 0.45 + uEchoTint * (0.22 + min(l, 1.6) * 1.15);
  float scan = 0.72 + 0.28 * step(0.5, fract(gl_FragCoord.y * 0.22 - uEchoT * 2.4));
  float fl = fract(sin(floor(uEchoT * 13.0) * 91.7 + uEchoSeed * 53.1) * 43758.5453);
  float flick = 0.45 + 0.55 * step(0.18, fl);
  gl_FragColor = vec4(g * scan, clamp(max(c.a, 0.0) * uEchoAlpha * flick, 0.0, 1.0));
}
`;

function wrapMain(src, name) {
  // The first `void main()` is the hero's; rename it and bolt ours after it.
  return src.replace(/void\s+main\s*\(\s*\)/, `void ${name}()`);
}

function ghostMaterial(source, tint, seed) {
  if (!source.isShaderMaterial) {
    const m = new MeshBasicMaterial({
      color: tint,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      side: DoubleSide,
      toneMapped: false
    });
    m.userData.echoBasic = true;
    return m;
  }
  const uniforms = Object.assign({}, source.uniforms, {
    uEchoT: { value: 0 },
    uEchoTear: { value: 0.2 },
    uEchoSeed: { value: seed },
    uEchoBands: { value: 34 },
    uEchoAlpha: { value: 0.3 },
    uEchoTint: { value: tint.clone() }
  });
  const m = new ShaderMaterial({
    uniforms,
    vertexShader: wrapMain(source.vertexShader, 'echoSrcVMain') + VERT_WRAP,
    fragmentShader: wrapMain(source.fragmentShader, 'echoSrcFMain') + FRAG_WRAP,
    defines: Object.assign({}, source.defines),
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: NormalBlending,
    side: DoubleSide,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  m.extensions = source.extensions;
  return m;
}

class EchoGhost {
  constructor(source, kind, seed) {
    this.source = source;
    this.kind = kind; // 0 cyan lead, 1 magenta lag
    const mat = ghostMaterial(source.material, kind ? MAGENTA : CYAN, seed);
    let mesh;
    if (source.isInstancedMesh) {
      mesh = new InstancedMesh(source.geometry, mat, source.count);
      mesh.instanceMatrix = source.instanceMatrix; // shared: the ghost *is* the hero's pose
      mesh.count = source.count;
    } else {
      mesh = new Mesh(source.geometry, mat);
    }
    mesh.layers.set(LAYER.VFX);
    mesh.renderOrder = (source.renderOrder || 0) + 1;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.visible = false;
    mesh.name = 'IllusionEcho';
    (source.parent || null)?.add(mesh);
    this.mesh = mesh;
    this.material = mat;
    this.history = source.isInstancedMesh ? null : new Float32Array(16 * HISTORY);
    this.filled = 0;
    this.head = 0;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.material.dispose();
  }
}

export class IllusionEcho {
  /**
   * @param {object} ability  the cast (reads `.side`, `.id`)
   * @param {string} id       settings key
   * @param {import('three').Object3D[]} sources hero meshes to ghost
   */
  constructor(ability, id, sources) {
    this.ability = ability;
    this.id = id;
    this.ghosts = [];
    this.seed = 0;
    sources.forEach((src, i) => {
      if (!src || !src.material || Array.isArray(src.material)) return;
      this.ghosts.push(new EchoGhost(src, 0, i * 0.37 + 0.11));
      this.ghosts.push(new EchoGhost(src, 1, i * 0.37 + 0.71));
    });
  }

  update() {
    const c = settings[this.id] || {};
    const g = settings.global;
    const t = frame.uTime.value;
    // The double-image is the element's signature, so it is drawn wide and strong enough to read at play distance.
    const split = (c.echoSplit ?? 0.45) * 1.7;
    const alpha = Math.min(0.5, (c.echoAlpha ?? 0.34) * 1.45) * g.opacity;
    const tear = (c.echoTear ?? 0.16) * 1.35;
    const glitch = c.echoGlitch ?? 1;
    // Breathing split, plus hashed glitch bursts that throw the images apart.
    const breathe = 0.55 + 0.45 * Math.sin(t * 1.7);
    const tick = Math.floor(t * 3.0);
    const burstH = Math.abs(Math.sin(tick * 12.9898) * 43758.5453) % 1;
    const burst = burstH > 0.72 ? 1 + 2.2 * glitch * (1 - ((t * 3.0) % 1)) : 1;
    const d = split * breathe * burst;
    const side = this.ability.side;

    for (let i = 0; i < this.ghosts.length; i++) {
      const gh = this.ghosts[i];
      const src = gh.source;
      const vis = src.visible;
      gh.mesh.visible = vis;
      if (gh.mesh.geometry !== src.geometry) gh.mesh.geometry = src.geometry;
      if (!vis) {
        gh.filled = 0;
        continue;
      }
      if (src.isInstancedMesh) {
        gh.mesh.count = src.count;
        gh.mesh.matrix.identity();
      } else {
        if (src.matrixAutoUpdate) src.updateMatrix();
        gh.mesh.matrix.copy(src.matrix);
      }
      let lag = 0;
      if (gh.history) {
        // Record the hero's pose; the magenta ghost wears the one from 6 frames ago.
        gh.history.set(src.matrix.elements, gh.head * 16);
        gh.head = (gh.head + 1) % HISTORY;
        if (gh.filled < HISTORY) gh.filled++;
        if (gh.kind === 1 && gh.filled >= HISTORY) {
          _tmp.fromArray(gh.history, gh.head * 16);
          gh.mesh.matrix.copy(_tmp);
          lag = 1;
        }
      }
      const dir = gh.kind === 0 ? 1 : -1.35;
      _v.copy(side).multiplyScalar(d * dir);
      _off.makeTranslation(_v.x, _v.y + 0.02 * dir, _v.z);
      gh.mesh.matrix.premultiply(_off);
      gh.mesh.matrixWorldNeedsUpdate = true;
      const u = gh.material.uniforms;
      if (u) {
        u.uEchoT.value = t + gh.kind * 0.37;
        u.uEchoAlpha.value = alpha * (gh.kind ? 0.8 : 1) * (1 - 0.3 * lag);
        u.uEchoTear.value = tear * (burst > 1 ? 2.4 : 1);
      } else {
        gh.material.opacity = alpha * 0.8;
      }
    }
  }

  hide() {
    for (const gh of this.ghosts) {
      gh.mesh.visible = false;
      gh.filled = 0;
    }
  }

  dispose() {
    for (const gh of this.ghosts) gh.dispose();
    this.ghosts.length = 0;
  }
}

/**
 * Give a freshly-constructed cast an echo. Call in the cast's constructor
 * right after `super(...)`; `pickSources(ability)` returns the hero meshes.
 * Wraps the instance's phase hooks, so the cast's own methods are untouched.
 */
export function installEcho(ability, id, pickSources) {
  const echo = new IllusionEcho(ability, id, pickSources(ability));
  const onTravel = ability.onTravel;
  const onFade = ability.onFade;
  const onDestroy = ability.onDestroy;
  const dispose = ability.dispose;
  ability.onTravel = function echoTravel(dt) {
    onTravel.call(ability, dt);
    echo.update();
  };
  ability.onFade = function echoFade(dt, t) {
    onFade.call(ability, dt, t);
    echo.update();
  };
  ability.onDestroy = function echoDestroy() {
    echo.hide();
    onDestroy.call(ability);
  };
  ability.dispose = function echoDispose() {
    echo.dispose();
    dispose.call(ability);
  };
  ability.echo = echo;
  return echo;
}

/** Editor sliders for the echo, under a cast's existing folder. */
export function addEchoEditor(folder, c, Editor) {
  const f = typeof folder.addFolder === 'function' ? folder.addFolder('Illusion echo') : folder;
  Editor.range(f, c, 'echoSplit', 0, 1.5, 0.01, 'ghost split (m)');
  Editor.range(f, c, 'echoAlpha', 0, 1, 0.01, 'ghost opacity');
  Editor.range(f, c, 'echoTear', 0, 0.6, 0.01, 'signal tear');
  Editor.range(f, c, 'echoGlitch', 0, 3, 0.05, 'glitch bursts');
  return f;
}

export const ECHO_DEFAULTS = Object.freeze({ echoSplit: 0.45, echoAlpha: 0.34, echoTear: 0.16, echoGlitch: 1 });
