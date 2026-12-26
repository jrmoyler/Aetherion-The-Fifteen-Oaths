import { Color, DoubleSide, Mesh, ShaderMaterial, Vector3 } from 'three';
import { LAYER } from '../../../core/Layers.js';
import { makeElementalForm } from './ElementalForms.js';

// Dark bevel and bright enamel. The space between ridges stays transparent so
// guards, bodies and the existing collision footprints remain legible.
const enamel = {
  fire: [0xd6360c, 0xffda83],
  frost: [0x2868a1, 0xebffff],
  storm: [0x6740ad, 0xe7e5ff],
  water: [0x0874ac, 0x9bffe7],
  earth: [0x885b43, 0xffce84],
  crystal: [0x9760be, 0xffdbf5],
  wind: [0x2e928f, 0xcbfff4],
  sound: [0x7850b2, 0xffcef5],
  nature: [0x38774d, 0xd9f79a],
  poison: [0x537530, 0xdcfa71],
  light: [0xd29628, 0xfff7cd],
  holy: [0xbc8b57, 0xffffe6],
  cosmic: [0x614a99, 0xabdcff],
  gravity: [0x6c486b, 0xffc99b],
  shadow: [0x533b80, 0xb5a2ff],
  void: [0x42317a, 0xda9fff],
  blood: [0x9e1940, 0xffa993],
  arcane: [0x6255aa, 0xd8baff],
  illusion: [0x266e92, 0xffa9f2],
  time: [0xa36426, 0xffe59b],
  motion: [0xb94c35, 0xffd787],
  tech: [0x16899b, 0xc8ffff],
  force: [0x835c40, 0xffdab7]
};

const familyIndex = { weave: 0, stance: 1, counter: 2, worldshape: 3, convergence: 4 };
const resolution = {
  weave: 'anchor',
  stance: 'finisher',
  counter: 'reversal',
  worldshape: 'worldshape',
  convergence: 'convergence'
};

// Contact cues carry a resolved hit position. Idle ticks never spawn these.
const contact = { weave: 'weave-burst', worldshape: 'terrain-pulse', stance: 'block' };

