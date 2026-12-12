import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three';

// Pressed porcelain, modelled as a convex shell. Both the concave reverse and
// the apertures are visible as the two actors pass each other in profile.
export function theatreMask(parent, expression) {
  const rows=24, cols=28, positions=[], uv=[], indices=[];
  const bump=(n,w)=>Math.exp(-n*n/w);
  for (let j=0;j<=rows;j++) {
    const y=2*j/rows-1;
    const width=.80*Math.sqrt(Math.max(.002,1-y*y))*(.89+.12*y);
    for(let i=0;i<=cols;i++) {
      const u=2*i/cols-1,x=u*width, side=Math.abs(x);
      const bridge=.28*bump(x,.008)*bump(y-.03,.12);
      const tip=.26*bump(x,.020)*bump(y+.12,.020);
      const cheek=.15*bump(side-.39,.026)*bump(y+.03,.070);
      const eyes=.14*bump(side-.30,.017)*bump(y-.26,.021);
      positions.push(x,.97*y,.22*(1-u*u)*(1-y*y)+bridge+tip+cheek-eyes);
      uv.push(x,y);
      if(i<cols && j<rows) {
        const a=j*(cols+1)+i,b=a+cols+1;
        indices.push(a,a+1,b,a+1,b+1,b);
      }
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(positions,3));
  geo.setAttribute('maskFace',new Float32BufferAttribute(uv,2));
  geo.setIndex(indices); geo.computeVertexNormals();
  const material=new ShaderMaterial({
    side:DoubleSide, uniforms:{expression:{value:expression}},
    vertexShader:`attribute vec2 maskFace;varying vec2 p;varying vec3 n,e;
      void main(){p=maskFace;n=normalMatrix*normal;vec4 mv=modelViewMatrix*vec4(position,1.);e=-mv.xyz;
      gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform float expression;varying vec2 p;varying vec3 n,e;
      void main(){
        float side=abs(p.x);
        float mood=expression==0. ? sign(p.x) : expression;
        float eyeLine=.23+mood*.30*(side-.3);
        float eye=length(vec2((side-.31)/.185,(p.y-eyeLine)/.102));
        float curve=-.38 + mood*(.10-1.75*p.x*p.x);
        float mouth=length(vec2(p.x/.33,(p.y-curve)/(.076+.027*(1.-mood))));
        if(min(eye,mouth)<1.)discard;
        float brow=1.-smoothstep(.018,.046,abs(p.y-eyeLine-.18-.10*(1.-pow(abs(side-.30)/.26,2.))));
        brow*=1.-smoothstep(.19,.26,abs(side-.30));
        float border=1.-smoothstep(1.,1.30,min(eye,mouth));
        vec3 ivory=mix(vec3(.78,.77,.56),vec3(.36,.75,.68),step(0.,mood));
        vec3 trim=mix(vec3(.33,.055,.085),vec3(.06,.14,.21),step(0.,mood));
        vec3 N=normalize(n),V=normalize(e),L=normalize(vec3(-.4,.7,.75));
        float light=.40+.64*max(0.,dot(N,L));
        float lacquer=pow(max(0.,dot(normalize(L+V),N)),26.);
        vec3 color=mix(ivory,trim,max(border,brow))*light+.38*lacquer;
        if(!gl_FrontFacing)color=.49*color+vec3(.065,.031,.07);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  parent.add(new Mesh(geo,material));
}
