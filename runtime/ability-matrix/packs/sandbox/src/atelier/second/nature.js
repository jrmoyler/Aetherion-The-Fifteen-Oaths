import { natureSurface } from '../surfaces/nature.js';
import {stream} from './fields.js';
import {at,cos,gem,group,loop,orb,palette,phase,pi,plaque,revolve,series,sheet,show,sin,smooth,spell,TAU,window,wire} from './workshop.js';

function leaf(parent,mat,len,width,bend=.35){
  return sheet(parent,mat,u=>{
    const w=width*Math.pow(sin(pi*u),.8),y=len*u,z=bend*u*u;
    return [[-w,y,z+w*.17],[w,y,z-w*.17]];
  });
}
// Moving wings, paper husks and flowers need unoccupied space above the contact.
const footprint = {'samara-return':.42,'lantern-husks':.49,'bramble-shuttle':.35,'sundew-palms':.60};
export const nature=[
  spell('samara-return','Samara Return','nature','A paired maple seed sails to the aim point and glides home along a second curve.','#edaa6f','line',19,1.3,2.45,
    root=>{
      const m=palette('nature','#6d402c','#d58c50','#f8c986',.16),whorl=group(root);
      for(const s of [-1,1]){
        const wing=group(whorl);wing.name=s===1?'upper wing':'lower wing';
        wing.rotation.set(pi/2-.24,s*.13,s*1.01);
        plaque(wing,m[1],[[0,0],[-.13,.32],[-.24,1.22],[-.16,1.58],[.05,1.77],[.39,1.51],[.36,.88],[.14,.28]],.06);
        for(const face of [-1,1])for(let i=0;i<4;i++)
          wire(wing,m[i%2?0:2],[[0,.15,face*.071],[-.05,.55,face*.076],[.03+i*.07,1.47-i*.08,face*.071]],.027);
        orb(wing,m[0],0,.06,0,.24,.39,.22);
        stream(wing,u=>[.01+.24*u,.15+1.47*u,.052+.06*sin(pi*u)],.20,'#f6c781',1.2);
      }
      return whorl;
    },
    (o,t,L,strike)=>{
      const back=t>.53,v=back?phase(t,.53,.92):phase(t,.08,.53),u=back?1-smooth(v):smooth(v),x=(back?-1:1)*1.7*sin(pi*u);
      at(o,x,.91+.76*sin(pi*v),L*u);
      o.rotation.set(back?.65+.31*sin(v*TAU):.46+.26*sin(v*TAU),back?.35+1.55*sin(v*pi):t*TAU*2.15,.36*cos(v*TAU));
      o.children.forEach((wing,j)=>{wing.rotation.x=pi/2-.17-(back?.66:.18)*sin(pi*v+j*.38);});show(o,window(t,0,1));
      if(t>.08&&t<.92)strike(back?'return':'outbound',x,L*u,1.24);
    }
  ),
  spell('sundew-palms','Sundew Palms','nature','Three sticky fronds comb inward from the perimeter, bowing their dew-covered tips toward the mark.','#dcef84','zone',16,3,2.55,
    root=>{
      const m=palette('nature','#526632','#9aba54','#ff9580',.15);
      return series(3,(_,a)=>{
        const base=group(root,2.68*cos(a),0,2.68*sin(a));base.rotation.y=-a-pi/2;
        const stalk=group(base);
        leaf(stalk,m[1],2.75,.35,.55);wire(stalk,m[0],[[0,0,0],[0,1.1,.16],[0,2.7,.61]],.065);
        for(let j=0;j<6;j++)for(const s of [-1,1]){
          const h=.76+j*.31,w=.36+.12*sin(j),z=.12+.36*(j/5)**2;
          wire(stalk,m[1],[[0,h,z],[s*w,h+.08,z],[s*(w+.16),h+.31,z+.03]],.035);
          orb(stalk,m[2],s*(w+.16),h+.31,z+.03,.104);
        }
        return {stalk,a};
      });
    },
    (r,t,L,strike)=>r.forEach(({stalk,a},i)=>{
      const due=.21+i*.115,v=smooth(phase(t,due,due+.25)),pitch=.13+1.16*v;
      stalk.rotation.x=pitch;show(stalk,window(t,.035*i,.96));
      const d=2.68-(2.65*sin(pitch)+.53*cos(pitch));
      if(t>=due&&t<due+.29)strike('frond'+i,d*cos(a),d*sin(a),1.12);
    })
  ),
  spell('lantern-husks','Lantern Husks','nature','Three veined husks ripen downrange and split open to release their seeds.','#ffb673','line',17,1.8,2.8,
    root=>{
      const m=palette('nature','#864931','#e8974e','#fff1a1',.12);
      return series(3,()=>{
        const plant=group(root),basket=group(plant,0,1.16,0);
        wire(plant,m[0],[[-.16,.03,0],[.18,.53,0],[0,1.17,0]],.085);
        const valves=series(6,(_,a)=>{
          const hinge=group(basket);hinge.rotation.y=a;
          const v=group(hinge);leaf(v,m[1],1.41,.36,.16);
          wire(v,m[0],[[0,0,0],[0,.65,.065],[0,1.41,.16]],.026); return v;
        });
        return {plant,valves,seed:orb(plant,m[2],0,1.82,0,.32,.42,.32)};
      });
    },
    (r,t,L,strike)=>r.forEach(({plant,valves,seed},i)=>{
      const due=.27+i*.195,v=smooth(phase(t,due-.06,due+.18)),z=(i+1)*L/3,x=i===1?-.85:.58;
      at(plant,x,0,z);show(plant,window(t,i*.075,due+.31));
      valves.forEach(o=>o.rotation.x=.38+1.37*v);
      seed.position.y=1.82+.8*sin(pi*v);seed.scale.set(.32+.22*v,.42-.17*v,.32+.22*v);
      if(t>=due+.04&&t<due+.13)strike('husk'+i,x,z,1.93);
    })
  ),
  spell('bramble-shuttle','Bramble Shuttle','nature','A thorn shuttle weaves a trellis between the lane’s edges and pulls the finished weave tight.','#a7d87a','line',15,1.15,2.6,
    root=>{
      const m=palette('nature','#51462e','#97b561','#d4ed95',.12),shuttle=group(root);
      at(gem(shuttle,m[0],.27,1.35),0,.15,0).rotation.x=pi/2;
      for(const s of [-1,1])at(leaf(shuttle,m[1],.77,.18),s*.14,.1,0).rotation.z=s*.85;
      const segments=series(6,i=>{
        const strand=group(root);
        const s=i%2?1:-1;
        const knot=at(revolve(strand,m[0],[[.04,.04],[.15,.12],[.105,.34],[.04,.65]],7),s*1.68,0,0);
        for(const side of [-1,1]){
          const l=at(leaf(knot,m[1],.44,.15),0,.26,0);l.rotation.z=side*.82;
        }
        wire(strand,m[0],[[s*1.68,.32,0],[s*.72,.63,.31],[-s*.58,.57,.7],[-s*1.68,.32,1]],.085);
        for(let j=0;j<3;j++)at(gem(strand,m[1],.075,.45),s*(1.06-j*1.03),.7,.19+j*.29).rotation.z=s*.46;
        return strand;
      });
      return {shuttle,segments};
    },
    ({shuttle,segments},t,L,strike)=>{
      const u=phase(t,.07,.71),n=Math.min(5,Math.floor(u*6)),f=u*6-n,s=n%2?1:-1;
      const x=s*1.68*(1-2*smooth(f)),z=u*L;
      at(shuttle,x,1.04+.58*sin(f*pi),z+.20);shuttle.rotation.y=-s*.64;show(shuttle,window(t,0,.80));
      if(t>.07&&t<.72)strike('thread'+n,x,z,1.08);
      const cinch=smooth(phase(t,.74,.87));
      segments.forEach((p,i)=>{
        const q=phase(u*6,i,i+1),side=i%2?1:-1;
        at(p,side*1.68*(1-q),0,i*L/6);p.visible=q>.008&&t<.98;
        p.scale.set(Math.max(.002,q*(1-.81*cinch)),Math.max(.002,(.85-.13*cinch)*(1-smooth(phase(t,.86,.99)))),Math.max(.002,q*L/6));
        if(t>.79&&t<.88)strike('tighten',0,(i+.55)*L/6,1.55);
      });
    }
  ),
  spell('oakfall-cache','Oakfall Cache','nature','A buried acorn thrusts up an oak crown and drops three heavy nuts in a triangular spread.','#d5bc72','zone',18,2.8,3.0,
    root=>{
      const m=palette('nature','#684c32','#92aa5a','#dfbd72',.12),tree=group(root);
      wire(tree,m[0],[[0,0,0],[-.18,.74,0],[.15,1.66,-.1],[0,2.34,0]],.22);
      const nuts=series(3,(i,a)=>{
        const x=1.76*cos(a),z=1.76*sin(a),b=group(tree);b.rotation.y=-a;
        wire(b,m[0],[[0,1.04+i*.14,0],[.76,1.82,.12],[1.33,2.41,-.1],[1.76,2.17,0]],.115);
        for(let j=0;j<4;j++){const l=at(leaf(b,m[1],.82,.28),.72+j*.24,1.84+j*.09,0);l.rotation.set(j%2?.65:-.49,0,-.44-j*.13);}
        const nut=group(root);
        revolve(nut,m[2],[[.035,-.43],[.22,-.3],[.32,-.03],[.31,.15],[.02,.25]],12);
        revolve(nut,m[0],[[.33,.06],[.38,.15],[.29,.3],[.09,.35],[.05,.47]],12);
        for(let j=0;j<5;j++){
          const leafNode=at(sheet(b,m[j%2?1:0],u=>{
            const w=.22*sin(pi*u)*(.62+.38*sin(4*pi*u)**2);
            return [[-w,.70*u,.13*u*u],[w,.70*u,.08*u*u]];
          }),1.07+j*.13,2.11+.11*(j%2),0);
          leafNode.rotation.set(j%2?.81:-.65,-.21,-.32-j*.16);
        }
        at(loop(nut,m[0],.35,.047),0,.16,0);
        return {nut,x,z,branch:b};
      });
      return {tree,nuts};
    },
    ({tree,nuts},t,L,strike)=>{
      const grow=smooth(phase(t,.02,.34));show(tree,window(t,0,1)*(.24+.76*grow));
      if(t>.2&&t<.26)strike('trunk',0,0,1.05);
      nuts.forEach(({nut,x,z,branch},i)=>{
        const due=.40+i*.14,v=phase(t,due,due+.17),fall=v*v;
        const recoil=phase(t,due,due+.34);
        branch.rotation.z=.23*sin(recoil*TAU)*(1-recoil);
        at(nut,x*grow,2.1*grow-1.72*fall,z*grow);nut.rotation.z=.15+i*.3+fall*.7;show(nut,window(t,.16,due+.29));
        if(t>due+.155&&t<due+.22)strike('acorn'+i,x,z,1.28);
      });
    }
  )
].map(spell => natureSurface({...spell,reliefScale:footprint[spell.id]}));
