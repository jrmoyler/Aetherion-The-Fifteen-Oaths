// Stages use exactly the same network clock as the avatar. A dropped frame,
// a menu pause or reduced motion must never separate a person from a deck.
import { CatmullRomCurve3, Matrix4, Vector3 } from 'three';
import { trialFor, trialHeight } from '../../../shared/ward-trials.js';
import { wards } from '../../../shared/ward-plan.js';

const {sin,cos,PI}=Math, tau=2*PI, sides=[-1,1];
const brass=0xe6af54, amber=0xffc06d, pearl=0xffefcb, iron=0x293649, ink=0x131e31;
const signal=0x71f8ee, lacquer=0xb73a32, sail=0x315685;
const paving=.12;

// Local frame for all three stages. +Z is back towards the ward's entrance.
// Walls use a bounded lifetime and mutable vertical spans, so no grid rebuild
// is required when climbing or docking. Horizontal hulls never drift.
function elevator(w,n){
  const ward=wards[n-1], rails=[], colliders=[];
  let y=0, collision;
  function wall(x,z,width,depth,top=2.55,bottom=0,airOnly=false){
    rails.push({x,z,width,depth,bottom,top,airOnly});
  }
  function clear(){
    for(const shape of colliders) collision.remove(shape);
    colliders.length=0;
  }
  w.stage=(trial,now,world)=>{
    y=trial?.n===n ? trialHeight(trial,now) : 0;
    if(collision!==world){
      clear();
      collision=world;
      if(world) for(const r of rails){
        const p=ward.world(r.x,52-r.z);
        colliders.push(world.addBox(p.x,p.z,r.width/2,r.depth/2,-ward.yaw,0,0,{tag:'stage-'+n}));
      }
    }
    for(let i=0;i<colliders.length;i++){
      const r=rails[i],shape=colliders[i];
      const base=ward.site.y+paving+y-(r.airOnly && y<.001?100:0);
      shape.yMin=base+r.bottom;
      shape.yMax=base+r.top;
    }
  };
  const dispose=w.dispose;
  w.dispose=()=>{clear();dispose();};
  function rise(matrix){
    w.move(matrix,m=>{m.elements[13]+=y;});
    return matrix;
  }
  return {rise,wall,height:()=>y};
}

