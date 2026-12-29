// How each Oath's shot travels, and how each Oath's whole body moves through a strike. Pure arithmetic.
//
// The simulation flies every shot along one honest line (homing, speed, reach). A path here only moves the picture off
// that line in the middle of the flight, and brings it back to the line at both ends, so what is seen to hit has hit.
const { sin, cos, abs, floor, min, max, PI } = Math;
const smooth = (v) => { const t = min(1, max(0, v)); return t * t * (3 - 2 * t); };
const hash = (n) => { const v = sin(n * 127.1) * 43758.5453; return v - floor(v); };

/**
 * Where the picture is against the honest line. u: 0 at the hand, 1 at the mark. dist: length of the flight in metres.
 * side/up: metres off the line; ground: 0..1, how much of the height is taken from the floor instead (then `up` is
 * above the floor); back: metres it hangs behind; spread: 0..1, how far its parts stand apart; roll about the line,
 * tumble about the cross axis, both radians. `out` is reused.
 */
export function flightAt(kind, u, dist, age, seed = 0, out = {}) {
  const e = sin(PI * min(1, max(0, u))), s = seed % 2 ? -1 : 1, far = min(1, dist / 9);
  out.side = out.up = out.ground = out.back = out.spread = out.roll = out.tumble = 0;
  switch (kind) {
    case 'comet':  out.up = e * dist * .07; out.roll = age * 5; break;
    case 'lances': out.spread = e * (.55 + .45 * far); out.roll = age * 1.5; break;
    case 'fork': { const k = floor(age * 22) + seed * 7; out.side = (hash(k) - .5) * 1.5 * e; out.up = (hash(k + .5) - .5) * 1.0 * e; out.roll = hash(k + .3) * 6.28; break; }
    case 'swim':   out.side = sin(age * 10) * .62 * e; out.up = sin(age * 5 + 1) * .22 * e; out.roll = sin(age * 10 + 1.2) * .5; break;
    case 'bound':  { const hops = max(1, Math.round(dist / 4.2)); out.ground = smooth(u * 5) * (1 - smooth((u - .84) * 6.5)); out.up = .42 + abs(sin(u * PI * hops)) * .75; out.tumble = age * 13; break; }
    case 'curve':  out.side = s * e * min(3.4, dist * .24); out.up = e * .25; out.roll = s * (-.3 - .5 * e); out.tumble = .4; break;
    case 'spiral': out.side = cos(age * 13) * .5 * e; out.up = sin(age * 13) * .5 * e; out.roll = age * 13; break;
    case 'lob':    out.up = e * (.9 + dist * .19); out.tumble = age * 9; break;
    case 'spear':  out.roll = age * 9; break;
    case 'orbit':  out.up = sin(age * 6) * .16 * e; out.side = s * e * .5; out.roll = sin(age * 4) * .25; break;
    case 'raven':  out.ground = smooth(u * 4) * (1 - smooth((u - .55) * 2.6)); out.up = .55 + smooth((u - .5) * 3) * .9; out.side = s * sin(u * PI * 2) * min(1.5, dist * .1); out.roll = -out.side * .5; break;
    case 'barb':   out.roll = age * 24; out.up = -e * .08; break;
    case 'cards':  out.spread = e; out.roll = s * age * 2.4; break;
    case 'tick':   { const beat = .075, k = age / beat, f = smooth((k - floor(k)) * 2.6); out.back = (1 - f) * .95 * min(1, u * 6); out.roll = 0; out.tumble = (floor(k) + f) * PI / 6; break; }
    case 'rail':   out.roll = age * 30; break;
  }
  // What ran along the floor is back on the line once it has left the floor.
  if (out.ground <= 0 && (kind === 'bound' || kind === 'raven')) out.up = 0;
  return out;
}

const back = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
/**
 * The figure's own movement laid over the strike's clip, so fifteen Oaths do not share three swings: turned about its
 * feet (yaw), leaned forward (pitch) and sideways (roll), lifted (up) and carried (side, fwd), in radians and metres.
 * t seconds into the clip, `contact` when the blow lands, `dur` its length, s the hand (1 or -1). Zero at both ends.
 */
