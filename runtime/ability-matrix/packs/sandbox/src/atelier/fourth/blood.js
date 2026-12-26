import { LatheGeometry, Vector2, Color, DoubleSide, MeshPhysicalMaterial, Float32BufferAttribute } from 'three';
import { LampreyBody } from './LampreyBody.js';
import { sculpt } from '../sculpture/surface.js';
import { reliquaries } from '../sculpture/reliquaries.js';
import { enamel,luminous,piece,joint,plate,hoop,wire,turned,bead,ribbon,motif,tau,ease,breathe } from './forms.js';

const palette=()=>[enamel('#801831','#fd4962'),enamel('#41303f','#a43c52'),luminous('#ff877b')];
const droplet=()=>turned([[0,-.66],[.21,-.44],[.31,-.15],[.29,.09],[.16,.33],[.05,.55],[0,.76]]);
// Wet, clear-coated blood: a dark body with a hard sun glint, never a metal.
const wet=(body,glow,coat=1)=>new MeshPhysicalMaterial({color:body,roughness:.17,metalness:.03,clearcoat:coat,clearcoatRoughness:.05,
  emissive:new Color(glow),emissiveIntensity:.2,side:DoubleSide});
const strandGeometry=()=>wire([[0,0,0],[0,-.5,0],[0,-1,0]],.042);
// Lub-dub: two pressure bumps per beat, used by every vessel in the pack.
const heartbeat=(seconds,rate=1.25)=>{const ph=(seconds*rate)%1;
  return Math.exp(-((ph*13)**2))+.62*Math.exp(-(((ph-.23)*13)**2));};
