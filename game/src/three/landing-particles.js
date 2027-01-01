// One reusable burst for the local player's foot contact. Positions are world
// units relative to touchdown and the existing surface state selects the medium.
import { guardEffects } from './fight-clarity.js';
import { BufferGeometry, Color, Float32BufferAttribute, Points, ShaderMaterial } from 'three';

export function createLandingParticles(ctx) {
  const count = Math.ceil(28 * (ctx.quality?.particles ?? 1));
  const directions = [], seeds = [];
  for (let i = 0; i < count; i++) {
    const angle = i * 2.399963;
    directions.push(Math.cos(angle), 0, Math.sin(angle));
    seeds.push((.29 + i * .618034) % 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(directions, 3));
  geometry.setAttribute('seed', new Float32BufferAttribute(seeds, 1));
  const uniforms = {
    age: {value: 0}, power: {value: 0}, wet: {value: 0},
    pixelScale: {value: 420}, tint: {value: new Color()},
  };
  const material = new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      attribute float seed;
      uniform float age, power, wet, pixelScale;
      varying float vSeed;
      void main() {
        vSeed = seed;
        float spread = .12 + (1.0 - exp(-age * 4.5)) * power * (.35 + seed * .8);
        vec3 p = position * spread;
        float dust = .08 + age * (.14 + seed * .35);
        float drop = max(.035, .08 + age * (1.4 + seed * 2.) * power - 5.0 * age * age);
        p.y = mix(dust, drop, wet);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float size = mix(.105 + age * .43, .045, wet) * (.65 + seed);
        gl_PointSize = clamp(pixelScale * size / max(1.0, -mv.z), 1.0, 48.0);
      }`,
    fragmentShader: `
      uniform vec3 tint;
      uniform float age, wet;
      varying float vSeed;
      void main() {
        vec2 delta = gl_PointCoord * 2.0 - 1.0;
        float edge = clamp(1.0 - dot(delta, delta), 0.0, 1.0);
        // Each puff is torn grain, more so as it thins; a wet one is a whole drop.
        vec2 g = delta * (3.1 + vSeed * 2.0) + vSeed * 17.0;
        float torn = .5 + .25 * sin(g.x * 1.9 + sin(g.y * 2.7)) + .25 * sin(g.y * 3.7 + sin(g.x * 4.3));
        float body = mix(smoothstep(.15 + age * .9, .6 + age * .9, edge * .75 + torn * .5), 1.0, wet);
        float alpha = edge * body * (1.0 - smoothstep(.04, .55, age)) * (.36 + wet * .45);
        if (alpha < .006) discard;
        gl_FragColor = vec4(tint * (.75 + vSeed * .42), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const particles = new Points(geometry, material);
  particles.name = 'LandingParticles';
  particles.frustumCulled = false;
  const stop = () => particles.removeFromParent();
  // A landing throws the most; a roll and a push-off scuff the same ground with less.
  const kick = ({x, y, z, impactSpeed}) => {
    if (![x, y, z, impactSpeed].every(Number.isFinite) || impactSpeed < 2.5) return;
    const surface = ctx.surface?.sample?.(x, z);
    const snow = (surface?.snow ?? 0) > .35;
    const wet = !snow && (surface?.wetness ?? 0) > .45;
    uniforms.power.value = Math.min(1.6, impactSpeed / 9);
    uniforms.wet.value = wet ? 1 : 0;
    uniforms.tint.value.set(snow ? '#d9e3e2' : wet ? '#99b4c3' : '#998979');
    // Dry ground goes up in its own colour; paving and rock keep their pale dust.
    const under = snow || wet ? null : ctx.surface?.under?.(x, z);
    if (under && under.kind !== 'none') uniforms.tint.value.copy(under.colour);
    uniforms.pixelScale.value = (ctx.renderer?.domElement?.height ?? 720) * .7;
    uniforms.age.value = 0;
    particles.position.set(x, y + .02, z);
    ctx.scene.add(guardEffects(particles));
  };
  const offs = [['player:land', null], ['player:dodge', 5.5], ['player:jump', 3.4]].map(([type, force]) => ctx.bus?.on?.(type, (p) => { if (!p?.air) kick(force ? { ...p, impactSpeed: force } : p); }));
  return {
    update(dt) {
      if (!particles.parent) return;
      uniforms.age.value += dt;
      if (uniforms.age.value >= .55) stop();
    },
    stop,
    dispose() { for (const off of offs) off?.(); stop(); geometry.dispose(); material.dispose(); },
  };
}
