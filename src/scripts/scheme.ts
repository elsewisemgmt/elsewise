import { SCHEME_STORAGE_KEY } from '../lib/schemes';

const root = document.querySelector<HTMLElement>('[data-scheme-switcher]');
const toggle = root?.querySelector<HTMLButtonElement>('.switcher__toggle');
const list = root?.querySelector<HTMLElement>('.switcher__list');
const options = root ? [...root.querySelectorAll<HTMLButtonElement>('[data-scheme-id]')] : [];

function markPressed(scheme: string) {
  for (const option of options) {
    option.setAttribute('aria-pressed', String(option.dataset.schemeId === scheme));
  }
}

function setOpen(open: boolean) {
  if (!toggle || !list) return;
  toggle.setAttribute('aria-expanded', String(open));
  list.hidden = !open;
}

if (root && toggle && list) {
  markPressed(document.documentElement.dataset.scheme ?? '');

  toggle.addEventListener('click', () => setOpen(list.hidden === true));

  for (const option of options) {
    option.addEventListener('click', () => {
      const scheme = option.dataset.schemeId;
      if (!scheme) return;
      document.documentElement.dataset.scheme = scheme;
      markPressed(scheme);
      try {
        localStorage.setItem(SCHEME_STORAGE_KEY, scheme);
      } catch {
        // Storage can be unavailable (private mode); the choice then lasts for this page only.
      }
    });
  }

  root.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || list.hidden) return;
    setOpen(false);
    toggle.focus();
  });

  document.addEventListener('click', (event) => {
    if (!list.hidden && event.target instanceof Node && !root.contains(event.target)) setOpen(false);
  });
}
