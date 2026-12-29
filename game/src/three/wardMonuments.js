import { axisDeep, cloudMercy, fulgurRace } from './wardStage.js';
import {Matrix4,Vector3} from 'three';

const sqrt=Math.sqrt, oak=0xc28753, gold=0xe4b462, cream=0xffedbd, night=0x242432, rust=0xa24829, sea=0x458f98;
const {PI,sin,cos}=Math, tau=2*PI;
const turn=new Matrix4();
export function monument(w,n,{stone,silk,metal,light,lamp,tree}){
  const {bay,part,box,line,craft,solid,shade,move,when,show}=w;
  bay(0,-52);
  const cylinder=(x,y,z,r,h,c,f='metal')=>part('bar',f,c,x,y,z,r,h,r);
  const spire=(x,y,z,r,h,c)=>part('taper','patina',c,x,y,z,r,h,r);
  const ring=(x,y,z,r,c,tilt=0,yaw=0,f='patina')=>part('ring',f,c,x,y,z,r,r,r*.6,yaw,tilt);
  const sphere=(x,y,z,a,b,c,t,f='patina')=>part('globe',f,t,x,y,z,a,b,c);
  const spin=(obj,speed)=>move(obj,(m,t,p)=>m.multiply(turn.makeRotationY(t*speed*(p?1.25:1))));
  const float=(obj,amt,rate=1,phase=0)=>move(obj,(m,t)=>{m.elements[13]+=amt*sin(t*rate+phase);});
  // Turning or shrinking something about a point that is not its own origin.
  const there=new Matrix4(),back=new Matrix4(),size=new Matrix4();
  const about=(m,x,y,z,k)=>m.premultiply(back.makeTranslation(-x,-y,52-z)).premultiply(size.makeScale(k,k,k)).premultiply(there.makeTranslation(x,y,z-52));
  const later=(s,from=.5)=>Math.max(0,Math.min(1,(s-from)/(1-from)));
  const kept=(s,c)=>c==='keep'?s:0, shared=(s,c)=>c==='share'?s:0;
  const glow=(x,y,z,r=.14,c=light)=>part('globe','lamp',c,x,y,z,r,r*1.3,r);
  // A rimmed pool with a low bed. Its water is one sheet, so that a court can lower, freeze or clear it.
  function basin(x,z,width,depth,color,y=.66){
    box('stone',stone,x,.14,z,width,.1,depth);
    for(const s of [-1,1]){
      box('stone',stone,x+s*(width/2-.16),.48,z,.32,.72,depth);
      box('stone',stone,x,.48,z+s*(depth/2-.16),width,.72,.32);
    }
    solid(x,z,width,depth,.84);
    shade(x,z,width+3,depth+3);
    return box('water',color,x,y,z,width-.5,.06,depth-.5);
  }
  function pond(x,z,width,depth,color=sea){
    box('stone',stone,x,.37,z,width,.5,depth);
    box('water',color,x,.636,z,width-.32,.06,depth-.32);
    for(const s of [-1,1]){
      box('stone',stone,x+s*(width/2-.11),.68,z,.22,.35,depth);
      box('stone',stone,x,.68,z+s*(depth/2-.11),width,.35,.22);
    }
    solid(x,z,width,depth,.84);
    shade(x,z,width+3,depth+3);
  }
  function tower(x,z,h,r,c=stone){
    cylinder(x,h/2,z,r,h,c,'wall');solid(x,z,r*2,r*2,h);
    for(const y of [.5,h*.55,h-.43,h])cylinder(x,y,z,r+.28,.32,metal);
    for(let j=0;j<10;j++){
      const a=tau*j/10;
      box('lamp',light,x+r*sin(a),h-2,z+r*cos(a),.36,1.44,.1,a);
      box('metal',metal,x+(r+.03)*sin(a),h-2,z+(r+.03)*cos(a),.04,1.44,.11,a);
    }
    spire(x,h+r*1.42,z,r*1.32,r*2.84,silk);
    lamp(x,h+r*2.84,z);
    shade(x,z,r*4,r*4);
  }
  function span(x,z,h,r){
    for(const s of [-1,1]){
      craft('Pillar',x+s*r,.12,z,h/4,0,stone);
      solid(x+s*r,z,h*.23,h*.23,h);
    }
    craft('Voussoirs',x,h+.12,z,r/2,0,stone);
  }
  function archway(x,z,r){
    span(x,z,r*1.55,r);
    for(const s of [-1,1])lamp(x+s*r,r*1.55+.13,z+.6);
  }
  function treeAt(x,z,k=1,col=0xffffff){
    craft(tree,x,.1,z,k,x*.46,col); solid(x,z,k*.72,k*.72); shade(x,z,k*5,k*5);
  }
  function barrel(x,z,size=1){
    craft('Barrel',x,.12,z,size,x*2.7+z);
    solid(x,z,size,size,1.4*size);
  }
  const sides=[-1,1];
  switch(n){
    case 1: { // The drowned steeple. High water before the choice, the old lane dry again after it.
      const drop=(m,s)=>{m.elements[13]-=.42*s;};
      when(basin(0,0,23,11,sea,.74),drop);
      for(let i=0;i<9;i++)box('stone',stone,-10+i*1.9,.21,3.6+.3*(i%2),1.6,.07,1.2,.06*i);
      craft('Belfry',-3.2,.1,-1.4);
      spin(craft('Weathercock',-3.2,18.2,-1.4,1.1),.12);
      when(craft('Skiff',7.6,.6,3.3,1,.3),(m,s)=>{m.elements[13]-=.4*s;m.multiply(turn.makeRotationX(.16*s));});
      // Drowned pears in the lower orchard, and the ridge above it. Whoever was given the cuttings has the green ones.
      for(const [x,z,k] of [[-9.6,2.6,1],[-9.2,-2.6,1.15],[6.4,-3.8,1.05],[10,-1.2,.95]]){
        show(craft('Pear Bare',x,.12,z,k,x),(t,c)=>1-kept(t,c));
        show(craft('Pear',x,.12,z,k,x),kept);
      }
      for(const s of sides)for(let i=0;i<3;i++){
        const x=13.6*s,z=5-4.6*i;
        show(craft('Pear Bare',x,.12,z,1.35,i*2),(t,c)=>1-shared(t,c));
        show(craft('Pear',x,.12,z,1.35,i*2),shared);
        solid(x,z,.8,.8);shade(x,z,4,4);
      }
      for(let i=0;i<5;i++)span(-13+i*6,-7,6,3);
      break;
    }
    case 2: { // Ice drawers on one side, hot flues on the other, and the melt between them.
      pond(0,0,4,12,0x86d8f2);
      for(const [x,z,k] of [[5.9,-.6,1],[10.6,-1.8,1.16],[15.8,-1,1.3]]){
        craft('Kiln',x,.1,z,k);solid(x,z,3.7*k,3.7*k,9);
        for(let i=0;i<3;i++)show(glow(x+(i-1)*.62*k,9.35*k+.1,z,.3,0xff7a35));
      }
      craft('Ice Drawers',-7,.1,-1.4);solid(-7,-1.4,9.2,2.6,8.6);
      craft('Ice Drawers',-15,.1,-.6,.9,.32);solid(-15,-.6,8.2,2.6,8);
      craft('Dry Stair',-17.6,.12,5.4,.9,PI*.12);solid(-17.6,4,3.2,4,1.6);
      // Frozen over until the families have been to the wall. Then it runs, and somebody has left flowers.
      show(part('block','pane',0xe4f8ff,0,.84,0,3.6,.3,11.6),s=>1-s);
      for(let i=0;i<3;i++)show(box('water',0xb9efff,0,1.5-i*.34,-5.4+i*1.1,3.3,.9-i*.2,.5));
      for(let j=0;j<16;j++)sphere(-11+j*.62,.3,1.1+.5*(j%3),.52,.3,.5,0xc8ecff);
      for(let j=0;j<4;j++)show(craft('Wildflowers',-9.4+j*1.5,.16,2.2,.8,j));
      break;
    }
    case 3: {
      for(const s of sides){
        craft('Saddle Frame',s*12,.12,0);
        solid(s*12,0,3.6,3.6);
        for(let i=-14;i<14;i++){
          const y=t=>7+.021*t*t;
          line([i,y(i),s],[i+1,y(i+1),s],.11,gold);
          line([i,3.1+.004*i*i,s],[i,y(i),s],.041,metal);
        }
      }
      for(let i=-14;i<=14;i++)box('wood',cream,i,3.1+.004*i*i,0,.97,.27,2.86);
      for(const s of sides){
        line([-12,13,s*3.5],[12,13,s*3.5],.065,metal);
        for(const k of sides)line([k*12,12,0],[k*12,13,s*3.5],.11,metal);
      }
      // Furled while the storm warning stands. Every sail is let out once the lower gallery has its alphabet.
      for(let i=-2;i<=2;i++){
        const x=i*4.3-1.7,y=11.5+.16*i*i;
        when(craft('Saddle Sail',x,y,1.5,1.2),(m,t)=>{m.scale(new Vector3(1,1-.35*(1-t),.12+.88*t));});
        line([x,13,3.5],[x,y,1.5],.03,gold);line([x+3.6,13,3.5],[x+3.6,y+.5,1.9],.03,gold);
      }
      for(let i=0;i<7;i++){
        craft('Rib',-20.4+i*.18,.12,6-i*2,1,.12);
        if(i<6)when(craft('Saddle Sail',-20+i*.18,4.9,5.6-i*2,1.15),(m,t)=>{m.scale(new Vector3(1,1,.35+.65*t));});
      }
      solid(-20,0,1,14);
      break;
    }
    case 4: { // Four beds, 1.2 m between them, each spilling through a notch into the next.
      const mud=show(basin(0,0,24,12,0xa08a52),s=>1-s);void mud;
      show(box('water',sea,0,.64,0,23.4,.06,11.4));
      for(let i=0;i<4;i++){
        const x=-9+i*6,h=4.1-i*1.2;
        box('wall',0xe6d9bd,x,h/2,2.2,5.7,h,5);
        for(const z of [-.4,4.6])box('stone',cream,x,h+.14,z,5.9,.4,.32);
        box('stone',cream,x-2.8,h+.14,2.2,.3,.4,5);
        show(box('water',0xa08a52,x,h+.12,2.2,5.3,.05,4.6),s=>1-s);
        show(box('water',0x6cc2c0,x,h+.13,2.2,5.3,.05,4.6));
        craft('Weir Lip',x+2.95,h-.62,2.2,.84,PI/2,stone);
        box('water',i%2?0xbfe9e4:0xaee0dc,x+3.12,h-.45,2.2,.1,1.24,.72);
        for(const z of [-.1,4.2])craft('Reeds',x-.4,h+.1,z,.72,i+z,0xffffff,true);
        // The birds are the first to say that the water is clear.
        show(craft('Heron',x+(i%2?1.2:-1),h+.1,1.4+i*.5,.95,i*1.9),t=>later(t));
      }
      for(const s of sides)craft('Reeds',s*10.8,.5,5,1.2,s);
      craft('Glasshouse',5.4,.4,-3.5,.96);craft('Glasshouse',10.4,.4,-3.7,.62,1);
      for(let i=0;i<3;i++)span(-14+i*5.2,-7.4,7,2.6);
      break;
    }
    case 17: { // The shell town in its basin. By night, at the spawn, the coral shows the route.
      basin(0,0,24,12,0x2f97a4);
      craft('Shell City',-1.6,7.3,-2.6,.8);
      craft('Sea Dome',6.6,.3,.6,1.15);craft('Sea Dome',-8.4,.3,1.6,.9,1);craft('Sea Dome',2.4,.3,3.4,.56,2);
      for(let i=0;i<13;i++){
        const x=-10.6+i*1.75,z=i%2?4.4:3.1+sin(i)*1.4;
        craft(i%3?'Red Coral':'Sea Fan',x,.4,z,.66+.3*(i%3),i*1.7);
        for(let j=0;j<4;j++)show(glow(x+.6*sin(j*2+i),1.6+.5*j,z+.5*cos(j*2+i),.055,j%2?0x7dfff0:0xff9ec0));
      }
      for(let j=0;j<26;j++)show(glow(-11+j*.88,.8,5.1+.35*sin(j*.8),.09,0x8dffe6));
      // One great spotted fish keeps to a path outside the hull.
      move(craft('Whale Shark',0,12.4,-1),(m,t)=>{
        const a=t*.12;
        m.elements[12]=13*sin(a);m.elements[13]+=.8*sin(t*.31);m.elements[14]+=6.5*cos(a);
        m.multiply(turn.makeRotationY(a));m.multiply(turn.makeRotationX(.05*sin(t*.9)));
      });
      break;
    }
    case 25: { // One heart of red glass on stilts. Dark until the dock is settled.
      basin(0,0,29,12,0x53222c);
      craft('Glass Heart',0,.3,-1.2);
      show(craft('Ward Light',0,.3,-1.2),s=>.001+s);
      for(const x of [-14.7,5.4]){craft('Hospice Wing',x,.3,-2.6);show(craft('Wing Light',x,.3,-2.6));}
      if(w.mat.clear)when(part('globe','lamp',0xb01824,0,-2,0,.01),(m,t)=>{w.mat.clear.opacity=.62;w.mat.clear.emissive.set(0x9c1420);w.mat.clear.emissiveIntensity=.12+.6*t;});
      craft('Thorn Arch',0,.12,12.6,1.1);
      for(const s of sides)solid(s*2.12,12.6,.5,.7);
      float(craft('Lily Boat',-7.4,.6,4,1,.3),.05);
      // Marked dock: a procession with lanterns. Unmarked: one lily for each of the night workers.
      for(const [x,z] of [[6.6,4],[11.4,3.2]]){show(craft('Lily Boat',x,.6,z,.86,-.25),shared);}
      for(let j=0;j<14;j++)show(glow(-12.4+j*1.9,.82,5+.4*sin(j*2),.13,0xffb26a),shared);
      for(let j=0;j<7;j++){show(craft('Wildflowers',-11+j*3.6,.62,4.9,.42,j,0xffffff),kept);show(glow(-11+j*3.6,.95,4.9,.07),kept);}
      break;
    }
    case 5: {
      for(let j=-4;j<=4;j++){
        if(Math.abs(j)===2||Math.abs(j)===3)continue;
        span(j*4,-4,4,2);
      }
      for(const x of [-12,-8.2]){craft('Fretwork',x,.12,-4,1.06);solid(x,-4,3.6,.62,6);}
      for(const x of [6.6,8.8,11,13.2]){craft('Red Pier',x,.12,-4,.92);solid(x,-4,.9,.84,6);}
      craft('Rain Basin',0,.12,-3.3,.86);solid(0,-3.3,3,3,1.4);
      for(const s of sides)for(let i=0;i<4;i++){
        const x=(4.5+i*3.4)*s;
        craft('Supper',x,.12,2);
        for(const z of [1,3]) craft('Chair',x,.13,z,1,z===1?0:PI);
        solid(x,2,2.65,2.72,1.5);
        show(craft('Lattice',x,1.1,2,.49));show(glow(x,1.36,2,.17));
      }
      craft('Chair',0,.12,0,1.88);
      solid(0,0,1.39,1.32,2.5);
      // The lamp is lit at the bend, and there is a chair beside the spare one.
      show(craft('Chair',1.9,.13,-.7,1.1,-.3),t=>later(t));
      for(let j=0;j<9;j++)show(glow(-12+j*3,4.9-.3*(j%2),-3.3,.16,0xffb060));
      for(const s of sides)treeAt(15*s,-6,2);
      break;
    }
    case 6: { // Broken arcs over the fair. Five mirrors swing until the ring is whole.
      for(let i=0;i<4;i++){
        const r=7.8-i*1.28;
        cylinder(0,.17+i*.53,0,r,.56,stone,'wall');
        cylinder(0,.47+i*.53,0,r+.07,.07,gold);
      }
      solid(0,0,14,14,2.4);
      craft('Broken Arcs',0,1.6,-1.6,1.12);
      line([-9.1,8.6,-2.1],[-9.1,7.7,-2.1],.04,metal);
      float(craft('Globe',-9.1,7.7,-2.1,1.05),.05,.7);
      for(let k=-2;k<=2;k++){
        const lost=[.9,-.7,1.3,-1.1,.6][k+2];
        when(craft('Mirror Leaf',k*1.75,2.2,1.5-.22*k*k,.86,-k*.2),(m,t)=>{m.multiply(turn.makeRotationY(lost*(1-t)));});
      }
      show(part('ring','lamp',light,0,8.8,1,2.5,2.5,1.1),t=>later(t,.6));
      show(part('ring','beam',0xffe2a8,0,8.8,1,2.8,2.8,2.4),t=>later(t,.6));
      for(let j=0;j<11;j++)if(j!==7)glow(2.5*sin(j*tau/11),8.8+2.5*cos(j*tau/11),1.05,.1);
      show(glow(2.5*sin(7*tau/11),8.8+2.5*cos(7*tau/11),1.05,.19),t=>later(t,.7));
      craft('Puppet Booth',12.4,.12,-1.4,1.05,-.5);solid(12.4,-1.4,4,2.6,4.4,-.5);
      craft('Telescope',-12,.12,1.4,1.1,.4);solid(-12,1.4,1.7,1.7,2.6);
      break;
    }
    case 19: { // Terraces that go down to the water. Dark until three mirrors agree.
      craft('Sun Well',0,.1,0);
      cylinder(0,.16,0,4.7,.1,0x1d4a52,'water');
      for(let i=0;i<16;i++){const a=-i*PI/15;box('stone',cream,4.85*cos(a),.42,-4.85*sin(a),.98,.7,.42,a+PI/2);}
      solid(0,-4.9,20.6,10,8);solid(0,2.3,9.9,5.4,.84);
      const stands=[[-7.7,3.4],[7.7,3.4]];
      for(const [x,z] of stands){craft('Mirror Stand',x,.12,z);solid(x,z,3.6,2,3.4);}
      const heads=[[-7.7,3.4,3.4],[7.7,3.4,3.4],[0,10.4,-9.4]];
      heads.forEach(([x,y,z],i)=>{
        const a=Math.atan2(-x,-z)+(i===2?0:PI*0);
        when(craft('Sun Mirror',x,y,z,i===2?1.25:1,a),(m,t)=>{m.multiply(turn.makeRotationY((i-1.4)*.8*(1-t)));m.multiply(turn.makeRotationX(.42*t));});
        show(line([x,y,z],[0,.9,0],.17,0xffe3a0,'beam'),t=>t>.75?1:0);
        show(line([x,y,z],[0,.9,0],.05,0xfff4d0,'beam'),t=>t>.75?1:0);
      });
      show(line([5,26,-16],[0,10.4,-9.4],.34,0xffe3a0,'beam'),t=>t>.75?1:0);
      // The lotus opens from a bud, and shows the stair that was always there.
      show(craft('Sun Lotus',0,.22,0),t=>.34+.66*t);
      for(let j=0;j<7;j++)show(glow(1.9*cos(j*.42+.3),.26,1.9*sin(j*.42+.3)+1,.09),t=>later(t));
      break;
    }
    case 7: { // The cavern harbour. The same cage that lifts freight brings supper down.
      basin(0,0,24,11,0x1f5a5e);
      craft('Port Crane',12.4,.2,-3.2);
      const cage=(m,t,p,s=0)=>{m.elements[13]-=1.5*s;m.multiply(turn.makeRotationZ(.035*sin(t*.8)));};
      move(craft('Cage',-.6,10.6,-1.8),cage);
      line([-.6,10.6,-1.8],[-.6,11.2,-1.8],.05,night);
      for(let j=0;j<3;j++)float(craft('Port Skiff',j*6.6-8.4,.5,1.6+.7*(j%2),1.05,-.3+.2*j),.06,1,j);
      for(let i=0;i<5;i++)barrel(-14+i%2,1+i);
      for(let j=0;j<5;j++)barrel(16.4+j%2,-1+j*1.3,.95);
      // Hoops of rock that the roof grows down from, and cloth between them that closes when a boat is in.
      for(let i=0;i<4;i++){span(-10.4+i*6.6,-7.2,8,3.1);craft('Hanging Green',-10.4+i*6.6,10.6,-7,1.15,i);}
      for(let i=0;i<5;i++)when(craft('Privacy Screen',-13.4+i*4.1,.12,-6,1.02),(m,t)=>{m.scale(new Vector3(.3+.7*t,1,1));});
      show(craft('Lattice',-15.4,3.2,4.6,1.05));show(glow(-15.4,3.76,4.6,.34,0xffa84a));
      line([-15.4,.1,4.6],[-15.4,3.2,4.6],.09,night);
      break;
    }
    case 8: { // The toothed arch over the freight line. Its pendulum keeps the hour the drivers were owed.
      craft('Hour Arch',0,.1,-1.6);craft('Trestle',0,.1,-1.6);
      for(const s of sides){
        solid(s*5.35,-1.6,2.3,2.1,5);
        for(const x of [10,14,18])solid(s*x,-1.6,.6,3.4,4.6);
      }
      solid(-2,-1.6,.6,3.4,4.6);solid(2,-1.6,.6,3.4,4.6);
      move(craft('Pendulum',0,11.2,-1.6),(m,t)=>m.multiply(turn.makeRotationZ(.26*sin(t*1.33))));
      // Freight on its own curve. It gives way to nobody until the brake is set.
      for(let i=0;i<3;i++){
        const run=(m,t,p,s=0)=>{m.elements[12]+=(1-s)*9*sin(t*.16);};
        move(box('wood',[0x8a5a3a,0x6a7466,0x9a7a4a][i],-6+i*4.1,6,-1.6,3.5,1,1.9),run);
        for(const x of [-1.1,1.1])move(craft('Wheel',-6+i*4.1+x,5.62,-.56,.42),run);
        move(craft('Barrel',-6.6+i*4.1,6.4,-1.6,.8,i),run);
      }
      craft('Semaphore',-8.4,.12,1.9);solid(-8.4,1.9,.7,.7);
      when(craft('Signal Arm',-8.4,6.25,1.95),(m,t)=>{m.multiply(turn.makeRotationZ(-.82*t));});
      show(glow(-8.8,5.92,2.2,.17,0x7dff9a),t=>later(t));
      for(let j=0;j<4;j++){show(craft('Lattice',9.6+j*1.7,3.3,1.2,.5));show(glow(9.6+j*1.7,3.56,1.2,.17));}
      line([9,3.8,1.2],[15.6,3.8,1.2],.03,night);
      for(let i=0;i<2;i++){craft('Supper',10.4+i*3.6,.12,1.2);solid(10.4+i*3.6,1.2,2.65,1.2,1.4);}
      break;
    }
    case 29: { // A train of glass that is in no timetable, and the rain stopped over the platform.
      for(const z of [0,2])box('metal',metal,0,.23,z,40,.17,.2);
      for(let i=-19;i<=19;i++)box('wood',oak,i,.17,1,.52,.09,4);
      for(let i=-3;i<=3;i++)span(i*5,-7,7,2.5);
      craft('Platform Canopy',0,.12,-2.7);
      for(let i=0;i<8;i++)solid(-17.5+i*5,-2.7,.5,.5);
      // It calls, it waits, and once somebody has the cup it waits a little longer.
      for(let i=0;i<4;i++)move(craft('Ghost Car',i*9.5-14.2,.2,1),(m,t,p,s=0)=>{
        const u=((t*.05)%1+1)%1, stay=.18+.14*s, k=u<.5-stay ? -1+u/(.5-stay) : u>.5+stay ? (u-.5-stay)/(.5-stay) : 0;
        m.elements[12]+=70*k*k*k;
      });
      craft('Station Clock',0,6.2,-.9);
      for(const x of [-10,0,10])craft('Stopped Rain',x,.6,4.6,1,x,0xffffff);
      show(craft('Suitcase',7.6,.12,4.1,1,-.5),t=>1-later(t));
      show(craft('Suitcase',-3.4,.12,-1.9,1,.4),t=>later(t));
      show(glow(-2.4,1.1,-1.9,.12),t=>later(t));
      for(let x=-18;x<=18;x+=3){cylinder(x,.7,3.35,.105,1.18,gold);lamp(x,1.29,3.35,.5);}
      solid(0,3.35,36.5,.3,1.43);
      solid(0,-1.4,36.5,.3,1.43);
      for(const s of sides){
        solid(18.11*s,1,.27,4.94,1.43);
        box('metal',metal,18.11*s,.76,1,.27,1.28,4.94);
      }
      for(const z of [-1.4,3.35])for(const y of [.56,1.12])box('metal',metal,0,y,z,36.5,.1,.1);
      break;
    }
    case 9: return axisDeep(w);
    case 10: {
      for(let i=-4;i<=4;i++){
        const x=i*2.7;
        line([x,19,-6],[0,25,2],.22,metal);
        spire(x,21,-6,.65,6,night);
      }
      for(const s of sides) {
        tower(10*s,-3,18,2.36,night);
        for(let j=0;j<3;j++){
          const x=s*(3.44+j*3.5);
          box('cloth',silk,x,10,-6,3.65,20,.34);
          for(let k=0;k<8;k++) cylinder(x-1.6+k*.45,10,-5.79,.26,19.9,silk,'cloth');
          const pier=s*(5+j*3),h=7+j*2;
          craft('Pillar',pier,.12,1,1.6,0,0x835363);
          for(let k=0;k<4;k++)cylinder(pier,6.42+k*.27,1,.84-.11*k,.25,k%2?gold:night);
          spire(pier,7+h/2,1,.64,h,night);
          for(const dir of sides){
            line([pier,6.6,1],[pier+dir*1.24,8.34,1],.076,gold);
            line([pier+dir*1.24,8.34,1],[pier,7+h,1],.076,gold);
          }
          lamp(pier,7+h,1,.71);
          solid(pier,1,1.68,1.68,7);
        }
      }
      solid(0,-6,25,.63,20);
      // The horned shadow stands over a chair that is not its own. Shatter the chair and it goes. Keep vigil and it thins.
      craft('White Chair',0,.12,0,1.1);
      show(craft('White Chair',0,.12,0,1.1),()=>1e-4);
      solid(0,0,2.62,2.24,4);
      shade(0,0,5.3,4.79);
      move(craft('Claimant',0,9.9,-2,1.12),(m,t,p,s=0)=>{m.elements[13]+=.4*sin(t*.7)+2.4*s;m.elements[14]-=2.2*s;const k=1-.55*s;m.scale(new Vector3(k,k,k));});
      for(let i=1;i<34;i++){
        const pt=j=>[5.7*cos(j*tau/36),12+5.7*sin(j*tau/36),-4.6];
        // The halo is split where the blow will come from.
        if(i!==18&&i!==9)show(line(pt(i),pt(i+1),.19,0xc4242c,'lamp'),t=>1-t);
      }
      for(let i=0;i<7;i++)craft('Drip',-10.5+i*3.5,20.5,-3.4,1.5+.4*(i%2),i);
      // Kneeling witnesses in the water, each with a candle. One is lit from the start, and has no reflection.
      const row=[[-9.7,5.6],[9.7,5.6],[-12.6,2.4],[12.6,2.4],[-3.3,-3.2],[3.3,-3.2]];
      row.forEach(([x,z],i)=>{
        craft('Witness',x,.7,z,1,x<0?PI/2:-PI/2);
        solid(x,z,1.9,1.9,2.4);
        const cx=x+(x<0?1.15:-1.15),flame=craft('Candle',cx,.12,z+.5,1.1);
        if(i!==1)show(flame);
        else show(box('water',0x1a0d14,cx,.128,z+.5,.9,.01,.9),t=>1-t);
        for(let j=0;j<5;j++)show(craft('Candle',cx+.32*sin(j*2),.12,z-.2+.3*cos(j*3),.7+.1*j),kept);
      });
      for(let j=0;j<9;j++)show(box('stone',cream,-1.8+j*.46,.2,2+.3*sin(j*4),.3,.2,.34,j),shared);
      break;
    }
    case 11:{ // The open palm and five jointed fingers. The first is let down across the ravine.
      const curl=t=>t<.5?1:0;
      show(craft('Hand Closed',0,.1,-.8),curl);show(craft('Hand Open',0,.1,-.8),t=>1-curl(t));
      solid(3.4,-.8,8.6,7,5);solid(-3.6,-.8,5.6,5.4,5);
      craft('Balance',-11.4,.12,-2.6,1.1);solid(-11.4,-2.6,3,1,5);
      craft('Balance',12.4,.12,-4.4,.95,.4);solid(12.4,-4.4,3,1,5);
      for(let j=0;j<5;j++){show(craft('Lattice',5.4-j*2.6,.12,3.6,.6));show(glow(5.4-j*2.6,.44,3.6,.2));}
      for(const s of sides)for(let k=0;k<4;k++)barrel(s*(14.6+k*1.2),2,1.3);
      break;
    }
    case 12:{ // Burnt giants with a green room inside. The mother is on her bough, over the public path.
      for(const [x,z,k] of [[-10.4,-2.4,1],[10.6,-3,1.08],[-17.4,1.6,.8],[17.6,.6,.86]]){
        craft('Sequoia',x,.1,z,k,x*.05);solid(x,z,5*k,5*k,12);shade(x,z,12*k,12*k);
      }
      craft('Nest Bough',0,.5,-2.6);
      move(craft('Emberbird',.2,7.75,-2.6,1),(m,t)=>{m.elements[13]+=.09*sin(t*1.3);m.multiply(turn.makeRotationY(.16*sin(t*.4)));m.multiply(turn.makeRotationX(.05*sin(t*1.3)));});
      for(let k=0;k<30;k++)float(sphere(sin(k)*4.4,3+k*.24,-2.4+cos(k*3)*2.4,.05,.14,.05,0xff9a28,'lamp'),.68,1.5,k);
      craft('Trough',0,.12,-6.2);solid(0,-6.2,10.2,1.2,1.5);
      // Ash and shut cones, then the first yellow flowers where the ash has cooled.
      for(let j=0;j<10;j++){
        const x=-6.6+j*1.45,z=3.6-2.1*(j%3);
        show(craft('Cones',x,.12,z,.9,j),t=>1-t);
        show(craft('Yellow Bloom',x,.12,z,1,j));
      }
      move(craft('Chick',4.2,1.1,1.2,1),(m,t,p,s=0)=>{m.elements[12]+=1.5*sin(t*.5);m.elements[13]+=.12*Math.abs(sin(t*3));m.scale(new Vector3().setScalar(Math.max(1e-4,s)));});
      break;
    }
    case 18:{ // The herd, the ford and the prints that were here before the road.
      for(const s of sides)for(let j=0;j<5;j++)if(!(s<0&&j<2))treeAt((8+2*j)*s,6-3*j,1.5+j*.17);
      craft('Bough',0,.1,.6);
      for(const s of sides){
        const x=s*8.1;
        for(let j=0;j<4;j++)craft('Ivy',s*(1+j*1.5),10.3-j*j*.16,.3,1.42,0,0xffffff,true);
        solid(x,1,1.47,1.49);
      }
      craft('Lookout',-11.6,.12,5,1);solid(-11.6,5,4,3.6,8);
      move(craft('Elder',.6,.05,-5.6,1,-.12),(m,t)=>{m.multiply(turn.makeRotationY(.05*sin(t*.23)));m.elements[13]+=.03*sin(t*.8);});
      solid(.2,-5.6,8.6,3,6,-.12);
      // Once the bells are moved the rest of the line comes through, with the calf at its head.
      const walk=(speed,at)=>(m,t,p,s=0)=>{m.elements[12]+=2.4*sin(t*speed+at);m.elements[13]+=.05*Math.abs(sin(t*1.7+at));m.scale(new Vector3().setScalar(Math.max(1e-4,s)));};
      move(craft('Calf',1.6,.1,.4,1,-.1),walk(.17,0));
      move(craft('Elder',-8.8,.05,-8.8,.8,.1),walk(.06,2));
      for(let j=0;j<8;j++)craft('Footprint',[0,2,-1,2.4,-1.6,1.6,-.6,1][j],.115,40-4.1*j-(j>6?2:0),.46,PI/2+.3*sin(j),0xffffff);
      for(let j=0;j<4;j++)craft('Footprint',-5.4+j*3.4,.12,3.6-.7*(j%2),1.25,0,0xffffff);
      for(let j=0;j<10;j++)craft('Ferns',(j%2?1:-1)*(5.6+1.3*j),.12,7.6-1.7*(j%4),.9+.2*(j%3),j,0xffffff);
      break;
    }
    case 31:{ // A household on the move. It comes to rest, and the houses are set down.
      const plod=(at,k)=>(m,t,p,s=0)=>{m.elements[12]+=(1-s)*1.7*sin(t*.11+at);m.elements[13]+=.05*Math.abs(sin(t*.9+at))*(1-s);m.multiply(turn.makeRotationZ(.012*sin(t*.9+at)*k));};
      move(craft('Travelling Ox',-4.4,.08,-1.6,1.04,-.12),plod(0,1));solid(-4.4,-1.6,10.8,3.2,6,-.12);
      move(craft('Harness Bell',-.4,3.2,-1.2,.9),(m,t,p,s=0)=>{m.elements[12]+=(1-s)*1.7*sin(t*.11);m.multiply(turn.makeRotationX(.3*sin(t*1.8)));});
      move(craft('Travelling Ox',9.4,.08,-6,.72,-.2),plod(2,1));solid(9.4,-6,7,2.6,5,-.2);
      show(craft('Roundhouse',-14.6,.1,-6.6,1,.3));show(craft('Roundhouse',15.4,.1,-1.8,.9,-.4));
      solid(-14.6,-6.6,4.6,4.6,3);solid(15.4,-1.8,4.2,4.2,3);
      for(const [x,z] of [[-14.6,-6.6],[15.4,-1.8]])for(let j=0;j<12;j++)box('stone',stone,x+2.7*cos(j*tau/12),.24,z+2.7*sin(j*tau/12),.7,.34,.42,-j*tau/12);
      for(let j=0;j<5;j++)show(glow(8.6+.3*cos(j*1.3),.3+.09*j,1.2+.3*sin(j*1.3),.24-.03*j,0xff8a3a),t=>later(t));
      for(let j=0;j<6;j++)line([8.6,.3,1.2],[8.6+.6*cos(j*1.05),.14,1.2+.6*sin(j*1.05)],.08,rust,'wood');
      move(craft('Practice Ox',4.4,.1,2.4,1,.4),(m,t,p,s=0)=>{m.elements[12]+=1.2*sin(t*.2);m.scale(new Vector3().setScalar(Math.max(1e-4,s)));});
      craft('Milestone',11.6,.12,4.6,1);solid(11.6,4.6,1.4,1.3,5);
      craft('Milestone',-17.4,.12,2,.8,.5);solid(-17.4,2,1.2,1.2,4);
      for(let j=0;j<34;j++){const x=-19+((j*7.3)%38),z=6.4-((j*4.7)%14);if(Math.abs(x)>2.4)craft('Steppe Grass',x,.1,z,.7+.3*(j%3),j,0xffffff);}
      break;
    }
    case 15: return fulgurRace(w);
    case 13:{ // Ice craft on the seam. At the thaw the same hulls take floats for runners.
      show(basin(0,0,33,11,0xa9ddf0,.68),s=>1-s);
      show(box('water',0x1f6f8a,0,.62,0,32.4,.06,10.4));
      show(part('block','pane',0xdaf6ff,0,.74,0,32.4,.05,10.4),s=>1-s);
      for(let k=-2;k<=2;k++){
        const x=k*6.45,z=cos(k*2)*1.5,a=.35+.1*k,drift=(m,t,p,s=0)=>{m.elements[12]+=.5*sin(t*.3+k)*(1-s);m.elements[13]+=.06*sin(t+k)*s;};
        move(craft('Ice Skiff',x,.72,z,.98,a),drift);
        move(craft('Runners',x,.72,z,.98,a),(m,t,p,s=0)=>{drift(m,t,p,s);m.scale(new Vector3().setScalar(Math.max(1e-4,1-s)));});
        move(craft('Floats',x,.66,z,.98,a),(m,t,p,s=0)=>{drift(m,t,p,s);m.scale(new Vector3().setScalar(Math.max(1e-4,s)));});
      }
      for(let k=0;k<12;k++)show(craft('Floe',-15+k*2.7,.6,(k%2?3.6:-3.4)+.6*sin(k*3),.8+.25*(k%3),k),t=>later(t,.3));
      for(const s of sides){craft('Aurora Horn',s*18.9,.1,-2.6,1);solid(s*18.9,-2.6,1.6,1.6,9);}
      craft('Mail Sled',15.4,.12,8.7,1,.2);solid(15.4,8.7,3.3,1.3,1.4,.2);
      for(let j=-9;j<=9;j++)
        float(part('Sail','beam',[0x2fe39a,0x38d8c0,0x6a7bff][(j+9)%3],j*2.6,16.5+3.4*sin(j*.8),-9,3.4,9,15,0,1.35,.14),1,.4,j*.6);
      break;
    }
    case 14:{ // The animal in the wall. A lantern through the ice, and there are two of them.
      craft('Ice Cave',0,.1,-2.4);craft('Mammoth',.6,.5,-5,1.02);
      const face=craft('Ice Face',0,.1,-2.2);
      when(face,(m,t)=>{if(w.mat.clear){w.mat.clear.opacity=.93-.66*t;w.mat.clear.emissive.set(0x1f8fb0);w.mat.clear.emissiveIntensity=.1+.12*t;}});
      solid(0,-5,25,6,12);
      for(let k=0;k<6;k++)show(glow(-8.4+k*3.4,8.6-.5*Math.abs(k-2.5),-3,.17,0xd8fbff));
      craft('Core Gantry',-7.4,.12,1.8,.86,.18);for(const s of sides)solid(-7.4+s*2.24,1.8-s*.4,1.3,1.3,6);
      for(const s of sides)for(let k=0;k<4;k++){
        craft('Archive',s*(11.6+(k%2)*2.3),.12+Math.floor(k/2)*2.41,1.6,.92,0,0xffffff);
        if(k<2)solid(s*(11.6+k*2.3),1.6,2.2,.8,4.8);
      }
      for(const s of sides)for(let j=0;j<3;j++){cylinder(s*(7.6+j*3.2),1.64,4.4,.071,3.22,gold);lamp(s*(7.6+j*3.2),1,4.4,.67);}
      break;
    }
    case 16: return cloudMercy(w);
    case 20:{ // Swallows of silk. A few are up while the reel is jammed, then the whole flock.
      craft('Parliament',0,.12,-2);solid(0,-5.4,9.4,7.2,5);
      const reels=[-10,-10,-4,-4,4,10,10,4,-10,10];
      for(let j=0;j<10;j++){
        const big=j===3,x=[-14,-8.6,-4.4,1.6,7,11.6,16,4.6,-11,13][j],y=[13,17,11,16.5,12,17.5,13.6,20,21,21.6][j],z=[-1,-5,1,-3,1.4,-4,-1,-7,-8,-8][j];
        const up=j===3||j===0||j===5, base=(m,t,p,s=0)=>{
          m.elements[12]+=.9*sin(t*.4+j);m.elements[13]+=.5*sin(t*.8+j*2);
          m.multiply(turn.makeRotationZ(.2*sin(t*.55+j)));m.multiply(turn.makeRotationX(.35+.1*sin(t*.9+j)));
          m.scale(new Vector3().setScalar(up?1:Math.max(1e-4,s)));
        };
        move(craft(j%2?'Swallow Red':'Swallow Cream',x,y,z,big?1.7:.92,.5*sin(j*3)),base);
        const string=line([x,y,z],[reels[j],1.4,3.52],.016,cream);
        if(!up)show(string);
      }
      for(const x of [-10,-4,4,10]){
        box('wood',cream,x,.62,3,1.5,1.1,1);
        solid(x,3,1.6,1.4,2.2);
        move(craft('Reel',x,1.5,3.3,.92),(m,t,p,s=0)=>m.multiply(turn.makeRotationZ((x===-4?.9*s:1)*.5*t)));
      }
      for(let i=0;i<5;i++)for(const s of sides)show(box('cloth',i%2?silk:gold,s*(5.6+i*.1),4.3-i*.7,-1.6,.5,.6,.04,0,0,PI/4));
      break;
    }
    case 21:{ // A calf that will not stop rising, until its mother comes up through the cloud.
      move(craft('Sky Calf',-5,8.6,-1.6,1),(m,t,p,s=0)=>{
        m.elements[12]+=2.4*sin(t*.23);m.elements[13]+=1.1*sin(t*.5)+1.6*(1-s);m.elements[14]+=1.6*cos(t*.23);
        m.multiply(turn.makeRotationY(.4*sin(t*.23)));m.multiply(turn.makeRotationX(.1*sin(t*.7)));
      });
      move(craft('Sky Mother',2,15,-9,1),(m,t,p,s=0)=>{
        const k=.42+.58*s;
        m.elements[12]+=(1-s)*15+3*sin(t*.13);m.elements[13]+=(1-s)*4+.9*sin(t*.31);m.elements[14]-=(1-s)*24;
        m.multiply(turn.makeRotationY(.22+.12*sin(t*.13)));m.multiply(turn.makeRotationZ(.05*sin(t*.31)));m.scale(new Vector3(k,k,k));
      });
      craft('Davit',7.4,.12,-2.2);solid(7.4,-2.2,.8,.8,8);
      move(craft('Cradle',4,9.3,-.8,1),(m,t)=>{m.multiply(turn.makeRotationZ(.05*sin(t*.6)));m.multiply(turn.makeRotationX(.03*sin(t*.8)));});
      for(const [x,z] of [[-10,2.4],[10,2.4],[-3.8,.4]]){craft('Resonators',x,.12,z,.95);solid(x,z,3.7,.7,3.6);}
      for(let j=0;j<9;j++)float(part('orb','pane',0xf3e9ff,-18+j*4.6,.4+.3*(j%2),-9-1.2*(j%3),4.2,1.1,2.6),.25,.25,j);
      show(sphere(4,.5,1.6,.42,.4,.42,0xdfe6ff),shared);show(glow(4,1.2,1.6,.2,0x9fd0ff),shared);
      show(sphere(-4.4,.4,-4,.42,.4,.42,0xdfe6ff),kept);
      break;
    }
    case 22:{ // Two rows of awnings and one false street. Follow the shadow of the pot, not its reflection.
      for(const [x,z,a] of [[-10.6,-4,.1],[-2.2,-6,-.06],[7.6,-5,.12]]){
        craft('House Wagon',x,.12,z,1,a);solid(x,z,5.8,3.4,4.4,a);
        for(const s of sides){
          when(craft('Awning',x+s*.2,4.75,z+1.4,.86,PI),(m,t)=>{m.scale(new Vector3(1,1,.14+.86*t));});
          cylinder(x+s*2.7,1.75,z+6.4,.07,3.5,oak,'wood');solid(x+s*2.7,z+6.4,.2,.2,3);
        }
      }
      craft('Camel',3.2,.1,.4,1,-.5);solid(3.2,.4,2.8,1.2,2.6,-.5);
      craft('Camel',-6.3,.1,-.2,.95,2.7);solid(-6.3,-.2,2.8,1.2,2.6,2.7);
      craft('Camel',15.6,.1,-4.2,1.05,.7);solid(15.6,-4.2,2.8,1.4,2.6,.7);
      craft('Folding Mirror',12.4,.12,1.4,1.05,-.45);solid(12.4,1.4,3.8,1,4,-.45);
      craft('Folding Mirror',-15.4,.12,1.8,1.05,.6);solid(-15.4,1.8,3.8,1,4,.6);
      barrel(.4,2.6,1.1);craft('Teapot',.4,1.55,2.6,.5,.5);
      shade(2.2,3.5,3.4,1.2,.14);
      for(const s of sides)for(let k=0;k<3;k++)barrel(s*(17+k%2),-1+k*1.5,.95);
      for(let j=0;j<12;j++){show(craft('Lattice',-12.6+j*2.1,3.5,1.7,.42));show(glow(-12.6+j*2.1,3.72,1.7,.14));}
      break;
    }
    case 23:{
      for(let i=0;i<19;i++){
        const x=sin(i*2.4)*(5+9*(i/19)),z=cos(i*2.4)*6;
        const h=1.6+11*(i%7)/6,r=h*.34;
        when(craft(i%3?'Toadstool':w.has('Amber Cap')?'Amber Cap':'Toadstool Russet',x,.1,z,h/6.2,i*1.7),(m,t)=>{m.scale(new Vector3(.9+.1*t,1,.9+.1*t));});
        solid(x+.22,z,r*.51,r*.51,h);
        for(let k=0;k<3;k++){
          const a=(k+i*.3)*tau/3;
          craft('Wildflowers',x+1.9*cos(a),.12,z+1.9*sin(a),.77,a,0x94c89a,true);
        }
        for(let j=0;j<16;j++){
          const a=j*PI/8;
          move(sphere(x+r*cos(a),h*.62,z+r*sin(a),.044,.046,.044,i%3?light:0xffbf5a,'lamp'),(m,t,p,s=0)=>{m.elements[13]+=.74*sin(t*.83+j);const k=.25+1.15*s;m.scale(new Vector3(k,k,k));});
        }
      }
      // The extra mushroom is an animal. It crosses between the patches, and after the choice it has a bridge to do it on.
      move(craft('Walker',-3,.42,3.4,.9,.3),(m,t)=>{const a=t*.16;m.elements[12]+=4.2*sin(a);m.elements[14]+=1.1*sin(a*2);m.multiply(turn.makeRotationY(cos(a)>0?0:PI));m.multiply(turn.makeRotationY(.12*sin(t*3)));});
      show(craft('Rope Crossing',0,2.1,-1.4,1.05,.12));
      for(const [x,z] of [[-6,2],[5.4,1],[0,-4.4]])show(craft('Network',x,.12,z,1.15,x),t=>.35+.65*t);
      break;
    }
    case 24:{ // Pools that fill from lip to lip. The last tap runs, and the porters have the water to themselves.
      craft('Travertine',0,.1,-.4,1.02);craft('Travertine',-13.2,.08,-1.4,.6,.5);craft('Travertine',13.4,.08,-1.6,.6,-.4);
      solid(0,-.2,15.4,11.2,6);
      for(const s of sides)solid(s*13.3,-1.5,9,6.8,4);
      craft('Bath Pavilion',-13.6,2.4,-4.8,.86);cylinder(-13.6,1.2,-4.8,2.4,2.4,cream,'stone');
      craft('Lotus Arch',9.4,.12,-6,1.15);solid(9.4,-6,4.2,.8,6);
      for(const x of [-5,1.4,6.4]){craft('Tap',x,.5,5.3,.9);show(line([x,1.75,5.95],[x,.35,6.05],.07,0xb9ecf0,'water'));}
      solid(.8,5.4,13,1,1.4);box('stone',cream,.8,.32,5.4,13,.5,.9);
      for(let j=0;j<18;j++)show(glow(-6+((j*5.3)%12),.9+((j*1.7)%4),4.6-((j*2.9)%7),.09,0xffd08a),t=>later(t));
      if(w.soft)for(let j=0;j<14;j++)move(part('aureole','halo',0x8fa6a8,-7+j*1.1,2.2+(j%4)*.8,1.6-(j%5),3.4),(m,t,p,s=0)=>{const u=(t*.07+j*.21)%1;m.elements[13]+=2.6*u;m.scale(new Vector3().setScalar(Math.max(1e-4,(.5+u)*Math.sin(u*PI)*(.4+.6*s))));});
      for(const s of sides){craft('Chair',s*9,.13,4.4,1,-s*2.4);solid(s*9,4.4,.8,.8,1.4);for(let k=0;k<3;k++)craft('Wildflowers',s*(10.4+k*.7),.14,3.6,.9,k);}
      break;
    }
    case 26:{
      for(const s of sides)for(const [x,z,k] of [[8.6,-1.4,1],[14.6,-2.6,1.16]]){craft('Lotus Column',s*x,.12,z,k);solid(s*x,z,2*k,2*k,8);line([s*x,8*k,z],[0,13.6,0],.04,metal);}
      for(let j=-3;j<=3;j++){
        box('lamp',light,j*4,3,-4,3.86,6,.2);
        box('wood',cream,j*4-2,3,-4,.19,6.3,.37);
        for(let k=0;k<5;k++)box('wood',cream,j*4,k*1.44+.11,-3.81,4,.043,.08);
      }
      solid(0,-4,29,.34,6);
      craft('Fox',-7.3,2.61,-3.53,1.32,PI);
      show(craft('Fox',7.3,2.61,-3.53,1.32));
      line([-12,6.44,1],[12,6.44,1],.065,metal);
      for(const s of sides)line([s*12,6.44,1],[s*12,5.8,-4],.093,metal);
      cylinder(0,4,0,.26,8,gold); solid(0,0,.62,.62,8);
      // Folded on its mast by day, opened for the play.
      const open=(m,t)=>about(m,0,9,0,.4+.6*t);
      when(sphere(0,9,0,4.3,4.38,4.3,0xffb23c,'lamp'),open);
      for(let j=0;j<26;j++)when(ring(0,9,0,4.36,metal,0,PI*j/26),open);
      for(let j=-7;j<=7;j++)lamp(j*1.71,5.4,1,1.1);
      break;
    }
    case 27:{
      pond(0,0,29,13,0x24344c);
      cylinder(0,.704,0,5.8,.055,0x030307,'lamp');
      const ripple=(r,c,f)=>part('ring',f,c,0,.7,0,r,r,.9,0,PI/2);
      part('drum','water',0x1c2a40,0,.69,0,8.6,.02,6.3);
      ripple(5.82,0x6f93b4,'lamp').scale(new Vector3(1,1,.16));
      for(let i=1;i<3;i++)ripple(5.82+i*.24,0x314a66,'lamp').scale(new Vector3(1,1,.06));
      for(let j=-1;j<=1;j++){cylinder(j*5,1.14,7.29,.32,2.1,stone);lamp(j*5,2.19,7.29);solid(j*5,7.29,.71,.71);}
      craft('Listening House',-16,.1,-2.6,1.1);solid(-15.4,-2.6,8.6,6.6,9);
      tower(16,-1,10,1.49,night);
      craft('Lost Ferry',9.6,.5,3.2,1,.5);
      // The sky has a figure in it that the water lacks. The shore gives back its points without a name to any of them.
      const figure=[[-6,17],[-4.2,19.4],[-1.6,18.6],[.6,20.8],[2.8,18.2],[5.4,19.6],[6.8,16.8]];
      figure.forEach(([x,y],i)=>{
        glow(x,y,-9,.13,0xdfeaff);
        if(i)line([...figure[i-1],-9],[x,y,-9],.012,0x8fa8c8,'lamp');
        show(glow(x*1.35,.8,5.6-.5*Math.abs(x)*.2,.12,0xffd9a0));
        show(glow(-12.6+i*.5,5.2-i*.62,1.8+i*.62,.13,0xffc27a),t=>later(t));
      });
      break;
    }
    case 28:{
      for(let j=-2;j<=2;j++){
        const x=j*6;
        archway(x,-4,3);
        for(const s of sides){
          const y=s===1?0:22;
          box('wall',stone,x,y+s*3.5,-6.36,5.81,7,2.5);
          part('taper','roof',metal,x,y+s*8,-6.36,4,3,3.37,0,s===1?0:PI);
          for(let k=-1;k<=1;k++)if(!(s===1&&j===1&&k===0))box('lamp',light,x+k*1.62,y+s*4.2,-5,.82,2.03,.12);
        }
      }
      solid(0,-6,30,3,7);
      for(const s of sides){craft('Carved Door',s*18.4,.12,3.4,1,-s*PI/2);solid(s*18.4,3.4,1.2,3,8);}
      // Three balconies hang from the other street. Turn them until one rail is beside your hand.
      for(let j=-1;j<=1;j++){
        const y=j?11.8+j*.5:11.2;
        when(craft('Hung Balcony',j*6+(j?0:1.4),y,-1.4,.9),(m,t)=>{m.elements[13]-=j?0:4.4*t;m.multiply(turn.makeRotationY((j+1.6)*(1-t)));});
        when(line([j*6+(j?0:1.4),y+4.4,-1.4],[j*6+(j?0:1.4),21,-1.4],.05,gold),(m,t)=>{if(!j)m.elements[13]-=2*t;});
      }
      show(box('lamp',0xffc27a,6,4.2,-4.96,.82,1.2,.1));
      for(let j=-2;j<=2;j++){
        for(const s of sides){
          const x=6*j+s*2.47;
          box('wood',oak,x,18.6,-4.97,.22,7.12,.31);
          lamp(x,14.67,-4.96,.72);
        }
        box('metal',metal,6*j,15.12,-5.79,6.08,.36,3.29);
        craft('Filigree',6*j,16.09,-4.86,1.37);
        line([6*j,7,-5],[6*j,12.15,-5],.029,gold);
      }
      for(const s of sides)for(let j=0;j<2;j++){
        box('wall',stone,s*14,19,18+j*16,10,8,10);
        part('taper','roof',metal,s*14,13,18+j*16,7.4,4,7.4,.78,PI);
      }
      break;
    }
    case 30:{ // The velvet stag will not bow. Something in its antlers was pulling back.
      craft('Proscenium',0,.12,-5);
      box('cloth',0x2a1534,0,6.6,-6.8,23,13,.2);
      solid(0,-6.8,24,.55,12);
      for(const s of sides){solid(s*9.6,-5,6.4,.8,12);solid(s*13.4,-3.6,4,3.4,9);}
      cylinder(0,.54,0,6,.83,metal);cylinder(0,.98,0,5.8,.06,0x5a1a28,'wood');
      solid(0,0,11.42,10,.98);
      show(craft('Stag Down',-.6,1,-.3,1,-.18),t=>t<.5?1:0);
      show(craft('Stag Up',-.6,1,-.3,1,-.18),t=>t<.5?0:1);
      for(let i=-2;i<=2;i++){
        const z=i*.35-.3;
        when(line([i*1.5-.4,5,z],[i*2.11,15,z],.028,gold),(m,t)=>{m.elements[13]-=(1-t)*1.6;});
        box('wood',oak,i*2.11,15,z,1.1,.12,.12,.5*i);
      }
      for(let i=-5;i<=5;i++)lamp(i*1.02,.98,4.6-.09*i*i,.36);
      // Whoever has the bell opens the next night: the fawn in a duet, or the herd come to see it.
      show(craft('Stag',3.9,1,1.9,.62,2.6,0xc98a5a),kept);
      for(const [x,z] of [[-8,1.6],[-10.6,.2],[8.6,1]])show(craft('Stag',x,.12,z,.78,x<0?-.2:2.8),shared);
      for(let j=0;j<26;j++)show(box('cloth',0xc23a5a,sin(j*2.4)*5,1.4+(j%9)*.7,cos(j*1.7)*3,.13,.02,.1,j,j));
      break;
    }
    case 32:{ // Four hoops, 11 m apart: bare, and then each in its own season.
      ['Spring','Summer','Autumn','Winter'].forEach((season,i)=>{
        const z=37-i*11;
        for(const s of sides){craft('Pillar',s*4,.12,z,1.33,0,stone);solid(s*4,z,1.2,1.2);solid(s*5.4,z-.5,.8,.8);}
        craft('Season Hoop',0,.12,z);
        show(craft(season,0,.12,z),t=>later(t,i*.18));
        for(let j=0;j<12;j++)show(box('cloth',[0xf2b6cc,0x7aa552,0xd9772c,0xeef4fa][i],sin(j*2.7+i)*3.4,.15,z+cos(j*1.9)*3.6,.12,.012,.09,j),t=>later(t,i*.18));
      });
      for(let x=-14;x<=14;x+=4)archway(x,-4,2);
      craft('Season Cam',0,.12,-6.4);solid(0,-6.4,16,2,2.4);
      move(craft('Wheel',9.4,2.2,-6.4,1.7,PI/2),(m,t)=>m.multiply(turn.makeRotationZ(t*.16)));
      break;
    }
    default: throw new Error('Missing landmark '+n);
  }
}
