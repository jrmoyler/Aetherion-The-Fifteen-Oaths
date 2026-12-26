import { refineMechanic } from './MechanicClarity.js';
import { finishSurface } from '../../../materials/SurfaceFinish.js';
import { addInvocation, poseInvocation } from './MechanicInvocation.js';
import { buildAdaptiveModule } from './CounterFinaleArt.js';
import { addRoyalDouble, addRoyalImpact, addRoyalTools, poseRoyalTools } from './SovereignActionArt.js';
import { poseStanceRelease } from './StanceRelease.js';
import { carvedWeaveMesh } from './WeaveMetalwork.js';
import { clearWeaveExits, updateWeaveExits } from './WeaveExit.js';
import { buildCounterOutcome, buildCounterGuard, buildCounterReversal, animateCounterVisual } from './CounterVisuals.js';
import { drawConvergenceArt, drawConvergenceCharge, poseConvergence } from './ConvergenceArt.js';
import { addConvergenceHero } from './ConvergenceHeroGeometry.js';
import { addWorldshapeHero } from './WorldshapeHeroGeometry.js';
import { addStanceHero } from './StanceHeroGeometry.js';
import { addStancePhaseSurface } from './StancePhaseGeometry.js';
import {
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  CylinderGeometry,
  ConeGeometry,
  TorusGeometry,
  OctahedronGeometry,
  BoxGeometry,
  SphereGeometry,
  Shape,
  ExtrudeGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  Vector3
} from 'three';
import { MECHANIC_PRESETS as P, MECHANIC_VARIANTS } from './presets.js';
import { buildStanceRig, buildStancePhase, initStanceResources } from './stance-presentation.js';
import { buildWeaveAnchor, buildWeaveAnchorSurface, buildWeaveLink, buildWeaveCue, weaveMaterial } from './WeavePresentation.js';
import { driveBentSpace, disposeBentSpace } from './GravityMechanicSpace.js';
import { buildWorldshapeTelegraph, buildWorldshapeVariant, buildWorldshapePulse, animateWorldshape } from './worldshapeVisuals.js';
const TAU = Math.PI * 2;
const up = new Vector3(0, 1, 0);

/** Presentation kinds that are raised, solid ground rather than a marker or an effect. */
const TERRAIN_KINDS = new Set(['worldshape', 'counter-ridge', 'tectonic-field', 'titan-uplift']);

import { AbilityPhase } from '../../../abilities/Ability.js';
import { createForceImpact } from '../../../abilities/force-identity/ForceImpact.js';