const vertexShader = /* glsl */ `
  attribute vec2 facet;
  attribute float crestSide, sector;
  uniform vec3 source, destination;
  uniform float family, age, charge, still, reach, contactBeat, groundHeight, fracture, highArrow;
  varying vec2 ridges, pathUv;
  varying float progress;
  void main() {
    ridges=facet; pathUv=uv;
    progress=age;
    float t=mix(age,0.55,still);
    float enter=smoothstep(0.0,0.64,t);
    vec3 p=position;
    vec3 center=destination;
    // Cylindrical orientation keeps the symbols upright at oblique arena
    // camera angles, with actual world depth in their bevels.
    vec3 right=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])+vec3(.00001,0.,0.));
    vec3 forward=vec3(-right.z,0.,right.x);
    float size=1.;
    if(crestSide>0. && (family<.5 || family>1.5)) {
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }
    if(family<.5) {
      // A drawn shuttle travels from the player's hand to this exact socket.
      if(charge>.5) {
        center=mix(source,destination,mix(enter,1.,still));
        center.y+=1.2+.36*sin(t*3.14159);
        size=.40+.30*enter;
      } else {
        center.y+=mix(1.4,0.72,contactBeat)+.52*t+1.55*highArrow;
        p.y+=contactBeat*.33*sin(3.14159*t);
        p.x*=1.+.4*t;
        size=.77;
      }
    } else if(family<1.5) {
      // The mantle clasps around the shoulders; a banked release casts the
      // same two halves outward. Keep its centre open around the face.
      float spread;
      p.x*=crestSide;
      if(charge>.5 || contactBeat>.5) {
        if(charge>.5) center=source;
        spread=1.18-.35*enter;
        center.y+=1.54; size=.51+.12*enter;
      } else {
        spread=.85+reach*.45*enter;
        center.y+=1.06+.56*sin(t*3.14159); size=.66+.11*sin(t*3.14159);
      }
      float cant=crestSide*(.13+.24*(1.-enter));
      p.xy=mat2(cos(cant),-sin(cant),sin(cant),cos(cant))*p.xy;
      center+=right*crestSide*spread;
    } else if(family<2.5) {
      // An open guard closes towards the wrist. The return only travels
      // along the defender-to-recipient segment supplied by the combat cue.
      if(charge>.5) {
        center=source; center.y+=1.45;
        p.x*=1.30-.4*enter;
        p.z-=.72*(1.-abs(p.x)); size=1.02;
      } else {
        center=mix(source,destination,mix(smoothstep(0.,.55,t),1.,still));
        center.y+=1.20+.31*sin(t*3.14159);
        p.x*=.79+.42*enter; size=1.05;
        if(fracture>.5) {
          // The compact returning prism separates at the real hit point.
          vec2 ray=vec2(cos(sector*2.0944+.26),sin(sector*2.0944+.26));
          p.xy=ray*(p.y*.38)+vec2(-ray.y,ray.x)*(p.x*.22)+ray*(.15+1.38*enter);
          p.z*=.45;
        }
      }
    } else if(family<3.5) {
      // A survey cut is flat on the ground, then the near edge hinges up
      // with the heave of the authoritative walking surface.
      float tilt=charge>.5 ? .14+.25*enter : .42+.96*enter;
      p.yz=mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*vec2(p.z,p.y);
      size=min(2.65,reach*.55);
      center.y+=charge>.5 ? .35 : .45+groundHeight+1.05*enter;
      size*=mix(1.,.67,contactBeat);
    } else {
      // Three sectors converge into one figure and separate after impact.
      float a=(sector+.5)*2.094395-3.14159;
      float gap=charge>.5 ? 1.12*(1.-enter) : .87*t*t;
      p.xy+=vec2(cos(a),sin(a))*gap;
      center.y+=charge>.5 ? 1.71-.42*enter : 1.33+.90*t;
      size=1.35;
    }
    vec3 world=center+size*(right*p.x+vec3(0.,p.y,0.)+forward*p.z);
    if(facet.y<0.) {
      if(family>.5) { gl_Position=vec4(2.,2.,2.,1.); return; }
      vec3 start=charge>.5 ? source+vec3(0.,1.18,0.) : destination+vec3(0.,.13,0.);
      vec3 line=center-start;
      float lengthMetres=length(line);
      vec3 direction=line/max(lengthMetres,.001);
      vec3 radial=cross(direction,vec3(0.,1.,0.));
      if(dot(radial,radial)<.01) radial=right;
      radial=normalize(radial);
      vec3 other=normalize(cross(radial,direction)+vec3(.00001));
      float along=uv.x;
      float a=along*9.5+facet.y*2.0944-t*3.7;
      float taper=sin(along*3.14159);
      float throat=min(lengthMetres*.08,.13);
      vec3 twist=throat*taper*(radial*cos(a)+other*sin(a));
      vec3 widthAxis=cross(direction,normalize(cameraPosition-center+vec3(.00001)));
      world=mix(start,center,along)+twist+widthAxis*uv.y*(.008+.025*taper);
    }
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`;

