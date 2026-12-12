import { voidSurface } from '../surfaces/void.js';
import { forgedBlock } from '../stock.js';
import { enamel,luminous,piece,joint,plate,hoop,wire,bead,turned,ribbon,motif,tau,ease,breathe } from './forms.js';

const palette = () => [enamel('#20152f','#564278'),luminous('#a79aff'),luminous('#76e9d9')];
export const voidSpells = [
  {id:'oubliette-reel',contactScale:.43,label:'Oubliette Reel',hint:'A black manuscript unrolls across the mark, cutting along its inked zigzag seam.',cast:'zone',range:15,radius:3.1,duration:2.35,
    build(g){
      const [shell,seam,mint]=palette(), root=joint(g), roller=joint(root);
      const foldsA=[],foldsB=[];
      for(let j=0;j<=55;j++){
        const a=j*tau*2.2/55,rad=.62-j*.006;
        foldsA.push([-1.22,rad*Math.cos(a),rad*Math.sin(a)]);
        foldsB.push([1.22,rad*Math.cos(a),rad*Math.sin(a)]);
      }
      piece(roller,ribbon(foldsA,foldsB),shell);
      piece(roller,wire(foldsA,.046),seam);piece(roller,wire(foldsB,.046),mint);
      const page=joint(root,0,.15,-2.63), left=[], right=[], inkline=[];
      for(let i=0;i<=40;i++){
        const f=i/40, z=5.30*f, curl=.036*Math.sin(f*tau*7);
        left.push([-1.2,curl,z]);right.push([1.2,curl,z]);
        inkline.push([.73*(2*Math.abs(2*((f*2.5)%1)-1)-1),curl+.055,z]);
      }
      const surfaces=[piece(page,ribbon(left,right),shell),piece(page,wire(left,.035),seam),
        piece(page,wire(right,.035),seam),piece(page,wire(inkline,.068),mint)];
      const strips=surfaces.map(mesh=>({geo:mesh.geometry,count:mesh.geometry.index?.count??mesh.geometry.attributes.position.count}));
      const cleft=joint(root,0,.3,2.67);
      const jaws=motif(cleft,5,(p,i)=>{p.rotation.z=(i-2)*.28;p.position.x=(i-2)*.31;
        piece(p,plate([[-.14,0],[.16,0],[.22,.37],[.03,1.28],[-.18,.46]],.10),i%2?seam:shell);
        return p;});
      return {root,roller,page,strips,cleft,jaws};
    },
    update({root,roller,page,strips,cleft,jaws},t,r,hit){
      const f=ease(.12,.72,t),z=-2.62+5.3*f;
      root.rotation.y=.48;
      const ramp=.30+.12*Math.sin(t*5);page.rotation.x=-ramp;
      roller.position.set(0,.72+5.3*f*Math.sin(ramp),-2.62+5.3*f*Math.cos(ramp));
      cleft.position.set(0,.30+5.3*Math.sin(ramp),-2.62+5.3*Math.cos(ramp));
      roller.rotation.x=f*9.8;roller.scale.setScalar(breathe(t)*(1-.37*f));
      page.visible=f>0;page.scale.x=1-ease(.82,1,t);
      const fracture=ease(.66,.76,t)*(1-ease(.81,.98,t));cleft.scale.setScalar(fracture);
      jaws.forEach((p,i)=>p.rotation.x=Math.sin(t*12+i*.8)*.33);
      for(const strip of strips)strip.geo.setDrawRange(0,Math.floor(strip.count*f/3)*3);
      if(t>.12&&t<.74){
        const x=.73*(2*Math.abs(2*((f*2.5)%1)-1)-1),cos=Math.cos(.48),sin=Math.sin(.48);
        hit('manuscript',x*cos+z*sin,z*cos-x*sin,1.38);
      }
    }},
  {id:'missing-carriage',contactScale:.58,label:'Missing Carriage',hint:'A train of open doorframes collapses down the aimed lane.',cast:'line',range:16,radius:1.5,duration:1.95,
    build(g){
      const [shell,seam,mint]=palette();
      const jamb=plate([[-1.22,0],[-.86,0],[-.86,1.85],[-.58,2.13],[.58,2.13],[.86,1.85],[.86,0],[1.22,0],[1.22,2.2],[.78,2.63],[-.78,2.63],[-1.22,2.2]],.28);
      const lintel=wire([[-1.05,.35],[-1.04,1.97],[-.65,2.37],[.65,2.37],[1.04,1.97],[1.05,.35]],.035);
      const sliver=plate([[-.78,.22],[-.55,.55],[.08,.30],[.64,.86],[.78,1.6],[.29,.96],[-.24,1.02]],.085);
      const frames=motif(g,7,(p,i)=>{piece(p,jamb,shell);piece(p,lintel,i%2?seam:mint,0,0,.18);piece(p,lintel,i%2?mint:seam,0,0,-.18);
        for(const side of [-1,1]){
          const keystone=piece(p,plate([[0,0],[.12,.14],[0,.37],[-.1,.14]],.12),mint,side*1.035,1.17,-.20);
        }
        const glass=piece(p,sliver,shell,0,.13,-.1);glass.rotation.z=i%2?.13:-.13;
        piece(glass,wire([[-.61,.39],[-.16,.65],[.1,.54],[.54,.94]],.032),mint,0,0,.078);return p;});
      const coach=joint(g), wheels=[];
      coach.name='Missing Carriage coach';
      const trim=enamel('#383044','#806f8d'),brass=enamel('#9c693e','#d2a16c'),amber=luminous('#ffbd70');
      const coachWall=plate([[-.79,.51],[-.93,1.37],[-.72,1.72],[.70,1.72],[.93,1.37],[.77,.51]],.08);
      for(const side of [-1,1]){
        const face=piece(coach,coachWall,shell,side*.56,0);face.rotation.y=Math.PI/2;
        piece(face,wire([[-.72,1.53],[-.64,1.07],[0,.91],[.63,1.07],[.74,1.54]],.052),mint,0,0,side*.08);
        for(const end of [-1,1]){
          const axle=joint(coach,side*.64,.39,end*.67);axle.rotation.y=Math.PI/2;
          const wheel=piece(axle,hoop(.36,.073),trim);
          piece(wheel,hoop(.28,.027),brass);
          for(let spoke=0;spoke<4;spoke++)
            piece(wheel,forgedBlock(.59,.033,.049),brass).rotation.z=spoke*Math.PI/4;
          piece(wheel,bead(),mint).scale.set(.073,.073,.063);
          wheels.push(wheel);
        }
      }
      const roof=piece(coach,turned([[.70,0],[.86,.10],[.78,.22],[.46,.32],[0,.38]],8),shell,0,1.67);roof.scale.z=1.25;
      for(const end of [-1,1]){
        const vestibule=joint(coach,0,0,end*.81);
        piece(vestibule,plate([[-.55,.57],[.55,.57],[.53,.94],[.38,1.01],[-.38,1.01],[-.53,.94]],.072),trim);
        piece(vestibule,wire([[-.52,.87],[-.52,1.45],[-.34,1.62],[.34,1.62],[.52,1.45],[.52,.87]],.048),brass);
        for(const side of [-1,1]){
          piece(vestibule,wire([[side*.52,1.34,0],[side*.69,1.42,0],[side*.74,1.32,0]],.035),trim);
          const lamp=piece(vestibule,turned([[.035,0],[.104,.06],[.087,.21],[.035,.245]],6),amber,side*.74,1.08,0);
          piece(lamp,hoop(.105,.022),brass,0,.075).rotation.x=Math.PI/2;
        }
        piece(vestibule,forgedBlock(.66,.075,.27),brass,0,.46,end*.07);
      }
      const passenger=piece(coach,bead(),seam,0,1.41,-.52);passenger.scale.set(.25,.34,.18);
      piece(coach,forgedBlock(1.31,.20,1.63),shell,0,.60);
      return {frames,coach,wheels};
    },
    update({frames,coach,wheels},t,reach,hit){
      const passage=Math.max(0,Math.min(1,(t-.1)/.60));
      // Materialise inside the first doorway. Spawning a full-size coach
      // at the player's feet obscures the actor during the initial cast pose.
      const firstDoor=reach/frames.length;
      coach.visible=t<.91;
      coach.position.set(0,.09*Math.abs(Math.sin(passage*19)),firstDoor+(reach-firstDoor)*passage);
      const arrive=.18+.82*ease(.055,.22,t);
      coach.scale.setScalar(breathe(t)*arrive*(1-ease(.73,.91,t)));
      coach.rotation.z=.12*Math.sin(passage*17);
      wheels.forEach(w=>w.rotation.z=passage*15);
      frames.forEach((p,i)=>{
        const u=t-i*.077, z=reach*(i+1)/frames.length;
        const height=ease(0,.10,u)*(1-ease(.28,.43,u));
        // A collapsed jamb has a singular normal matrix and casts no visible shadow.
        p.position.z=z; p.visible=height>.001;
        p.scale.set(1-ease(.27,.39,u)*.9,height,1);
        p.rotation.x=-ease(.2,.35,u)*1.05;
        if(u>.20&&u<.31)hit('passage',0,z,1.55);
      });
    }},
  {id:'negative-keel',label:'Negative Keel',hint:'A hull with its middle missing rolls broadside down the lane and plunges its prow through the far mark.',cast:'line',range:14,radius:1.7,duration:2.2,
    build(g){
      const [shell,seam,mint]=palette(), hull=joint(g);
      const rails=[[],[]], keel=[];
      for(let i=0;i<=36;i++){
        const f=i/36, z=(f-.5)*4.8, width=.07+1.08*Math.sin(Math.PI*f)**.76;
        const bow=.64*Math.pow(Math.abs(2*f-1),2);
        for(let side=0;side<2;side++)rails[side].push([(side?1:-1)*width,.40+bow,z]);
        keel.push([0,-.7+bow,z]);
      }
      for(let side=0;side<2;side++){
        const edge=rails[side], inner=edge.map(([x,y,z])=>[x*.62,y-.22,z]);
        piece(hull,ribbon(edge,inner),shell);piece(hull,wire(edge,.080),seam);
      }
      piece(hull,wire(keel,.091),mint);
      for(let i=2;i<=34;i+=4){
        const [width,y,z]=rails[1][i],floor=keel[i][1];
        const rib=wire([[-width,y,z],[-width*.84,y-.64,z],[0,floor,z],[width*.84,y-.64,z],[width,y,z]],.118);
        piece(hull,rib,shell);
      }
      for(const sign of [-1,1]){
        const fin=piece(hull,plate([[0,0],[.34,.62],[.44,1.16],[.71,.26],[.53,-.22]],.13),shell,0,.26,sign*2.02);
        fin.rotation.y=Math.PI/2*sign;
        piece(fin,wire([[.1,0],[.31,.47],[.45,1.04]],.035),mint,0,0,.09);
      }
      const wake=motif(g,8,(p,i)=>{const wing=plate([[0,0],[.67,.18],[1.23,.87],[.67,.65]],.08);
        for(const sign of [-1,1]){const shard=piece(p,wing,i%3?seam:shell,sign*.54,0);shard.scale.x=sign;}
        return p;});
      return {hull,wake};
    },
    update({hull,wake},t,reach,hit){
      const f=ease(.09,.77,t), bank=Math.sin(f*Math.PI)*Math.PI*.88;
      hull.position.set(.72*Math.sin(f*tau),1.03+1.22*Math.sin(f*Math.PI),f*reach);
      hull.rotation.z=bank;hull.rotation.x=.32*Math.cos(f*Math.PI)-.94*ease(.71,.8,t);
      hull.scale.setScalar(breathe(t)*(1-ease(.83,.985,t)));
      wake.forEach((p,i)=>{const start=i/8,q=ease(start,start+.19,f);
        p.visible=q>0&&q<1;p.position.set(.72*Math.sin(start*tau),.14,start*reach);
        p.scale.set(q*2.2,Math.sin(q*Math.PI),1);p.rotation.x=-.42*q;});
      if(t>.16&&t<.76)hit('broadside',hull.position.x,f*reach,1.55);
      if(t>.755&&t<.84)hit('prow',0,reach,1.88);
    }},
  {id:'hollow-spindle',contactScale:.72,label:'Hollow Spindle',hint:'A tilted spindle winds up, sweeping its two hooked tips around the mark.',cast:'zone',range:14,radius:3.4,duration:2.25,
    build(g){
      const [shell,seam,mint]=palette(), root=joint(g), axle=piece(root,bead(),shell,0,.95);axle.scale.set(.44,.82,.44);
      piece(root,turned([[.43,.35],[.69,.5],[.64,.62],[.31,.68],[.31,1.22],[.65,1.3],[.72,1.44],[.4,1.52]],12),shell);
      const coil=[];for(let i=0;i<=34;i++){const f=i/34,a=f*tau*3;coil.push([.38*Math.sin(a),.57+f*.78,.38*Math.cos(a)]);}
      piece(root,wire(coil,.048),mint);
      const hook=plate([[0,0],[.9,.28],[2.55,.95],[3.17,.82],[2.63,.14],[2.26,.43],[.64,-.15]],.18);
      for(let i=0;i<2;i++){const p=joint(root,0,.98);p.rotation.y=Math.PI*i;
        piece(p,hook,shell);const bladeInlay=wire([[.3,0],[1.2,.3],[2.55,.73],[2.99,.75]],.058);
        piece(p,bladeInlay,seam,0,0,.14);piece(p,bladeInlay,seam,0,0,-.14);}
      for(const sign of [-1,1]){const tooth=piece(root,plate([[-.14,0],[.15,0],[.29,.76],[.02,.97],[-.2,.38]],.12),shell,sign*2.54,1.66);tooth.rotation.z=sign*.36;piece(tooth,hoop(.11,.037),mint,0,.51,.093);}
      const collar=piece(root,hoop(.51,.07),mint,0,1.15);collar.rotation.x=Math.PI/2;
      const braid=joint(root,0,1.5);
      const strands=motif(braid,2,(p,j)=>{
        const a=[],b=[];
        for(let k=0;k<=48;k++){
          const u=k/48,x=(u-.5)*5.1,w=Math.sin(u*Math.PI),angle=u*tau*1.7+j*Math.PI;
          const y=w*.83*Math.cos(angle),z=w*.77*Math.sin(angle);
          a.push([x,y+.12*w,z]);b.push([x,y-.12*w,z+.07*w]);
        }
        piece(p,ribbon(a,b),j?seam:mint);piece(p,wire(a,.033),j?mint:seam);return p;});
      return {root,braid,strands};
    },
    update({root,braid,strands},t,r,hit){
      const wind=ease(.08,.53,t),release=ease(.56,.81,t);
      braid.rotation.x=wind*4.82-release*8.21;
      braid.scale.set(1-.41*wind+.57*release,.55+wind*.65,1.0);
      strands.forEach((p,i)=>p.rotation.x=(i?1:-1)*.42*Math.sin(t*12));
      const angle=ease(.17,.86,t)*tau*1.45;root.rotation.y=angle;root.rotation.z=.24*Math.sin(angle);root.scale.setScalar(breathe(t));
      if(t>.22&&t<.82)for(const sign of [-1,1])hit('hook',sign*2.42*Math.cos(angle),-sign*2.42*Math.sin(angle),1.05);
    }},
  {id:'blank-monument',contactScale:.6,label:'Blank Monument',hint:'Four walls rise around a square of missing ground and fall inward together.',cast:'zone',range:16,radius:3,duration:2.05,
    build(g){
      const [shell,seam,mint]=palette(), root=joint(g);
      const wall=plate([[-1.6,0],[1.6,0],[1.42,1.7],[.55,2.34],[-.55,2.34],[-1.42,1.7]],.22);
      const cut=wire([[-1.35,1.68],[-.5,2.16],[.5,2.16],[1.35,1.68]],.052);
      const walls=motif(root,4,(p,i)=>{p.rotation.y=i*Math.PI/2;const fold=joint(p,0,.02,1.67);
        piece(fold,wall,shell);piece(fold,cut,seam,0,0,.15);piece(fold,cut,mint,0,0,-.15);
        const seamwork=wire([[-1.14,.42],[-.93,1.14],[-.37,1.75],[0,1.53],[.37,1.75],[.93,1.14],[1.14,.42]],.053);
        piece(fold,seamwork,seam,0,0,-.16);
        for(const s of [-1,1])piece(fold,plate([[0,.2],[.31,.51],[.42,1.26],[.14,1.55]],.085),shell,s*.62,0,.153).scale.x=s;
        piece(fold,forgedBlock(.09,1.33,.05),mint,0,1.23,.15);return fold;});
      const shaft=joint(root),terraces=motif(shaft,4,(p,i)=>{
        const q=1.25-.22*i,rail=[[-q,0,-q],[q,0,-q],[q,0,q],[-q,0,q],[-q,0,-q]];
        for(let j=0;j<4;j++)piece(p,wire([rail[j],rail[j+1]],.09-i*.011),i%2?seam:mint);
        return p;});
      const keystone=piece(shaft,turned([[0,-.69],[.71,.36],[.58,.43],[0,.56]],4),shell);
      return {root,walls,shaft,terraces,keystone};
    },
    update({root,walls,shaft,terraces,keystone},t,r,hit){
      const unlock=ease(.38,.58,t),sink=ease(.64,.89,t);
      shaft.visible=t>.18;shaft.scale.setScalar(ease(.17,.43,t)*(1-ease(.83,.98,t)));
      terraces.forEach((p,i)=>{p.position.y=.19+(3-i)*.21*unlock+.29*Math.sin(ease(.48+.03*i,.74+.03*i,t)*Math.PI);p.rotation.y=.12*(i-1)*sink;});
      keystone.position.y=1.81+.43*unlock-2.23*sink;keystone.rotation.y=.75*t;
      root.scale.setScalar(breathe(t));root.rotation.y=.25;
      walls.forEach((p,i)=>{p.scale.y=ease(.04*i,.25+.04*i,t);p.visible=p.scale.y>.001;p.rotation.x=-ease(.42+.025*i,.59+.026*i,t)*(Math.PI*.65);p.position.z=1.67+ease(.60,.76,t)*.32;});
      if(t>.57&&t<.67)hit('burial',0,0,2.85);
    }}
].map(s=>({...s,element:'void',accent:'#aa97ef'})).map(voidSurface);
