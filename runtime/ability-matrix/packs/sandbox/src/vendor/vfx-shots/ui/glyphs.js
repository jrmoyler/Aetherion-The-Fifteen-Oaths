/**
 * Shot sigils for the HUD — drawn inline so they inherit `currentColor` (the
 * slot's `--accent`) and need no image assets.
 *
 * A 100×100 box, stroke only, so each mark reads clearly at 30px in the bar.
 */

const WRAP = (body) =>
  `<svg class="glyph-svg" viewBox="0 0 100 100" aria-hidden="true" fill="none"
     stroke="currentColor" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

/** 01 Prism Cathedral — pointed arch with central prism diamond. */
const PRISM = WRAP(`
  <path d="M50 10L78 46V86H22V46L50 10Z"/>
  <path d="M50 26L62 46L50 66L38 46L50 26Z"/>
  <path d="M50 10V26M22 66L38 46M78 66L62 46"/>
`);

/** 02 Mercury Hydra — three rising serpentine necks over a chrome pool. */
const MERCURY = WRAP(`
  <ellipse cx="50" cy="80" rx="34" ry="10"/>
  <path d="M50 76C50 54 42 42 50 22C54 14 62 18 58 26"/>
  <path d="M36 76C26 58 18 46 28 30C33 24 40 28 36 35"/>
  <path d="M64 76C74 58 82 46 72 30C67 24 60 28 64 35"/>
`);

/** 03 Solar Lotus — layered lotus petals radiating around a solar core. */
const SOLAR = WRAP(`
  <circle cx="50" cy="48" r="12"/>
  <path d="M50 12C58 24 58 34 50 36C42 34 42 24 50 12Z"/>
  <path d="M22 30C36 30 42 38 40 44C32 46 24 40 22 30Z"/>
  <path d="M78 30C64 30 58 38 60 44C68 46 76 40 78 30Z"/>
  <path d="M16 62C28 54 38 56 42 62C34 72 22 72 16 62Z"/>
  <path d="M84 62C72 54 62 56 58 62C66 72 78 72 84 62Z"/>
  <path d="M30 82C40 72 60 72 70 82"/>
`);

/** 04 Chrono Fracture — clock dial split by a fracture seam. */
const CHRONO = WRAP(`
  <circle cx="50" cy="50" r="34"/>
  <path d="M50 26V50L67 60"/>
  <path d="M50 16V21M50 79V84M16 50H21M79 50H84"/>
  <path d="M22 22L42 42M58 58L78 78"/>
`);

/** 05 Aurora Leviathan — breaching whale arc with aurora ribbons. */
const AURORA = WRAP(`
  <path d="M18 68C22 34 52 20 76 34C66 44 62 54 68 68"/>
  <path d="M68 68L82 58M68 68L82 78"/>
  <path d="M16 80C34 72 54 88 84 78"/>
  <path d="M28 24C44 12 64 14 82 22"/>
`);

/** 06 Sand Djinn — whirling funnel rising into crowned shoulders. */
const DJINN = WRAP(`
  <path d="M50 86C36 74 64 64 46 52C32 44 68 38 50 26"/>
  <path d="M28 32C34 22 66 22 72 32"/>
  <path d="M40 16L50 24L60 16"/>
  <path d="M24 72C40 66 60 78 76 72"/>
`);

/** 07 Cryo Dendrite Nova — six-fold crystalline dendrite starburst. */
const CRYO = WRAP(`
  <path d="M50 12V88M17 31L83 69M83 31L17 69"/>
  <path d="M50 24L41 33M50 24L59 33M50 76L41 67M50 76L59 67"/>
  <path d="M28 37L29 49M28 37L39 31M72 63L71 51M72 63L61 69"/>
  <path d="M72 37L71 49M72 37L61 31M28 63L29 51M28 63L39 69"/>
`);

/** 08 Abyssal Spore Bloom — luminous jellyfish-mushroom cap and tendrils. */
const SPORE = WRAP(`
  <path d="M18 50C18 28 32 16 50 16C68 16 82 28 82 50C68 44 32 44 18 50Z"/>
  <path d="M50 46V84"/>
  <path d="M36 48C34 62 28 70 24 80"/>
  <path d="M64 48C66 62 72 70 76 80"/>
  <circle cx="32" cy="30" r="2.5"/>
  <circle cx="54" cy="26" r="2.5"/>
  <circle cx="66" cy="34" r="2.5"/>
`);

/** 09 Orbital Lance — vertical beam punching through targeting rings. */
const ORBITAL = WRAP(`
  <path d="M50 10V86"/>
  <path d="M42 14V76M58 14V76"/>
  <ellipse cx="50" cy="76" rx="34" ry="11"/>
  <ellipse cx="50" cy="40" rx="22" ry="7"/>
`);

/** 10 Banshee Requiem — rising spirit wisp framed by swirling wraith arcs. */
const BANSHEE = WRAP(`
  <path d="M50 18C62 28 62 46 50 56C38 46 38 28 50 18Z"/>
  <path d="M50 56V84"/>
  <path d="M22 68C16 48 26 28 42 22"/>
  <path d="M78 68C84 48 74 28 58 22"/>
  <ellipse cx="50" cy="80" rx="28" ry="8"/>
`);

/** Keyed by the ids in `ELEMENTS`. */
export const ELEMENT_SIGILS = {
  prism: PRISM,
  mercury: MERCURY,
  solar: SOLAR,
  chrono: CHRONO,
  aurora: AURORA,
  djinn: DJINN,
  cryo: CRYO,
  spore: SPORE,
  orbital: ORBITAL,
  banshee: BANSHEE
};
