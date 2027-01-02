// The pattern the weather and the traffic leave in open ground, so that speed shows and a low sun has something to catch:
// ripples across the wind on sand, sastrugi along it on snow, cracks and standing water in mud, combed bands in grass, and
// ruts in a road. All of it is worked out from world metres (nothing tiles), each as a height with its exact slope, so the
// lee side of every ridge turns from the sun. A ridge that would be narrower than a few pixels is left out.
import { BIOME_CLIMATE } from '../../../../shared/biome-ground.js';

/** The wind that shaped the ground blows steadily from here (shared/environment.js swings round this heading). */
export const PREVAILING = Object.freeze([.966, .259]);
/** Per realm: how strongly the ground is rippled, and how damp it is (moss, stains, puddles). */
const RIPPLE = { badlands: 1, canyon: .8, coast: .9, plateau: .5, volcanic: .45, crimson: .35, glacial: 1, highland: .8, alpine: .7 };
export const patternOf = (biome) => [RIPPLE[biome] ?? .25, BIOME_CLIMATE[biome]?.humidity ?? .5];

export const PATTERN_GLSL = /* glsl */`
uniform vec2 uGroundHabit[SOILS];
const vec2 WIND_WAY = vec2(${PREVAILING.join(', ')});
// Value noise with its slope.
vec3 tvnd(vec2 p) {
  vec2 i = floor(p), f = p - i, u = f*f*(3. - 2.*f), d = 6.*f*(1. - f);
  float a = th21(i), b = th21(i + vec2(1., 0.)), c = th21(i + vec2(0., 1.)), e = th21(i + vec2(1.));
  return vec3(mix(mix(a, b, u.x), mix(c, e, u.x), u.y), d.x*mix(b - a, e - c, u.y), d.y*mix(c - a, e - b, u.x));
}
// One train of ridges: a long windward side and a short steep lee. x: height 0..1, yz: slope, for ridges one metre high.
vec2 pace_x, pace_y; // how far the ground moves from one pixel to the next
float stepOf(vec2 way) { return abs(dot(pace_x, way)) + abs(dot(pace_y, way)); }
vec3 ridges(vec2 p, vec2 way, float apart, vec3 bend, float climb) {
  // The crests wander and fork where the noise does, and swing round a slope instead of running straight over it.
  float phase = dot(p, way)/apart + bend.x + climb, seen = stepOf(way)/apart; if (seen > .62) return vec3(.5, 0., 0.);
  float f = fract(phase), up = step(f, .68), t = mix((1. - f)/.32, f/.68, up), steep = 6.*t*(1. - t)*mix(-1./.32, 1./.68, up);
  return vec3(mix(.5, t*t*(3. - 2.*t), 1. - smoothstep(.3, .62, seen)), steep*(way/apart + bend.yz)*(1. - smoothstep(.2, .5, seen)));
}
struct Pattern { vec2 lean; vec3 tint; float gloss; };
`;
/** Sets `pat`. Needs c, r, grown, road, snowy, rk, sWet, n1, n2, n3, slope, vWP, far in scope. */
export const PATTERN_MAIN = /* glsl */`
Pattern pat = Pattern(vec2(0.), vec3(1.), 0.);
{
  vec2 gp = vWP.xz; pace_x = dFdx(gp); pace_y = dFdy(gp); vec2 laneStep = vec2(dFdx(vGroundMask.x), dFdy(vGroundMask.x)); vec2 habit = uGroundHabit[int(vBtRealm + .5)], across = vec2(-WIND_WAY.y, WIND_WAY.x); float bare = (1. - grown)*(1. - road)*(1. - rk)*(1. - snowy)*step(0., vWP.y - .02), reach = 1. - smoothstep(90., 240., far);
  vec3 wander = tvnd(gp*.19), patchy = tvnd(gp*.083 + 31.); vec3 curl_ = tvnd(gp*.71 + 53.), swing = vec3(wander.x*2.6 + curl_.x*.9, wander.yz*.494 + curl_.yz*.64);
  float baked = kindOf.x == 3. && habit.y < .3 ? smoothstep(.56, .68, tvn(gp*.061 + 77.)) : 0.; // a dry pan, where the last rain stood: nothing drifts on it
  if (bare*reach > .01) {
    bool sandy = kindOf.x == 3.; float hold = bare*habit.x*(1. - .85*baked)*(sandy ? 1. : .55)*(1. - .85*sWet)*(1. - smoothstep(.16, .34, slope));
    // Here the wind had its way, there something sheltered the ground.
    float worked = hold*smoothstep(.24, .5, patchy.x + (n1 - .5)*.2), deep = sandy ? .017 : .009;
    vec3 fine = ridges(gp, WIND_WAY, sandy ? .135 : .19, swing*1.3 + vec3(n1*.35, 0., 0.), vTrueY*1.9), wide = ridges(gp, normalize(WIND_WAY + vec2(.12, -.2)), 1.55, swing*.55, vTrueY*.5);
    pat.lean -= fine.yz*deep*worked + wide.yz*.055*hold;
    // Coarse pale grains ride the crests, the dark fine ones settle in the troughs; the lee lies in its own shade.
    pat.tint *= mix(1., .8 + .36*fine.x, worked) * mix(1., .87 + .24*wide.x, hold);
  }
  if (snowy*reach > .01) {
    // Sastrugi: the wind has carved long tongues in its own direction, undercut at their heads. Between them fine ripples.
    float hold = snowy*habit.x*(1. - road)*(1. - smoothstep(.2, .4, slope)); vec2 q = vec2(dot(gp, WIND_WAY), dot(gp, across)); q.y += (wander.x - .5)*3.4;
    vec3 a = tvnd(q*vec2(.42, 1.9)), b = tvnd(q*vec2(1.15, 5.6) + 17.); float near = 1. - smoothstep(.12, .5, stepOf(across)*5.6), ra = 1. - abs(2.*a.x - 1.), rb = 1. - abs(2.*b.x - 1.);
    vec2 ga = -4.*ra*sign(a.x - .5)*a.yz*vec2(.42, 1.9), gb = -4.*rb*sign(b.x - .5)*b.yz*vec2(1.15, 5.6)*near, g = ga*.085 + gb*.016*smoothstep(.3, .6, patchy.x);
    pat.lean -= (WIND_WAY*g.x + across*g.y)*hold;
    vec3 fine = ridges(gp, WIND_WAY, .24, swing, vTrueY*1.2); float lay = hold*smoothstep(.5, .72, patchy.x); pat.lean -= fine.yz*.0085*lay;
    pat.tint *= mix(vec3(1.), mix(vec3(.84, .9, .97), vec3(1.03), smoothstep(.1, .8, ra*ra*.75 + rb*rb*.25*near + .1)), hold);
  }
  // Mud: water stands in the low places, and where it has dried the skin has cracked.
  float boggy = (kindOf.x == 1. && habit.y > .8 ? 1. : 0.)*(1. - .55*grown), soaked = max(boggy, sWet*(1. - snowy)*(1. - .6*grown)*(kindOf.x == 3. ? .3 : 1.))*(1. - rk)*(1. - .5*slabbed)*(1. - smoothstep(.03, .09, slope));
  if (soaked*reach > .02) {
    float low = patchy.x*.5 + tvn(gp*.47 + 5.)*.38 + n1*.14, pool = smoothstep(.365, .345, low)*smoothstep(.1, .5, soaked), shore = smoothstep(.49, .4, low + (c.a - .5)*.08)*(1. - pool)*smoothstep(.1, .5, soaked);
    // Round each pool the turf has drowned and the mud lies bare.
    float muck = shore*step(.01, boggy); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.105, .083, .056)*(.75 + .5*n2), muck*.85); c.rgb = mix(c.rgb, vec3(.5) + (c.rgb - .5)*.25, muck); r.xy = mix(r.xy, vec2(.5), muck*.7);
    pat.tint *= mix(vec3(1.), vec3(.52, .5, .5), pool) * mix(1., .8, shore); pat.gloss = max(pool, shore*.14); r.xy = mix(r.xy, vec2(.5), pool*.96); c.rgb = mix(c.rgb, vec3(.5), pool*.7); pat.lean *= 1. - pool; stillWater = pool;
  }
  #ifndef SOIL_PLAIN
  float parched = max(baked, boggy*.8*(1. - pat.gloss))*bare*(1. - sWet)*(1. - smoothstep(9., 30., far))*(1. - smoothstep(.03, .1, slope));
  if (parched > .02) {
    vec2 q = gp*3.1 + (vec2(n1, n2) - .5)*.8, cell = floor(q), f = q - cell, best = vec2(0.), to = vec2(0.); float d1 = 9., d2 = 9., id = 0.;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(i, j), h = vec2(th21(cell + o), th21(cell + o + 19.7)); vec2 d = o + h - f; float l = length(d); if (l < d1) { d2 = d1; best = to; d1 = l; to = d; id = h.x; } else if (l < d2) { d2 = l; best = d; } }
    float gap = d2 - d1, crack = 1. - smoothstep(.012, .045, gap), curl = smoothstep(.34, .06, gap)*(1. - crack);
    pat.tint *= mix(1., (1. - .62*crack)*(.94 + .12*id), parched); pat.lean += normalize(best - to + 1e-4)*-.22*curl*parched;
    r.xy = mix(r.xy, vec2(.5), parched*.4);
  }
  #endif
  #ifndef SOIL_LOW
  // Grass lies over in long swathes where gusts have combed it, light on one side of the lay and dark on the other.
  float field = grown*(1. - snowy)*(1. - rk); if (field*reach > .02) {
    vec2 q = vec2(dot(gp, WIND_WAY), dot(gp, across)) + (wander.x - .5)*vec2(0., 7.); vec3 comb = tvnd(q*vec2(.13, .62) + 3.), lock = tvnd(q*vec2(.5, 2.7) + 11.); float near = 1. - smoothstep(.2, .6, stepOf(across)*2.7);
    pat.tint *= 1. + field*((comb.x - .5)*.34 + (lock.x - .5)*.2*near); pat.lean -= across*(comb.z*.05 + lock.z*.03*near)*field;
  }
  #endif
  // A road is as worn as what goes along it: two ruts either side of the middle, the crown between, mud carried out of them.
  if (road > .3 && vGroundMask.x > .5 && vGroundMask.y < .3) {
    float out_ = (1. - vGroundMask.x)*18. + (wander.x - .5)*.5 + (n1 - .5)*.12; float det = pace_x.x*pace_y.y - pace_x.y*pace_y.x;
    vec2 side = abs(det) > 1e-12 ? vec2(laneStep.x*pace_y.y - laneStep.y*pace_x.y, laneStep.y*pace_x.x - laneStep.x*pace_y.x)/det : vec2(0.); side = -side/max(length(side), 1e-5);
    float off = (out_ - 1.75)/.3, rut = exp(-off*off)*(.55 + .45*patchy.x*1.4)*(1. - .55*slabbed), near = 1. - smoothstep(.05, .22, (abs(laneStep.x) + abs(laneStep.y))*18.), tread = tvn(gp*vec2(7.3, 6.1))*.5 + n2*.5;
    pat.lean -= side*off*exp(-off*off)*.4*near*(1. - .6*slabbed); pat.tint *= 1. - rut*(.2 + .14*tread); pat.gloss = max(pat.gloss, rut*sWet*smoothstep(.45, .6, patchy.x));
    // Trodden-in mud on the paving, old stains, and moss at the edge nobody walks where the air is damp.
    float mud = smoothstep(.5, .78, n3*.6 + n1*.24 + tread*.2 + rut*.14), brink = smoothstep(.3, .62, road)*(1. - smoothstep(.72, .97, road)), moss = smoothstep(.45, .7, habit.y)*smoothstep(.42, .7, n1*.45 + n2*.25 + wander.x*.3 + brink*.16)*max(brink, slabbed*.28);
    pat.tint *= mix(vec3(1.), vec3(.62, .55, .47), mud*.6); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.055, .082, .024)*(.7 + .6*n2), moss*.7*(1. - snowy));
  }
}`;
/** Prints, after everything that lies on the ground. Needs `lift`, diffuseColor and the realm's water (r.w). */
export const PRINT_MAIN = /* glsl */`
{
  vec4 tread = printAt(vWP.xz)*(1. - .8*stillWater); float sunk = smoothstep(0., -.034, tread.x), raised = smoothstep(.002, .018, tread.x);
  if (tread.w > 0. && (sunk > 0. || raised > 0. || dot(tread.yz, tread.yz) > 1e-4)) {
    bool sandy = kindOf.x == 3.; float soft = 1. - snowy, wetness = clamp(max(sWet, max(wet, (kindOf.x == 1. && uGroundHabit[int(vBtRealm + .5)].y > .8 ? .8 : 0.)*(1. - .4*grown))), 0., 1.)*soft;
    // The weight has pressed it dark and close; in snow what light is left at the bottom has come through the snow.
    vec3 floor_ = mix(mix(vec3(.6, .56, .52), vec3(.74, .7, .66), sandy ? 1. : 0.), vec3(.6, .72, .9), snowy); diffuseColor.rgb *= mix(vec3(1.), floor_, sunk*.85)*mix(vec3(1.), mix(vec3(1.12), vec3(1.03), snowy), raised);
    // A foot in wet turf goes through it: the mud comes up.
    float through = kindOf.x == 1. ? smoothstep(.3, .7, wetness)*max(sunk, raised*.7) : 0.; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.07, .055, .037)*(1. + .5*raised), through*.85);
    // Its own wall stands between the floor and a low sun.
    #ifndef SOIL_PLAIN
    float high = max(printAt(vWP.xz + uSunWorld.xz/max(length(uSunWorld.xz), .05)*.035).x, printAt(vWP.xz + uSunWorld.xz/max(length(uSunWorld.xz), .05)*.075).x - .02); float shade = smoothstep(.006, .034, high - tread.x - .035*uSunWorld.y)*sunk; diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.66), vec3(.62, .73, .92), snowy), shade);
    #endif
    lift = mix(lift, lift*.35, sunk) - vec3(tread.y, 0., tread.z)*(1.1 - .25*snowy)*(1. - .5*wetness); // wet walls slump
    // Water finds the deepest part of a print in mud.
    float pool = smoothstep(.45, .8, wetness)*smoothstep(-.02, -.036, tread.x); stillWater = mix(stillWater, pool, max(sunk, raised)); pat.gloss = max(pat.gloss*(1. - raised), max(pool, sunk*wetness*.3)); diffuseColor.rgb *= 1. - pool*.35;
  }
}`;
