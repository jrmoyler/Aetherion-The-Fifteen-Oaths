import { Matrix4 } from 'three';
import { arcade,sideBays } from './wardCanopy.js';
import { tradeAt } from '../../../shared/ward-plan.js';
import { courtKit, masonry } from './wardKit.js';
import { clueAt } from '../../../shared/district-clues.js';
import { monument } from './wardMonuments.js';

// Limewash, textile, architectural metal, light and foliage.
const palettes=[
  [0xffe5af,0x885133,0xc49356,0xffd278,'Orchard'],
  [0xc1d6e7,0x934334,0x4d586c,0xffac60,'Maple'],
  [0xe6b47b,0xc97739,0x955c33,0xffefb3,'Orchard'],
  [0xeff3d2,0x458883,0xcc974a,0xffeb95,'Orchard'],
  [0xacc9da,0x345885,0x7597aa,0x9dffff,'Orchard'],
  [0x674755,0x943142,0xc29164,0xff8649,'Maple'],
  [0xf3d8b9,0xa74034,0xb78447,0xffc068,'Maple'],
  [0xc6dadd,0x507467,0x709a8d,0x94ffea,'Orchard']
];
const styles=[0,1,2,3,6,2,0,0,4,5,2,6,1,4,2,3,7,0,3,6,4,2,7,3,5,6,4,0,1,5,0,3];
const turning=new Matrix4();
const cream=0xffedbd,gild=0xd7a358,oak=0xb27a49,soot=0x463935;
const entries=['Desk','Bench','Supper','Apothecary'];
export function roomType(n,i){return entries[tradeAt(n,i)];}

