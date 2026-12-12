import {
  Group,
  Mesh,
  PlaneGeometry,
  MeshBasicMaterial,
  OrthographicCamera,
  RenderTarget,
  QuadMesh,
  NodeMaterial,
  Color,
  Vector2
} from 'three/webgpu';
import { Fn, float, vec2, vec4, uv, clamp, depth, texture, uniform } from 'three/tsl';
import { settings } from '../config/settings.js';
import { LAYER } from '../core/Layers.js';

/** Exact 9-tap separable Gaussian weights matching HorizontalBlurShader / VerticalBlurShader. */
const BLUR_TAPS = [
  [-4.0, 0.051],
  [-3.0, 0.0918],
  [-2.0, 0.12245],
  [-1.0, 0.1531],
  [0.0, 0.1633],
  [1.0, 0.1531],
  [2.0, 0.12245],
  [3.0, 0.0918],
  [4.0, 0.051]
];

function createBlurMaterial(srcTexture, stepX, stepY, label) {
  const mat = new NodeMaterial();
  mat.name = label;
  mat.depthTest = false;
  mat.depthWrite = false;
  mat.fog = false;
  mat.lights = false;
  mat.toneMapped = false;

  const tDiffuse = texture(srcTexture);
  const uStep = uniform(new Vector2(stepX, stepY));

  mat.fragmentNode = Fn(() => {
    const vUv = uv();
    const uvMin = vec2(0.0);
    const uvMax = vec2(1.0);
    const sum = vec4(0.0).toVar();

    for (let i = 0; i < BLUR_TAPS.length; i++) {
      const [offset, weight] = BLUR_TAPS[i];
      const sampleUv =
        offset === 0.0 ? vUv : clamp(vUv.add(uStep.mul(offset)), uvMin, uvMax);
      sum.addAssign(tDiffuse.sample(sampleUv).mul(weight));
    }

    return sum;
  })();

  mat._uStep = uStep;
  return mat;
}

/**
 * Soft contact shadows.
 *
 * Cascaded shadow maps handle the sun, but they cannot resolve the tight,
 * ambient-occlusion-like darkening right under the character's feet. This
 * renders the character's depth from below into a small render target, blurs it
 * twice and projects it onto the ground — the standard "contact shadow" trick,
 * costing five 256px passes per frame.
 */
