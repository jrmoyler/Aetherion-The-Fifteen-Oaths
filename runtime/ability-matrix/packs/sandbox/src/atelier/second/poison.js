import { poisonSurface } from '../surfaces/poison.js';
import {LatheGeometry,Mesh,Vector2} from 'three';
import {stream} from './fields.js';
import {bubblePool,drawPool,spine,taper,teardrop} from './poisonKit.js';
import {at,cos,gem,group,loop,orb,palette,phase,pi,plaque,revolve,series,sheet,show,sin,smooth,spell,TAU,window,wire} from './workshop.js';

const gall=()=>palette('poison','#50432b','#a4bd37','#e9fd72',.25);
// Boiling-pool finish: near-black green body, acid-green skin, pale venom highlight.
const brew=()=>palette('poison','#142210','#6fb52a','#d6ff5c',.1);
// Two rising wisps of caustic fume that twist about the pool; scaled by the cast clock.
function fumes(parent,color,radius=.36,height=1.5){
  return series(2,(j,a)=>{
    const plume=group(parent,.3*radius*cos(a),0,.3*radius*sin(a));
    stream(plume,u=>{const w=u*TAU*.9+a+j,r=radius*(.35+.65*u);return [cos(w)*r,.1+height*u,r*sin(w)];},.34,color,.7);
    return plume;
  });
}
function driftFumes(list,t,start,end,time){
  const lift=phase(t,start,start+.22),fade=1-smooth(phase(t,end-.16,end));
  list.forEach((p,j)=>{p.rotation.y=time*(.9+.3*j)+j*2;p.scale.set(1,Math.max(.002,lift*fade),1);p.visible=lift*fade>.01;});
}
export const poison=[
  spell('gall-retort','Gall Retort','poison','A crooked retort boils and spits three beads of gall onto successively farther marks.','#c5e650','line',17,1.45,2.8,
    root=>{
      const m=gall(),flask=group(root);
      revolve(flask,m[0],[[.13,.05],[.52,.18],[.74,.61],[.61,1.02],[.27,1.26],[.16,1.4]],18);
      wire(flask,m[1],[[0,1.3,0],[0,1.9,.12],[0,2.08,.47],[0,1.91,.89]],.15);
      at(loop(flask,m[2],.68,.055),0,.74,0);
      return {flask,drops:series(3,i=>{
        const pod=group(root),pool=group(root);
        // A heavy bead of gall: round belly, pinched neck trailing behind it.
        const bead=teardrop(pod,m[2],.27);bead.rotation.x=-pi/2;bead.position.z=-.16;
        orb(pod,m[1],0,.34,-.13,.13);
        for(const side of [-1,1])stream(pod,u=>[side*.17*sin(pi*u),.21+.23*sin(pi*u)-u*.91,-.08-.86*u],.18,'#c8fa51',1.8);
        const bp=bubblePool(pool,brew(),{count:11,radius:.84,seed:i+2,height:.03});
        const smoke=fumes(pool,'#a9d94a',.4,1.7);
        const splash=group(root);
        for(let j=0;j<5;j++){
          const a=j*TAU/5;
          stream(splash,u=>{const r=.21+.58*u;return [r*cos(a),.13+(.61+.18*(j%2))*sin(pi*u),r*sin(a)];},.20,'#c7fc5e',2.2);
          orb(splash,m[j%2?1:2],.72*cos(a),.44+(j%2)*.19,.72*sin(a),.093,.14,.085);
        }
        return {pod,pool,splash,bp,smoke};
      }),froth:(()=>{
        // Bubbles blown from the spout tip; the puddle disc itself stays hidden.
        const f=bubblePool(flask,brew(),{count:7,radius:.34,seed:11,height:1.93});
        f.group.position.set(0,0,.89);f.disc.visible=false;f.rim.visible=false;return f;
      })()};
    },
    ({flask,drops,froth},t,L,strike)=>{
      at(flask,-.74,0,.95);flask.rotation.y=.35;flask.rotation.x=.07*sin(t*TAU*6);show(flask,window(t,0,.9));
      // The retort is at a rolling boil: bubbles swell and burst at its spout.
      drawPool(froth,window(t,0,.5),t*2.8);
      drops.forEach(({pod,pool,splash,bp,smoke},i)=>{
        const start=.15+i*.16,v=phase(t,start,start+.29),z=L*(i+1)/3,x=[-.86,.95,0][i];
        drawPool(bp,smooth(phase(t,start+.27,start+.40)),t*2.8);
        driftFumes(smoke,t,start+.3,.99,t*2.8);
        at(pod,-.48*(1-v)+x*v,1.72*(1-v)+1.85*sin(pi*v)+.12,1.55+(z-1.55)*v);
        pod.rotation.x=.36+v*pi*.8;show(pod,window(t,start-.04,start+.33));
        at(pool,x,.025,z);show(pool,window(t,start+.286,.99));
        const impact=phase(t,start+.268,start+.42);
        at(splash,x,.08,z);show(splash,window(t,start+.255,start+.45)*(.57+.63*impact));
        if(t>start+.27&&t<start+.35)strike('droplet'+i,x,z,1.47);
      });
    }
  ),
  spell('adder-fan','Adder Fan','poison','Five enameled fangs open like a folding fan and rake from left to right.','#d7e978','zone',17,3.4,2.2,
    root=>{
      const m=palette('poison','#2c2036','#8fc03a','#f4efb0',.3),pools=brew();
      const hinge=group(root,0,.84,-.78);hinge.rotation.x=-.38;
      // The venom gland the five fangs are rooted in.
      at(gem(hinge,m[0],.40,.46,0,8),0,.04,0);
      const fangs=series(5,(i)=>{
        const rib=group(hinge),len=1+.04*Math.sin(i*2.1);
        // A recurved adder fang: heavy base, long taper, hooked tip, ivory enamel.
        const fang=[[0,.14,0],[0,.34,.8*len],[-.05,.44,1.75*len],[-.09,.28,2.55*len],[-.07,-.14,3.1*len],[-.02,-.62,3.3*len]];
        taper(rib,m[2],fang,.4,.014,{radial:9,steps:26,power:1.1});
        orb(rib,m[0],0,.14,.12,.34,.31,.46);
        // The hollow venom channel glows along the fang's upper edge.
        wire(rib,m[1],fang.slice(0,5).map(([x,y,z],j)=>[x,y+.2-.035*j,z]),.032);
        const drip=teardrop(rib,m[1],.105);drip.position.set(-.02,-.8,3.3*len);
        const bead=teardrop(rib,m[1],.075);bead.position.set(-.02,-.8,3.3*len);
        return {rib,drip,bead,len};
      });
      // Each rake leaves a boiling stain and a curl of fume where the fangs land.
      const stains=series(5,(i)=>{
        const g=group(root);
        const bp=bubblePool(g,pools,{count:9,radius:.7,seed:i+30,height:.04});
        const smoke=fumes(g,'#b6df55',.42,1.9);
        return {g,bp,smoke};
      });
      return {fangs,stains};
    },
    ({fangs,stains},t,L,strike)=>{
      fangs.forEach(({rib:p,drip,bead,len},i)=>{
        const a=.13+i*.075,v=smooth(phase(t,a,a+.18)),angle=-1.14+(.19+i*.53)*v+.25*smooth(phase(t,.59,.83));
        const withdrawal=smooth(phase(t,.71+i*.016,.9+i*.012));
        p.rotation.set(-.08-i*.038-.24*withdrawal,angle+(i-2)*.071*withdrawal,(i-2)*.036,'YXZ');
        p.position.y=i*.075+.21*withdrawal;
        // The bead swells at the tip, then lets go and falls onto the stain.
        const swell=smooth(phase(t,a+.06,a+.22)),fall=phase(t,a+.2,a+.46);
        drip.position.y=-.8+.12*swell;drip.scale.setScalar(Math.max(.001,swell*(1-smooth(fall))));drip.visible=drip.scale.x>.01;
        bead.position.y=-.8-1.5*fall*fall;bead.scale.setScalar(Math.max(.001,fall>0&&fall<1?1:0));bead.visible=fall>0&&fall<1;
        show(p,window(t,.01*i,.96));
        if(t>a&&t<a+.2)for(let j=0;j<4;j++){const d=.72+j*.77;strike('fang'+i,sin(angle)*d,cos(angle)*d*cos(.38)-.78,.68);}
        const s=stains[i],d=2.05,sx=sin(angle)*d,sz=cos(angle)*d*cos(.38)-.78;
        s.g.position.set(sx,0,sz);
        const open=smooth(phase(t,a+.16,a+.34))*(1-smooth(phase(t,.84,.98)));
        drawPool(s.bp,open,t*2.2);
        driftFumes(s.smoke,t,a+.24,.99,t*2.2);
      });
    }
  ),
  spell('vesper-pomander','Vesper Pomander','poison','A suspended pomander swings over the mark and sheds scented poison in alternating pools.','#e9bc74','zone',18,2.9,2.8,
    root=>{
      const m=palette('poison','#574137','#d7a153','#d6ed79',.57),pivot=group(root,0,3.7,0);
      // The hanging fruit is a sickly green-glass bulb of venom, not more brass.
      const v=palette('poison','#14230f','#8ab62f','#e2ff6a',.12);
      // The censer swings from a fixed hook. Its counterweighted arm gives
      // the pendulum a visible origin even at the two ends of the swing.
      const stand=group(root);
      at(revolve(stand,m[0],[[.52,0],[.51,.12],[.27,.24],[.18,.40]],12),0,0,-1.38);
      wire(stand,m[1],[[0,.29,-1.38],[0,2.72,-1.38],[0,3.41,-1.23],[0,3.88,-.84],[0,3.93,-.28],[0,3.70,0]],.10);
      wire(stand,m[0],[[0,2.51,-1.38],[0,2.95,-.92],[0,3.45,-.80],[0,3.85,-.72]],.062);
      at(loop(stand,m[1],.15,.032),0,3.72,.005).rotation.y=pi/2;
      wire(pivot,m[1],[[0,0,0],[0,-.8,.03],[0,-1.62,0]],.048);
      const fruit=group(pivot,0,-2.07,0);orb(fruit,v[0],0,0,0,.51,.62,.51);
      series(8,(_,a)=>wire(fruit,v[1],[[0,-.61,0],[.43*cos(a),-.36,.43*sin(a)],[.52*cos(a),.08,.52*sin(a)],[.33*cos(a),.5,.33*sin(a)],[0,.62,0]],.052));
      // Beads of poison gather on the underside of the swinging fruit.
      series(7,(j,a)=>{const b=teardrop(fruit,v[2],.095+.03*(j%2));b.position.set(.26*cos(a),-.72-.12*(j%2),.26*sin(a));});
      series(3,(j,a)=>{const b=orb(fruit,v[2],.34*cos(a+1),-.2-.22*j,.34*sin(a+1),.07,.12,.07);});
      const pools=series(3,i=>{
        const fog=group(root);
        // The pooled scent is a boiling poison puddle, not a puff: glossy skin, bursting bubbles.
        const bp=bubblePool(fog,brew(),{count:12,radius:.98,seed:i+40,height:.05});
        const curls=series(3,(j,a)=>{
          const plume=group(fog,.30*cos(a),0,.30*sin(a));
          stream(plume,v=>{const a2=v*TAU*.92+a,r=.09+.21*v;
            return [cos(a2)*r,.12+1.45*v,r*sin(a2)];
          },.37,'#c2e178',.65);
          sheet(plume,m[j%2?2:1],v=>{
            const angle=v*TAU*.85+a,r=.16+.17*v,w=.045*sin(pi*v);
            const x=cos(angle)*r,z=sin(angle)*r;
            return [[x-w,.12+1.18*v,z],[x+w,.12+1.18*v,z]];
          });
          return plume;
        });
        const pour=group(root);
        stream(pour,u=>[.075*sin(TAU*u),u,.03*cos(u*pi)],.14,'#f1e397',1.7);
        wire(pour,m[1],[[0,0,0],[.055,.32,.02],[-.02,.68,0],[0,1,0]],.029);
        return {fog,curls,pour,bp};
      });
      return {pivot,pools,stand};
    },
    ({pivot,pools,stand},t,L,strike)=>{
      show(stand,window(t,0,.98));
      const swing=phase(t,.08,.8);pivot.rotation.z=.99*cos(swing*TAU);show(pivot,window(t,0,.98));
      pools.forEach(({fog:p,curls,pour,bp},i)=>{
        const due=.08+.36*i,x=i%2?-1.74:1.74;
        const sx=2.35*sin(pivot.rotation.z),sy=3.7-2.35*cos(pivot.rotation.z);
        const dx=sx-x,dy=sy-.20,flow=window(t,due-.015,due+.23);
        at(pour,x,.20,0);pour.visible=flow>.02;pour.rotation.z=-Math.atan2(dx,dy);
        pour.scale.set(Math.max(.002,flow),Math.max(.002,Math.hypot(dx,dy)*flow),1);
        at(p,x,.035+.11*phase(t,due,due+.3),0);show(p,window(t,due,due+.36)*(1+.46*phase(t,due,due+.33)));
        drawPool(bp,smooth(phase(t,due+.02,due+.16)),t*2.8);
        curls.forEach((c,j)=>{c.rotation.y=j+t*3;c.scale.y=.35+phase(t,due,due+.24);});
        if(t>due+.045&&t<due+.29)strike('vapor'+i,x,0,1.58);
      });
    }
  ),
  spell('slug-script','Slug Script','poison','A bright sea slug writes an S of caustic mucus whose spots flare behind it.','#d4ed72','line',16,1.25,3,
    root=>{
      const m=palette('poison','#453846','#a4bf51','#ffb279',.16),slug=group(root);
      orb(slug,m[0],0,.29,0,.48,.27,1.05);orb(slug,m[1],0,.32,.66,.34,.29,.42);
      for(const s of [-1,1]){
        wire(slug,m[2],[[s*.16,.49,.81],[s*.22,.74,.9],[s*.28,.87,1.04]],.059);
        for(let j=0;j<5;j++){
          const plume=at(gem(slug,m[(j%2)+1],.10,.62-j*.05),s*.27,.54,-.75+j*.26);plume.rotation.z=-s*.44;
        }
      }
      const slime=group(root);
      const path=[-1,1].map(side=>sheet(slime,m[side===1?1:0],u=>{
        const mid=1.62*sin(u*TAU),w=.19+.08*sin(pi*u);
        return [[mid+side*.014,.075,u],[mid+side*w,.087,u]];
      },80));
      const rim=sheet(slime,m[1],u=>{
        const edge=1.62*sin(u*TAU)-.24-.035*sin(3*TAU*u);
        return [[edge-.024,.092,u],[edge+.024,.092,u]];
      },80);
      path.push(rim);
      return {slug,slime,path,spots:series(8,i=>{
        const mark=group(root);
        const r=sin(i*4)*.13;
        orb(mark,m[1],r,.12,0,.78,.14,1.21);
        orb(mark,m[0],.43,.1,.55,.48,.11,.78);
        orb(mark,m[1],-.39,.11,-.31,.54,.12,.76);
        wire(mark,m[2],[[-.41,.26,-.46],[-.38,.27,-.12],[-.46,.24,.23]],.065);
        return mark;
      })};
    },
    ({slug,slime,path,spots},t,L,strike)=>{
      const u=smooth(phase(t,.045,.78)),x=1.62*sin(u*TAU);
      const left=Math.max(0,u-.62/L);
      slime.visible=t<.97;slime.scale.set(1,1,L);
      path.forEach(track=>track.geometry.setDrawRange(0,Math.floor(left*80)*6));
      at(slug,x,.08,L*u);slug.rotation.y=Math.atan2(1.62*TAU*cos(u*TAU),L);
      show(slug,window(t,0,.90));if(t>.05&&t<.8)strike('slug',x,L*u,1.03);
      spots.forEach((o,i)=>{
        const d=(i+1)/9,px=1.62*sin(d*TAU),z=d*L,fade=1-smooth(phase(t,.85,1));
        at(o,px,.06,z);o.visible=u>=d&&fade>.005;const swell=(1+.35*sin(pi*phase(t,.76,.94)))*fade;
        o.rotation.y=Math.atan2(1.62*TAU*cos(d*TAU),L);o.scale.set(.34*swell,.20,.42*swell);
        if(t>.8&&t<.87)strike('script',px,z,1.15);
      });
    }
  ),
  spell('bitter-capsule','Bitter Capsule','poison','A seed capsule drills into the mark. Its two halves spring apart and fling a spiral of toxic kernels.','#cde885','zone',17,3.3,2.45,
    root=>{
      const m=palette('poison','#1f2a1a','#8ab83a','#e6f27a',.18),pools=brew();
      // A thorn-apple capsule: an egg of dark green hide bristling with spines, split down a
      // vertical seam. Each half is a lathe shell of its own with its own spines, and the seam
      // face is a glowing wet cavity that only shows once the halves spring apart.
      const rows=[[0,.0],[.12,.15],[.3,.5],[.5,1.0],[.62,1.4],[.58,1.75],[.36,2.0],[.12,2.12],[0,2.16]];
      const halves=[-1,1].map(s=>{
        const half=group(root);
        const shell=new LatheGeometry(rows.map(([r,y])=>new Vector2(r,y)),12,s>0?0:pi,pi);
        half.add(new Mesh(shell,m[0]));
        for(let k=0;k<13;k++){
          const u=.16+.7*((k*.618)%1),ang=((k*.37+.11)%1)*pi*.86+.07*pi;
          const y=2.16*u,r=.62*Math.pow(sin(pi*u),.62)+.02;
          const phi=(s>0?0:pi)+ang,nx=sin(phi),nz=cos(phi);
          spine(half,m[2],r*nx,y,r*nz,nx,.34*(1-2*u)+.08,nz,.34+.12*sin(k*1.9),.085);
        }
        // Wet green cavity on the seam plane.
        sheet(half,m[1],u=>{const y=2.1*u,r=.62*Math.pow(sin(pi*u),.62);return [[0,y,-r],[0,y,r]];});
        orb(half,m[2],0,1.0,0,.04,.48,.34);
        return half;
      });
      const kernels=series(9,(_,a)=>{
        const k=teardrop(root,a>pi?m[2]:m[1],.15);return k;
      });
      const burst=group(root);
      const bp=bubblePool(burst,pools,{count:14,radius:1.25,seed:77,height:.05});
      const smoke=fumes(burst,'#b4e04e',.62,2.6);
      return {halves,kernels,bp,smoke,burst};
    },
    ({halves,kernels,bp,smoke},t,L,strike)=>{
      const drop=smooth(phase(t,.05,.31)),split=smooth(phase(t,.38,.67));
      halves.forEach((h,i)=>{const s=i*2-1;at(h,s*.52*split,(1-drop)*2.28+.12,0);h.rotation.z=-s*1.05*split;show(h,window(t,0,.88));});
      if(t>.29&&t<.34)strike('capsule',0,0,1.2);
      kernels.forEach((o,i)=>{
        const due=.40+i*.027,v=phase(t,due,due+.28),a=i*TAU/9+.85*v,r=.2+2.55*v,x=r*cos(a),z=r*sin(a);
        at(o,x,1.2*(1-v)+.98*sin(pi*v)+.13,z);o.rotation.z=a+v*3;
        show(o,window(t,due-.03,due+.37));
        if(t>due+.19&&t<due+.29)strike('seed'+i,x,z,.92);
      });
      // The capsule bursts into a boiling pool that keeps fuming through the linger.
      drawPool(bp,smooth(phase(t,.40,.58))*(1-smooth(phase(t,.9,1))),t*2.45);
      driftFumes(smoke,t,.42,1,t*2.45);
    }
  )
// Keep the slug's back and the moving droplets clear of earlier floor splashes.
].map(spell => poisonSurface({...spell,reliefScale:({'slug-script':.29,'gall-retort':.65,'bitter-capsule':.70})[spell.id]}));