export function bodyMotion(kind, t, contact, dur, s = 1, out = {}) {
  out.yaw = out.pitch = out.roll = out.up = out.side = out.fwd = 0;
  if (!(t >= 0) || t >= dur) return out;
  const c = max(.05, contact), wind = t < c ? sin(PI * min(1, t / c) * .5) * (1 - smooth((t / c - .55) / .45)) : 0;  // gathers, then lets go before the blow
  const hit = t < c ? smooth((t / c - .5) / .5) : 1 - smooth((t - c - .05) / max(.08, (dur - c) * .8));              // arrives with the blow, eases off
  const hop = t < c ? sin(PI * min(1, t / c)) : 0, tail = 1 - smooth((t - c) / max(.1, dur - c));
  switch (kind) {
    case 'stoke':   out.yaw = s * (-.55 * wind + .5 * hit); out.pitch = -.14 * wind + .16 * hit; break;
    case 'plant':   out.pitch = -.2 * wind + .3 * hit; out.up = .16 * hop - .16 * hit; break;
    case 'blink':   out.fwd = -.5 * wind + .4 * hit; out.side = s * .55 * wind; out.yaw = s * .5 * hit; break;
    case 'sway':    out.side = s * (-.34 * wind + .34 * hit); out.roll = s * (.2 * wind - .2 * hit); out.yaw = s * .55 * (hit - wind); break;
    case 'heave':   out.pitch = -.3 * wind + .36 * hit; out.up = .22 * hop - .12 * hit; break;
    case 'whirl':   out.yaw = s * 2 * PI * (t < c * 1.7 ? back(min(1, t / (c * 1.7))) : 1); if (t >= c * 1.7) out.yaw = 0; out.up = .12 * hop; break;
    case 'uncoil':  out.yaw = s * (-.95 * wind + .55 * hit); out.roll = -s * .14 * hit; break;
    case 'lunge':   out.fwd = -.22 * wind + .5 * hit; out.pitch = .24 * hit; out.up = -.14 * (wind + hit) * .6; break;
    case 'rise':    out.up = .42 * hop + .06 * hit; out.pitch = -.16 * wind + .06 * hit; break;
    case 'float':   out.up = .3 * (hop * .7 + hit * .5); out.yaw = s * (-.7 * wind + .8 * hit); out.roll = s * .13 * hit; break;
    case 'stoop':   out.up = .38 * hop - .2 * hit; out.pitch = .34 * hit; out.fwd = -.35 * wind + .35 * hit; break;
    case 'reap':    out.fwd = .34 * wind - .3 * hit * (1 - tail * .5); out.yaw = s * .7 * (hit - wind); out.pitch = .2 * wind - .16 * hit; break;
    case 'gesture': out.up = .1 * hit; out.yaw = s * .32 * wind; out.pitch = -.1 * hit; out.fwd = -.12 * hit; break;
    case 'stutter': { const q = floor(hit * 3.99) / 3; out.yaw = s * .6 * (q - wind); out.pitch = .14 * q; break; }
    case 'recoil':  { const kick = t < c ? 0 : tail * tail; out.fwd = -.18 * wind + .3 * hit - .42 * kick * (1 - hit); out.pitch = .16 * hit - .14 * kick * (1 - hit); break; }
  }
  return out;
}

/**
 * A creature's weight behind a scripted blow, over the whole wind-up: it gathers slowly, holds, and comes down in a
 * seventh of a second. `act` is the performance named in creature/strike.js. Same fields as bodyMotion.
 */
export function maulMotion(act, t, contact, dur, s = 1, out = {}) {
  out.yaw = out.pitch = out.roll = out.up = out.side = out.fwd = 0;
  if (!(t >= 0) || t >= dur) return out;
  const c = max(.12, contact), snap = min(.15, c * .5), g = smooth(t / max(.05, (c - snap) * .8)) * (1 - smooth((t - c + snap) / snap)), hit = t < c ? smooth((t - c + snap) / snap) : 1 - smooth((t - c - .12) / max(.12, dur - c - .12));
  const shiver = g > .7 ? sin(t * 60) * .012 * (g - .7) / .3 : 0;
  switch (act) {
    case 'rear': case 'spread': case 'dive': case 'burrow': out.pitch = -.24 * g + .26 * hit; out.up = .22 * g - .1 * hit; break;
    case 'sweep':  out.yaw = s * (-.75 * g + .8 * hit); out.roll = s * .1 * (g - hit); break;
    case 'coil':   out.fwd = -.45 * g + .3 * hit; out.pitch = .12 * g + .16 * hit; out.up = -.12 * g; break;
    case 'inhale': out.pitch = -.2 * g + .18 * hit; out.fwd = -.2 * g + .22 * hit; break;
    case 'roar': case 'summon': case 'phase': out.pitch = -.16 * g + .1 * hit; out.up = .08 * g; break;
    default:       out.fwd = -.3 * g + .34 * hit; out.yaw = s * (-.35 * g + .4 * hit); out.pitch = -.08 * g + .16 * hit;
  }
  out.roll += shiver;
  return out;
}
