import { animateDomainNode, addDomainContact } from './WorldDomainArt.js';
import { FIELD_PALETTES, ensureTerrainPaint, buildExpandedTerrain } from './WorldshapeExpansionArt.js';
import { addStormgroundDischarge } from './StormgroundDischarge.js';
import { addFormation, floodChannel } from './WorldshapeFormations.js';
import { FLOOD_SURFACE_HEIGHT, worldshapeRidgeLayout } from './worldshapeVariants.js';
import { DoubleSide, Group, Mesh, RingGeometry, ShaderMaterial } from 'three';
import { LAYER } from '../../../core/Layers.js';
import { WORLDSHAPE_TERRAINS } from './WorldshapeLook.js';
import { attachWorldshapeFx, createWorldshapeShockMaterial } from './WorldshapeShaders.js';
import { createWorldshapeGround, createWorldshapeHero } from './WorldshapeHeroGeometry.js';

/**
 * worldshapeVisuals — the solid rigs of the five authored terrains, their
 * deterministic animation, and the damage-pulse cue.
 *
 * The solids are the readable gameplay: every ridge, spire and pylon stands
 * on a collision centre the `WorldshapeManager` actually uses, and every
 * vertex stays inside the advertised field radius. The glacier's ramp is the
 * very cone the height query samples, so feet meet visible ice. The shader
 * layers that sit on top (field lines, ground treatment, veil, motes, spray,
 * shimmer) are added by `WorldshapeHeroGeometry#addWorldshapeHero`.
 *
 * Animation is a pure function of combat age, tagged per node as
 * `userData.worldshapeMotion` and driven by `animateWorldshape`; reduced
 * motion holds the authored first pose.
 *
 * The pulse cue (0.35 s) is a ring plus element debris, and now a shader
 * shockwave that bursts from the centre to the rim and fades on its own cue
 * age, so the pulse reads as an event rather than a flashing decal. The
 * engine half of the same beat — camera shake, screen flash, a light punch
 * and the terrain's ground mark, on arrival and on every pulse — is
 * `WorldshapeBeats#worldshapeBeat`, played by the host that owns `app`.
 */
const TAU = Math.PI * 2;
const RISE_TIME = { continental:0.55, scorched:0.38, glacier:0.65, stormground:0.30, glass:0.44 };

/** Tag a node for `animateWorldshape`, recording its authored rest pose. */
function motion(node, type, phase = 0, extra = {}) {
  node.userData.worldshapeMotion = { type, phase, baseY: node.position.y, baseScale: node.scale.y, ...extra };
  return node;
}

/** Unscaled ground plan, in cast-local coordinates (+Z is forward). */
// A narrow graduated boundary keeps the true placement radius visible without
// drawing a solid tube in front of the smaller terrain and collision plans.
// Local contour fields. Each zero crossing prints a stroke inside the
// existing gameplay outline. One shared program, no per-frame geometry.
const contours = {
  earth: 'sin(19.*r + 2.1*sin(6.*x+3.*y) + sin(9.*y))',
  fire: 'cos(7.*ang + 4.*r + 1.2*sin(9.*r)) - .62',
  frost: 'min(abs(sin(3.*ang))*r*4.,abs(abs(cos(3.*ang))*r-.49)*6.)',
  storm: 'sin(4.*ang + 2.3*abs(fract(r*3.)-.5) + .3*sin(32.*r))',
  water: 'sin(15.*y + 1.4*sin(6.*x + y*2.))',
  crystal: 'abs(fract(x*2.+y)-.5) + abs(fract(x*2.-y)-.5) - .5',
  wind: 'sin(13.*x + 2.*sin(4.*y + x*3.)) - .55',
  sound: 'cos(24.*r) - .58*cos(8.*ang)',
  nature: 'abs(x)*5. - abs(sin(9.*y+abs(x)*3.))',
  poison: 'length(fract(plan*3.+.16*sin(plan.yx*7.))-.5)-.29',
  light: 'sin(6.*ang) * r',
  holy: 'cos(4.*ang) - 3.*(r-.55)',
  cosmic: 'length(vec2(1.6*x+y,y))-.64',
  gravity: 'sin(3.*ang + 8.*log(.3+r))',
  shadow: 'length(vec2(x+.24,y))-.55+.09*cos(6.*ang)',
  void: 'abs(r-.53)-.075*(1.+sin(5.*ang+3.*r))',
  blood: 'abs(sin(3.*ang+sin(7.*r))) - .34*r',
  arcane: 'abs(fract(3.*turn+.5)-.5)+abs(r-.55)-.28',
  illusion: 'cos(12.*x+4.*y)+cos(11.*y-3.*x)',
  time: 'abs(r-.67)-.09*step(.45,fract(12.*turn))',
  motion: 'sin(12.*(y+.68*abs(x))) - .54',
  tech: 'max(abs(fract(2.6*x)-.5),abs(fract(2.6*y)-.5))-.32',
  force: 'max(abs(x)*.866+abs(y)*.5,abs(y))-.6'
};
const elements = Object.keys(contours);
const fieldCode = elements.map((key, i) =>
  `if (field == ${i}) return ${contours[key]};`).join('\n');

