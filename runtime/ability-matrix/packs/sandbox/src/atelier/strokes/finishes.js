// Dark body, lit body, edge glint and the material's internal structure.
// s runs along the stroke and a runs around its folded cross section.
export const finishes = {
  fire: ['#8b200b','#ff711a','#fff0ad','sin(19.*s-5.*t+3.*sin(10.*s+4.*a-7.*t))'],
  frost: ['#175287','#75ceef','#ecfbff','cos(29.*s+floor(5.*a)*2.4+3.*abs(fract(8.*s)-.5))'],
  storm: ['#373087','#9791ff','#eaffff','cos(43.*s+floor(16.*s-3.*t)*2.+12.*a)'],
  water: ['#09636f','#39c4c0','#cefff0','sin(21.*s-7.*t+3.*sin(7.*a+10.*s-5.*t))'],
  earth: ['#4d3530','#b77949','#f5d3a1','sin(27.*s+7.*a+2.*sin(13.*s+3.*a))'],
  crystal: ['#562c78','#a782da','#f5edff','cos(33.*s+floor(a*8.+s*5.)*2.1)'],
  wind: ['#396763','#87cbb3','#e3fff6','sin(12.*s+16.*a+2.*sin(8.*s-4.*t))'],
  sound: ['#614123','#d09a56','#fff3bf','cos(35.*s-5.*t)*cos(8.*a+4.*s)'],
  nature: ['#385435','#78aa4f','#f2e993','cos(22.*s-12.*abs(a-.5)+sin(9.*s))'],
  poison: ['#59384c','#9db44f','#eaff76','sin(19.*s+3.*sin(13.*a+5.*t))*cos(9.*a-5.*s)'],
  light: ['#bd7132','#ffe196','#fffceb','cos(14.*a-9.*s+3.*t)'],
  holy: ['#825136','#e8bb70','#fff6ce','cos(22.*s)*cos(10.*a+5.*s)'],
  cosmic: ['#423877','#9977cf','#ceecff','sin(15.*s+4.*sin(9.*a+8.*s-2.*t))'],
  gravity: ['#414453','#a58ea6','#efd9ac','cos(19.*s+7.*a+3.*sin(4.*s+2.*t))'],
  shadow: ['#20172f','#5c3d74','#c296e8','sin(11.*s+4.*sin(6.*a+9.*s-3.*t))'],
  void: ['#100e22','#43396c','#b8a7f3','cos(14.*s+floor(7.*s+3.*a)*2.8)'],
  blood: ['#590e25','#b72a44','#ff9e93','sin(19.*s-5.*t+2.*sin(9.*a+6.*s))'],
  arcane: ['#55436a','#b190c4','#ffe3ac','cos(18.*s+floor(7.*a)*1.5)*cos(4.*s)'],
  illusion: ['#5b406d','#d685af','#c8ffed','sin(25.*s+8.*a+2.*sin(8.*s+3.*t))'],
  time: ['#65504c','#c4996d','#ffebbf','cos(36.*s+floor(4.*a)*1.57)'],
  motion: ['#883f3a','#dd875d','#ffe6a4','sin(14.*s-6.*t+10.*a)'],
  tech: ['#265766','#4faeaf','#d3fff2','cos(36.*s+floor(8.*a)*1.57)'],
  force: ['#545062','#b89585','#ffe2b3','cos(22.*s-7.*t+8.*abs(a-.5))']
};

// Edge profiles are cut into the geometry, so they also read in silhouette.
// Values taper or notch the blade between its authored stations.
export function cutEdge(element,s) {
  const tooth = (n) => 1-Math.abs(2*((s*n)%1)-1);
  const scallop = (n) => Math.abs(Math.sin(s*n*Math.PI));
  switch (element) {
    case 'fire': return .36+.64*scallop(4.5);
    case 'frost': return .26+.74*tooth(6);
    case 'storm': return .23+.77*((s*8)%1);
    case 'water': return .59+.41*scallop(2.5);
    case 'earth': return .35+.65*Math.floor(tooth(4)*3)/3;
    case 'crystal': return .17+.83*tooth(4);
    case 'wind': return .33+.67*scallop(1.5);
    case 'sound': return .24+.76*scallop(6);
    case 'nature': return .32+.68*tooth(5.5);
    case 'poison': return .21+.79*scallop(3.5);
    case 'light': return .25+.75*s;
    case 'holy': return .42+.58*scallop(2);
    case 'cosmic': return .32+.68*scallop(2.25);
    case 'gravity': return .81-.55*tooth(2);
    case 'shadow': return .17+.83*scallop(3);
    case 'void': return .27+.73*(Math.floor(s*9)%3!==1);
    case 'blood': return .35+.65*scallop(2.7);
    case 'arcane': return .29+.71*tooth(3);
    case 'illusion': return .4+.6*tooth(2.5);
    case 'time': return .44+.56*(Math.floor(s*14)%2);
    case 'motion': return 1-.68*s;
    case 'tech': return .34+.66*(Math.floor(s*7)%2);
    case 'force': return .42+.58*scallop(1.25);
  }
}

// The stone cut in the hero and the splinters it leaves behind share one
// mineral. Keep emerald, rose and opal identifiable through the afterimage.
const gemstoneFinishes = {
  'beryl-escapement': ['#16493d','#58bb95','#dcfce0',finishes.crystal[3]],
  'tourmaline-suture': ['#652d50','#d382a1','#ffddd5',finishes.crystal[3]],
  'opal-stairwell': ['#67475b','#d49e98','#fff2c9',finishes.crystal[3]]
};
export function finishFor(spell) {
  return gemstoneFinishes[spell.id] ?? finishes[spell.element];
}
