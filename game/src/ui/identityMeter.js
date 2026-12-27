// What this hero is holding right now (Embers, Weight, Tempo ...), as a row of pips above the techniques. The simulation
// sends it as you.identity = { label, n, max } (shared/sim/identity.js); a hero whose rule holds nothing has no row, except
// while a mastery lets the Oath's rule count double (event 'vow'), when the row says so.
const node = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };

export function createIdentityMeter(ctx) {
  const el = node('div', 'ae-vow'), label = node('span', 'ae-vow__label'), pips = node('span', 'ae-vow__pips');
  el.hidden = true; pips.setAttribute('aria-hidden', 'true'); el.append(label, pips);
  let held = null, loud = false, timer = 0;
  function render() {
    el.hidden = !held && !loud;
    el.classList.toggle('is-loud', loud);
    if (el.hidden) return;
    const max = held?.max ?? 0, n = held?.n ?? 0;
    label.textContent = loud ? `${held?.label ?? 'The Oath'}, doubled` : held.label;
    while (pips.children.length > max) pips.lastElementChild.remove();
    while (pips.children.length < max) pips.append(node('i'));
    [...pips.children].forEach((pip, i) => pip.classList.toggle('is-lit', i < n));
    el.classList.toggle('is-full', max > 0 && n >= max);
  }
  const take = (you) => { if (you?.identity !== undefined) { held = you.identity; render(); } };
  const offs = [
    ctx.bus.on('net:you', (p) => take(p?.you ?? p)),
    ctx.bus.on('net:ev', (p) => {
      const e = p?.e ?? p;
      if (e?.type !== 'vow' || e.id !== ctx.net?.selfId) return;
      loud = true; clearTimeout(timer); timer = setTimeout(() => { loud = false; render(); }, e.ms); render();
    }),
  ];
  take(ctx.net?.you);
  return { el, dispose() { clearTimeout(timer); for (const off of offs) off?.(); el.remove(); } };
}
