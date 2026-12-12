import { BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial, Color, DoubleSide } from 'three';

// Cross-sections along the centre of each limb. The calf turns back, the near
// knee lifts and the receiving arm reaches the already articulated hand.
export function relayRunner(arm, side) {
  const paths = [
    [[1.23,.30,-.14,.18,.15],[1.14,.51,-.06,.23,.16],
      [.98,.84,.09,.28,.19],[.89,1.04,.15,.30,.19],[.83,1.15,.19,.14,.13]],
    [[.83,1.08,.19,.12,.11],[.79,1.25,.21,.13,.14],[.73,1.40,.26,.16,.19],
      [.70,1.54,.30,.15,.16],[.70,1.61,.29,.03,.04]],
    [[1.02,1.04,.12,.145,.13],[.98,.80,.17,.135,.11],[.84,.53,.25,.105,.094],
      [.61,.50,.23,.12,.096],[.09,.06,.03,.08,.065]],
    [[.88,1.02,-.02,.14,.12],[1.09,.91,-.31,.12,.10],[1.28,.68,-.37,.09,.08],
      [1.42,.82,-.55,.10,.08],[1.46,1.02,-.68,.063,.068]],
    [[1.13,.33,-.05,.17,.15],[1.09,.13,.18,.16,.13],[.81,-.06,.43,.14,.12],
      [.69,-.11,.50,.105,.09],[.84,-.28,.27,.10,.088],[1.05,-.49,.07,.063,.06],
      [1.01,-.54,.25,.069,.09],[.91,-.54,.42,.025,.036]],
    [[1.34,.34,-.21,.15,.14],[1.44,.13,-.42,.15,.13],[1.55,-.14,-.57,.10,.11],
      [1.68,-.15,-.82,.11,.10],[1.78,.00,-1.11,.065,.07],
      [1.76,-.05,-1.24,.08,.08],[1.70,-.17,-1.34,.036,.041]]
  ];
  const pos=[], colors=[], indices=[], sides=10;
  const shades=['#2a444e','#a7dbd7','#b46c44','#ecba78'].map(c=>new Color(c));
  for(const [part,path] of paths.entries()) {
    const offset=pos.length/3;
    for(const [j,station] of path.entries()) {
      const [x,y,z,w,h]=station;
      for(let k=0;k<sides;k++) {
        const theta=k*2*Math.PI/sides;
        pos.push(side*(x+w*Math.cos(theta)),y,z+h*Math.sin(theta));
        const shade=shades[part===1&&j>1 ? 1 : k===2||k===7 ? 3 : k<5 ? 0 : 2];
        colors.push(shade.r,shade.g,shade.b);
        if(j===path.length-1) continue;
        const a=offset+j*sides+k,b=offset+j*sides+(k+1)%sides;
        indices.push(a,a+sides,b,b,a+sides,b+sides);
      }
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const material=new MeshStandardMaterial({vertexColors:true,roughness:.35,metalness:.30,
    emissive:'#36312c',emissiveIntensity:.20,side:DoubleSide});
  const runner=new Mesh(geometry,material);
  runner.castShadow=runner.receiveShadow=true;
  arm.add(runner);
  return runner;
}
