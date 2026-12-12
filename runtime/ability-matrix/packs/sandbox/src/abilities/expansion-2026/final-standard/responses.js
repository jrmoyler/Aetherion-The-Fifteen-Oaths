// The field is what the artifact does to the surrounding space. The same small
// grid can describe a fractured road, a compression wave or a sheet of cloth.
// Each section has a central crease and two banks, so grazing light catches
// real changes of slope. No frame-time geometry uploads or particle sprites.
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, ShaderMaterial, Vector3 } from 'three';
import { LAYER } from '../../../core/Layers.js';
import { frame } from '../../../core/FrameUniforms.js';

const shapes = {
  // Basalt sleepers heave out of the ground along the wheel's travelled path.
  // The near slabs settle while the two foremost banks are still breaking.
  lithicMomentum: [22, `
    float k=floor(lane*.5), side=mod(lane,2.)*2.-1.;
    float seed=fract(sin(lane*12.83+.73)*437.36);
    float track=(k+.28+.35*seed)/11.;
    float born=smoothstep(track-.085,track,front), old=max(0.,front-track);
    float heave=born*(.34+.72*exp(-8.*old))*(1.-.60*life);
    float footprint=pow(max(.001,sin(PI*s)),.46);
    float span=(.13+.16*seed)*footprint;
    vec3 p=vec3(side*(.19+.17*seed+(.39+.83*seed)*s+.10*sin(k*6.3+s*8.)),.035,
                (track-1.)*distanceAlong);
    p.z+=w*span*clamp(distanceAlong/6.,.12,1.5)+(seed-.48)*s*.73;
    p.y+=heave*(.18+.65*footprint)*(.72+.45*seed)*(1.-.85*abs(w));
    p.x*=radius*.32;
    strength=born; return p;`],
  // Each petal splits the central ray into a bent prism spectrum with a
  // hooked tip. Replay brings the rays back through the gem.
  diamondRemembrance: [7, `
    float angle=lane*TAU/7.+.17, turn=angle+.29*s;
    vec2 radial=vec2(sin(turn),cos(turn)), tangent=vec2(radial.y,-radial.x);
    float fan=sin(PI*s), r=mix(.17,.95,s)*radius*reach;
    vec2 xz=radial*r+tangent*(w*.35+.13*sin(s*8.+lane))*fan;
    float h=(.19+.67*fan+pow(s,7.)*.91)*reach;
    h+=fan*(1.-abs(w))*.16+fan*.26*exp(-18.*abs(s-abs(2.*life-1.)));
    return vec3(xz.x,h,xz.y);`],
  // Curved fronts meet head-on. Each goes flat at the shared pressure node.
  antiphase: [8, `
    float side=mod(lane,2.)*2.-1., k=floor(lane*.5);
    if(lane>=6.){
      // A pair of tall acoustic foils springs apart at deployment and
      // pinches into a single cancelling node when a hostile front lands.
      float bell=sin(PI*s), pulse=.5+.5*cos(clock*5.-s*7.);
      float gap=(1.-.92*contact)*radius*.72;
      float y=.10+3.0*s;
      float x=side*gap*(.12+.86*bell)*(1.+.13*pulse);
      strength=(1.-spent*.91)*(.80+.20*pulse)+contact;
      return vec3(x+side*.13*(1.-abs(w))*bell,y*reach,w*(.05+.58*bell));
    }
    float stepPhase=fract(clock*.58+k/3.), node=sin(PI*stepPhase);
    strength=(1.-spent*.87);
    float bow=sin(PI*s), span=(s-.5)*radius*1.52;
    float x=side*radius*(1.-stepPhase)*(.72+.17*bow)*(1.-contact);
    float height=(.12+.75*bow)*node*reach;
    return vec3(x+w*.16+.13*bow*side,.07+height*(1.-.70*abs(w)),span*reach);`],
  // Blades of a photographic shutter throw converging shafts downrange; the
  // cone narrows to the aperture at exposure, then reopens in the afterimage.
  daybreakExposure: [16, `
    if(lane>=8.){
      float a=TAU*(lane-8.)/8.;
      vec2 beam=vec2(cos(a),sin(a));
      vec2 normal=vec2(-beam.y,beam.x);
      // A short target-specific exposure etches six rays beside the light shaft.
      // Its central shaft reaches the selected body's actual contact point.
      strength=afterimage;
      if(lane<10.) {
        vec3 p=mix(vec3(0.,2.1*formScale,0.),target,s);
        p.xz+=normal*w*(.10+.14*sin(PI*s))*afterimage;
        p.xz+=beam*.055*cos(s*TAU*2.);
        return p;
      }
      float r=(.10+1.34*s)*radius*(1.-.50*afterimage);
      vec2 printPoint=target.xz+beam*r+normal*w*(.045+.24*sin(PI*s));
      return vec3(printPoint.x,.06+.32*sin(PI*s)*afterimage,printPoint.y);
    }
    float a=TAU*lane/8.+.28, shutter=1.-.73*exp(-9.*abs(life-focus));
    float fan=.23*sin(PI*s), r=mix(.15,.94*shutter,s)*radius*reach;
    vec2 radial=vec2(sin(a),cos(a)), tangent=vec2(radial.y,-radial.x);
    vec2 xz=radial*r+tangent*w*(.035+fan);
    float h=(1.-s)*(1.82+.31*reach)+.09*sin(PI*s)*(1.-abs(w));
    return vec3(xz.x,.06+h,xz.y);`],
  // Three ribbons spill over opposite sides of the bowl, kink at the lip,
  // then flow along the floor. Their height comes from the chalice itself.
  absolution: [6, `
    float a=TAU*lane/6.+.48*s+.06*sin(4.*s-clock)*s;
    float fall=smoothstep(.10,.68,s);
    float r=(1.02*formScale+(.80*radius-1.02*formScale)*s)*reach;
    vec2 radial=vec2(sin(a),cos(a)), tangent=vec2(radial.y,-radial.x);
    vec2 xz=radial*r+tangent*w*(.07+.29*sin(PI*s));
    float h=2.04*formScale*(1.-fall)+.32*sin(PI*min(1.,s/.23))+.05;
    h+=.085*sin(16.*s-3.*clock+lane)*sin(PI*s);
    return vec3(xz.x,h+.05*(1.-abs(w)),xz.y);`],
  // Lobes of a figure-eight orbit cross at the captured shot's equilibrium.
  lagrangeTrap: [2, `
    // The compact meridian unfolds into a double-lobed orbital track.
    // Held shots are visible as separate live darts on its outer orbit.
    float deploy=smoothstep(.02,.33,life), bank=mix(1.26,.16,deploy);
    float a=s*TAU+(lane-.5)*.24, spread=(.30+.53*deploy)*radius*reach;
    float taper=.12+.19*pow(sin(a),2.);
    vec3 p=vec3(sin(a)*spread,1.28+.68*cos(a)*sin(clock*.84+lane*.35),
                sin(2.*a)*spread*.63);
    float lift=p.z*sin(bank);
    p.z=p.z*cos(bank)+(1.-abs(w))*.08;
    p.y+=w*taper+lift;
    return p;`],
  // Saw-toothed basalt lips open exactly across the forbidden crossing axis.
  // The cross-section is high at the cut, then drops to the unbroken floor.
  spatialExcision: [2, `
    float side=lane*2.-1., teeth=sin(37.*s)+.45*sin(61.*s);
    float end=pow(max(0.,sin(PI*s)),.48), gap=(.18+.21*sin(PI*life))*reach;
    float bank=(w+1.)*.5;
    vec3 p=vec3((2.*s-1.)*.99*radius*reach,
      .025+end*reach*(1.-bank)*(.34+.095*teeth),
      side*(gap+bank*.44+teeth*.052)*end);
    return p;`],
  // Each witness leaves a pleated mantle between its mask and the next seat.
  // A procession moves around the ring without filling its open centre.
  paradoxAudience: [3, `
    float speaking=1.-step(.45,abs(lane-speaker));
    float a=TAU*(lane+.91*s)/3.+rotation;
    float billow=sin(PI*s), hem=(w+1.)*.5, pleat=cos(24.*s-1.4*clock);
    // Only the current decoy raises a canopy; its light travels around the
    // mantle to the next seat as their retargeting interval elapses.
    float handoff=exp(-8.*abs(s-transfer));
    float lift=speaking*(.83+.61*handoff)*billow;
    float r=audience*formScale+(.55+.46*speaking)*billow+.20*pleat*hem;
    float h=1.58*formScale-1.18*billow+hem*(.20+1.02*billow)+lift;
    strength=.49+speaking*(.44+.52*handoff);
    return vec3(sin(a)*r,h,cos(a)*r);`],
  // Chevron wedges engage from rear to front, pulling the floor into the
  // constraint rails. Open gaps between treads show which way movement runs.
  inertiaVerdict: [16, `
    float k=floor(lane*.5), side=mod(lane,2.)*2.-1.;
    float z=((k+.5)/8.*2.-1.)*.94*radius;
    float wave=max(0.,1.-abs(fract(clock*.39-k/8.)-.5)*3.);
    float cam=sin(PI*s);
    float h=(.16+.65*wave)*reach;
    vec3 p=vec3(side*(.22+.61*s)*radius*reach,h*(1.-.75*abs(w))*(.28+cam),
                z*reach-cam*(.62+.17*wave)+w*(.04+.18*cam));
    return p;`],
};

