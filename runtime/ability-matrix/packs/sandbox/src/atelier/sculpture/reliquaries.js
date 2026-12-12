import { arch, polar, turn } from './surface.js';

export const reliquaries = {
  'red-seamstress'({needle}, add) {
    // Two plies of silk feed through the needle eye and unravel behind it.
    add(needle, 2, (i,u,s) => {
      const a = i*Math.PI + u*8.4, r = .12+.23*u;
      return [-.86 + Math.cos(a)*r + s*.14*arch(u), .31+Math.sin(a)*r+.47*arch(u), -1.47*u];
    });
  },
  'marrow-lamprey'({chain}, add) {
    // A flared oral disc with overlapping radial lamellae opens around the teeth.
    add(chain[0], 14, (i,u,s) => {
      const a = turn*(i+s*.47)/14 + .16*u;
      const r = .32 + .63*u + .13*arch(u)*(1-s*s);
      return [r*Math.cos(a),r*Math.sin(a),.4 + .69*arch(u*.79) - .15*s*s*u];
    }, [.08,.30,.79,.90]);
    add(chain[9], 2, (i,u,s) => [(i?1:-1)*(.12+.71*arch(u)),.17*s*arch(u),.12-1.8*u]);
  },
  'ventricle-bellows'({lobes}, add) {
    // Ribbed serous sacs wrap each chamber and follow its independent systole.
    add(lobes,7,(i,u,s) => {
      const a=turn*(i+.45*s)/7 + .8*u, r=.19+.57*arch(u)*(1+.16*(1-s*s));
      return polar(a,r,.97-1.93*u);
    });
  },
  'carmine-pennon'({cloth}, add) {
    // Swallowtail fly sewn to the outer hem of the moving standard.
    add(cloth,3,(i,u,s) => {
      const width=(.13+.13*arch(u))*(1-.94*u);
      return [2.71+u*(1.25+.22*Math.cos(i*2)),.98-.29*i-.69*u+width*s,
        .17+.32*Math.sin(4*u+i*.8)*u];
    }, [.14,.32,.78,.89]);
  },
  'ruby-diving-bell'({canopy}, add) {
    // The liquid bell traps a skirt of scalloped menisci beneath its rim.
    add(canopy,12,(i,u,s) => {
      const a=turn*(i+.49*s)/12;
      const r=2.29+.77*u-.12*arch(u)*(1-s*s);
      return polar(a,r,.23+.61*arch(u)*(1-.65*s*s)-.11*u);
    }, [.42,.57,.66,.85]);
  },
  'royal-imprimatur'({resin}, add) {
    // An actual crimped wax edge forms outside the stamp face.
    add(resin,13,(i,u,s) => {
      const a=turn*(i+.5*s)/13;
      const r=1.47+u*(.65+.20*Math.cos(i*2.1)+.15*(1-s*s));
      return polar(a,r,.13+.39*arch(u)*(1-.65*s*s));
    }, [.31,.47,.84,.98]);
  },
  'meridian-divider'({compass}, add) {
    // Unfold a vernier fan beneath the pivot of the measuring instrument.
    add(compass,8,(i,u,s) => {
      const a=-.61+1.22*(i+.5+s*.46)/8;
      const r=.23+1.10*u;
      return [1.33+Math.sin(a)*r,2.26-Math.cos(a)*r,.11+.15*arch(u)*(1-s*s)];
    });
  },
  'casting-bones'({crown}, add) {
    // Five fluted points bloom from the fifth throw's central reading.
    add(crown,5,(i,u,s) => {
      const a=turn*i/5 + .27*s*(1-.96*u) + .20*u;
      return polar(a,.24 + 1.43*u,.02+.85*arch(u)+.59*u+.18*s*s);
    }, [.60,.73,.85,.97]);
  },
  'quill-of-erasure'({quill}, add) {
    // Serrated vanes follow the central rachis. Each barb overlaps its neighbour.
    add(quill,16,(i,u,s) => {
      const side=i%2?1:-1, root=Math.floor(i/2)/8, breadth=.38+.42*arch(root);
      return [.11+.43*root+side*u*breadth,.75+1.39*root+(.52+.19*root)*u+.115*s*(1-u),
        -.06+.21*arch(u)+.08*root];
    });
  },
  'folio-falcon'({wings}, add) {
    wings.forEach((wing,i) => add(wing,6,(k,u,s) => {
      const side=i?1:-1;
      return [side*(.59+.09*k+u*(.56+.70*arch(k/6))),
        .11+.19*arch(u)*(1-s*s),.54-.21*k-.54*u+.14*s*(1-u*.84)];
    }));
  },
  'venetian-wink'({iris}, add) {
    // The iris is a folded diaphragm with an open pupil. It blinks with the eye.
    add(iris,14,(i,u,s) => {
      const r=.25+.53*u, a=turn*(i+.48*s)/14 + .54*(1-u);
      return [r*Math.cos(a),r*Math.sin(a),.48-.18*u+.08*arch(u)*(1-s*s)];
    });
  },
  'painted-ladies'(butterflies, add) {
    for (const {wings} of butterflies) wings.forEach((wing,i) => add(wing,3,(k,u,s) => {
      const lobe=arch(u), side=i?1:-1;
      return [side*(.46+.23*k+.62*u+.28*lobe),-.25-.92*u-.22*k+.19*s*lobe,
        -.15-.45*u+.11*lobe*(1-s*s)];
    }));
  },
  'three-card-omen'({royal}, add) {
    // A court collar erupts around the revealed crowned card.
    add(royal,9,(i,u,s) => {
      const a=turn*(i+s*.48*(1-.95*u))/9;
      return polar(a,.52+.68*u,.14+.98*arch(u*.71)+.12*arch(u)*(1-s*s));
    }, [.68,.78,.89,.99]);
  },
  'impossible-stair'(stairs, add) {
    // Underside of the arcade folds back through each alternate landing.
    for (const {frame} of stairs.filter((_,i)=>i%2===0)) add(frame,2,(i,u,s) => {
      const x=(i?1:-1)*(.92-.55*u);
      return [x+.15*s*(1-.68*u),-.05-1.00*arch(u), .57-1.36*u + .12*s*s];
    });
  },
  'borrowed-faces'({masks}, add) {
    // Swept porcelain half-ruffs share the turn and recoil of each mask.
    add(masks,7,(i,u,s) => {
      const a=-1.22+2.44*(i+.5+.42*s)/7;
      return [Math.sin(a)*(.57+.87*u),-.42-Math.cos(a)*(.26+.65*u),
        -.1-.42*u+.19*arch(u)*(1-s*s)];
    });
  }
};
