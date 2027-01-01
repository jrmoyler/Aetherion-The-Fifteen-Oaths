// Ties meet the existing post centre lines. The street stays open underneath.
// All geometry shares the ward lifecycle and the camera's reduced-motion clock.
import * as T from 'three';
import { translucent } from './flora/leafLight.js';

const hues=[
  0x626633,0x9d4734,0xf1ae3a,0x6b8170,0x922d30,0xab5789,0x89694c,0x256271,
  0x387382,0xc82633,0xae3c23,0xd06a2a,0x298685,0x38698f,0x2d4d97,0xf1bf74,
  0x327076,0x65773f,0x4c7184,0xce4233,0x596786,0xbb4a2a,0x33736a,0x9b8438,
  0xa72128,0xdb5a29,0x40516b,0x3e5260,0x486669,0x7d152e,0x984225,0xc56c78
];
const {PI}=Math;

export function canopyMaterials(maps,time){
  const hem=new T.MeshStandardMaterial({
    side:T.DoubleSide,vertexColors:true,roughness:.4,metalness:.52
  });
  const damask=new T.MeshStandardMaterial({
    side:T.DoubleSide,roughness:.87,vertexColors:true,
    normalMap:maps.cloth?.[1]??null,normalScale:new T.Vector2(.38,.38),
    map:maps.cloth?.[0]??null
  });
  // The weighted hem and fabric use identical spatial displacement so the
  // tassels follow the cloth. Tie points at the ends remain fixed.
  for(const mat of [hem,damask])mat.onBeforeCompile=shader=>{
    if(mat===damask)shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      diffuseColor.rgb*=1.53;
      totalEmissiveRadiance+=diffuseColor.rgb*.22;
    `);
    shader.uniforms.wardTime=time;
    shader.vertexShader='uniform float wardTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float windPhase=instanceMatrix[3].z*.45+wardTime*1.3+position.x*1.1;
      float weight=max(0.,1.-abs(position.x)/4.43);
      transformed.z+=weight*(.18*sin(windPhase)+.03*cos(2.7*windPhase));
      transformed.y+=weight*.044*sin(2.1*windPhase);
    `);
  };
  // The sun comes through the festoons from behind.
  translucent(damask,{through:.7,yellow:0});
  const halo=new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
  halo.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 vDisk;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      vDisk=uv*2.-1.;
      vec4 mvPosition=modelViewMatrix*instanceMatrix[3];
      float size=length(instanceMatrix[0].xyz);
      mvPosition.z+=size*.172;
      mvPosition.xy+=position.xy*size;
      gl_Position=projectionMatrix*mvPosition;
    `);
    shader.fragmentShader='varying vec2 vDisk;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float radius=dot(vDisk,vDisk);
      diffuseColor.a*=max(0.,1.-radius)*(.14*exp(-radius*3.)+.39*exp(-radius*24.));
      #include <opaque_fragment>
    `);
  };
  return {damask,hem,halo};
}

