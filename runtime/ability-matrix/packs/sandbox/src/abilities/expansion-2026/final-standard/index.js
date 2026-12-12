import { AdditiveBlending, Color, CylinderGeometry, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { Ability as BaseAbility } from '../../Ability.js';
import { installVoidIdentity } from '../../void-identity/VoidRigs.js';
import { settings } from '../../../config/settings.js';
import { LAYER } from '../../../core/Layers.js';
import { noiseGLSL } from '../../../shaders/lib/noise.glsl.js';
import { ExpansionAtmosphere, addCommonEditorControls, prefersReducedMotion } from '../ExpansionAtmosphere.js';
import { bindExpansionCombat } from '../StandaloneCombat.js';
import { impactForce } from '../ImpactForce.js';
import { engravings } from './finishes.js';
import { createForm } from './forms.js';
import { makeFieldResponse } from './responses.js';
import { makeReturnedShots, updateReturnedShots } from './returnedShots.js';
import { clearRule, rules } from './rules.js';
import { installForceImpact } from '../../force-identity/ForceImpact.js';

const entries = [
  [
    'lithicMomentum',
    'Lithic Momentum',
    'earth',
    ['#23201e', '#5a544d', '#a89d8c'],
    4.4,
    14,
    1.65,
    'A basalt wheel gathers mass with each metre. The rolling edge hits once per body.',
  ],
  [
    'diamondRemembrance',
    'Diamond Remembrance',
    'crystal',
    ['#25466f', '#6bb4ce', '#798fbb'],
    3.5,
    18,
    2.7,
    'The crystal records impacts inside its facets, then strikes the recorded locations again.',
  ],
  [
    'antiphase',
    'Antiphase',
    'sound',
    ['#4f8d82', '#83cbb4', '#dbffe7'],
    3.6,
    18,
    3.1,
    'Twin forks cancel up to two incoming drill or duel line attacks that enter their field.',
  ],
  [
    'daybreakExposure',
    'Daybreak Exposure',
    'light',
    ['#b8923f', '#ffe9a8', '#ffffff'],
    3.4,
    21,
    2.1,
    'A solar aperture resolves on the nearest enemy. A precisely centred exposure deals more damage.',
  ],
  [
    'absolution',
    'Absolution',
    'holy',
    ['#614338', '#dabd77', '#fffcdb'],
    4.2,
    17,
    2.65,
    'The chalice converts up to three hostile ailments on each allied UCSM actor in its circle into shielding.',
  ],
  [
    'lagrangeTrap',
    'Lagrange Trap',
    'gravity',
    ['#38334c', '#9868ba', '#bdc6df'],
    3.7,
    17,
    3.2,
    'Incoming drill or duel line attacks enter orbit, then return to the source position.',
  ],
  [
    'spatialExcision',
    'Spatial Excision',
    'void',
    ['#665073', '#9978ae', '#bdc6f0'],
    3.8,
    21,
    3.15,
    'A rift severs incoming drill or duel lines. The seam cuts crossing enemies and blocks the duelling wizard.',
  ],
  [
    'paradoxAudience',
    'Paradox Audience',
    'illusion',
    ['#372e40', '#946a88', '#d2dae7'],
    4.2,
    17,
    3.45,
    'Three masked witnesses trade places. Inside the ring, a mask draws the opposing wizard or drill attacker’s aim.',
  ],
  [
    'inertiaVerdict',
    'Inertia Verdict',
    'force',
    ['#444453', '#846147', '#cea573'],
    3.6,
    18,
    3.45,
    'Directional rails constrain the duelling wizard. Other enemies moving across the rails receive a single impulse.',
  ],
];

const floorVertex =
  'varying vec2 vUv;void main(){vUv=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const floorFragment = (index) => `
${noiseGLSL}
varying vec2 vUv;
uniform vec3 uColor, uCore, uDeep;
uniform float uTime, uAlpha, uSides, uPulse, uGlow;
float line(float d,float width){return 1.-smoothstep(width,width+.016,abs(d));}
void main(){
  vec2 p=vUv;
  float r=length(vUv), a=atan(vUv.y,vUv.x);
  if(r>1.0)discard;
  float n1=fbm3(vec3(vUv*2.8,uTime*.35));
  float n2=fbm3(vec3(vUv*5.6+vec2(n1*.65,-n1*.55),uTime*.55));
  float swirl=fbm3(vec3(vec2(cos(a*2.+uTime*.6),sin(a*2.+uTime*.6))*r*3.0,uTime*.4));
  float bodyMask=smoothstep(1.0,.32,r+n1*.16);
  float innerCrater=smoothstep(.68,.08,r+n2*.12);
  float cracks=smoothstep(.56,.82,abs(n2*2.-1.))*smoothstep(.95,.18,r);
  float rimBand=exp(-18.*(r-.82+n1*.06)*(r-.82+n1*.06))*(.55+.45*swirl);
  ${engravings[index]}
  float engraved=motif*smoothstep(.94,.55,r)*.78;
  float dr=r-(.15+fract(uTime*1.35)*.82);
  float shock=uPulse*exp(-38.*dr*dr);
  float field=clamp(innerCrater*.48+cracks*.58+rimBand*.72+engraved*.68+shock*1.25,0.,1.5);
  vec3 col=mix(uDeep,uColor,smoothstep(.08,.58,field));
  col=mix(col,uCore,smoothstep(.52,1.15,field+uPulse*.35));
  col*=1.0+uGlow*.42*smoothstep(.45,1.2,field);
  col=clamp(col,vec3(0.),vec3(6.));
  float alpha=uAlpha*clamp(bodyMask*.62+field*.55,0.,.92)*smoothstep(1.0,.74,r+n1*.08);
  if(alpha<.008)discard;
  gl_FragColor=vec4(col,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const auraVertex = `
varying vec2 vUv;
varying vec3 vNormalV, vViewDir;
uniform float uTime, uPulse;
void main(){
  vUv=uv;
  vec3 pos=position;
  float swell=1.0+0.14*sin(uv.y*3.14159)+0.16*uPulse;
  float twist=uv.y*1.4-uTime*1.1;
  pos.xz*=swell;
  pos.x+=sin(twist)*0.08*uv.y;
  pos.z+=cos(twist)*0.08*uv.y;
  vec4 mv=modelViewMatrix*vec4(pos,1.0);
  vNormalV=normalMatrix*normal;
  vViewDir=-mv.xyz;
  gl_Position=projectionMatrix*mv;
}`;

const auraFragment = `
${noiseGLSL}
varying vec2 vUv;
varying vec3 vNormalV, vViewDir;
uniform vec3 uColor, uCore, uDeep;
uniform float uTime, uAlpha, uPulse, uGlow;
void main(){
  vec3 nV=vNormalV/max(length(vNormalV),1e-4);
  vec3 vV=vViewDir/max(length(vViewDir),1e-4);
  float fresnel=pow(clamp(1.0-abs(dot(nV,vV)),0.0,1.0),1.8);
  float wisps=fbm3(vec3(vUv.x*5.0,vUv.y*3.2-uTime*1.35,uTime*.45));
  float streaks=smoothstep(.35,.82,wisps);
  float vertical=smoothstep(0.0,.18,vUv.y)*smoothstep(1.0,.28,vUv.y);
  float edgeGlow=(fresnel*.75+.25)*streaks*vertical*(.75+.65*uPulse);
  vec3 col=mix(uDeep,uColor,smoothstep(.1,.55,wisps));
  col=mix(col,uCore,smoothstep(.55,.95,streaks+fresnel*.35+uPulse*.3));
  col=clamp(col*(.85+uGlow*.65),vec3(0.),vec3(6.));
  float a=clamp(uAlpha*edgeGlow*.68,0.,1.);
  if(a<.008)discard;
  gl_FragColor=vec4(col,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// [preset key, editor label, default, minimum, maximum, step]. Both the
// editor and the portable preset are derived from the same authoring values.
const tuning = {
  lithicMomentum: [
    ['wheelWidth', 'Initial contact radius (m)', 0.52, 0.2, 1.1, 0.01],
    ['massGain', 'Damage gained per metre', 0.07, 0.01, 0.18, 0.005],
  ],
  diamondRemembrance: [
    ['replayPhase', 'Replay point (fraction of duration)', 0.48, 0.2, 0.85, 0.01],
    ['echoRadius', 'Memory contact radius (m)', 1.55, 0.45, 3.2, 0.05],
  ],
  antiphase: [
    ['cancelLimit', 'Cancellations per cast', 2, 1, 4, 1],
    ['forkFrequency', 'Fork oscillation (rad/s)', 10, 3, 20, 0.25],
  ],
  daybreakExposure: [
    ['focusPhase', 'Focus time (fraction of duration)', 0.28, 0.08, 0.75, 0.01],
    ['precisionBonus', 'Perfect centre bonus damage', 0.82, 0.2, 1.4, 0.02],
  ],
  absolution: [
    ['cleanseLimit', 'Ailments removed per ally', 3, 1, 4, 1],
    ['shieldPerAilment', 'Shield per ailment', 0.32, 0.1, 0.65, 0.01],
  ],
  lagrangeTrap: [
    ['orbitSeconds', 'Hold before returning (s)', 0.54, 0.2, 1.25, 0.01],
    ['captureLimit', 'Orbit capacity', 3, 1, 4, 1],
  ],
  spatialExcision: [
    ['cutWidth', 'Contact half-width (m)', 0.32, 0.12, 0.65, 0.01],
    ['seamDamage', 'Seam crossing damage', 1.1, 0.4, 1.6, 0.05],
  ],
  paradoxAudience: [
    ['maskInterval', 'Delay between decoys (s)', 0.48, 0.2, 1.2, 0.01],
    ['audienceRadius', 'Mask orbit radius (m)', 1.24, 0.7, 2.2, 0.02],
  ],
  inertiaVerdict: [
    ['driftLimit', 'Permitted transverse travel (m)', 0.48, 0.15, 1.3, 0.01],
    ['verdictForce', 'Crossing impulse multiplier', 1.65, 0.6, 2.7, 0.05],
  ],
};

function candidate([id, label, element, palette, radius, speed, lifetime, hint], index) {
  const uid = 'matrix-expansion/' + label.toLowerCase().replaceAll(' ', '-');
  const config = {
    id,
    meta: {
      label,
      element,
      icon: 'icons/expansion/' + uid.split('/')[1] + '.png',
      accent: palette[1],
      cast: id === 'lithicMomentum' ? 'line' : 'zone',
      hint,
    },
    settings: {
      range: 18,
      minRange: id === 'absolution' || id === 'paradoxAudience' ? 0 : 1.2,
      speed,
      cooldown: 5.5,
      castAnim: index % 2 ? 'cast1' : 'cast2',
      lifetime,
      zoneRadius: radius,
      lightColor: palette[1],
      lightIntensity: 3.2,
      lightRadius: 8.5,
      hitImpulse: 6.4,
      hitLift: 3.1,
      hitSpin: 1.3,
      heroScale: 1,
      fade: 0.55,
      floorStrength: 1,
      ...Object.fromEntries(tuning[id].map(([key, , value]) => [key, value])),
      accent: palette[1],
    },
  };
  class Ability extends BaseAbility {
    constructor(ctx) {
      super(id, ctx);
      this.uid = uid;
      this.rule = rules[id];
      // Void identity: a lens-shaped black rift with peeled flaps for Spatial Excision.
      if (id === 'spatialExcision') installVoidIdentity(this, 'excision');
    }
    get handlesOwnHits() {
      return true;
    }
    get impactDuration() {
      return this.config.lifetime * settings.global.lifetime;
    }
    get fadeDuration() {
      return this.config.fade * settings.global.lifetime;
    }
    createShaders() {
      this.form = createForm(id, palette);
      this.response = makeFieldResponse(id, palette);
      this.group.add(this.form.group, this.response);
      if (id === 'lagrangeTrap') {
        this.returnedShots = makeReturnedShots();
        this.group.add(this.returnedShots);
      }
      this.floorMaterial = new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        uniforms: {
          uColor: { value: new Color(palette[1]) },
          uCore: { value: new Color(palette[2]) },
          uDeep: { value: new Color(palette[0]).multiplyScalar(0.32) },
          uTime: { value: 0 },
          uAlpha: { value: 0 },
          uPulse: { value: 0 },
          uGlow: { value: 1 },
          uSides: { value: 3 + (index % 7) },
        },
        vertexShader: floorVertex,
        fragmentShader: floorFragment(index),
      });
      this.floor = new Mesh(new PlaneGeometry(2, 2), this.floorMaterial);
      this.floor.rotation.x = -Math.PI / 2;
      this.floor.layers.set(LAYER.VFX);
      this.group.add(this.floor);
      this.auraMaterial = new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
        uniforms: {
          uColor: { value: new Color(palette[1]) },
          uCore: { value: new Color(palette[2]) },
          uDeep: { value: new Color(palette[0]).multiplyScalar(0.45) },
          uTime: { value: 0 },
          uAlpha: { value: 0 },
          uPulse: { value: 0 },
          uGlow: { value: 1 },
        },
        vertexShader: auraVertex,
        fragmentShader: auraFragment,
      });
      const auraGeo = new CylinderGeometry(0.86, 1.0, 2.8, 32, 12, true);
      auraGeo.translate(0, 1.4, 0);
      this.aura = new Mesh(auraGeo, this.auraMaterial);
      this.aura.layers.set(LAYER.VFX);
      this.aura.renderOrder = 10;
      this.group.add(this.aura);
      this.end = new Vector3();
      this.queryPoint = new Vector3();
      this.marked = new Set();
      this.history = new Map();
      this.memories = [];
      this.captures = [];
    }
    createParticles() {
      const contact = {
        earth: ['CHIP', .24, 2.5], crystal: ['CHIP', .18, 2.1],
        sound: ['RING', .18, 1.5], light: ['STREAK', .22, 2.9],
        holy: ['DROPLET', .18, 1.3], gravity: ['STREAK', .17, 1.9],
        void: ['CHIP', .17, 1.6], illusion: ['LEAF', .20, 1.4],
        force: ['STREAK', .19, 2.5],
      }[element];
      this.fx = new ExpansionAtmosphere(this.ctx, id, {
        colors: [palette[2], palette[1], palette[0], palette[0]],
        shape: contact[0],
        rate: 36,
        speed: contact[2],
        size: contact[1],
        life: 0.92,
        radius: 0.45,
      });
      this.auraFx = new ExpansionAtmosphere(this.ctx, `${id}-aura`, {
        colors: [palette[2], palette[1], palette[0], palette[0]],
        shape: 'SOFT',
        rate: 22,
        speed: 1.15,
        size: 0.28,
        life: 1.15,
        radius: 1.1,
        spread: 0.9,
      });
    }
    onSpawn() {
      clearRule(this);
      this.fx.reset();
      this.auraFx?.reset();
      this.marked.clear();
      this.history.clear();
      this.memories.length = 0;
      this.captures.length = 0;
      this.released = false;
      this.interceptions = 0;
      this.previousFront = 0;
      this.lastCancellation = -10;
      this.lastExposure = -10;
      this.pulse = 0;
      this.combat = bindExpansionCombat(this.ctx, uid, this.ctx.expansionOwnerId ?? 'caster');
      this.pointAt(1, this.end);
      this.renderForm(0, 0, 1);
    }
    enemies(point = this.position, r = this.config.zoneRadius) {
      return this.combat?.queryActors({ position: point.toArray(), radius: r, relation: 'enemy' }).actors ?? [];
    }
    distance(actor) {
      return Math.hypot(actor.position[0] - this.position.x, actor.position[2] - this.position.z);
    }
    within(p) {
      return Math.hypot(p[0] - this.position.x, p[2] - this.position.z) <= this.config.zoneRadius;
    }
    hit(actor, damage, power = 1) {
      if (!actor || !this.combat || !this.combat.getActor(actor.id).actor?.alive) return false;
      const result = this.combat.emit({
        type: 'hit',
        element,
        targetIds: [actor.id],
        position: actor.position,
        sourcePosition: this.position.toArray(),
        damage,
        hitForce: impactForce(this.config, power),
        intensity: 1,
      });
      return !!result.ok;
    }
    punch() {
      this.pulse = 1;
      this.lightBoost = 4.8;
      this.ctx.shake?.add?.(0.18 * settings.global.explosionIntensity);
      this.ctx.flash?.trigger?.(this.floorMaterial.uniforms.uColor.value, 0.09 * settings.global.explosionIntensity);
      this.fx.cue(this.position, this.config.zoneRadius * 0.88);
      this.fx.burst(this.position, 42, {
        radius: this.config.zoneRadius * 0.48, speed: this.fx.speed * 2.9,
        size: this.fx.size * 1.15, life: 0.85, spread: 1.15,
      });
      this.auraFx?.burst(this.position, 28, {
        radius: this.config.zoneRadius * 0.55, speed: 1.85,
        size: 0.34, life: 1.1, spread: 1.0,
      });
    }
    intercept(x, z) {
      return this.phase === 'impact' && !!this.rule.intercept?.(this, x, z);
    }
    decoy() {
      const angle =
        (Math.floor(this.impactTime / this.config.maskInterval) * Math.PI * 2) / 3 + this.form.group.rotation.y;
      return {
        x: this.position.x + this.config.audienceRadius * this.form.group.scale.x * Math.sin(angle),
        z: this.position.z + this.config.audienceRadius * this.form.group.scale.z * Math.cos(angle),
      };
    }
    onTravel(dt) {
      this.rule.travel?.(this);
      this.fx.update(dt, this.position, 1.1);
      this.auraFx?.update(dt, this.position, 0.75);
      this.renderForm(dt, 0, 1);
    }
    onImpact() {
      this.punch();
      this.rule.land?.(this);
      this.renderForm(0, 0, 1);
    }
    onFade(dt, t) {
      if (this.phase === 'impact') this.rule.step?.(this, t);
      if (t >= 1) clearRule(this);
      this.fx.update(dt, this.position, 0.58 * Math.max(0, 2 - t));
      this.auraFx?.update(dt, this.position, 0.52 * Math.max(0, 2 - t));
      this.renderForm(dt, Math.min(1, t), Math.max(0, Math.min(1, 2 - t)));
    }
    renderForm(dt, t, fade) {
      const f = this.form.group,
        travel = this.phase === 'travel',
        reduced = prefersReducedMotion();
      const pace = reduced ? 0 : this.age,
        heading = Math.atan2(this.direction.x, this.direction.z);
      this.pulse = Math.max(0, this.pulse - dt * 2.7);
      const opening = travel ? 0.22 + 0.46 * this.u : 1 + 0.13 * Math.sin(Math.min(1, t * 5) * Math.PI);
      const scale =
        this.config.heroScale *
        1.22 *
        opening *
        (0.28 + 0.72 * fade) *
        Math.min(1.35, this.config.zoneRadius / radius);
      f.scale.setScalar(scale);
      f.position.copy(this.position);
      f.position.y = travel ? 1 + Math.sin(Math.PI * this.u) * 0.78 : -(1 - fade) * 1.8;
      f.rotation.set(0, heading, 0);
      switch (id) {
        case 'lithicMomentum':
          // The wheel rolls axle-first across the travel axis, then slews and
          // leans into its footprint as its rock armour breaks away.
          f.rotation.y += Math.PI / 2 - (travel ? 0.18 : 0.2 + 0.97 * Math.min(1, t * 3.6));
          f.rotation.x = travel ? -0.14 : -0.12 - 0.26 * Math.sin(t * Math.PI);
          f.rotation.z = -this.front * 0.98 - pace * 0.5;
          f.scale.multiplyScalar(0.88);
          f.position.y = 1.38 * scale;
          break;
        case 'diamondRemembrance':
          f.rotation.y += pace * 0.67;
          break;
        case 'antiphase':
          f.scale.x *= 1 + 0.055 * Math.sin(pace * 20) * (this.pulse + 0.3);
          break;
        case 'daybreakExposure':
          f.scale.multiplyScalar(0.79);
          f.rotation.y -= 0.24 + Math.sin(pace) * 0.2;
          f.rotation.z = 0.13 * Math.sin(pace * 2);
          break;
        case 'absolution':
          f.position.y += 0.12 * Math.sin(pace * 2.4);
          break;
        case 'lagrangeTrap':
          f.scale.multiplyScalar(0.9);
          f.rotation.set(0.17 * Math.sin(pace * 1.6), heading + pace * 1.14, 0.17 * Math.cos(pace * 1.9));
          break;
        case 'spatialExcision':
          f.scale.y *= 0.86;
          f.scale.x *= 1.18 + 0.48 * Math.sin(t * Math.PI) + 0.18 * this.pulse;
          break;
        case 'paradoxAudience':
          f.rotation.y += pace * 0.7;
          break;
        case 'inertiaVerdict':
          f.scale.z *= 1 + 0.19 * Math.sin(t * Math.PI);
          break;
      }
      for (const part of f.children) {
        if (part.userData.facet !== undefined) {
          const angle = part.userData.facet,
            bloom = 0.52 + 0.43 * Math.sin(Math.PI * Math.min(1, t / 0.58));
          const reach = travel ? 0.78 : 1.12 + 0.56 * bloom;
          part.position.set(
            reach * Math.sin(angle),
            0.35 + 0.22 * Math.sin(angle + pace * 2.4),
            reach * Math.cos(angle),
          );
          part.rotation.set(bloom * Math.cos(angle), angle, -bloom * Math.sin(angle));
        } else if (part.userData.gem) {
          part.position.y = 1.59 + 0.33 * Math.sin(pace * 2.3);
          part.rotation.y = -pace * 1.3;
          part.scale.setScalar(1 + 0.29 * this.pulse);
        } else if (part.userData.segment !== undefined) {
          const angle = (part.userData.segment * Math.PI * 2) / 9,
            eject = t > 0.42 ? (t - 0.42) * 1.55 : 0;
          part.position.set(
            -Math.sin(angle) * eject,
            Math.cos(angle) * eject,
            -0.42 + eject * 0.24 * Math.sin(4 * angle),
          );
        } else if (part.userData.fork) {
          const cancellation = Math.max(0, 1 - (this.impactTime - this.lastCancellation) / .42);
          const spent = this.interceptions >= this.config.cancelLimit;
          const deploy = travel ? -.35 : .37 * Math.min(1, t * 7);
          part.position.x = part.userData.fork * (.79 + .84 * Math.max(0, deploy) - .60 * cancellation);
          part.rotation.z = -part.userData.fork * (deploy - .65 * cancellation +
            (spent ? 0 : .12 * Math.sin(pace * this.config.forkFrequency)));
        } else if (part.userData.ray !== undefined) {
          const angle = (part.userData.ray * Math.PI) / 6,
            aperture = 0.19 * Math.sin(t * Math.PI * 2);
          part.rotation.z = angle + aperture;
          part.scale.y = 1 + 0.16 * Math.sin(angle + pace * 2.1);
        } else if (part.userData.irisBlade !== undefined) {
          const angle = (part.userData.irisBlade * Math.PI) / 3;
          const opening = 0.04 + 0.19 * (1 - Math.cos(t * Math.PI * 2));
          part.rotation.z = angle + opening * 0.63;
          part.position.x = -Math.sin(angle) * opening;
          part.position.y = 1.74 + Math.cos(angle) * opening;
        } else if (part.userData.sunCore) {
          part.scale.setScalar(0.9 + 2.4 * this.pulse);
        } else if (part.userData.incense !== undefined) {
          part.rotation.y = pace * (0.7 + part.userData.incense * 0.13);
          part.scale.y = 1 + Math.sin(pace * 3 + part.userData.incense) * 0.1;
        } else if (part.userData.mask !== undefined) {
          const a = (part.userData.mask * Math.PI * 2) / 3;
          part.position.set(
            this.config.audienceRadius * Math.sin(a),
            1.64 + 0.29 * Math.sin(a + pace * 2),
            this.config.audienceRadius * Math.cos(a),
          );
          part.rotation.y = a + 0.42 * Math.sin(pace * 1.8 + a);
        } else if (part.userData.orbit !== undefined) {
          const phase = (part.userData.orbit * Math.PI * 2) / 3 + pace * 1.8,
            reach = 1.32 + 0.19 * Math.sin(phase * 2);
          part.position.set(reach * Math.sin(phase), 1.5 + 0.68 * Math.sin(phase * 2), reach * Math.cos(phase));
        } else if (part.userData.sliver !== undefined) {
          const i = part.userData.sliver,
            u = (pace * 0.34 + i * 0.17) % 1;
          part.position.set(
            (i % 2 ? 1 : -1) * (0.31 + 0.88 * Math.sin(u * Math.PI)),
            0.24 + u * 2.33,
            0.16 * Math.sin(i + pace),
          );
          part.rotation.z = i + pace * (i % 2 ? 1 : -1);
          part.scale.setScalar(0.3 + 0.7 * Math.sin(u * Math.PI));
        } else if (part.userData.rift) {
          const side = part.userData.rift;
          part.position.x = side * (0.39 + 0.24 * Math.sin(t * Math.PI) + 0.14 * this.pulse);
          part.rotation.y = side * (0.11 + 0.33 * Math.sin(Math.PI * t));
          part.rotation.z = -side * 0.10 * (1 - this.pulse);
        } else if (part.userData.jaw) {
          part.rotation.z = part.userData.jaw * (0.15 + 0.32 * Math.sin((part.position.z + 2) * 2.1 - pace * 4));
        }
      }
      this.floor.position.copy(travel ? this.end : this.position);
      this.floor.position.y = 0.043;
      this.floor.rotation.z = ['lithicMomentum', 'spatialExcision', 'inertiaVerdict'].includes(id)
        ? heading
        : -heading;
      this.floor.scale.setScalar(this.config.zoneRadius);
      const u = this.floorMaterial.uniforms;
      const glowScale = settings.global.glow * settings.global.shaderIntensity;
      u.uAlpha.value = (travel ? 0.35 + 0.45 * this.u : 0.96) * fade * this.config.floorStrength * settings.global.opacity;
      u.uTime.value = pace;
      u.uPulse.value = this.pulse;
      u.uGlow.value = glowScale;
      u.uColor.value.set(this.config.accent);
      if (this.aura) {
        const au = this.auraMaterial.uniforms;
        this.aura.position.copy(travel ? this.position : this.end);
        this.aura.position.y = 0.04;
        const auraR = (travel ? 0.45 + 0.55 * this.u : 0.72 + 0.14 * Math.sin(pace * 2.6)) * this.config.zoneRadius * 0.62;
        const auraH = (travel ? 0.5 + 0.5 * this.u : 0.95 + 0.22 * this.pulse) * (0.35 + 0.65 * fade);
        this.aura.scale.set(auraR, auraH, auraR);
        au.uTime.value = pace;
        au.uPulse.value = this.pulse;
        au.uGlow.value = glowScale;
        au.uColor.value.set(this.config.accent);
        au.uAlpha.value = (travel ? 0.42 : 0.85) * fade * settings.global.opacity;
        this.aura.visible = au.uAlpha.value > 0.01;
      }
      // Keep the field anchored to the destination throughout travel; the wheel
      // cuts only the road it has reached. The zone spells unfold on arrival.
      const field = this.response.material.uniforms;
      this.response.position.copy(this.end);
      this.response.rotation.y = heading;
      const road = id === 'lithicMomentum';
      const unfold = Math.min(1, this.impactTime / 0.42);
      field.reach.value = road ? 1 : (0.14 + 0.86 * unfold * (2 - unfold)) * fade;
      field.alpha.value = (road ? 1 : travel ? 0 : Math.min(1, unfold * 2.7)) * fade * settings.global.opacity;
      this.response.visible = field.alpha.value > 0.01;
      field.clock.value = pace;
      field.front.value = this.u;
      field.life.value = t;
      if (id === 'antiphase') {
        field.contact.value = Math.max(0, 1 - (this.impactTime - this.lastCancellation) / .52);
        field.spent.value = this.interceptions >= this.config.cancelLimit ? 1 : 0;
      }
      if (this.returnedShots) updateReturnedShots(this.returnedShots, this, fade);
      field.radius.value = this.config.zoneRadius;
      field.distanceAlong.value = this.length;
      field.glow.value = glowScale;
      field.tint.value.set(this.config.accent);
      field.rotation.value = f.rotation.y - heading;
      field.formScale.value = scale;
      field.audience.value = this.config.audienceRadius ?? 1;
      field.focus.value = this.config.focusPhase ?? 0.5;
      if (id === 'daybreakExposure') {
        const destination = field.target.value;
        destination.copy(this.queryPoint).sub(this.position);
        const x = destination.x, z = destination.z;
        destination.set(x*Math.cos(heading)-z*Math.sin(heading), .13, x*Math.sin(heading)+z*Math.cos(heading));
        field.afterimage.value = Math.max(0, 1 - (this.impactTime - this.lastExposure) / .72);
      }
      if (id === 'paradoxAudience') {
        const interval = this.impactTime / this.config.maskInterval;
        field.speaker.value = Math.floor(interval) % 3;
        field.transfer.value = interval - Math.floor(interval);
      }
      this.form.materials[1].color.set(this.config.accent);
      this.form.materials[1].emissiveIntensity = 0.62 + 0.35 * Math.sin(pace * 3.1) + 0.55 * this.pulse;
      this.form.materials[2].emissiveIntensity = 1.55 + 1.15 * this.pulse + 0.28 * Math.sin(pace * 4.2);
    }
    onDestroy() {
      clearRule(this);
      this.combat = null;
    }
    dispose() {
      clearRule(this);
      this.floor.geometry.dispose();
      this.floorMaterial.dispose();
      this.aura?.geometry.dispose();
      this.auraMaterial?.dispose();
      this.form.dispose();
      if (this.returnedShots) {
        this.returnedShots.dispose();
        this.returnedShots.geometry.dispose();
        this.returnedShots.material.dispose();
      }
      this.response.geometry.dispose();
      this.response.material.dispose();
      super.dispose();
    }
  }
  // Force identity: the verdict lands as a shock front, fracture star and thrown slabs.
  if (id === 'inertiaVerdict') {
    installForceImpact(Ability, { hot: '#ffe2bc', mid: '#d98a4a', deep: '#201820', shard: '#4a4452', dust: '#4e4650', radius: (c) => c.config.zoneRadius * 1.05 });
  }
  function buildEditor(gui, c, Editor) {
    const f = gui.addFolder(label);
    addCommonEditorControls(f, c, Editor);
    for (const [key, lo, hi, step] of [
      ['zoneRadius', 1.5, 6, 0.1],
      ['lifetime', 1.4, 6, 0.1],
      ['floorStrength', 0.2, 1.6, 0.02],
      ['heroScale', 0.6, 1.6, 0.05],
    ]) {
      f.add(c, key, lo, hi, step).name(key);
    }
    for (const [key, label, , lo, hi, step] of tuning[id]) f.add(c, key, lo, hi, step).name(label);
    return f;
  }
  return { uid, ID: id, Ability, config, buildEditor };
}
export const FINAL_STANDARD = Object.freeze(entries.map(candidate));