// Cross the bridge to transfer between the two induction lifts. The rectangular
// lift wells cut all nine floors, so no deck intersects a rising passenger.
export function axisDeep(w){
  const {part,box,craft,move,line,solid}=w;
  const {rise,wall,height}=elevator(w,9);
  const spin=new Matrix4();
  const pitch=5.4;
  const levels=9;
  // Piers carry the projecting bridges and elevator tracks. A translucent
  // windbreak stops at railing height to preserve the view into the shaft.
  for(const s of sides){
    for(const z of [-2.72,1.38]){
      const x=s*10.62;
      box('metal',iron,x,25,z,.85,50,.62);
      for(const edge of sides)box('metal',brass,x+edge*.4,25,z+.33,.12,50,.12);
      solid(x,z,.89,.64,50);
      for(let j=1;j<=levels;j++){
        const y=j*pitch;
        box('metal',brass,x,y-.61,z,1.12,.39,.88);
        box('lamp',signal,x,y-.37,z,1.14,.071,.89);
        line([x,y-3.17,z],[s*7.58,y-.36,z],.13,iron);
      }
    }
    const x=s*8;
    rise(box('metal',0xbdd0e0,x,-.065,4,4.44,.37,5));
    rise(part('ring','lamp',signal,x,.134,4,1.71,1.71,.18,0,PI/2));
    for(const dir of sides){
      const post=x+dir*2.33;
      line([post,.1,4],[post,52.1,4],.12,brass);
      line([post,.1,4.24],[post,52.1,4.24],.043,signal,'lamp');
      solid(post,4,.31,.53,52);
      rise(box('patina',brass,post,.75,4,.38,1.35,.4));
      rise(box('lamp',amber,post,1.3,4,.42,.08,.42));
    }
    for(let k=0;k<6;k++){
      rise(box('patina',iron,x,.132,1.91+k*.83,4.28,.025,.045));
    }
    // A retractable gate leaves the loading face open at street level.
    const bar=box('metal',brass,x,1.11,6.44,4.47,.1,.1);
    move(bar,m=>{m.elements[13]+=height()-1.26*Math.max(0,1-height()*2);});
    wall(x,6.48,4.48,.2,2.7,0,true);
    wall(s*10.21,1.74,.21,9.7,2.7,0,true);
    wall(s*5.78,4.08,.18,4.84,2.7,0,true);
    for(const z of [2.14,6.04]){
      rise(line([s*10.15,.14,z],[s*10.15,1.18,z],.073,brass));
    }
    rise(box('metal',brass,s*10.15,1.18,4.09,.09,.09,4.51));
  }
  wall(0,1.51,11.64,.19,2.7,0,true);
  wall(0,-2.84,20.68,.2,2.7,0,true);
  // Cutaway observation shaft: all three induction rings are visible from the
  // crossing, while the elevator wells and clear routes are in front of it.
  for(let i=-5;i<=5;i++){
    const x=i*1.77;
    box('metal',iron,x,1.8,-5,1.75,4,1.9);
    box('lamp',signal,x,3.84,-5,1.57,.1,1.88);
    box('vellum',amber,x,1.93,-4,1.37,2.61,.083);
  }
  box('metal',iron,0,.62,-2.92,20.53,1,.24);
  solid(0,-2.92,20.53,.26,1.13);
  for(let i=-9;i<=9;i++){
    const a=i*.2618, x=11.6*sin(a),z=-12-11.6*cos(a);
    box('metal',ink,x,25.9,z,3.24,53,.26,-a);
    line([x,.1,z],[x,52,z],.21,brass);
    for(let j=0;j<levels;j++){
      const y=paving+(j+1)*pitch;
      box('metal',iron,10.6*sin(a),y-.28,-12-10.6*cos(a),2.96,.59,2.13,-a);
      box('lamp',(i+j)%4?signal:amber,9.49*sin(a),y-.17,-12-9.49*cos(a),2.26,.055,.085,-a);
      box('vellum',i%3?0xd4ab7c:0xbcebf2,11.32*sin(a),y-2.7,-12-11.32*cos(a),2.46,2.28,.28,-a);
    }
  }
  for(const s of sides){
    const crystal=part('taper','patina',0x304968,0,25+8.5*s,-12,4.26,17,4.26);
    if(s<0) crystal.multiply(spin.makeRotationZ(PI));
    move(crystal,(m,t)=>m.multiply(spin.makeRotationY(t*.13)));
  }
  for(const y of [16,25,34]){
    part('ring','patina',brass,0,y,-12,6.04,6.04,5.8,0,PI/2);
    part('ring','lamp',signal,0,y,-12,6.29,6.29,.94,0,PI/2);
  }
  for(let j=1;j<=levels;j++){
    const y=paving+j*pitch;
    box('metal',0x8094a6,0,y-.26,-.66,20.54,.52,4.32);
    for(const z of [-2.72,1.42]){
      const length=z>0?11.38:20.5;
      box('patina',brass,0,y+1.07,z,length,.09,.11);
      box('lamp',j%3?signal:amber,0,y-.17,z+.105,length,.071,.08);
      for(let i=-4;i<=4;i++)line([length*i/8,y,z],[length*i/8,y+1.1,z],.047,brass);
    }
    for(let i=-4;i<=4;i++){
      box('patina',brass,i*2.23,y+.009,-.6,.037,.014,4.14);
      box('pane',signal,i*2.29,y+.48,-2.72,2.25,.85,.065);
    }
    box('metal',brass,0,y-.39,-.66,8.2,.13,4.46);
    // The outage: every gallery runs on its red lamps until the households have a brake or a crew.
    w.show(box('lamp',0xff2f28,0,y-.17,1.42+.17,11.5,.1,.06),t=>1-t);
    for(const s of sides)w.show(part('globe','lamp',0xff4a38,s*5.3,y+1.24,1.42,.17,.21,.17),t=>1-t);
    // Floor numbers in binary brass bands, with an illuminated destination indicator.
    for(let bit=0;bit<4;bit++){
      box('lamp',(j>>bit)&1?amber:ink,(1.5-bit)*.71,y-.29,1.52,.53,.24,.07);
    }
    const active=box('lamp',signal,0,y+.02,-.58,18.9,.018,.09);
    move(active,m=>{if(Math.abs(height()-y+paving)>.15)m.elements[13]=-3;});
    for(const s of sides){
      box('patina',iron,s*10.17,y+.51,-.62,.15,1,4.32);
      craft('Filigree',s*4.17,y-.26,1.59,.57,0,0xffffff,true);
    }
  }
}

