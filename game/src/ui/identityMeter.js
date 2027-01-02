// What this hero is holding right now (Embers, Weight, Tempo ...), as a row of pips above the techniques. The simulation
// (and, beside it, what the Oath runs on: you.cost, shared/oath-costs.js). It
// sends it as you.identity = { label, n, max } (shared/sim/identity.js); a hero whose rule holds nothing has no row, except
// while a mastery lets the Oath's rule count double (event 'vow'), when the row says so.
const node = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };

export function createIdentityMeter(ctx) {
  const el = node('div', 'ae-vow'), label = node('span', 'ae-vow__label'), pips = node('span', 'ae-vow__pips');
  const runs = node('span', 'ae-vow__label'), stock = node('span', 'ae-vow__pips ae-vow__stock');
  el.hidden = true; pips.setAttribute('aria-hidden', 'true'); stock.setAttribute('aria-hidden', 'true'); el.append(label, pips, runs, stock);
  const fill = (row, n, max) => {
    while (row.children.length > max) row.lastElementChild.remove();
    while (row.children.length < max) row.append(node('i'));
    for (let i = 0; i < max; i++) row.children[i].classList.toggle('is-lit', i < n);
  };
  let cost = null, held = null, loud = false, timer = 0;
  function render() {
    el.hidden = !held && !loud && !cost;
    el.classList.toggle('is-loud', loud);
    if (el.hidden) return;
    const max = held?.max ?? 0, n = held?.n ?? 0;
    label.textContent = loud ? `${held?.label ?? 'The Oath'}, doubled` : held?.label ?? '';
    label.hidden = !label.textContent; pips.hidden = !max;
    fill(pips, n, max); fill(stock, cost?.n ?? 0, cost?.max ?? 0);
    runs.textContent = cost?.label ?? ''; el.classList.toggle('is-dry', cost?.n === 0);
    el.classList.toggle('is-full', max > 0 && n >= max);
  }
  const take = (you) => { if (you?.identity !== undefined) { held = you.identity; render(); } if (you?.cost !== undefined) { cost = you.cost; render(); } };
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
