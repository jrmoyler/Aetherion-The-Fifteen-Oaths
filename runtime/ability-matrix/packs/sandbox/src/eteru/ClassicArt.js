// The early collection was composed around a close tracking camera. The arena
// instead keeps the caster, target and floor in frame. Make the fine strokes
// legible from that distance while retaining the original anchors and timing.
const accents = new Map([
  ['trail', [39, 48, 536, 812]],
  ['dust', [8, 21, 24, 26, 33, 37, 117, 118, 131, 146, 209, 230, 311, 313, 314, 316, 339, 344, 369, 445, 452, 523, 563]],
  ['motes', [10, 12, 20, 23, 25, 34, 65, 79, 94, 124, 125, 126, 139, 145, 170, 173, 175, 201, 202, 205, 215, 223, 228, 229, 237, 243, 246, 250, 264, 285, 289, 301, 304, 315, 319, 323, 325, 341, 346, 385, 396, 397, 405, 425, 435, 439, 450, 460, 470, 551, 555, 572, 576, 583, 588, 597, 610, 618, 619, 622, 631, 635, 638, 640, 643, 650, 672, 681, 695, 723, 726, 753, 759, 769, 779, 785, 788, 791, 799, 821, 849, 852, 855, 878, 893, 895, 910, 917, 930, 942, 960, 974, 975, 988, 998]],
  ['ripple', [15, 22, 166, 178]],
  ['sparks', [11, 13, 16, 17, 36, 46, 47, 105, 119, 128, 130, 136, 144, 220, 238, 240, 293, 307, 338, 393, 497, 542]],
  ['crack', [9, 18, 845]],
  ['mist', [57, 96, 111, 127, 129, 140, 150, 180, 191, 224, 287, 288, 299, 300, 320, 336, 394, 404, 428, 436, 449, 480, 493, 495, 522, 539, 591, 592, 630, 633, 693, 735, 738, 777, 811, 846, 908, 912, 919, 925, 926, 937, 947, 973, 994]],
  ['stars', [5, 42, 70, 78, 80, 88, 90, 98, 108, 110, 135, 142, 174, 188, 189, 196, 197, 239, 350, 459, 466, 479, 534, 552, 570, 598, 624, 634, 644, 659, 724, 732, 746, 748, 757, 775, 776, 782, 798, 827, 838, 856, 882, 889, 894, 906, 933, 939, 976, 979, 987, 992, 993, 997]],
  ['leaves', [343, 567, 571, 841]],
  ['smoke', [69]],
  ['bolt', [547]],
  ['runes', [716, 835, 920]],
  ['web', [802]],
  ['wave', [810]],
  ['crystals', [813, 815, 830]],
  ['vines', [816]],
  ['aura', [808, 848]],
  ['flame', [934]],
  ['wall', [806]],
  ['splash', [71, 902]],
  ['ripple', [206]],
  ['shards', [3, 16, 36, 214]],
  ['leaves', [228, 237]],
  ['bolt', [99]],
  ['sparks', [56, 264, 296]],
  ['bubbles', [20]],
  ['fireflies', [64, 569, 594]],
  ['crack', [960]],
  ['sparks', [315]],
  ['flame', [975]],
  ['trail', [993]],
  ['runes', [672,696,725,732,758,799]],
  ['wave', [780]],
  ['sparks', [785,788,798]],
  ['trail', [735,738,746]],
  ['stars', [707,748]],
  ['stars', [630,693]],
  ['wave', [674,690]],
  ['shards', [319, 342, 428, 455, 492, 558, 579, 585, 598]],
  ['crack', [326, 466, 497, 551, 588]],
  ['bolt', [516, 533, 539, 542]],
  ['ripple', [383, 385, 387, 408, 414, 479, 500, 546]],
  ['trail', [323, 394, 396, 397]],
  ['sparks', [436, 449, 495, 522, 549]]
].flatMap(([kind, ids]) => ids.map(id => [id, kind])));

const scale = new Map([
  [1.5, [1, 2, 3, 7, 9, 12, 13, 16, 17, 18, 27, 34, 36, 37, 47, 50, 111, 125, 126, 140, 173, 188, 189, 196, 237, 239, 243, 314, 315, 394, 396, 439, 460, 497, 523, 547, 571, 631, 640, 644, 672, 724, 738, 746, 779, 791, 798, 849, 895, 902, 906, 908, 912, 919, 925, 926, 937, 942, 947, 973, 975, 988, 998]],
  [1.23, [4, 5, 14, 19, 20, 33, 79, 88, 94, 96, 99, 108, 113, 119, 128, 130, 135, 136, 139, 141, 150, 160, 167, 174, 175, 178, 180, 186, 187, 190, 191, 197, 201, 208, 209, 215, 220, 223, 224, 228, 229, 230, 238, 240, 246, 250, 264, 285, 287, 288, 293, 299, 300, 301, 304, 306, 307, 311, 313, 316, 319, 320, 323, 325, 336, 338, 339, 341, 343, 344, 346, 347, 350, 369, 393, 397, 404, 405, 425, 432, 435, 436, 449, 450, 452, 466, 479, 480, 495, 522, 534, 539, 542, 551, 552, 555, 563, 567, 572, 576, 583, 588, 590, 591, 592, 597, 598, 618, 622, 624, 630, 633, 635, 638, 643, 650, 659, 681, 693, 695, 726, 735, 753, 757, 775, 776, 777, 782, 821, 838, 852, 855, 856, 878, 889, 893, 894, 910, 917, 939, 960, 974, 976, 979, 992, 997]],
  [.84, [66, 67, 91, 116, 198, 509, 581, 595]],
  [2, [202, 205, 206, 536, 994]],
  [.69, [964]]
].flatMap(([factor, ids]) => ids.map(id => [id, factor])));