// Clinic at the pier and a rigged packet ship share one gangway. The cabin
// has two open bays facing the deck. Every part including the helm, ropes,
// sill and moving collision channels translates with the gondola.
export function cloudMercy(w){
  const {rise,wall,height}=elevator(w,16);
  const {box,craft,line,part,solid,move}=w;
  const plank=(...a)=>rise(box(...a));
  const rig=(...a)=>rise(line(...a));
  const fitting=(...a)=>rise(craft(...a));
  const casting=(...a)=>rise(part(...a));
  box('wood',pearl,0,.066,8.18,4.46,.15,4.4);
  for(const s of sides){
    box('wood',brass,s*2.13,.91,8.07,.13,.15,4.1);
    for(let i=0;i<5;i++){
      line([s*2.13,.14,6.1+i],[s*2.13,.92,6.1+i],.048,brass);
    }
    solid(s*2.13,8.06,.18,4.21,1.04);
    // The quay remains accessible while the ship is airborne.
    craft('Pillar',s*14,.12,0,1.77);
    solid(s*14,0,1.43,1.43,7.3);
    craft('Apothecary',s*15.65,.12,1.3,1.15,-s*PI/2);
    solid(s*15.65,1.3,1.35,3.2,1.32);
    craft('Remedy',s*14,5.23,.7,.94);
    // The hospital stays on land while the ship is away. Pennants and lamps go up when the ward has its answer.
    craft('Clinic',s*17.4,.12,-4,1,-s*PI/2);
    solid(s*17.4,-4,1.3,8.3,7);
    for(let i=0;i<7;i++){
      const y=6.1-.5*sin(i/6*PI);
      w.show(box('cloth',0xe07a36,s*(13.6+i*.55),y,.4+i*.35,.42,.62,.04,0,0,PI/4));
      w.show(part('globe','lamp',amber,s*(13.9+i*.55),y+.1,.6+i*.35,.1,.13,.1));
    }
  }
  plank('wood',pearl,0,-.16,.17,21.26,.56,11.76);
  plank('cloth',sail,0,.132,.4,19.74,.022,2.93);
  // Brass ribs and underslung keel become visible as the pilot takes off.
  for(let j=1;j<=4;j++)plank('wood',j%2?0xb4764e:0x844936,0,-.28-j*.4,.17,21.5-j*1.61,.49,11.9-j*1.82);
  for(const s of sides){
    const z=.17+s*5.77;
    for(let j=-5;j<=5;j++){
      const x=2.04*j;
      if(s<0||Math.abs(j)>=1){
        rig([x,.12,z],[x,1.22,z],.061,brass);
        rig([x,0,z],[x*.62,-1.98,.17+s*2.12],.068,brass);
      }
    }
    if(s<0)plank('metal',brass,0,1.22,z,20.68,.12,.11);
    else for(const side of sides)plank('metal',brass,6.16*side,1.22,z,8.26,.12,.11);
    plank('metal',brass,s*10.42,1.22,.17,.13,.12,11.5);
    for(let x=-9;x<=9;x+=6){
      rig([x,1.13,z],[x,10,.17+s*5],.086,brass);
      rig([x,1.13,z],[x*.73,9.5,.17+s*5],.046,iron);
      casting('globe','lamp',amber,x,1.44,z,.18,.32,.18);
    }
    wall(s*10.31,.15,.23,11.98);
    wall(s*6.2,5.9,8.4,.23);
  }
  wall(0,-5.55,20.88,.18);
  wall(0,5.9,4.17,.23,2.65,0,true);
  const gate=box('metal',brass,0,1.22,5.94,4.12,.11,.11);
  move(gate,m=>{m.elements[13]+=height()-1.47*Math.max(0,1-height()*2);});
  // Habitable clinic, port windows, medicine, folded bedding.
  plank('wood',pearl,-7.38,2.33,3.82,6.32,4.42,.23);
  plank('wood',pearl,-10.32,2.33,-.85,.24,4.42,9.58);
  plank('roof',iron,-7.38,4.61,-.85,6.82,.34,10.25);
  wall(-7.38,3.82,6.32,.23,4.55);
  wall(-7.38,-.85,6.44,9.58,4.8,4.44);
  // Wide doorway for each bay, including a clear passage between stations.
  for(const z of [-5.34,-.91,3.54]){
    plank('wood',0x9d5731,-4.34,2.25,z,.37,4.52,.41);
    wall(-4.34,z,.37,.41,4.54);
  }
  for(const z of [-3.1,1.31]){
    fitting('Voussoirs',-4.34,2.47,z,1.04,PI/2);
    plank('vellum',amber,-10.13,2.76,z,.12,2.18,3.43);
    for(let i=-2;i<=2;i++)plank('metal',brass,-9.98,2.76,z+.63*i,.11,2.27,.068);
    fitting('Pantry',-9.71,.12,z,.93,PI/2);
    wall(-9.71,z,.95,2.3,2.45);
    fitting('Lattice',-7.17,3.17,z,.81);
    casting('globe','lamp',amber,-7.17,3.57,z,.28,.31,.28);
  }
  for(const z of [-5.42,3.69]){
    plank('wood',iron,-7.3,4.15,z,6.13,.24,.22);
    fitting('Filigree',-7.31,3.68,z-.1,1.37);
    for(const x of [-9.74,-7.44,-5.01])plank('wood',brass,x,2.18,z,.12,4.34,.16);
  }
  for(const z of [-3.1,1.31]){
    plank('cloth',sail,-7.16,.15,z,3.44,.038,3.66);
    for(const dir of sides)plank('metal',brass,-7.16+1.53*dir,.174,z,.051,.017,3.56);
  }
  fitting('Apothecary',-7,.12,-4.78);
  wall(-7,-4.78,2.67,1.05,1.24);
  plank('wood',brass,-7.22,.53,2.82,2.88,.79,1.24);
  plank('cloth',pearl,-7.22,.99,2.82,2.8,.23,1.18);
  plank('cloth',lacquer,-7.61,1.12,2.82,.5,.1,1.21);
  wall(-7.22,2.82,2.89,1.24,1.21);
  // A brass weather station amidships and pressure gauges beside the pilot.
  fitting('Bench',0,.12,-4.69);
  wall(0,-4.69,2.69,1.03,2.12);
  for(const s of sides){
    const z=s*1.91;
    plank('wood',iron,9.57,1.38,z,.52,2.54,.98);
    wall(9.57,z,.53,1,2.59);
    casting('ring','patina',brass,9.19,2.07,z,.43,.43,.52,PI/2);
    casting('globe','lamp',amber,9.27,2.07,z,.041,.416,.416);
    rig([9.19,2.07,z],[9.19,2.33,z-s*.17],.035,ink);
    for(let j=0;j<3;j++)plank('metal',brass,9.25,1.25-j*.22,z,.18,.11,.71);
    rig([9.57,2.56,z],[9.57,3.39,z],.071,brass);
    casting('taper','patina',brass,9.57,3.46,z,.19,.54,.19);
    rig([9.57,2.72,z],[9.57,3.08,s*3.37],.052,brass);
    plank('cloth',sail,9.57,2.18,s*2.94,.082,1.37,.77);
  }
  plank('wood',iron,9.48,.79,0,.41,1.37,2.86);
  wall(9.48,0,.63,2.86,1.8);
  fitting('Wheel',9.09,1.26,0,.92,-PI/2);
  for(const s of sides)casting('globe','lamp',signal,9.39,1.52,s*1.26,.12,.13,.12);
  // The white ribbed envelope and its red cross are one sculpt (tools/blender/courts.py), and ride with the cabin.
  fitting('Envelope',0,13,.17);
  for(const s of sides){
    fitting('Wheel',-12.86,2.4,3.93*s,1.62,PI/2);
    rig([-9.5,-.13,3.93*s],[-12.86,2.4,3.93*s],.23,iron);
  }
}