export function buildWard(kit,ward,collision,court=null){
  const work=masonry(court?courtKit(kit,court):kit,ward,collision);
  const {box,bay,solid,craft,line,part,shade}=work;
  const {n}=ward.site;
  const style=styles[n-1];
  const [stone,silk,metal,light,tree]=palettes[style];
  const vault=[4,5,7].includes(style);
  const eastern=[12,20,26,32].includes(n);
  const snowy=[2,13,14].includes(n);
  const busy=[5,6,7,8,20,22,28,30,32].includes(n);
  function lamp(x,y,z,scale=1){
    craft('Lattice',x,y,z,scale);
    if(kit.geo.aureole)part('aureole','halo',light,x,y+.53*scale,z,2.64*scale);
    part('globe','lamp',light,x,y+.53*scale,z,.33*scale,.43*scale,.33*scale);
  }
  function post(x,z,h){
    box('wood',oak,x,h*.5,z,.28,h,.28);
    for(const y of [.36,h-.34]) box('patina',metal,x,y,z,.36,.17,.36);
  }
  function gable(y,rise,width,depth){
    const a=Math.atan2(rise,width);
    for(const s of [-1,1]){
      const len=Math.hypot(width,rise);
      box('roof',snowy?0xe4e8f4:style===2?0xb25535:0x737485,s*width/2,y+rise/2,0,len,.27,depth,0,0,-s*a);
      for(const side of [-1,1]){
        box('wood',oak,s*width/2,y+rise/2,side*depth/2,len,.32,.29,0,0,-s*a);
        if(eastern) line([s*width*.72,y+rise*.28,side*depth/2],[s*(width+.9),y+.67,side*(depth/2+.48)],.15,gild);
      }
      box('wood',oak,s*width,y-.13,0,.28,.34,depth+.42);
    }
    box('metal',metal,0,y+rise+.12,0,.51,.32,depth+.6);
  }
  function window(x,y,z,width,h){
    box('wood',soot,x,y,z,width+.24,h+.26,.17);
    box('vellum',light,x,y,z+.1,width,h,.05);
    for(let j=-2;j<=2;j++)box('wood',oak,x+j*width/5,y,z+.15,.065,h,.07);
    for(let j=-1;j<=1;j++)box('metal',metal,x,y+j*h*.32,z+.17,width,.055,.08);
    box('stone',stone,x,y-h/2-.14,z+.19,width+.48,.2,.45);
  }
  // Guild signs face both directions along the street. Use the same mark at
  // the counter, where it is legible from a third-person camera.
  function tradeSign(i){
    const mark=['Codex','Cog','Broth','Remedy'][tradeAt(n,i)];
    const side=i%2 ? 1 : -1;
    const x=side*2.45;
    line([x,3.72,4.4],[x,3.72,6.84],.065,metal);
    line([x,4.33,4.49],[x,3.72,5.33],.054,metal);
    for(const z of [5.69,6.38])line([x,3.72,z],[x,3.13,z],.027,gild);
    craft(mark,x,2.67,6.04,.92,Math.PI/2);
    craft(mark,0,.58,-.54,.48);
  }
  function elevation(h){
    for(const s of [-1,1]){
      const x=4.59*s;
      switch(style){
        case 0: // Orchard loggias and a vine-clad bower.
          if(s===1)for(let j=0;j<6;j++)box('wood',oak,0,5.57,4.85+.42*j,10,.14,.14);
          box('wood',oak,x,5.52,6.18,.23,.31,3.23);
          line([x,3.08,4.51],[x,5.53,7.39],.096,oak,'wood');
          for(let j=0;j<2;j++)craft('Ivy',s*(2.3+1.75*j),5.59,7.14,1.12,0,0xffffff,true);
          break;
        case 1: // Exposed district heating, side-mounted flywheels and snow guards.
          for(const y of [4.97,5.34]){
            line([s*.01,y,5.07],[s*4.91,y,5.07],.14,metal,'metal');
            for(let j=0;j<5;j++)box('metal',gild,s*(.23+j),y,5.07,.12,.33,.33);
          }
          craft('Wheel',s*3.45,5.19,5.31,.83);
          for(let j=0;j<15;j++)part('taper','water',0xc9e2ee,s*(.19+j*.32+.07*Math.sin(j*5.3)),h-.34-.24*Math.sin(j*2.1)**2,5.73,.055+.03*Math.sin(j*3.7)**2,.42+.62*Math.sin(j*2.1)**2,.06,0,Math.PI);
          break;
        case 2: // Inlaid running frieze and desert sun shades.
          for(let j=0;j<11;j++){
            const a=s*(.21+.425*j);
            box('cloth',silk,a,h-.88,4.59,.38,.82,.24);
            box('metal',gild,a,h-.94,4.79,.18,.18,.11,0,0,Math.PI/4);
          }
          line([x,4,4.48],[x,6.26,6.68],.1,gild);
          part('Sail','made cloth',s<0?cream:silk,s*2.4,6.44,5.62,2.5,3,4.8,Math.PI/2,0,.08);
          break;
        case 3: // Double ribbed conservatory bay above each window.
          for(let j=0;j<=5;j++){
            const a=j*Math.PI/10;
            line([s*2,4+1.65*Math.cos(a),4.62+1.67*Math.sin(a)],[s*4.73,4+1.65*Math.cos(a),4.62+1.67*Math.sin(a)],.044,gild);
          }
          part('dome','pane',0x81c5cc,3.38*s,4,4.58,1.49,1.71,1.74);
          line([x,2,4.49],[x,4,6.26],.12,gild);
          break;
        case 4: // Ceramic ribs, louvres and recessed signal strips.
          box('metal',0x364564,x,h/2,4.95,.88,h,.88);
          box('lamp',light,x,h/2,5.41,.08,h-.4,.063);
          for(let j=0;j<10;j++){
            box('metal',metal,x,h-.5-j*.44,5.38,1,.22,.42);
            box('metal',metal,s*2.37,h+.22*j,5.1,4.81,.11,.75+.06*j);
          }
          break;
        case 5: // Pierced copper finials and crimson lancets.
          part('taper','metal',metal,x,h+1.31,4.64,.87,4,.87);
          for(let j=0;j<4;j++)line([x,h+.46,4.68+j*.12],[s*.1,h+3.68-j*.46,4.68+j*.12],.091,metal);
          box('cloth',silk,x,3.57,5.01,.79,5.2,.12);
          craft('Filigree',x,2.24,5.14,.44);
          break;
        case 6: // Layered end rafters, noren and projecting screens.
          for(let j=0;j<9;j++)box('wood',oak,s*(.26+.53*j),h-.47,5.34,.13,.23,2.08,0,-.09);
          box('wood',silk,s*2.52,h-.57,6.25,5.16,.21,.21);
          for(let j=0;j<4;j++){
            const a=s*(.24+j*.48);
            box('cloth',silk,a,4.01,5.42,.46,1.13,.05);
            box('cloth',gild,a,3.59,5.46,.43,.061,.02);
          }
          break;
        case 7: // Shell balconies with suspended pearl drops.
          for(let j=0;j<9;j++){
            const a=s*(.26+j*.52),y=4.93+.43*Math.sin(j*.77);
            line([a,6.34,5.37],[a,y,5.37],.022,gild);
            part('globe','lamp',light,a,y,5.37,.117,.19,.117);
          }
          box('metal',metal,2.48*s,6.33,5.1,5.03,.2,1.97);
          craft('Ivy',x*.8,6.28,6.07,1.22,0,0x7ebfc8,true);
          break;
      }
    }
  }
  function hall([x,depth],i){
    const sign=Math.sign(x),type=roomType(n,i);
    const tower=(n+i)%3===0;
    const vines=[1,4,5,12,17,18,20,23,24,25,26,32].includes(n);
    bay(x,-depth,-sign*Math.PI/2);
    const H=tower?9.6:6.6;
    // Front and rear faces. Full-height central opening with two independent jambs.
    box('wall',stone,0,H/2,-4.35,10,H,.43);
    solid(0,-4.35,10,.43,H);
    for(const s of [-1,1]){
      box('wall',stone,s*4.84,H/2,0,.42,H,8.8);
      solid(s*4.84,0,.42,8.8,H);
      box('wall',stone,s*3.42,H/2,4.25,3.17,H,.41);
      solid(s*3.42,4.25,3.17,.41,H);
      for(const z of [-4,0,4.56])post(s*4.56,z,H+.1);
      for(const z of [-3.98,3.98])post(s*1.92,z,5.9);
      window(s*3.42,2.34,4.46,1.64,2.26);
      window(s*3.42,2.34,3.84,1.64,2.26);
      craft('Pillar',s*2,.12,4.92,1.02,0,stone);
      solid(s*2,4.92,.85,.86);
      craft('Voussoirs',0,4.12,s*3.72,1,s<0?Math.PI:0,stone);
      lamp(s*2.62,3.21,4.93,.84);
      craft('Filigree',s*3.39,4.33,4.62,1.01,0,0xffffff,true);
      if(vines){
        craft('Ivy',s*3.21,5.86,4.93,1.25,0,0xffffff,true);
        craft('Wildflowers',s*3.42,1.21,4.78,.84,0,0xffffff,true);
      }
      // More than one roofline is visible from the gate. A timber balcony
      // carries the upper windows and a pair of cantilevered lanterns.
      if(tower){
        box('wood',oak,s*2.54,6.45,5.05,5.12,.24,1.69);
        for(let k=0;k<10;k++)box('wood',oak,s*(.21+k*.52),6.97,5.82,.085,1,.085);
        box('metal',metal,s*2.53,7.51,5.82,5.1,.1,.14);
        line([s*4.55,5.02,4.51],[s*4.55,6.36,5.8],.12,oak,'wood');
      }
      // Hands and objects read against a darker wainscot.
      box('wood',soot,3.3*s,1.43,-4.02,2.64,2.64,.11);
      for(const z of [-2.58,2.58]){
        box('wood',oak,4.4*s,2.39,z,.14,4.82,.14);
        craft('Filigree',4.46*s,3.43,z,.84,-s*Math.PI/2,gild,true);
      }
      line([s*2.62,4.12,4.41],[s*2.62,4.08,4.93],.05,metal);
      box('wood',oak,s*4.47,2.5,0,.19,5,.24);
      for(const y of [.36,1.22,4.58])box('wood',oak,s*4.55,y,0,.23,.16,8.6);
      for(let j=0;j<3;j++)box('cloth',silk,s*4.55,2.94,-2.8+j*2.8,.09,2.88,1.96);
      for(let j=0;j<7;j++) box('wood',oak,s*4.46,.84,-3.6+j*1.2,.16,.88,.07);
      craft(type==='Supper'||type==='Apothecary'?'Pantry':'Archive',s*2.95,.13,-3.65,1,0,0xffffff,true);
      solid(s*2.95,-3.65,2.47,.78,2.8);
      shade(s*2.95,-3.62,3.5,1.7);
      craft('Chair',s*2.88,.13,-1,1,-s*1.3,0xffffff,true);
      solid(s*2.88,-1,.75,.75,1.36);
      shade(s*2.88,-1,1.6,1.6);
      if(tower) window(2.88*s,7.64,4.49,2.28,1.94);
    }
    box('wall',stone,0,(H+5.84)/2,4.24,3.71,H-5.84,.41);
    craft('Voussoirs',0,4.12,4.92,1,0,stone);
    box('wood',oak,0,6.34,0,10.36,.32,9.26);
    for(let i=-2;i<=2;i++) box('wood',oak,0,5.94,i*1.91,9.9,.48,.24);
    for(const y of [.31,5.89,H-.08])box('metal',metal,0,y,-4.48,10.42,.31,.46);
    box('wood',oak,0,H-.22,4.7,10.71,.5,.58);
    if(vault){
      part('dome',style===4?'metal':'roof',metal,0,H-.05,0,5.6,3.7,5.6);
      for(let j=0;j<10;j++)part('rib','patina',gild,0,H,0,5.62,3.78,1.15,Math.PI*j/10);
      part('taper','patina',gild,0,H+4.5,0,.26,2,.26);
      if(tower)box('wall',stone,0,H/2+3.1,0,9.6,H-6.2,8.48);
    }else{
      gable(H,tower?3.67:2.49,5.94,11.46);
      if(eastern)gable(H+1.7,2,3.51,8);
      if(!eastern)box('wall',stone,3.39,H+1,-2.49,.93,4,1.14);
    }
    if(!vault){
      for(let j=0;j<13;j++){
        const h=(tower?3.67:2.49)*(1-Math.abs(j-6)/7);
        box('wood',oak,(j-6)*.77,H+h/2,4.35,.77,h,.35);
      }
    }
    tradeSign(i);
    elevation(H);
    if(kit.geo.Arcade){
      sideBays(work,style,H,style===4?metal:oak,light,metal);
      craft('Pendant',-1.32,4.61,3.63,.69);
      craft('Pendant',1.32,4.61,3.63,.69);
      for(const s of [-1,1]){
        line([s*1.32,5.87,3.63],[s*1.32,4.61,3.63],.017,gild);
        work.shade(s*3.1,4.28,4.81,3);
      }
      part('Windrose','brass',0xffc578,0,.193,1.93,1.04,.44,1.04,Math.PI/8,0,0,true);
    }
    if(tower)window(0,7.64,4.51,1.88,1.94);
    box('cloth',silk,0,.137,.42,3.56,.026,6.27);
    for(let k=0;k<6;k++){
      box('cloth',k%2?gild:silk,0,.155,3.47-k*.046,3.38,.009,.023);
    }
    for(const side of [-1,1])for(let k=0;k<21;k++)
      box('cloth',gild,side*1.54,.155,3.1-.26*k,.098,.009,.098,Math.PI*.25);
    // A seal drops into the doorway once the server acknowledges this hall.
    const seal=craft('Filigree',0,5.47,5.37,1.45);
    work.move(seal,(m,t,mask)=>{if(!(mask&(1<<i)))m.elements[13]=-3;});
    const banner=box('cloth',silk,0,5.62,5.28,3.06,.98,.065);
    work.move(banner,(m,t,mask)=>{if(!(mask&(1<<i)))m.elements[13]=-3;});
    for(const s of [-1,1])box('patina',gild,s*1.67,.154,.42,.044,.01,6.21);
    craft(type,0,.14,-1.12);
    solid(0,-1.12,2.7,1.1,1.12);
    shade(0,-1.1,4.55,2.73,.165);
    window(0,3.24,-4.1,2.78,3.17);
    craft('Filigree',0,5.24,-3.86,1.38,0,0xffffff,true);
    for(const s of [-1,1]){
      // Candle brackets, sloping braces and shelf sconces.
      line([s*4.44,3.86,0],[s*2.32,5.91,0],.138,oak,'wood');
      line([s*4.44,2.12,0],[s*3.96,2.47,0],.048,gild);
      lamp(s*3.96,2.47,0,.68);
      lamp(s*1.21,2.8,-3.71,.48);
      if(vines)craft('Ivy',s*2.97,2.93,-3.29,.67,0,0xffffff,true);
    }
    if(type==='Desk'){
      box('wood',soot,4.29,2.8,0,.16,2.15,6.36);
      box('metal',gild,4.19,2.8,0,.068,1.96,6.16);
      work.painting(4.14,2.8,0,-Math.PI/2);
    }else if(type==='Bench'){
      for(const s of [-1,1])craft('Wheel',3.38*s,3.84,-3.63,.71);
    }else if(type==='Supper'){
      for(const s of [-1,1])craft('Chair',2.91*s,.12,1.68,1,-s*1.48);
      for(const s of [-1,1])solid(2.91*s,1.68,.71,.71,1.39);
    }else if(type==='Apothecary'){
      for(const s of [-1,1])for(let k=0;k<3;k++)
        craft('Wildflowers',s*(2.26+k*.63),2.65,-3.57,.63,k,0xffffff,true);
    }
    line([0,6,0],[0,4.18,0],.035,metal);
    part('ring','patina',gild,0,4.18,0,1,1,1,0,Math.PI/2);
    for(let j=0;j<6;j++)lamp(Math.sin(j*Math.PI/3),4.1,Math.cos(j*Math.PI/3),.61);
    if(![0,2,4,5,6].includes(style) && (busy || (n+i)%3===1)){
      part('Sail','made cloth',silk,0,4.12,5.98,3.26,4.52,9.6,Math.PI/2);
      for(let k=0;k<23;k++)part('carved','cloth',k%4===0?gild:silk,k*.407-4.47,3.68,7.43,.37,.38,.095,0,0,0,true);
      for(const s of [-1,1]){
        post(s*4.45,7.53,3.85);
        solid(s*4.45,7.53,.37,.37);
        box('cloth',silk,s*3.46,3.88,7.54,2.65,.67,.083);
      }
      box('wood',oak,0,4.04,7.53,9.4,.17,.15);
    }
  }
  box('stone',stone,0,-.15,-33.55,42,.54,53.1);
  solid(0,-33.55,42,53.1,.12,0,true);
  for(const s of [-1,1]){
    box('stone',stone,s*3.74,.131,-33.5,.48,.025,52.9);
    box('patina',metal,s*3.43,.139,-33.5,.065,.023,52.9);
    for(const depth of [10,26,42]){
      const x=s*8;
      if(!vault){
        craft(depth===26&&eastern?'Maple':tree,x,.12,-depth,.93,(depth+n)*.8,snowy?0xcbe2ff:0xffffff);
        solid(x,-depth,.83,.83);
        shade(x,-depth,7,6);
      }else{
        craft('Pillar',x,.12,-depth,1.45,0,stone);
        solid(x,-depth,1.25,1.25);
        lamp(x,5.93,-depth,1.43);
      }
    }
    for(let d=8;d<44;d+=8){
      const x=s*4.43;
      post(x,-d,2.8);
      lamp(x,2.8,-d,.98);solid(x,-d,.41,.41);
      shade(x,-d,1.8,1.8);
    }
    for(const d of [14,30]){
      const x=s*5.65;
      box('stone',stone,x,.43,-d,1.21,.62,4.8);
      box('metal',metal,x,.75,-d,1.32,.12,4.96);
      solid(x,-d,1.32,4.96,.82);
      shade(x,-d,3,7);
      if(snowy||style===4){
        box('water',0x78acae,x,.822,-d,1.14,.036,4.72);
        for(const offset of [-2,2])lamp(x,.86,-d+offset,.74);
      }else for(let j=0;j<6;j++)
        craft('Wildflowers',x,.79,-d-1.94+j*.77,.94,j,style===5?0xff7766:0xffffff,true);
    }
  }
  // The lattice separates the shop floors and the public paving.
  for(const z of [-9,-26,-42]){
    for(let i=-2;i<=2;i++){
      part('ring','patina',metal,i*1.29,.146,z,.54,.54,.2,0,Math.PI/2);
      box('stone',stone,i*1.29,.137,z,.61,.035,.61,Math.PI/4);
    }
  }
  ward.halls.forEach(hall);
  bay(0,0);
  if(busy||eastern) for(let j=0;j<4;j++){
    const d=8+j*8;
    line([-4.43,3.79,-d],[0,3.53,-d-.6],.022,soot);
    line([0,3.53,-d-.6],[4.43,3.79,-d],.022,soot);
    for(let i=-3;i<=3;i++)lamp(i,3.09+Math.abs(i)*.067,-d-.6+Math.abs(i)*.135,.49);
  }
  if(kit.geo.Arcade)arcade(work,n,style,metal,light);
  monument(work,n,{stone,silk,metal,light,lamp,tree});
  // A glint where the plate says to look closer, until somebody has.
  bay(0,0);
  const clue=clueAt(n);
  for(const [r,y,speed] of [[.1,1.25,1.3],[.24,1.25,-.9]]){
    const glint=r<.2 ? part('globe','lamp',light,clue.u,y,-clue.d,r) : part('ring','lamp',light,clue.u,y,-clue.d,r,r,r*.5);
    work.glint(glint,(m,t)=>{m.elements[13]+=.09*Math.sin(t*1.7);m.multiply(turning.makeRotationY(t*speed));});
  }
  work.finish();
  return work;
}