function addSurveyBoundary(view, group, material, radius, element) {
  if (!view.geo.surveyBoundary) {
    view.geo.surveyBoundary = new RingGeometry(0.001, 1.007, 144);
    view.mat.surveyBoundary = new ShaderMaterial({
      uniforms: { field: { value: 0 }, ink: { value: view.mat[material].color.clone() } },
      transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true,
      vertexShader: `varying vec2 plan;
        void main() {
          plan=position.xy;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `uniform vec3 ink; uniform int field; varying vec2 plan;
        float contour(float r, float ang, float turn) {
          float x=plan.x,y=plan.y;
          ${fieldCode}
          return 1.;
        }
        void main() {
          float r=length(plan), aa=max(fwidth(r),.001);
          float ang=atan(plan.y,plan.x);
          float turn=ang/6.2831853+.5;
          float sector=turn*24., tick=abs(fract(sector+.5)-.5);
          float major=step(abs(mod(floor(sector+.5)+3.,6.)-3.),.01);
          float radiusLine=1.-smoothstep(.005,.006+aa,abs(r-.992));
          float marks=(1.-smoothstep(.024,.044+fwidth(sector),tick))
                      *smoothstep(.955-.04*major,.968-.04*major,r);
          float notch=smoothstep(.05,.11,tick);
          float veins=.5+.5*sin(ang*6.+r*9.)*cos(r*14.-ang*3.);
          float innerFill=(1.-smoothstep(.0,.98,r))*(.22+.18*veins);
          float path=contour(r,ang,turn);
          float width=max(.0001,fwidth(path));
          float stroke=(1.-smoothstep(.32,1.25,abs(path)/width))
                     *smoothstep(.22,.38,r)*(1.-smoothstep(.78,.89,r));
          float dr=.92-r;
          float rimGlow=exp(-22.*dr*dr)*.48;
          float rim=max(.78*radiusLine*notch,.92*marks);
          float alpha=clamp(innerFill+rimGlow+rim+.42*stroke,0.,.88)*(1.-smoothstep(.999,1.+aa,r));
          vec3 deep=ink*.22;
          vec3 hot=mix(ink,vec3(1.),.42)*1.55;
          vec3 col=mix(deep,hot,clamp(rim+rimGlow*.76+veins*.18+stroke*.58,0.,1.));
          gl_FragColor=vec4(col,alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    view.resources.push(view.geo.surveyBoundary, view.mat.surveyBoundary);
  }
  const boundary = view.mesh('surveyBoundary', 'surveyBoundary', group, 0, .06, 0, radius);
  boundary.name = 'field-boundary';
  boundary.rotation.x = -Math.PI / 2;
  boundary.castShadow = boundary.receiveShadow = false;
  const field = elements.indexOf(element);
  boundary.onBeforeRender = () => {
    boundary.material.uniforms.field.value = field;
    boundary.material.uniforms.ink.value.copy(view.mat[material].color);
    boundary.material.uniformsNeedUpdate = true;
  };
}

export function buildWorldshapeTelegraph(view, group, spec, aiming) {
  const material = FIELD_PALETTES[spec.style] ? ensureTerrainPaint(view,spec.style) : { fire: 'fire', frost: 'ice', storm: 'storm', water: 'water', crystal: 'ice', earth: 'bronze' }[spec.element];
  addSurveyBoundary(view, group, material, spec.radius, spec.element);
  if (spec.domain) {
    const key = 'worldshapeHero:'+spec.style;
    if (!view.geo[key]) {view.geo[key]=createWorldshapeHero(spec.style);view.resources.push(view.geo[key]);}
    const path = view.mesh(key,material,group,0,.095,0,spec.radius,1,spec.radius);
    path.name='domain-plan:'+spec.style;
  }
  for (const [right, forward, radius] of worldshapeRidgeLayout(spec)) {
    const ridge = view.ring(group, material, radius);
    ridge.position.set(right, 0.07, forward);
    ridge.name = 'ridge-footprint';
  }
  if (aiming) {
    const blocked = new Group();
    for (const side of [-1, 1]) {
      const bar = view.mesh('box', 'fire', blocked, 0, 0.16, 0, 0.16, 0.08, 2.4);
      bar.rotation.y = side * Math.PI / 4;
    }
    group.add(blocked);
    group.userData.blocked = blocked;
    blocked.visible = false;
  }
  if (spec.current) {
    for (const forward of [-1.4, 0, 1.4]) {
      for (const side of [-1, 1]) {
        const arm = view.mesh('box', material, group, side * 0.2, 0.08, forward, 0.06, 0.05, 0.62);
        arm.rotation.y = -side * Math.PI / 4;
      }
    }
  }
}

/** The collision forms carry the silhouette. The arena floor stays visible between them. */
export function buildWorldshapeVariant(v, g, data, spec) {
  const style = spec.style ?? 'continental', radius = spec.radius;
  const [dx, , dz] = data.direction;
  const ridges = data.ridges?.map(r => [r.x - data.position[0], r.z - data.position[2], r.r]) ??
    worldshapeRidgeLayout(spec).map(([side, fore, r]) => [dz * side + dx * fore, -dx * side + dz * fore, r]);
  if (spec.height && !FIELD_PALETTES[style]) {
    const ramp = v.geo.ramp.parameters;
    const material = style === 'glacier' ? 'glacialGround' : 'continentalGround';
    const surface = v.mesh('ramp', material, g, 0, spec.height / 2, 0,
      radius / ramp.radius, spec.height / ramp.height, radius / ramp.radius);
    surface.name = style === 'glacier' ? 'glacier-surface' : 'continental-surface';
  }
  if (FIELD_PALETTES[style]) {
    buildExpandedTerrain(v,g,data,spec,ridges);
    return;
  }
  ridges.forEach(([x, z, r], i) => {
    const formation = addFormation(v, g, style, i, x, z, r);
    formation.position.y = (spec.height ?? 0) * Math.max(0, 1 - Math.hypot(x, z) / radius);
    motion(formation, 'uplift', i * 0.045, { style, yaw: formation.rotation.y });
  });
  if (style === 'stormground' && ridges.length === 2)
    addStormgroundDischarge(v, g, ridges);
  if (style === 'floodplain') {
    const water = addFormation(v, g, style, 0, 0, 0, radius);
    water.rotation.y = Math.atan2(dx, dz);
    // Flecks share the stream mesh's centerlines and turn with each bend.
    // Stagger both speed and spacing so the water never reads like a conveyor.
    for (let lane = -3; lane <= 3; lane++) for (let i = 0; i < 2; i++) {
      const side = lane * 0.185, span = radius * Math.sqrt(0.83 ** 2 - side ** 2);
      const marker = v.mesh('shard', 'terrainFoam', g, 0, FLOOD_SURFACE_HEIGHT, 0,
        0.036 + 0.012 * (i + 1), 0.022, 0.09 + 0.046 * (1 + Math.sin(lane + i)));
      const phase = ((lane + 3) * 0.173 + i * 0.49 + 0.12) % 1;
      const speed = 0.11 + 0.04 * Math.cos(lane * 1.7);
      const along = span * (2 * phase - 1), cross = radius * floodChannel(lane, phase);
      marker.position.set(dx * along + dz * cross, FLOOD_SURFACE_HEIGHT, dz * along - dx * cross);
      marker.rotation.y = Math.atan2(dx, dz);
      motion(marker, 'current', phase, { dx, dz, lane, radius, span, speed });
    }
    return;
  }
  // Talus grounds each obstacle. Small, leaning fragments collect at the
  // feet of the formations rather than orbiting in unrelated concentric rings.
  const debris = { continental:'strata', scorched:'terrainFire', glacier:'terrainIce',
    stormground:'terrainStorm', glass:'terrainGlass' }[style];
  ridges.forEach(([x, z, r], index) => {
    for (let k = 0; k < 8; k++) {
      const a = k * 2.399 + index, d = r * (0.55 + 0.13 * (k % 3));
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      const floor = (spec.height ?? 0) * Math.max(0, 1 - Math.hypot(px, pz) / radius);
      const chip = v.mesh('shard', debris, g, px, floor + 0.10, pz,
        0.09 + 0.055 * (k % 4), 0.06 + 0.05 * ((k + index) % 4), 0.11 + 0.06 * (k % 2));
      chip.rotation.set(k * 0.31, a, Math.sin(a) * 0.56);
      if (k % 3 === 0 && style !== 'continental') {
        const spark = v.mesh('shard', style === 'scorched' ? 'fire' : debris, g, px, floor + 0.31, pz,
          0.032, style === 'stormground' ? 0.21 : 0.07, 0.028);
        motion(spark, style === 'scorched' ? 'ember' : style === 'stormground' ? 'arc' : 'glint', a);
      }
    }
  });
}

/** Animation is a pure function of combat time; reduced motion holds the authored first pose. */
export function animateWorldshape(root, age, reducedMotion) {
  root.traverse((node) => {
    animateDomainNode(node,age);
    const m = node.userData.worldshapeMotion;
    if (!m) return;
    if (m.type === 'spillway') {
      if (!reducedMotion) {
        const t = (m.phase + age * .35) % 1;
        const z = (t - .5) * m.span;
        node.position.set(m.x + .16 * Math.sin(t * 6 + m.phase), m.height * (1 - Math.hypot(m.x,z) / m.radius) + .18 + .28*Math.sin(t*Math.PI), z);
        node.scale.setScalar(.35 + .65*Math.sin(t*Math.PI));
      }
      return;
    }
    if (m.type === 'meridian') {
      // The sweep indicates the authoritative hit lane, including under reduced motion.
      node.rotation.y = Math.atan2(m.direction[0], m.direction[2]) + age * .78;
      return;
    }
    if (reducedMotion) return;
    if (m.type === 'uplift') {
      const t = Math.min(1, Math.max(0, (age - m.phase) / (RISE_TIME[m.style] ?? .48)));
      const settle = t * (2 - t);
      // The foot remains planted and visible as soon as cover is active.
      node.scale.y = 0.30 + 0.70 * settle;
      node.rotation.y = m.yaw + (m.style === 'glass' ? 0.19 : m.style === 'glacier' ? 0.10 : 0) * (1 - settle);
    } else if (m.type === 'discharge') {
      const beat = age % 0.8;
      node.visible = beat < 0.17 || (beat > 0.27 && beat < 0.33);
    } else if (m.type === 'current') {
      const u = ((m.phase + age * m.speed) % 1 + 1) % 1;
      const along = (u * 2 - 1) * m.span, side = floodChannel(m.lane, u) * m.radius;
      const tangent = (floodChannel(m.lane, Math.min(1, u + 0.01)) - floodChannel(m.lane, u)) * m.radius;
      node.position.x = m.dx * along + m.dz * side;
      node.position.z = m.dz * along - m.dx * side;
      node.rotation.y = Math.atan2(m.dx, m.dz) + Math.atan2(tangent, 0.02 * m.span);
      node.scale.y = m.baseScale * Math.min(1, (1 - Math.abs(u * 2 - 1)) * 9);
    } else if (m.type === 'ember') node.position.y = m.baseY + 0.35 * ((age * 0.7 + m.phase) % 1);
    else if (m.type === 'flame') node.scale.y = m.baseScale * (0.82 + 0.18 * Math.sin(age * 9 + m.phase));
    else if (m.type === 'arc') node.scale.y = m.baseScale * (0.35 + 0.65 * Math.abs(Math.sin(age * 13 + m.phase)));
    else if (m.type === 'glint') node.scale.y = m.baseScale * (0.65 + 0.35 * Math.sin(age * 4 + m.phase));
    else if (m.type === 'crystal') node.scale.y = m.baseScale * (0.97 + 0.03 * Math.sin(age * 2 + m.phase));
  });
}

/** Style → terrain slug, for pulse rings of the authored variants. */
const STYLE_SLUG = {
  scorched: 'the-scorched-kingdom',
  glacier: 'glaciers-dominion',
  stormground: 'stormground',
  floodplain: 'the-living-floodplain',
  glass: 'the-glass-labyrinth'
};

/** Shader shockwave for one pulse, on the pooled ground disc. */
function pulseShock(v, g, data, spec, r) {
  const slug = FIELD_PALETTES[spec?.style] ? spec.style : STYLE_SLUG[spec?.style] ?? 'continental-uprising';
  const geoKey = 'worldshapeGround:geometry';
  if (!v.geo[geoKey]) {
    v.geo[geoKey] = createWorldshapeGround();
    v.resources.push(v.geo[geoKey]);
  }
  const matKey = `worldshapePulse:${slug}`;
  if (!v.mat[matKey]) {
    const m = createWorldshapeShockMaterial(slug, v.terrainTime, spec?.height ?? data?.height ?? 0);
    m.name = matKey;
    v.mat[matKey] = m;
    v.resources.push(m);
  }
  const ring = new Mesh(v.geo[geoKey], v.mat[matKey]);
  ring.name = `worldshape-pulse:${slug}`;
  ring.scale.set(r, 1, r);
  ring.castShadow = false;
  ring.receiveShadow = false;
  ring.layers.set(LAYER.VFX);
  g.add(ring);
  attachWorldshapeFx(ring, v, { kind: 'shock', terrain: WORLDSHAPE_TERRAINS[slug], life: 0.35 });
  return ring;
}

/** One damage pulse: an element-shaped ring of debris plus the shockwave. */
export function buildWorldshapePulse(v, g, data, spec) {
  const r = spec?.radius ?? 4;
  const style = spec?.style;
  const material = FIELD_PALETTES[style] ? ensureTerrainPaint(v,style) : { scorched: 'fire', glacier: 'ice', stormground: 'storm', floodplain: 'water', glass: 'terrainGlass' }[style] ?? 'gold';
  if (spec?.domain) {
    addDomainContact(v,g,data,spec,material);
    for (const point of data.domainFocus ?? []) {
      const x = point[0]-data.position[0], z=point[2]-data.position[2];
      const halo = v.ring(g,material,.54,.15);
      halo.position.set(x,.15,z);
      for(let k=0;k<6;k++){
        const a=k*TAU/6;
        const spike = v.mesh('shard',material,g,x+.40*Math.cos(a),.39,z+.40*Math.sin(a),.06,.38,.06);
        spike.rotation.z=.45*Math.cos(a);spike.rotation.x=.45*Math.sin(a);
      }
    }
  } else if (style === 'floodplain') {
    const [dx, , dz] = data.direction ?? [0, 0, 1];
    for (let i = 0; i < 13; i++) {
      const side = (i % 5 - 2) * 0.53, along = (i % 3 - 1) * 0.94 + Math.sin(i * 2.4) * 0.4;
      const crest = v.mesh('shard', 'terrainFoam', g,
        dx * along + dz * side, 0.12 + 0.06 * (i % 3), dz * along - dx * side,
        0.07, 0.1 + (i % 3) * 0.04, 0.32);
      crest.rotation.y = Math.atan2(dx, dz);
    }
  } else {
    const count = style === 'stormground' ? 12 : 10;
    for (let i = 0; i < count; i++) {
      const a = (i * TAU) / count, d = r * (style === 'scorched' ? 0.6 : 0.78);
      const n = v.mesh(style === 'stormground' ? 'box' : 'shard', material, g,
        Math.sin(a) * d, 0.24, Math.cos(a) * d,
        style === 'glass' ? 0.18 : 0.09, style === 'scorched' ? 0.5 : 0.3, 0.09);
      n.rotation.z = a;
    }
  }
  pulseShock(v, g, data, spec, r);
}
