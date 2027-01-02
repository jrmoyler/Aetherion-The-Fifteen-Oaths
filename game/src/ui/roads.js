import { trialFor, medalFor } from '@shared/ward-trials.js';
import { trialHud, seconds } from './trialHud.js';
import { atHall, positions, tasks, tradeAt, trades, wards } from '@shared/ward-plan.js';
import { STORIES } from '@shared/district-stories.js';
// The road book opens from the map, the journal or the normal interaction prompt.
// District history, prices and available actions always come from the last player snapshot.
import { DISTRICTS } from '@shared/districts.js';
import { DISTRICT_RANGE, districtStatus, trails } from '@shared/district-life.js';
import { migration } from '@shared/migrations.js';
import { trackDistrict, trackMark, trackTrailStart } from './questNavigation.js';
import { ESTATES } from '@shared/estates.js';
import { atClue, clueAt } from '@shared/district-clues.js';
import { h } from './dom.js';
import { ICONS } from './icons.js';
import './roads.css';

const sites = new Map(DISTRICTS.map(site => [site.n, site]));
const distance = (p, site) => Math.hypot(p.x - site.x, p.z - site.z);
const button = (label, onclick, key, cls = 'ae-btn') =>
  h('button', { type: 'button', class: cls, onclick, 'data-road': key }, label);
const line = (...children) => h('div', { class: 'ae-roads__line' }, ...children);
const note = text => h('p', { class: 'ae-roads__note' }, text);
const stateLabel = s => s.returned ? 'Revisited' : s.found && s.choice ? 'Secret found' : s.choice ? 'Decided' : s.seen ? 'Visited' : 'Unvisited';

