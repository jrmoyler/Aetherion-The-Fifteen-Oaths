/**
 * The packs' inlaid rune circle, laid on the sandbox floor under a shot.
 *
 * In their own repos the gold rune ring is part of the marble floor shader
 * and spells light it through `ctx.runes` (`setGlow`, `setTint`, `setPulse`,
 * `reset`). The sandbox floor is its own, so the ring is drawn here instead: a
 * flat decal in the WebGPU layer, centred on the landing point of the shot
 * that is running, sampling the pack's own `RuneCircle` canvases and uniforms
 * exactly as the pack's `Ground` does (inlay mask × gold, plus the spell glow
 * and its halo). Only the light is drawn — the marble it is inlaid in is not
 * the sandbox's — so the ring is all but invisible at rest and blazes when a
 * spell lights it.
 */
import { Mesh, PlaneGeometry, MeshBasicNodeMaterial, AdditiveBlending, Color, Vector3 } from 'three/webgpu';
import { Fn, uniform, texture, uv, vec3, vec4, mix, clamp } from 'three/tsl';

export class RuneDecal {
  /**
   * @param {object} runes the pack's own RuneCircle (world/RuneCircle.js)
   * @param {number} layer the packs' VFX render layer
   */
  constructor(runes, layer) {
    this.runes = runes;
    const r = runes.uniforms;
    this.u = {
      baseColor: uniform(new Color()),
      restEmissive: uniform(0),
      glowColor: uniform(new Color()),
      glowIntensity: uniform(0),
      tintColor: uniform(new Color()),
      tintAmount: uniform(0),
      presence: uniform(0)
    };
    const u = this.u;
    const map = texture(r.uRuneMap.value);
    const glowMap = texture(r.uRuneGlowMap.value);

    const material = new MeshBasicNodeMaterial({ name: 'ShotRuneDecal' });
    material.transparent = true;
    material.depthWrite = false;
    material.blending = AdditiveBlending;
    material.fog = false;
    material.colorNode = Fn(() => {
      const st = uv();
      const rTex = map.sample(st);
      const rGlow = glowMap.sample(st);
      const mask = rTex.a;
      const halo = rGlow.a;
      const gold = mix(u.baseColor, u.tintColor, clamp(u.tintAmount, 0.0, 1.0)).mul(mix(0.75, 1.22, rTex.r));
      // Resting inlay, faint (the sandbox floor is not the pack's marble), plus the spell glow.
      const rest = gold.mul(u.restEmissive).mul(0.35).mul(mask.add(halo.mul(0.14)));
      const glow = u.glowColor.mul(u.glowIntensity).mul(mask.mul(1.15).add(halo.mul(0.42)));
      return vec4(rest.add(glow).mul(u.presence), 1.0);
    })();

    const extent = runes.extent ?? 5.9;
    this.mesh = new Mesh(new PlaneGeometry(extent * 2, extent * 2), material);
    this.mesh.name = 'ShotRuneDecal';
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.y = 0.004;
    this.mesh.renderOrder = -10;
    this.mesh.visible = false;
    this.mesh.layers.set(layer);
    this.centre = new Vector3();
  }

  /** Follow the running shot (or fade out when there is none). */
  sync(centre, active, dt) {
    const r = this.runes.uniforms;
    const u = this.u;
    u.baseColor.value.copy(r.uRuneBaseColor.value);
    u.restEmissive.value = r.uRuneRestEmissive.value;
    u.glowColor.value.copy(r.uRuneGlowColor.value);
    u.glowIntensity.value = r.uRuneGlowIntensity.value;
    u.tintColor.value.copy(r.uRuneTintColor.value);
    u.tintAmount.value = r.uRuneTintAmount.value;
    if (centre) this.mesh.position.set(centre.x, 0.004, centre.z);
    const target = active ? 1 : 0;
    const k = dt > 0 ? 1 - Math.exp(-dt * 6) : 1;
    u.presence.value += (target - u.presence.value) * k;
    this.mesh.visible = u.presence.value > 0.002;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
