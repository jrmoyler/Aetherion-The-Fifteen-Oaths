import * as T from 'three';

// Turned implements are defined by their cross sections, including the lip and
// hollow return wall. Each section is (radius, height) in a unit bounding box.
function turn(section,segments=20,sweep=Math.PI*2){
  return new T.LatheGeometry(section.map(([r,y])=>new T.Vector2(r,y)),segments,0,sweep);
}
// The measured outline lives on the XY plane, with its thickness across Z.
function silhouette(outline,thickness=1){
  const path=new T.Shape();
  outline.forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y));
  path.closePath();
  const g=new T.ExtrudeGeometry(path,{depth:thickness,bevelEnabled:true,bevelSize:.036,bevelThickness:.04,bevelSegments:2});
  g.translate(0,0,-thickness/2);
  return g;
}
// A swift's wing sweeps back to a sickle tip; its trailing edge has five
// notches for separate primaries. Mirror the outline before extrusion.
function swiftWing(s){
  const path=new T.Shape();
  path.moveTo(0,-.24);
  path.bezierCurveTo(s*.27,.28,s*.68,.48,s*1.15,.43);
  path.bezierCurveTo(s*1.72,.31,s*2.1,-.15,s*2.65,-.84);
  path.lineTo(s*2.08,-.61);path.lineTo(s*2.21,-.89);
  path.lineTo(s*1.68,-.61);path.lineTo(s*1.75,-.86);
  path.lineTo(s*1.19,-.53);path.lineTo(s*1.24,-.69);
  path.quadraticCurveTo(s*.57,-.53,0,-.24);path.closePath();
  const g=new T.ExtrudeGeometry(path,{depth:.09,bevelEnabled:true,bevelSize:.025,bevelThickness:.035,bevelSegments:2});
  g.rotateX(Math.PI/2);
  const positions=g.getAttribute('position');
  for(let i=0;i<positions.count;i++){
    const span=Math.abs(positions.getX(i))/2.65;
    // A gull-wing section with a raised wrist and drooping outer primaries
    // keeps the leading edge from reading as a straight rod from behind.
    positions.setY(i,positions.getY(i)+.72*Math.sin(span*Math.PI)-.27*span);
  }
  g.computeVertexNormals();return g;
}
// Four narrow feather shafts sit on the cambered wing surface. Sharing its
// coordinates keeps the gold inlay attached through the bank and dive.
function swiftQuills(hand) {
  const vertices=[];
  const point=(span,chord)=>{
    const u=span/2.65;
    return [hand*span,.085+.72*Math.sin(u*Math.PI)-.27*u,chord];
  };
  for(let i=0;i<4;i++){
    const wrist=.33+i*.34, tip=1.09+i*.39;
    const rootChord=.17-i*.088,tipChord=-.45-i*.102;
    for(let j=0;j<8;j++){
      const a=j/8,b=(j+1)/8;
      const rail=(t,edge)=>point(wrist+(tip-wrist)*t,
        rootChord+(tipChord-rootChord)*t+Math.sin(t*Math.PI)*.105+edge*.043*(1-.87*t));
      const v0=rail(a,-1),v1=rail(a,1),v2=rail(b,-1),v3=rail(b,1);
      if(hand>0) vertices.push(...v0,...v1,...v2,...v2,...v1,...v3);
      else vertices.push(...v0,...v2,...v1,...v2,...v3,...v1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.computeVertexNormals();
  return g;
}
function nautilus(){
  // Successive whorls widen toward an open flared mouth; the raised ridges
  // cross the whorl instead of floating off the surface as separate beads.
  const steps=90,sides=18,positions=[],indices=[];
  for(let i=0;i<=steps;i++){
    const u=i/steps,h=u*9.65,d=.073*Math.exp(2.37*u),radius=.05+.37*u*u;
    const ridge=.89+.11*Math.pow(.5+.5*Math.cos(u*128),4);
    for(let j=0;j<=sides;j++){
      const angle=j*Math.PI*2/sides,section=radius*ridge;
      positions.push(Math.cos(h)*(d+section*Math.cos(angle)),Math.sin(h)*(d+section*Math.cos(angle)),Math.sin(angle)*section*1.47);
      if(i<steps&&j<sides){const a=i*(sides+1)+j,b=a+sides+1;indices.push(a,a+1,b,b,a+1,b+1);}
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
export const sculptures={
  nautilus,
  sled:()=>{
    const path=new T.CatmullRomCurve3([
      new T.Vector3(0,0,-1.30),new T.Vector3(-.32,.01,-.61),
      new T.Vector3(-.62,.04,.12),new T.Vector3(-.51,.12,.73),
      new T.Vector3(0,.24,1.04),new T.Vector3(.51,.12,.73),
      new T.Vector3(.62,.04,.12),new T.Vector3(.32,.01,-.61),
    ],true);
    return new T.TubeGeometry(path,54,.068,7,true);
  },
  brinepipe:()=>turn([[0,-.53],[.05,-.45],[.09,-.42],[.1,-.27],[.15,-.20],[.16,-.12],[.21,-.04],[.19,.04],[.27,.15],[.29,.23],[.33,.36],[.43,.45],[.39,.49],[.18,.43],[.09,-.10]],9),
  poolstep:()=>silhouette([[-.51,-.2],[-.38,-.43],[-.07,-.21],[.21,-.39],[.45,-.26],[.53,.04],[.33,.32],[.01,.43],[-.37,.35]],.83),
  kite:()=>{
    // The four panels bow into the wind around a proud central spar.
    const g=new T.BufferGeometry();
    const a=[0,.98,0, 1.08,.17,-.03, 0,.04,.42,
             1.08,.17,-.03,0,-1.35,.04,0,.04,.42,
             0,-1.35,.04,-1.08,.17,-.03,0,.04,.42,
             -1.08,.17,-.03,0,.98,0,0,.04,.42];
    g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.computeVertexNormals();return g;
  },
  wingLeft:()=>swiftWing(-1),wingRight:()=>swiftWing(1),
  quillsLeft:()=>swiftQuills(-1),quillsRight:()=>swiftQuills(1),
  crucible:()=>turn([[.08,-.5],[.29,-.46],[.42,-.21],[.48,.18],[.55,.36],[.54,.48],[.44,.48],[.4,.27],[.31,-.2],[.13,-.32],[.08,-.32]],16),
  brandDie:()=>silhouette([[-.49,-.19],[-.32,-.40],[.31,-.40],[.5,-.19],[.5,.19],[.32,.40],[-.32,.40],[-.5,.19]],.54),
  flint:()=>silhouette([[-.53,-.14],[-.29,-.41],[.31,-.31],[.54,.02],[.3,.27],[-.14,.43],[-.42,.28]],.58),
  matchshell:()=>silhouette([[-.48,-.42],[.48,-.42],[.50,.22],[.35,.45],[-.29,.48],[-.48,.27]],.64),
  bird:()=>silhouette([[-.22,-.5],[-.11,-.12],[-.37,.03],[-.29,.21],[-.12,.38],[.12,.48],[.30,.32],[.48,.23],[.23,.16],[.17,-.09],[.03,-.29]],.68),
  gnomon:()=>silhouette([[-.45,-.5],[.5,-.5],[-.2,.54],[-.38,.32]],.58),
  icehead:()=>turn([[0,-.5],[.4,-.33],[.5,-.12],[.36,.08],[.14,.31],[0,.5]],5),
  fanrib:()=>silhouette([[-.5,-.32],[-.48,.11],[-.28,.44],[.23,.5],[.5,.24],[.5,-.37],[.26,-.47],[-.2,-.48]],.72),
  floe:()=>silhouette([[-.51,-.12],[-.34,-.44],[-.11,-.25],[.04,-.48],[.28,-.11],[.48,-.22],[.51,.18],[.26,.45],[-.3,.39]],.85),
  terminal:()=>turn([[.08,-.5],[.22,-.45],[.24,-.3],[.39,-.22],[.46,-.1],[.48,.11],[.38,.32],[.13,.44],[0,.49]],14),
  shuttle:()=>turn([[0,-.5],[.2,-.35],[.41,-.28],[.47,-.14],[.29,-.04],[.29,.15],[.44,.21],[.31,.31],[0,.5]],12),
  needle:()=>turn([[0,-.5],[.08,-.22],[.29,-.14],[.45,-.04],[.42,.24],[.2,.41],[.1,.5]],8),
  dipper:()=>turn([[.1,-.47],[.36,-.29],[.5,.09],[.54,.36],[.46,.47],[.42,.36],[.34,.02],[.18,-.19],[.08,-.2]],18),
  basin:()=>turn([[.13,-.48],[.24,-.38],[.31,-.15],[.47,.13],[.52,.39],[.49,.48],[.43,.45],[.38,.14],[.25,-.08],[.11,-.23]],16),
  lintel:()=>silhouette([[-.49,-.32],[-.27,-.47],[-.11,-.29],[.13,-.47],[.43,-.34],[.51,-.03],[.42,.34],[.09,.48],[-.28,.39],[-.5,.17]],.88),
  shale:()=>silhouette([[-.5,-.46],[-.22,.08],[.34,.46],[.49,.24],[.39,-.1],[.45,-.3],[.10,-.43]],.86),
  menhir:()=>silhouette([[-.43,-.5],[-.51,-.18],[-.39,.11],[-.43,.29],[-.28,.48],[.24,.5],[.4,.31],[.36,.13],[.49,-.14],[.4,-.5]],.78),
  capstone:()=>silhouette([[-.51,-.12],[-.26,-.38],[.17,-.41],[.51,-.18],[.34,.26],[-.05,.44],[-.36,.26]],.78),
  quern:()=>turn([[.17,-.36],[.44,-.42],[.5,-.19],[.48,.27],[.39,.45],[.13,.39],[.13,-.19],[.17,-.36]],18),
  counter:()=>turn([[.15,-.5],[.33,-.39],[.44,-.18],[.41,-.04],[.5,.04],[.42,.26],[.28,.47],[.13,.48],[.13,-.5]],8),
};
