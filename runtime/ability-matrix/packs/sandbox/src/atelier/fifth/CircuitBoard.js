import { BufferGeometry, CatmullRomCurve3, DoubleSide, Float32BufferAttribute, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';

// Coordinates are in the assembly stage's XZ plane. Each circuit leaves a
// socket through a fan of parallel copper traces, turns 45° and reaches a via.
export function circuitBoard(group, pads) {
  const material = new ShaderMaterial({
    uniforms: {cycle: {value: 0}},
    vertexShader: `varying vec2 loc;
      void main(){loc=vec2(position.x,-position.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      varying vec2 loc; uniform float cycle;
      float trace(vec2 p,vec2 a,vec2 b){
        vec2 v=b-a;
        float q=clamp(dot(p-a,v)/max(.0001,dot(v,v)),0.,1.);
        return length(p-a-q*v);
      }
      void main(){
        vec2 p=loc;
        float cut=abs(p.x)+abs(p.y);
        if(cut>4.21)discard;
        vec3 solder=mix(vec3(.018,.07,.065),vec3(.036,.16,.13),.5+.5*cos(28.*p.y));
        float copper=0.,charge=0.,vias=0.;
        ${pads.map(([x,z],i)=>`{
          vec2 socket=vec2(${x.toFixed(3)},${z.toFixed(3)});
          float seat=smoothstep(${(i+.69).toFixed(3)},${(i+.79).toFixed(3)},cycle);
          for(int line=0;line<4;line++){
            float k=float(line);
            vec2 a=socket+vec2(.08+k*.13,0.);
            float signZ=${i===0?'-1.':'1.'};
            vec2 b=a+vec2(0.,signZ*(.48+.12*k));
            vec2 c=b+vec2(.30,signZ*.30);
            vec2 d=c+vec2(${i===1?'.23':'.63'},0.);
            float dist=min(trace(p,a,b),min(trace(p,b,c),trace(p,c,d)));
            float mask=1.-smoothstep(.020,.053,dist);
            float via=1.-smoothstep(.021,.047,abs(length(p-d)-.055));
            copper=max(copper,mask); vias=max(vias,via);
            float packet=.45+.55*pow(.5+.5*cos(5.*length(p-a)-cycle*14.),4.);
            charge=max(charge,(mask+via)*seat*packet);
          }
        }`).join('\n')}
        float margin=min(2.53-abs(p.x),1.99-abs(p.y));
        float edge=1.-smoothstep(.016,.04,abs(margin-.08));
        vec3 surface=mix(solder,vec3(.57,.28,.075),max(copper,edge*.55));
        surface=mix(surface,vec3(.84,.61,.24),vias);
        gl_FragColor=vec4(mix(surface,vec3(.32,1.18,.78),min(charge,1.)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const board = new Mesh(new PlaneGeometry(5.06,3.98), material);
  board.rotation.x=-Math.PI/2;
  board.position.y=.079;
  group.add(board);
  const cycle=material.uniforms.cycle;
  attachBusTest(group,pads,cycle);
  return cycle;
}

// Fan each die out to its own test contact on the outside edge of the gantry.
// The bent contact rises above the support. The three working paths never
// converge behind the body standing on the placement marker.
function attachBusTest(group,pads,cycle) {
  const pos=[],data=[],indices=[];
  const stations=[
    [[-2.38,.34,-1.08],[-2.86,.56,-.67],[-2.96,1.65,-.82],[-2.79,2.65,-1.15]],
    [[2.31,.34,-.33],[2.83,.54,-.64],[2.98,1.54,-.67],[2.69,2.49,-1.04]],
    [[.83,.34,1.78],[.87,.69,2.34],[.47,1.70,2.54],[-.06,2.62,2.46]]
  ];
  const along=new Vector3(), tangent=new Vector3(), side=new Vector3(), up=new Vector3(0,1,0);
  for(const [i,[x,z]] of pads.entries()){
    const course=new CatmullRomCurve3([[x,.34,z],...stations[i]].map(p=>new Vector3(...p)));
    for(let step=0;step<=40;step++){
      const u=step/40;
      course.getPointAt(u,along);
      course.getTangentAt(u,tangent);
      side.crossVectors(tangent,up).normalize();
      const bell=Math.sin(Math.PI*u), terminal=Math.max(0,(u-.66)/.34);
      const width=.12 + .13*bell + .26*terminal;
      for(let col=0;col<5;col++){
        const s=(col-2)/2;
        pos.push(along.x+s*side.x*width,
          along.y+.105*(1-s*s)*bell+.23*terminal*Math.abs(s),
          along.z+s*side.z*width);
        data.push(u,s,i);
      }
      if(step===40)continue;
      const a=(i*41+step)*5;
      for(let k=0;k<4;k++)indices.push(a+k,a+k+5,a+k+1,a+k+1,a+k+5,a+k+6);
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(pos,3));
  geo.setAttribute('bus',new Float32BufferAttribute(data,3));geo.setIndex(indices);
  const mat=new ShaderMaterial({
    side:DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,uniforms:{cycle},
    vertexShader:`attribute vec3 bus;uniform float cycle;varying vec3 v;varying float charge;
      void main(){
        v=bus;charge=clamp((cycle-bus.z-.69)/.21,0.,1.);
        vec3 p=position;
        p.y=mix(.34,p.y,smoothstep(0.,.65,charge));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec3 v;varying float charge;uniform float cycle;
      void main(){
        if(v.x>charge||charge<.01)discard;
        float border=smoothstep(.66,.94,abs(v.y));
        float crown=smoothstep(.72,.88,v.x);
        float packet=pow(.5+.5*cos(v.x*12.-cycle*15.+v.z),4.);
        float stud=smoothstep(.15,.50,cos(19.*v.y)) * crown;
        vec3 signal=v.z<.5 ? vec3(.18,1.18,.85) :
          (v.z<1.5 ? vec3(1.32,.63,.14) : vec3(.48,.86,1.23));
        vec3 c=mix(vec3(.017,.105,.11),signal,.21+.56*border+.18*stud);
        c+=signal*(.44*packet+.32*crown);
        gl_FragColor=vec4(c,.80+.15*border);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new Mesh(geo,mat);
  mesh.name='pick-and-place perimeter test buses';
  mesh.frustumCulled=false;group.add(mesh);
}
