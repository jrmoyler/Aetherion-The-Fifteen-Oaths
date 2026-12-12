import { BufferGeometry, Float32BufferAttribute } from 'three';

const TAU=Math.PI*2;
const point=(r,y,a)=>[r*Math.cos(a),y,r*Math.sin(a)];

// A patch occupies the local unit hit disc. Material coordinates distinguish
// the fracture bed, cut walls and upper edges without extra draw calls.
class Relief {
  xyz=[]; ink=[];
  tri(a,b,c,shade) {
    this.xyz.push(...a,...b,...c);
    this.ink.push(shade,shade,shade);
  }
  quad(a,b,c,d,shade) { this.tri(a,b,c,shade); this.tri(a,c,d,shade); }

  // Curved narrow wall with a raised, illuminated lip and a dark underside.
  ribbon(points,width,height,tone) {
    const rims=points.map(([x,y,z],i)=>{
      const p=points[Math.max(0,i-1)],q=points[Math.min(points.length-1,i+1)];
      const dx=q[0]-p[0],dz=q[2]-p[2],len=Math.hypot(dx,dz)||1;
      const w=width*(.15+.85*Math.sin(Math.PI*(i+.5)/points.length));
      return [[x-dz*w/len,y,z+dx*w/len],[x,y+height,z],[x+dz*w/len,y,z-dx*w/len]];
    });
    for(let i=1;i<rims.length;i++){
      const [a,b,c]=rims[i-1],[d,e,f]=rims[i];
      this.quad(a,d,e,b,tone*.53);this.quad(b,e,f,c,tone);
    }
  }

  shard(x,z,r,h,sides,tilt,angle,tone) {
    const tip=[x+tilt*Math.cos(angle),h,z+tilt*Math.sin(angle)];
    for(let i=0;i<sides;i++){
      const a=angle+i*TAU/sides,b=a+TAU/sides;
      const bottom=t=>[x+r*.68*Math.cos(t),.025,z+r*.68*Math.sin(t)];
      const lip=t=>[x+r*Math.cos(t),h*.27,z+r*Math.sin(t)];
      this.quad(bottom(a),bottom(b),lip(b),lip(a),.13);
      this.tri(lip(a),lip(b),tip,tone*(i%2?.57:1));
    }
  }

  // Raised broken paving. The joint is a second exposed luminous face.
  plate(angle,span,inner,outer,height,tone) {
    const a=point(inner,.035,angle),b=point(outer,.035,angle);
    const c=point(outer*.94,.035,angle+span),d=point(inner,.035,angle+span);
    const lift=(p,h)=>[p[0],p[1]+h,p[2]];
    const A=lift(a,height),B=lift(b,height*.22),C=lift(c,height*.38),D=lift(d,height*.81);
    this.quad(A,B,C,D,tone*.43);this.quad(a,b,B,A,tone);
    this.quad(c,d,D,C,tone*.68);this.quad(d,a,A,D,tone*.9);
  }
  curve(n,fn,w,h,tone) { this.ribbon(Array.from({length:n+1},(_,i)=>fn(i/n)),w,h,tone); }
  finish(){
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(this.xyz,3));
    g.setAttribute('mineral',new Float32BufferAttribute(this.ink,1));
    g.computeVertexNormals();
    return g;
  }
}

