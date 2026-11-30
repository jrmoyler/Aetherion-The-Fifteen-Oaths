// Rig discovery by bone NAME (never by count or index), so the runtime works on the original 23-joint hero rig,
// the re-rigged heroes (twist, finger, cloth and weapon helper bones) and every creature skeleton.
// GLTFLoader strips punctuation from node names ("shoulder.L" → "shoulderL", "cloth_back.01" → "cloth_back01"),
// so names are normalised to lowercase alphanumerics before matching.

export const norm = name => String(name ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

const SIDE = '(l|r|left|right)';
const PATTERNS = {
  hips: /^(hips|pelvis|hip)$/,
  spine: /^(spine|spine0|spine00|abdomen|torso)$/,
  spine1: /^(spine1|spine01|chest0?|spine2?lower)$/,
  spine2: /^(spine2|spine02|chest|upperchest|chest1)$/,
  neck: /^(neck|neck0?1?)$/,
  head: /^head$/,
  thigh: new RegExp(`^(thigh|upperleg|upleg|leftupleg|rightupleg)${SIDE}$`),
  shin: new RegExp(`^(shin|calf|lowerleg|leg|knee)${SIDE}$`),
  foot: new RegExp(`^(foot|ankle)${SIDE}$`),
  toe: new RegExp(`^(toe|toes|toebase|ball)${SIDE}$`),
  hand: new RegExp(`^(hand|wrist)${SIDE}$`),
  upperarm: new RegExp(`^(upperarm|arm)${SIDE}$`),
};
const sideOf = n => (/(l|left)$/.test(n) ? 'L' : 'R');
// Secondary-motion helpers: authored cloth/hair/weapon helpers on heroes, tails and ears on creatures.
const SPRING = /^(cloth|cape|cloak|skirt|tassel|hair|braid|ponytail|sash|scarf|tabard|flap|ribbon|tail|ear|weapon|sheath|antenna|whisker)/;
const NOT_SPRING = /(twist|finger|thumb|index|middle|ring|pinky|socket)/;
export const isSpringName = n => SPRING.test(n) && !NOT_SPRING.test(n);

/** Spring parameters per helper family (stiffness k, damping c, max swing radians, gravity share). */
export function springParams(n) {
  if (/weapon|sheath/.test(n)) return { k: 260, c: 22, max: 0.18, g: 0.0 };
  if (/ear|antenna|whisker/.test(n)) return { k: 140, c: 12, max: 0.5, g: 0.1 };
  if (/tail/.test(n)) return { k: 55, c: 7, max: 0.75, g: 0.25 };
  if (/hair|braid|ponytail|ribbon|tassel/.test(n)) return { k: 70, c: 8, max: 0.7, g: 0.5 };
  return { k: 90, c: 10, max: 0.55, g: 0.45 }; // cloth, cape, skirt, sash
}

/**
 * Find the bones of a skinned body by name. Returns
 * { bones: Map<normName, Bone>, hips, spine:[...], neck, head, legs:{L,R}:{thigh,shin,foot,toe},
 *   upper: Set<boneName> (every bone under spine1, twist/finger bones included), springs: [[Bone,...]], biped }.
 */
export function discoverRig(root) {
  const bones = new Map();
  root.traverse(node => { if (node.isBone || node.type === 'Bone') { const n = norm(node.name); if (!bones.has(n)) bones.set(n, node); } });
  const find = re => { for (const [n, b] of bones) if (re.test(n)) return b; return null; };
  const findSide = (re, side) => { for (const [n, b] of bones) if (re.test(n) && sideOf(n) === side) return b; return null; };
  const hips = find(PATTERNS.hips);
  const spine0 = find(PATTERNS.spine), spine1 = find(PATTERNS.spine1), spine2 = find(PATTERNS.spine2);
  const neck = find(PATTERNS.neck), head = find(PATTERNS.head);
  const spine = [spine0, spine1, spine2].filter((b, i, a) => b && a.indexOf(b) === i);
  const isAncestor = (a, b) => { for (let p = b?.parent; p; p = p.parent) if (p === a) return true; return false; };
  const legs = {};
  for (const side of ['L', 'R']) {
    const thigh = findSide(PATTERNS.thigh, side), shin = findSide(PATTERNS.shin, side), foot = findSide(PATTERNS.foot, side);
    // A usable leg is a real chain thigh → shin → foot (helpers such as half_thigh/thigh_twist are not matched).
    if (thigh && shin && foot && isAncestor(thigh, shin) && isAncestor(shin, foot)) legs[side] = { thigh, shin, foot, toe: findSide(PATTERNS.toe, side) };
  }
  // Upper-body mask: everything under the first chest-level spine bone. Falls back to the hips' spine child.
  const maskRoot = spine1 ?? spine2 ?? (spine0 ? spine0.children.find(c => c.isBone) ?? spine0 : null);
  const upper = new Set();
  if (maskRoot && hips && isAncestor(hips, maskRoot)) maskRoot.traverse(n => { if (n.isBone || n.type === 'Bone') upper.add(n.name); });
  // Spring chains: consecutive helper bones, top-most first. A helper whose parent is also a helper continues it.
  const springs = [];
  const springSet = new Set([...bones].filter(([n]) => isSpringName(n)).map(([, b]) => b));
  for (const b of springSet) {
    if (springSet.has(b.parent)) continue;
    const chain = [b];
    for (let c = b; ;) { const next = c.children.find(k => springSet.has(k)); if (!next) break; chain.push(next); c = next; }
    springs.push(chain);
  }
  const hands = { L: findSide(PATTERNS.hand, 'L'), R: findSide(PATTERNS.hand, 'R') };
  return {
    bones, hips, spine, neck, head, legs, hands, upper, springs, maskRoot,
    biped: !!(legs.L && legs.R && hips),
    get: name => bones.get(norm(name)) ?? null,
  };
}

/** Split a clip into lower (everything not masked) and upper (bones in `upper`) halves. Cached per clip + mask. */
const splitCache = new WeakMap();
export function splitClip(clip, upper) {
  if (!upper?.size) return { lower: clip, upper: null };
  let byMask = splitCache.get(clip);
  if (!byMask) splitCache.set(clip, byMask = new Map());
  const key = [...upper].sort().join(',');
  if (byMask.has(key)) return byMask.get(key);
  const boneOf = t => t.name.slice(0, t.name.lastIndexOf('.'));
  const up = clip.tracks.filter(t => upper.has(boneOf(t)));
  const lo = clip.tracks.filter(t => !upper.has(boneOf(t)));
  const make = (tracks, tag) => { const c = clip.clone(); c.name = `${clip.name}@${tag}`; c.tracks = tracks.map(t => t.clone()); c.duration = clip.duration; return c; };
  const out = { lower: lo.length ? make(lo, 'lower') : null, upper: up.length ? make(up, 'upper') : null };
  byMask.set(key, out);
  return out;
}
