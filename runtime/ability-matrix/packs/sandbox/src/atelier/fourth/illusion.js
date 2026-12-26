import { theatreMask } from './TheatreMask.js';
import { courtCard } from './courtCards.js';
import { sculpt } from '../sculpture/surface.js';
import { reliquaries } from '../sculpture/reliquaries.js';
import { forgedBlock } from '../stock.js';
import {PlaneGeometry, ShaderMaterial, DoubleSide} from 'three';
import {LAYER} from '../../core/Layers.js';
import {enamel,luminous,piece,joint,plate,hoop,wire,bead,motif,tau,ease,breathe} from './forms.js';

const palette=()=>[enamel('#365864','#87d2d6'),enamel('#af7797','#ffc0d9'),luminous('#a5f7e6'),luminous('#ffc2db')];
const authored=[
  {id:'venetian-wink',contactScale:.41,label:'Venetian Wink',hint:'Layered mirror slats part around a wandering iris. Its eyelids snap together at the mark.',cast:'zone',range:14,radius:2.55,duration:1.85,
    build(g){
      const [teal,rose,mint,pink]=palette(),root=joint(g), iris=joint(root,0,0,.35);
      const glass=piece(iris,bead(),teal);glass.scale.set(.90,.89,.40);
      const bezel=piece(iris,hoop(.82,.095),rose,0,0,.20);
      const inner=piece(iris,hoop(.61,.045),mint,0,0,.32);
      const pupil=piece(iris,plate([[0,-.56],[.21,-.13],[.17,.27],[0,.57],[-.20,.18],[-.18,-.18]],.1),enamel('#131026','#6f4d83'),0,0,.43);
      const glint=piece(iris,bead(),pink,-.19,.29,.48);glint.scale.set(.13,.15,.06);
      const sweep=wire([[-2,0,0],[-1.1,.71,.15],[0,.99,.22],[1.10,.71,.15],[2,0,0]],.13);
      const lips=[-1,1].map(sign=>{const lid=joint(root,0,0,.3);lid.scale.y=sign;
        piece(lid,sweep,rose);piece(lid,wire([[-2,0,0],[-1,.63,.22],[0,.84,.28],[1,.63,.22],[2,0,0]],.048),mint);
        const slats=motif(lid,5,(p,i)=>{const x=(i-2)*.62,curve=.93*Math.sqrt(1-(x/1.74)**2);
          p.position.set(x,curve,-.18+i%2*.17);
          piece(p,plate([[-.38,-.31],[.24,-.40],[.49,.26],[.11,.52],[-.32,.35]],.15),i%2?rose:teal);
          piece(p,wire([[-.32,.23],[.1,.40],[.38,.25]],.038),pink,0,0,.115);return p;});
        return {lid,slats,sign};});
      const time={value:0};
      const refraction=new ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,toneMapped:false,side:DoubleSide,
        uniforms:{uTime:time},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:`varying vec2 vUv;uniform float uTime;
          void main(){vec2 q=vUv*2.-1.;float rim=1.-smoothstep(.68,1.,length(q));
            float phase=fract(vUv.x*5.);float lip=smoothstep(.06,.20,phase)*(1.-smoothstep(.77,.98,phase));
            float shear=sin(floor(vUv.x*5.)*.92-uTime*8.);
            float window=rim*lip*(.4+.6*abs(shear));if(window<.01)discard;
            gl_FragColor=vec4(.5+.44*shear,.5-.27*shear,window,window);}`});
      const proxy=piece(root,new PlaneGeometry(4.4,2.55),refraction,0,0,.7);proxy.layers.set(LAYER.DISTORTION);
      proxy.onBeforeRender=(renderer,scene,camera)=>{refraction.colorWrite=camera.layers.mask===(1<<LAYER.DISTORTION);};
      const tracks=motif(g,5,(p,i)=>{piece(p,plate([[-.17,0],[.13,0],[.32,1.32],[-.07,1.62]],.05),i%2?teal:rose).rotation.x=-Math.PI/2;
        piece(p,wire([[0,.11,0],[.17,.12,-.67],[.21,.15,-1.37]],.041),i%2?mint:pink);return p;});
      return {root,iris,lips,time,tracks};
    },
    update({root,iris,lips,time,tracks},t,r,hit){
      time.value=t;
      tracks.forEach((p,i)=>{const start=.54+i*.026,press=ease(start,start+.08,t);p.visible=press>.001;
        p.position.set((i-2)*.65,.11,.57);p.scale.setScalar(press*(1-ease(.85,1,t)));});
      const open=ease(.05,.24,t)*(1-ease(.46,.59,t)+ease(.65,.8,t));
      root.position.y=1.57;root.rotation.y=Math.PI+.15+.18*Math.sin(t*5);root.scale.setScalar(breathe(t));
      iris.position.x=Math.sin(t*7-.8)*.43;iris.rotation.y=.32*Math.sin(t*8);iris.scale.set(1,.11+.89*open,1);
      for(const {lid,slats,sign} of lips){
        lid.scale.y=sign*(.10+.9*open);
        slats.forEach((p,i)=>{const phase=ease(.06+i*.033,.22+i*.033,t)*(1-ease(.46+i*.022,.56+i*.022,t)+ease(.65+i*.022,.76+i*.022,t));p.rotation.x=sign*(.20+phase*1.13);p.position.x=(i-2)*.62+(i%2?1:-1)*.17*Math.sin(t*8+i);p.position.z=.18+.19*Math.sin(t*6+i*.54);});
      }
      if(t>.57&&t<.68)hit('blink',0,0,2.55);
    }},
  {id:'painted-ladies',reliefScale:.43,residueCount:4,contactScale:.52,label:'Painted Ladies',hint:'Three mirrored butterflies drift into separate lanes and fold into slicing profiles.',cast:'line',range:15,radius:1.1,duration:2.2,
    build(g){
      const [teal,rose,mint,pink]=palette(),upper=plate([[0,0],[.27,.34],[.99,.56],[1.22,.38],[1.06,-.14],[.61,-.32],[.19,-.28]],.045),
      lower=plate([[.07,-.23],[.64,-.28],[.82,-.64],[.57,-.91],[.25,-.77],[.05,-.41]],.045);
      return motif(g,3,(body,i)=>{
        const wings=[-1,1].map(s=>{const flap=joint(body),w=joint(flap);w.scale.x=s;
          piece(w,upper,i===1?rose:teal);piece(w,lower,i===1?teal:rose);
          const eye=piece(w,hoop(.13,.035),i===1?mint:pink,.76,.12,.074);eye.scale.y=.68;
          piece(w,wire([[.08,-.09],[.47,.19],[.97,.39]],.021),mint,0,0,.08);return flap;});
        for(const sign of [-1,1])piece(body,wire([[0,.01],[sign*.12,.33],[sign*.32,.58],[sign*.39,.49]],.028),mint,0,0,.09);
        const thorax=piece(body,bead(),rose,0,-.23);thorax.scale.set(.10,.48,.11);
        wings.forEach((w,j)=>{const side=j?1:-1, tail=joint(w,side*.38,-.65);
          piece(tail,wire([[0,0],[side*.09,-.26],[side*.33,-.65],[side*.35,-.89]],.052),i===1?rose:teal);
          const gem=piece(tail,bead(),i===1?mint:pink,side*.35,-.89);gem.scale.set(.11,.16,.08);
          const eye=piece(w,hoop(.25,.044),i===1?mint:pink,side*.75,.15,-.095);eye.scale.y=.74;});
        const print=joint(g);
        for(const side of [-1,1]){const petal=piece(print,upper,i===1?rose:teal,0,.13);petal.rotation.x=-Math.PI/2;petal.scale.x=side;}
        return {body,wings,print};});
    },
    update(butterflies,t,reach,hit){
      butterflies.forEach(({body,wings,print},i)=>{const u=ease(.035*i,.76+i*.045,t),offset=(i-1)*2.1;
        const x=offset*Math.sin(u*Math.PI/2)+.29*Math.sin(u*tau*1.65+i);
        body.position.set(x,.95+.72*Math.sin(u*Math.PI)+.21*Math.sin(u*11+i),u*reach);const dive=ease(.45+.06*i,.66+.06*i,t),land=ease(.68+.04*i,.8+.04*i,t);
        body.rotation.x=-.78+.54*dive;body.rotation.z=(i-1)*(.17+.80*Math.sin(u*Math.PI))+.28*Math.sin(u*8);
        body.position.y+=.72*Math.sin(dive*Math.PI)-.40*land;
        print.visible=land>.001;print.position.set(offset,.10,reach);print.scale.setScalar(land*(1-ease(.84,.99,t)));
        body.scale.setScalar(breathe(t));wings.forEach((w,j)=>w.rotation.y=(j?1:-1)*((1-dive)*(.32+.69*Math.sin(t*31+i)) + dive*(1.48-.72*land)));
        if(u>.03&&u<.99)hit('wing'+i,x,u*reach,1.04);
      });
    }},
  {id:'three-card-omen',reliefScale:.52,contactScale:.69,label:'Three-Card Omen',hint:'Watch the crowned card as three cards trade places. Its final landing strikes.',cast:'zone',range:13,radius:2.6,duration:2.35,
    build(g){
      const [teal,rose,mint,pink]=palette(), card=plate([[-.43,-.73],[.43,-.73],[.51,-.62],[.51,.62],[.43,.73],[-.43,.73],[-.51,.62],[-.51,-.62]],.085);
      const cards=motif(g,3,(p,i)=>{piece(p,card,i===0?rose:teal);
        courtCard(p,i);
        const back=piece(p,hoop(.23,.042),i===0?pink:mint,0,0,-.099);back.scale.y=1.65;
        return p;});
      const royal=joint(g), tines=motif(royal,5,(p,i)=>{
        const a=tau*i/5;p.position.set(.53*Math.sin(a),0,.53*Math.cos(a));p.rotation.y=a;
        piece(p,plate([[-.33,0],[.33,0],[.35,.25],[.11,.55],[0,.88],[-.18,.48],[-.34,.27]],.075),i%2?teal:rose);
        piece(p,wire([[-.28,.22],[-.03,.67],[0,.78],[.18,.34]],.042),i%2?mint:pink,0,0,.073);return p;});
      return {cards,royal,tines};
    },
    update({cards,royal,tines},t,r,hit){
      const left=[-1,0,1],middle=[1,-1,0],right=[0,1,-1],a=ease(.18,.38,t),b=ease(.39,.59,t),drop=ease(.67,.78,t);
      cards.forEach((p,i)=>{const x=(left[i]+(middle[i]-left[i])*a+(right[i]-middle[i])*b)*1.55;
        p.position.set(x,1.34+.52*Math.sin((a+b)*Math.PI)*(i===1?-1:1)-drop*(i?0:1.11),.38*Math.sin((a+b)*Math.PI)*(i===1?1:-1));
        // Bank into each exchange without turning the entire hand edge-on.
        p.rotation.y=Math.PI+.58*Math.sin((a+b)*Math.PI)*(i===1?-1:1);p.rotation.x=i?0:-drop*Math.PI/2;p.rotation.z=(i-1)*.08*(1-a);
        p.scale.setScalar(1.23*breathe(t)*(i?1-ease(.61,.78,t):1+.48*drop));
      });
      const pop=ease(.71,.82,t);royal.visible=pop>.001;royal.position.set(cards[0].position.x,.18,0);
      royal.scale.setScalar(pop*(1-ease(.9,1,t))*1.28);royal.rotation.y=pop*.78;
      tines.forEach((p,i)=>p.rotation.x=(1-pop)*1.51+.11*Math.sin(i+pop*5));
      if(t>.75&&t<.84)hit('royal',cards[0].position.x,0,1.85);
    }},
  {id:'impossible-stair',contactScale:.38,label:'Impossible Stair',hint:'An impossible stair assembles over two crossing arcades. From the far landing, its tiled floor unzips and falls.',cast:'line',range:14,radius:1.55,duration:2.55,
    build(g){
      const [teal,rose,mint,pink]=palette();
      const voussoir=plate([[-1.25,-1.12],[-1.25,.18],[1.25,.18],[1.25,-1.12],[.85,-1.12],[.84,-.51],[.50,-.23],[0,-.12],[-.50,-.23],[-.84,-.51],[-.85,-1.12]],.26);
      const inlay=wire([[-1.04,-1.02],[-1.01,-.46],[-.59,-.10],[0,.02],[.59,-.10],[1.01,-.46],[1.04,-1.02]],.046);
      const tile=plate([[-.72,-.09],[.52,-.09],[.72,.16],[-.51,.16]],.88);
      return motif(g,8,(frame,i)=>{
        const landing=joint(frame), pair=[-1,1].map(side=>{const p=joint(landing,side*.57);piece(p,tile,(i+(side+1)/2)%2?rose:teal);
          piece(p,wire([[-.51,.18,-.47],[.71,.18,-.47]],.045),i%2?mint:pink);return p;});
        const arch=joint(landing);
        if(i%2===1){
          piece(arch,voussoir,i%4===1?teal:rose);piece(arch,inlay,i%4===1?pink:mint,0,0,-.17);
          const post=piece(arch,plate([[-.11,0],[.11,0],[.20,.41],[0,.73],[-.20,.41]],.2),i%4===1?rose:teal,-1.12,.20);
        }
        return {frame,landing,pair,arch};});
    },
    update(stairs,t,reach,hit){
      stairs.forEach(({frame,landing,pair,arch},i)=>{
        const f=(i+1)/8,appear=ease(i*.036,i*.036+.13,t),start=.43+(7-i)*.049,fall=ease(start,start+.105,t),fracture=ease(start+.06,start+.23,t);
        const x=Math.sin(i*.78)*.75;frame.position.set(x,(.68+i*.27)*(1-fall)+.15,reach*f);
        frame.visible=appear>.001&&fracture<.995;frame.scale.setScalar(Math.max(.001,appear*(1-fracture*.8)));
        // Two narrow flights frame an open central shaft. Retain the
        // original wavy contact line when they drop back together.
        const split=1-fall;
        frame.position.x=x*(1-.82*split);
        landing.rotation.y=(.72-.5*split)*Math.sin(i*1.03)+.22*(1-appear);landing.rotation.z=(1-appear)*.72;
        arch.position.x=(i%4===1?1:-1)*split;
        arch.scale.x=1-.68*split;
        arch.rotation.y=i%4===1?.13:Math.PI*.48;arch.scale.y=.74+.22*i;arch.rotation.z=fracture*.56;
        pair.forEach((p,j)=>{const side=j?1:-1;p.scale.x=1-.48*split;p.position.x=side*(.57+.43*split+fracture*.72);p.position.y=fracture*(j?.35:-.18);p.rotation.z=side*fracture*1.22;p.rotation.x=side*.2*fracture;});
        if(t>=start+.084&&t<start+.15)hit('tread'+i,x,reach*f,1.55);
      });
    }},
  {id:'borrowed-faces',label:'Borrowed Faces',hint:'Two theatrical masks circle the mark, then meet face to face at its center.',cast:'zone',range:16,radius:2.4,duration:2.05,
    build(g){
      const [teal,rose]=palette();
      const plume=plate([[0,0],[.12,.52],[.38,.76],[.29,.22]],.09);
      const masks=motif(g,2,(p,i)=>{
        theatreMask(p,i?1:-1);
        for(const side of [-1,1]){
          const leaf=piece(p,plume,i?rose:teal,side*.49,.65);
          leaf.scale.x=side;
        }
        return p;
      });
      const composite=joint(g);
      theatreMask(composite,0);
      for(const side of [-1,1]){
        const leaf=piece(composite,plume,side>0?teal:rose,side*.49,.65);
        leaf.scale.x=side;
      }
      return {masks,composite};
    },
    update({masks,composite},t,r,hit){
      const merge=ease(.61,.73,t),unmask=ease(.85,.99,t);
      composite.visible=merge>.001&&unmask<.999;composite.position.set(0,2.83+.13*Math.sin(merge*Math.PI),.45);
      composite.scale.setScalar(.98*merge*(1-unmask));composite.rotation.y=Math.PI+.17-.53*(1-merge);

      const wind=ease(.06,.52,t),collapse=ease(.53,.68,t),d=2.05*(1-collapse)+.24;
      masks.forEach((p,i)=>{const a=i*Math.PI+wind*3.5;
        // The near mask rises over the mark as it crosses the sightline.
        const lift=Math.max(collapse,Math.max(0,-Math.cos(a))**4);
        p.position.set(Math.sin(a)*d,1.34+.21*Math.sin(2*a)+1.6*lift,Math.cos(a)*d);
        const rebound=ease(.68,.84,t);p.position.x+=(i?1:-1)*rebound*.85;
        p.position.y+=rebound*.42;p.rotation.y=(a+Math.PI*collapse)*(1-rebound)+(Math.PI+.28)*rebound;
        p.rotation.z=.15*Math.sin(a)+(i?1:-1)*.28*rebound;
        p.scale.setScalar((1-.22*lift)*breathe(t)*(1-ease(.61,.75,t)));});
      if(t>.64&&t<.72)hit('kiss',0,0,2.4);
    }}
].map(s=>({...s,element:'illusion',accent:'#eda4d3'}));

export const illusionSpells = authored.map(spell => sculpt(spell, reliquaries));
