import {drawField,field,stream} from './fields.js';
import {at,cos,gem,group,revolve,loop,orb,palette,phase,pi,plaque,series,sheet,show,sin,smooth,spell,TAU,window,wire} from './workshop.js';

const silk=()=>palette('wind','#32686f','#98e2d0','#efffe2',.24);
function pennon(p,m,length,width,hand=1) {
  return sheet(p,m,u=>{
    const x=hand*(.22*sin(u*TAU)+u*u*.45),z=-u*length;
    return [[x,.12*sin(u*pi),z],[x+.1,width*(1-u*.84)+.23*sin(u*pi),z+.12*sin(u*pi)]];
  });
}
export const wind=[
  spell('swallowtail-tack','Swallowtail Tack','wind','A fork-tailed kite cuts three hard tacks before diving onto the aim point.','#82ead3','line',20,1.4,2.25,
    root=>{
      const m=silk(),p=group(root);
      for(const s of [-1,1]){
        // Two bowed cloth panels meet along a raised spar. The contrasting
        // insert and stitched hems stay legible from above and below.
        sheet(p,m[1],u=>{
          const x=s*1.25*u;
          return [[x,.13*sin(pi*u),1.21-1.68*u],[x,.24*sin(pi*u),-.59+.12*u]];
        });
        sheet(p,m[0],u=>{
          const x=s*(.11+.89*u);
          return [[x,.16+.14*sin(pi*u),.86-1.23*u],[x,.22+.13*sin(pi*u),.61-1.04*u]];
        });
        wire(p,m[0],[[0,.07,1.2],[s*.59,.24,.38],[s*1.24,.035,-.49]],.049);
        wire(p,m[2],[[s*.06,.10,-.49],[s*.58,.24,-.02],[s*.98,.14,-.31]],.032);
        const fork=at(pennon(p,m[1],1.67,.30,s),s*.32,0,-.42);
        fork.rotation.z=s*.24;
        stream(p,u=>[s*(.64+.44*sin(u*pi)),.14+.46*sin(u*pi*1.5),-.20-3.00*u],.42,'#71e6dd',2);
      }
      at(gem(p,m[0],.14,.92),0,.13,.06).rotation.x=pi/2;
      const curls=series(4,(i)=>{
        const g=group(root),h=group(g);
        sheet(h,m[i%2?1:0],u=>{
          const a=.2+u*1.8,r=.6+.9*u;
          return [[r*cos(a),.16+.43*sin(pi*u),r*sin(a)],[r*cos(a),.17+.69*sin(pi*u),r*sin(a)]];
        });
        wire(h,m[2],[[.6,.15,.12],[.66,.56,.64],[.14,.71,1.13],[-.62,.18,1.36]],.031);
        return g;
      });
      return {p,curls};
    },
    ({p,curls},t,L,strike)=>{
      const u=phase(t,.08,.83),way=[0,-2.3,2.3,-1.25,0],seg=Math.min(3,Math.floor(u*4)),v=u*4-seg;
      const x=way[seg]+(way[seg+1]-way[seg])*smooth(v);
      at(p,x,1.18+.65*sin(pi*u)-.89*phase(t,.75,.88),L*u);p.rotation.set(-.15+.65*phase(t,.72,.9),Math.atan2((way[seg+1]-way[seg])*6*v*(1-v),L/4),.26*cos(u*3*pi));
      show(p,window(t,0,.92));if(t>.08&&t<.85)strike('tack'+seg,x,L*u,1.16);
      curls.forEach((o,i)=>{
        const v=phase(t,.76,.99);
        at(o,0,.05,L);o.rotation.y=i*pi/2+v*.85;
        show(o,window(t,.75,1)*(.32+1.48*v));
      });
      if(t>.83&&t<.90)strike('landfall',0,L,1.5);
    }
  ),
  spell('sirocco-bellows','Sirocco Bellows','wind','Pleated sails squeeze shut and expel three widening pressure fronts.','#e5f5be','line',16,2.4,2.7,
    root=>{
      const m=palette('wind','#3a3432','#9b6b49','#edcf96',.22);
      // Hinge the whole instrument around its lip. It opens beside the
      // caster, with the handles pointing back and the outlet facing the lane.
      const yaw=.79,lipDistance=2.65;
      const mouth=group(root,-.78,.70,0);
      const sails=group(mouth,-sin(yaw)*lipDistance,-.18,-cos(yaw)*lipDistance);
      sails.rotation.y=yaw;
      const contour=[[-.18,1.54],[-.48,1.03],[-.89,.35],[-1.05,-.52],[-.81,-1.24],[-.26,-1.55],[.26,-1.55],[.81,-1.24],[1.05,-.52],[.89,.35],[.48,1.03],[.18,1.54]];
      const boards=[-1,1].map(sign=>{
        const board=group(sails);
        const cover=plaque(board,m[0],contour,.18);cover.rotation.x=pi/2;
        wire(board,m[1],[...contour,contour[0]].map(([x,z])=>[x,sign*.10,z]),.055);
        // Across the leather cover the two brass straps terminate at
        // the hinge. Their rivets turn with the board during compression.
        for(const flank of [-1,1]){
          wire(board,m[1],[[flank*.13,sign*.13,1.24],[flank*.64,sign*.13,.31],[flank*.68,sign*.13,-.50],[flank*.32,sign*.13,-1.10]],.066);
          for(const [x,z] of [[.21,1.10],[.66,.20],[.57,-.71]])orb(board,m[2],flank*x,sign*.16,z,.073,.038,.073);
        }
        wire(board,m[1],[[-.19,sign*.09,-1.18],[-.18,sign*.18,-1.93],[.18,sign*.18,-1.93],[.19,sign*.09,-1.18]],.098);
        at(loop(board,m[1],.35,.056),0,sign*.12,-.54);
        for(let k=-1;k<2;k++)wire(board,m[1],[[k*.11,sign*.14,-.78],[k*.11,sign*.14,-.32]],.032);
        return board;
      });
      const folds=series(6,i=>{
        const g=group(sails),scale=i%2?.94:.78;
        sheet(g,m[i%2?0:1],u=>{
          const f=u*contour.length,j=Math.min(contour.length-1,Math.floor(f)),v=f-j;
          const a=contour[j],b=contour[(j+1)%contour.length];
          const x=a[0]+(b[0]-a[0])*v,z=a[1]+(b[1]-a[1])*v;
          return [[x*scale,0,z*scale],[x*(1.72-scale),.18,z*(1.72-scale)]];
        },48);
        return g;
      });
      const nozzle=group(sails,0,.18,1.37);
      at(revolve(nozzle,m[1],[[.31,-.32],[.36,-.25],[.22,.02],[.18,.66],[.27,.94],
        [.43,1.18],[.44,1.28],[.36,1.28],[.30,1.13],[.15,.66]],20),0,0,0).rotation.x=pi/2;
      at(loop(nozzle,m[2],.41,.053),0,0,1.27).rotation.x=pi/2;
      const airJet=group(root,mouth.position.x,mouth.position.y,0);
      // The first tangent matches the brass outlet. At the far end the
      // jet has turned parallel to the pressure fronts on the lane center.
      for(const hand of [-1,1])stream(airJet,u=>[
        -mouth.position.x*sin(pi*u/2),hand*.105*sin(TAU*u)+.10*sin(pi*u),1.21*u
      ],.34,'#e2f7ce',2.2);
      return {mouth,boards,folds,airJet,waves:series(3,i=>{
        const p=group(root);
        for(const side of [-1,1]){
          // Wind is swept streaks: four nested streamlines per flank, each curling over and trailing
          // behind the front, so the lane reads as a rolling wall of air rather than a leather prop.
          for(let j=0;j<4;j++)stream(p,u=>[
            side*((.35+j*.27)*u+(1.88+.22*j)*sin(u*pi*.65)),.14+(1.01+j*.46)*sin(u*pi)+.1*j*u,.82-2.14*u-.36*j
          ],.98-j*.17,j%2?'#f4e9b8':'#e4f3af',2.5+.3*j);
          wire(p,m[side===1?1:2],[[0,.8,.8],[side*.8,1,.51],[side*1.78,.48,-.16],[side*2.16,.15,-.65]],.07);
          sheet(p,m[1],u=>{
            const x=side*(.18+u*1.96),y=.24+.57*sin((u+.12)*pi),z=.64-1.20*u*u;
            return [[x,y,z],[x,y-.28*sin(pi*u),z-.34*sin(pi*u)]];
          });
        }
        return p;
      })};
    },
    ({mouth,boards,folds,airJet,waves},t,L,strike)=>{
      const breath=sin(phase(t,.08,.68)*3*pi)**2;
      mouth.position.z=airJet.position.z=Math.min(.68,.15*L);
      show(mouth,.4*window(t,0,.84));
      const current=Math.min(2,Math.max(0,Math.floor((t-.15)/.19)));
      const jet=sin(pi*phase(t,.15+current*.19,.33+current*.19));
      show(airJet,jet);airJet.scale.z*=Math.min(1,L/4);
      boards.forEach((o,i)=>{o.position.y=.075+i*(.27+1.11*breath);o.rotation.x=i*(.08+.32*breath);});
      folds.forEach((o,i)=>{const height=.24+1.07*breath;o.position.y=.11+i*height/6;o.scale.y=height;o.rotation.x=(i/6)*.25*breath;});
      waves.forEach((p,i)=>{
        const due=.15+i*.19,v=phase(t,due,due+.40),z=L*v;
        at(p,0,.06,z);show(p,window(t,due,due+.43)*(.46+.74*v));
        if(t>due&&t<due+.4)strike('gust'+i,0,z,.64+1.9*v);
      });
    }
  ),
  spell('eyewall-iris','Eyewall Iris','wind','Curved pressure vanes close an annulus inward and leave its eye clear until the final snap.','#a6f6ec','zone',18,3.5,2.25,
    root=>{
      const m=silk();
      return {eye:field(root,'airflow','#a3fbe6'),vanes:series(7,(i,a)=>{
        const vane=group(root);
        for(let j=0;j<2;j++)stream(vane,u=>[
          .12+1.88*u+.23*sin(pi*u),.14+.56*j+(1.48-.28*j)*sin(u*pi*.83),.20+sin(u*pi*.87)*(1.22+j*.32)
        ],.62-j*.18,'#61ebd1',1.55);
        sheet(vane,m[1],u=>{const x=1.05*u,z=.78*sin(u*pi);return [[x,.26+1.22*(1-u),z],[x-.63*sin(pi*u),.12,z+.16]];});
        wire(vane,m[2],[[0,1.48,0],[.44,.94,.72],[1.05,.26,0]],.05);
        at(pennon(vane,m[0],1.12,.23),0,.33,0);return vane;
      })};
    },
    ({vanes,eye},t,L,strike)=>vanes.forEach((p,i)=>{
      const u=smooth(phase(t,.15,.8)),a=i*TAU/7+u*1.95,r=3.35*(1-u)+.16;
      if(i===0)drawField(eye,0,0,r+.82,r+.82,t,.72*window(t,.03,1));
      const x=r*cos(a),z=r*sin(a);at(p,x,.15+.09*sin(t*pi*3),z);p.rotation.y=-a+.75;show(p,window(t,0,1)*(.84-.25*u));
      if(t>.15&&t<.85)strike('eyewall',x,z,.95);
    })
  ),
  spell('leeward-ladder','Leeward Ladder','wind','Five steps of compressed air climb the lane, then collapse in reverse order.','#c9ead3','line',16,1.85,2.85,
    root=>{
      const m=silk();
      return series(5,i=>{
        const tread=group(root);
        for(const side of [-1,1])stream(tread,u=>[
          side*(1.16+.24*sin(TAU*u)),.12-(.64+i*.22)*u,.08+.36*sin(pi*u)-.16*u
        ],.42,'#b6f9dd',1.64);
        // each rung spirals like a vortex ring section: a looping streamline over the tread
        for(const side of [-1,1])stream(tread,u=>[
          side*(.2+1.35*sin(pi*u)),.1+.78*sin(TAU*u*.5+.5)*(1-.3*u),.6*cos(TAU*u*.8)-.2
        ],.35,'#d8fff0',2.05);
        for(const side of [-1,1])stream(tread,u=>[
          side*(-1.14+2.26*u),.18-.66*sin(pi*u),.18+.68*sin(TAU*u*.7)
        ],.48,'#82d5c3',1.38);
        sheet(tread,m[1],u=>{const x=3.2*u-1.6,w=sin(pi*u);return [[x,.46*w,-.58*w],[x,.04*w,.64*w]];});
        wire(tread,m[2],[[-1.6,0,0],[-.68,.28,-.24],[.68,.28,-.24],[1.6,0,0]],.05);
        for(const side of [-1,1]){
          at(pennon(tread,m[0],1.16,.38,side),side*.92,0,.05);
          wire(tread,m[0],[[side*1.22,.11,0],[side*1.05,.28,-.18],[side*.82,.38,-.31]],.042);
        }
        return tread;
      });
    },
    (steps,t,L,strike)=>steps.forEach((p,i)=>{
      const a=.06+i*.10,b=.62+(4-i)*.063,z=L*(i+1)/5;
      at(p,0,.12+(.42+i*.62)*smooth(phase(t,a,a+.15))*(1-smooth(phase(t,b,b+.09))),z);
      p.rotation.z=.13*cos(t*6+i);show(p,window(t,a,b+.17));
      if(t>a+.045&&t<a+.1)strike('lift'+i,0,z,1.75);
      if(t>b+.055&&t<b+.11)strike('step'+i,0,z,1.75);
    })
  ),
  spell('dustwing-migration','Dustwing Migration','wind','A flock of paper-thin wings spirals outward from the mark and folds back onto its roost.','#ffe7aa','zone',18,3.5,2.65,
    root=>{
      const m=palette('wind','#716343','#eac68b','#fff3cb',.18);
      const gust=field(root,'airflow','#ffd98a');
      const flock=series(8,(i)=>{
        const bird=group(root);
        stream(bird,u=>[.35*sin(1.7*pi*u+i),.16*sin(pi*u)-.24*u,-.15-1.4*u],.14,'#e3ce8f',1.6);
        const wings=[-1,1].map(side=>{
          const hinge=group(bird,side*.07,.10,.04);
          // Fold the paper on a raised spar. The two cambers meet at the
          // same crease so the wing stays connected during the downstroke.
          const profile=(u)=>{
            const span=side*(.02+1.08*u),height=.26*sin(pi*u)-.095*u;
            const leading=.17+.23*sin(pi*u)-.50*u*u;
            const width=(.30+.28*sin(pi*u))*(1-u);
            return [span,height,leading,width];
          };
          for(const forward of [true,false])sheet(hinge,m[forward?1:0],u=>{
            const [x,y,z,w]=profile(u),spar=[x,y,z-.33*w];
            return forward?[[x,y-.12*w,z],spar]:[spar,[x,y-.40*w,z-w]];
          },12);
          wire(hinge,m[2],[[0,.02,.06],[side*.34,.22,.17],[side*.71,.20,.10],[side*1.10,-.094,-.33]],.033);
          return hinge;
        });
        // No beak, tail or breast: the wings are blades of dust-laden air, trailing a long
        // curl of dust behind each, so the ring reads as a swirling gust carrying grit.
        stream(bird,u=>[.55*sin(2.4*pi*u+i)+.2,.34*sin(pi*u*1.4)-.1*u,-.2-2.1*u],.26,'#f6d58a',2.1);
        stream(bird,u=>[-.5*sin(2.1*pi*u+i*.7)-.2,.16+.5*sin(pi*u),-.2-1.65*u],.18,'#fff1c4',2.6);
        return {bird,wings};
      });
      return {flock,gust};
    },
    ({flock,gust},t,L,strike)=>{
      drawField(gust,0,0,4.1,4.1,t*2.65,.62*window(t,.03,1));
      flock.forEach(({bird,wings},i)=>{
      const u=phase(t,i*.016,.87),a=i*TAU/8+u*3.3,r=.15+3.1*sin(pi*u),x=r*cos(a),z=r*sin(a);
      const radialSpeed=3.1*pi*cos(pi*u),tangentSpeed=3.3*r;
      const dx=radialSpeed*cos(a)-tangentSpeed*sin(a), dz=radialSpeed*sin(a)+tangentSpeed*cos(a);
      // Stagger the flight planes and fold in at the roost. Keep x/z on
      // the strike path while opening gaps between adjacent wing tips.
      at(bird,x,.52+(1.08+.58*(i%2))*sin(u*pi)+.18*sin(u*TAU*3+i),z);
      bird.rotation.set(-.22*cos(pi*u),Math.atan2(dx,dz),-.20*sin(pi*u),'YXZ');
      wings.forEach((w,j)=>w.rotation.z=(j*2-1)*(.20+.69*sin(u*TAU*4+i)));
      show(bird,(.47+.52*sin(pi*u))*window(t,i*.016,.98));
      if(u>.12&&u<.96)strike(u<.5?'outwind':'homewind',x,z,.74);
      });
    }
  )
];