export class ContactShadows {
  constructor(renderer, { size = 5.5, resolution = 256, height = 3.2, blur = 2.4 } = {}) {
    this.renderer = renderer;
    this.size = size;
    this.blurAmount = blur;
    this._resolution = resolution;

    this.group = new Group();
    this.group.position.y = 0.015;

    this.renderTarget = new RenderTarget(resolution, resolution, {
      depthBuffer: true,
      stencilBuffer: false,
      samples: 0
    });
    this.renderTarget.texture.generateMipmaps = false;
    this.renderTarget.texture.name = 'ContactShadowTarget';

    this.renderTargetBlur = new RenderTarget(resolution, resolution, {
      depthBuffer: false,
      stencilBuffer: false,
      samples: 0
    });
    this.renderTargetBlur.texture.generateMipmaps = false;
    this.renderTargetBlur.texture.name = 'ContactShadowBlur';

    // Rotate -PI/2 around X so the catcher faces +Y naturally and its UV matches
    // WebGPU's top-left RenderTarget origin (world +Z -> ndcY=+1 -> v=0; world -Z -> v=1).
    const planeGeometry = new PlaneGeometry(size, size).rotateX(-Math.PI / 2);

    this.plane = new Mesh(
      planeGeometry,
      new MeshBasicMaterial({
        map: this.renderTarget.texture,
        transparent: true,
        opacity: settings.environment.contactShadow,
        depthWrite: false,
        toneMapped: false
      })
    );
    this.plane.name = 'ContactShadowCatcher';
    this.plane.renderOrder = 1;
    this.plane.layers.set(LAYER.WORLD);
    this.group.add(this.plane);

    this.shadowCamera = new OrthographicCamera(-size / 2, size / 2, size / 2, -size / 2, 0, height);
    this.shadowCamera.rotation.x = Math.PI / 2;
    // Only objects explicitly flagged as contact-shadow casters (the character)
    // are captured — otherwise the floor would occlude itself.
    this.shadowCamera.layers.set(LAYER.CONTACT);
    this.group.add(this.shadowCamera);

    // Depth -> alpha override material: near (feet, y=0) -> alpha=darkness, far (height) -> 0.
    // NodeMaterial.setupPosition() automatically preserves SkinnedMesh/InstancedMesh transforms.
    const uDarkness = uniform(0.8);
    this.depthMaterial = new NodeMaterial();
    this.depthMaterial.name = 'ContactShadowDepth';
    this.depthMaterial.depthTest = false;
    this.depthMaterial.depthWrite = false;
    this.depthMaterial.fog = false;
    this.depthMaterial.lights = false;
    this.depthMaterial.toneMapped = false;
    this.depthMaterial.fragmentNode = Fn(() => {
      const alpha = float(1.0).sub(clamp(depth, 0.0, 1.0)).mul(uDarkness);
      return vec4(0.0, 0.0, 0.0, alpha);
    })();
    this.depthMaterial.userData.darkness = uDarkness;

    // 4 dedicated separable 9-tap blur passes (2 x H+V) via fullscreen QuadMesh.
    const step1 = blur / resolution;
    const step2 = (blur * 0.35) / resolution;
    this._blurQuad = new QuadMesh();
    this._blurQuad.name = 'ContactShadowBlurQuad';
    this._blurPasses = [
      {
        mat: createBlurMaterial(this.renderTarget.texture, step1, 0, 'ContactShadowBlurH1'),
        target: this.renderTargetBlur,
        axis: 'x',
        scale: 1.0
      },
      {
        mat: createBlurMaterial(this.renderTargetBlur.texture, 0, step1, 'ContactShadowBlurV1'),
        target: this.renderTarget,
        axis: 'y',
        scale: 1.0
      },
      {
        mat: createBlurMaterial(this.renderTarget.texture, step2, 0, 'ContactShadowBlurH2'),
        target: this.renderTargetBlur,
        axis: 'x',
        scale: 0.35
      },
      {
        mat: createBlurMaterial(this.renderTargetBlur.texture, 0, step2, 'ContactShadowBlurV2'),
        target: this.renderTarget,
        axis: 'y',
        scale: 0.35
      }
    ];

    this._clearColor = new Color();
  }

  /** Keep the shadow catcher under the character. */
  setPosition(x, z) {
    this.group.position.x = x;
    this.group.position.z = z;
  }

  render(scene) {
    const gl = this.renderer.gl;
    const strength = settings.environment.contactShadow;
    this.plane.material.opacity = strength;
    if (strength <= 0.001) return;

    const previousBackground = scene.background;
    const previousOverride = scene.overrideMaterial;
    const previousTarget = gl.getRenderTarget();
    const previousAutoClear = gl.autoClear;
    gl.getClearColor(this._clearColor);
    const previousAlpha = gl.getClearAlpha();

    scene.background = null;
    scene.overrideMaterial = this.depthMaterial;
    this.plane.visible = false;
    gl.autoClear = true;

    gl.setRenderTarget(this.renderTarget);
    // Clear to *transparent* black: the catcher plane samples this texture
    // directly, so an opaque clear would paint a black square on the ground.
    // The blur passes below inherit the same clear for the same reason.
    gl.setClearColor(0x000000, 0);
    gl.render(scene, this.shadowCamera);

    scene.overrideMaterial = previousOverride;

    const invRes = 1 / this._resolution;
    for (let i = 0; i < this._blurPasses.length; i++) {
      const pass = this._blurPasses[i];
      const delta = this.blurAmount * pass.scale * invRes;
      if (pass.axis === 'x') pass.mat._uStep.value.set(delta, 0);
      else pass.mat._uStep.value.set(0, delta);
      this._blurQuad.material = pass.mat;
      gl.setRenderTarget(pass.target);
      this._blurQuad.render(gl);
    }

    gl.setClearColor(this._clearColor, previousAlpha);
    gl.autoClear = previousAutoClear;
    gl.setRenderTarget(previousTarget);
    scene.background = previousBackground;
    this.plane.visible = true;
  }

  dispose() {
    this.renderTarget.dispose();
    this.renderTargetBlur.dispose();
    this.plane.geometry.dispose();
    this.plane.material.dispose();
    this.depthMaterial.dispose();
    for (let i = 0; i < this._blurPasses.length; i++) {
      this._blurPasses[i].mat.dispose();
    }
  }
}
