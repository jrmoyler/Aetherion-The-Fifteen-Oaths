// Each primary shard casts a split spectrum onto the floor. The footprint is
// projected from its current tip, so it tracks shatter, lean and settling.
import { AdditiveBlending, DoubleSide, DynamicDrawUsage, InstancedMesh, Matrix4, Object3D, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { LAYER } from '../../core/Layers.js';
import { frame } from '../../core/FrameUniforms.js';
import { settings } from '../../config/settings.js';
import { NeedleGlassAbility } from './NeedleGlassAbility.js';

const model = new Matrix4(), place = new Object3D(), foot = new Vector3(), tip = new Vector3();

export class NeedleGlassWithCaustics extends NeedleGlassAbility {
  createShaders() {
    super.createShaders();
    const material = new ShaderMaterial({
      uniforms: { clock: frame.uTime, strength: { value: 1 } },
      vertexShader: `varying vec2 facet;
        void main(){facet=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float clock,strength;varying vec2 facet;
        void main(){
          float y=facet.y,x=facet.x-.5;
          float spread=.02+.22*y*y;
          float curl=.075*sin(11.*y+clock*1.2)*y;
          float width=.023+.061*y;
          vec3 offset=(x-curl-vec3(-spread,0.,spread))/width;
          vec3 bands=exp(-offset*offset);
          vec3 color=bands.x*vec3(.85,.25,.68)+bands.y*vec3(.61,.50,1.2)+bands.z*vec3(.16,.73,.96);
          float taper=sin(3.14159*y)*(.55+.45*pow(.5+.5*cos(17.*y-2.3*clock),2.));
          gl_FragColor=vec4(color,strength*taper);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      blending: AdditiveBlending, transparent: true, side: DoubleSide, depthWrite: false, forceSinglePass: true,
    });
    // UV.y increases downrange from the shard foot.
    const panel = new PlaneGeometry(1, 1).rotateX(Math.PI / 2).translate(0, 0, .5);
    const mesh = new InstancedMesh(panel, material, this.glass.instanceMatrix.count);
    mesh.name = 'Needle Glass split caustics';
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.layers.set(LAYER.VFX);
    mesh.renderOrder = 3;
    mesh.count = 0;
    this.caustics = mesh;
    this.group.add(mesh);
  }
  onSpawn() {
    super.onSpawn();
    this.caustics.count = 0;
  }
  update(dt) {
    super.update(dt);
    const mesh = this.caustics, light = frame.uLightDir.value;
    mesh.count = 0;
    mesh.visible = this.isActive && this.glass.visible && this.phase !== 'travel';
    if (!mesh.visible) return;
    for (let i = 0; i < this.glass.count; i++) {
      this.glass.getMatrixAt(i, model);
      foot.setFromMatrixPosition(model);
      tip.set(0, 1, 0).applyMatrix4(model);
      if (tip.y < .22 || tip.y - foot.y < .18) continue;
      const projection = Math.min(4.3, tip.y / Math.max(.32, light.y));
      const dx = tip.x - light.x * projection - foot.x, dz = tip.z - light.z * projection - foot.z;
      const radius = Math.hypot(model.elements[0], model.elements[1], model.elements[2]);
      place.position.set(foot.x, .046, foot.z);
      place.rotation.y = Math.atan2(dx, dz);
      place.scale.set(Math.min(1.45, radius * 2.8 + .35), 1, Math.min(4.5, Math.hypot(dx, dz) + .45));
      place.updateMatrix();
      mesh.setMatrixAt(mesh.count++, place.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.material.uniforms.strength.value = settings.global.glow * settings.global.opacity *
      Math.min(1, this.config.glassGlow) * Math.max(0, 1 - this.fadeTime / Math.max(.001, this.fadeDuration));
  }
  dispose() {
    this.caustics.geometry.dispose();
    this.caustics.material.dispose();
    this.caustics.dispose();
    super.dispose();
  }
}
