import { ROYAL_REGALIA, royalMantle } from './SovereignRegalia.js';
// Relief crests are sampled in the (tangent, height, radius) frame of one
// release petal. Their shoulder-sized counterparts use the very same mesh.
const profile = (slug, colors, palette, count, metal, rough, shape, engraving, ground) =>
  ({slug, colors, palette, count, metal, rough, shape, engraving, ground});

export const SOVEREIGN_ART = {
  ...ROYAL_REGALIA,
  crystal: profile('diamond-sovereign', ['#2a1d5c','#9a86ff','#ffc8f4'], ['#7551ce','#ceb5ff'], 6, .65,.19, add => {
    for (const side of [-1,1])
      add([[0,.08,.48,.04,.024],[side*.047,.36,.52,.052,.033],[side*.077,.79,.61,.058,.026],[side*.036,1.23,.68,.002,.002]],1);
    add([[0,.08,.47,.065,.035],[0,.2,.50,.086,.038],[0,.36,.52,.045,.018]],0);
    add([[0,.31,.56,.012,.01],[0,.64,.62,.03,.012],[0,1.0,.67,.003,.002]],2);
  },'abs(rel.x)*9.+rel.y*5.+rel.z*2.', 'FACET'),
  wind: profile('skybreaker-form', ['#254656','#66b5ac','#defacc'], ['#73d6c4','#e8ffd8'], 4,.54,.34, add => {
    for (let j=0;j<4;j++) {
      const z=.36+j*.05, h=.06+j*.14;
      add([[-.08,h,z,.016,.016],[-.04,h+.20,z+.13,.052,.027],[.065,h+.43,z+.17,.035,.018],[.19-j*.019,h+.58,z+.14,.002,.004]],j===0?0:1);
    }
    add([[-.08,.06,.32,.009,.014],[-.07,.43,.42,.014,.012],[.045,.98,.62,.011,.007],[.16,1.24,.67,.001,.002]],2);
  },'rel.x*4.+rel.y*10.+sin(rel.z*7.)*.6', 'RIPPLE'),
  sound: profile('maestro-of-ruin', ['#242641','#927fcd','#eedba9'], ['#a593db','#f3dcaa'], 5,.72,.28, add => {
    add([[0,.04,.46,.038,.024],[0,.37,.52,.03,.024],[0,.48,.55,.094,.028]],0);
    for (const side of [-1,1])
      add([[0,.38,.52,.047,.021],[side*.072,.49,.56,.037,.022],[side*.094,.69,.59,.028,.022],[side*.091,1.36,.63,.019,.016],[side*.09,1.39,.63,.01,.012]],1);
    for(let i=0;i<3;i++)
      add([[-.067,.63+i*.16,.59,.007,.008],[0,.73+i*.16,.61,.008,.009],[.068,.63+i*.16,.59,.005,.006]],2);
  },'rel.y*13.+sin(rel.x*13.-crestTime*3.)*.45', 'RIPPLE'),
  nature: profile('the-elderwild-avatar', ['#493127','#458147','#afc26c'], ['#638052','#adbb74'], 5,.13,.76, add => {
    // A buttressed trunk flares at the soil. Four forked boughs support
    // lenticular leaves with a raised midrib instead of flat green tabs.
    add([[-.04,.00,.36,.095,.084],[-.018,.15,.43,.073,.066],[.021,.46,.50,.045,.048],
      [-.014,.76,.55,.038,.038],[.048,1.07,.59,.025,.024],[.095,1.42,.56,.003,.004]],0);
    for(const side of [-1,1]) {
      add([[side*.20,.012,.39,.006,.015],[side*.13,.043,.42,.03,.032],[side*.049,.18,.45,.042,.04],[.008,.34,.49,.029,.028]],0);
    }
    for(let j=0;j<4;j++){
      const side=j%2?1:-1,h=.32+j*.18,z=.47+j*.035;
      add([[0,h,z,.026,.027],[side*.044,h+.09,z+.027,.024,.025],[side*.092,h+.20,z+.063,.019,.016],[side*.139,h+.31,z+.035,.006,.005]],0);
      add([[side*.072,h+.15,z+.045,.007,.012],[side*.117,h+.23,z+.071,.047,.021],
        [side*.16,h+.33,z+.074,.045,.017],[side*.194,h+.44,z+.056,.002,.002]],1);
      add([[side*.087,h+.18,z+.06,.004,.005],[side*.126,h+.255,z+.093,.005,.005],
        [side*.161,h+.34,z+.092,.004,.004],[side*.19,h+.43,z+.062,.002,.002]],2);
    }
  },'rel.y*2.+abs(sin(rel.x*9.+rel.y*5.))*1.5','FRACTURE'),
  poison: profile('venom-regent', ['#2a1838','#8cb932','#f1ead0'], ['#a5cf3f','#b48fc9'], 5,.3,.2, add => {
    // Dark jawbone and paired, swollen venom glands above two ivory
    // recurved fangs. The tooth tips bend inward below the gum line.
    add([[0,.012,.42,.044,.055],[-.04,.23,.46,.069,.057],[.007,.46,.52,.093,.049],[.013,.64,.56,.076,.033]],0);
    for(const side of [-1,1]){
      add([[side*.033,.42,.52,.025,.035],[side*.076,.60,.57,.047,.049],[side*.121,.79,.62,.057,.053],
        [side*.100,.99,.64,.054,.047],[side*.068,1.07,.62,.029,.030]],1);
      add([[side*.084,1.00,.65,.034,.031],[side*.051,.92,.69,.030,.022],[side*.038,.77,.71,.021,.016],[side*.020,.65,.68,.003,.002]],2);
      for(let j=0;j<3;j++){
        const h=.50+j*.105,z=.535+j*.033;
        add([[side*.043,h,z,.004,.005],[side*.093,h+.09,z+.048,.008,.006],[side*.139,h+.16,z+.07,.003,.004]],0);
      }
    }
  },'rel.y*4.+sin(rel.x*9.+rel.z*3.)*.5','FACET'),
  light: profile('solar-ascendant', ['#684431','#ebb14e','#fff0b7'], ['#ecc36c','#fff6c7'], 7,.68,.22, add => {
    add([[-.08,.05,.37,.019,.02],[-.10,.22,.46,.033,.019],[-.051,.48,.57,.066,.022],[.049,.76,.65,.059,.026],[.16,.99,.65,.026,.009],[.19,1.25,.62,.002,.002]],1);
    add([[-.09,.09,.36,.023,.019],[-.078,.24,.46,.066,.036],[-.09,.32,.47,.031,.014]],0);
    add([[-.061,.28,.48,.005,.007],[.009,.54,.59,.012,.008],[.099,.81,.65,.011,.006],[.184,1.17,.63,.002,.002]],2);
  },'rel.y*8.-rel.x*4.+rel.z*3.', 'ARC'),
  holy: profile('seraphic-judgment', ['#63504c','#a68f77','#dbc9a5'], ['#776b63','#cead7e'], 4,.6,.3, add => {
    add([[-.07,.04,.37,.042,.03],[-.04,.45,.51,.054,.03],[.016,.81,.60,.031,.016],[.10,1.35,.64,.002,.002]],0);
    for(let j=0;j<5;j++){
      const x=-.07+j*.018,h=.19+j*.14;
      add([[x,h,.51,.013,.01],[x+.07,h+.035,.58,.048,.018],[x+.138,h+.13,.62,.031,.012],[x+.18-j*.016,h+.36,.59,.001,.002]],j%2?2:1);
    }
  },'rel.y*8.+abs(rel.x)*7.+sin(rel.y*4.)*.3','WARD')
};

