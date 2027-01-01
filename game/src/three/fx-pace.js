// The imported spells keep their own time: some gather for a second and a half before they strike. The simulation lands the
// blow at a moment of its own (fx-facts.js), so the numbers rose from an empty floor and the spell arrived to nobody. Here
// a cast runs faster or slower up to its first contact, so that the contact is the blow, and at its own pace after that.
// CLOCK is measured, not guessed: qa/fx-pace.mjs write. [seconds to the first contact, and more per metre of distance]
import { moveFacts } from './fx-facts.js';

const CLOCK = {
  'handcast/glacial': [1.18,0], 'codex/avalanche': [2.03,0], 'matrix-expansion/winters-borrowed-breath': [0.33,0.063], 'matrix-atelier/rimedial': [0.55,0], 'matrix-atelier/snowshoeprints': [0.62,0], 'matrix-atelier/iceauger': [0.4,0],
  'matrix-atelier/coldpleat': [0.4,0], 'matrix-atelier/brinicles': [1.17,0], 'codex/balllightning': [4.03,0], 'matrix-expansion/fulminant-relay': [1.13,0], 'matrix-atelier/fulgurkite': [0.37,0], 'matrix-atelier/stormstitch': [0.22,0],
  'matrix-expansion/combustion-debt': [0.3,0.038], 'matrix-atelier/kilnshutters': [0.38,0], 'matrix-atelier/brandskipper': [0.67,0], 'matrix-atelier/matchbook': [0.65,0], 'matrix-atelier/chimneycoil': [1.48,0], 'matrix-atelier/slagladle': [0.77,0],
  'linear/beam': [0.62,0], 'casting/lance': [0.42,0.008], 'matrix-new/starfall': [0.03,0.05], 'codex/haloguillotine': [1.22,0], 'matrix-expansion/photon-doppel': [0.23,0.038], 'matrix-atelier/lanterncrossing': [1.05,0],
  'matrix-atelier/luxweaver': [0.12,0], 'matrix-atelier/needlecamera': [0.57,0], 'matrix-atelier/heliograph': [0.35,0], 'matrix-atelier/chromafold': [0.52,0], 'matrix-atelier/pilgrimstairs': [0.35,0], 'matrix-atelier/mercydoors': [1.7,0],
  'matrix-atelier/livingrubric': [0.7,0], 'matrix-atelier/vesperscales': [0.73,0], 'matrix-atelier/brimminggrail': [1.48,0], 'matrix-expansion/tidal-memory': [1.7,0], 'matrix-expansion/hydraulic-marionette': [0.28,0.063], 'matrix-atelier/scooptide': [0.43,0],
  'matrix-atelier/nautiluswake': [0.37,0], 'matrix-atelier/upwellingsteps': [1.2,0], 'matrix-atelier/raincomb': [0.53,0], 'matrix-atelier/beadchain': [0.37,0], 'collective/dune': [1.23,0], 'matrix-new/obsidianwall': [1.15,0],
  'matrix-expansion/faultwake-bastion': [1.32,0], 'matrix-expansion/refraction-tribunal': [0.18,0.042], 'matrix-expansion/lithic-momentum': [1.32,0], 'matrix-atelier/trilithon': [0.35,0], 'matrix-atelier/cairnfall': [1.4,0], 'matrix-atelier/mortarwheel': [0.37,0],
  'matrix-atelier/screeabacus': [0.6,0], 'matrix-atelier/cleavage-keel': [0.2,0], 'matrix-atelier/amethyst-carillon': [0.7,0], 'matrix-atelier/tourmaline-suture': [0.3,0], 'matrix-atelier/beryl-escapement': [0.42,0], 'matrix-atelier/opal-stairwell': [0.48,0],
  'codex/mycelium': [1.23,0], 'matrix-expansion/symbiotic-exchange': [0.35,0.075], 'matrix-atelier/samara-return': [0.2,0], 'matrix-atelier/sundew-palms': [0.55,0], 'matrix-atelier/lantern-husks': [0.88,0], 'matrix-atelier/bramble-shuttle': [0.18,0],
  'matrix-atelier/oakfall-cache': [0.6,0], 'codex/glyphs': [1.45,0], 'matrix-expansion/mirage-procession': [1.7,0], 'matrix-expansion/countermand-sigil': [0.23,0.038], 'matrix-atelier/royal-imprimatur': [0.77,0], 'matrix-atelier/meridian-divider': [0.45,0],
  'matrix-atelier/casting-bones': [0.95,0], 'matrix-atelier/quill-of-erasure': [0.23,0], 'matrix-atelier/folio-falcon': [1.37,0], 'matrix-atelier/venetian-wink': [1.07,0], 'matrix-atelier/painted-ladies': [0.18,0], 'matrix-atelier/three-card-omen': [1.77,0],
  'matrix-atelier/impossible-stair': [1.32,0], 'matrix-atelier/borrowed-faces': [1.32,0], 'codex/miasma': [1.07,0], 'codex/bilelance': [1.15,0], 'matrix-atelier/gall-retort': [1.18,0], 'matrix-atelier/vesper-pomander': [0.37,0],
  'matrix-atelier/slug-script': [0.17,0], 'matrix-atelier/bitter-capsule': [0.72,0], 'atlas/chakram': [2.23,0], 'atlas/refractor': [1.65,0], 'codex/railgun': [0.67,0], 'matrix-expansion/vector-breakwater': [1.37,0],
  'matrix-atelier/pick-and-place': [0.7,0], 'matrix-atelier/optical-checksum': [0.38,0], 'matrix-atelier/perforator-bed': [0.55,0], 'matrix-atelier/packet-switch': [0.15,0], 'matrix-atelier/recoil-brake': [0.8,0], 'matrix-atelier/caustic-hammer': [0.65,0],
  'matrix-atelier/cradle-transfer': [0.77,0], 'matrix-atelier/fulcrum-flip': [0.85,0], 'matrix-atelier/torsion-release': [1.03,0], 'codex/pulsar': [2.23,0], 'matrix-atelier/ladleofstars': [0.08,0], 'matrix-atelier/galaxywheel': [0.23,0],
  'matrix-atelier/heliopausesail': [0.2,0], 'matrix-atelier/violettransit': [0.9,0], 'matrix-atelier/rochelimit': [0.27,0], 'matrix-atelier/tidalterrace': [1.52,0], 'matrix-atelier/inversionrain': [1.7,0], 'matrix-atelier/masscalipers': [1.1,0],
  'matrix-atelier/monolithcascade': [0.6,0], 'handcast/flux': [1.2,0], 'matrix-new/bloodroot': [0.03,0.058], 'codex/sanguine': [2.1,0], 'matrix-expansion/hematite-arsenal': [0.32,0.046], 'matrix-atelier/red-seamstress': [0.12,0],
  'matrix-atelier/ventricle-bellows': [0.68,0], 'matrix-atelier/carmine-pennon': [0.5,0], 'matrix-atelier/ruby-diving-bell': [1.07,0], 'codex/nightfall': [1.6,0], 'codex/umbral': [2.27,0], 'codex/eclipseneedle': [0.92,0],
  'matrix-expansion/umbra-exchange': [0.37,0.038], 'matrix-expansion/existence-tax': [0.28,0.046], 'matrix-atelier/gloammoth': [0.17,0], 'matrix-atelier/longhound': [0.28,0], 'matrix-atelier/nightgnomon': [0.58,0], 'matrix-atelier/cellardoor': [0.9,0],
  'matrix-atelier/missing-carriage': [0.4,0], 'matrix-atelier/negative-keel': [0.37,0], 'matrix-atelier/hollow-spindle': [0.5,0], 'matrix-atelier/blank-monument': [1.18,0], 'collective/sonic': [1.7,0], 'codex/shearwall': [1.23,0],
  'matrix-expansion/skyhook-draft': [1.02,0], 'matrix-expansion/resonance-theft': [0.35,0.038], 'matrix-atelier/swallowtail-tack': [0.18,0], 'matrix-atelier/sirocco-bellows': [0.42,0], 'matrix-atelier/leeward-ladder': [0.3,0], 'matrix-atelier/hammered-interval': [0.55,0],
  'matrix-atelier/bent-note': [0.4,0], 'matrix-atelier/pedal-reeds': [0.38,0], 'matrix-atelier/skin-and-rim': [0.6,0], 'matrix-atelier/rest-scissors': [0.53,0], 'atlas/recall': [1.23,0], 'atlas/parallax': [1.53,0],
  'codex/secondself': [1.83,0], 'codex/pendulum': [2.15,0], 'matrix-expansion/temporal-mortgage': [0.32,0.067], 'matrix-expansion/trajectory-hijack': [0.28,0.033], 'matrix-atelier/almanac-fall': [0.78,0], 'matrix-atelier/exposure-strip': [0.88,0],
  'matrix-atelier/escapement-bite': [0.37,0], 'matrix-atelier/leap-second': [0.15,0], 'matrix-atelier/vaulting-spar': [1.25,0], 'matrix-atelier/banked-slalom': [0.15,0], 'matrix-atelier/relay-handoff': [0.17,0], 'matrix-atelier/skipjack-trio': [0.5,0],
};
/** The twenty staged shots run on one clock of their own, and this is the second of it on which the blow falls. */
const SHOTS = {
  cryo: .37, prism: 3.16, solar: 2.58, aurora: 3.5, banshee: 2.02, mercury: .66, djinn: 2.36, spore: 2.08, orbital: 1.56, chrono: 1.44,
  tempest: 1.56, starfall: 2.66, ink: 1.88, maelstrom: 1.62, sakura: 2.48, paper: 2.04, blades: 2.86, glitch: 2.4, horizon: 2.34, eclipse: 2.46,
};
const shotOf = (ab) => (ab?.id?.startsWith('vfx-shots') ? SHOTS[ab.id.split('/')[1]] : undefined);
/** For the measuring script alone. */
export const PACE_OFF = { value: false };
/** An instant lane is struck as it is released. The eye still needs this much of it on the way. */
export const LEAST = .14;
const STEP = 1 / 30, FASTEST = 10;