export function createRoads(ui) {
  const { ctx, gs } = ui;
  const clock = trialHud(ui);
  const exit = () => ui.closeWindow('roads');
  const body = h('div', { class: 'ae-roads__pages ae-scroll' });
  const notice = h('div', { class: 'ae-roads__notice', role: 'status', hidden: true });
  const back = button('Index', () => view(null), 'index', 'ae-roads-link');
  const close = h('button', { type: 'button', class: 'ae-x', 'aria-label': 'Close district journal', html: ICONS.close, onclick: exit });
  const win = h('div', { class: 'ae-roads ae-window ae-panel', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-label': 'District journal' },
    h('div', { class: 'ae-titlebar' }, h('h2', null, 'All Roads'), back, close), body, notice);
  const journal = button('All Roads · Districts and story trails', () => open(), 'roads', 'ae-roads-link ae-roads-journal');
  let trailStart = null, sheet = false, marked = null;
  let site = null, tab = 'Nearby', signature = '', indexScroll = 0, lastRow = null;
  const status = n => districtStatus(gs.you.districts, n);
  const local = place => gs.alive && distance(gs.pos(), place) <= DISTRICT_RANGE;
  const say = text => { notice.textContent = text; notice.hidden = !text; };

  function pin(place) {
    gs.districtTarget = place;
    trailStart = null; clearInterval(marked?.watch); marked = null;
    trackDistrict(gs.quests, place);
    ui.emit('quests');
  }
  function open(place = null) {
    site = place;
    lastRow = null;
    indexScroll = 0;
    tab = 'Nearby';
    ui.openWindow('roads');
  }
  function view(place) {
    if (!site) { indexScroll = body.scrollTop; lastRow = document.activeElement?.dataset.road; }
    site = place;
    sheet = false;
    showPage();
    body.scrollTop = place ? 0 : indexScroll;
    const previous = !place && lastRow && body.querySelector(`[data-road="${lastRow}"]`);
    (previous || (place ? back : win)).focus({ preventScroll: true });
  }
  function showPage() {
    say('');
    refresh(true);
    // The offline world can pause between crossing the threshold and the
    // discovery tick. Ask the simulation to check range immediately in that case.
    if (site && local(site) && !status(site.n).seen) act(site, 'visit');
  }
  function action(p) {
    const active = gs.you.districts?.trial;
    if (active) return { label: 'Trial menu', d: 0, run: () => open(sites.get(active.n)) };
    for(const {site:place,rooms} of wards){
      if(distance(p,place)>84) continue;
      const seen=status(place.n);
      if(seen.seen&&!seen.found&&gs.alive&&atClue(p,place.n)){
        const clue=clueAt(place.n);
        return {label:clue.label,d:Math.hypot(p.x-clue.x,p.z-clue.z),run:()=>{open(place);look(place);}};
      }
      if(distance(p,place)>45) continue;
      const i=atHall(p,place.n);
      if(i<0) continue;
      return {label:trades[tradeAt(place.n,i)]+' · '+place.name,d:distance(p,rooms[i]),run:()=>open(place)};
    }
    const place = DISTRICTS.find(d => distance(p, d) <= DISTRICT_RANGE);
    return place ? { label: 'Explore ' + place.name, d: distance(p, place), run: () => open(place) } : null;
  }

  function act(place, op, price) {
    if (!local(place)) { say('Return to the district entrance to act.'); return; }
    const msg = { t: 'district', op, n: place.n };
    if (op === 'buy') msg.quote = price;
    say('');
    if (!ctx.net?.send?.(msg)) say('The district could not be reached. Check your connection.');
  }

  // The clue stands in the court, well past the gate, so it is checked against its own spot.
  function look(place) {
    say('');
    if (!ctx.net?.send?.({ t: 'district', op: 'look', n: place.n })) say('The district could not be reached. Check your connection.');
  }

  function row(place, key) {
    const s = status(place.n);
    const here = local(place);
    const label = gs.districtTarget === place ? 'Following' : stateLabel(s);
    const b = button(h('span', null, h('strong', null, place.name), h('small', null, place.place)),
      () => view(place), key, 'ae-roads__row');
    b.prepend(h('b', null, place.id));
    b.append(h('span', null, here ? 'Here' : `${Math.round(distance(gs.pos(), place))} m`, h('small', null, label)));
    return b;
  }

  function startOf(t) {
    const estate = ESTATES.find(e => e.id === t.start);
    if (!estate) return null;
    const pinned = trailStart === t.start;
    return button(pinned ? 'Stop following · ' + estate.label : 'Begins at ' + estate.label + ' · ' + Math.round(distance(gs.pos(), estate)) + ' m', () => {
      pin(null);
      if (!pinned) { trailStart = t.start; trackTrailStart(gs.quests, t, estate); ui.emit('quests'); }
      refresh(true);
    }, 'begin-' + t.start);
  }
  function trailCard(t) {
    const next = sites.get(t.steps[t.progress]);
    return h('section', { class: 'ae-roads__trail' },
      h('small', null, next ? `Trail · ${t.progress} / ${t.steps.length}` : 'Trail complete'),
      h('h3', null, t.name), h('p', null, t.text),
      t.start && !t.progress && startOf(t),
      next && next !== site && button('Next stop · ' + next.name, () => view(next), 'trail-' + next.n));
  }

  function trialCard(place) {
    const { n } = place;
    const spec = trialFor(n), book = gs.you.districts;
    const best = book?.visits?.[n]?.best;
    const medal = medalFor(n, best);
    const card = h('section', { class: 'ae-roads__trail' },
      h('small', null, best ? medal + ' · Best ' + seconds(best) : 'First clear · ' + spec.reward + 'g'),
      h('h3', null, spec.name), h('p', null, spec.brief),
      note('Gold ≤ ' + spec.par/1000 + 's' + (medal === 'Gold' ? '' : ' · +' + spec.goldBonus + 'g') +
        ' · Limit ' + spec.limit/1000 + 's'));
    const report = clock.reports.get(n);
    if (report) card.append(note('Last run on this device · ' + report.frames + ' frames · ' +
      report.fps.toFixed(1) + ' FPS · 95th percentile ' + report.p95.toFixed(1) + ' ms · ' +
      report.stalls + ' frames ≥ 50 ms'));
    const racing = book?.trial;
    if (racing && racing.n !== n) card.append(button('Active · ' + trialFor(racing.n).name,
      () => view(sites.get(racing.n)), 'active'));
    else if (racing || local(place)) {
      const op = racing ? 'quit' : 'start';
      if (!racing) card.append(note('Wait for the countdown, then follow the lights. Stay inside each ring as it fills.'));
      card.append(button(racing ? 'Leave trial' : best ? 'Race personal best' : 'Start trial', () => {
        if (ctx.net.send({ t: 'district', op, n })) exit();
        else say('The district could not be reached. Check your connection.');
      }, op, 'ae-btn ae-btn--primary'));
    } else card.append(note('Start at the district entrance.'));
    return card;
  }

  /** Goods on the covenant roads: what they cost where you stand, what is coming, and which road is broken. */
  function market() {
    const roads = ctx.caravans, goods = gs.you.goods, mins = ms => Math.max(1, Math.round(ms / 60000)) + ' min';
    if (!roads || !goods) return [note('The road book is still being written up.')];
    const fact = (name, small, right, under) => h('div', { class: 'ae-roads__row ae-roads__fact' }, h('span', null, h('strong', null, name), h('small', null, small)), h('span', null, right, h('small', null, under)));
    return [
      note(roads.sky()),
      ...(roads.work?.() ? [note(roads.work())] : []),
      ...(roads.rides?.() ? [note(roads.rides())] : []),
      ...roads.breaks().map(r => fact(r.name, 'Broken. Carts go round by ' + r.round, mins(r.left), 'to mend')),
      h('h4', null, 'Prices here'),
      ...roads.rows(goods).map(r => fact(r.name, r.from ? 'From ' + r.from : 'Made here', r.buy + 'g', r.from ? r.state + ' · sells for ' + r.sell + 'g' : r.state)),
      note('Any quartermaster deals in these. You may still buy ' + goods.left[0] + ' and sell ' + goods.left[1] + ' this watch. You have ' + (gs.you.gold ?? 0) + 'g.'),
      h('h4', null, 'On the road to you'),
      ...roads.due(goods.at).map(c => fact(c.good, 'From ' + c.from + (c.round ? ', round by ' + c.round + ' with half a load' : ''), mins(c.left), 'away')),
    ];
  }

  function index() {
    const book = gs.you.districts;
    const visited = DISTRICTS.filter(d => status(d.n).seen);
    const tabs = line(...['Nearby', 'By number', 'Trails', 'Trials', 'Trade'].map(name => {
      const b = button(name, () => { tab = name; refresh(true); body.scrollTop = 0; }, name, 'ae-roads-link');
      b.setAttribute('aria-pressed', String(tab === name));
      return b;
    }));
    const page = h('div', null, h('h3', null, 'Districts'), note(`${visited.length} of ${DISTRICTS.length} visited · Select a stop to mark it on the map.`));
    const cargo = sites.get(book?.cargo);
    if (cargo) {
      const origin = status(cargo.n);
      const dest = sites.get(origin.next);
      if (dest) page.append(button(`Deliver ${origin.goods} · ${dest.name} · ${status(dest.n).payout}g`, () => view(dest), 'cargo'));
    }
    if (marked) page.append(note(`Marked for you: ${marked.label}`), button('Stop following', () => { pin(null); refresh(true); }, 'stop', 'ae-roads-link'));
    if (gs.districtTarget) page.append(row(gs.districtTarget, 'pin'),
      button('Stop following', () => { pin(null); refresh(true); }, 'stop', 'ae-roads-link'));
    if (book?.trial) page.append(button('Active · ' + trialFor(book.trial.n).name,
      () => view(sites.get(book.trial.n)), 'active'));
    page.append(tabs);
    if (tab === 'Trials') {
      const best = n => book?.visits?.[n]?.best;
      const gold = DISTRICTS.filter(d => medalFor(d.n, best(d.n)) === 'Gold').length;
      const clears = DISTRICTS.filter(d => best(d.n)).length;
      page.append(note(clears + ' / 32 finished · ' + gold + ' gold medals'));
      const featured = [15, 9, 16];
      for (const n of [...featured, ...[...sites.keys()].filter(i => !featured.includes(i))]) {
        const d = sites.get(n);
        const entry = button(h('span', null, h('strong', null, trialFor(n).name),
          h('small', null, d.name)), () => view(d), 'trial-' + n, 'ae-roads__row');
        entry.prepend(h('b', null, d.id));
        entry.append(h('span', null, best(n) ? medalFor(n, best(n)) : local(d) ? 'Here' : 'Open',
          h('small', null, best(n) ? seconds(best(n)) : trialFor(n).par/1000 + 's gold')));
        page.append(entry);
      }
    }
    else if (tab === 'Trade') page.append(...market());
    else if (tab === 'Trails') page.append(...trails(book).map(trailCard));
    else {
      const p = gs.pos();
      const ordered = tab === 'Nearby' ? [...DISTRICTS].sort((a, b) => distance(p, a) - distance(p, b)) : DISTRICTS;
      page.append(...ordered.filter(d => d !== gs.districtTarget).map(d => row(d, 'site-' + d.n)));
    }
    return page;
  }

  function detail(place) {
    const { n, id, name } = place;
    const s = status(n);
    const here = local(place);
    const caption = h('header', { class: 'ae-roads__plate' },
      h('img', { src: new URL('./ui/roads/' + id + '.webp', document.baseURI).href, alt: '' }),
      h('div', null, h('small', null, `${id} · ${place.kind} · ${stateLabel(s)}`), h('h3', null, name)));
    // The whole plate: section, modular kit and the court's two States.
    const plate = button(sheet ? 'Hide design sheet' : 'Open design sheet', () => { sheet = !sheet; refresh(true); }, 'sheet', 'ae-roads-link');
    plate.setAttribute('aria-expanded', String(sheet));
    const art = sheet && h('img', { class: 'ae-roads__sheet', loading: 'lazy', width: 1536, height: 1024,
      src: new URL('./ui/roads/sheets/' + id + '.webp', document.baseURI).href,
      alt: `Design sheet for ${name}: the district in section, its modular kit and its two states` });
    const page = h('article', null, caption, plate, art, note(`${place.place} · ${here ? 'Here' : Math.round(distance(gs.pos(), place)) + ' m'}`));
    const nav = line();
    if (gs.districtTarget === place) nav.append(button('Stop following', () => { pin(null); refresh(true); }, 'stop'));
    else if (!here) nav.append(button('Follow district', () => { pin(place); exit(); }, 'follow', 'ae-btn ae-btn--primary'));
    nav.append(button('Mark on map', () => { pin(place); ui.openWindow('map'); }, 'map'));
    const trade = h('h4', { tabIndex: '-1' }, 'Trade route');
    if (s.seen) {
      const price = s.payout ? `Offer · ${s.payout}g` : s.stock ? `Market · ${s.price}g` : 'Sold out';
      nav.append(button(price, () => {
        trade.focus({ preventScroll: true });
        trade.scrollIntoView({ block: 'start' });
      }, 'market'));
    }
    page.append(nav, trialCard(place));
    const room=atHall(gs.pos(),n);
    const done=gs.you.districts?.visits?.[n]?.work||0;
    if(room>=0 || s.choice){
      const count=positions.filter((_,i)=>done & (1<<i)).length;
      page.append(h('h4',null,'Guild work · '+count+' / 4'));
      if(room>=0){
        const job=tradeAt(n,room);
        if(!s.choice)page.append(note('Meet the keeper at the entrance and choose who to help first.'));
        else if(done & (1<<room))page.append(note(trades[job]+' · Your shift is complete.'));
        else if(gs.alive){
          const destination=DISTRICTS[s.next-1].name;
          page.append(note([
            'Record the shipment of '+s.goods+' bound for '+destination+'.',
            'Check the carrier for '+s.contact+' before the run to '+destination+'.',
            'The crew heading to '+destination+' needs a hot meal.',
            'Pack a medical kit for the road to '+destination+'.'
          ][job]));
          page.append(button(tasks[job]+' · '+(count===3?9:2)+'g',()=>{
            say('');
            if(!ctx.net.send({t:'district',op:'work',n}))say('The district could not be reached. Check your connection.');
          },'work','ae-btn ae-btn--primary'));
        }
      }
      const route=n===23?'Turn left at the gate. ':'Walk through the gate. ';
      page.append(note(route+'Visit the counters inside the four halls.'));
      for(let i=0;i<4;i++)page.append(note(positions[i]+' · '+trades[tradeAt(n,i)]+(done & (1<<i)?' · Complete':'')));
    }
    page.append(h('h4', null, place.title));
    if (s.seen) {
      page.append(h('p', null, STORIES[n].arrival));
      if (s.choice) page.append(h('h4', null, s.choice === 'keep' ? 'Local choice' : 'Road choice'), note(s.decision));
      page.append(h('h4', null, 'Look closer'), s.found ? h('p', null, STORIES[n].secret) : note(clueAt(n).label + '. A small light marks the place, in the court at the end of the street.'));
      if (!s.found && gs.alive && atClue(gs.pos(), n)) page.append(button(clueAt(n).label, () => look(place), 'look', 'ae-btn ae-btn--primary'));
      if (s.returned) page.append(h('h4', null, 'On your return'), h('p', null, STORIES[n].returnVisit));
      page.append(note(`${s.contact} · Trust ${s.trust}  ·  ${s.society} · Favour ${s.favor}`));
    } else if (!here) page.append(h('p', null, 'Reach the entrance to meet the locals and discover their story.'));
    if (s.description) page.append(h('p', null, s.description));
    const market = a => a.op === 'buy' || a.op === 'deliver';
    const controls = options => options.length ? line(...options.map(a =>
      button(a.label, () => act(place, a.op, s.price), a.op, 'ae-btn ae-btn--primary'))) : '';
    if (here) page.append(controls(s.actions.filter(a => !market(a))));
    if (!s.seen) {
      const animals = migration(n, gs.you.districts?.watch ?? 0);
      page.append(note(`${animals.species} · ${animals.count} ${animals.inbound ? 'arriving' : 'departing'}`));
    }
    const destination = sites.get(s.next);
    if (s.seen && destination) {
      page.append(trade, note(`${s.goods} · ${s.stock} in stock · ${s.price}g each · You have ${gs.you.gold ?? 0}g`));
      if (here) page.append(controls(s.actions.filter(market)));
      if (s.payout) page.append(note(`Current delivery offer · ${s.payout}g`));
      page.append(row(destination, 'trade'));
    }
    for (const t of trails(gs.you.districts)) if (t.steps.includes(n)) page.append(trailCard(t));
    return page;
  }

  function refresh(force = false) {
    if (win.hidden) return;
    const key = JSON.stringify([tab === 'Trade' && [gs.you.goods, Math.floor(Date.now() / 20000)], gs.you.districts, gs.you.gold, gs.alive, site && local(site),site && atClue(gs.pos(),site.n),site && atHall(gs.pos(),site.n)]);
    if (!force && signature === key) return;
    signature = key;
    const focus = body.contains(document.activeElement) && document.activeElement.dataset.road;
    const top = body.scrollTop;
    back.hidden = !site;
    body.replaceChildren(site ? detail(site) : index());
    body.scrollTop = top;
    if (focus) (body.querySelector(`[data-road="${focus}"]`) || win).focus({ preventScroll: true });
  }
  ctx.bus.on('net:ev', packet => {
    const e = packet?.e ?? packet;
    if (e?.type === 'mark' && gs.isSelf(e.id) && Number.isFinite(e.x) && Number.isFinite(e.z)) {
      const place = { x: e.x, z: e.z, label: String(e.label ?? 'A marked place').slice(0, 60) };
      pin(null); trackMark(gs.quests, place); ui.emit('quests'); ui.toast?.(`Marked on your map: ${place.label}`, 'good');
      marked = { ...place, watch: setInterval(() => { if (distance(gs.pos(), place) < 30) pin(null); }, 1000) };
    }
    if (!win.hidden && e?.type === 'system' && e.text) say(e.text);
  });
  return {
    win, journal, action, open, refresh, dispose() { clearInterval(marked?.watch); clock.dispose(); },
    /** Follow any place on the map: {id, name, title, text, x, z}; given null, it lets go. */
    follow(place) { clearInterval(marked?.watch); marked = null; gs.districtTarget = null; trailStart = place?.id ?? null; trackTrailStart(gs.quests, { name: place?.title ?? '', text: place?.text ?? '' }, { id: place?.id, label: place?.name, x: place?.x, z: place?.z }); ui.emit('quests'); },
    clearPin() { if (gs.districtTarget || trailStart || marked) pin(null); },
    onOpen() { showPage(); body.scrollTop = 0; },
  };
}
