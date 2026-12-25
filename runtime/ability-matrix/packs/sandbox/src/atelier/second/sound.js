import {field,drawField,stream} from './fields.js';
import {at,cos,gem,group,loop,orb,palette,phase,pi,plaque,revolve,series,show,sin,smooth,spell,TAU,window,wire} from './workshop.js';

const brass=()=>palette('sound','#68492f','#dcb967','#fffbc3',.75);
export const sound=[
  spell('hammered-interval','Hammered Interval','sound','A dulcimer lays four strings across the marked ground. Its mallets alternate from bass to treble.','#ffd68d','zone',16,3.3,2.85,
    root=>{
      const m=brass(),stand=group(root);
      const timber=palette('sound','#572e22','#a7734a','#e7be80',.08);
      const board=at(plaque(stand,timber[1],[[-2.96,-1.55],[-1.78,1.57],[1.78,1.57],[2.96,-1.55]],.46),0,.14,0);
      board.rotation.x=pi/2;
      for(const side of [-1,1]){
        // A recessed dark sound hole contrasts with the cut brass grille.
        const aperture=at(revolve(stand,timber[0],[[0,.01],[.34,.01],[.39,.0]],20),side*1.08,.389,-.02);
        wire(stand,timber[2],[[side*2.78,.40,-1.37],[side*2.26,.40,-.08],[side*1.69,.40,1.38]],.075);
        const rosette=at(loop(stand,m[1],.37,.052),aperture.position.x,.41,-.02);
        const bridge=at(plaque(stand,timber[0],[[-.14,0],[.15,0],[.12,.20],[0,.30],[-.12,.20]],2.10),side*1.37,.32,0);
        bridge.rotation.y=side*.08;
        for(let j=0;j<3;j++){
          const a=j*pi/3,petal=at(loop(stand,m[1],.25,.025),side*1.08,.423,-.02);
          petal.rotation.y=a;petal.scale.z=.39;
        }
        wire(stand,m[1],[[side*2.76,.36,-1.36],[side*2.41,.36,-.45],[side*1.64,.36,1.39]],.045);
      }
      for(const s of [-1,1])wire(stand,m[0],[[s*3.02,.14,-1.65],[s*2.7,.38,-.86],[s*1.75,.38,1.55]],.13);
      const strings=series(4,i=>{
        const w=2.7-i*.3,z=-1.2+i*.8;
        const line=wire(stand,m[2],series(28,j=>[-w+2*w*j/27,.43,z]),.048);
        line.userData.rest=line.geometry.attributes.position.array.slice();
        return line;
      });
      const hammers=[-1,1].map(s=>{
        const p=group(stand);wire(p,m[0],[[0,0,0],[-s*.43,.19,0],[-s*.98,.01,0]],.087);
        orb(p,m[1],-s*1.03,0,0,.29,.19,.23);return p;
      });
      const notes=series(4,i=>{
        const vibration=group(stand);
        stream(vibration,u=>[(u-.5)*(5.25-i*.52),.37+.45*sin(4*pi*u)**2,-1.20+i*.80],.19,'#ffd680',2.3);
        return vibration;
      });
      return {stand,strings,hammers,notes,waves:series(4,()=>field(root,'pluck','#ffda7e'))};
    },
    ({stand,strings,hammers,notes,waves},t,L,strike)=>{
      show(stand,window(t,0,1));stand.rotation.x=-.15;stand.position.y=.25;
      strings.forEach((w,i)=>{
        const due=.19+i*.16,v=phase(t,due,due+.17);
        const wave=phase(t,due-.015,due+.30),zLine=-1.2+i*.8;
        drawField(waves[i],0,zLine,2.8-i*.27,1.46,t,.94*sin(pi*wave),wave*1.26,.58+zLine*.18);
        waves[i].mesh.rotation.z=i%2===0?0:pi;
        show(notes[i],window(t,due-.025,due+.24));const positions=w.geometry.attributes.position,rest=w.userData.rest;
        const half=2.7-i*.3,direction=i%2===0?1:-1;
        const center=direction*(-.67+1.62*v);
        for(let j=0;j<positions.count;j++){
          const q=rest[j*3]/half,offset=q-center,envelope=Math.max(0,1-q*q);
          const moving=Math.exp(-18*offset*offset)*.64;
          const trailing=.14*sin((offset*3.7-v)*TAU)*Math.exp(-4*offset*offset);
          positions.setY(j,rest[j*3+1]+(moving+trailing)*envelope*sin(pi*phase(t,due-.03,due+.24)));
        }
        positions.needsUpdate=true;
        const z=-1.2+i*.8;
        if(t>=due&&t<due+.06)for(let k=-2;k<=2;k++)strike('note'+i,k*(2.7-i*.3)/2,z,.77);
      });
      hammers.forEach((h,j)=>{
        const i=t<.42+j*.1?j:j+2,due=.19+i*.16,s=j*2-1;
        const lift=Math.min(1,Math.abs(t-due)*7);
        const w=2.7-i*.30;
        at(h,s*(w+.28),.62+lift*.49,-1.2+i*.8);h.scale.setScalar(1.15);
        h.rotation.z=-s*lift*.94;
      });
    }
  ),
  spell('bent-note','Bent Note','sound','A brass horn throws a bowed note off-axis before it bends back to the selected point.','#e7cd7d','line',19,1.4,2.15,
    root=>{
      const m=brass(),horn=group(root),voice=group(root);
      const bell=revolve(horn,m[1],[[.10,-.6],[.14,-.12],[.26,.19],[.54,.44],[.79,.51],[.78,.57],[.55,.51],[.23,.27],[.1,-.3]],20);bell.rotation.x=pi/2;
      wire(horn,m[0],[[0,0,-.58],[.24,-.32,-.95],[.49,-.08,-1.15],[.13,.32,-1.02],[-.18,.36,-.8]],.12);
      for(let i=0;i<3;i++){const c=loop(voice,m[i===1?2:1],.78-i*.13,.063,pi*.13,pi*1.87);c.rotation.x=pi/2; c.position.z=-i*.28;}
      for(const s of [-1,1])stream(voice,u=>{
        const a=u*TAU*1.25+s*.45,r=.28+.58*u;
        return [r*cos(a),r*sin(a),.35-u*1.88];
      },.22,'#ffe28c',1.8);
      const trail=series(6,i=>{
        const wave=group(root);
        for(const side of [-1,1])stream(wave,u=>[side*(.30+.55*u),.74+.28*sin(u*pi),-.10-1.15*u],.21,'#ffcc78',2.2);
        return wave;
      });
      return {horn,voice,trail};
    },
    ({horn,voice,trail},t,L,strike)=>{
      const u=phase(t,.18,.84),x=3.08*sin(pi*u)**2,z=L*u;
      at(horn,-.76,1.09,1.15);horn.rotation.y=.59;show(horn,window(t,0,.58));
      at(voice,x,.87+.32*sin(u*TAU),z);
      voice.rotation.y=Math.atan2(3.08*pi*sin(2*pi*u),L);voice.rotation.z=.9*u;
      show(voice,(.65+.55*sin(pi*u))*window(t,.13,1));
      trail.forEach((w,i)=>{
        const d=(i+1)/7,arrival=.18+d*.66;
        at(w,3.08*sin(pi*d)**2,0,L*d);w.rotation.y=Math.atan2(3.08*pi*sin(2*pi*d),L);
        show(w,window(t,arrival-.035,arrival+.27));
      });
      if(t>.18&&t<.87)strike('bend',x,z,1.3);
    }
  ),
  spell('pedal-reeds','Pedal Reeds','sound','Organ pipes surface at five distinct stops down the lane and speak a broken chord.','#e7f8a2','line',17,1.5,2.55,
    root=>{
      const m=palette('sound','#455c56','#bfcf78','#fff6ba',.61);
      return series(5,(i)=>{
        const bank=group(root);
        for(let j=0;j<3;j++){
          const h=1.04+j*.59+i*.12,x=(j-1)*.56;
          at(revolve(bank,m[j%2],[[.1,0],[.21,.22],[.20,h],[.25,h+.08],[.15,h+.08],[.14,h-.14]],12),x,0,0);
          for(const face of [-1,1]){
            at(plaque(bank,m[0],[[-.125,0],[-.125,.17],[0,.26],[.125,.17],[.125,0]],.045),x,h*.6,face*.196);
            wire(bank,m[1],[[x-.13,h*.61,face*.21],[x,h*.61+.13,face*.24],[x+.13,h*.61,face*.21]],.035);
          }
          at(loop(bank,m[2],.212,.036),x,h-.095,0);
          at(loop(bank,m[1],.205,.038),x,.24,0);
        }
        at(plaque(bank,m[0],[[-.91,-.2],[-.81,.30],[.80,.30],[.92,-.2]],.50),0,.24,0);
        wire(bank,m[1],[[-.72,.12,-.31],[-.75,.39,-.3],[.74,.39,-.30],[.72,.12,-.31]],.054);
        const lip=group(bank);
        for(let j=0;j<3;j++){
          const w=at(loop(lip,m[j===2?1:2],.20,.030,pi*.10,pi*1.8), (j-1)*.56,1.05+j*.59+i*.12,0);
          w.rotation.y=j*.65;
          const note=group(lip,(j-1)*.56,1.11+j*.59+i*.12,0);
          stream(note,u=>[.18*sin(TAU*u),.78*u,.19*cos(TAU*u)],.16,'#e9ff9f',2.4);
        }
        const keys=series(5,j=>{
          const key=at(plaque(bank,m[j%2?0:2],[[-.095,-.27],[.095,-.27],[.095,.37],[-.095,.37]],.07),(j-2)*.23,.38,-.48);
          key.rotation.x=pi/2;return key;
        });
        return {bank,lip,keys};
      });
    },
    (r,t,L,strike)=>r.forEach(({bank,lip,keys},i)=>{
      const order=[0,2,1,4,3],due=.15+order[i]*.145,v=phase(t,due,due+.22),x=(i%2?1:-1)*.65,z=(i+1)*L/5;
      at(bank,x,0,z);show(bank,window(t,Math.max(0,due-.13),due+.29)); bank.scale.y*=.25+.75*smooth(phase(t,due-.105,due));
      keys.forEach((key,j)=>{key.rotation.x=pi/2+.30*sin(pi*phase(t,due+j*.01,due+.13+j*.01));});
      lip.scale.set(1+.18*v,1,1+.45*v);lip.position.y=.06+.56*v;
      if(t>=due&&t<due+.13)strike('stop'+i,x,z,1.55);
    })
  ),
  spell('skin-and-rim','Skin and Rim','sound','A bronze drum strikes the center, then its rim throws the reply in a circle.','#f8cf89','zone',18,3.2,2.4,
    root=>{
      const m=brass(),p=group(root);
      revolve(p,m[0],[[.08,.1],[.73,.24],[1.11,.61],[1.22,1.1],[1.18,1.2],[.01,1.2]],20);
      const head=group(p,0,1.20,0);
      const vellum=revolve(head,m[1],[[.008,.055],[.55,.048],[1.13,.03]],30);
      at(loop(head,m[2],1.13,.055),0,.05,0);
      const mallet=group(p,0,1.76,-.95);
      wire(mallet,m[0],[[0,.28,-.69],[0,.13,.10],[0,0,.88]],.09);
      orb(mallet,m[1],0,-.05,1.04,.25,.24,.26);
      for(let k=0;k<3;k++)at(loop(head,m[0],.31+.21*k,.021),0,.075,0);
      for(let j=0;j<3;j++)at(loop(p,m[1],.82+j*.14,.043),0,.35+.27*j,0);
      const rods=series(10,(i,a)=>{
        const s=group(p);s.rotation.y=a;wire(s,m[1],[[.82,.33,0],[.91,.45,0],[1.16,1.18,0]],.046);
        return at(orb(s,m[2],0,0,0,.105),1.17,1.25,0);
      });
      const skins=series(4,i=>{
        const membrane=group(head);
        stream(membrane,u=>{const a=TAU*u,r=.14+.205*i;return [r*cos(a),.075+.035*sin(3*a),r*sin(a)];},.11,'#ffebb5',2.5);
        return membrane;
      });
      return {p,head,rods,mallet,skins,drumTone:field(root,'clap','#ffd582'),roll:series(2,()=>loop(root,m[2],1,.073))};
    },
    ({p,head,rods,mallet,roll,skins,drumTone},t,L,strike)=>{
      const soundTime=t<.49?phase(t,.24,.48):t<.67?phase(t,.49,.67):phase(t,.67,.94);
      drawField(drumTone,0,0,3.72,3.72,t,sin(pi*soundTime)*.75,.16+.74*soundTime);
      show(p,window(t,0,.96));const pulse=phase(t,.25,.44);
      p.rotation.x=-.21;
      skins.forEach((o,i)=>{const f=phase(t,.24+.025*i,.45+.02*i);o.position.y=.60*sin(pi*f)*(1-f);});
      mallet.rotation.x=-.33+.75*sin(pi*phase(t,.10,.39)); show(mallet,window(t,.015,.52));head.scale.setScalar(1+.07*sin(pulse*pi*3));p.scale.y*=1-.18*sin(pulse*pi*2)*(1-pulse);
      rods.forEach((o,i)=>o.position.y=1.25+.16*sin((t*8+i*.37)*pi));
      if(t>.25&&t<.31)strike('skin',0,0,1.45);
      roll.forEach((o,i)=>{
        const due=.49+i*.17,v=phase(t,due,due+.24),r=1.05+2.05*v;
        at(o,0,.24+.26*sin(v*pi),0);show(o,r*window(t,due-.06,due+.34));
        if(t>due&&t<due+.24)for(let j=0;j<14;j++)strike('rim'+i,r*cos(j*TAU/14),r*sin(j*TAU/14),.78);
      });
    }
  ),
  spell('rest-scissors','Rest Scissors','sound','Two engraved blades close on crossing diagonals, opening a short silence before the second clap.','#e2fff6','zone',16,3.2,2.2,
    root=>{
      const m=palette('sound','#364d60','#9cd1cf','#efffe7',.7);
      const pair=[-1,1].map(s=>{
        const blade=group(root);
        const edge=plaque(blade,m[1],[[-.15,-1],[.21,-.8],[.34,.55],[.23,2.26],[-.07,3.12],[-.29,1.40]],.18);
        edge.rotation.x=pi/2;
        const grip=at(loop(blade,m[1],.61,.126),0,0,-1.42);
        grip.scale.x=.79;
        at(loop(blade,m[0],.47,.065),0,.055,-1.42).scale.x=.78;
        wire(blade,m[1],[[s*.41,0,-1.63],[s*.73,.05,-1.87],[s*.78,.09,-2.08]],.095);
        at(gem(blade,m[2],.24,.31),0,.15,-.14);
        for(let j=0;j<4;j++)wire(blade,m[0],[[-.15,.13,.48+j*.31],[.11,.13,.61+j*.31]],.036);
        return blade;
      });
      const echoes=series(2,i=>{
        const echo=group(root);
        for(const side of [-1,1]){
          stream(echo,u=>[side*2.55*u,.22+.50*sin(3*pi*u)**2,.64-.47*u],.31,'#b3ffde',2.28);
          wire(echo,m[i?1:2],[[0,.28,.20],[side*.56,.63,.43],[side*.96,.31,.53],[side*1.32,.71,.43],[side*1.77,.42,.18]],.055);
        }
        return echo;
      });
      // The sound the blades are cutting: a long waveform hung through the
      // cutting plane. It rings at full amplitude while the blades are open,
      // flat-lines to a straight thread as they close (the rest), and
      // returns when they part.
      const wave=group(root),amp=group(wave);
      stream(amp,u=>[(u-.5)*5.8,.78*sin(11*pi*u),0],.95,'#e2fff6',2.8);
      stream(amp,u=>[(u-.5)*5.8,-.52*sin(7*pi*u+1.1),.1],.62,'#b3ffde',2.2);
      stream(amp,u=>[(u-.5)*5.8,.78*sin(11*pi*u),0],.34,'#ffffff',4.2);
      return {pair,echoes,cut:field(root,'clap','#b8e5e2'),wave,amp};
    },
    ({pair,echoes,cut,wave,amp},t,L,strike)=>{
      const c=t<.59?phase(t,.26,.52):phase(t,.71,.99);
      const silence=smooth(phase(t,.2,.34))-smooth(phase(t,.4,.66))+smooth(phase(t,.69,.78));
      at(wave,0,1.55,-.55);wave.scale.set(1.25,1.3,1.3);show(wave,window(t,0,.99));amp.scale.y=Math.max(.025,1-.975*silence);
      drawField(cut,0,.16,3.88,2.8,t,sin(pi*c)*.61,.18+.72*c);
      echoes.forEach((e,j)=>{
        const due=j?.76:.31,v=phase(t,due,due+.17);
        at(e,0,.63+v*.50,.76+v*1.12);show(e,window(t,due-.05,due+.24)*(.52+v));
      });
      pair.forEach((p,i)=>{
      const sign=i*2-1,close=smooth(phase(t,.2,.34))-smooth(phase(t,.4,.66))+smooth(phase(t,.69,.78));
      const a=sign*(.91-.82*close);at(p,0,1.13+i*.14,-.55);p.rotation.set(-.24,a,0,'YXZ');show(p,window(t,0,.99));
      if((t>.24&&t<.35)||(t>.71&&t<.81))for(let j=0;j<5;j++){
        const d=j*.65;strike(t<.5?'clap':'encore',sin(a)*d,cos(a)*d-.55,.78);
      }
      });
    }
  )
];
