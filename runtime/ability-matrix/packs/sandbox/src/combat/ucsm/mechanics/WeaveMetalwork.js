import { ExtrudeGeometry, Shape } from 'three';

// Each outline is authored in metres in its mounting plane. The body and
// bevel receive different light without another material or a second mesh.
function outline(style) {
  const s = new Shape();
  if (style === 'fire') {
    // Heat-darkened hearth claw with an open hooked lip.
    s.moveTo(0.12, 0.28); s.bezierCurveTo(0.32, 0.31, 0.72, 0.53, 0.72, 0.86);
    s.bezierCurveTo(0.71, 1.25, 0.48, 1.37, 0.58, 1.69);
    s.bezierCurveTo(0.32, 1.49, 0.34, 1.18, 0.49, 0.91);
    s.bezierCurveTo(0.54, 0.66, 0.31, 0.51, 0.12, 0.49);
  } else if (style === 'frost') {
    // A dendrite with paired lateral branches and an exposed fracture.
    const corners = [[-.11,0],[-.08,.55],[-.43,.86],[-.49,1.05],[-.12,.8],[-.16,1.13],[-.31,1.38],[-.13,1.29],[.04,1.91],[.09,1.19],[.4,1.48],[.32,1.17],[.12,.93],[.12,.68],[.36,.86],[.28,.63],[.09,.44],[.12,0]];
    corners.forEach(([x,y],i)=>i ? s.lineTo(x,y) : s.moveTo(x,y));
  } else if (style === 'storm') {
    // Tapered horn electrode, leaving an air gap between opposing tips.
    s.moveTo(.07,0); s.bezierCurveTo(.24,.29,.55,.48,.57,.81);
    s.quadraticCurveTo(.58,1.10,.38,1.28); s.lineTo(.45,.94);
    s.bezierCurveTo(.48,.59,.21,.5,-.02,.28); s.lineTo(-.05,.04);
  } else if (style === 'water') {
    // A cast spillway hooks over the reservoir rim, then sweeps out to a lip.
    s.moveTo(.21,.13); s.bezierCurveTo(.83,.25,.54,.71,.37,1.04);
    s.bezierCurveTo(.23,1.32,.36,1.60,.59,1.62);
    s.quadraticCurveTo(.79,1.63,.81,1.48); s.lineTo(.68,1.49);
    s.quadraticCurveTo(.51,1.62,.48,1.38); s.bezierCurveTo(.48,1.05,.86,.72,.74,.39);
    s.quadraticCurveTo(.65,.13,.27,.08);
  } else if (style === 'earth') {
    // A wedge of broken crust exposes an irregular, sloping fault seam.
    const corners = [[-.50,.10],[-.41,.40],[-.30,.44],[-.35,.58],[.07,.72],[.17,.68],[.35,.81],[.53,.77],[.39,.49],[.26,.45],[.31,.27],[-.08,.13]];
    corners.forEach(([x,y],i)=>i ? s.lineTo(x,y) : s.moveTo(x,y));
  } else if (style === 'crystal') {
    // The pointed arch has a hollow nave between a pair of flying buttresses.
    s.moveTo(-.58,.12); s.bezierCurveTo(-.63,.56,-.46,1.35,0,1.92);
    s.bezierCurveTo(.44,1.36,.64,.58,.58,.12); s.lineTo(.43,.14);
    s.bezierCurveTo(.40,.78,.25,1.32,0,1.60);
    s.bezierCurveTo(-.25,1.32,-.40,.78,-.43,.14);
  } else {
    // Cambered turbine vane: broad at the root, swept and tapered at the tip.
    s.moveTo(-.09,.12); s.bezierCurveTo(-.20,.26,-.18,.48,.02,.72);
    s.quadraticCurveTo(.15,.87,.28,.90); s.bezierCurveTo(.23,.64,.03,.32,.07,.15);
  }
  s.closePath();
  return s;
}

export function weaveMetalwork(view, style) {
  const key = 'weaveMetalwork:' + style;
  if (!view.geo[key]) {
    const depth = style === 'earth' ? .25 : style === 'frost' ? .10 : .057;
    const geometry = new ExtrudeGeometry(outline(style), {
      depth, curveSegments: 10, bevelEnabled: true, bevelSize: .018,
      bevelThickness: .016, bevelSegments: 2
    });
    geometry.translate(0, 0, -depth / 2);
    geometry.computeBoundingSphere();
    geometry.name = key;
    view.geo[key] = geometry;
    view.resources.push(geometry);
  }
  return key;
}

// Cast and fractured pieces have different tooling. Work at object scale
// and antialias the inlay at distance so a distant network doesn't sparkle.
const toolmarks = {
  fire: 'p.y * 5.5 - p.x * 3.0 + .35 * sin(p.y * 8.0)',
  frost: 'p.y * 3.2 - abs(p.x) * 5.2',
  storm: 'p.y * 6.3 - p.x * 1.3',
  water: 'p.x * 6.1 + 1.1 * sin(p.y * 4.6)',
  earth: 'p.y * 5.3 - p.x * 1.9 + .21 * sin(p.x * 10.0)',
  crystal: 'p.y * 2.6 + abs(p.x) * 4.4',
  wind: 'p.x * 6.0 + p.y * 1.7 - p.y * p.y * 3.4'
};
export function carvedWeaveMesh(view, style, base, parent, ...placement) {
  const key = 'weaveFinish:' + style + ':' + base;
  if (!view.mat[key]) {
    const material = view.mat[base].clone();
    material.name = key;
    material.roughness = style === 'earth' ? .83 : style === 'frost' ? .30 : .41;
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWeaveCarving;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWeaveCarving = position;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWeaveCarving;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 p = vWeaveCarving;
          float cut = ${toolmarks[style]};
          float edge = abs(fract(cut + .5) - .5);
          float aa = clamp(fwidth(cut), .01, .19);
          float line = 1.0 - smoothstep(.06, .06 + aa, edge);
          float land = smoothstep(-.1, .35, sin(cut * 6.283));
          diffuseColor.rgb *= .64 + .31 * land;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.36 + vec3(.035, .024, .012), line * .74);
        `);
    };
    // onBeforeCompile contains the same JS body for every style.
    material.customProgramCacheKey = () => 'weave-carving-' + style;
    view.mat[key] = material;
    view.resources.push(material);
  }
  return view.mesh(weaveMetalwork(view, style), key, parent, ...placement);
}