const SEGMENTS = 48;
function makeGrid(lanes) {
  const vertices = [], indices = [];
  for (let lane = 0; lane < lanes; lane++) {
    const start = vertices.length / 3;
    for (let i = 0; i <= SEGMENTS; i++) {
      for (const bank of [-1, 0, 1]) vertices.push(i / SEGMENTS, bank, lane);
      if (!i) continue;
      const row = start + 3 * (i - 1);
      for (let j = row; j < row + 2; j++) indices.push(j, j + 1, j + 3, j + 3, j + 1, j + 4);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(vertices), 3));
  geometry.setIndex(indices);
  return geometry;
}

export function makeFieldResponse(id, palette) {
  const [lanes, pose] = shapes[id];
  const rock = id === 'lithicMomentum' || id === 'spatialExcision' || id === 'inertiaVerdict';
  const uniforms = {
    uLightDir: frame.uLightDir, contact: { value: 0 }, spent: { value: 0 },
    target: { value: new Vector3() }, afterimage: { value: 0 }, speaker: { value: 0 }, transfer: { value: 0 },
    clock: { value: 0 }, front: { value: 0 }, life: { value: 0 }, reach: { value: 0 },
    radius: { value: 1 }, distanceAlong: { value: 1 }, alpha: { value: 0 }, glow: { value: 0 },
    rotation: { value: 0 }, audience: { value: 1 }, formScale: { value: 1 }, focus: { value: .5 },
    tint: { value: new Color(palette[1]) }, deep: { value: new Color(palette[0]) }, hot: { value: new Color(palette[2]) },
  };
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true, uniforms,
    vertexShader: `
      const float PI=3.14159265, TAU=6.2831853;
      uniform float clock,front,life,reach,radius,distanceAlong,rotation,audience,formScale,focus,contact,spent,afterimage,speaker,transfer;
      uniform vec3 target;
      varying vec3 vPosition, vSection;
      varying float visiblePart;
      vec3 shape(float s,float w,float lane,out float strength) {
        strength=1.;
        ${pose}
      }
      void main() {
        vSection=position;
        vec3 p=shape(position.x,position.y,position.z,visiblePart);
        vec4 viewPos=modelViewMatrix*vec4(p,1.);
        vPosition=(modelMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*viewPos;
      }`,
    fragmentShader: `
      uniform vec3 tint,deep,hot,uLightDir;
      uniform float alpha,glow,clock;
      varying vec3 vPosition,vSection;
      varying float visiblePart;
      void main() {
        float s=vSection.x,w=vSection.y;
        vec3 normal=normalize(cross(dFdx(vPosition),dFdy(vPosition)));
        float facet=.31+.69*abs(dot(normal,uLightDir));
        float seam=pow(1.-abs(w),5.);
        float grain=sin(89.*s+vSection.z+1.8*sin(5.*w));
        float moving=pow(.5+.5*cos(17.*s-3.1*clock-vSection.z),5.);
        vec3 color=mix(deep*.55,tint,facet*(.71+.10*grain));
        color+=hot*glow*seam*(.13+.55*moving);
        ${rock
          ? 'color*=.71+.18*grain+.16*facet;'
          : 'color+=hot*glow*pow(abs(w),6.)*(.38+.65*moving);'}
        float body=${rock ? '.91' : '.34+.30*seam+.12*moving'};
        float a=alpha*body*visiblePart;
        if(a<.01)discard;
        gl_FragColor=vec4(color,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(makeGrid(lanes), material);
  mesh.name = id + ' field response';
  mesh.frustumCulled = false;
  mesh.layers.set(LAYER.VFX);
  return mesh;
}