export const sovereignPalettes = Object.fromEntries(Object.entries(SOVEREIGN_ART).map(([el, spec]) => [el,spec.palette]));
const TAU = Math.PI*2;

// Hand-authored worn outlines. Mantles sit behind the shoulder line so the
// caster's head remains a clean read in both orbit directions.
export function sculptMantle(b, el) {
  if (ROYAL_REGALIA[el]) return royalMantle(b, ROYAL_REGALIA[el]);
  const feather = (side,x,y,z,w,h,sweep) => b.facet(side*x,y,z,w,h,.06,side*sweep,side*.3);
  for (const side of [-1,1]) {
    if(el==='crystal') {
      // A quartz cluster grown out of each shoulder: thick, uneven, tall
      // prisms that lean apart from one root, not a fan of feathers.
      for(const [x,y,h,w,lean,z] of [[.40,1.52,.64,.105,.17,-.16],[.55,1.42,.47,.095,.24,-.2],[.29,1.80,.56,.09,.07,-.13],
        [.70,1.27,.37,.085,.27,-.23],[.82,1.14,.27,.075,.22,-.26],[.19,2.04,.42,.075,.03,-.1],[.50,1.05,.30,.08,.2,-.12]])
        b.facet(side*(x+.4),y,z,w*.68,h,w*.8,side*lean,side*(.2+x*.5));
      // A jagged crown of shards over the head.
      for(let j=0;j<3;j++) b.facet(side*(.26+j*.11),2.48+.04*(j%2),-.04,.045,.2+.07*(2-j),.05,side*.02,side*.4);
    } else if(el==='wind') {
      // Not a wing: a cloak of streamlines. Long, near-parallel, tapering air
      // ribbons leave the shoulders and sweep back and down in S-curves, the
      // way a body shears a fast airflow. No fan, no feather rows.
      for(let j=0;j<7;j++){
        const trail=[], y0=1.06+j*.115, lane=.3+j*.055;
        for(let i=0;i<=18;i++){
          const t=i/18;
          trail.push([side*(lane+.34*t+.12*Math.sin(t*5+j*1.3)*t),
            y0+.2*Math.sin(t*3.4+j*.9)*t-.62*t*t-j*.015,
            -.16-.78*t*(.82+.05*j)]);
        }
        b.ribbon(trail,.05+.012*(j%3),'radial',.8);
      }
    } else if(el==='sound') {
      for(let j=0;j<6;j++){
        const h=.32+j*.17,x=.46+j*.11;
        b.ribbon([[side*x,1.42,-.18],[side*(x+.016),1.03,-.2],[side*(x+.045),1.16+h,-.23]],.045,'xy',.2);
        feather(side,x,1.17+h,-.2,.061,.071,.013);
      }
    } else if(el==='nature') {
      const stem = [[side*.48,1.31,-.25],[side*.56,1.88,-.34],[side*.91,2.12,-.36],[side*1.09,2.49,-.26]];
      b.ribbon(stem,.062,'xy',.45);
      for(let j=0;j<5;j++) {
        const x=.5+j*.12,y=1.64+j*.15;
        b.ribbon([[side*x,y,-.24],[side*(x+.19),y+.083,-.38],[side*(x+.24),y+.31,-.32]],.035,'xy');
        feather(side,x+.19,y+.19,-.35,.077,.115,.065);
      }
    } else if(el==='poison') {
      for(let j=0;j<5;j++) {
        const a=j*.47;
        feather(side,.59+Math.sin(a)*.36,1.24+Math.cos(a)*.55,-.24-j*.038,.17,.27,.16);
      }
      b.ribbon([[side*.6,1.57,.09],[side*.87,1.34,.11],[side*.9,.92,.12],[side*.7,.69,.13]],.073,'xy');
    } else if(el==='light') {
      for(let j=0;j<4;j++){
        const blade=[];
        for(let i=0;i<=14;i++){const t=i/14; blade.push([side*(.37+t*.83),.83+j*.22+t*.95+.19*Math.sin(t*Math.PI),-.24-j*.06]);}
        b.ribbon(blade,.068,'xy');
      }
    } else if(el==='holy') {
      for(let j=0;j<7;j++) {
        const x=.50+j*.106, y=1.79+j*.059;
        const path=Array.from({length:9},(_,i)=>{
          const t=i/8;
          return [side*(x+.10*t+.095*Math.sin(Math.PI*t)), y-.44*t-.15*t*t, -.30-.035*j-.07*Math.sin(Math.PI*t)];
        });
        b.ribbon(path,.073-j*.002,'xy',.88);
      }
      b.ribbon([[side*.38,1.58,-.34],[side*.71,2.05,-.42],[side*1.19,2.22,-.45]],.074,'xy');
    }
  }
  if(el==='light'||el==='holy'){
    const points=[];
    for(let i=0;i<=32;i++){
      const a=i/32*TAU;
      points.push([Math.cos(a)*(el==='holy'?.36:.54),2.24+Math.sin(a)*(el==='holy'?.10:.54),-.28+Math.sin(a)*(el==='holy'?.31:.035)]);
    }
    b.ribbon(points,.036,el==='holy'?'xz':'xy',0);
  }
}

// Render a family of related glyphs with their characteristic cross section.
// y is independent of the caller's floor-radius scale.
export function sculptPhase(b, el, count, radius, height) {
  const spec=SOVEREIGN_ART[el];
  for(let i=0;i<count;i++){
    const a=TAU*i/count,s=Math.sin(a),c=Math.cos(a);
    spec.shape((rows,tone)=>{
      if(tone===0) return;
      const points=rows.map(([x,y,r])=>[(c*x+s*r)*radius,y*height*.7+.035,(-s*x+c*r)*radius]);
      b.ribbon(points, .018+tone*.002,'radial',.7);
    });
  }
}
