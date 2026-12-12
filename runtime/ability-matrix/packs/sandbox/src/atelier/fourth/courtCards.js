import { DoubleSide, Mesh, PlaneGeometry, ShaderMaterial } from 'three';

const woodcuts = [
  // Bearded sovereign in profile beneath a three-point crown.
  `float head=ellipse(p,vec2(-.015,.15),vec2(.24,.31));
   float face=triangle(p,vec2(.10,.25),vec2(.34,.10),vec2(.11,.07));
   float beard=triangle(p,vec2(-.22,.07),vec2(.22,.08),vec2(.02,-.33));
   float robe=triangle(p,vec2(-.5,-.52),vec2(.02,-.20),vec2(.46,-.52));
   float crown=step(.36,p.y)*step(p.y,.46+.18*abs(cos(12.*p.x)))*step(abs(p.x),.29);
   float eye=ellipse(p,vec2(.10,.20),vec2(.031,.044));
   ink=max(max(head,face),max(robe,beard))*(1.-eye);
   foil=crown+robe*(1.-smoothstep(.02,.045,abs(p.x+.09+p.y*.32)));`,
  // A raven, with its beak and split tail cut in solid ink.
  `float body=ellipse(p,vec2(-.07,-.04),vec2(.22,.35));
   float head=ellipse(p,vec2(.10,.23),vec2(.16,.18));
   float beak=triangle(p,vec2(.19,.27),vec2(.44,.19),vec2(.20,.14));
   float tail=triangle(p,vec2(-.21,-.11),vec2(.01,-.22),vec2(-.42,-.53));
   float wing=triangle(p,vec2(-.13,.10),vec2(.08,-.10),vec2(-.23,-.41));
   ink=max(max(body,head),max(beak,tail));
   foil=wing+.9*ellipse(p,vec2(.15,.26),vec2(.026));`,
  // A tower whose window and doorway expose the paper beneath.
  `float tower=step(abs(p.x),.27-.07*p.y)*step(-.49,p.y)*step(p.y,.27);
   float battlements=step(abs(p.x),.35)*step(.22,p.y)*step(p.y,.44)
      *max(step(p.y,.32),step(.11,abs(sin(p.x*15.))));
   float door=step(abs(p.x),.11)*step(p.y,-.21)+ellipse(p,vec2(0.,-.22),vec2(.11));
   float window=step(abs(p.x),.055)*step(.03,p.y)*step(p.y,.16);
   ink=max(tower,battlements)*(1.-min(1.,door+window));
   foil=ink*step(.17,p.y)*step(p.y,.22);`
];

export function courtCard(parent, index) {
  const material = new ShaderMaterial({
    side: DoubleSide,
    vertexShader: `varying vec2 vUv; void main() {
      vUv=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader: `
      varying vec2 vUv;
      float ellipse(vec2 p, vec2 center, vec2 radius) {
        return 1.-smoothstep(.97,1.03,length((p-center)/radius));
      }
      float sideOf(vec2 a,vec2 b,vec2 p) {
        vec2 d=b-a,e=p-a; return d.x*e.y-d.y*e.x;
      }
      float triangle(vec2 p,vec2 a,vec2 b,vec2 c) {
        vec3 d=vec3(sideOf(a,b,p),sideOf(b,c,p),sideOf(c,a,p));
        return max(step(0.,min(d.x,min(d.y,d.z))),step(max(d.x,max(d.y,d.z)),0.));
      }
      void main(){
        vec2 p=(vUv-.5)*vec2(1.14,1.55);
        float edge=min(.57-abs(p.x),.775-abs(p.y));
        float ink=0.,foil=0.;
        ${woodcuts[index]}
        vec3 paper=vec3(.85,.78,.56);
        vec3 black=vec3(.035,.026,.053);
        vec3 tint=${index===0?'vec3(.52,.052,.15)':'vec3(.025,.25,.22)'};
        vec3 c=mix(paper,tint,.09+.10*sin(27.*p.x+13.*p.y));
        float frame=1.-smoothstep(.013,.028,abs(edge-.060));
        float diamond=abs(abs(p.x)-.43)+abs(abs(p.y)-.58);
        c=mix(c,tint,max(frame,1.-smoothstep(.055,.083,diamond)));
        c=mix(c,black,ink);
        c=mix(c,vec3(.99,.60,.22),min(1.,foil));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const print = new Mesh(new PlaneGeometry(.90,1.34), material);
  print.position.z=.108;
  parent.add(print);
}