const fragmentShader = /* glsl */ `
  uniform vec3 tint, edge;
  uniform float still, charge, family;
  varying vec2 ridges, pathUv;
  varying float progress;
  void main() {
    float t=mix(progress,.55,still);
    float end=1.-smoothstep(.65,1.,progress);
    float edgeTravel=smoothstep(-.06,.10,t*1.5-pathUv.x);
    float seam=exp(-80.*abs(pathUv.x-fract(t*1.43+.09*ridges.y)));
    float bevel=pow(ridges.x,1.45);
    vec3 metal=mix(tint*.32,tint*1.6,bevel);
    vec3 color=mix(metal,edge,(.14+.51*ridges.y)*bevel)+edge*seam*(.50+.5*bevel);
    float alpha=mix(.24,1.,edgeTravel)*(.72+.24*bevel)*end;
    if(family<.5) {
      float fibre=.5+.5*cos(28.*pathUv.y+3.*sin(pathUv.x*13.-t*3.));
      float shoulder=1.-smoothstep(.10,.32,abs(abs(pathUv.y)-.72));
      color=color*(.74+.20*fibre)+edge*.23*shoulder*bevel;
      if(ridges.y<0.) {
        float pulse=pow(max(0.,cos(15.*pathUv.x-10.*t+ridges.y)),6.);
        color=mix(tint,edge,.45+.55*pulse)*(1.1+pulse);
        alpha=(.32+.62*pulse)*(1.-.35*abs(pathUv.y))*end;
      }
    }
    gl_FragColor=vec4(color,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

function sharedMaterial(view) {
  if (view.mat.invocation) return view.mat.invocation;
  const material = new ShaderMaterial({
    name: 'Mechanic invocation enamel',
    vertexShader,
    fragmentShader,
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
    uniforms: {
      source: { value: new Vector3() },
      destination: { value: new Vector3() },
      family: { value: 0 },
      age: { value: 0 },
      charge: { value: 0 },
      still: { value: 0 },
      reach: { value: 1 },
      contactBeat: { value: 0 },
      groundHeight: { value: 0 },
      fracture: { value: 0 },
      highArrow: { value: 0 },
      tint: { value: new Color() },
      edge: { value: new Color() }
    }
  });
  view.mat.invocation = material;
  view.resources.push(material);
  return material;
}

export function addInvocation(view, item, preset) {
  const { kind, data, g } = item;
  const family = preset?.family;
  if (!family || (kind !== 'anticipation' && kind !== resolution[family] && kind !== contact[family]))
    return;
  const colors = enamel[preset.element];
  if (!colors || !data.position || (data.facetReturn && !data.facetReturn.recipientId)) return;
  const key = 'invocation:' + preset.element;
  if (!view.geo[key]) {
    view.geo[key] = makeElementalForm(preset.element);
    view.resources.push(view.geo[key]);
  }
  const material = sharedMaterial(view);
  const mesh = new Mesh(view.geo[key], material);
  mesh.name = key;
  mesh.layers.set(LAYER.VFX);
  mesh.frustumCulled = false; // World-space endpoints may lie outside the local geometry's bounds.
  mesh.raycast = () => {};
  const charge = kind === 'anticipation';
  const source = new Vector3().fromArray(
    data.from ?? view.s.m.entities.get(data.ownerId)?.position ?? data.position
  );
  const destination = new Vector3().fromArray(data.position);
  // Raise only the directional emblem, leaving the socket and guide at
  // their actual world position.
  const highArrow = kind === 'anchor' && data.uid === 'mechanics/weave/vector-rail';
  // After a step or swap the traveller starts on the relocated defender.
  // Fly the enamel symbol above the exchange, keeping both roots in place.
  if (kind === 'reversal' && (data.counterOutcome?.stepped || data.counterOutcome?.swapped)) {
    source.y += 1.35;
    destination.y += 1.35;
  }
  const duration = charge ? preset.anticipation : Math.min(item.life ?? 0.68, 0.76);
  const state = { mesh, age: 0, duration };
  const reach = data.visualRadius ?? preset.radius ?? preset.finisherRadius ?? 2;
  mesh.onBeforeRender = () => {
    const u = material.uniforms;
    u.source.value.copy(source);
    u.destination.value.copy(destination);
    u.family.value = familyIndex[family];
    u.highArrow.value = highArrow ? 1 : 0;
    u.age.value = state.age;
    u.charge.value = charge ? 1 : 0;
    u.still.value = view.reducedMotion ? 1 : 0;
    u.reach.value = reach;
    u.contactBeat.value = kind === contact[family] ? 1 : 0;
    u.groundHeight.value = preset.height ?? 0;
    u.fracture.value = kind === 'reversal' && preset.uid === 'mechanics/counter/facet-reprisal' ? 1 : 0;
    u.tint.value.setHex(colors[0]);
    u.edge.value.setHex(colors[1]);
    material.uniformsNeedUpdate = true;
  };
  item.invocation = state;
  g.add(mesh);
}

export function poseInvocation(item, age) {
  const state = item.invocation;
  if (!state) return;
  state.age = Math.min(1, Math.max(0, age / state.duration));
  state.mesh.visible = state.age < 1;
}