// Match only pinned classic shader blocks, never their modifier layers. Increase
// the *stroke*, not the whole particle path. Keep the smaller particles to
// preserve depth and avoid increasing particle counts on low-detail devices.
function stroke(node, kind) {
  const mat = node.material;
  if (!mat?.isShaderMaterial || mat.uniforms.extra?.value !== 0) return;
  const shader = mat.vertexShader;
  if (kind === 'sparks' || kind === 'dust') {
    const gain = kind === 'sparks' ? '1.6 + 1.85 * d' : '1.2 + .8 * d';
    mat.vertexShader = shader.replace('float trail=.5*speed', 'size *= ' + gain + '; float trail=.5*speed');
  } else if (kind === 'shards') {
    mat.vertexShader = shader.replace('p+=point;', 'p+=point*(1.45+1.35*b);');
  } else if (kind === 'leaves' || kind === 'fireflies' || kind === 'motes' || kind === 'stars') {
    // Leave wide haze sprites at native size. Pick the leading edge by seed.
    const gain = kind === 'leaves' ? '2.9' : '1.25';
    mat.vertexShader = shader.replace('position.xy*sz', 'position.xy*sz*(1.+step(sz.x,.30)*(.38+' + gain + '*f*f))');
  }
}

// Warm the penumbra of soot, blood and ash where their darkest palette
// stops were disappearing into the blue floor of the arena.
const lift = new Map([
  ['#725045', [12, 17, 69, 96, 113, 119, 128, 425]],
  ['#9c1a32', [23, 65, 71, 191, 301, 323]],
  ['#a55b20', [70, 450]],
  ['#9b6250', [202]],
  ['#926b48', [551, 552, 555, 563, 571, 583, 590, 591]],
  ['#773d9d', [588, 597]],
  ['#bb2131', [618, 619, 622, 624, 643, 650, 902, 917]],
  ['#146a87', [644]],
  ['#673d91', [659, 681, 693]],
  ['#5d367f', [753, 757, 769, 775, 776, 788, 791, 798, 852, 856, 894, 910, 926, 933, 960]],
  ['#937052', [849, 895]],
  ['#a70c2b', [882]],
  ['#917458', [975, 998]],
  ['#4a8e50', [64]],
  ['#e05213', [127]],
  ['#896e62', [146]]
].flatMap(([color, ids]) => ids.map(id => [id, color])));

export function classicArt(source, createVFX) {
  const state = { ...source, colors: [...source.colors], mods: [...source.mods] };
  const { id, kind, mods } = state;
  if (lift.has(id)) state.colors[0] = lift.get(id);
  const accent = accents.get(id);
  if (accent && accent !== kind && !mods.includes(accent)) mods.push(accent);
  if (kind === 'steps') state.scale *= scale.get(id) ?? 1.45;
  else if (kind === 'trail' && id !== 970) state.scale *= scale.get(id) ?? 1.18;
  else state.scale *= scale.get(id) ?? 1;

  if (id === 977) state.subject = 'cloud';
  if (id === 206) state.colors = ['#844527', '#ffb04f', '#fff0ad'];
  if (id === 228) state.colors = ['#764122', '#dba563', '#fff1cf'];
  if (id === 237) state.colors = ['#164531', '#7ba444', '#ccf598'];
  if (id === 439) state.colors = ['#3c2116', '#ff7113', '#ffe42c'];
  if (id === 845) state.dismissShield = true;
  if (id === 802 || id === 818 || id === 841) state.discShield = true;
  if (id === 819 || id === 846) state.domeShield = true;
  if (id === 841) state.shieldCopies = 4;
  const fx = createVFX(state);
  // Scale local arrow geometry only. The Flight anchor controls targeting,
  // and the cast adapter rescales its X path to match the combat span.
  if (state.arrowProjectile || id === 291) {
    const carrier = fx.group.getObjectByName('Flight anchor');
    for (const child of carrier?.children ?? []) {
      child.scale.x *= 1.2;
      child.scale.y *= 2.25;
      child.scale.z *= 2.25;
    }
  }
  // Keep the ward surface clear by carrying the accent outside the shell.
  if (id === 808 || id === 848) {
    const orbit = fx.group.getObjectByName('aura');
    orbit?.scale.set(1.8, 1.6, 1.8);
  }
  if (id === 994) fx.group.getObjectByName('stars')?.scale.multiplyScalar(1.6);
  if (id === 816) fx.group.getObjectByName('vines')?.scale.multiplyScalar(1.75);
  fx.group.traverse(node => {
    stroke(node, kind);
    if (state.dripFall && node.name === 'Hydro · wind-driven rain') {
      const mat = node.material;
      mat.vertexShader = mat.vertexShader.replace('w=.054;l=.064+.1*age;', 'w=.168;l=.19+.22*age;');
    }
  });
  return fx;
}
