// Keep the icon, action and key label together when panels mount asynchronously.
// Connect updates the printed binding (including gamepad chords) on remap.
import { h } from './dom.js';
import { kilnIcon } from './painted-icons.js';

export function kilnCommand(action, label, key) {
  const icon = action === 'inventory' ? 'character' : action;
  return h('button', {
    type: 'button', class: 'ae-command', 'data-action': action, 'data-name': label, 'aria-label': label,
  }, h('span', { class: 'ae-command-art', 'aria-hidden': 'true', html: kilnIcon('hud/' + icon) }),
  h('span', { class: 'ae-command-label' }, label), h('kbd', null, key));
}