// Build the wind course directly through the simulation's six wind gates,
// storm crown and finish. The inner pit holds three sand yachts, never on
// the playable line. Each rig has a stepped lateen, two axles and a rudder.
export function fulgurRace(w){
  const {part,box,craft,line,solid,move}=w;
  const route=trialFor(15).points.slice(2,-1);
  const loop=new CatmullRomCurve3(route.map(p=>new Vector3(p.u,0,52-p.d)),true);
  const pt=new Vector3(), tangent=new Vector3();
  const steps=112;
  function frame(t){
    loop.getPoint(t,pt);loop.getTangent(t,tangent);
    w.bay(pt.x,pt.z-52,Math.atan2(tangent.x,tangent.z));
  }
  for(let i=0;i<steps;i++){
    frame(i/steps);
    const span=pt.distanceTo(loop.getPoint((i+1)/steps));
    box('stone',0x916750,0,.065,span/2,4.36,.137,span+.46);
    for(const s of sides){
      // Cambered kerbs. The central racing line stays level with the paving.
      box('metal',i%4<2?brass:ink,s*2.16,.272,span/2,.71,.21,span+.42,0,0,s*.31);
      box('lamp',i%4<2?amber:pearl,s*1.82,.152,span/2,.088,.04,span+.095);
      if(i%4===0)box('patina',pearl,s*.26,.149,0,.74,.02,.112,s*.76);
    }
  }
  w.bay(0,-52);
  craft('Race Gate',0,.12,11);
  for(const s of sides){
    solid(s*3.9,11,1.9,1.9,8);
    craft('Trident',s*7.4,.12,11.2);solid(s*7.4,11.2,1.2,1.2,8);
    craft('Fulgurite',s*10.4,.12,-1.4,1.25,s);
    craft('Fulgurite',s*9.6,.12,2.8,.9,2+s);
    solid(s*10.4,-1.4,1.7,1,1.6);solid(s*9.6,2.8,1.2,.8,1.2);
    // The second course is raised, so that a hand on the rail can follow it. It is lit once the final is decided.
    for(let j=0;j<9;j++)w.show(part('globe','lamp',signal,s*(3+j*1.45),.2,4.6-.5*sin(j*.9),.11,.09,.11));
  }
  let index=-1;
  w.stage=trial=>{index=trial?.n===15?trial.index:-1;};
  route.forEach((_,i)=>{
    frame(i/route.length);
    const crown=i===4, finish=i===0, hue=finish?lacquer:crown?signal:i<4?amber:0x57acff;
    for(const s of sides){
      if(finish && s===1){
        // The checkered banner cantilevers over the racing line. Its near
        // end stays clear so riders can enter straight from the avenue.
        line([-2.63,6.17,0],[3.55,5,0],.082,brass);
        continue;
      }
      const x=s*2.63;
      line([x,.08,0],[x,6.17,0],.122,iron);
      solid(x,0,.47,.47,6.44);
      box('metal',brass,x,.41,0,.72,.74,.69);
      part('taper','patina',brass,x,5.98,0,.32,1.13,.32);
      const glow=box('lamp',signal,x,2.77,0,.251,4.1,.251);
      move(glow,m=>{
        if(index!==(finish?route.length+2:i+2))m.elements[13]=-3.4;
      });
      for(const bar of [-1,0,1])line([x,5.91,0],[x+bar*.41,6.97,0],.061,hue,'lamp');
      box('cloth',hue,x*.82,4.21,0,.73,1.63,.085);
      for(const dir of sides){
        line([x+dir*.91,5,0],[x,3.67,0],.072,brass);
      }
    }
    if(crown)part('ring','lamp',signal,0,6.56,0,1.24,1.24,.94);
    box('metal',brass,0,5.01,0,7.1,.19,.24);
    box('lamp',hue,0,5.21,0,5.64,.11,.16);
    for(let j=0;j<4;j++){
      box('metal',hue,0,4.87-.062*j,(j-1.5)*.3,.37,.09,.19);
    }
    if(finish){
      for(let j=-6;j<=6;j++)for(let k=0;k<3;k++)
        box('patina',(j+k)%2?ink:pearl,j*.322,.164,k*.322,.322,.027,.322);
    }
  });
  // Box seats on the outer bank and six storm rods with fused-glass branches.
  for(let j=-3;j<=3;j++){
    w.bay(j*5,-65+Math.abs(j)*.63,.06*j);
    const colour=j%2?sail:0x974022;
    for(let k=0;k<5;k++){
      const rise=1+k*.68;
      box('wall',pearl,0,rise/2-.58,1-k*.84,5.1,rise+1,.92);
      box('wood',brass,0,rise-.04,1-k*.84,5.1,.12,.97);
    }
    solid(0,-.67,5.14,4.44,4.1);
    for(const x of [-2.3,2.3]){
      line([x,.1,1],[x,6.74,1],.097,brass);
      line([x,3,-2.44],[x,8.45,-2.44],.096,brass);
    }
    for(let k=0;k<9;k++)box('silk',k%3?colour:pearl,k*.56-2.24,7.47,-.67,.57,.14,4.74,0,.43);
    box('cloth',colour,0,6.17,1.46,5.08,.71,.11);
    craft('Filigree',0,6.11,1.63,1.28);
    if(j){
      line([0,1,-2.8],[0,11.26,-2.8],.18,iron);
      for(const s of sides){
        line([0,9.14,-2.8],[s*.94,9.69,-2.8],.093,brass);
        line([s*.94,9.69,-2.8],[s*.94,10.92,-2.8],.078,amber,'lamp');
        const a=[s*.93,.17,1.88], b=[s*1.43,.5,2.26];
        line(a,b,.087,signal,'lamp');
        line(b,[s*1.3,.42,2.97],.033,signal,'lamp');
        line(b,[s*1.98,.31,2.55],.052,signal,'lamp');
      }
    }
  }
  for(let i=-1;i<=1;i++){
    w.bay(i*6.3,-51.6,.24*i);
    const hue=[sail,amber,lacquer][i+1];
    solid(0,0,4.75,3.54,2.25);
    box('wood',pearl,0,.83,0,4.52,.25,1.02);
    for(const s of sides){
      line([1.62*s,.68,-1.22],[1.62*s,.68,1.22],.064,iron);
      for(const z of sides)craft('Wheel',1.62*s,.68,z*1.17,.57);
    }
    line([1.15,.88,0],[-.88,6.1,0],.071,brass);
    line([1.15,1.44,0],[-2.52,1.43,0],.062,iron);
    line([-.88,6.1,0],[-2.52,1.43,0],.04,iron);
    for(let k=0;k<21;k++){
      const t=(k+.5)/21;
      const left=-2.52+1.64*t, right=1.15-2.03*t;
      box('silk',k%8<2?pearl:hue,(left+right)*.5,1.44+4.66*t,.17*sin(t*PI),right-left,.228,.046);
    }
  }
}
