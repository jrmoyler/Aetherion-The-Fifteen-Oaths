import {BufferGeometry, Float32BufferAttribute, Shape, ExtrudeGeometry} from 'three';

// A billowed triangular panel, sampled in rows from its mast to the outer spar.
// Geometry occupies one half of the sail. Its seam and belly read edge-on.
export function sailPanel() {
  const positions=[], indices=[], rows=12, columns=9;
  for(let i=0;i<=rows;i++){
    const u=i/rows;
    for(let j=0;j<=columns;j++){
      const v=j/columns;
      positions.push(
        u,
        (v*2-1)*(1-u),
        .3*Math.sin(v*Math.PI)*Math.sin(u*Math.PI)+.044*Math.sin(v*6*Math.PI)*(1-u)
      );
      if(i<rows&&j<columns){
        const k=i*(columns+1)+j;
        indices.push(k,k+columns+1,k+1,k+1,k+columns+1,k+columns+2);
      }
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(positions,3));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

// One forewing and scalloped hindwing form a continuous velvet surface.
export function lunaWing() {
  const s=new Shape();
  s.moveTo(0,0);
  s.bezierCurveTo(.16,.47,.50,.76,1.04,.9);
  s.bezierCurveTo(1.19,.80,1.16,.56,.98,.28);
  s.bezierCurveTo(.93,.16,.85,.025,.73,-.01);
  s.bezierCurveTo(.91,-.17,.86,-.34,.70,-.38);
  s.bezierCurveTo(.69,-.51,.53,-.55,.43,-.51);
  s.bezierCurveTo(.30,-.69,.26,-.91,.35,-1.08);
  s.bezierCurveTo(.05,-.90,.13,-.48,.06,-.33);
  s.lineTo(0,0);
  const g=new ExtrudeGeometry(s,{depth:.045,bevelEnabled:true,bevelSegments:2,bevelSize:.025,bevelThickness:.025,curveSegments:9});
  g.rotateX(Math.PI/2);
  return g;
}

export function doorLeaf() {
  const s=new Shape();
  s.moveTo(-.5,0);s.lineTo(.5,0);s.lineTo(.5,.87);
  s.quadraticCurveTo(.1,1.06,-.5,1.18);s.lineTo(-.5,0);
  return new ExtrudeGeometry(s,{depth:.095,bevelEnabled:true,bevelSize:.025,bevelThickness:.03,bevelSegments:2});
}

// A section of a spherical crust with exposed rock on its four cut faces.
// Its origin stays at the surface patch's centre of mass as the moon separates.
export function lunarPlate(row) {
  const positions=[], indices=[];
  const lo=-Math.PI/2+row*Math.PI/4+.012,hi=lo+Math.PI/4-.024;
  const mid=(lo+hi)/2, baseY=Math.sin(mid),baseZ=Math.cos(mid),N=5;
  for(let shell=0;shell<2;shell++){
    for(let i=0;i<=N;i++) for(let j=0;j<=N;j++){
      const lat=lo+(hi-lo)*i/N,lon=(j/N-.5)*(Math.PI/4-.031);
      const rough=.017*Math.sin(lat*17+lon*11)*Math.cos(lat*9-lon*14);
      const radius=shell?.66:1+rough;
      positions.push(radius*Math.cos(lat)*Math.sin(lon),radius*Math.sin(lat)-baseY,radius*Math.cos(lat)*Math.cos(lon)-baseZ);
    }
  }
  const stride=N+1,off=stride*stride;
  for(let i=0;i<N;i++)for(let j=0;j<N;j++){
    const k=i*stride+j;
    indices.push(k,k+1,k+stride,k+1,k+stride+1,k+stride,k+off,k+stride+off,k+1+off,k+1+off,k+stride+off,k+stride+1+off);
  }
  const face=(a,b)=>indices.push(a,b,b+off,a,b+off,a+off);
  for(let i=0;i<N;i++){face(i,i+1);face(N*stride+i+1,N*stride+i);face((i+1)*stride,i*stride);face(i*stride+N,(i+1)*stride+N);}
  const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(positions,3));
  g.setIndex(indices);g.computeVertexNormals();return g;
}

// Connected silhouette of a running sighthound, sculpted through the hips,
// tucked loin, deep brisket, arched neck, brow and long narrow muzzle.
export function houndBody(){
  const sections=[
    [-1.02,.12,.045,.09],[-.87,.12,.25,.29],[-.66,.11,.35,.43],
    [-.39,.16,.28,.31],[-.13,.16,.24,.24],[.09,.11,.28,.30],
    [.32,.08,.38,.50],[.53,.15,.40,.54],[.67,.32,.31,.44],
    [.79,.51,.25,.35],[.91,.65,.24,.29],[1.06,.66,.25,.25],
    [1.17,.60,.19,.19],[1.32,.55,.14,.15],[1.56,.53,.085,.10],[1.62,.53,.04,.065]
  ];
  const points=[],indices=[],sides=16;
  for(let j=0;j<sections.length;j++){
    const [z,y,rx,ry]=sections[j];
    for(let k=0;k<sides;k++){
      const a=2*Math.PI*k/sides;
      points.push(rx*Math.cos(a),y+ry*Math.sin(a),z);
      if(j===0)continue;
      const next=(k+1)%sides,near=(j-1)*sides,far=j*sides;
      indices.push(near+k,near+next,far+k,near+next,far+next,far+k);
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(points,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return geometry;
}
