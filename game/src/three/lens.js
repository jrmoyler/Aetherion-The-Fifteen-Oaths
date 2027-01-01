// What the lens is doing, decided once a frame and written into the post chain (postprocessing.js): where the picture goes
// soft (depthOfField.js), and how far its corners close in (the vignette of cinematic-profile.js).
//
// In play only what is far off is a little soft. Talking, a told scene, or standing still before a view draws the focus in to
// the hero; a fight never does, except for the blink in which a heavy blow lands (`lens:focus`).
import { prefs } from '../ui/prefs.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), TAU_IN = .45, TAU_OUT = .14;
/** Longest a blow may hold the background soft, seconds. */
export const BLINK = .35;

/** Focus for a kind of moment. `hero`: metres from the lens to the hero. `start` metres, `aperture` a share of the picture's height. */
export function focusFor(mood, hero) {
  if (mood === 'talk') return { start: hero + 3.5, aperture: .0085 };
  // A real lens opens the background up only when its subject is near: a wide establishing shot stays clear.
  if (mood === 'scene') return { start: hero * 1.3 + 2.5, aperture: .0105 * Math.min(1, 6 / Math.max(hero, .1)) };
  if (mood === 'view') return { start: hero + 16, aperture: .0042 };
  return { start: Math.max(70, hero + 40), aperture: .0016 };
}
/** 0..1 through a blow's blink: there at once, then let go. */
export const blink = (age, length) => age < 0 || age >= length ? 0 : (1 - age / length) ** 1.5;
/** How far the corners close in, over what the realm's own mood asks for. */
export function cornerShade({ dark = 0, hearth = 0, roof = 0, scene = 0, talk = 0 }) {
  return Math.min(.5, .1 + dark * .14 + Math.max(hearth, roof) * .18 + Math.max(scene * .2, talk * .14));
}

/** `ctx.postprocessing` is read and written; call `update()` right before the picture is drawn, paused or not. */
export function initLens(ctx) {
  const post = ctx.postprocessing, offs = [], now = { start: 70, aperture: 0, corner: .1, hearth: 0 };
  let strength = 0, calm = false, talking = false, hit = -9, hitLength = .2, hitStrength = 0, last = performance.now() / 1000, look = 0, still = 0, foe = false, roof = 0, fires = null, wanted = false;
  const media = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const refresh = () => { strength = clamp(Number(prefs.get('focusBlur')) || 0); calm = Boolean(media?.matches || prefs.get('reduceMotion')); };
  refresh(); offs.push(prefs.subscribe(refresh)); media?.addEventListener?.('change', refresh); offs.push(() => media?.removeEventListener?.('change', refresh));
  const on = (name, fn) => { const off = ctx.bus?.on?.(name, fn); if (off) offs.push(off); };
  on('lens:focus', (e) => { hit = performance.now() / 1000; hitStrength = clamp(e?.strength ?? .6); hitLength = clamp((e?.ms ?? 200) / 1000, .05, BLINK); });
  // Someone is speaking, or the hero is being looked over.
  on('ui:pause', (e) => { talking = Boolean(e?.paused) && (e.reason === 'dialog' || e.reason === 'character'); });
  /** A few times a second: who is near, what is overhead, what burns close by. */
  function survey(hero) {
    foe = false; const at = hero.position, self = ctx.net?.selfId;
    ctx.actors?.forEach?.((a) => { if (!foe && a !== hero && a.id !== self && a.kind === 'mob' && a.alive !== false && Math.hypot(a.position.x - at.x, a.position.z - at.z) < 36) foe = true; });
    const top = ctx.collision?.ceilingAt?.(at.x, at.z, .4, at.y + 2.2, at.y + 11); roof = top < Infinity ? 1 : 0;
    fires ??= ctx.scene?.getObjectByName?.('Authored sanctuary illumination') ?? null;
  }
  function warmth(at) {
    let sum = 0; for (const l of fires?.children ?? []) if (l.intensity > .1) sum += l.intensity * .12 * Math.max(0, 1 - Math.hypot(l.position.x - at.x, l.position.y - at.y - 1, l.position.z - at.z) / 9);
    return clamp(sum);
  }
  function update() {
    const time = performance.now() / 1000, dt = clamp(time - last, 0, .1); last = time; wanted = false;
    const hero = ctx.actors?.player, orbit = ctx.actors?.orbit, cam = ctx.camera; if (!hero?.position || !cam) return;
    if ((look -= dt) <= 0) { look = .4; survey(hero); }
    const p = cam.position, away = Math.hypot(hero.position.x - p.x, hero.position.y + 1.2 - p.y, hero.position.z - p.z), scene = Boolean(ctx.cinematicActive);
    still = !scene && !talking && !foe && orbit && !(orbit.combatT > 0) && orbit.lookIdle > .5 && orbit.speed < .25 ? still + dt : 0;
    const mood = scene ? 'scene' : talking ? 'talk' : still > 2.2 ? 'view' : 'play', goal = focusFor(mood, away);
    const k = 1 - Math.exp(-dt / (goal.start < now.start ? TAU_IN : TAU_OUT)), kc = 1 - Math.exp(-dt / .7);
    // Distances are eased as the eye takes them, by ratio. The start never lags behind a hero who walks away from the lens.
    now.start = Math.max(away + 2, now.start * (goal.start / now.start) ** k); now.aperture += (goal.aperture - now.aperture) * k;
    const pulse = blink(time - hit, hitLength) * hitStrength, target = pulse ? ctx.actors.get?.(ctx.combat?.target) : null;
    const reach = target?.position ? Math.hypot(target.position.x - p.x, target.position.z - p.z) + (target.radius ?? 1) + 3 : 0;
    const focus = post.passes?.focus;
    if (focus) {
      const from = Math.max(away + 6, reach);
      focus.start = pulse && !scene && !talking ? Math.min(now.start, now.start + (from - now.start) * Math.min(1, pulse * 3)) : now.start;
      focus.aperture = calm ? 0 : Math.max(now.aperture, pulse * .007) * strength / .6;   // .6 is the slider's resting place
      // A menu holds the last picture: ask for a few more until the focus has come to rest.
      wanted = !post.lean && !calm && strength > 0 && Math.abs(goal.aperture - now.aperture) > 2e-4;
    }
    const dark = clamp(ctx.render?.dark ?? 0);
    now.corner += (cornerShade({ dark, hearth: now.hearth, roof, scene: +scene, talk: +talking }) - now.corner) * kc;
    now.hearth += (warmth(hero.position) * (.35 + .65 * dark) - now.hearth) * kc;
    if (post.grade) { post.grade.corner.value = now.corner; post.grade.hearth.value = Math.max(now.hearth, roof * .5); }
  }
  return { update, now, /** True while a held picture still has to be drawn again. */ get moving() { return wanted; }, dispose() { for (const off of offs) off(); } };
}