export function arcade(work,n,style,metal,light){
  const {part,line,box}=work;
  const shade=hues[n-1];
  const textiles=[3,5,6,10,15,16,20,22,25,26,30,31,32].includes(n);
  const vault=[4,7].includes(style);
  const dark=[10,25,27,30].includes(n);
  const ornament=dark?0xc38565:0xffedbb;
  for(const d of [8,24]){
    const z=-d;
    const h=dark?6.56:vault?5.93:5.19;
    const archScale=dark?1.36:vault ? .93 : 1;
    const clothY=h+2.34*archScale;
    const bronze=style===4?0x89bed1:ornament;
    for(const side of [-1,1]){
      const x=side*4.43;
      // The lamp hangs over a bracket in front of a taller mast.
      line([x,2.33,z-.44],[x,h,z-.44],.125,metal,'metal');
      line([x,2.65,z-.44],[x,2.77,z],.091,ornament);
      box('metal',metal,x,1.47,z-.44,.27,2.67,.27);
      for(const y of [.26,1.2,2.68,h-.41])box('metal',ornament,x,y,z-.44,.4,.14,.4);
      line([x,h-2,z-.44],[x*.74,h+1.83*archScale,z-.44],.085,metal);
      if(textiles)line([x,h+3*archScale,z-.44],[x,clothY,z-.22],.064,ornament);
      if(!vault){
        line([x*.84,h+1.56*archScale,z-.44],[x*.84,h+.81,z-.44],.026,metal);
        part('Pendant','brass',ornament,x*.84,h+.81,z-.44,.82,.82,.82,0,0,0,true);
      }
    }
    part('Arcade','brass',bronze,0,h,z-.44,1,archScale,1);
    if(textiles){
      const thickness=dark?1.61:1;
      part('Silk','damask',shade,0,clothY,z-.22,1,thickness,1);
      part('SilkHem','hem',ornament,0,clothY,z-.22,1,thickness,1,0,0,0,true);
    }else{
      part('Pendant','brass',bronze,0,h+2.77*archScale,z-.44,1.06,1.06,1.06);
      part('globe','lamp',light,0,h+2.77*archScale-.76,z-.44,.33,.21,.44);
    }
    if(vault){
      for(let i=0;i<3;i++){
        const u=.5+i*.15;
        line([-4.43,h+u,z-.44],[-4.43,h+u,z-5],.048,metal);
        line([4.43,h+u,z-.44],[4.43,h+u,z-5],.048,metal);
      }
      part('Arcade','brass',bronze,0,h,z-5,1,archScale,1);
      for(const side of [-1,1])line([4.43*side,h,z-5],[side*8,h-2,z-2],.16,metal);
    }
  }
  // Three narrow joints and an ashlar lip close the seam with the approach.
  for(const side of [-1,1]){
    for(let i=0;i<12;i++){
      const x=side*(.86+i*1.74);
      box('stone',i%3?0xfff2dd:0xd7c4a2,x,-.057,-7.21,1.728,.36,.57);
      box('stone',0xc8bd98,x,-.084,-6.76,1.728,.24,.34);
    }
    for(const k of [8,24]){
      const x=side*4.43;
      for(const [y,w] of [[.22,.78],[.36,.61],[.54,.41]]){
        box('stone',0xccb997,x,y,-k-.17,w,.17,w+.37);
      }
    }
  }
  // Rotate the brass inlay to match the district ordinal along the route.
  for(const d of [17.5,34.5])part('Windrose','brass',ornament,0,.151,-d,2.43,.6,2.43,n*.41,0,0,true);
}


// Blind walls once faced the arrival camera. Deep window reveals, shutter pairs
// and the bay framing now wrap the exterior only. Inner clearances are unchanged.
export function sideBays(work,style,H,tone,light,metal){
  const {box,line,craft}=work;
  for(const side of [-1,1]){
    const x=side*5.16;
    for(const y of [.36,1.07,4.88,H-.23]){
      box('wood',tone,x,y,0,.21,.21,9.34);
    }
    for(let j=-1;j<=1;j++){
      const z=j*2.86,y=2.99;
      box('wood',0x4d3428,x,y,z,.19,2.81,1.74);
      box('vellum',light,x+.11*side,y,z,.08,2.45,1.47);
      box('stone',0xe6d8af,x+.24*side,y-1.36,z,.58,.22,1.93);
      box('wood',tone,x+.24*side,y+1.43,z,.75,.17,2.4,0,0,-side*.23);
      for(const k of [-1,0,1]){
        box('wood',tone,x+.18*side,y,z+.42*k,.075,2.49,.07);
        box('metal',metal,x+.2*side,y+.74*k,z,.071,.06,1.53);
      }
      for(const k of [-1,1]){
        box('wood',tone,x+.12*side,y,z+1.07*k,.16,2.59,.41);
        for(const h of [-1,1]){
          box('metal',metal,x+.24*side,y+h*.84,z+1.07*k,.08,.09,.46);
        }
      }
      line([x+.14*side,4.83,z],[x+.65*side,4.45,z],.049,metal);
      if(H>8)craft('Filigree',x+.1*side,6.36,z,1.14,side*PI*.5,metal,true);
      if([0,3,6].includes(style))craft('Ivy',x+.51*side,1.72,z,.89,side*PI*.5,0xffffff,true);
    }
    for(const z of [-4.36,4.36])box('wood',tone,x,H/2,z,.28,H,.29);
  }
}
