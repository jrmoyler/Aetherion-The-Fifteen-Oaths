import {Matrix4} from 'three';

const sqrt=Math.sqrt, oak=0xc28753, gold=0xe4b462, cream=0xffedbd, night=0x242432, rust=0xa24829, sea=0x458f98;
const {PI,sin,cos}=Math, tau=2*PI;
const turn=new Matrix4();
export function monument(w,n,{stone,silk,metal,light,lamp,tree}){
  const {bay,part,box,line,craft,solid,shade,move}=w;
  bay(0,-52);
  const cylinder=(x,y,z,r,h,c,f='metal')=>part('bar',f,c,x,y,z,r,h,r);
  const spire=(x,y,z,r,h,c)=>part('taper','patina',c,x,y,z,r,h,r);
  const ring=(x,y,z,r,c,tilt=0,yaw=0,f='patina')=>part('ring',f,c,x,y,z,r,r,r*.6,yaw,tilt);
  const sphere=(x,y,z,a,b,c,t,f='patina')=>part('globe',f,t,x,y,z,a,b,c);
  const spin=(obj,speed)=>move(obj,(m,t,p)=>m.multiply(turn.makeRotationY(t*speed*(p?1.25:1))));
  const float=(obj,amt,rate=1,phase=0)=>move(obj,(m,t)=>{m.elements[13]+=amt*sin(t*rate+phase);});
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
    cylinder(x,.12+.65*size,z,.46*size,1.3*size,cream,'wood');
    for(const y of [.23,.72,1.14])cylinder(x,.12+size*y,z,.5*size,.08,metal);
    solid(x,z,size,size,1.4*size);
  }
  const sides=[-1,1];
  switch(n){
    case 1: { // Drowned steeple and the orchard quay
      pond(0,0,22,11);
      tower(-2,-1,13,2.5);
      cylinder(-2,9,-1,2.61,3.4,stone,'wall');
      for(let j=0;j<12;j++){
        const a=j*PI/6;
        box('metal',night,-2+1.17*sin(a),9+1.17*cos(a),1.69,.09,.3,.11,0,0,-a);
      }
      ring(-2,9,1.73,1.44,gold);
      for(const y of [.8,1.12,1.44])cylinder(-2,y,-1,2.56,.18,0x406055,'wall');
      for(let j=0;j<6;j++)craft('Ivy',-2+2.35*sin(j),7.68,-1+2.35*cos(j),1.3,j,0xffffff,true);
      line([-2,9,1.79],[-1.28,9.86,1.79],.065,night);
      for(const s of sides)for(let i=0;i<3;i++)treeAt(13*s,6-5*i,1.4-i*.16);
      float(craft('Dhow',5,.55,2,1.15,.31),.087);
      for(let i=0;i<5;i++)span(-13+i*6,-7,6,3);
      break;
    }
    case 2: {
      pond(0,0,4,12,0xa1e8fc);
      for(const s of sides)for(let i=0;i<4;i++){
        const x=s*(4.5+i*4.18),h=8+2*i;
        cylinder(x,h*.5,-1,1.85,h,rust,'wall');
        for(let j=0;j<5;j++)cylinder(x,h*j/5+.38,-1,2,.42,night);
        cylinder(x,h,-1,1.75,.23,0xff632b,'lamp');
        for(let j=0;j<4;j++)box('metal',metal,x,.61+j*.93,1.07,3.15,.82,.83);
        for(let j=0;j<8;j++)sphere(x+1.3*sin(j),.36,2.2+(j%2),.68,.39,.75,0xc8ecff);
        for(const y of [1.02,2.04,3.06]){
          box('lamp',0xff672b,x,y,1.53,2.64,.13,.12);
          box('metal',metal,x,y-.29,1.63,1.15,.11,.16);
        }
        for(const sign of sides){
          cylinder(x+sign*1.49,h*.49,.73,.123,h,gold);
          line([x+sign*1.49,h,.73],[x+sign*1.49,h,-1],.13,gold);
        }
        for(let j=0;j<5;j++)box('lamp',0xff762c,x+(j-2)*.39,h-.77,.84,.11,.69,.09);
        solid(x,0,3.95,5.2,h);
      }
      break;
    }
    case 3: {
      for(const s of sides){
        for(const k of [-1,1]){
          const x=s*12;
          line([x-2*k,.1,0],[x,12,0],.34,0xffffff,'wood');
          solid(x-2*k,0,.86,.86);
          lamp(x,12,0,1.2);
        }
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
      for(let i=-2;i<=2;i++){
        const x=i*4.8,y=10+.11*i*i;
        part('Sail','enamel',gold,x,y,1.825,4.8,7,7.3);
        for(const side of sides)for(const end of sides){
          const u=x+side*2.4;
          line([u,13,end*3.5],[u,y+(side>0?1.33:0),end*1.825],.043,gold);
        }
      }
      break;
    }
    case 4: case 17: case 25: {
      const heart=n===25;
      pond(0,0,24,12,heart?0x553642:sea);
      if(n===4)for(const x of [-9,-3,3,9]){
        box('stone',stone,x,.83,2,4.3,.58,4.4);
        for(let j=0;j<9;j++)craft('Wildflowers',x+j%3-1,1.12,1+Math.floor(j/3),1.23,j);
      }
      for(const x of heart?[-3.1,3.1]:[0]){
        const r=heart?4.2:7;
        part('dome','pane',heart?0xcf172c:0x76e3dd,x,.72,0,r,11,5.19);
        for(let j=0;j<12;j++)part('ring','patina',metal,x,.72,0,r,11,1.8,PI*j/12);
        for(let j=0;j<4;j++)ring(x,.77+j*2.35,0,r*sqrt(1-(j*.214)**2),gold,PI/2);
        spire(x,12.53,0,.35,2.4,gold);
      }
      if(n===17){
        for(let j=0;j<72;j++){
          const pt=k=>[.29*Math.exp(k*.041)*cos(k*.22),5.2+.29*Math.exp(k*.041)*sin(k*.22),5];
          line(pt(j),pt(j+1),.1+j*.005,cream);
        }
        move(craft('Whale',0,15,0,2),(m,t)=>{m.elements[12]=13*sin(t*.19);m.elements[13]+=sin(t*.37);m.multiply(turn.makeRotationY(.19*t));});
      }
      if(heart)for(const s of sides)tower(s*10,-3,14,1.87);
      break;
    }
    case 5: {
      for(let j=-4;j<=4;j++) span(j*4,-4,4,2);
      for(const s of sides)for(let i=0;i<4;i++){
        const x=(4.5+i*3.4)*s;
        craft('Supper',x,.12,2);
        for(const z of [1,3]) craft('Chair',x,.13,z,1,z===1?0:PI);
        solid(x,2,2.65,2.72,1.5);
        lamp(x,1.1,2,.49);
      }
      craft('Chair',0,.12,0,1.88);
      solid(0,0,1.39,1.32,2.5);
      for(const s of sides)treeAt(15*s,-6,2);
      break;
    }
    case 6: case 19: {
      for(let i=0;i<6;i++){
        const r=(n===6?7.8:11)-i*1.28;
        cylinder(0,.17+i*.53,0,r,.56,stone,'wall');
        cylinder(0,.47+i*.53,0,r+.07,.07,gold);
      }
      solid(0,0,n===6?14:19,n===6?14:19,3.55);
      for(let i=0;i<(n===6?12:3);i++){
        const a=i*tau/(n===6?12:3);
        const m=ring(0,10,0,7.5, i%3===1?gold:metal,.24+i*.21,a);
        spin(m,.063+i*.011);
        if(n===19) {
          const x=8*sin(a),z=8*cos(a);
          cylinder(x,3,z,.16,6,gold);
          sphere(x,6,z,1.87,1.87,.31,0xe7bf82,'metal');
        }
      }
      float(sphere(0,10,0,1.86,1.86,1.86,light,'lamp'),.6);
      break;
    }
    case 7: {
      pond(0,0,24,11);
      tower(12,-3,9,2.4);
      for(const h of [11,12.34])line([12,8,-2.6],[12,h,0],.31,metal);
      line([12,8,-1.5],[7,11,0],.21,gold);
      for(let j=0;j<6;j++)barrel(14+j%2,Math.floor(j/2)*1.36,1.16);
      for(let j=0;j<3;j++)float(craft('Dhow',j*7-7,.55,1,1,-.4),.11,1,j);
      for(let i=0;i<12;i++){
        line([11-i,11,0],[10-i,12.34,0],.1,gold);
        line([10-i,12.34,0],[10-i,11,0],.095,gold);
      }
      for(const y of [11,12.34])line([12,y,0],[-2,y,0],.15,metal);
      for(const s of sides)line([-1+s*.78,11,0],[-1+s*.78,7,0],.05,night);
      box('wood',cream,-1,6.28,0,2,1.6,1.96);
      for(let i=0;i<5;i++)barrel(-14+i%2,1+i);
      break;
    }
    case 8: case 29: {
      for(let i=-3;i<=3;i++)span(i*5,-4,6,2.5);
      for(const r of [4.75,5,5.16])ring(0,9,1,r,gold);
      for(let i=0;i<12;i++){
        const a=i*PI/6;
        box('metal',gold,4.34*sin(a),9+4.34*cos(a),1,.19,.57,.26,0,0,-a);
      }
      for(const s of sides){
        line([3.31*s,6,-4],[3.31*s,6,1],.23,metal);
        line([3.31*s,6,-4],[0,9,1],.23,metal);
      }
      move(craft('Wheel',0,9,1,3.79),(m,t)=>m.multiply(turn.makeRotationZ(-t*.19)));
      for(const z of [0,2])box('metal',metal,0,.23,z,40,.17,.2);
      for(let i=-19;i<=19;i++)box('wood',oak,i,.17,1,.52,.09,4);
      if(n===29){
        move(craft('Locomotive',0,.32,1,1.22),(m,t)=>{m.elements[12]+=11.8*sin(t*.16);});
        for(let x=-18;x<=18;x+=3){cylinder(x,.7,3.35,.105,1.18,gold);lamp(x,1.29,3.35,.5);}
        solid(0,3.35,36.5,.3,1.43);
        solid(0,-1.4,36.5,.3,1.43);
        for(const s of sides){
          solid(18.11*s,1,.27,4.94,1.43);
          box('metal',metal,18.11*s,.76,1,.27,1.28,4.94);
        }
        for(const z of [-1.4,3.35])for(const y of [.56,1.12])box('metal',metal,0,y,z,36.5,.1,.1);
      }else for(const s of sides) {
        for(const x of [6,14]){
          box('wood',stone,x*s,1,1,4.1,1.12,2.44);
          for(const j of sides)craft('Wheel',s*x+j*1.37,.89,2.3,.79);
          solid(x*s,1,4.31,2.89,1.75);
        }
      }
      break;
    }
    case 9: {
      bay(0,-48);
      // Nine open gallery levels and a suspended counterweight over the induction well.
      for(let i=-8;i<=8;i++){
        const a=i*.249;
        box('metal',0x28394c,13.86*sin(a),23,-13.86*cos(a),3.66,46,.49,-a);
        for(let j=0;j<9;j++){
          box('vellum',i%3?light:gold,13.54*sin(a),3.78+5.4*j,-13.54*cos(a),2.74,2,.14,-a);
          box('metal',0x3e4e62,13.39*sin(a),3.78+5.4*j,-13.39*cos(a),.17,2.1,.25,-a);
        }
      }
      for(let k=0;k<9;k++){
        const y=1.2+5.4*k;
        for(let i=-8;i<=8;i++){
          const a=i*.249;
          box('metal',metal,12*sin(a),y,-12*cos(a),3.69,.64,3.18,-a);
          box('lamp',i%3?light:gold,10.43*sin(a),y+.37,-10.43*cos(a),2.61,.09,.095,-a);
          cylinder(12*sin(a),y+2.7,-12*cos(a),.22,5.4,metal);
          if(k===0)solid(12*sin(a),-12*cos(a),3.6,3.24,5.5,-a);
        }
      }
      for(const s of sides) {
        const m=spire(0,21+s*8.5,0,4.26,17,night);
        if(s===-1)m.multiply(turn.makeRotationZ(PI));
        spin(m,.17);
      }
      for(const y of [14,21,28])ring(0,y,0,6,light,PI/2,0,'lamp');
      pond(0,0,12,10,0x183b5e);
      for(let i=0;i<32;i++){const a=tau*i/32;cylinder(4.4*sin(a),1.12,4.4*cos(a),.078,1,gold);}
      break;
    }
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
      float(craft('Votive',0,9.73,-1.32),.61);
      solid(0,-6,25,.63,20);
      craft('Chair',0,.12,0,3.15);solid(0,0,2.62,2.24,4);
      for(const s of sides){
        cylinder(s*1.16,2.36,-.69,.15,4.48,gold);
        spire(s*1.16,4.93,-.69,.28,1.24,night);
        box('metal',gold,s*1.16,1.92,.12,.24,.15,1.61);
        lamp(s*1.16,1.98,.92,.66);
      }
      craft('Filigree',0,3.59,-.46,1.18);
      shade(0,0,5.3,4.79);
      for(let i=1;i<34;i++){
        const pt=j=>[5.7*cos(j*tau/36),10+5.7*sin(j*tau/36),-3.5];
        if(i!==18)line(pt(i),pt(i+1),.15,gold);
      }
      for(const s of sides) {
        const eye=sphere(s*.89,9.38,.12,.79,.16,.17,0xff491d,'lamp');
        eye.multiply(turn.makeRotationZ(.31*s));
        float(eye,.61);
      }
      break;
    }
    case 11:{
      sphere(0,2,0,7,2.95,4.6,stone,'wall'); solid(0,0,13,9,5);
      for(let j=0;j<5;j++){
        let a=[(j-2)*2.4,3,-1];
        for(let i=0;i<3;i++){
          const b=[a[0]+(j-2)*1.51,a[1]+(j===0?1.6:4.65)-i*.59,a[2]+i*.86];
          line(a,b,1.18-i*.22,stone,'wall');
          const axis=b.map((v,k)=>v-a[k]);
          for(const fraction of [.13,.81]){
            const p=a.map((v,k)=>v+fraction*axis[k]);
            line(p,p.map((v,k)=>v+.049*axis[k]),1.28-i*.216,metal,'metal');
          }
          sphere(...b,1.21-i*.2,1.23-i*.19,1.19-i*.22,stone,'wall');
          a=b;
        }
        lamp(...a);
      }
      for(let k=0;k<7;k++){
        const x=(k-3)*1.5,z=3.76-.047*x*x;
        box('metal',metal,x,1.68,z,1.39,2.67,1);
        for(let j=0;j<4;j++)box('lamp',light,x,.84+j*.41,z+.52,.96,.104,.067);
        craft('Wheel',x,3.14,z,.59);
      }
      for(const s of sides)for(let k=0;k<4;k++)barrel(s*(11+k),2,1.56);
      break;
    }
    case 12: case 18: case 31:{
      for(const s of sides)for(let j=0;j<5;j++)treeAt((7+2*j)*s,6-3*j,1.53+j*.19);
      for(let i=-1;i<2;i++){
        const x=i*5.2;
        craft(n===31?'Carrier':'Stag',x,.12,i*2,1.35,-.5);
        solid(x,i*2,4.8,1.7,2.8,-.5);shade(x,i*2,7,3);
        if(n===12){
          for(let k=0;k<18;k++)float(sphere(x+sin(k)*2.37,2+k*.34,i*2+cos(k*3),.057,.18,.055,0xff9a28,'lamp'),.68,1.5,k);
        }else if(n===18)for(let j=0;j<6;j++)
          sphere(x+.26*(j%2),.149,i*2+1+j*.79,.16,.021,.23,night);
      }
      if(n===18)for(const s of sides){
        const x=s*8.1;
        line([x,.14,1],[x*.83,7,0],.66,oak,'wood');
        for(let j=0;j<8;j++){
          const point=i=>[s*6.72*cos(i*PI/16),7+3.5*sin(i*PI/16),0];
          line(point(j),point(j+1),.51,oak,'wood');
          craft('Ivy',...point(j),1.42,0,0xffffff,true);
        }
        solid(x,1,1.47,1.49);
      }
      if(n===12)float(craft('Ray',0,11,0,1.33,-1.26,0xff7b37),1.11);
      break;
    }
    case 13: case 15:{
      pond(0,0,33,11,n===13?0xa5e2f0:0x73869d);
      for(let k=-2;k<=2;k++){
        float(craft('Dhow',k*6.45,.61,cos(k*2),1,.47,k%2?0xffd59b:0x9dcafa),.054,1,k);
        for(const j of sides)line([k*6.45+j*2,.78,-1],[k*6.45+j*2,.78,3],.089,metal);
      }
      if(n===15) for(let j=-3;j<3;j++)ring(j*6+3,5,-4,3.8,gold);
      else for(let j=-8;j<=8;j++)
        float(part('Sail','pane',j%2?0x68ffe3:0x7faaff,j*2.3,15+3*sin(j),-6,3,7,13,0,1.28,.1),1,.47,j*.6);
      break;
    }
    case 14:{
      for(const s of sides)tower(s*11,-4,9,2);
      for(let j=-2;j<3;j++){
        box('pane',0x91e5ff,j*4,6,-5,3.97,12,1);
        for(let k=0;k<4;k++)craft('Archive',j*4+k%2*2-1,.12+Math.floor(k/2)*2.41,-4,.83,0,0xffffff,true);
      }
      solid(0,-4,20,2.8,12);
      craft('Fossil',-1,1.18,1,1.8,.14);
      for(let j=-2;j<=2;j++){cylinder(j*2,1.64,1,.071,3.22,gold);lamp(j*2,1,2,.67);}
      solid(-1,1,14,3.59,5);
      break;
    }
    case 16:{
      float(sphere(0,12,0,13,4.76,5.67,cream,'stone'),.12,.6);
      for(let i=-6;i<=6;i++){
        const r=sqrt(1-(i/6.7)**2);
        float(part('ring','patina',gold,i*1.94,12,0,5.72*r,4.86*r,1.54,PI/2),.12,.6);
      }
      for(const s of sides){
        line([s*6,10,3],[s*4,4,1],.086,metal);
        line([s*6,10,-3],[s*4,4,-1],.086,metal);
        craft('Pillar',s*8,.12,0,1.7); solid(8*s,0,1.49,1.49);
      }
      box('wood',cream,0,3.34,0,9,1.45,3.1);
      for(let i=-4;i<=4;i++){
        box('metal',gold,i,3.63,1.59,.076,1.97,.11);
        line([i,4.6,1.59],[i,7.83,2.44],.021,night);
      }
      box('metal',gold,0,4.64,1.58,9,.092,.12);
      for(let j=-4;j<=4;j++)lamp(j,3,1.57,.92);
      break;
    }
    case 20: case 21:{
      for(let j=-3;j<=3;j++){
        const x=j*5,y=11+3*cos(j*1.7);
        if(n===20){
          const sail=part('Sail','enamel',j%2?silk:gold,x,y,0,3.8,5,4.54,.4,1.45,.79);
          move(sail,(m,t)=>m.multiply(turn.makeRotationY(.15*cos(t+j))));
          const reel=[-10,-10,-4,-4,4,10,10][j+3];
          line([x,y,0],[reel,1.4,3.52],.028,gold);
          line([x,y,0],[x,y-2,0],.061,metal);
          line([x-1.43,y+1.42,0],[x+1.43,y-1.42,0],.046,metal);
          for(let i=0;i<5;i++)line([x+sin(i),y-2-i,0],[x+sin(i+1),y-3-i,0],.096,silk);
        }else float(craft('Ray',x,y,j*1.34,.96,-.66),1.4,.71,j);
      }
      for(const x of [-10,-4,4,10]){
        box('wood',cream,x,1,3,1.42,2,.7);
        solid(x,3,1.54,1.28,2);
        move(craft('Wheel',x,1.4,3.52,.94),(m,t)=>m.multiply(turn.makeRotationZ(.42*t)));
      }
      break;
    }
    case 22:{
      for(let j=-2;j<=2;j++){
        const x=j*7;
        craft('Carrier',x,.12,0,1.34,-.2);
        solid(x,0,5.46,2,4);
        part('Sail','enamel',j%2?silk:cream,x,5.64,0,6.8,6,6.93,.1*j);
        for(const s of sides){
          cylinder(x+2.9*s,2.79,2.74,.09,5.58,oak,'wood');
          solid(x+2.9*s,2.74,.19,.19);
          barrel(x+2*s,2);
        }
      }
      break;
    }
    case 23:{
      for(let i=0;i<19;i++){
        const x=sin(i*2.4)*(5+9*(i/19)),z=cos(i*2.4)*6;
        const h=1.6+11*(i%7)/6,r=h*.34;
        line([x,.1,z],[x+.6,h,z],r*.21,cream);
        solid(x+.22,z,r*.51,r*.51,h);
        for(let k=0;k<5;k++){
          const a=k*tau/5;
          const anchor=[x+1.74*cos(a),.15,z+1.74*sin(a)];
          line([x+.1,.64,z],anchor,.087,0x71664a,'wood');
          line(anchor,[anchor[0]+.56*cos(a+.35),.16,anchor[2]+.89*sin(a+.35)],.021,light,'lamp');
          if(k%2)craft('Wildflowers',...anchor,.77,a,0x94c89a,true);
        }
        float(part('dome','patina',i%3?0x338e86:gold,x+.6,h,z,r,r*.53,r),.045,1,i);
        for(let j=0;j<16;j++){
          const a=j*PI/8;
          line([x+.6,h-.68,z],[x+.6+r*cos(a),h,z+r*sin(a)],.065,light,'lamp');
          float(sphere(x+r*cos(a),h*.62,z+r*sin(a),.044,.046,.044,light,'lamp'),.74,.83,j);
        }
      }
      break;
    }
    case 24:{
      for(let k=0;k<3;k++){
        const x=(k-1)*10;
        pond(x,0,8.92,11,0x71c9c5);
        for(let i=0;i<3;i++){
          box('stone',cream,x,1+i*.68,-2-i,8,1.4+i*1.37,1.32);
          box('water',0x91d9cc,x,1.76+i*1.37,-2-i,7.69,.15,1.33);
          for(let j=-2;j<=2;j++)box('pane',0xa7fffa,x+j*1.53,1.21+i*1.37,-1.31-i,1.46,1.32,.21);
        }
        archway(x,-5,4);
      }
      break;
    }
    case 26:{
      for(const s of sides)treeAt(s*10,0,2.1);
      for(let j=-3;j<=3;j++){
        box('lamp',light,j*4,3,-4,3.86,6,.2);
        box('wood',cream,j*4-2,3,-4,.19,6.3,.37);
        for(let k=0;k<5;k++)box('wood',cream,j*4,k*1.44+.11,-3.81,4,.043,.08);
      }
      solid(0,-4,29,.34,6);
      for(const s of sides)craft('Fox',s*7.3,2.61,-3.53,1.32,s===1?0:PI);
      line([-12,6.44,1],[12,6.44,1],.065,metal);
      for(const s of sides)line([s*12,6.44,1],[s*12,5.8,-4],.093,metal);
      cylinder(0,4,0,.26,8,gold); solid(0,0,.62,.62,8);
      sphere(0,9,0,4.3,4.38,4.3,0xffb23c,'lamp');
      for(let j=0;j<26;j++)ring(0,9,0,4.36,metal,0,PI*j/26);
      for(let j=-7;j<=7;j++)lamp(j*1.71,5.4,1,1.1);
      break;
    }
    case 27:{
      pond(0,0,29,13,0x24344c);
      cylinder(0,.704,0,5.8,.055,0x030307,'lamp');
      for(let i=0;i<3;i++)float(ring(0,.79+i*.1,0,5.72+i*.18,light,PI/2,0,'lamp'),.047,1,i);
      for(let j=-1;j<=1;j++){cylinder(j*5,1.14,7.29,.32,2.1,stone);lamp(j*5,2.19,7.29);solid(j*5,7.29,.71,.71);}
      for(const s of sides)tower(s*16,-1,10,1.49,night);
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
    case 30:{
      for(let i=-3;i<=3;i++){
        span(i*4,-3,4,2);
        box('cloth',silk,i*4,6,-4,4.1,12,.28);
      }
      solid(0,-4,28,.55,12);
      cylinder(0,.54,0,6,.83,metal);
      solid(0,0,11.42,10,.98);
      ring(0,7,-2.45,6,gold);
      float(craft('Stag',0,1.38,0,2.2,-.32),.27);
      for(let i=-2;i<=2;i++){
        const z=i*.35;
        line([i*1.39,4.43,z],[i*2.11,14,z],.031,gold);
        lamp(i*2.11,13.3,z,.87);
      }
      break;
    }
    case 32:{
      for(let i=0;i<4;i++){
        const z=37-i*11;
        span(0,z,5.32,4);
        for(const s of sides){
          craft(i===2?'Maple':'Orchard',s*6.71,.12,z,1.24,i,[0xffbed5,0x89cb76,0xffb267,0xc3dffc][i]);
          solid(s*6.71,z,1.2,1.2);
        }
      }
      for(let x=-14;x<=14;x+=4)archway(x,-4,2);
      break;
    }
    default: throw new Error('Missing landmark '+n);
  }
}