const forms={
  fire(g,a,i) {
    g.plate(a,.61,.18,.9,.18+(i%3)*.06,.88);
    g.curve(6,u=>point(.12+.92*u,.043,a+.13*Math.sin(u*8+i)),.073,.05,1);
    g.shard(.64*Math.cos(a),.64*Math.sin(a),.09,.25,5,.1,a,.64);
  },
  frost(g,a,i) {
    const d=.22+.12*(i%4);
    g.shard(d*Math.cos(a),d*Math.sin(a),.14,.68+.13*(i%3),3,.52,a,.91);
    g.curve(4,u=>point(.12+.86*u,.035,a),.033,.057,.91);
  },
  storm(g,a,i) {
    const bolt=u=>point(.06+u*.96,.055+.16*(1-u),a+.19*Math.sin(u*17+i));
    g.curve(8,bolt,.057,.072,1);
    const elbow=bolt(.54);
    g.ribbon([elbow,point(.74,.095,a+.27),point(.93,.04,a+.38)],.046,.038,.8);
  },
  water(g,a,i) {
    g.curve(12,u=>point(.28+.62*u,.06+.58*Math.sin(u*Math.PI)*(1+.24*Math.sin(i)),a+.23*u),.14,.055,.93);
    g.curve(8,u=>point(.87,.07+.06*Math.sin(u*Math.PI),a+u*.66),.055,.045,.73);
  },
  earth(g,a,i) {
    g.plate(a,.7,.12,.8+.14*(i%2),.34+.17*(i%3),.75);
    g.plate(a+.11,.47,.77,1.14,.19,.56);
  },
  crystal(g,a,i) {
    const d=.29+.15*(i%3);
    g.shard(Math.cos(a)*d,Math.sin(a)*d,.21,.7+.22*(i%3),6,.46,a,1);
    g.shard(Math.cos(a+.38)*.65,Math.sin(a+.38)*.65,.11,.45,5,.21,a+.38,.8);
  },
  wind(g,a,i) {
    g.curve(14,u=>point(.23+.71*u,.08+.85*u*(1-.35*u),a+1.65*u),.074,.042,.87);
  },
  sound(g,a,i) {
    for(let k=0;k<3;k++)g.curve(10,u=>point(.27+.23*k+.08*Math.cos(6*(a+u*.8)),.07+.13*Math.sin(Math.PI*u),a+u*.8),.043,.055,.59+.17*k);
  },
  nature(g,a,i) {
    g.curve(7,u=>point(.1+.88*u,.055+.27*Math.sin(Math.PI*u),a+.31*Math.sin(u*4)),.051,.05,.68);
    for(let j=1;j<=3;j++){
      const u=j/4,c=point(.1+.88*u,.15,a+.31*Math.sin(u*4));
      const tip=point(.4+.77*u,.36+.11*j,a+.41*(j%2?1:-1));
      g.quad(c,[c[0]+.11,c[1]+.16,c[2]],tip,[c[0]-.1,c[1]+.08,c[2]+.13],.93);
    }
  },
  poison(g,a,i) {
    const d=.34+.12*(i%4);
    for(let k=0;k<3;k++){
      const angle=a+k*.22,r=d+.08*k;
      g.shard(Math.cos(angle)*r,Math.sin(angle)*r,.2-k*.035,.39+.09*(i%3)-.065*k,9,.06,a,.78+.08*k);
    }
  },
  light(g,a,i) {
    g.curve(5,u=>point(.09+u,.05+.54*u,a+.045*i*u),.118,.085,.99);
  },
  holy(g,a,i) {
    g.curve(10,u=>point(.63+.07*Math.sin(Math.PI*u),.05+.72*(1-Math.abs(2*u-1)),a+.66*u),.066,.063,.98);
    g.plate(a+.12,.35,.72,.97,.09,.76);
  },
  cosmic(g,a,i) {
    g.curve(18,u=>point(.09+u,.11+.18*Math.sin(Math.PI*u),a+2.55*u),.084,.061,.91);
    const tip=point(.81,0,a+2.1);g.shard(tip[0],tip[2],.105,.34,5,.03,a,1);
  },
  gravity(g,a,i) {
    g.plate(a,.62,.34,.98,.39+.09*(i%3),.66);
    g.curve(9,u=>point(.2+.64*u,.12+.55*(1-u)*(1-u),a-.4*u),.066,.05,.96);
  },
  shadow(g,a,i) {
    g.curve(13,u=>point(.17+.77*u,.06+.72*Math.sin(Math.PI*u)**1.4,a+.37*Math.sin(5*u+i)),.126,.065,.63);
  },
  void(g,a,i) {
    g.plate(a,.78,.35,.87,.15+.11*(i%2),.62);
    g.curve(7,u=>point(.36+.05*Math.sin(Math.PI*u),.12+.5*Math.sin(Math.PI*u),a+u*.67),.055,.044,.94);
  },
  blood(g,a,i) {
    g.curve(10,u=>point(.1+.88*u,.06+.49*Math.sin(Math.PI*u)**2,a+.24*Math.sin(6*u+i)),.115,.07,.92);
    g.curve(6,u=>point(.47+.42*u,.085,a+.27*u+.15),.041,.045,.68);
  },
  arcane(g,a,i) {
    g.ribbon([point(.19,.07,a),point(.68,.13,a+.42),point(.89,.09,a),point(.61,.13,a-.24)],.047,.073,.95);
    g.shard(.69*Math.cos(a),.69*Math.sin(a),.09,.43,4,.03,a,.84);
  },
  illusion(g,a,i) {
    g.ribbon([point(.14,.09,a),point(.48,.65,a+.23),point(.82,.28,a+.43),point(.95,.08,a+.57)],.15,.062,.91);
  },
  time(g,a,i) {
    g.plate(a,.43,.52,.93,.16+(i%2)*.14,.88);
    g.curve(7,u=>point(.37,.15,a+.58*u),.044,.042,.78);
  },
  motion(g,a,i) {
    const x=(i-2)*.28;
    g.ribbon([[x,.05,-.83],[x+.27,.16,-.29],[x+.31,.28,.3],[x,.07,.95]],.074,.044,.96);
  },
  tech(g,a,i) {
    g.ribbon([point(.08,.05,a),point(.43,.05,a),point(.64,.05,a+.25),point(.94,.05,a+.25)],.047,.053,.98);
    const pin=point(.86,0,a+.25);g.shard(pin[0],pin[2],.11,.35,4,.01,a,.78);
  },
  force(g,a,i) {
    g.curve(11,u=>point(.46+.48*u,.055+.52*Math.sin(Math.PI*u),a+.35*u),.14,.073,.95);
    g.plate(a,.52,.19,.53,.12,.52);
  }
};
const counts={fire:7,frost:9,storm:5,water:7,earth:7,crystal:6,wind:4,sound:7,nature:6,poison:6,light:9,holy:8,cosmic:3,gravity:6,shadow:5,void:7,blood:5,arcane:5,illusion:6,time:10,motion:5,tech:6,force:6};
export function reliefGeometry(element){
  const g=new Relief(),n=counts[element];
  for(let i=0;i<n;i++)forms[element](g,i*TAU/n,i);
  return g.finish();
}
