// Staging for the Atelier casts. The imported spells are kept as they came; each one is a small sculpture (a hound, a
// needle, a pair of calipers) that their shared layers bury: a glass dome and a floor ring at every contact, a
// white-hot lattice under every weight, one black hole for three different voids. Here the shared layers step back and
// the sculpture leads. Presentation only: contacts, timing and hit discs are the cast's own.

/** Void casts whose own art is hidden behind the pack's stock singularity. */
const OWN_FORM = new Set(['hollow-spindle', 'blank-monument', 'oubliette-reel']);

function scaled(object, method, change) {
  const base = object?.[method]; if (typeof base !== 'function') return;
  object[method] = function staged(...args) { const out = base.apply(this, args); change.call(this, ...args); return out; };
}

/** The diving bell is blown from blood, not cast in plastic: thin where you look through it, thick at its edge. Whoever it
 *  has caught can be seen inside. */
function thinShell(material) {
  if (!material || material.userData.thin) return; material.userData.thin = true;
  const compile = material.onBeforeCompile, key = material.customProgramCacheKey;
  material.transparent = true; material.depthWrite = false; material.needsUpdate = true;
  material.onBeforeCompile = function (shader, renderer) {
    compile?.call(this, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float edge = 1. - abs(dot(normalize(normal), normalize(vViewPosition)));
      diffuseColor.a *= mix(.16, .92, smoothstep(.25, .95, edge));
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = function () { return `${key?.call(this) ?? ''}|thin`; };
}

/** Rebalance one cast instance. Pooled instances are staged once. */
export function stageAtelier(id, instance) {
  if (!instance?.groundField || instance.staged) return instance; instance.staged = true;
  const line = !instance.groundField.isZone;
  // Contact smoke: a puff at the foot of the blow, never a bell jar over the whole scene.
  scaled(instance.contactVolume, 'strike', function () { this.mesh.material.uniforms.radius.value = Math.min(line ? 1.05 : 1.7, this.mesh.material.uniforms.radius.value * .6); });
  scaled(instance.contactVolume, 'update', function () { this.mesh.material.uniforms.opacity.value *= line ? .42 : .55; });
  // Floor: a bed for the sculpture to stand on.
  scaled(instance.groundField, 'update', function () { this.mesh.material.uniforms.uAlpha.value *= line ? .42 : .6; });
  scaled(instance.groundField, 'strike', function () { if (line) this.mesh.scale.multiplyScalar(.72); });
  // The raised crust and the printed ring of each contact: a trail of marks, not a chain of cages.
  if (line) {
    if (instance.relief) instance.relief.footprintScale *= .5;
    if (instance.contactLight) { instance.contactLight.footprint *= .55; instance.contactLight.contactScale *= .6; }
  }
  // The stock cue blows the same glass bubble and shock ring at every contact of every spell. A line cast keeps its
  // sparks alone; a zone keeps one soft bubble for its blow.
  const air = instance.atelierFx, cue = air?.cue;
  if (cue) air.cue = function quietCue(position, radius) { if (!line) cue.call(this, position, radius * .55); };
  const bent = instance.art?.bent;
  if (bent?.defaults) bent.defaults = { ...bent.defaults, gsGlow: .5, gsLine: .006, gsRings: Math.min(8, bent.defaults.gsRings ?? 9), gsSpokes: 18, gsWell: .7, gsMassSize: 1.3, gsColorA: '#e8b978', gsColorB: '#a9713f', gsColorC: '#4b2f7c' };
  if (id === 'ruby-diving-bell') {
    let own = instance.art; while (own && !own.canopy) own = own.art; // each layer of the pack wraps the last one's sculpture
    thinShell(own?.canopy.children[0]?.material);
  }
  const rig = instance.voidRig;
  // A rip in the air is a sliver. As wide as it is drawn in the pack it reads as a pine tree.
  rig?.tearGeo?.scale?.(.26, 1.15, 1);
  if (rig?.o && OWN_FORM.has(id)) {
    rig.o.keepOriginal = true; const masses = rig.masses; rig.masses = [];
    for (const m of masses) m.group.visible = false;
  }
  return instance;
}