function timing(ab, distance) {
  const own = CLOCK[ab?.id], shot = shotOf(ab); if (!own && !shot || PACE_OFF.value) return null;
  const facts = moveFacts(ab, { distance });
  return { natural: shot ?? own[0] + own[1] * distance, due: Math.max(LEAST, facts.kind === 'lane' ? facts.sweep : facts.beats[0] ?? 0), ground: facts.kind === 'zone' };
}
/** Seconds of the windup a slow cast may use: what rises from marked ground starts to rise while the caster still speaks.
 * A lane waits for the release, because its caster may still be walking. */
export function leadOf(ab, distance, castTime) { const t = timing(ab, distance); return t?.ground ? Math.min(castTime, Math.max(0, t.natural - t.due)) : 0; }
/** How much faster the cast must run until its first contact. 1 when it is on time already. */
export function paceOf(ab, distance, lead = 0) { const t = timing(ab, distance); return t && t.natural > 0 ? Math.min(FASTEST, Math.max(.4, t.natural / (t.due + lead))) : 1; }
/** Set a cast's pace. Instances are pooled: each is wrapped once and given its pace with every cast. */
export function keepPace(ab, instance, distance, lead = 0) {
  if (!instance?.update) return instance; const pace = paceOf(ab, distance, lead); instance.pace = pace; instance.blowAt = shotOf(ab) ?? null; if (instance.paced || pace === 1) return instance; instance.paced = true;
  const update = instance.update, coming = (o) => (o.blowAt ? o.t < o.blowAt : o.phase === 'travel');
  instance.update = function paced(dt, ...rest) {
    if (this.pace === 1 || !coming(this)) return update.call(this, dt, ...rest);
    let left = dt * this.pace, out; // in small steps, so nothing it throws on the way is skipped over
    while (left > 1e-6) { const step = Math.min(STEP, left); left -= step; out = update.call(this, step, ...rest); if (!coming(this)) { left /= this.pace; return left > 1e-4 ? update.call(this, left, ...rest) : out; } }
    return out;
  };
  return instance;
}
