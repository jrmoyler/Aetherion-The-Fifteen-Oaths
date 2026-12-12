import {BufferGeometry, Float32BufferAttribute} from 'three';

// A worked stone has bedding planes that continue around its faces. The broad
// rings describe the quarry cut, narrowed rings the chips and fractured toe.
function beddedStone(footprint, courses, dip) {
  const triangles=[],rings=courses.map(([height,radius,offset],i)=>
    footprint.map(([x,z],j)=>{
      const flake=Math.sin(j*2.39+i*.91)*.032;
      return [(x*radius+offset)+flake, height+dip*x+.027*Math.cos(j*1.72+i*.35), z*(radius+flake)];
    })
  );
  for (let i=0;i<rings.length-1;i++) {
    const lower=rings[i],upper=rings[i+1];
    for (let j=0;j<lower.length;j++) {
      const k=(j+1)%lower.length;
      triangles.push(...lower[j],...upper[j],...lower[k],...lower[k],...upper[j],...upper[k]);
    }
  }
  for (const [ring,up] of [[rings[0],false],[rings.at(-1),true]]) {
    for(let j=1;j<ring.length-1;j++){
      triangles.push(...ring[0],...(up?ring[j+1]:ring[j]),...(up?ring[j]:ring[j+1]));
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(triangles,3));
  geometry.computeVertexNormals();
  return geometry;
}

export const quarry = {
  bedBlock:()=>beddedStone([
    [-.49,-.22],[-.29,-.45],[.15,-.48],[.43,-.31],[.51,-.01],[.37,.31],[.14,.46],[-.32,.42],[-.50,.19]
  ],[[-.46,.69,-.04],[-.33,.93,-.05],[-.06,1.,0],[.07,.91,.01],[.12,1.01,.02],[.35,.91,.04],[.48,.70,.03]],.10),
  splitShale:()=>beddedStone([
    [-.50,-.16],[-.27,-.40],[.31,-.38],[.52,-.12],[.40,.23],[.01,.39],[-.40,.34]
  ],[[-.47,.67,-.08],[-.29,1.,-.04],[.08,.92,0],[.15,1.,0],[.39,.83,.05],[.48,.55,.07]],.19),
  standingStone:()=>beddedStone([
    [-.42,-.25],[-.20,-.46],[.32,-.41],[.48,-.12],[.35,.36],[-.12,.46],[-.47,.26]
  ],[[-.50,.93,.01],[-.43,1.,0],[-.19,.88,.01],[.03,.90,-.015],[.23,.82,-.04],[.40,.78,-.06],[.49,.57,-.08]],.055)
};