// A hanging drip: a thread that stretches, a bead that swells at its end and
// pinches off, then falls under gravity and is gone when it lands.
function dripSet(parent,count,place,material){
  return motif(parent,count,(p,i)=>{
    p.position.set(...place(i,count));
    const strand=piece(p,strandGeometry(),material),bead=piece(p,droplet(),material);
    strand.visible=bead.visible=false;
    return {p,strand,bead};});
}
function runDrip({strand,bead},t,start,grow,length,floorY,seconds){
  const stretch=ease(start,start+grow,t),detach=start+grow+.015,fall=Math.max(0,t-detach)*seconds;
  const drop=-length*stretch-4.9*fall*fall*(t>detach?1:0),landed=t>detach&&drop<floorY;
  const live=t>start&&!landed&&length*stretch>.015;
  const thread=t>detach?length*(1-ease(detach,detach+.05,t)):length*stretch;
  bead.visible=live;strand.visible=live&&thread>.02;
  if(!live)return;
  const swell=.55+.45*stretch,pull=Math.min(1,fall*5);
  bead.position.y=drop;bead.scale.set(.22*swell,(.32+.1*pull)*swell,.22*swell);
  strand.scale.y=Math.max(.001,thread);
}
// Smoothstep inverse, so a puncture can be timed to the needle's own easing.
const when=(f,a,b)=>{let lo=0,hi=1;for(let k=0;k<20;k++){const m=(lo+hi)/2;(m*m*(3-2*m)<f?(lo=m):(hi=m));}return a+(b-a)*lo;};
const authored=[
  {id:'red-seamstress',reliefScale:.28,residueCount:3,contactScale:.31,label:'Red Seamstress',hint:'A curved needle darts across the lane, pulling a continuous stitch behind it.',cast:'line',range:14,radius:1.35,duration:2.05,
    build(g){
      const [red,iron,glow]=palette(), needle=joint(g), arc=[];
      const steel=enamel('#bbc5d1','#94c9e1'),polish=luminous('#fff3c9');
      for(let i=0;i<=12;i++){const a=-1.18+i*.19;arc.push([Math.sin(a)*.94,Math.cos(a)*.84,0]);}
      piece(needle,wire(arc,.115),steel);
      piece(needle,plate([[-.89,.28],[-.52,.85],[.03,1.11],[.68,.75],[.94,.13],[.52,.61],[.01,.82],[-.48,.62]],.095),steel);
      piece(needle,wire([[-.80,.38],[-.48,.82],[.05,.98],[.53,.76],[.85,.27]],.056),polish,0,0,-.13);
      const eye=piece(needle,hoop(.19,.055),polish,-.86,.31);eye.scale.x=.74;
      const thread=motif(g,9,(p,i)=>{const sign=i%2?1:-1,shaft=joint(p),needlework=joint(p,sign*1.18,0,1);
        const route=[[-sign*1.18,.04,0],[-sign*.73,.48,.18],[sign*.38,.85,.61],[sign*1.18,.04,1]];
        piece(shaft,wire(route,.061),luminous('#ff9e95'));
        const loop=piece(needlework,hoop(.15,.045),iron,0,.17);loop.scale.z=.9;
        piece(needlework,wire([[0,-.03],[0,-.24],[sign*.08,-.37]],.065),red);
        return {p,shaft,needlework};});
      // Every stitch pierces flesh: a bead wells, three droplets spurt, a pool spreads.
      const skin=wet('#78101f','#ff2f4a'),clot=wet('#34070f','#7c1224');
      const wounds=motif(g,9,(p,i)=>{
        const pool=piece(p,turned([[0,0],[.5,0],[.6,.05],[.66,.01]],24),clot);
        const sheen=piece(p,turned([[0,.015],[.42,.02],[.52,.06]],24),skin);
        const jets=[0,1,2].map(k=>{const b=piece(p,droplet(),k?skin:luminous('#ff6a74'));b.scale.set(.1,.16,.1);b.visible=false;return b;});
        p.visible=false;return {p,pool,sheen,jets,at:when(i/9,.05,.76)};});
      return {needle,thread,wounds};
    },
    update({needle,thread,wounds},t,reach,hit){
      const f=ease(.05,.76,t),phase=f*9*Math.PI,x=-1.18*Math.cos(phase);
      needle.position.set(x,.42+Math.abs(Math.sin(phase))*.85,f*reach);needle.rotation.z=Math.sin(phase)*.9;needle.rotation.y=.43*Math.sin(phase*.57);needle.scale.setScalar(breathe(t));
      thread.forEach(({p,shaft,needlework},i)=>{
        p.position.set(0,.21,i*reach/9);p.scale.z=reach/9;
        const start=i/9,draw=ease(start,start+.11,f),tension=ease(start+.09,start+.28,f);
        p.visible=draw>.001&&t<.995;
        shaft.position.x=(i%2?1:-1)*(draw-1)*1.18;
        shaft.scale.set(draw,.18+.90*(1-tension)+.14*Math.sin(tension*Math.PI*3),draw);
        needlework.scale.setScalar(draw*(1-ease(.86,1,t)));
        shaft.scale.multiplyScalar(1-ease(.80,1,t));
      });
      wounds.forEach(({p,pool,sheen,jets,at},k)=>{
        const sign=k%2?1:-1,age=(t-at)*2.05,open=ease(at,at+.07,t)*(1-ease(.84,.98,t));
        p.visible=t>at&&open>.01;if(!p.visible)return;
        p.position.set(sign*1.18,.03,k*reach/9);
        pool.scale.set(open*.71,1,open*.71);sheen.scale.set(open*.78,1,open*.78);
        jets.forEach((b,m)=>{const v=1.3+.4*m,ang=(m-1)*.7,h=Math.max(0,age);
          const y=.1+v*h*2.1-4.9*h*h,live=y>.04&&age<.75;b.visible=live;
          if(live)b.position.set(Math.sin(ang)*h*.9,y,Math.cos(ang)*h*.35);});
      });
      if(t>.05&&t<.77)hit('needle',x,f*reach,1.35);
    }},
  {id:'marrow-lamprey',reliefScale:.30,residueCount:3,contactScale:.28,label:'Marrow Lamprey',hint:'A segmented lamprey swims an S-curve and bites at the far end.',cast:'line',range:15,radius:1.3,duration:1.85,
    build(g){
      const [red,iron,glow]=palette(), body=bead(),group=joint(g);
      const chain=motif(group,12,(p,i)=>{const size=.44*(1-i/15);
        if (i===0) {const head=piece(p,body,red);head.scale.set(size,size*.88,size*1.38);}
        if(i>0&&i<9)piece(p,plate([[-.08,0],[.04,.4],[.15,0]],.12),glow,0,size*.66);
        return p;});
      for(let j=0;j<2;j++){
        const whisk=piece(chain[0],wire([[0,0,.21],[(j?1:-1)*.42,.20,.32],[(j?1:-1)*.72,.07,.62],[(j?1:-1)*.79,-.17,.7]],.074),red);
      }
      for(const side of [-1,1]){
        const eye=piece(chain[0],bead(),glow,side*.39,.19,.21);eye.scale.set(.11,.12,.105);
        piece(chain[0],wire([[side*.38,-.18,.36],[side*.50,-.05,.17],[side*.46,.16,-.15],[side*.34,.23,-.38]],.052),glow);
      }
      const lip=piece(chain[0],hoop(.42,.085),red,0,0,.42);
      for(let j=0;j<9;j++){const a=tau*j/9;const fang=piece(lip,plate([[-.05,0],[.05,0],[0,-.15]],.04),glow,.31*Math.sin(a),.31*Math.cos(a),.06);fang.rotation.z=-a;}
      const jaw=motif(chain[0],2,(p,i)=>{const side=i?1:-1;p.position.set(side*.23,-.05,.17);
        const cheek=piece(p,plate([[0,-.10],[.19,-.24],[.81,-.12],[.95,.15],[.46,.07],[.14,.24]],.18),iron);
        cheek.rotation.y=side*.95;
        for(let j=0;j<3;j++)piece(cheek,plate([[-.04,0],[.09,0],[.04,.19]],.055),glow,.28+j*.2,.10+j*.012);
        return p;});
      // A bloody wake: thick drips gather under the body and fall as it swims.
      const wetSkin=wet('#78101f','#ff2f4a');
      const wake=[2,3,4,5,6,7,8,9].map(i=>dripSet(chain[i],1,()=>[0,-.12,0],wetSkin)[0]);
      return {group,chain,jaw,wake,skin:new LampreyBody(group,chain)};
    },
    update({group,chain,jaw,wake,skin},t,reach,hit){
      const gape=ease(.47,.71,t)*(1-ease(.71,.80,t));
      jaw.forEach((p,i)=>{const side=i?1:-1;p.scale.x=side;p.rotation.y=side*(.73+gape*.91);p.rotation.z=side*gape*.21;});
      const f=ease(.04,.78,t);
      const path=u=>Math.sin(u*tau*1.1)*1.35*Math.sin(Math.PI*Math.min(1,Math.max(0,u)));
      group.scale.y=breathe(t);
      chain.forEach((p,i)=>{const station=f-i*.31/reach;
        // Uncoil successive vertebrae through the launch point. On short
        // casts the old negative station put the entire tail behind the caster.
        const u=Math.max(0,station);
        p.visible=i===0||station>0;
        p.position.set(path(u),1.20+.37*Math.sin(u*tau*2.4),u*reach);
        p.rotation.y=Math.atan2(path(u+.01)-path(u-.01),.02*reach);p.scale.setScalar(breathe(t));
      });
      // Pitch the oral disc up during anticipation, then bite down at the target.
      const rise=ease(.25,.65,t), bite=ease(.71,.79,t);
      chain[0].rotation.x=-.76*rise + .94*bite;
      skin.follow(breathe(t));
      wake.forEach((d,k)=>{const p=chain[k+2];d.p.visible=p.visible&&t<.9;
        if(d.p.visible)runDrip(d,t,.12+.065*k,.16,.42+.1*(k%3),-(p.position.y+.12),1.85);});
      if(t>.05&&t<.78)hit('body',path(f),f*reach,1.23);
      if(t>.77&&t<.83)hit('bite',0,reach,1.55);
    }},
  {id:'ventricle-bellows',reliefScale:.58,label:'Ventricle Bellows',hint:'A suspended double chamber contracts twice, driving successive pressure rings.',cast:'zone',range:14,radius:3.6,duration:2.4,
    build(g){
      const [red,iron,glow]=palette(), heart=joint(g,0,1.5), flesh=bead();
      const lobes=[];
      for(const s of [-1,1]){const lobe=joint(heart,s*.30);lobes.push(lobe);const half=piece(lobe,flesh,red,s*.17,0);half.scale.set(.57,.94,.65);half.rotation.z=-s*.32;
        piece(lobe,wire([[s*.14,-.36,.51],[s*.59,-.02,.57],[s*.37,.26,.67],[s*.29,.43,.55]],.053),red);
        const neck=piece(heart,wire([[s*.42,.52,0],[s*.56,1.12,0],[s*.27,1.36,.04]],.16),iron);
        piece(lobe,wire([[s*.35,.29,.42],[s*.38,.19,.62],[s*.2,-.14,.56],[s*.09,-.53,.41]],.042),glow);}
      const artery=wire([[-.22,.18,.51],[-.49,.65,.39],[-.47,1.16,.21],[-.15,1.46,.08],[.31,1.32,-.13],[.46,1.05,-.28]],.19);
      piece(heart,artery,red);
      piece(heart,wire([[-.29,.56,.48],[-.76,.69,.36],[-.88,.98,.28]],.135),iron);
      for(const side of [-1,1])piece(heart,wire([[0,-.88,.23],[side*.26,-.46,.51],[side*.39,-.3,.60],[side*.36,-.01,.67]],.042),iron);
      const hoops=motif(g,2,(p,i)=>{const ring=piece(p,hoop(1,.034),i?glow:red);ring.rotation.x=Math.PI/2;
        const second=piece(p,hoop(.93,.024),i?red:glow,0,.07);second.rotation.x=Math.PI/2;return p;});
      const jets=[-1,1].map(s=>{
        const p=joint(g),path=[[s*.57,1.35,0],[s*1.16,1.14,.25],[s*1.49,.58,.35],[s*1.72,.18,.44]];
        const fluid=piece(p,wire(path,.115),red);
        const bolus=piece(g,droplet(),glow);return {p,fluid,bolus,s};});
      return {heart,hoops,lobes,jets};
    },
    update({heart,hoops,lobes,jets},t,r,hit){
      const starts=[.28,.59],beat=starts.reduce((n,b)=>n+Math.sin(ease(b-.09,b+.13,t)*Math.PI),0);
      heart.scale.setScalar(breathe(t)*1.13);heart.rotation.y=.27+.33*Math.sin(t*5);heart.position.y=1.36+beat*.08;
      lobes.forEach((lobe,i)=>{const b=starts[i],press=ease(b-.13,b+.02,t)*(1-ease(b+.025,b+.17,t)),s=i?1:-1;
        lobe.scale.set(1.19-.82*press,1+.20*press,1-.51*press);lobe.position.x=s*(.42-.14*press);
        const {p,fluid,bolus}=jets[i],flow=ease(b-.045,b+.16,t),tail=ease(b+.12,b+.26,t);
        p.visible=flow>.001&&tail<.999;fluid.geometry.setDrawRange(0,Math.floor(fluid.geometry.index.count*flow/3)*3);
        p.scale.setScalar(1-.36*tail);
        bolus.visible=flow>.001&&flow<.999;bolus.position.set(s*(.57+flow*1.15),1.35-1.17*flow,.44*flow);
        bolus.scale.set(.26,.43,.26);bolus.rotation.z=s*.64;
      });
      hoops.forEach((p,i)=>{const b=starts[i],wave=ease(b,b+.24,t),radius=wave*3.45;
        p.visible=t>=b&&t<b+.26;p.position.y=.12+.05*i;p.scale.set(radius,1,radius);
        if(p.visible)for(let j=0;j<14;j++){const a=j*tau/14;hit('pulse'+i,Math.sin(a)*radius,Math.cos(a)*radius,.85);}
      });
    }},
  {id:'carmine-pennon',reliefScale:.42,residueCount:4,contactScale:.43,label:'Carmine Pennon',hint:'A blood-red standard unfurls from its mast and cuts a sweeping half-circle.',cast:'zone',range:14,radius:3.4,duration:1.85,
    // A standard soaked in blood. The cloth darkens from fresh crimson at the
    // hoist to clotted black at the fly, its hem sheds thick drips, and the
    // sweep flings spatter off the arc in ballistic droplets.
    build(g){
      const [,iron,glow]=palette(), fresh=wet('#ffffff','#5a0710'), skin=wet('#78101f','#ff2f4a');
      const mast=joint(g), cloth=joint(mast,0,1.45);
      piece(mast,turned([[.14,0],[.10,.45],[.07,2.97],[.16,3.03],[0,3.5]]),iron);
      const upper=[],lower=[];
      for(let i=0;i<=18;i++){const x=i*3.15/18,z=.19*Math.sin(x*3.5);
        upper.push([x,1.34-.11*x,z]);lower.push([x,.15+.11*x+(i>13?.12*(i-13):0),z]);}
      const clothMesh=piece(cloth,ribbon(upper,lower),fresh),clothVerts=clothMesh.geometry.attributes.position,base=new Float32Array(clothVerts.array);
      const fresh0=new Color('#e8223c'),clot0=new Color('#2c050c'),shade=new Color(),colors=[];
      for(let j=0;j<clothVerts.count;j++){const x=base[j*3],y=base[j*3+1],u=x/3.15;
        shade.copy(fresh0).lerp(clot0,Math.min(1,Math.max(0,u*1.15-.1+.25*Math.sin(x*7+y*5)*u)+(1.3-y)*.12));colors.push(shade.r,shade.g,shade.b);}
      clothMesh.geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
      fresh.vertexColors=true;
      const hemDrips=dripSet(cloth,8,(i)=>{const k=2+i*2,[x,y,z]=lower[k];return [x,y-.02,z];},skin);
      const pennants=motif(cloth,5,(p,i)=>{const x=.51+i*.48;p.position.set(x,.25+x*.10,.18*Math.sin(x*3.5));
        piece(p,plate([[-.14,.06],[.15,.11],[.15,-.19],[-.02,-.82],[-.19,-.35]],.055),i%2?skin:iron);
        piece(p,wire([[.05,.01],[.037,-.24],[-.05,-.55]],.028),glow,0,0,.05);return p;});
      const tailsA=[],tailsB=[];
      for(let k=0;k<=28;k++){const f=k/28,a=-1.6+3.3*f,rad=2.78+.19*Math.sin(f*11);
        tailsA.push([Math.cos(a)*rad,.10,-Math.sin(a)*rad]);
        tailsB.push([Math.cos(a)*(rad-.40*Math.sin(f*Math.PI)),.10,-Math.sin(a)*(rad-.40*Math.sin(f*Math.PI))]);}
      const smear=piece(g,ribbon(tailsA,tailsB),skin);
      piece(cloth,wire(upper,.046),glow);
      // Spatter thrown tangentially off the sweep.
      const spatter=motif(g,22,(p,i)=>{const b=piece(p,droplet(),i%3?skin:glow);b.scale.set(.1,.17,.1);p.visible=false;return p;});
      return {mast,cloth,clothVerts,base,pennants,smear,hemDrips,spatter};
    },
    update({mast,cloth,clothVerts,base,pennants,smear,hemDrips,spatter},t,r,hit){
      const sweep=ease(.24,.79,t),whip=Math.sin(sweep*Math.PI),seconds=1.85;
      for(let j=0;j<clothVerts.count;j++){
        const k=j*3,x=base[k],u=x/3.15,phase=9*u-13*t;
        clothVerts.setXYZ(j,x,base[k+1]+u*.28*Math.sin(phase),base[k+2]+u*(.30+.48*whip)*Math.sin(phase-.7));}
      clothVerts.needsUpdate=true;
      pennants.forEach((p,i)=>{const u=(.51+i*.48)/3.15;p.rotation.x=.31+.68*Math.sin(u*9-t*13);p.rotation.z=whip*.43;});
      smear.geometry.setDrawRange(0,Math.floor(sweep*28)*6);smear.scale.setScalar(1-ease(.84,1,t));
      const angle=-1.6+ease(.24,.79,t)*3.3;
      mast.position.y=-2.9*(1-ease(0,.18,t))-2.9*ease(.84,1,t);mast.rotation.y=angle;cloth.scale.x=ease(.11,.32,t)*(1-ease(.80,.97,t));cloth.visible=cloth.scale.x>.001;cloth.rotation.x=.13*Math.sin(t*18);
      hemDrips.forEach((d,i)=>{d.p.visible=t>.2&&t<.86;
        if(d.p.visible)runDrip(d,t,.22+.045*i,.17,.45+.12*(i%3),-(mast.position.y+1.5),seconds);});
      spatter.forEach((p,i)=>{
        const f=.12+.84*i/21,release=.24+.55*f*1.0,tau_=Math.max(0,t-release)*seconds,a=-1.6+3.3*f;
        const rad=2.5+.25*Math.sin(i*2.3),speed=4.2+.9*(i%4),lift=1.2+.5*(i%3);
        const x=Math.cos(a)*rad+(-Math.sin(a))*speed*tau_*.55+Math.cos(a)*(.9+.2*(i%3))*tau_;
        const z=-Math.sin(a)*rad+(-Math.cos(a))*speed*tau_*.55-Math.sin(a)*(.9+.2*(i%3))*tau_;
        const y=1.05+lift*tau_-4.9*tau_*tau_;
        p.visible=t>release&&y>.03&&t<.98;
        if(p.visible)p.position.set(x,y,z);
      });
      if(t>.27&&t<.79)for(const d of [.8,2.52])hit('flag',Math.cos(angle)*d,-Math.sin(angle)*d,1.02);
    }},
  {id:'ruby-diving-bell',reliefScale:.62,label:'Ruby Diving Bell',hint:'A hollow bell of blood lifts into view, sealing the ground when it drops.',cast:'zone',range:16,radius:2.75,duration:1.95,
    // A bell of living blood. It hangs and beats (lub-dub) while its rim sheds
    // heavy drips; veins branch over the shell; on the drop it squashes into a
    // spreading pool and throws a crown of droplets. The pool outlives the bell.
    build(g){
      const [,iron]=palette(), skin=wet('#78101f','#ff2f4a'), clot=wet('#34070f','#7c1224'), glow=luminous('#ff6a74');
      const canopy=joint(g), profile=[[2.4,.1],[2.35,.34],[2.17,.45],[1.97,.9],[1.71,1.54],[1.13,2.08],[.42,2.37],[0,2.42]];
      // A cutaway between the front ribs leaves the submerged group in
      // view. The crown and sealing lip remain complete circles.
      const shell=new LatheGeometry(profile.slice(0,6).map(([r,y])=>new Vector2(r,y)),24,-tau*3/8,tau*3/4);
      piece(canopy,shell,skin);
      piece(canopy,turned(profile.slice(5),32),skin);
      // The lip is a thick meniscus bead; the crown is a viscous peak, not a ring.
      const rim=piece(canopy,hoop(2.37,.15),clot,0,.14);rim.rotation.x=Math.PI/2;
      const peak=piece(canopy,droplet(),skin,0,2.7);peak.scale.set(.3,.52,.3);
      // Veins branch over the shell and carry the pulse.
      for(let i=0;i<8;i++){const vein=joint(canopy);vein.rotation.y=(i+.5)*tau/8;
        const trunk=profile.slice(0,-1).map(([rad,y],k)=>[rad+.035,y,Math.sin(k*2.1+i*1.7)*.2*(1-k/8)]);
        piece(vein,wire(trunk,.07),clot);piece(vein,wire(trunk.map(([x,y,z])=>[x+.025,y,z]),.024),glow);
        for(const [k,dir] of [[2,1],[4,-1],[5,1]]){const [x,y,z]=trunk[k];
          piece(vein,wire([[x,y,z],[x+.05,y+.2,z+dir*.22],[x+.02,y+.34,z+dir*.5]],.038),clot);}
      }
      const glasses=[];
      for(let j=0;j<3;j++){const port=joint(canopy);port.rotation.y=j*tau/3;
        const frame=piece(port,hoop(.45,.12),clot,0,.91,2.04);frame.rotation.x=-.47;
        const glass=piece(frame,bead(),skin);glass.scale.set(.39,.39,.19);glasses.push(glass);
        piece(frame,wire([[-.29,-.1],[-.16,.22],[.12,.30]],.033),glow,0,0,.20);}
      const lip=dripSet(canopy,16,(i,n)=>{const a=i*tau/n+.2*Math.sin(i*5.3);return [Math.cos(a)*2.36,.1,Math.sin(a)*2.36];},skin);
      const drops=motif(g,10,(p,i)=>{piece(p,droplet(),i%2?skin:glow).scale.set(.45,.57,.45);return p;});
      // The pool that remains where the bell sat: raised meniscus, dark centre.
      const pool=piece(g,turned([[0,0],[.86,0],[.96,.05],[1.03,.15],[1.09,.03],[1.1,0]],48),clot,0,.03);
      const sheet=piece(g,turned([[0,.02],[.8,.03],[.93,.07]],48),skin,0,.04);
      pool.visible=sheet.visible=false;
      return {canopy,drops,lip,glasses,pool,sheet,peak};
    },
    update({canopy,drops,lip,glasses,pool,sheet,peak},t,r,hit){
      const R=2.75,seconds=1.95,drop=ease(.43,.57,t),beat=heartbeat(t*seconds*(1-.55*ease(.43,.57,t)));
      const land=Math.sin(Math.PI*ease(.54,.68,t));
      canopy.position.y=.12+1.12*(1-drop);canopy.rotation.y=.15*(t-.5);
      const body=breathe(t)*(1+.035*beat*(1-drop*.7));
      canopy.scale.set(body*(1+.1*land),body*(1-.16*land),body*(1+.1*land));
      peak.scale.y=.52+.2*beat;glasses.forEach(gl=>gl.scale.setScalar(.39*(1+.14*beat)));
      lip.forEach((d,i)=>{d.p.visible=t<.58;if(t<.58)runDrip(d,t,.04+.016*(i%6)+.012*(i%3),.2+.05*(i%4),.5+.14*(i%5),-(canopy.position.y+.1),seconds);});
      drops.forEach((p,i)=>{const a=i*tau/10, f=ease(.56,.85,t);
        const d=2.0+1.1*f;p.position.set(Math.cos(a)*d,.2+Math.sin(f*Math.PI)*(.65+(i%3)*.25),Math.sin(a)*d);
        p.scale.setScalar(Math.sin(f*Math.PI));p.rotation.z=-Math.cos(a)*f;});
      const spread=ease(.55,.74,t)*(1-ease(.9,1,t));
      pool.visible=sheet.visible=spread>.01;
      pool.scale.set(spread*R*1.05,1,spread*R*1.05);sheet.scale.set(spread*R*1.12,1+.4*Math.sin(t*40),spread*R*1.12);
      if(t>.54&&t<.63)hit('seal',0,0,2.75);
    }}
// Deep arterial panels with a red (never cream) rim: lamellae read as wet tissue, not flesh-pink.
].map(s=>({...s,element:'blood',accent:'#f76570',panelColors:['#33060e','#a8132b','#ff5d6b']}));

export const bloodSpells = authored.map(spell => sculpt(spell, reliquaries));