/** Solid geometry first, emissive detail second. Shared immutable resources; bounded live objects. */
export class MechanicPresentation {
  constructor(scene, systems) {
    this.scene = scene;
    this.up = up;
    this.vector = (x, y, z) => new Vector3(x, y, z);
    this.s = systems;
    this.items = new Map();
    this.effects = [];
    this.resources = [];
    this.reducedMotion =
      typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.mat = {};
    const material = (name, color, emissive = 0, metalness = 0.5) => {
      const m = new MeshStandardMaterial({
        color,
        emissive,
        emissiveIntensity: 1.4,
        roughness: 0.36,
        metalness
      });
      if (!name.startsWith('terrain') && !name.endsWith('Ground')) {
        const stone = name === 'rock' || name === 'strata';
        if (stone) m.roughness = .78;
        finishSurface(m, stone ? 'stone' : metalness >= .45 ? 'alloy' : 'gem');
      }
      this.mat[name] = m;
      this.resources.push(m);
    };
    material('iron', 0x202835);
    material('bronze', 0x87603b);
    material('fire', 0xff942c, 0xeb4207);
    material('steel', 0x9ba8b6);
    material('gold', 0xf0c571, 0x4a2806);
    material('force', 0x87d9ec, 0x186c8b);
    material('ice', 0xa6e8ff, 0x1a719b, 0.15);
    material('rock', 0x66594e, 0, 0.05);
    material('strata', 0x958069, 0, 0.05);
    material('storm', 0xd9c5ff, 0x6949b7);
    material('water', 0x279acb, 0x08425a, 0.2);
    // Footprint overlays use their own pooled materials. They must remain
    // visible over raised terrain without changing the depth behavior of the
    // central sculptures or any of the other mechanic families.
    for (const [element, base] of Object.entries({fire:'fire',frost:'ice',water:'water',earth:'strata',crystal:'ice',gold:'gold'})) {
      const overlay = new MeshBasicMaterial({
        color: this.mat[base].color.clone(), transparent: true, opacity: 0.82,
        depthTest: false, depthWrite: false
      });
      this.mat[`convergenceOverlay-${element}`] = overlay;
      this.resources.push(overlay);
    }
    material('crystal', 0xe1bfff, 0x844ed0, 0.25);
    material('wind', 0xb8fff1, 0x399b9c, 0.15);
    // Body faces take scene light. Only the narrow energy rails and terminals
    // use the pale shared element materials.
    material('weaveGlacier', 0x286180, 0x082b42, 0.32);
    material('weaveHoarfrost', 0x519ab6, 0x123448, 0.24);
    material('weaveAmethyst', 0x71378e, 0x240b39, 0.31);
    this.mat.weaveAmethyst.flatShading = true;
    material('weaveVane', 0x257775, 0x052e28, 0.44);
    material('weaveWinding', 0x78559e, 0x24143c, 0.63);
    material('weaveInsulator', 0x384454, 0x060714, 0.30);
    // Terrain-only materials keep this layer independent of the established 230 castables.
    this.terrainTime = { value: 0 };
    for (const [name, color, glow, metal] of [
      ['terrainFire', 0x513024, 0x9d2506, 0.08], ['terrainIce', 0x91c9dc, 0x0b4d77, 0.1],
      ['terrainStorm', 0x9e9cc8, 0x473996, 0.45], ['terrainWater', 0x145b78, 0x053b55, 0.22],
      ['terrainGlass', 0xc0b5eb, 0x593080, 0.3]
    ]) {
      material(name, color, glow, metal);
      const mat = this.mat[name];
      mat.roughness = name === 'terrainWater' || name === 'terrainGlass' ? 0.2 : 0.53;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.terrainClock = this.terrainTime;
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTerrainLocal;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTerrainLocal = position;');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTerrainLocal;\nuniform float terrainClock;')
          .replace('#include <color_fragment>', `#include <color_fragment>\nfloat detail = sin(vTerrainLocal.x * 31.0 + sin(vTerrainLocal.z * 13.0) * 2.0 + terrainClock * ${name === 'terrainWater' ? '1.5' : '0.18'}) * sin(vTerrainLocal.z * 29.0 - vTerrainLocal.y * 11.0);\nfloat strata = sin(vTerrainLocal.y * 48.0 + vTerrainLocal.x * 8.0 + vTerrainLocal.z * 5.0);\ndiffuseColor.rgb *= 0.85 + 0.11 * detail + 0.07 * strata;`);
      };
      mat.customProgramCacheKey = () => `worldshape-detail-${name}-v1`;
    }
    material('terrainFoam', 0x9bcbc4, 0x072421, 0.06);
    for (const [name, color] of [['continentalGround', 0x41322a], ['glacialGround', 0x396e9c]]) {
      material(name, color, 0, 0.08);
      const ground = this.mat[name];
      ground.transparent = true;
      ground.depthWrite = false;
      ground.roughness = 0.78;
      ground.onBeforeCompile = shader => {
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGroundXZ;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGroundXZ = position.xz;');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGroundXZ;')
          .replace('#include <color_fragment>', `#include <color_fragment>
            float cut = sin(dot(vGroundXZ,vec2(4.0,2.0)) + sin(vGroundXZ.y * 2.4));
            float perimeter = length(vGroundXZ) / ${P.worldshape.radius.toFixed(2)} + 0.07 * cut;
            diffuseColor.a *= (0.69 + 0.16 * cut) * (1.0 - smoothstep(0.68, 1.0, perimeter));`);
      };
    }
    this.geo = {};
    const geo = (name, g) => {
      this.geo[name] = g;
      this.resources.push(g);
    };
    geo('shaft', new CylinderGeometry(0.13, 0.22, 1, 8));
    geo('titanRamp', new CylinderGeometry(0,1,1,48));
    geo('base', new CylinderGeometry(0.65, 0.8, 0.22, 8));
    geo('ring', new TorusGeometry(1, 0.045, 6, 48));
    geo('shard', new OctahedronGeometry(1, 0));
    geo('box', new BoxGeometry(1, 1, 1));
    geo('sphere', new SphereGeometry(1, 16, 10));
    // Sculpted radial strata, bounded by the same 1.1m collision cylinder.
    const positions = [],
      indices = [],
      segments = 48,
      layers = 12;
    for (let j = 0; j <= layers; j++)
      for (let i = 0; i <= segments; i++) {
        const a = (i / segments) * TAU,
          t = j / layers;
        const chip = 0.05 * Math.sin(i * 3.1 + j * 1.7) + 0.025 * Math.sin(i * 7.3 - j * 2.5);
        const radius = Math.min(1.1, (1.06 - 0.4 * t) * (1 + chip));
        positions.push(Math.cos(a) * radius, (t - 0.5) * 2.4, Math.sin(a) * radius);
        if (j < layers && i < segments) {
          const n = j * (segments + 1) + i;
          indices.push(n, n + segments + 1, n + 1, n + 1, n + segments + 1, n + segments + 2);
        }
      }
    positions.push(0, 1.2, 0);
    const cap = positions.length / 3 - 1;
    for (let i = 0; i < segments; i++)
      indices.push(cap, layers * (segments + 1) + i + 1, layers * (segments + 1) + i);
    const ridge = new BufferGeometry();
    ridge.setAttribute('position', new Float32BufferAttribute(positions, 3));
    ridge.setIndex(indices);
    ridge.computeVertexNormals();
    geo('ridge', ridge);
    for (const name of ['rock', 'strata']) {
      this.mat[name].roughness = 0.95;
      this.mat[name].onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vStrata;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStrata = position;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vStrata;')
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
          float grain = sin(dot(vStrata, vec3(47.1, 79.2, 31.7))) * sin(dot(vStrata,vec3(137.0,61.0,113.0)));
          float band = sin(vStrata.y*27.0 + sin(vStrata.x*4.0)*0.8 + sin(vStrata.z*3.0));
          diffuseColor.rgb *= 0.83 + grain*0.075 + band*0.16;`
          );
      };
      this.mat[name].customProgramCacheKey = () => 'mechanic-strata-v1';
    }
    geo('ramp', new ConeGeometry(P.worldshape.radius, P.worldshape.height, 64, 4));
    const shield = new Shape();
    shield.moveTo(-0.34, 0.48);
    shield.lineTo(0.34, 0.48);
    shield.lineTo(0.43, -0.12);
    shield.lineTo(0, -0.65);
    shield.lineTo(-0.43, -0.12);
    shield.closePath();
    geo(
      'shield',
      new ExtrudeGeometry(shield, {
        depth: 0.1,
        bevelEnabled: true,
        bevelSegments: 2,
        steps: 1,
        bevelSize: 0.035,
        bevelThickness: 0.035
      })
    );
    initStanceResources(this);
  }
  mesh(g, m, parent, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) {
    const o = new Mesh(this.geo[g], this.mat[m]);
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    o.castShadow = true;
    o.receiveShadow = true;
    parent.add(o);
    return o;
  }
  ring(parent, material, r, y = 0) {
    const o = this.mesh('ring', material, parent, 0, y, 0, r);
    o.rotation.x = Math.PI / 2;
    return o;
  }
  build(kind, data) {
    const g = new Group();
    g.name = `mechanic:${kind}`;
    const frostWeave = data.uid === 'mechanics/weave/cryostasis-mesh';
    if (kind === 'tectonic-field') {
      const points = data.vertices;
      const center = [points.reduce((n,p)=>n+p[0]/3,0),1,points.reduce((n,p)=>n+p[2]/3,0)];
      const vertices = [];
      for (let i=0;i<3;i++) {
        const a=points[i], b=points[(i+1)%3];
        const up=(b[2]-a[2])*(center[0]-a[0])-(b[0]-a[0])*(center[2]-a[2]);
        vertices.push(...a,...(up>0?b:center),...(up>0?center:b));
      }
      const geometry=new BufferGeometry();
      geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
      geometry.computeVertexNormals();
      const bedrock=new Mesh(geometry,this.mat.strata);
      bedrock.receiveShadow=true;
      g.add(bedrock);
      g.userData.tectonicGeometry=geometry;
    } else if(kind==='counter-ridge'){
      const r=data.shape.r;
      this.mesh('ridge','strata',g,0,P.worldshape.height*.5,0,r,P.worldshape.height/2.4,r);
      g.rotation.y=Math.atan2(data.direction[0],data.direction[2]);
    } else if (kind === 'sun-trail') {
      const dx = data.end[0]-data.position[0], dz = data.end[2]-data.position[2];
      const length = Math.hypot(dx,dz);
      const trail = this.mesh('box','gold',g,dx/2,.12,dz/2,.055,.035,length);
      trail.rotation.y = Math.atan2(dx,dz);
      trail.castShadow = false;
    } else if (data.family === 'stance' && ['anticipation', 'block', 'reversal', 'finisher'].includes(kind)) {
      const p = this.s.preset(data);
      g.userData.stancePhase = kind;
      g.userData.stanceRadius = data.visualRadius ?? p.finisherRadius;
      buildStancePhase(this, g, kind, p.element, data.bankFraction);
      addStancePhaseSurface(this, g, p.element, kind);
      if (data.double) addRoyalDouble(this, g, p.element);
      addRoyalImpact(this, g, data, p.element);
    } else if (kind === 'anchor' && buildWeaveAnchor(this, g, data)) {
      // Built by the variant-specific sculptor.
    } else if (kind === 'anchor' && frostWeave) {
      this.mesh('base', 'steel', g, 0, 0, 0, 0.8, 0.7, 0.8);
      this.ring(g, 'ice', 0.7, 0.15);
      for (let i = 0; i < 3; i++) {
        const branch = carvedWeaveMesh(this, 'frost', i === 1 ? 'weaveHoarfrost' : 'weaveGlacier', g, 0, 0.24, 0, 1, 1 - i * 0.06, 1);
        branch.rotation.y = i * Math.PI / 3;
      }
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6;
        const shard = this.mesh('shard', i % 2 ? 'weaveGlacier' : 'weaveHoarfrost', g, Math.sin(a) * 0.48, 0.65, Math.cos(a) * 0.48, 0.13, 0.55, 0.13);
        shard.rotation.z = Math.sin(a) * 0.45;
        shard.rotation.x = Math.cos(a) * 0.45;
        const brace = this.mesh('box', 'steel', g, Math.sin(a) * 0.55, 0.32, Math.cos(a) * 0.55, 0.07, 0.55, 0.07);
        brace.rotation.z = -Math.sin(a) * 0.4;
        brace.rotation.x = -Math.cos(a) * 0.4;
      }
      this.ring(g, 'steel', 0.35, 1.45);
    } else if (kind === 'anchor') {
      this.mesh('base', 'iron', g);
      this.ring(g, 'bronze', 0.54, 0.16);
      this.mesh('shaft', 'bronze', g, 0, 0.8, 0, 1, 1.3, 1);
      for (let i = 0; i < 3; i++) {
        const joint = new Group();
        joint.rotation.y = (i * TAU) / 3;
        joint.userData.hinge = i;
        g.add(joint);
        carvedWeaveMesh(this, 'fire', 'bronze', joint);
        this.mesh('shard', 'fire', joint, 0.53, 1.68, 0, 0.075, 0.30, 0.07);
      }
      this.mesh('shard', 'fire', g, 0, 1.2, 0, 0.22, 0.48, 0.22);
    } else if (kind === 'link' && buildWeaveLink(this, g, data)) {
      // A variant-specific bounded link is built in world coordinates.
    } else if (kind === 'stance' && data.uid && data.uid !== P.stance.uid && buildStanceRig(this, g, this.s.preset(data).element)) {
      // Element-specific stance rig was built by the presentation module.
    } else if (kind === 'stance') {
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6,
          p = this.mesh(
            'shield',
            i % 2 ? 'steel' : 'stanceGlacialSteel',
            g,
            Math.sin(a) * 0.82,
            i % 2 ? 1.2 : 0.84,
            Math.cos(a) * 0.82,
            0.66,
            i % 2 ? 0.75 : 0.62,
            0.8
          );
        p.rotation.y = a;
        this.mesh('shard', 'force', p, 0, 0.18, 0.16, 0.06, 0.22, 0.06);
        this.mesh('box', 'iron', p, 0, -0.1, 0.12, 0.045, 0.7, 0.045);
        this.mesh('box', 'bronze', p, 0, 0.37, 0.13, 0.57, 0.04, 0.06);
        for (const side of [-1, 1]) this.mesh('sphere', 'bronze', p, side * 0.26, 0.3, 0.16, 0.045);
      }
      this.ring(g, 'gold', 0.9, 0.12);
      this.ring(g, 'force', 0.48, 2.05);
    } else if (data.family === 'counter' && ['partial', 'whiff'].includes(kind) && buildCounterOutcome(this, g, data, kind)) {
      // Deflections and missed windows resolve at the defender.
    } else if (kind === 'adaptive-module') {
      buildAdaptiveModule(this, g, data.element);
    } else if (kind === 'counter' && buildCounterGuard(this, g, data.uid)) {
      // Element-specific guard rig.
    } else if (kind === 'reversal' && buildCounterReversal(this, g, data, MECHANIC_VARIANTS[data.uid])) {
      // The path and impact use the counter's attributed positions.
    } else if (kind === 'counter') {
      for (let i = 0; i < 9; i++) {
        const a = (i / 8 - 0.5) * Math.PI * 0.9;
        const shard = this.mesh(
          'shard',
          'ice',
          g,
          Math.sin(a) * 1.15,
          1.25 + Math.cos(a) * 0.35,
          Math.cos(a) * 1.15,
          0.1,
          0.45,
          0.1
        );
        shard.rotation.z = -a;
      }
      this.mesh('shield', 'steel', g, 0, 1.3, 1.1, 0.65, 0.7, 0.5);
    } else if ((kind === 'terrain-aim' || kind === 'anticipation') && data.family === 'worldshape' && data.uid) {
      buildWorldshapeTelegraph(this, g, MECHANIC_VARIANTS[data.uid] ?? P.worldshape, kind === 'terrain-aim');
    } else if (kind === 'titan-uplift') {
      const height=P.worldshape.height, radius=data.shape.r;
      this.mesh('titanRamp','strata',g,0,height/2,0,radius,height,radius);
      for(let layer=1;layer<4;layer++) this.ring(g,'rock',radius*layer/4,height*(1-layer/4)+.01);
    } else if (kind === 'ember-footprint') {
      this.ring(g,'terrainFire',data.shape.r,.035);
      this.ring(g,'fire',data.shape.r*.72,.045);
      for(let i=0;i<8;i++){
        const angle=i*TAU/8;
        const ember=this.mesh('shard','fire',g,data.shape.r*.86*Math.sin(angle),.07,data.shape.r*.86*Math.cos(angle),.04,.05,.20);
        ember.rotation.y=angle;
      }
    } else if (kind === 'worldshape') {
      buildWorldshapeVariant(this, g, data, MECHANIC_VARIANTS[data.uid] ?? P.worldshape);
    } else if (kind === 'anticipation' && data.family === 'convergence' && data.uid && drawConvergenceCharge(this, g, data.uid)) {
      // Distinct pre-impact charge uses the variant's elemental material.
    } else if (kind === 'convergence' && data.uid && drawConvergenceArt(this, g, data.uid)) {
      // The authored rig was built above.
    } else if (kind === 'convergence') {
      this.mesh('base', 'iron', g, 0, 0.4, 0, 0.7);
      this.mesh('shaft', 'steel', g, 0, 1.3, 0, 1, 2, 1);
      for (let i = 0; i < 3; i++) {
        const a = (i * TAU) / 3;
        this.mesh('shard', 'storm', g, Math.sin(a) * 0.7, 1.7, Math.cos(a) * 0.7, 0.18, 0.75, 0.18);
        const ring = this.ring(g, 'water', 1 + i * 0.5, 0.2 + i * 0.4);
        ring.rotation.z = (i - 1) * 0.3;
      }
      this.mesh('sphere', 'storm', g, 0, 2.1, 0, 0.3);
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12,
          r = 1.2 + (i % 3) * 0.8;
        this.mesh('shaft', 'storm', g, Math.sin(a) * r, 0.12, Math.cos(a) * r, 0.2, 1.3, 0.2).rotation.z =
          Math.PI / 2;
      }
    } else if (kind === 'terrain-pulse') {
      const spec = MECHANIC_VARIANTS[data.uid];
      buildWorldshapePulse(this, g, data, spec);
    } else if (kind === 'reversal') {
      for (let i = 0; i < 16; i++) {
        const a = (i * TAU) / 16;
        const shard = this.mesh(
          'shard',
          'ice',
          g,
          Math.sin(a) * 0.9,
          1.2 + Math.cos(a) * 0.6,
          Math.cos(a) * 0.5,
          0.1,
          0.45,
          0.15
        );
        shard.rotation.z = a;
      }
    } else if (['weave-burst', 'anchor-break', 'anchor-expire'].includes(kind) && buildWeaveCue(this, g, data, kind)) {
      // Cue geometry uses the resolved gameplay positions.
    } else if (kind === 'weave-burst') {
      const material = weaveMaterial(data.uid) ?? 'ice';
      for (let i = 0; i < 12; i++) {
        const a = i * TAU / 12;
        const shard = this.mesh('shard', material, g, Math.sin(a), 0.35, Math.cos(a), 0.12, 0.45, 0.12);
        shard.rotation.z = -a;
      }
      this.ring(g, material, 1, 0.12);
    } else if (kind === 'threat') {
      this.mesh('shard', 'fire', g, 0, 1.1, 0, 0.15, 0.45, 0.15).rotation.x = Math.PI / 2;
      this.ring(g, 'fire', 0.6, 0.08);
    } else if (kind === 'finisher') {
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12;
        const m = this.mesh('shield', 'force', g, Math.sin(a), 0.5, Math.cos(a), 0.5);
        m.rotation.y = a;
      }
    } else if (!(kind === 'anticipation' && data.uid && ['weave', 'counter'].includes(data.family))) {
      this.ring(
        g,
        data.family === 'counter' ? 'ice' : data.family === 'worldshape' ? 'gold' : 'force',
        0.9,
        0.05
      );
      for (let i = 0; i < 4; i++) {
        const a = (i * TAU) / 4;
        this.mesh('shard', 'gold', g, Math.sin(a), 0.1, Math.cos(a), 0.1, 0.04, 0.1);
      }
    }
    // A dark glacial collar outlines the socket on pale frost deposits.
    if (kind === 'anchor' && frostWeave) {
      const collar = this.ring(g, 'weaveInsulator', .74, .064);
      collar.scale.z *= 1.8;
    }
    if (kind === 'anchor') buildWeaveAnchorSurface(this, g, data.uid);
    if (kind === 'convergence') addConvergenceHero(this, g, data.uid);
    if (kind === 'worldshape') addWorldshapeHero(this, g, data.uid, (MECHANIC_VARIANTS[data.uid] ?? P.worldshape).radius, data.direction);
    if (kind === 'stance') {
      addStanceHero(this, g, data.uid);
      addRoyalTools(this, g, this.s.preset({ ...data, family: 'stance' }).element);
    }
    refineMechanic(this, g, data, kind);
    return g;
  }
  add(id, kind, data, life = null) {
    const g = this.build(kind, data);
    g.position.fromArray(data.position ?? [0, 0, 0]);
    if ((kind === 'convergence' || (kind === 'anticipation' && ['worldshape', 'convergence'].includes(data.family))) && data.direction)
      g.rotation.y = Math.atan2(data.direction[0], data.direction[2]);
    if (kind === 'link') g.position.set(0, 0, 0);
    this.scene.add(g);
    this._forceBlow(kind, data);
    const item = { id, kind, data, g, start: this.s.m.tick, life };
    addInvocation(this, item, MECHANIC_VARIANTS[data.uid] ?? P[data.family]);
    this.items.set(id, item);
    return item;
  }
  /**
   * Force identity: a Force mechanic's payoff lands as a shock front, a fracture
   * star and thrown slabs, whatever hero it carries. Pooled; world space.
   */
  _forceBlow(kind, data) {
    if (!['convergence', 'finisher', 'reversal', 'weave-burst', 'worldshape'].includes(kind)) return;
    const p = data && this.s.preset(data);
    if (!p || p.element !== 'force' || !Array.isArray(data.position)) return;
    const seconds = this.s.m.seconds;
    if (kind === 'weave-burst' && seconds - (this._forceLast ?? -9) < 0.5) return;
    this._forceLast = seconds;
    const pool = (this.forceBlows ??= []);
    let blow = pool.find((b) => !b.live);
    if (!blow && pool.length < 3) {
      const cast = {
        ctx: {}, phase: AbilityPhase.TRAVEL, isActive: true, position: this.vector(0, 0, 0), u: 0, age: 0,
        impactTime: 0, impactDuration: 1.1, fadeDuration: 1.7, lightBoost: 0
      };
      const fx = createForceImpact(cast, {
        hot: '#ffe6c4', mid: '#e8873a', deep: '#241a20', shard: '#4a4652', dust: '#524a52', gather: false,
        radius: () => cast.blowRadius, life: () => 2.4
      });
      blow = { cast, fx, live: false, last: seconds };
      pool.push(blow);
    }
    if (!blow) blow = pool.reduce((a, b) => (a.last < b.last ? a : b));
    blow.cast.position.set(data.position[0], 0, data.position[2]);
    blow.cast.blowRadius = Math.max(1.4, (kind === 'weave-burst' ? data.radius : null) ?? data.radius ?? p.radius ?? 3.4) * (kind === 'worldshape' ? 0.8 : 1);
    // Keep airborne debris below the guard on a shield release. Restore
    // full height on pooled reuse by an unrelated force mechanic.
    blow.fx.group.scale.y = kind === 'finisher' ? .32 : kind === 'convergence' ? .55 : 1;
    blow.fx.reset();
    if (!blow.fx.group.parent) this.scene.add(blow.fx.group);
    blow.cast.phase = AbilityPhase.IMPACT;
    blow.fx.update(blow.cast, 0);
    blow.live = true;
    blow.last = seconds;
  }
  _stepForceBlows() {
    const pool = this.forceBlows;
    if (!pool) return;
    const seconds = this.s.m.seconds;
    const dt = Math.min(0.1, Math.max(0, seconds - (this._forceSeconds ?? seconds)));
    this._forceSeconds = seconds;
    for (const b of pool) {
      if (!b.live) continue;
      b.fx.update(b.cast, dt);
      if (seconds - b.last > 2.2) { b.live = false; b.fx.reset(); this.scene.remove(b.fx.group); }
    }
  }
  cue(c) {
    if (c.kind !== 'mechanic') return;
    if (c.phase === 'refused') {
      for (const [id,item] of this.items) {
        if (item.kind !== 'anticipation' || item.data.id !== c.id) continue;
        this.remove(id);
        this.effects = this.effects.filter(effect => effect !== id);
      }
      return;
    }
    const durations = {
      anticipation: (MECHANIC_VARIANTS[c.uid] ?? P[c.family])?.anticipation ?? 0.4,
      reversal: 0.7,
      finisher: 0.65,
      convergence: (MECHANIC_VARIANTS[c.uid] ?? P.convergence).life,
      block: 0.25,
      partial: 0.3,
      whiff: 0.3,
      'anchor-break': 0.5,
      'anchor-expire': 0.45,
      'weave-burst': 0.6,
      'sun-trail': 2.5,
      'terrain-pulse': 0.35
    };
    if (!(c.phase in durations)) return;
    if (this.effects.length >= 32) this.remove(this.effects.shift());
    const id = `vfx:${c.id}:${c.phase}:${c.tick}`;
    this.add(id, c.phase, c, durations[c.phase]);
    this.effects.push(id);
  }
  /** Raised ground every renderer must treat as solid (the WebGPU shot layer reads these). */
  terrainRoots() {
    const out = [];
    for (const i of this.items.values()) if (TERRAIN_KINDS.has(i.kind)) out.push(i.g);
    return out;
  }
  remove(id) {
    const i = this.items.get(id);
    if (i) {
      const double = i.g.getObjectByName('sovereign-double');
      if (double) {
        const skeletons = new Set();
        double.traverse(part => { if (part.skeleton) skeletons.add(part.skeleton); });
        for (const skeleton of skeletons) skeleton.dispose();
      }
      i.g.userData.tectonicGeometry?.dispose();
      i.g.userData.weaveBoltsDispose?.();
      disposeBentSpace(i);
      this.scene.remove(i.g);
      this.items.delete(id);
    }
  }
  update() {
    this._stepForceBlows();
    updateWeaveExits(this);
    const s = this.s,
      wanted = new Set();
    this.terrainTime.value = this.reducedMotion ? 0 : s.m.seconds;
    this.mat.fire.emissiveIntensity = this.reducedMotion ? 1.15 :
      1.15 + 0.3 * Math.sin(s.m.seconds * 13) + 0.15 * Math.sin(s.m.seconds * 23);
    this.mat.force.emissiveIntensity = this.reducedMotion ? 1.1 : 1.1 + 0.25 * Math.sin(s.m.seconds * 4);
    const sync = (id, kind, data) => {
      wanted.add(id);
      let item = this.items.get(id);
      if (!item) item = this.add(id, kind, data);
      item.data = data;
      if (kind === 'worldshape') item.g.position.fromArray(data.position);
      if (kind === 'link' && data.fieldPoint) item.g.getObjectByName('weave-field-marker')?.position.fromArray(data.fieldPoint);
      return item;
    };
    for (const a of s.weave.anchors.values()) sync(a.id, 'anchor', a);
    for (const a of s.weave.links) sync(a.id, 'link', a);
    for (const field of s.weave.tectonicFields()) {
      const item=sync(field.id,'tectonic-field',field);
      item.g.children[0].scale.y=field.lift;
    }
    for (const a of s.stance.active.values()) sync(a.id, 'stance', a);
    for (const field of s.m.regions.values()) {
      if(field.tag!=='ember-footprint' && field.tag!=='titan-uplift') continue;
      const pos=[field.shape.x,0,field.shape.z];
      sync(field.id,field.tag,{...field,position:pos}).g.position.fromArray(pos);
    }
    for (const a of s.counter.windows.values()) sync(a.id, 'counter', a);
    for (const [owner, module] of s.counter.adaptations) {
      const point = s.m.entities.get(owner)?.position;
      if (!point) continue;
      const item = sync(`counter-module:${owner}:${module.element}`, 'adaptive-module', module);
      const phase = this.reducedMotion ? 0 : s.m.seconds * 2;
      item.g.position.set(point[0]+.63, point[1]+1.65+.09*Math.sin(phase), point[2]+.19);
      item.g.rotation.y = .35*Math.cos(phase);
    }
    for (const a of s.worldshape.regions.values()) sync(a.id, 'worldshape', a);
    for(const ridge of s.counter.ridges.values())sync('ridge:'+ridge.id,'counter-ridge',ridge).g.position.fromArray(ridge.position);
    for (const [id, i] of this.items) {
      const age = (s.m.tick - i.start) / s.m.budget.tickRate;
      poseInvocation(i, age);
      if (i.life !== null) {
        if (age >= i.life) {
          this.remove(id);
          continue;
        }
      } else if (!wanted.has(id) && i.kind !== 'threat') {
        // Worldshape, counter guards and stance rigs dissolve out instead of cutting when their state ends early;
        // their kits read i.exitStart. Worldshape retracts over 0.3 s, the guard and stance rigs over 0.2 s.
        const exitTime = i.kind === 'worldshape' ? 0.3 : i.kind === 'counter' || i.kind === 'stance' ? 0.2 : 0;
        if (!exitTime || this.reducedMotion) { this.remove(id); continue; }
        i.exitStart ??= s.m.tick;
        const exitAge = (s.m.tick - i.exitStart) / s.m.budget.tickRate;
        if (exitAge >= exitTime) { this.remove(id); continue; }
        if (i.kind !== 'worldshape') i.g.userData.vfxExit = exitAge / exitTime;
      }
      let scale = i.kind === 'counter' ? 1 : Math.min(1, Math.max(0.01, age / 0.18));
      if (i.life) scale *= Math.min(1, Math.max(0.01, (i.life - age) / 0.18));
      // Convergence damage lands immediately at the full footprint. Keep its
      // boundary at full world scale on the first frame; animate only detail.
      if (i.kind === 'convergence' || (i.kind === 'anticipation' && i.data.family === 'worldshape')) scale = 1;
      if (this.reducedMotion && (i.kind === 'stance' || i.g.userData.stancePhase)) scale = 1;
      if (this.reducedMotion && i.data.family === 'convergence' && ['anticipation', 'convergence'].includes(i.kind)) scale = 1;
      if (this.reducedMotion && ['anchor', 'link', 'weave-burst', 'anchor-break', 'anchor-expire'].includes(i.kind)) scale = 1;
      if (i.kind === 'terrain-pulse' && (this.reducedMotion || i.data.domainBeat)) scale = 1;
      i.g.scale.setScalar(i.kind === 'link' || i.kind === 'weave-burst' || i.kind === 'tectonic-field' ? 1 : scale);
      if (i.kind === 'anchor' && i.g.userData.spireHeight) i.g.scale.y *= i.g.userData.spireHeight;
      if (['stance', 'counter'].includes(i.kind)) {
        const e = s.m.entities.get(i.data.ownerId);
        // Leave a closing guard where it intercepted the strike. Following a
        // teleport would draw a second guard over the return at the new feet.
        if (e && !(i.kind === 'counter' && i.exitStart != null)) i.g.position.fromArray(e.position);
        i.g.rotation.y = Math.atan2(i.data.direction[0], i.data.direction[2]);
      }
      if (i.g.userData.weaveBolts) i.g.userData.weaveBolts.update(age, this.reducedMotion);
      else if (['anchor', 'link'].includes(i.kind)) i.g.traverse((n) => { if (n.userData.weaveBolts) n.userData.weaveBolts.update(age, this.reducedMotion); });
      if (!this.reducedMotion && ['anchor', 'link'].includes(i.kind))
        i.g.traverse((n) => {
          const spin = n.userData.weaveSpin;
          if (spin) n.rotation[spin.axis] = spin.base + age * spin.rate;
          const slide = n.userData.weaveSlide;
          if (slide) {
            const t = (age * slide.speed + slide.phase) % 1;
            n.position.set(
              slide.a[0] + (slide.b[0] - slide.a[0]) * t,
              slide.a[1] + (slide.b[1] - slide.a[1]) * t,
              slide.a[2] + (slide.b[2] - slide.a[2]) * t
            );
          }
        });
      if (i.kind === 'anchor')
        i.g.traverse((n) => {
          if (n.userData.hinge !== undefined)
            n.rotation.z =
              (1 - scale) * 0.7 + (!this.reducedMotion ? 0.035 * Math.sin(age * 3 + n.userData.hinge) : 0);
        });
      if (i.kind === 'stance') {
        poseRoyalTools(i.g, i.data, this.reducedMotion ? 0 : age);
        if (i.data.facetStage) {
          const blade = i.g.getObjectByName('insignia-crystal');
          if (blade) blade.scale.y = 1.24 + .15 * i.data.facetStage;
        }
        const charge = (i.data.bank ?? 0) / s.preset(i.data).bankCap;
        i.g.getObjectByName('bank-quarters')?.children.forEach((arc, index) => { arc.visible = charge >= (index + 1) / 4; });
      }
      if (i.kind === 'stance' && !this.reducedMotion) i.g.rotation.y += Math.sin(age * 1.5) * 0.08;
      if (i.kind === 'stance' && !this.reducedMotion)
        i.g.traverse((n) => { if (n.userData.orbit) n.rotation.z = n.userData.orbitBase + age * 0.5 * n.userData.orbit; });
      if (!this.reducedMotion && (i.kind === 'stance' || i.g.userData.stancePhase)) {
        i.g.traverse((n) => {
          const motion = n.userData.stanceBeat;
          if (motion) {
            const wave = Math.sin(age * (motion.element === 'storm' ? 14 : 5) + motion.phase);
            n.position.y = motion.baseY + (motion.element === 'water' ? 0.12 : 0.04) * wave;
            n.scale.y = motion.baseScaleY * (1 + (motion.element === 'earth' ? 0.04 : 0.12) * wave);
          }
          if (n.userData.stanceWave) n.scale.setScalar(0.72 + 0.28 * Math.min(1, age / 0.28));
        });
      }
      if (!this.reducedMotion && i.kind === 'anchor-break')
        i.g.traverse((n) => { const p=n.userData.weavePulse; if (p) n.scale.copy(p.base).multiplyScalar(1 + p.amount * Math.sin(age * 12 + p.phase)); });
      if (i.kind === 'convergence' || (i.kind === 'anticipation' && i.data.family === 'convergence')) {
        const direction = i.data.direction ?? [0, 0, 1];
        i.g.rotation.y = Math.atan2(direction[0], direction[2]);
        poseConvergence(i.g, age, this.reducedMotion);
      }
      if (i.kind === 'counter' || i.g.userData.counterReversal) {
        const perfectOpen = Number.isFinite(i.data.perfectUntil) ? wanted.has(id) && s.m.tick < i.data.perfectUntil : undefined;
        animateCounterVisual(i.g, age, this.reducedMotion, perfectOpen);
      }
      if (i.data.family === 'counter' && ['partial', 'whiff'].includes(i.kind)) {
        const progress = age / i.life;
        i.g.scale.setScalar(this.reducedMotion ? 1 : 1 - progress * 0.32);
        if (i.kind === 'whiff') i.g.position.y = i.data.position[1] - (this.reducedMotion ? 0 : progress * 0.25);
      }
      if (i.kind === 'finisher') {
        for (const child of i.g.children) {
          if (child.userData.releasePetal) poseStanceRelease(child, age, this.reducedMotion);
        }
        if (i.g.userData.stancePhase) i.g.scale.set(i.g.userData.stanceRadius, 1, i.g.userData.stanceRadius);
        else i.g.scale.setScalar(1 + age * 7);
      }
      if (i.kind === 'reversal' && i.g.userData.counterReversal) i.g.scale.setScalar(1);
      else if (i.kind === 'reversal' && !i.g.userData.stancePhase) i.g.scale.setScalar(0.5 + age * 2);
      if (i.kind === 'worldshape') {
        const exit = i.exitStart === undefined ? 1 : Math.max(0, 1 - (s.m.tick - i.exitStart) / s.m.budget.tickRate / 0.3);
        // The terrain height and footprint are live from activation. Individual
        // outcrops rise from their planted feet; walking surfaces keep full scale.
        i.g.scale.set(exit, exit * exit, exit);
        animateWorldshape(i.g, age, this.reducedMotion);
      }
      driveBentSpace(i, age, i.kind === 'worldshape' ? i.g.scale.x : 1 - (i.g.userData.vfxExit ?? 0));
    }
    this.effects = this.effects.filter((id) => this.items.has(id));
  }
  clear() {
    for (const b of this.forceBlows ?? []) { b.live = false; b.fx.reset(); this.scene.remove(b.fx.group); }
    for (const id of [...this.items.keys()]) this.remove(id);
    clearWeaveExits(this);
    this.effects = [];
  }
  dispose() {
    this.clear();
    for (const b of this.forceBlows ?? []) { this.scene.remove(b.fx.group); b.fx.dispose(); }
    for (const r of this.resources) r.dispose();
  }
}
