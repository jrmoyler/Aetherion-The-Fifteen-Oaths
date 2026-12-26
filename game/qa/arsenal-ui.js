// Mounts the character window with a fixture pack (see arsenal-ui.html). Sends are logged to window.__sent.
import '../src/ui/ui.css';
import { createCharPanel } from '../src/ui/charpanel.js';
import { basicAttackFor } from '../../shared/weapon-classes.js';

const q = new URLSearchParams(location.search);
const gear = (id, slot, name, rarity, arsenal, extra = {}) => ({ id, kind: 'gear', slot, name, rarity, lvl: 12, oath: 'oath-02', stats: slot === 'weapon' ? { power: 14, crit: 4 } : { armor: 9, hp: 30 }, qty: 1, value: 40, arsenal, ...extra });
const equipment = {
  weapon: gear('w1', 'weapon', 'Rimeguard Saber', 'rare', 'arsenal:swords/saber'),
  offhand: gear('o1', 'offhand', 'Round Shield', 'uncommon', 'arsenal:shields/round-shield', { stats: { armor: 8, hp: 20, block: 15 } }),
  weapon2: gear('w2', 'weapon', 'Rime Greatblade', 'epic', 'arsenal:elemental/frost-greatblade', { element: 'frost' }),
  chest: gear('c1', 'chest', 'Quilted Coat', 'uncommon', 'arsenal:armor/chest/02'),
};
const inventory = [
  gear('i1', 'weapon', 'Kilnfire Blade', 'legendary', 'arsenal:elemental/fire-blade', { element: 'fire' }),
  gear('i2', 'weapon', 'War Hammer', 'common', 'arsenal:heavy_impact/warhammer'),
  gear('i3', 'weapon', 'Relay Spear', 'epic', 'arsenal:elemental/storm-spear', { element: 'storm' }),
  gear('i4', 'weapon', 'Longbow', 'rare', 'arsenal:archery/longbow'),
  gear('i5', 'head', 'Scout Hood', 'common', 'arsenal:armor/helmet/01'),
  gear('i6', 'offhand', 'Rime Aegis', 'rare', 'arsenal:elemental/frost-shield', { element: 'frost' }),
  { id: 'p1', kind: 'consumable', name: 'Healing Draught', rarity: 'common', qty: 4 },
  { id: 'm1', kind: 'material', name: 'Iron Ingot', rarity: 'common', qty: 12 },
  gear('i7', 'weapon', 'Twin Fangs', 'uncommon', 'arsenal:short_blades/twin-shortblade'),
  gear('i8', 'weapon', 'Observatory Staff', 'rare', 'arsenal:elemental/cosmic-staff', { element: 'cosmic' }),
];
const character = { name: 'Fixture', oath: 'oath-02', cls: 'ninja' };
const gs = { you: { equipment, inventory, gold: 1234, stats: {}, hotbar: [basicAttackFor('ninja', equipment)] }, character, level: 12, hp: 300, mhp: 320, mp: 80, mmp: 100, xp: 10, next: 100, shrines: new Set() };
window.__sent = [];
const ui = { gs, sfx() {}, closeWindow() {}, ctx: { net: { send: (m) => window.__sent.push(m) }, bus: { on() {}, off() {}, emit: (name, payload) => window.__sent.push({ bus: name, payload }) } }, dialogs: { confirm: async () => true } };
const panel = createCharPanel(ui);
document.getElementById('ui').append(panel.win);
panel.win.hidden = false; panel.win.classList.add('open'); if (q.get('flow')) panel.win.style.cssText = 'position:relative;inset:auto;transform:none;margin:0 auto;';
panel.onOpen();
const tab = q.get('tab');
if (tab) [...panel.win.querySelectorAll('.ae-char__tabs .ae-btn')].find((b) => b.textContent.toLowerCase().includes(tab))?.click();
if (q.get('hover')) setTimeout(() => panel.win.querySelector(`.ae-bag .ae-eq:nth-child(${q.get('hover')})`)?.dispatchEvent(new Event('mouseenter')), 300);
setTimeout(() => { window.__done = true; }, +(q.get('wait') ?? 6000));
