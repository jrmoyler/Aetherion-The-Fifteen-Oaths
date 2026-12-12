/**
 * Lab dock — one shared row for the laboratory launchers (Reaction Lab,
 * Mutation Lab, any later lab). Layout only: each lab still owns its button
 * and dialog; it appends the button here instead of to <body>.
 *
 * Wide stages show the launchers as a row at the top center. Narrow stages
 * (phones) fold them behind a single "Labs" toggle in the top-right corner, so
 * the top-left panel stack (Combat mechanics / duel / Targets) and the touch
 * controls at the bottom keep their space. See labDock.css.
 */
import './labDock.css';

/** The element lab launchers go into. Created on first use; looked up in the
 *  document (not a module variable) because the labs load as separate chunks. */
export function labDock() {
  const existing = document.querySelector('.hud-labs > .hud-labs__menu');
  if (existing) return existing;
  const root = document.createElement('div');
  root.className = 'hud-labs';
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Laboratories');

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'hud-labs__toggle';
  toggle.textContent = 'Labs';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', 'hud-labs-menu');

  const menu = document.createElement('div');
  menu.className = 'hud-labs__menu';
  menu.id = 'hud-labs-menu';

  root.append(toggle, menu);
  document.body.append(root);

  const folded = () => getComputedStyle(toggle).display !== 'none';
  const setOpen = open => {
    root.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  };
  toggle.addEventListener('click', () => {
    const open = !root.classList.contains('is-open');
    setOpen(open);
    if (open) menu.querySelector('button')?.focus();
  });
  // Picking a lab folds the menu; the lab's dialog takes over from there.
  menu.addEventListener('click', event => {
    if (event.target.closest('button')) setOpen(false);
  });
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape' && root.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus();
    }
  });
  document.addEventListener('pointerdown', event => {
    if (root.classList.contains('is-open') && !root.contains(event.target)) setOpen(false);
  }, true);
  // A closing lab dialog hands focus back to its launcher; when the launcher
  // is folded away that focus would drop to <body>, so give it to the toggle.
  document.addEventListener('close', event => {
    const dialog = event.target;
    if (!(dialog instanceof HTMLDialogElement) || !folded()) return;
    requestAnimationFrame(() => {
      const active = document.activeElement;
      if (!active || active === document.body || dialog.contains(active) || menu.contains(active)) toggle.focus({ preventScroll: true });
    });
  }, true);

  return menu;
}
