import { arch, polar, turn } from './surface.js';

export const instruments = {
  'almanac-fall'(rows, add) {
    // Thin page signatures peel away from the bound edge of each falling date.
    add(rows.map(row=>row.leaf),4,(i,u,s) => [
      (i%2?1:-1)*(.82+.52*u+.13*s*(1-u)), .81-1.58*u+.25*i*u,
      -.11-i*.05-(.32+i*.13)*arch(u*.79)
    ]);
  },
  'meridian-trial'({shadow}, add) {
    // The sweeping gnomon carries a wedge of graduated penumbra.
    add(shadow,6,(i,u,s) => {
      const a=-.52 + .56*(i+.5+.46*s)/6;
      return [Math.sin(a)*(3.18*u), .09+.43*(1-u)*arch(u)*(1-s*s),Math.cos(a)*(3.18*u)];
    }, [.1,.22,.79,.89]);
  },
  'exposure-strip'(rows, add) {
    // A folded camera bellows leads to the film plane in each shutter.
    add(rows.map(row=>row.g),4,(i,u,s) => {
      const fold=Math.abs(2*((5*u)%1)-1)*.15;
      const w=(1.20-.45*u+fold), h=(1.14-.25*u+fold);
      const x=[s*w,w,-s*w,-w][i], y=[h,-s*h,-h,s*h][i];
      return [x,1.22+y,-.14-1.01*u];
    });
  },
  'escapement-bite'({wheel}, add) {
    // Counterpoised S-spokes rotate with the indexed escape wheel.
    add(wheel,6,(i,u,s) => {
      const angle=turn*i/6+.64*arch(u)+s*.19*(1-.7*u);
      return polar(angle,.28+1.19*u,.28+.24*arch(u)*(1-s*s));
    });
  },
  'leap-second'({coil}, add) {
    // Torn brass mainspring broadens into a fluted blade at its free end.
    add(coil,1,(_,u,s) => {
      const a=turn*(.17+1.23*u), r=.31+.96*u;
      return [Math.sin(a)*r,Math.cos(a)*r,s*(.10+.27*arch(u))-.6*u+.06*s*s];
    });
  },
  'vaulting-spar'({mast}, add) {
    // The shoe's hinged aerodynamic vane describes the full radius of the vault.
    add(mast,2,(i,u,s) => {
      const side=i?1:-1;
      return [side*(.21+1.00*u),4.97+.22*arch(u)*(1-s*s),
        -.2-1.02*u+.37*s*arch(u)];
    }, [.08,.21,.73,.84]);
  },
  'banked-slalom'({ski}, add) {
    // Cut snow rolls outward from both ski edges into hollow curling lips.
    add(ski,2,(i,u,s) => {
      const side=i?1:-1, curl=(s+1)*1.03;
      return [side*(.29+1.23*u+.38*(1-Math.cos(curl))*arch(u)),
        .09+(.34+.73*Math.sin(curl))*arch(u),.32-2.5*u+.13*s];
    }, [.09,.20,.8,.90]);
  },
  'lemniscate-silk'({baton}, add) {
    // Pleated silk rosette pinned to the leading end of the figure eight.
    add(baton,7,(i,u,s) => {
      const a=turn*i/7+.40*u+s*.30*(1-u);
      return [Math.cos(a)*(.09+.78*u),Math.sin(a)*(.09+.78*u),
        -.14-.76*arch(u)+.18*s*s*u];
    });
  },
  'relay-handoff'({grips}, add) {
    // Braced forearms expand the runner silhouette outside the exchange lane.
    for (const [i,{arm}] of grips.entries()) add(arm,3,(k,u,s) => {
      const side=i?1:-1;
      return [side*(.04+.84*u),.03+.31*(k-1)+.28*arch(u)+.17*s*(1-.66*u),
        .04-.98*u+.18*arch(u)*(1-s*s)];
    });
  },
  'skipjack-trio'({discs}, add) {
    // The three spinning stones get scalloped hydrofoil wings with a clear
    // trailing edge. They bank with each stone over its own bounce.
    add(discs,3,(i,u,s) => {
      const a=turn*i/3 + .78*u + .53*s*(1-.9*u);
      return polar(a,.42+.68*u,.10+.29*arch(u)*(1-s*s)-.08*u);
    });
  },
  'pick-and-place'({chips}, add) {
    // Four banks of gull-wing contacts wrap down from each die to the board.
    add(chips,16,(i,u,s) => {
      const bank=Math.floor(i/4), lateral=((i%4)-1.5)*.25+.085*s;
      const radial=.43+.49*u, y=.16-.28*Math.sin(u*Math.PI*.82)+.07*u;
      const a=turn*bank/4;
      return [radial*Math.cos(a)-lateral*Math.sin(a),y,radial*Math.sin(a)+lateral*Math.cos(a)];
    });
  },
  'pen-plotter'({pen}, add) {
    // A low conical plume of molten solder converges into the actual moving nib.
    add(pen,6,(i,u,s) => {
      const a=turn*(i+.44*s)/6+.59*u;
      return polar(a,.15+.86*u,.16+.27*arch(u)*(1-s*s)-.08*u);
    }, [.08,.15,.82,.90]);
  },
  'optical-checksum'({scanner}, add) {
    // A triangular optical sheet connects the reader heads to the scan line.
    add(scanner,2,(i,u,s) => {
      const side=i?1:-1;
      return [side*(1.88-1.89*u),.83*(1-u)+.14*u,
        -.13+s*(.025+.69*u)];
    }, [.1,.20,.8,.87]);
  },
  'perforator-bed'({chads}, add) {
    // Thin, rolled foil curls project from the undersides of the ejected chads.
    add(chads.flat(),2,(i,u,s) => {
      const a=turn*(.08+u*.83), side=i?1:-1;
      return [side*(.11+.45*u+.17*s*(1-.8*u)),.32*Math.sin(a)-.08,.40*(Math.cos(a)-1)-.17*u];
    }, [.22,.37,.78,.93]);
  },
  'packet-switch'({packets}, add) {
    // An open sleeve of interlocking data fins follows each routed packet.
    add(packets,4,(i,u,s) => {
      const a=i*turn/4+.28*u, span=(.26+.13*arch(u))*(1-.8*u);
      return [Math.cos(a)*(.36+.26*u)-Math.sin(a)*s*span,
        .73+Math.sin(a)*(.36+.26*u)+Math.cos(a)*s*span,.23-1.73*u];
    });
  },
  'recoil-brake'({carriage}, add) {
    // A diverging nozzle with separated expansion petals sits beyond the recoil throat.
    add(carriage,8,(i,u,s) => {
      const a=(i+s*.45*(1-.23*u))*turn/8, r=.44+.43*u;
      return [1.29*r*Math.cos(a),.12+r*Math.sin(a),1.28+1.02*u+.12*arch(u)*(1-s*s)];
    }, [.05,.29,.73,.90]);
  },
  'caustic-hammer'(dishes, add) {
    // Six bent caustic sheets travel with the collapsing focal ring.
    add(dishes.map(d=>d.wave),6,(i,u,s) => {
      const a=turn*i/6+.38*s*(1-.87*u)+.43*u,r=1.23*(1-u)+.06;
      // The wave lies in its own XY plane; +Z faces the ground on this joint.
      return [r*Math.cos(a),r*Math.sin(a),-(.06+.73*u+.18*arch(u)*(1-s*s))];
    });
  },
  'cradle-transfer'({weights}, add) {
    // Opposed spiral meridians expose the rotation of each otherwise smooth ball.
    add(weights,4,(i,u,s) => {
      const theta=.18+u*(Math.PI-.36), a=i*turn/4+1.36*u+.41*s;
      const r=.466+.045*arch(u)*(1-s*s);
      return [r*Math.sin(theta)*Math.cos(a),-2.02+r*Math.cos(theta),r*Math.sin(theta)*Math.sin(a)];
    });
  },
  'fulcrum-flip'({lever}, add) {
    // A perforated-web style fork broadens toward the airborne end while
    // leaving the space between its two prongs open for the lifted target.
    add(lever,2,(i,u,s) => {
      const x=.19+2.69*u, side=i?1:-1;
      return [x,.08+.25*arch(u)*(1-s*s),.65+side*(.20+.67*u)+s*(.08+.13*arch(u))];
    });
  },
  'torsion-release'({head}, add) {
    // The two terminal shoes pull curved stress laminations behind the whip.
    add(head,2,(i,u,s) => {
      const side=i?1:-1,a=(i?Math.PI:0)+.99*u,r=2.52-.39*u+.21*s*arch(u);
      return [r*Math.cos(a),side*.26*arch(u)+.26*s*(1-.83*u),r*Math.sin(a)];
    }, [.39,.52,.72,.86]);
  }
};
