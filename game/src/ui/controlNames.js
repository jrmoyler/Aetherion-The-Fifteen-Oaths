// What is printed on the control that does something, for the device in hand. Pure: tested in node.
const KEYS = {
  Space: 'Space', Tab: 'Tab', Enter: 'Enter', Escape: 'Esc', Backspace: 'Backspace', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']',
  Backslash: '\\', Semicolon: ';', Quote: '\'', Comma: ',', Period: '.', Slash: '/', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Alt', AltRight: 'Right Alt',
  Insert: 'Ins', Delete: 'Del', Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn',
};
/** What is printed on the key. */
export function keyLabel(code) {
  if (!code) return '';
  if (KEYS[code]) return KEYS[code];
  let m;
  if ((m = /^Key([A-Z])$/.exec(code))) return m[1];
  if ((m = /^Digit(\d)$/.exec(code))) return m[1];
  if ((m = /^Numpad(.+)$/.exec(code))) return `Num ${m[1]}`;
  return code;
}

const PAD = {
  xbox: { A: 'A', B: 'B', X: 'X', Y: 'Y', LB: 'LB', RB: 'RB', LT: 'LT', RT: 'RT', BACK: 'View', START: 'Menu', L3: 'L3', R3: 'R3', UP: 'D-pad up', DOWN: 'D-pad down', LEFT: 'D-pad left', RIGHT: 'D-pad right', HOME: 'Guide', LS: 'Left stick', RS: 'Right stick' },
  ps: { A: 'Cross', B: 'Circle', X: 'Square', Y: 'Triangle', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', BACK: 'Create', START: 'Options', L3: 'L3', R3: 'R3', UP: 'D-pad up', DOWN: 'D-pad down', LEFT: 'D-pad left', RIGHT: 'D-pad right', HOME: 'PS', LS: 'Left stick', RS: 'Right stick' },
};
/** A binding ('X', 'LT+RB') in the words of the pad: 'Square', 'L2 + R1'. */
export const buttonName = (bind, style) => String(bind || '').split('+').map((b) => PAD[style === 'ps' ? 'ps' : 'xbox'][b] || b).join(' + ');

/**
 * Names for the controls of one input module. `glyphs()` is the "Button glyphs" setting ('auto', 'xbox', 'ps').
 * name(action): the key or the pad's button as it is bound now; null on touch, and for an action with no control.
 */
export function createControlNames(input, glyphs = () => 'auto', touch = () => false) {
  const device = () => (input?.device === 'gamepad' ? 'gamepad' : touch() || input?.device === 'touch' ? 'touch' : 'kbm');
  const style = () => { const g = glyphs(); return g === 'ps' || g === 'xbox' ? g : input?.pad?.style || 'xbox'; };
  const button = (bind) => buttonName(bind, style());
  function name(action, on = device()) {
    if (on === 'gamepad') { const b = input?.padBindings?.[action]; return b ? button(b) : null; }
    return on === 'kbm' ? keyLabel(input?.BINDINGS?.[action]?.[0]) || null : null;
  }
  /** Fill '{action}' in a text with the names of the controls; a control with no name is called by `none`. */
  const fill = (text, on = device(), none = 'its control') => text.replace(/\{(\w+)\}/g, (_, a) => name(a, on) ?? none);
  return { device, style, button, name, fill };
}
